/* The festivals. Each theme holds its colours, scenery, moving things, sounds and wording.
   Scenery is drawn as plain canvas shapes in units of 1% of the screen height, with y = 0 on
   the shore and up being negative; the engine turns it into characters. Christmas draws its
   village in scene.js. To add a festival, add an entry to the list at the end. */
const Themes = (() => {
  const { sin, cos, PI, abs, min, max, floor, random, hypot } = Math, TAU = PI * 2;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const blend = (o, a, b, k) => { o[0] = mix(a[0], b[0], k); o[1] = mix(a[1], b[1], k); o[2] = mix(a[2], b[2], k); };
  const css = (c, k = 1) => `rgb(${c.map(v => min(255, v * k * 255) | 0)})`;
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const now = new Date(), YEAR = String(now.getFullYear() + (now.getMonth() > 5 ? 1 : 0));

  /* ---------- pens ---------- */
  const blob = (g, x, y, rx, ry, col, a = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
  const path = (g, d, fill, line, w) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } };
  const box = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const fade = (g, x0, y0, x1, y1, ...cols) => { const f = g.createLinearGradient(x0, y0, x1, y1); cols.forEach((c, i) => f.addColorStop(i / (cols.length - 1), c)); return f; };
  const put = (g, x, y, s, f, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); f(g); g.restore(); };

  /* ---------- small things used by several scenes ---------- */
  function pumpkin(g, r, face = true) {
    path(g, `M0 ${-r * .7}Q${r * .05} ${-r * 1.15} ${r * .35} ${-r * 1.2}`, 0, "#6f9a3a", r * .22);
    for (const [x, c] of [[-.62, "#c9540c"], [.62, "#c9540c"], [-.33, "#ea6c12"], [.33, "#ea6c12"], [0, "#ff8a22"]]) blob(g, x * r, 0, r * .42, r * .8, c);
    if (!face) return;
    const y = "#ffe36a";
    path(g, `M${-r * .52} ${-r * .08}L${-r * .33} ${-r * .46}L${-r * .12} ${-r * .08}ZM${r * .52} ${-r * .08}L${r * .33} ${-r * .46}L${r * .12} ${-r * .08}Z`, y);
    path(g, `M${-r * .66} ${r * .12}L${-r * .4} ${r * .26}L${-r * .22} ${r * .14}L0 ${r * .3}L${r * .22} ${r * .14}L${r * .4} ${r * .26}L${r * .66} ${r * .12}Q${r * .4} ${r * .66} 0 ${r * .64}Q${-r * .4} ${r * .66} ${-r * .66} ${r * .12}Z`, y);
  }
  function lantern(g, r, col, dark) {
    path(g, `M0 ${-r * 1.7}V${-r}M0 ${r}V${r * 2}`, 0, "#ffcf4a", r * .22);
    blob(g, 0, 0, r * 1.15, r, dark); blob(g, 0, 0, r * .78, r, col); blob(g, 0, 0, r * .36, r, "#ff9a5a");
    box(g, -r * .55, -r * 1.12, r * 1.1, r * .3, "#ffcf4a"); box(g, -r * .55, r * .82, r * 1.1, r * .3, "#ffcf4a");
  }
  function palm(g, h, lean, leaf = "#3fae55") {
    path(g, `M0 0Q${lean * .2} ${-h * .55} ${lean} ${-h}`, 0, "#9a6a3c", 2.2); path(g, `M-.5 0Q${lean * .2 - .5} ${-h * .55} ${lean - .5} ${-h}`, 0, "#cf9a5c", .8);
    for (const [x, y, c] of [[-15, 5, "#2b7d45"], [15, 6, "#2b7d45"], [-14, -3, leaf], [14, -3, leaf], [-8, -9, "#7bd45e"], [8, -9, "#7bd45e"], [-9, 10, "#2b7d45"], [10, 10, "#2b7d45"]])
      path(g, `M${lean} ${-h}Q${lean + x * .55} ${-h + min(y, 0) - 5} ${lean + x} ${-h + y}Q${lean + x * .45} ${-h + min(y, 0) - 1.5} ${lean} ${-h}Z`, c, c, .9);
    blob(g, lean - 1.4, -h + 1.5, 1.4, 1.5, "#b8763a"); blob(g, lean + 1.3, -h + 1.8, 1.4, 1.5, "#8d5528");
  }
  /* Three nested sweeping gables, as on a Thai temple or pavilion. */
  function gable(g, w, h, tile, edge) {
    for (const [k, y] of [[1, 0], [.8, -h * .2], [.58, -h * .42]]) {
      const a = w * k, b = h * .62;
      path(g, `M${-a} ${y}Q${-a * .42} ${y - b * .3} 0 ${y - b}Q${a * .42} ${y - b * .3} ${a} ${y}Z`, tile, edge, 1);
      path(g, `M${-a} ${y}q-2.500 -.3 -2.700 -3M${a} ${y}q2.500 -.3 2.700 -3`, 0, edge, .9);
    }
    path(g, `M0 ${-h}V${-h - 5}`, 0, edge, .9);
  }

  /* ---------- fireworks: points of a figure in a unit circle, as [x, y, colour] ---------- */
  const poly = (pts, col, shut = true) => {
    const o = []; for (let i = 0; i < pts.length - (shut ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = max(1, hypot(b[0] - a[0], b[1] - a[1]) / .085 | 0); for (let j = 0; j < n; j++) o.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), col]); } return o;
  };
  const ring = (rx, ry, col, n = 40, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + cos(i / n * TAU) * rx, y + sin(i / n * TAU) * ry, col]);
  const O = [1, .48, .1], Y = [1, .86, .34], W = [1, .97, .9], G = [1, .74, .24], V = [.72, .42, 1], K = [1, .5, .72];
  const FIG = {
    pumpkin: () => [...ring(1, .8, O, 56), ...ring(.5, .8, O, 34), ...poly([[0, -.8], [.06, -1.02], [.26, -1.05]], [.5, .9, .3], false), ...poly([[-.6, -.08], [-.38, -.44], [-.16, -.08]], Y), ...poly([[.6, -.08], [.38, -.44], [.16, -.08]], Y), ...poly([[-.66, .16], [-.36, .3], [-.18, .18], [0, .32], [.18, .18], [.36, .3], [.66, .16], [.34, .56], [-.34, .56]], Y)],
    bat: () => { const h = [[0, -.2], [.09, -.42], [.2, -.2], [.4, -.42], [1.15, -.5], [.95, -.05], [.7, -.12], [.55, .18], [.34, .04], [.16, .22], [0, .5]]; return [...poly([...h, ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y])], V), [-.07, -.08, Y], [.07, -.08, Y]]; },
    blossom: () => [...Array.from({ length: 110 }, (_, i) => { const a = i / 110 * TAU, r = .5 + .5 * abs(cos(a * 2.5)); return [sin(a) * r, -cos(a) * r, K]; }), ...Array.from({ length: 50 }, (_, i) => { const a = i / 50 * TAU, r = .26 + .26 * abs(cos(a * 2.5)); return [sin(a) * r, -cos(a) * r, W]; }), ...ring(.12, .12, Y, 9)],
    coin: () => [...ring(1, 1, G, 62), ...ring(.88, .88, G, 54), ...poly([[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3]], Y), ...ring(.6, .6, [1, .25, .16], 12)],
    plumeria: () => { const o = []; for (let p = 0; p < 5; p++) { const a = p / 5 * TAU - PI / 2, ca = cos(a), sa = sin(a); for (let i = 0; i <= 22; i++) { const q = i / 22 * PI, x = sin(q / 2) * 1, y = sin(q) * .3 * (i < 11 ? 1 : -1) * 1; const X = i < 11 ? i / 11 : 2 - i / 11, Yy = (i < 11 ? 1 : -1) * .3 * sin(X * PI * .8 + .3); o.push([ca * X - sa * (Yy + X * .1), sa * X + ca * (Yy + X * .1), X < .45 ? Y : X > .8 ? K : W]); } } return o; },
    flake: () => { const o = [], c = [.6, .88, 1]; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, f = (x, y) => [cos(a) * x - sin(a) * y, sin(a) * x + cos(a) * y]; o.push(...poly([f(.08, 0), f(1, 0)], W, false), ...poly([f(.45, 0), f(.68, .22)], c, false), ...poly([f(.45, 0), f(.68, -.22)], c, false), ...poly([f(.72, 0), f(.9, .17)], c, false), ...poly([f(.72, 0), f(.9, -.17)], c, false)); } return o; },
    lotus: () => { const o = []; for (const [a, l, c] of [[-1.25, 1, K], [1.25, 1, K], [-.75, 1.05, K], [.75, 1.05, K], [-.32, 1.1, W], [.32, 1.1, W], [0, 1.15, Y]]) for (let s = -1; s < 2; s += 2) for (let i = 0; i < 12; i++) { const q = i / 12, w = s * .24 * sin(q * PI), x = q * l; o.push([sin(a) * x + cos(a) * w, .55 - cos(a) * x + sin(a) * w, c]); } return o; }
  };

  /* ---------- how lots are painted: s runs pole to pole, a is the turn about the axis (0..1) ---------- */
  const facet = (s, a) => { const q = sin(floor(s * 7) * 12.9898 + floor(a * 18) * 78.233) * 43758.5453; return q - floor(q); };
  const near = (a, b) => { const d = abs(a - b) % 1; return d > .5 ? 1 - d : d; };

  /* ---------- pointers ---------- */
  const svg = s => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'>${s}</svg>`)}")`;
  const stick = (dark, body, band, tip) => svg(`<g stroke-linecap='round'><path d='M12 12L34 34' stroke='${dark}' stroke-width='9'/><path d='M12 12L34 34' stroke='${body}' stroke-width='6'/><path d='M17 14L15 19M22 19L20 24M27 24L25 29' stroke='${band}' stroke-width='3' stroke-linecap='butt'/></g>${tip}`) + " 2 2,default";
  const hand = (skin, line, cuff, dark) => svg(`<path d='M11 5a3.500 3.500 0 0 1 7 0v10h7a6 6 0 0 1 6 6v3a7 7 0 0 1-4 6.300H14.500L6 21.500a3.200 3.200 0 0 1 5-4z' fill='${skin}' stroke='${line}' stroke-width='2' stroke-linejoin='round'/><path d='M22 16v5M26.500 16.800v4.500' stroke='${line}' stroke-width='1.600' stroke-linecap='round'/><rect x='11.500' y='29' width='18' height='8' rx='4' fill='${cuff}' stroke='${dark}' stroke-width='1.500'/>`) + " 14 2,pointer";

  /* ---------- notes for the winning tune: [note, beat] ---------- */
  const hz = n => 440 * 2 ** (n / 12); // semitones from A4

  /* Falling things that tumble as they go. */
  const flutter = cols => (f, X) => { if (f.z > .3) X.dot(f.x, f.y, (.2 + f.z * f.z * .75) * X.U, cols[floor(f.p * 7) % cols.length], .35 + f.z * .65, .3 + .7 * abs(cos(X.t * (1.5 + f.z * 3) + f.p))); };

  const LIST = [
    {
      id: "christmas", name: "Christmas", title: "Christmas lucky draw", pot: "globe", head: "'Mountains of Christmas'", big: "Kanit",
      prizes: ["Christmas hamper", "Gift voucher", "Wireless earbuds", "Weekend getaway"],
      css: { bg: "#0a2b28", deep: "#051a19", ink: "#f3fafa", soft: "#a9cfc6", line: "#2c6358", hot: "#d3202b", mint: "#ffd257" }, swatch: ["#d3202b", "#2f9e5b", "#ffd257"],
      bright: [[1, .2, .18], [1, .76, .28], [.26, .88, .46], [.92, .97, 1], [.38, .74, 1], [1, .5, .52]],
      gold: [1, .76, .28], light: [.92, .97, 1], tint: [1, .5, .52], halo: [1, .74, .4],
      ground: [[.012, .05], [.06, .19], [.075, .19]],
      aurora: [[.4, 0, .75, [.05, .75, .5]], [.27, 4, .5, [.12, .5, .8]]], stars: 1, moon: { x: .36, y: .17, R: .075, col: [1, .94, .76] },
      lake: { mul: [.85, 1, 1], add: [.01, .045, .055], gl: [.45, .75, .8], bank: [.92, .97, 1] },
      wheel: true, show: ["star", "spokes", "round", "flake"], shade: [.26, .88, .46],
      fall: { v: 2.2, z: 6, n: 1, draw: (f, X) => X.dot(f.x, f.y, .1 + f.z ** 4 * .62 * X.U, [.92, .97, 1], .28 + f.z * .6) },
      glass: { rim: [.72, .95, 1], floor: [.84, .93, 1], air: [.015, .05, .07] },
      skin(s, a, c, small, o) { if (s > 0) { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; } else if (small) { o[0] = c[0] * .5 + .12; o[1] = c[1] * .5 + .1; o[2] = c[2] * .5 + .1; } else { o[0] = .92; o[1] = .97; o[2] = 1; } return 0; },
      ink(d, u, v, p, t, o) { const k = clamp(sin(d * .62 - t * .7) * 3 - 1.1); o[0] = 1; o[1] = mix(.24, .96, k); o[2] = mix(.2, .94, k); },
      voice: "bell", beat: .17, perc: "sleigh", tune: [[7, 0], [7, 1], [7, 2], [7, 4], [7, 5], [7, 6], [7, 8], [10, 9], [3, 10], [5, 11.5], [7, 12]].map(([n, b]) => [hz(n + 12), b])
    },
    {
      id: "newyear", name: "New Year", title: "New Year lucky draw", pot: "globe", head: "Righteous", big: "Righteous",
      prizes: ["Party hamper", "Gift voucher", "Smart speaker", "City break"],
      css: { bg: "#0c1030", deep: "#070a20", ink: "#f7f5ff", soft: "#b4bce6", line: "#3a4690", hot: "#c2256b", mint: "#ffd257" }, swatch: ["#1d2a7a", "#ffd257", "#c2256b"],
      wand: () => stick("#070a20", "#ffd257", "#c2256b", "<path d='M2 2L10 6 13 1 14 8 22 5 17 12 23 15 15 16 17 23 11 17 6 22 8 14 1 13 7 10Z' fill='#fff7d6' stroke='#070a20' stroke-width='1.500' stroke-linejoin='round'/><circle cx='11.500' cy='11.500' r='3' fill='#ffb52e'/>"), mitt: () => hand("#26327e", "#ffd257", "#ffd257", "#070a20"),
      bright: [[1, .78, .28], [1, .32, .62], [.34, .8, 1], [.96, .95, 1], [.62, .46, 1], [.35, .95, .7]],
      gold: [1, .78, .28], light: [1, .97, .88], tint: [.45, .8, 1], halo: [1, .78, .45],
      ground: [[.014, .12], [.02, .07], [.065, .22]], stars: 1, moon: { x: .3, y: .13, R: .045, col: [.9, .93, 1] },
      lake: { mul: [1, .95, 1], add: [.016, .022, .06], gl: [.75, .65, .9], bank: [.42, .44, .72] },
      wheel: true, show: ["star", "spokes", "willow", "round"], shade: [.62, .3, .9],
      fall: { v: 4, z: 6, n: .55, draw: flutter([[1, .78, .28], [1, .32, .62], [.34, .8, 1], [.96, .95, 1], [.62, .46, 1]]) },
      glass: { rim: [.75, .82, 1], floor: [1, .78, .34], air: [.03, .03, .12] },
      far(g, hx) {
        const r = seeded(7);
        for (const [y, c, w] of [[34, "#121840", 9], [22, "#1c2560", 8]]) for (let x = -hx - 8; x < hx + 8;) {
          const a = w * (.6 + r() * .8), h = y * (.45 + r() * .65); box(g, x, -h, a - .6, h, c); if (r() < .4) path(g, `M${x + a / 2} ${-h}v-5`, 0, c, .8);
          for (let i = 2; i < h - 1; i += 2.6) for (let j = 1; j < a - 1.6; j += 2) if (r() < .42) box(g, x + j, -h + i, 1, 1.3, r() < .7 ? "#ffd97a" : "#8fd0ff");
          x += a;
        }
      },
      right(g, lamp) {
        const s = fade(g, -8, 0, 8, 0, "#ffd890", "#d99a4a", "#8a5526");
        box(g, -11, -4, 22, 4, "#a8733a"); box(g, -7.5, -36, 15, 33, s); for (const x of [-4.8, 0, 4.8]) { box(g, x - 1, -33, 2, 27, "#6b4022"); for (let y = -32; y < -8; y += 5) box(g, x - .8, y, 1.6, 3, "#fff0b0"); }
        box(g, -9.5, -38, 19, 2.4, "#ffe3a0"); box(g, -8.8, -52, 17.6, 14, s); blob(g, 0, -45, 6.6, 6.6, "#5a3216"); blob(g, 0, -45, 5.9, 5.9, "#fffbe6");
        for (let i = 0; i < 12; i++) blob(g, sin(i / 12 * TAU) * 4.9, -45 - cos(i / 12 * TAU) * 4.9, .4, .4, "#5a3216");
        path(g, "M0 -45L-.8 -48.600M0 -45L-1 -49.900", 0, "#2a1408", .8); box(g, -9.8, -54, 19.6, 2.2, "#ffe3a0"); box(g, -6.5, -57, 13, 3, "#8a5526"); for (const x of [-4, 0, 4]) box(g, x - .9, -56.8, 1.8, 2.7, "#fff0b0");
        path(g, "M-7.500 -57L0 -67L7.500 -57Z", "#3a4aa8", "#ffd257", .7); lamp(0, -67.5, 1.3, [1, .9, .6]);
        for (const x of [-9.5, 9.5]) for (const y of [-38, -54]) lamp(x, y, .8, [1, .8, .35]);
        put(g, -18, 0, 1, g => { path(g, "M-3.500 0V-11Q-3.500 -14 -1.300 -16V-21H1.300V-16Q3.500 -14 3.500 -11V0Z", "#1f9a58"); box(g, -2.6, -10, 1, 9, "#7be3a4"); box(g, -1.6, -23, 3.2, 6, "#ffd257"); box(g, -3.5, -9.5, 7, 5.5, "#fff3cf"); box(g, -2, -7.6, 4, 1.6, "#c2256b"); }, -.12);
        for (const x of [15.5, 21]) { path(g, `M${x - 2} -13H${x + 2}L${x + 1.4} -6Q${x} -4.500 ${x - 1.4} -6Z`, "#ffd257", "#fff6d8", .5); path(g, `M${x} -5V-.6M${x - 2} -.4H${x + 2}`, 0, "#fff6d8", .7); }
      },
      strand: null,
      flyer: {
        w: 46, h: 11, n: 6, size: 1.12, lane: "sky", secs: 24, draw(g, f) {
          const w = x => sin(x * .28 - f / 6 * TAU) * .55; g.beginPath(); for (let x = 0; x <= 31; x += 1) g.lineTo(x, 2.4 + w(x)); for (let x = 31; x >= 0; x -= 1) g.lineTo(x, 9.4 + w(x)); g.fillStyle = "#fff5d2"; g.fill(); path(g, `M0 ${2.4 + w(0)}l2.500 3.500l-2.500 3.500Z`, "#0c1030");
          g.fillStyle = "#b0124f"; g.font = "800 4.600px Kanit,sans-serif"; g.textAlign = "center"; [..."HAPPY NEW YEAR"].forEach((k, i) => g.fillText(k, 4 + i * 1.93, 7.6 + w(4 + i * 2)));
          path(g, "M31 5.500L35 5.500", 0, "#ffd257", .4); path(g, "M34.500 3L35 6.500L43 7.500Q45.500 6.500 43.500 4.800L38 4.200L36 2Z", "#ff4b86"); path(g, "M37 5.600H42.500", 0, "#ffd257", 1.1); path(g, "M38 2.400H43", 0, "#ff9cc0", .9); blob(g, 40.3, 4.1, 1, .8, "#bfe6ff"); path(g, f % 2 ? "M45 3V8" : "M45 4.600V6.400", 0, "#fff", .6);
        }, trail: [[1, .8, .3], [1, .95, .85]]
      },
      base(g) {
        path(g, "M-.74 0H.74L.98 .6H-.98Z", fade(g, -1, 0, 1, 0, "#4a5bd0", "#2a378f", "#141c52")); path(g, "M-.76 .02H.76M-.97 .57H.97", 0, "#ffd257", .07);
        g.fillStyle = "#ffe08a"; g.font = "800 .42px Righteous,Kanit,sans-serif"; g.textAlign = "center"; g.fillText(YEAR, 0, .46);
      },
      skin(s, a, c, small, o) { const q = facet(s, a), w = q > .82 ? .75 : 0, k = .5 + q * .75; o[0] = mix(c[0] * k, 1, w); o[1] = mix(c[1] * k, 1, w); o[2] = mix(c[2] * k, 1, w); return q > .93 ? .35 : 0; },
      ink(d, u, v, p, t, o) { blend(o, [1, .97, .74], [1, .6, .14], clamp(v * 1.5 - .2)); if (abs(v - .52) < .05) blend(o, o, [1, 1, .9], .8); if (sin(t * 3 + p.h * 90) > .965) { o[0] = o[1] = o[2] = 1.3; } },
      voice: "bell", beat: .26, perc: "sleigh", tune: [[-2, 0], [3, 1], [3, 2.5], [3, 3], [7, 4], [5, 5], [3, 6.5], [5, 7], [7, 8], [3, 9], [3, 10.5], [7, 11], [10, 12], [12, 13]].map(([n, b]) => [hz(n + 12), b]),
      back(X) { if (!X.still && X.t > (X.a.next || 1) && X.phase === "idle") { X.a.next = X.t + 1.6 + random() * 2.2; X.firework(X.W * (random() < .5 ? .1 + random() * .24 : .64 + random() * .28), X.H * (.1 + random() * .2), X.H * (.07 + random() * .06), true); } }
    },
    {
      id: "lunar", name: "Lunar New Year", title: "Lunar New Year draw", pot: "lantern", head: "'Ma Shan Zheng'", big: "Kanit",
      prizes: ["Gold ingot", "Red envelope", "Tea gift set", "Family banquet"],
      css: { bg: "#2a0a0e", deep: "#1a0508", ink: "#fff4dc", soft: "#e8bfa6", line: "#7d2f2c", hot: "#c8102e", mint: "#ffcf4a" }, swatch: ["#c8102e", "#ffcf4a", "#ff8fb0"],
      wand: () => stick("#1a0508", "#c8102e", "#ffcf4a", "<path d='M2 2Q9 3 15 9L18 13 13 18 9 15Q3 9 2 2Z' fill='#3a2320' stroke='#fff4dc' stroke-width='1.500' stroke-linejoin='round'/><path d='M12 17L17 12 20 15 15 20Z' fill='#ffcf4a' stroke='#1a0508' stroke-width='1.200'/>"), mitt: () => hand("#c8102e", "#ffcf4a", "#ffcf4a", "#1a0508"),
      bright: [[1, .16, .14], [1, .78, .26], [1, .44, .16], [1, .93, .78], [1, .5, .66], [.3, .82, .62]],
      gold: [1, .78, .26], light: [1, .95, .8], tint: [1, .5, .66], halo: [1, .5, .24],
      ground: [[.06, .22], [.012, .045], [.026, .05]], stars: .6, moon: { x: .33, y: .17, R: .085, col: [1, .88, .56] },
      lake: { mul: [1, .85, .8], add: [.05, .012, .016], gl: [.9, .5, .28], bank: [.62, .3, .22] },
      show: ["blossom", "spokes", "coin", "willow"], shade: [.75, .06, .08],
      fall: { v: 2.4, z: 3.5, n: .6, draw: flutter([[1, .55, .7], [1, .75, .84], [1, .42, .58]]) },
      glass: { rim: [1, .5, .3], floor: [1, .74, .26], air: [.16, .02, .025] },
      far(g, hx) {
        const m = (y, c, s, p) => { g.beginPath(); g.moveTo(-hx - 9, 0); for (let x = -hx - 9; x <= hx + 9; x += 1.5) g.lineTo(x, -y - s * (sin(x * .07 + p) + .5 * sin(x * .17 + p * 2))); g.lineTo(hx + 9, 0); g.fillStyle = c; g.fill(); };
        m(22, "#33101c", 7, 1); m(12, "#4a161e", 4, 3); for (let x = -hx; x < hx; x += 22) { const y = 12 + 4 * (sin(x * .07 + 3) + .5 * sin(x * .17 + 6)); box(g, x - 2, -y - 5, 4, 6, "#8f3a2e"); box(g, x - 2.8, -y - 6, 5.6, 1.3, "#c96a44"); box(g, x - .6, -y - 3.6, 1.2, 1.6, "#ffcf4a"); }
      },
      left(g, lamp) {
        box(g, -24, -3, 48, 3, "#b98a5a"); box(g, -20, -5.5, 40, 2.6, "#dcb07a");
        for (let i = 0; i < 5; i++) {
          const w = 17 - i * 2.7, y = -5.5 - i * 10.2;
          box(g, -w, y - 8, w * 2, 8, fade(g, -w, 0, w, 0, "#ff4a38", "#c3202a", "#7a1018"));
          for (let x = -w + 1; x < w; x += 4.2) box(g, x, y - 8, 1, 8, "#ffc24a"); for (let x = -w + 2.6; x < w - 1; x += 4.2) box(g, x, y - 6.2, 2.1, 4.4, i % 2 || abs(x) > 3 ? "#ffe690" : "#7a1018");
          const r = y - 8; path(g, `M${-w - 7} ${r - 3.4}Q${-w} ${r + .3} ${-w * .6} ${r - 4.6}H${w * .6}Q${w} ${r + .3} ${w + 7} ${r - 3.4}Q${w} ${r + 2.6} 0 ${r + 1.7}Q${-w} ${r + 2.6} ${-w - 7} ${r - 3.4}Z`, fade(g, 0, r - 5, 0, r + 2, "#3fc4a0", "#146a5a"), "#ffcf4a", .7);
          for (const s of [-1, 1]) lamp(s * (w + 6), r, 1.15, [1, .3, .16]);
        }
        path(g, "M-3 -60.500L0 -68L3 -60.500Z", "#ffcf4a"); lamp(0, -68, 1, [1, .85, .4]);
      },
      right(g, lamp) {
        const r = seeded(21), tips = [];
        const grow = (x, y, a, l, w) => { const x2 = x + cos(a) * l, y2 = y + sin(a) * l; path(g, `M${x} ${y}Q${x + cos(a - .3) * l * .5} ${y + sin(a - .3) * l * .5} ${x2} ${y2}`, 0, w > 1.6 ? "#7d4a38" : "#a8644a", w); if (l < 6) { tips.push([x2, y2]); return; } if (l < 13) tips.push([x2, y2]); const n = l > 14 ? 3 : 2; for (let i = 0; i < n; i++) grow(x2, y2, a + (i - (n - 1) / 2) * .85 + (r() - .5) * .4, l * (.62 + r() * .16), w * .62); };
        path(g, "M-24 0Q0 -7 24 0Z", "#8a4a36"); grow(0, -2, -1.62, 20, 4.4);
        for (const [x, y] of tips) for (let i = 0; i < 4; i++) { const a = x + (r() - .5) * 6, b = y + (r() - .5) * 5, s = 1 + r() * .8; blob(g, a, b, s, s, ["#ff7fa6", "#ffb3c8", "#e8527e"][i % 3]); blob(g, a, b, .4, .4, "#fff2b0"); }
        for (const [x, y] of [[-14, -23], [-4, -19], [8, -22], [17, -25]]) { path(g, `M${x} ${y}v-9`, 0, "#ffcf4a", .35); put(g, x, y + 2, 2.7, g => lantern(g, 1, "#ff3a2a", "#b0141c")); lamp(x, y + 2, 1.1, [1, .6, .25]); }
      },
      strand: { gap: 13, w: 5, h: 8.5, draw: (g, i) => put(g, 2.5, 3.8, 1.95, g => lantern(g, 1, i % 3 === 1 ? "#ffc23a" : "#ff3a2a", i % 3 === 1 ? "#c97a12" : "#b0141c")) },
      flyer: {
        w: 15, h: 13, n: 4, size: 1.15, lane: "sky", secs: 22, draw(g, f) {
          const o = f % 4 < 2 ? 0 : .8; path(g, "M1 6Q3 3 6 3.500L5 .5L8 3L10 .6L10.200 3.600Q14.500 4 14.700 6.600L10 7.400Q6 10 1.500 9Z", "#ff3b22", "#ffcf4a", .4);
          path(g, `M9 7.600L14 ${8 + o}Q12 ${10.4 + o} 7 ${9.6 + o}Z`, "#c8102e", "#ffcf4a", .4); path(g, `M10.500 7.400v1M12.500 7.200v1`, 0, "#fff", .6);
          blob(g, 9.6, 5, 1.15, 1.1, "#fff"); blob(g, 10, 5, .5, .55, "#1a0508"); path(g, "M13.500 5.800Q16 9 13.800 12M12.500 9.500Q12 12 10 12.500M4 5Q1 3 .5 .8M3 7.500Q.8 7 .4 4.500", 0, "#ffe08a", .55); blob(g, 13.6, 5.2, .5, .4, "#ffcf4a");
        },
        // a long body follows the head in a travelling wave
        body(X, x, y, sp) {
          const n = 46, st = 1.15 * X.U, e = X.L.art.e; const at = i => [x + 2 * X.U - i * st / X.A, y + sp.h * .55 + (sin(X.t * 2.6 - i * .2) - sin(X.t * 2.6)) * min(1, i / 8) * 2.6 * e];
          for (let i = n; i > 0; i--) { const [a, b] = at(i), r = (1.9 * min(1, (n - i) / 16 + .25)) * e; if (i % 12 === 5) { X.dot(a, b + r + .8 * e, .9 * e, [1, .74, .2], 1); X.dot(a + 1.4 * e / X.A, b + r + 1.9 * e, .6 * e, [1, .74, .2], 1); } X.dot(a, b, r, i % 3 ? [1, .2, .12] : [1, .62, .16], 1.05); X.dot(a, b + r * .55, r * .5, [1, .8, .34], .95); if (i % 2) X.dot(a, b - r - .3 * e, .55 * e, [1, .82, .3], 1.1); }
          const [a, b] = at(n + 1); X.dot(a, b, 1.1 * e, [1, .8, .3], 1.1);
        }, trail: [[1, .78, .26], [1, .4, .16]]
      },
      base(g) {
        path(g, "M-.72 -.02H.72L.8 .14Q.64 .3 .9 .44L1.04 .6H-1.04L-.9 .44Q-.64 .3 -.8 .14Z", fade(g, -1, 0, 1, 0, "#ff4a38", "#c8102e", "#6d0a14")); path(g, "M-.74 .02H.74M-1 .57H1M-.8 .16H.8", 0, "#ffcf4a", .055);
        for (const x of [-.56, 0, .56]) path(g, `M${x - .2} .42q.02 -.13 .12 -.1q.06 -.13 .16 -.02q.13 -.04 .12 .12Z`, "#ffcf4a");
      },
      top(g) { path(g, "M-.34 .16Q0 .04 .34 .16V.3Q0 .18 -.34 .3Z", "#ffcf4a", "#a86a12", .02); path(g, "M0 .1V0M-.1 .02H.1", 0, "#ffcf4a", .05); },
      skin(s, a, c, small, o) { if (abs(s) > .84) { o[0] = 1; o[1] = .76; o[2] = .26; return .05; } const k = .62 + .5 * abs(sin(a * TAU * 4)); o[0] = c[0] * k + .1; o[1] = c[1] * k + .03; o[2] = c[2] * k; return abs(sin(a * TAU * 4)) < .16 ? .12 : 0; },
      ink(d, u, v, p, t, o) { blend(o, [1, .93, .5], [1, .3, .1], clamp(v * 1.35 - .25)); if (sin(u * .8) * sin(v * 16 - u * .35) > .86) blend(o, o, [1, .97, .7], .7); },
      drop: { w: 5, h: 7, draw: (g, i) => { box(g, .4, .4, 4.2, 6.2, i % 3 ? "#e8202c" : "#ffb52e"); path(g, "M.4 .4L2.500 2.600L4.600 .4", 0, "#ffcf4a", .5); blob(g, 2.5, 3.9, 1.05, 1.05, i % 3 ? "#ffcf4a" : "#c8102e"); } },
      voice: "pluck", beat: .3, perc: "drum", tune: [[7, 0], [7, 1], [10, 1.5], [12, 2], [15, 2.5], [15, 3], [12, 3.5], [10, 4], [10, 5], [12, 5.5], [10, 6]].map(([n, b]) => [hz(n), b])
    },
    {
      id: "songkran", name: "Songkran", title: "Songkran lucky draw", pot: "water bowl", head: "Pattaya", big: "Pattaya",
      prizes: ["Giant water blaster", "Beach towel set", "Waterproof speaker", "Beach resort stay"],
      css: { bg: "#0b3a4a", deep: "#06242f", ink: "#f4fcff", soft: "#aadbe3", line: "#2b7086", hot: "#0b72b8", mint: "#ffd23e" }, swatch: ["#1fa8e0", "#ffd23e", "#ff6f91"],
      wand: () => stick("#06242f", "#ffd23e", "#ff6f91", "<path d='M2 2Q16 4 18 12A7 7 0 1 1 6 16Q2 11 2 2Z' fill='#39b9f2' stroke='#fff' stroke-width='1.800' stroke-linejoin='round'/><path d='M8 14a4 4 0 0 0 4 4' stroke='#fff' stroke-width='1.800' fill='none' stroke-linecap='round'/>"), mitt: () => hand("#ffd23e", "#7a4a00", "#1fa8e0", "#06242f"),
      bright: [[1, .3, .42], [1, .82, .22], [.2, .72, 1], [1, .98, .92], [1, .55, .18], [.36, .88, .5]],
      gold: [1, .84, .36], light: [.86, .97, 1], tint: [.3, .78, 1], halo: [1, .8, .5],
      ground: [[.02, .6], [.23, .27], [.4, .12]], spread: 2, sea: [.02, .27, .33], stars: .12, moon: { x: .37, y: .43, R: .095, col: [1, .86, .42], sun: true },
      lake: { mul: [.75, .9, .95], add: [.02, .12, .15], gl: [.8, .85, .7], bank: [.95, .78, .48] },
      show: ["splash", "star", "plumeria", "spokes"], shade: [.04, .3, .5],
      fall: { v: 3, z: 6, n: .4, draw(f, X) { if (f.z < .35) return; if (f.p > 3.4) X.dot(f.x, f.y, f.z * .5 * X.U, [.5, .86, 1], .5 + f.z * .5); else flutter([[1, .97, .86], [1, .9, .5], [1, .62, .72]])(f, X); } },
      glass: { rim: [.8, .97, 1], floor: [.14, .56, .82], air: [.03, .13, .19], level: .02 },
      far(g, hx) {
        const c = (x, y, s) => { for (const [a, b, r] of [[-8, 0, 3], [-3, -1.6, 4], [3, -1, 3.6], [8, .3, 2.6]]) blob(g, x + a * s, y + b * s, r * 1.7 * s, r * .75 * s, "#e8916a"); blob(g, x, y + 1.6 * s, 13 * s, 1.1 * s, "#a85a62"); };
        if (hx > 45) { c(-hx * .2 - 14, -57, .8); c(hx * .88, -61, 1); } c(-hx * .9, -52, 1);
        g.beginPath(); g.moveTo(-hx - 9, 0); for (let x = -hx - 9; x <= hx + 9; x += 1) g.lineTo(x, -7 - 2.4 * sin(x * .09) - 1.6 * abs(sin(x * .55)) - sin(x * 1.9) * .6); g.lineTo(hx + 9, 0); g.fillStyle = "#8c4a4e"; g.fill();
        for (let x = -hx + 6; x < hx; x += 27) put(g, x, -7, .42, g => palm(g, 30, 4, "#a85a4a"));
      },
      left(g, lamp) {
        // a painted elephant with its trunk up; the spray is added live from the tip
        const sk = fade(g, 0, -34, 0, 0, "#a9c4e6", "#6f8dbd", "#4a6396");
        put(g, -24, 0, 1, g => { path(g, "M-8 0L-5.500 -5H5.500L8 0ZM-5 -5L-3 -11H3L5 -5ZM-2.500 -11L0 -20L2.500 -11Z", "#f2c878", "#c98f44", .6); for (const [x, y, c] of [[-6, -5, "#ff4b6b"], [6, -5, "#39b9f2"], [0, -20, "#ffd23e"], [-3, -11, "#4ecb6a"], [3, -11, "#ff8a2e"]]) path(g, `M${x} ${y}v-7l4.500 1.700l-4.500 1.700`, c, "#fff4d8", .4); });
        path(g, "M-17 -20Q-22 -16 -21 -9", 0, "#4a6396", 1.3); blob(g, -21, -8, 1, 1.6, "#32466e");
        for (const [x, c] of [[-14, "#4a6396"], [-1, "#4a6396"]]) { box(g, x, -14, 5.6, 14, c); }
        blob(g, -4, -21, 14.5, 10.5, sk); for (const x of [-9, 3.5]) { box(g, x, -15, 6, 15, sk); for (let i = 0; i < 3; i++) blob(g, x + 1.1 + i * 1.9, -.6, .7, .7, "#fff4d8"); }
        path(g, "M-13 -30Q-4 -34 6 -31L8 -16Q-3 -12 -14 -16Z", "#e8265a", "#ffd23e", 1.1); path(g, "M-13 -18.500L-10.500 -16.500L-8 -18L-5.500 -15.500L-3 -17.500L-.5 -15.500L2 -17.500L4.500 -15.800L7 -18", 0, "#ffd23e", 1); for (const [x, y] of [[-9, -22], [-2, -22], [-5.5, -28]]) { blob(g, x, y, 1.9, 1.9, "#ffd23e"); blob(g, x, y, .8, .8, "#1fa8e0"); }
        path(g, "M20 -28Q28 -22 28.500 -32Q28.700 -38 25.500 -42", 0, "#7f9cc9", 4.4); path(g, "M19 -29Q27 -24 27.200 -32Q27.300 -38 24.500 -41.500", 0, "#b9d0ee", 1.2);
        blob(g, 14, -29, 8, 8, sk); path(g, "M17 -23Q21 -19.500 24 -22", 0, "#fff8e8", 1.7);
        blob(g, 8, -28, 5.4, 7.4, "#5f7dae", .15); blob(g, 8.3, -27.5, 3.5, 5.4, "#f2a0b2", .15); blob(g, 16.8, -31, 1.25, 1.35, "#fff"); blob(g, 17.1, -31, .7, .8, "#141c30");
        for (let i = 0; i < 6; i++) blob(g, 9 + i * 2, -36.6 + abs(i - 2.5) * .5, 1.35, 1.35, i % 2 ? "#ffd23e" : "#ff6f91");
      },
      right(g, lamp) {
        put(g, 23, 0, 1, g => palm(g, 44, 4)); put(g, -25, 0, 1, g => palm(g, 30, -4));
        const G = "#ffd23e"; box(g, -20, -3, 36, 3, "#f4e6cf"); box(g, -18, -5.4, 32, 2.6, "#d9bf9c"); box(g, -14.5, -19, 25, 14, "#fff3de"); box(g, 3, -19, 7.5, 14, "#dcbf9e");
        for (let x = -14.5; x < 11; x += 4.7) { box(g, x, -19, 1.6, 14, G); } path(g, "M-4.800 -5.400V-13Q-2 -18 .8 -13V-5.400Z", "#a0202e", G, .8);
        put(g, -2, -18, 1, g => gable(g, 18, 26, fade(g, 0, -26, 0, 0, "#ff8a3a", "#c8401c"), G)); path(g, "M-10 -19Q-5 -22 -2 -29.500Q1 -22 6 -19Z", "#1f8a5a", G, .8); blob(g, -2, -22.3, 1.5, 1.7, G);
        for (const x of [-20, 16]) lamp(x, -20.5, .9, [1, .85, .35]); lamp(-2, -49, 1, [1, .9, .5]); for (let i = 0; i < 7; i++) lamp(-14 + i * 4, -3.6, .7, [[1, .3, .42], [1, .82, .22], [.2, .72, 1]][i % 3]);
      },
      strand: { gap: 5, w: 4.6, h: 5.2, draw: (g, i) => { path(g, "M.2 0H4.400L2.300 5Z", ["#ff4b6b", "#ffd23e", "#39b9f2", "#fff8ea", "#ff8a2e", "#4ecb6a"][i % 6]); path(g, "M1.500 1.200H3.100", 0, "#fff", .4); } },
      flyer: {
        w: 27, h: 19, n: 2, size: 1.1, lane: "shore", secs: 21, draw(g, f) {
          const b = f * .35; path(g, `M3 ${4 + b}Q4 ${1.8 + b} 7 ${1.8 + b}H19Q22 ${2 + b} 23 ${4.6 + b}Z`, "#1f8fe0", "#ffd23e", .6); path(g, `M4.500 ${4 + b}V${11 + b}M12.500 ${4 + b}V${11 + b}M21.500 ${4.500 + b}L23 ${10 + b}`, 0, "#ffd23e", .7);
          for (const [x, y, c, s] of [[7.4, 8.4, "#ff4b6b", "#ffcf9c"], [10.4, 8.2, "#4ecb6a", "#e8a878"], [17.3, 8.6, "#ffd23e", "#ffcf9c"]]) { blob(g, x, y + 2.4 + b, 1.7, 2.3, c); blob(g, x, y - .4 + b, 1.25, 1.3, s); path(g, `M${x - 1.2} ${y - .8 + b}Q${x} ${y - 2.9 + b} ${x + 1.2} ${y - .8 + b}Z`, "#2a1a14"); }
          path(g, `M7 ${9.6 + b}L3.500 ${7.6 + b}`, 0, "#ffcf9c", .8); path(g, `M4.800 ${6.9 + b}L.8 ${5 + b}`, 0, "#ff8a2e", 1.5); path(g, `M4 ${8 + b}l.6 1.600`, 0, "#39b9f2", .9);
          path(g, `M2.500 ${11 + b}H14.500L16 ${12.6 + b}H19L20.500 ${9.8 + b}H23.500Q26 ${11 + b} 26 ${14 + b}L25 ${15.4 + b}H3Z`, "#e8265a", "#ffd23e", .55); path(g, `M4 ${13.2 + b}H13`, 0, "#ffd23e", .8); blob(g, 25.2, 12.4 + b, .8, .9, "#fff8d0");
          for (const x of [6.5, 22]) { blob(g, x, 16, 2.7, 2.7, "#1a2230"); blob(g, x, 16, 1.3, 1.3, "#cfd8e2"); path(g, f ? `M${x - 1.2} 16h2.400` : `M${x} 14.800v2.400`, 0, "#1a2230", .5); }
        }, spray: true
      },
      base(g) {
        const m = fade(g, -.9, 0, .9, 0, "#86b4d6", "#4d7596", "#9cc9e8", "#3f6484", "#223a50");
        path(g, "M-.98 -.16Q-.92 .4 -.44 .47L-.52 .6H.52L.44 .47Q.92 .4 .98 -.16Q0 .12 -.98 -.16Z", m); path(g, "M-.98 -.16Q0 .12 .98 -.16", 0, "#fff", .06);
        for (let i = -4; i < 5; i++) path(g, `M${i * .185} .4Q${i * .2 - .09} .26 ${i * .2} .15Q${i * .2 + .09} .26 ${i * .185} .4Z`, 0, "#e4f2fb", .028);
        for (let i = 0; i < 19; i++) { const x = -.9 + i * .1, y = -.06 + .15 * (1 - x * x) + .02; blob(g, x, y, .055, .06, i % 6 === 3 ? "#ff4b6b" : "#fffdf0"); }
        path(g, "M0 .14V.32", 0, "#fffdf0", .06); blob(g, 0, .36, .08, .08, "#ff4b6b");
      },
      skin(s, a, c, small, o) { if (abs(s) > .9 || floor(a * 6) % 2) { o[0] = 1; o[1] = .98; o[2] = .94; } else { const k = c[2] > .85 && c[0] > .9 ? .25 : 1; o[0] = c[0] * k; o[1] = c[1] * (k < 1 ? .75 : 1); o[2] = c[2]; } return 0; },
      ink(d, u, v, p, t, o) { const l = .46 + .07 * sin(u * .45 + t * 2) + .04 * sin(u * 1.1 - t * 3), k = v - l; if (k < 0) blend(o, [1, .97, .8], [1, .82, .26], clamp(v * 2)); else if (k < .07) o[0] = o[1] = o[2] = 1.05; else blend(o, [.3, .82, 1], [.05, .45, .9], clamp(k * 2)); },
      drop: { w: 5, h: 6, draw: (g, i) => { const c = ["#ff4b6b", "#ffd23e", "#39b9f2", "#fff8ea", "#ff8a2e", "#4ecb6a"][i]; blob(g, 2.5, 3.5, 2.1, 2.3, c); path(g, "M1.700 .5H3.300L2.500 1.600Z", c); blob(g, 1.8, 2.7, .5, .7, "#fff"); } },
      voice: "wood", beat: .2, perc: "ching", tune: [[10, 0], [12, .5], [15, 1], [12, 1.5], [10, 2], [7, 2.5], [10, 3], [12, 4], [15, 4.5], [17, 5], [15, 6], [12, 6.5], [10, 7], [7, 7.5], [5, 8], [7, 9], [10, 9.5], [15, 10]].map(([n, b]) => [hz(n), b]),
      make(X) { X.a.kite = [0, 1, 2].map(i => X.S.sprite(9 * X.k, 9 * X.k, g => { g.scale(X.k, X.k); const c = ["#ff4b6b", "#ffd23e", "#39b9f2"]; path(g, "M4.500 .3L8.600 4L4.500 8.700L.4 4Z", c[i], "#fff8ea", .5); path(g, "M4.500 .3V8.700M.4 4H8.600", 0, c[(i + 1) % 3], .6); })); },
      back(X) {
        const { U, A, k } = X;
        if (X.wide) X.a.kite.forEach((sp, i) => {
          const x = X.W / 2 + [-.86, -.3, .9][i] * X.L.hw / A + sin(X.t * .7 + i * 2) * 3 * k / A - X.M.px * 3, y = X.H * [.2, .1, .15][i] + sin(X.t * 1.1 + i) * 2 * k;
          for (let j = 0; j < 16; j++) X.dot(x + (sin(X.t * 3 - j * .5 + i) * j * .12 * k) / A, y + (4 + j * .85) * k, (j % 4 ? .28 : .75) * k, X.th.bright[(i + (j >> 2)) % 6], .9);
          X.S.stamp(sp, x - sp.w / 2, y - sp.h / 2, 1.05);
        });
        if (X.still) return;
        const [x, y] = X.pt("left", 25.5, -42), s = X.place.left.s * k, p = .75 + .25 * sin(X.t * 2.3);
        for (let i = 0; i < 9; i++) X.spark({ x, y, vx: (6 + random() * 17) * s * p / A, vy: -(17 + random() * 9) * s * p, l: 1, d: .5 + random() * .25, g: 27 * s, k: .15, f: .5, c: random() < .55 ? [.45, .84, 1] : [.92, .99, 1] });
      }
    },
    {
      id: "halloween", name: "Halloween", title: "Halloween lucky draw", pot: "cauldron", head: "Creepster", big: "Creepster",
      prizes: ["Candy bucket", "Cinema tickets", "Horror box set", "Haunted hotel stay"],
      css: { bg: "#170d22", deep: "#0e0716", ink: "#fff3e4", soft: "#cdb8de", line: "#553a78", hot: "#c4460a", mint: "#ff9b2f" }, swatch: ["#ff8a22", "#6d3fb0", "#7be03a"],
      wand: () => stick("#0e0716", "#8f5630", "#c98a4a", "<path d='M2 2L20 7 7 20Z' fill='#ff8a22' stroke='#0e0716' stroke-width='1.500' stroke-linejoin='round'/><path d='M2 2L10 4.200 4.200 10Z' fill='#fff8e8'/><path d='M20 7L7 20 5.700 15.700 15.700 5.700Z' fill='#ffd23e'/>"), mitt: () => hand("#7be03a", "#1d3d0c", "#6d3fb0", "#0e0716"),
      bright: [[1, .5, .1], [.68, .36, 1], [.5, .95, .24], [1, .93, .8], [1, .76, .24], [1, .24, .3]],
      gold: [1, .62, .16], light: [1, .95, .84], tint: [.68, .4, 1], halo: [.7, .42, 1],
      ground: [[.028, .2], [.012, .062], [.055, .13]], stars: .5, moon: { x: .34, y: .22, R: .125, col: [1, .74, .34] },
      lake: { mul: [.9, .95, .8], add: [.03, .045, .04], gl: [.5, .75, .4], bank: [.34, .24, .42] },
      show: ["pumpkin", "spokes", "bat", "round"], shade: [.42, .14, .7],
      fall: { v: 2.6, z: 4, n: .45, draw: flutter([[.95, .42, .08], [.7, .26, .06], [.85, .6, .14], [.5, .24, .66]]) },
      glass: { rim: [.72, .56, 1], floor: [.36, .9, .2], air: [.075, .025, .13] },
      far(g, hx) {
        const m = (y, c, s, p) => { g.beginPath(); g.moveTo(-hx - 9, 0); for (let x = -hx - 9; x <= hx + 9; x += 1.5) g.lineTo(x, -y - s * sin(x * .06 + p)); g.lineTo(hx + 9, 0); g.fillStyle = c; g.fill(); };
        m(13, "#33204e", 5, 1); m(6, "#452a66", 2.5, 4);
        const r = seeded(5); for (let x = -hx + 3; x < hx; x += 8 + r() * 7) { const s = .8 + r() * .5; put(g, x, -4.5 - 2.5 * sin(x * .06 + 4), s, g => { path(g, "M-1.800 0V-4Q-1.800 -6 0 -6T1.800 -4V0Z", "#8d7fa6"); path(g, "M0 -4.800V-2M-1 -3.900H1", 0, "#40305c", .5); }, (r() - .5) * .3); }
      },
      left(g, lamp) {
        path(g, "M-35 0Q-22 -9 0 -9T35 0Z", "#3b2456"); const w = fade(g, -16, 0, 16, 0, "#9470c4", "#6a4a94", "#453063"), rf = "#33205a", ed = "#b48be8";
        const win = (x, y, a, b) => { path(g, `M${x} ${y}V${y - b}Q${x + a / 2} ${y - b - a * .7} ${x + a} ${y - b}V${y}Z`, "#ffc23a"); path(g, `M${x + a / 2} ${y}V${y - b - 1}M${x} ${y - b * .55}H${x + a}`, 0, "#5a3a20", .5); };
        box(g, -17, -30, 24, 22, w); box(g, 6, -42, 11, 34, w); box(g, -24, -20, 8, 12, "#5b3f80");
        path(g, "M-25.500 -20Q-22 -22 -20 -28Q-18 -22 -14.500 -20Z", rf, ed, .6); path(g, "M-19.500 -30Q-13 -33 -11 -43H1Q3 -33 9.500 -30Z", rf, ed, .7); path(g, "M3.500 -42Q9 -45 11.500 -62Q14 -45 19.500 -42Z", rf, ed, .7); box(g, -14, -46, 3, 9, "#7b5aa8");
        path(g, "M-8 -30L-5 -37.500L-2 -30Z", "#7b5aa8", ed, .5); win(-6, -31, 2, 2.4);
        win(-14, -20, 3.2, 5); win(-6.6, -20, 3.2, 5); win(1, -20, 3.2, 5); win(-14, -10.500, 3.2, 3.6); win(1, -10.500, 3.2, 3.6); win(9.7, -32, 3.6, 5.5); win(9.7, -20, 3.6, 5.5); win(-21.7, -12, 3, 4);
        path(g, "M-6.800 -8.500V-14.500Q-5 -17.500 -3.200 -14.500V-8.500Z", "#241238", ed, .5); path(g, "M-7.500 -8.500H-2.500L-1 -5H-9Z", "#8d7fa6"); path(g, "M11.500 -61.500V-64M13 -68.500A2.600 2.600 0 1 0 13.300 -64.600A2.100 2.100 0 1 1 13 -68.500Z", "#ffc23a", ed, .5);
        for (let x = -33; x < 34; x += 3) path(g, `M${x} ${-1.500 - 6 * cos(x / 36 * 1.4)}v-4.500`, 0, "#1c1030", .8);
        lamp(11.5, -36.5, 1, [1, .85, .35]); lamp(-5, -16, .8, [.5, 1, .3]);
      },
      right(g, lamp) {
        path(g, "M-26 0Q-4 -8 26 0Z", "#452a66"); const b = "#8a5c46", h = "#c08a66";
        for (const [d, w] of [["M2 0Q-1 -14 3 -26", 6.500], ["M3 -24Q1 -36 -9 -44", 4], ["M3 -24Q9 -36 7 -52", 4], ["M-5 -39Q-16 -40 -22 -34", 2.200], ["M-8 -43Q-14 -52 -12 -60", 2], ["M7 -38Q17 -42 23 -36", 2.400], ["M7 -46Q14 -52 20 -58", 1.900], ["M7 -51Q3 -58 4 -64", 1.500], ["M16 -40Q20 -46 25 -47", 1.300], ["M-14 -40Q-19 -46 -25 -47", 1.300], ["M-12 -52Q-17 -56 -20 -62", 1.200], ["M-2 -2Q-7 -1 -9 0M6 -2Q11 -2 14 0", 2]]) { path(g, d, 0, b, w); }
        path(g, "M.5 -2Q-2.500 -14 1.500 -26Q-1 -36 -9 -43.500", 0, h, 1); blob(g, 2.2, -14, 1.5, 2.3, "#2a1626");
        for (const [x, y, s] of [[-19, -28, 3], [20, -29, 3.3], [-9, -34, 2.3], [13, -33, 2.3]]) { path(g, `M${x} ${y}v-8`, 0, "#cdb8de", .35); put(g, x, y + s * .6, s, g => pumpkin(g, 1)); lamp(x, y + s * .5, .8, [1, .8, .25]); }
        put(g, -15, -5.6, 6.6, g => pumpkin(g, 1)); put(g, 17, -4.8, 5.4, g => pumpkin(g, 1)); put(g, 7, -3.8, 4.2, g => pumpkin(g, 1)); put(g, -24, -2.8, 3, g => pumpkin(g, 1, false));
        lamp(-15, -4, 1.4, [1, .8, .25]); lamp(17, -3.4, 1.2, [1, .8, .25]);
      },
      strand: { gap: 10, w: 5, h: 5.4, draw: (g, i) => i % 3 === 2 ? (path(g, "M.7 5.200V2.400Q.9 .3 2.500 .3T4.300 2.400V5.200L3.400 4.300L2.500 5.200L1.600 4.300Z", "#f4ecff"), blob(g, 1.8, 2.2, .4, .55, "#241238"), blob(g, 3.2, 2.2, .4, .55, "#241238")) : i % 3 ? blob(g, 2.5, 2.6, 1.5, 1.9, "#a866ff") : put(g, 2.5, 3, 2.1, g => pumpkin(g, 1)) },
      flyer: {
        w: 26, h: 17, n: 4, size: 1.12, lane: "sky", secs: 17, draw(g, f) {
          const w = sin(f / 4 * TAU) * .9; path(g, "M3 13L25 9.500", 0, "#c98a4a", 1); path(g, `M7.500 11.200L.6 ${10.5 + w * .4}L.2 14L1.500 16.200L8 13.600Z`, "#f0b04a", "#8f5630", .4);
          path(g, `M13 4.500Q7 5 ${3 + w} ${3.5 + w}Q6 9 10 12.300H17.500Q18 7 15.500 4.800Z`, "#8a4fe0"); path(g, `M13 5Q9 7 ${6 + w} ${5.4 + w}`, 0, "#c79bff", .6); path(g, "M14.500 7L19 10.300", 0, "#8a4fe0", 1.7); blob(g, 19.3, 10.4, .7, .6, "#7be03a");
          path(g, "M13 11.800L16.500 14.600L18.500 14.400", 0, "#ff8a22", 1.2); blob(g, 15.4, 4.2, 1.6, 1.55, "#7be03a"); path(g, "M16.800 4.200L18.600 5L16.500 5.300Z", "#7be03a"); blob(g, 16, 3.8, .35, .35, "#0e0716"); path(g, `M14 3.600Q11 5 ${10 + w * .5} 7.500`, 0, "#ff8a22", .9);
          path(g, "M11.500 3.400L18.800 2.300Q18 1.700 17 1.700Q15.500 .2 12 -.2Q12.800 1.200 13 2.700Z", "#6a35bd", "#c79bff", .4); path(g, "M13 2.800L17 2.100", 0, "#ff8a22", .7);
        }, trail: [[.6, 1, .3], [.75, .45, 1]]
      },
      base(g) {
        path(g, "M-.6 .44L-.72 .6M.6 .44L.72 .6", 0, "#4a5c7a", .12); path(g, "M-.92 -.14Q-1.160 .34 -.62 .55H.62Q1.160 .34 .92 -.14Q0 .12 -.92 -.14Z", fade(g, -1, 0, 1, 0, "#6f86a8", "#34435e", "#141b2c"));
        path(g, "M-.96 -.16Q0 .1 .96 -.16", 0, "#a9c0dc", .11); path(g, "M-.93 -.2Q0 .06 .93 -.2L.9 -.06Q.84 .24 .75 -.01Q.62 .04 .57 .14Q.48 .42 .4 .08Q.2 .07 .12 .22Q.03 .4 -.05 .09Q-.25 .08 -.34 .3Q-.44 .4 -.47 .06Q-.62 .02 -.68 .12Q-.78 .24 -.84 -.05Z", "#7bf03a", "#d6ff9a", .025);
        for (const [x, y, r] of [[-.7, -.16, .09], [.3, -.1, .11], [.62, -.17, .07], [-.2, -.1, .07]]) blob(g, x, y, r, r, "#c8ff7a");
      },
      skin(s, a, c, small, o) {
        const q = near(a, .75) * 2 * PI, x = (a - .75) * TAU * .92, y = -s * 1.25, eye = abs(abs(x) - .42) < .24 * (1 - clamp((-y - .02) / .42)) && y < .02 && y > -.42, m = abs(x) < .72 && y > .16 && y < .5 - x * x * .35 && (sin(x * 11) > -.55 || y > .3);
        if (q < 1 && (eye || m)) { o[0] = 1; o[1] = .88; o[2] = .36; return .45; }
        if (s > .93) { o[0] = .4; o[1] = .72; o[2] = .24; return 0; }
        const k = .55 + .55 * abs(sin(a * TAU * 4.5)), w = c[2] > c[0] || c[1] > c[0] || c[2] > .7 ? c : [1, .47, .09]; o[0] = w[0] * k; o[1] = w[1] * k; o[2] = w[2] * k; return 0;
      },
      ink(d, u, v, p, t, o) { const l = (.3 + .13 * sin(u * .55) + .11 * sin(u * 1.3 + 1) + .05 * sin(u * 2.9)) * min(1, .3 + t * .35), k = v - l; if (k < 0) blend(o, [.8, 1, .4], [.36, .92, .14], clamp(v * 3)); else if (k < .035) blend(o, [.1, .3, .05], [.1, .3, .05], 0); else blend(o, [1, .62, .16], [1, .3, .04], clamp(v * 1.2 - .2)); },
      drop: { w: 8, h: 5, draw: (g, i) => { const c = ["#ff8a22", "#a866ff", "#7be03a", "#fff0d8", "#ffc23a", "#ff4452"][i]; path(g, "M2.500 2.500L.4 .8V4.200ZM5.500 2.500L7.600 .8V4.200Z", c); blob(g, 4, 2.5, 2.1, 1.8, c); path(g, "M3.200 1.200Q4.600 2.500 3.600 4M4.800 1.200Q6 2.500 5 3.800", 0, "#fff", .5); } },
      voice: "organ", beat: .24, perc: "thunder", tune: [[12, 0], [10, .35], [12, .7], [10, 3.4], [8, 3.8], [7, 4.2], [5, 4.6], [4, 5], [5, 6.2], [0, 9], [-2, 9.35], [0, 9.7]].map(([n, b]) => [hz(n), b]),
      make(X) {
        const k = X.k; X.a.bat = [0, 1, 2, 3].map(f => X.S.sprite(13 * k, 8 * k, g => { g.scale(k, k); const w = [-2.6, -.8, 1.6, -.4][f], c = "#5a3a8c"; for (const s of [-1, 1]) { g.save(); g.translate(6.5, 4); g.scale(s, 1); path(g, `M0 -.8Q3 ${-1.500 + w} 6 ${w}Q4.800 ${.8 + w * .6} 4 ${1.6 + w * .5}Q3 .6 2 ${1.8 + w * .2}Q1 1 0 1.800Z`, c, "#a27be0", .3); g.restore(); } blob(g, 6.5, 4, 1, 1.5, c); path(g, "M5.700 3L5.900 1.700L6.500 2.600L7.100 1.700L7.300 3Z", c); blob(g, 6.1, 3.5, .3, .3, "#ffd23e"); blob(g, 6.9, 3.5, .3, .3, "#ffd23e"); }));
        X.a.ghost = X.S.sprite(9 * k, 12 * k, g => { g.scale(k, k); path(g, "M1 11.500V5Q1.300 .6 4.500 .6T8 5V11.500L6.800 10L5.600 11.500L4.500 10L3.300 11.500L2.200 10Z", "#e4d8ff"); blob(g, 3.3, 4.6, .75, 1.05, "#241238"); blob(g, 5.8, 4.6, .75, 1.05, "#241238"); blob(g, 4.5, 7.2, .7, .9, "#241238"); });
      },
      back(X) {
        const { S, a, t, W, H, A, k } = X, m = X.L.moon;
        for (let i = 0; i < 9; i++) { const q = i * 2.4 + t * (.16 + i % 3 * .05), r = (13 + i * 4.6) * k, x = m.x - X.M.px * 2.5 + cos(q) * r * 1.7 / A, y = m.y + H * .03 + sin(q * 1.7) * r * .42; S.stamp(a.bat[(t * 7 + i * 1.7 | 0) % 4], x - a.bat[0].w / 2, y, .85); }
        const [x, y] = X.pt("left", 25 + sin(t * .5) * 4, -26 + sin(t * 1.2) * 2.5); S.stamp(a.ghost, x, y, .75 + .2 * sin(t * 1.7));
      },
      front(X) { // mist over the marsh
        const { S, W, A, U, t } = X, w = X.L.water; for (let r = w - floor(7 * U); r < w + 6 * U; r++) for (let c = 0; c < W; c++) { const x = c * A / U, y = (r - w) / U, i = (sin(x * .11 + t * .35 + y * .5) + sin(x * .23 - t * .5 + y * .3) + .6) * .085 * (1 - abs(y) / 7.5); if (i > .02) { const n = r * W + c; S.R[n] += i * .8; S.G[n] += i * .7; S.B[n] += i; } }
      }
    },
    {
      id: "loykrathong", name: "Loy Krathong", title: "Loy Krathong lucky draw", pot: "krathong", head: "Charmonman", big: "Chonburi",
      prizes: ["Thai silk scarf", "Dinner voucher", "Spa gift card", "River cruise for two"],
      css: { bg: "#10153a", deep: "#090c24", ink: "#fff8ea", soft: "#bfc5ec", line: "#3d468c", hot: "#ad3a80", mint: "#ffc65c" }, swatch: ["#ff9ccb", "#ffc65c", "#4b57b8"],
      wand: () => stick("#090c24", "#fff3d8", "#ff9ccb", "<path d='M2 2Q17 6 18 13A6 6 0 1 1 7 16Q3 11 2 2Z' fill='#ff9a2e' stroke='#090c24' stroke-width='1.500' stroke-linejoin='round'/><path d='M6 6Q14 9 15 13A3 3 0 1 1 10 15Q7 12 6 6Z' fill='#fff0a8'/>"), mitt: () => hand("#ff9ccb", "#7a1f52", "#4ecb6a", "#090c24"),
      bright: [[1, .5, .74], [1, .76, .32], [.36, .86, .52], [1, .95, .84], [1, .5, .2], [.72, .56, 1]],
      gold: [1, .76, .34], light: [1, .95, .82], tint: [1, .58, .8], halo: [1, .7, .36],
      ground: [[.02, .13], [.028, .1], [.095, .27]], stars: 1, moon: { x: .33, y: .19, R: .115, col: [.97, .96, .86] },
      lake: { mul: [1, .95, 1], add: [.024, .03, .085], gl: [.85, .7, .6], bank: [.2, .3, .28] },
      show: ["lotus", "star", "willow", "spokes"], shade: [.5, .16, .46],
      fall: { v: -.7, z: -1.1, n: .22, draw(f, X) { const i = sin(X.t * (1 + f.z) + f.p * 3); if (i > 0) X.dot(f.x, f.y, (.1 + f.z * .3) * X.U, [.85, 1, .4], i * .8); } },
      glass: { rim: [1, .84, .72], floor: [.16, .34, .62], air: [.045, .04, .13], level: .5 },
      far(g, hx) {
        for (const [y, c, p] of [[17, "#222c62", 1], [9, "#2c3d5c", 4]]) { g.beginPath(); g.moveTo(-hx - 9, 0); for (let x = -hx - 9; x <= hx + 9; x += .7) g.lineTo(x, -y - 3 * sin(x * .05 + p) - 2.2 * abs(sin(x * .21 + p)) - .7 * sin(x * 1.3)); g.lineTo(hx + 9, 0); g.fillStyle = c; g.fill(); }
        const r = seeded(9); for (let x = -hx; x < hx; x += 5 + r() * 9) box(g, x, -2 - r() * 4, 1.2, 1.4, "#ffc65c");
      },
      left(g, lamp) {
        const s = w => fade(g, -w, 0, w, 0, "#ffe09a", "#e2a144", "#8c5324"); // a floodlit lotus-bud chedi among old columns
        for (const x of [-30, -23, 23, 30]) { const h = 15 + (x * x % 7); box(g, x - 1.6, -h, 3.2, h, fade(g, x - 1.6, 0, x + 1.6, 0, "#e8b06a", "#8c5324")); box(g, x - 2.4, -h - 1.4, 4.8, 1.6, "#f2c582"); box(g, x - 2.6, -1.8, 5.2, 1.8, "#c08a4c"); }
        for (let i = 0; i < 4; i++) box(g, -20 + i * 2.6, -4 * (i + 1), 40 - i * 5.2, 4.1, i % 2 ? s(20) : fade(g, -20, 0, 20, 0, "#ffd080", "#b87a38", "#6a3d1c"));
        path(g, "M-9.500 -16V-29H9.500V-16Z", s(9.5)); path(g, "M-3 -16V-24Q0 -28 3 -24V-16Z", "#5a3018", "#ffe6ac", .7); for (const x of [-7.5, 7.5]) box(g, x - .6, -28, 1.2, 12, "#8c5324"); box(g, -11, -31, 22, 2.2, "#ffe6ac");
        path(g, "M-7 -31Q-11.500 -39 -5.500 -45Q-2 -49 -1.300 -53L0 -66L1.300 -53Q2 -49 5.500 -45Q11.500 -39 7 -31Z", s(9)); path(g, "M-7.800 -35.500H7.800M-4.500 -46.500H4.500M-1.800 -52H1.800", 0, "#8c5324", .7);
        lamp(0, -66, 1, [1, .9, .55]); for (const x of [-20, -10, 0, 10, 20]) lamp(x, -.8, 1, [1, .74, .3]); for (const x of [-30, -23, 23, 30]) lamp(x, -16.5 - (x * x % 7), .9, [1, .74, .3]);
      },
      right(g, lamp) {
        for (const [x, h, l] of [[-24, 24, -5], [25, 30, 4]]) { path(g, `M${x} 0Q${x} ${-h * .5} ${x + l * .3} ${-h * .7}`, 0, "#5a7a4a", 2.4); for (const [a, b, c] of [[-9, -4, "#2f8a55"], [9, -5, "#2f8a55"], [-6, -11, "#4fc074"], [6, -12, "#4fc074"], [-10, 5, "#23683f"], [10, 5, "#23683f"]]) { const X = x + l * .3, Y0 = -h * .7; path(g, `M${X} ${Y0}Q${X + a * .4} ${Y0 + b - 4} ${X + a} ${Y0 + b}Q${X + a * .55} ${Y0 + b + 3} ${X} ${Y0}Z`, c); } }
        const G = "#ffc65c", wood = fade(g, -16, 0, 16, 0, "#d98a4c", "#7a4020"); for (const x of [-14, -5, 4, 13]) { box(g, x - .9, -24, 1.8, 24, wood); } box(g, -18, -6, 35, 2.4, "#c47a42"); box(g, -18, -3.6, 35, 1, "#6a3518");
        path(g, "M-14 -10H-5M4 -10H13M-14 -8H-5M4 -8H13", 0, "#e8a868", .6); box(g, -16.5, -25.5, 32, 2, G); put(g, -.5, -25, 1, g => gable(g, 20, 25, fade(g, 0, -25, 0, 0, "#e0603a", "#8a2a28"), G)); path(g, "M-7 -26Q-3 -28.500 -.5 -35Q2 -28.500 6 -26Z", "#5a2a68", G, .7);
        for (const [x, y, c] of [[-9.5, -19, "#ff9ccb"], [-.5, -17.5, "#ffc65c"], [8.5, -19, "#a890ff"], [-18.500, -20, "#ffc65c"], [17.500, -20, "#ff9ccb"]]) { path(g, `M${x} ${y - 6}V${y + 6.500}`, 0, G, .4); path(g, `M${x} ${y - 2.8}L${x + 2.5} ${y}L${x} ${y + 2.8}L${x - 2.5} ${y}Z`, c, "#fff3d8", .4); lamp(x, y, .9, [1, .85, .5]); }
      },
      strand: { gap: 11, w: 6, h: 9, draw: (g, i) => { const c = ["#ff9ccb", "#ffc65c", "#fff3d8", "#a890ff", "#ff9a4e", "#7fe0a0"][i % 6]; path(g, "M3 0V1M3 5.800V8.800M1.800 5.300V8M4.200 5.300V8", 0, c, .45); path(g, "M3 .6L5.700 3.300L3 6L.3 3.300Z", c); path(g, "M3 1.900L4.400 3.300L3 4.700L1.600 3.300Z", "#fff8e0"); } },
      flyer: {
        w: 46, h: 15, n: 4, size: .98, lane: "lake", secs: 30, draw(g, f) {
          const o = sin(f / 4 * TAU) * 2; path(g, "M.5 4Q3 9.500 10 9.700H37Q43 9.500 45.500 1.500Q44.500 13.500 36 14H9Q2 13.500 .5 4Z", fade(g, 0, 8, 0, 14, "#e0904e", "#7a3c1c"), "#ffc65c", .5); path(g, "M6 11.700H40", 0, "#ffc65c", .5); path(g, "M45.300 2q-1.500 3 .3 6", 0, "#ff9ccb", .9);
          path(g, "M14 9.500V3.500M30 9.500V3.500", 0, "#d98a4c", .8); path(g, "M12 4Q22 -1.600 32 4Z", "#c04a34", "#ffc65c", .5); for (const x of [16, 20, 24, 28]) { blob(g, x, 6, 1.1, 1.3, x % 8 ? "#ff9ccb" : "#ffdf8a"); }
          for (const x of [8, 37]) { path(g, `M${x - 1.6} 10.500Q${x} 4.500 ${x + 1.6} 10.500Z`, x < 9 ? "#a890ff" : "#4ecb9a"); blob(g, x, 5.4, 1.15, 1.2, "#f2bd8e"); blob(g, x, 4.7, 1.2, .8, "#2a1a14"); path(g, `M${x + .8} 8L${x + 3 + o} 14.500`, 0, "#e8b878", .6); }
        }
      },
      base(g) {
        for (const [n, r, h, c, e] of [[9, .98, .5, "#ff8fc4", "#ffd2e6"], [11, .9, .4, "#3fbf66", "#a8f0b0"], [8, .8, .3, "#1f8a4a", "#7fe090"]]) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * r, t = x * .32, y = .42 - h + abs(x) * .06; path(g, `M${x * .78 - .11} .46Q${x + t - .1} ${y + h * .4} ${x + t} ${y}Q${x + t + .1} ${y + h * .4} ${x * .78 + .11} .46Z`, c, e, .018); }
        path(g, "M-.86 .4Q0 .56 .86 .4L.78 .6H-.78Z", "#c9a45e", "#fff0c0", .03); for (let i = 0; i < 9; i++) { const x = -.76 + i * .19; blob(g, x, .47 + .05 * (1 - x * x), .075, .075, i % 2 ? "#ffb52e" : "#ff6f9c"); blob(g, x, .47 + .05 * (1 - x * x), .028, .028, "#fff6c8"); }
        for (const x of [-1.06, 1.06]) { box(g, x - .035, -.1, .07, .46, "#fff3d8"); }
      },
      skin(s, a, c, small, o) { const n = 6, q = abs(((a * n + (s > .1 ? .5 : 0)) % 1) - .5) * 2, tip = s > .1 ? (s - .1) / .9 : (s + 1) / 1.1, edge = q > 1 - tip * .75 ? 1 : 0; const w = clamp(tip * .7 + (q > .8 ? .2 : 0)); blend(o, c, [1, .93, .92], w * .7); if (edge) { o[0] *= .55; o[1] *= .45; o[2] *= .55; } if (s > .93) { o[0] = 1; o[1] = .82; o[2] = .3; return .2; } return 0; },
      ink(d, u, v, p, t, o) { blend(o, [1, .66, .84], [1, .82, .36], clamp(v * 1.4 - .2)); const k = 1 + .12 * sin(t * 6 + u * .6) * sin(t * 3.7 + u * .23); o[0] *= k; o[1] *= k; o[2] *= k; },
      drop: { w: 9, h: 5, draw: (g, i) => { const c = ["#ff8fc4", "#ffc65c", "#b7f0a0", "#fff3d8", "#ff9a4e", "#b8a0ff"][i]; for (const a of [-1.2, -.7, 1.2, .7, -.3, .3, 0]) blob(g, 4.5 + sin(a) * 2.6, 4.4 - cos(a) * 2, .9, 1.9, abs(a) > .5 ? c : "#fff3ee", a); } },
      voice: "khim", beat: .27, perc: "ching", tune: [[7, 0], [10, 1], [12, 1.5], [15, 2], [12, 3], [10, 3.5], [7, 4], [5, 5], [7, 5.5], [10, 6], [7, 7], [5, 7.5], [3, 8.5]].map(([n, b]) => [hz(n), b]),
      make(X) {
        const { k, S, a } = X;
        a.sky = [.55, .85, 1.3].map(s => S.sprite(7 * k * s, 9 * k * s, g => { g.scale(k * s, k * s); path(g, "M1.300 1.800Q3.500 -.6 5.700 1.800L6.500 5L5.200 7.500H1.800L.5 5Z", fade(g, 0, 0, 0, 7.5, "#ff9a3a", "#ffb84e", "#fff2b8")); path(g, "M3.500 1V7", 0, "#e87a28", .35); blob(g, 3.5, 7.6, .9, .7, "#fffbe0"); }));
        a.up = Array.from({ length: X.wide ? 30 : 14 }, (_, i) => ({ x: random(), y: random(), z: i % 3, p: random() * TAU })).sort((p, q) => p.z - q.z);
        a.boat = S.sprite(17 * k, 11 * k, g => { g.scale(k, k); for (const [n, h, c, e] of [[6, 6, "#ff8fc4", "#ffd2e6"], [8, 4.6, "#3fbf66", "#a8f0b0"]]) for (let i = 0; i <= n; i++) { const x = 8.5 + (i / n * 2 - 1) * 5.6, t = (i / n * 2 - 1) * 2.2; path(g, `M${x - 1.3} 9.500Q${x + t - 1.2} ${10 - h * .7} ${x + t} ${10 - h}Q${x + t + 1.2} ${10 - h * .7} ${x + 1.3} 9.500Z`, c, e, .25); } path(g, "M2.500 9Q8.500 10.800 14.500 9L13.500 10.700H3.500Z", "#e8c070"); box(g, 8, 1.9, 1, 4, "#fff3d8"); for (const x of [5.5, 8.5, 11.5]) blob(g, x, 8.4, .9, .9, "#ffb52e"); });
        a.fleet = (X.wide ? [[-.86, 9], [-.62, 17], [-.4, 6], [.42, 9], [.66, 16], [.9, 7]] : [[-.7, 6], [.7, 9]]);
      },
      back(X) {
        const { S, a, t, W, H, k } = X;
        for (const f of a.up) {
          const sp = a.sky[f.z]; f.y -= X.dt * (.012 + f.z * .008); if (f.y < -.1) { f.y = .72; f.x = random(); }
          const x = f.x * W + sin(t * .4 + f.p) * 3 * k / X.A - X.M.px * (2 + f.z * 3), y = f.y * H; if (y < X.L.water - 4 * k) S.stamp(sp, x - sp.w / 2, y - sp.h / 2, .82 + .22 * sin(t * 5 + f.p) * sin(t * 2.3 + f.p));
        }
      },
      front(X) {
        const { S, a, t, k, A, H } = X, w = X.L.water;
        a.fleet.forEach(([x, y], i) => {
          const c = X.W / 2 + x * X.L.hw / A + sin(t * .22 + i) * 3 * k / A - X.M.px * 2, r = w + (y - 7) * k + sin(t * 1.3 + i * 2) * .5 * k, fl = .8 + .3 * sin(t * 11 + i * 3) * sin(t * 7);
          S.stamp(a.boat, c - a.boat.w / 2, r, 1.05); X.dot(c, r + 1.1 * k, .85 * k, [1, .72, .25], 1.3 * fl); X.dot(c, r + 1.4 * k, .4 * k, [1, .97, .75], 1.4);
          for (let j = 0; j < 9; j++) S.lit(c + sin(t * 2 + j * 1.3) * (1 + j * .3), r + 11 * k + j * .8 * k, [1, .66, .28], .5 * fl * (1 - j / 9));
        });
        for (const s of [-1.06, 1.06]) { const x = X.L.cx + s * X.L.R / A, y = X.L.cy + .66 * X.L.R, f = .8 + .3 * sin(t * 12 + s * 5) * sin(t * 7.3); X.dot(x, y, 1.1 * k, [1, .66, .2], 1.2 * f); X.dot(x, y + .3 * k, .55 * k, [1, .97, .75], 1.4); }
      }
    }
  ];
  return { list: LIST, get: id => LIST.find(t => t.id === id) || LIST[0], FIG, blob, path, box, css, put };
})();
