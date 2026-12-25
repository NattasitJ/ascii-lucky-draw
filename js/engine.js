/* ASCII screen: a grid of lit cells (RGB light + optional fixed glyph).
   Scene code writes light; present() turns light into characters and draws
   them with WebGL2 (or plain canvas text where WebGL2 is missing). */
const Ascii = (() => {
  const RAMP = " .`-:,;~+=*csxoaXZ#%8B&@";
  const DENSE = "@#%&8B$WM";
  const code = ch => ch.charCodeAt(0) - 32;
  const RAMP_ID = [...RAMP].map(code);
  const GLYPH = Uint8Array.from({ length: 256 }, (_, i) => RAMP_ID[Math.min(RAMP_ID.length - 1, Math.max(1, Math.round((i / 255) ** .85 * (RAMP_ID.length - 1))))]);
  const DENSE_ID = [...DENSE].map(code);
  const MONO = '"IBM Plex Mono",Consolas,Menlo,monospace';

  const VS = `#version 300 es
  void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
  const FS = `#version 300 es
  precision highp float;precision highp int;
  uniform sampler2D cells,glow,atlas;uniform vec2 grid,half2,res,cell;uniform float t;
  out vec4 o;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
  vec3 lay(ivec2 c){vec3 v=texelFetch(cells,clamp(c,ivec2(0),ivec2(grid)-1),0).rgb;float m=max(v.r,max(v.g,v.b));return v*clamp((m-.3)*1.5,.12,1.);}
  void main(){
    vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);
    vec2 g=p/cell;
    ivec2 c=min(ivec2(g),ivec2(grid)-1);
    vec4 k=texelFetch(cells,c,0);
    int id=int(k.a*255.+.5);
    ivec2 a=ivec2(id%16,id/16)*ivec2(cell)+ivec2(p-vec2(c)*cell);
    float m=texelFetch(atlas,a,0).r;
    vec3 b=texture(glow,g/half2).rgb;
    vec2 s=g-.5,f=fract(s);ivec2 z=ivec2(floor(s));
    vec3 u=mix(mix(lay(z),lay(z+ivec2(1,0)),f.x),mix(lay(z+ivec2(0,1)),lay(z+1),f.x),f.y);
    vec2 q=p/res-.5;
    float own=max(k.r,max(k.g,k.b));u*=.3+.7*own; // keeps edges crisp
    vec3 col=b+u*.5+k.rgb*m*(.95-.3*dot(u,vec3(.333)));
    float mx=max(col.r,max(col.g,col.b));if(mx>1.)col/=mix(1.,mx,.85); // bright red stays red
    col*=1.-dot(q,q)*.5;
    o=vec4(col+(h(p)-.5)/200.,1);
  }`;

  class Screen {
    constructor(canvas) {
      this.cv = canvas;
      this.q = 1;
      this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
      if (!this.gl) this.g2 = canvas.getContext("2d", { alpha: false });
      canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.initGL(); this.resize(); });
      if (this.gl) this.initGL();
      this.resize();
    }

    initGL() {
      const gl = this.gl, pr = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
        gl.attachShader(pr, s);
      }
      gl.linkProgram(pr); gl.useProgram(pr);
      this.u = n => gl.getUniformLocation(pr, n);
      this.uT = this.u("t");
      this.tex = ["cells", "glow", "atlas"].map((name, i) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        const f = name === "glow" ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(this.u(name), i);
        return t;
      });
    }

    resize() {
      const w = Math.max(200, this.cv.clientWidth), h = Math.max(200, this.cv.clientHeight);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      // Characters as small as stays readable, up to about 76,000 of them on screen
      const cw = Math.max(4, Math.sqrt(w * h * dpr * dpr / 140600), (w < 600 ? 3.5 : 2.4) * dpr);
      this.cw = Math.round(cw * (this.g2 ? 2.2 : 1) * this.q);
      this.ch = Math.round(this.cw * 1.85);
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
      this.W = Math.ceil(this.cv.width / this.cw);
      this.H = Math.ceil(this.cv.height / this.ch);
      this.A = this.cw / this.ch;            // width of a cell measured in rows
      const n = this.N = this.W * this.H;
      const F = () => new Float32Array(n);
      this.R = F(); this.G = F(); this.B = F(); this.K = new Uint8Array(n);
      this.tR = F(); this.tG = F(); this.tB = F(); this.tK = new Uint8Array(n);
      this.w2 = Math.ceil(this.W / 2); this.h2 = Math.ceil(this.H / 2);
      const n2 = this.w2 * this.h2; [this.s0, this.b0, this.b1] = [0, 0, 0].map(() => new Float32Array(n2));
      this.out = new Uint8Array(n * 4); this.glow = new Uint8Array(n2 * 4).fill(255);
      this.buildAtlas();
      if (this.gl) {
        const gl = this.gl;
        gl.viewport(0, 0, this.cv.width, this.cv.height);
        gl.uniform2f(this.u("grid"), this.W, this.H);
        gl.uniform2f(this.u("half2"), this.w2 * 2, this.h2 * 2);
        gl.uniform2f(this.u("res"), this.cv.width, this.cv.height);
        gl.uniform2f(this.u("cell"), this.cw, this.ch);
      }
    }

    buildAtlas() {
      const { cw, ch } = this, c = document.createElement("canvas");
      c.width = cw * 16; c.height = ch * 6;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.font = `500 ${cw / .6}px ${MONO}`;
      for (let i = 1; i < 95; i++) {
        const x = (i % 16) * cw, y = (i >> 4) * ch;
        g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        g.fillText(String.fromCharCode(i + 32), x + cw / 2, y + ch * .74);
        g.restore();
      }
      // How each glyph fills a 3x4 cell, so letter outlines can pick the best fit
      const d = g.getImageData(0, 0, c.width, c.height).data, S = new Float32Array(95 * 12), cnt = new Float32Array(12);
      for (let i = 0; i < 95; i++) {
        cnt.fill(0);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const k = Math.min(3, y * 4 / ch | 0) * 3 + Math.min(2, x * 3 / cw | 0);
          S[i * 12 + k] += d[(((i >> 4) * ch + y) * c.width + (i % 16) * cw + x) * 4] / 255; cnt[k]++;
        }
        for (let k = 0; k < 12; k++) S[i * 12 + k] /= cnt[k] || 1;
      }
      let mx = .01; for (const v of S) mx = Math.max(mx, v);
      for (let i = 0; i < S.length; i++) S[i] /= mx;
      this.shapes = S;
      if (this.gl) {
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      }
    }

    /* Set lines of any script (Thai included) as large ASCII lettering. */
    letter(lines, font, top, bottom, widthShare) {
      const { W, H, cw, ch } = this, c = document.createElement("canvas");
      c.width = W * 3; c.height = H * 4;
      const g = c.getContext("2d", { willReadFrequently: true });
      const maxW = W * cw * widthShare, maxH = (bottom - top) * H * ch;
      const fit = ls => {
        g.font = `800 100px ${font}`;
        const w = Math.max(...ls.map(l => g.measureText(l).width), 1);
        return Math.min(maxW / w * 100, maxH / (ls.length * 1.36));
      };
      if (lines.length === 1 && /\s/.test(lines[0].trim())) {
        const parts = lines[0].trim().split(/\s+/);
        for (let i = 1; i < parts.length; i++) {
          const two = [parts.slice(0, i).join(" "), parts.slice(i).join(" ")];
          if (fit(two) > fit(lines) * 1.15) lines = two;
        }
      }
      // Many names share the space in as many columns as keep them largest
      let cols = 1, fs = fit(lines); const gap = .9, widest = Math.max(...lines.map(l => g.measureText(l).width), 1) / 100;
      for (let k = 2; k <= 6 && lines.length > 3; k++) { const f = Math.min(maxW / (k * widest + (k - 1) * gap), maxH / (Math.ceil(lines.length / k) * 1.36)); if (f > fs) { fs = f; cols = k; } }
      const rows = Math.ceil(lines.length / cols), lh = fs * 1.36, mid = (top + bottom) / 2 * H * ch;
      g.setTransform(3 / cw, 0, 0, 4 / ch, 0, 0);
      g.font = `800 ${fs}px ${font}`; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
      lines.forEach((l, i) => { const y = i / cols | 0, n = Math.min(cols, lines.length - y * cols); g.fillText(l, W * cw / 2 + (i % cols - (n - 1) / 2) * (widest + gap) * fs, mid + (y - (rows - 1) / 2) * lh + fs * .32); });
      const d = g.getImageData(0, 0, c.width, c.height).data, S = this.shapes, v = new Float32Array(12), cells = [];
      const on = new Uint8Array(W * H);
      for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
        let sum = 0;
        for (let k = 0; k < 12; k++) sum += v[k] = d[((r * 4 + (k / 3 | 0)) * c.width + q * 3 + k % 3) * 4] / 255;
        if (sum < .7) continue;
        let best = 255;
        if (sum < 10) {
          let bd = 1e9;
          for (let i = 1; i < 95; i++) {
            let e = 0;
            for (let k = 0; k < 12 && e < bd; k++) { const z = v[k] - S[i * 12 + k]; e += z * z; }
            if (e < bd) { bd = e; best = i; }
          }
        }
        on[r * W + q] = 1;
        cells.push({ c: q, r, k: best, s: sum / 12, h: Math.random() });
      }
      const shade = [], deep = Math.max(2, Math.round(H / 48));
      for (const p of cells) for (let s = 1; s <= deep; s++) {
        const c2 = p.c + s, r2 = p.r + s, i = r2 * W + c2;
        if (c2 < W && r2 < H && !on[i]) { on[i] = 2; shade.push({ c: c2, r: r2, h: p.h, s: s / deep }); }
      }
      let r0 = H, r1 = 0; for (const p of cells) { r0 = Math.min(r0, p.r); r1 = Math.max(r1, p.r); }
      return { cells, shade, r0, r1, small: lh / ch < H / 6 };
    }

    /* A small colour picture, drawn in row units and averaged down to one value per cell. */
    sprite(w, h, draw) {
      const k = 5, W = Math.ceil(w / this.A), H = Math.ceil(h), c = document.createElement("canvas");
      c.width = W * k; c.height = H * k;
      const g = c.getContext("2d", { willReadFrequently: true }), px = [];
      g.scale(k / this.A, k); g.lineCap = g.lineJoin = "round"; draw(g);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
        const s = [0, 0, 0, 0];
        for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
          const o = ((r * k + y) * c.width + q * k + x) * 4, a = d[o + 3] / 255;
          for (let i = 0; i < 3; i++) s[i] += d[o + i] / 255 * a; s[3] += a;
        }
        if (s[3] > k * k * .08) px.push(q, r, ...s.map(v => v / k / k));
      }
      return { px: Float32Array.from(px), w: W, h: H };
    }
    /* Lay a sprite down with its top left at (x, y). */
    stamp(sp, x, y, i = 1) {
      x = Math.round(x); y = Math.round(y);
      const { W, H, R, G, B, K } = this, p = sp.px;
      for (let j = 0; j < p.length; j += 6) {
        const c = x + p[j], r = y + p[j + 1]; if (c < 0 || r < 0 || c >= W || r >= H) continue;
        const n = r * W + c, a = 1 - p[j + 5];
        R[n] = R[n] * a + p[j + 2] * i; G[n] = G[n] * a + p[j + 3] * i; B[n] = B[n] * a + p[j + 4] * i; if (a < .7) K[n] = 0;
      }
    }

    /* Opaque write: replaces what is behind. */
    put(c, r, ch, col, i = 1) {
      c = Math.round(c); r = Math.round(r);
      if (c < 0 || r < 0 || c >= this.W || r >= this.H) return;
      const n = r * this.W + c;
      this.R[n] = col[0] * i; this.G[n] = col[1] * i; this.B[n] = col[2] * i;
      this.K[n] = ch ? code(ch) : 0;
    }
    /* Additive light. */
    lit(c, r, col, i) {
      c = Math.round(c); r = Math.round(r);
      if (c < 0 || r < 0 || c >= this.W || r >= this.H) return;
      const n = r * this.W + c;
      this.R[n] += col[0] * i; this.G[n] += col[1] * i; this.B[n] += col[2] * i;
    }
    line(x0, y0, x1, y1, col, i) {
      const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))) || 1;
      const s = Math.abs(dy) / (Math.abs(dx * this.A) + 1e-6);
      const ch = s < .4 ? "-" : s > 2.4 ? "|" : dx * dy > 0 ? "\\" : "/";
      for (let k = 0; k <= n; k++) this.put(x0 + dx * k / n, y0 + dy * k / n, ch, col, typeof i === "function" ? i(k / n) : i);
    }

    /* Box blur of a half-size image, run twice so halos come out round. */
    blur(src, dst, rx, ry) {
      const W = this.w2, H = this.h2, b = this.b0, kx = 1 / (rx * 2 + 1), ky = 1 / (ry * 2 + 1);
      for (let r = 0; r < H; r++) {
        let s = 0; const o = r * W;
        for (let c = -rx; c < W; c++) {
          if (c + rx < W) s += src[o + c + rx];
          if (c - rx - 1 >= 0) s -= src[o + c - rx - 1];
          if (c >= 0) b[o + c] = s * kx;
        }
      }
      for (let c = 0; c < W; c++) {
        let s = 0;
        for (let r = -ry; r < H; r++) {
          if (r + ry < H) s += b[(r + ry) * W + c];
          if (r - ry - 1 >= 0) s -= b[(r - ry - 1) * W + c];
          if (r >= 0) dst[r * W + c] = s * ky;
        }
      }
    }

    present(t, ground) {
      if (this.lost) return;
      const { W, H, N, R, G, B, K, out, glow, s0, b1, w2, h2 } = this;
      const ry = Math.max(1, Math.round(H / 78)), rx = Math.max(1, Math.round(ry / this.A));
      // Soft light under the characters: a wide halo plus a little of the picture itself
      for (let i = 0; i < 3; i++) {
        const src = i ? i > 1 ? B : G : R;
        for (let r = 0, n = 0; r < h2; r++) {
          const a = r * 2 * W, b = Math.min(H - 1, r * 2 + 1) * W;
          for (let c = 0; c < w2; c++, n++) {
            const x = c * 2, y = Math.min(W - 1, x + 1);
            s0[n] = (Math.min(1.4, src[a + x]) + Math.min(1.4, src[a + y]) + Math.min(1.4, src[b + x]) + Math.min(1.4, src[b + y])) * .25;
          }
        }
        this.blur(s0, b1, rx, ry); this.blur(b1, b1, rx, ry);
        for (let r = 0, n = 0; r < h2; r++) {
          const g = ground(r / h2, i);
          for (let c = 0; c < w2; c++, n++) { const v = (g + b1[n] * .36 + s0[n] * .1) * 255; glow[n * 4 + i] = v > 255 ? 255 : v; }
        }
      }
      for (let n = 0, o = 0; n < N; n++, o += 4) {
        const r = R[n], g = G[n], b = B[n], m = r > g ? r > b ? r : b : g > b ? g : b;
        if (m < .02) { out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0; continue; }
        out[o + 3] = K[n] || GLYPH[m > 1 ? 255 : m * 255 | 0];
        const e = Math.min(1, .3 + m * .75) / m, hot = m > 1 ? (m - 1) * .45 : 0;
        const x = (r * e + hot) * 255, y = (g * e + hot) * 255, z = (b * e + hot) * 255;
        out[o] = x > 255 ? 255 : x; out[o + 1] = y > 255 ? 255 : y; out[o + 2] = z > 255 ? 255 : z;
      }
      this.gl ? this.drawGL(t) : this.draw2D();
    }

    drawGL(t) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.out);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.w2, this.h2, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.glow);
      gl.uniform1f(this.uT, t % 10);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    draw2D() {
      const g = this.g2, { W, H, cw, ch, out } = this;
      g.fillStyle = "#0a2b28"; g.fillRect(0, 0, this.cv.width, this.cv.height);
      g.font = `500 ${cw / .6}px ${MONO}`; g.textBaseline = "alphabetic";
      for (let r = 0, o = 0; r < H; r++) for (let c = 0; c < W; c++, o += 4) {
        if (!out[o + 3]) continue;
        g.fillStyle = `rgb(${out[o]},${out[o + 1]},${out[o + 2]})`;
        g.fillText(String.fromCharCode(out[o + 3] + 32), c * cw, (r + .74) * ch);
      }
    }
  }
  return { Screen, DENSE_ID, code };
})();
