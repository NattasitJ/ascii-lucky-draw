/* The show: a globe of lots by a lake, in whichever festival themes.js describes. The Christmas village is built here. Units: rows vertically, rows/A columns horizontally. */
const Scene = (() => {
  const { sin, cos, PI, abs, sqrt, min, max, floor, ceil, hypot, atan2, asin, random, round, exp } = Math;
  const TAU = PI * 2, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const outBack = x => { x = clamp(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
  const C = {
    red: [1, .2, .18], gold: [1, .76, .28], green: [.26, .88, .46], pink: [1, .5, .52],
    snow: [.92, .97, 1], sky: [.38, .74, 1], wire: [.2, .5, .38], lime: [.66, .92, .4], wood: [.72, .44, .26], fir: [.12, .62, .36]
  };
  let TH, BRIGHT, VIVID, PAL;
  const ground = (y, i) => { const g = mix(TH.ground[i][0], TH.ground[i][1], exp(-(((y - .7) * (TH.spread || 3.2)) ** 2))); return TH.sea ? mix(g, TH.sea[i], ease((y - .69) / .07)) : g; };
  function dress(id) { TH = Themes.get(id); BRIGHT = TH.bright; VIVID = BRIGHT.filter(c => min(...c) < .75); PAL = { gold: TH.gold, snow: TH.light, pink: TH.tint }; FONT = `${TH.big},Kanit,sans-serif`; balls.forEach((p, i) => p.col = BRIGHT[i % 6]); }

  let S, L = {}, stars = [], back = [], flakes = [], motes = [], balls = [], sparks = [], pr, pg, pb;
  let t = 0, spin = 0, spinV = .5, phase = "idle", pt = 0, still = false, FONT = "Kanit,sans-serif";
  let text = null, textLines = null, fade = 0, cap = { col: C.red }, wave = -1, onReveal = null, flash = 0;
  const rays = new Float32Array(2048);
  let risen = 0, slow = 0, frames = 0, tickAt = 0, burstAt = 0, knocked = 0;

  /* ---------- the pointer: where it is (in cells), how fast, what it stirs ---------- */
  const M = { on: false, c: 0, r: 0, lc: 0, lr: 0, vx: 0, vy: 0, k: 0, down: false, px: 0, stir: 0, tree: 0, wheel: 0, rip: 0 };
  let ripples = [], gifts = [], shells = [], flares = [], shellNo = 0;
  let U = 1; // rows per design unit: keeps things the same size however fine the characters are
  const near = (x, y, c = M.c, r = M.r) => hypot((c - x) * S.A, r - y);
  function pointer(host, canvas) {
    const at = e => {
      const b = canvas.getBoundingClientRect(), c = (e.clientX - b.left) / b.width * canvas.width / S.cw, r = (e.clientY - b.top) / b.height * canvas.height / S.ch;
      if (!M.on) { M.lc = c; M.lr = r; }
      M.c = c; M.r = r; M.on = true;
    };
    const off = () => { M.on = M.down = false; };
    host.addEventListener("pointermove", at);
    host.addEventListener("pointerdown", e => { at(e); M.down = !e.target.closest("button"); });
    addEventListener("pointerup", e => { M.down = false; if (e.pointerType !== "mouse") M.on = false; });
    host.addEventListener("pointercancel", off); host.addEventListener("pointerleave", off);
    host.addEventListener("click", e => { if (!still && !e.target.closest("button")) { const on = M.on; at(e); M.on = on; poke(M.c, M.r); } });
  }
  function poke(c, r) {
    Sound.unlock();
    const tr = L.tree, sl = L.sleigh;
    if (sl && near(sl.x + sl.len / 2, sl.y, c, r) < sl.len * S.A * .6 && abs(r - sl.y) < sl.h) {
      for (let i = 0; i < 5; i++) gifts.push({ x: sl.x + 5 * U, y: sl.y, vx: (random() - .5) * 30 * U, vy: (-5 - random() * 6) * U, i: random() * 6 | 0, p: random() * TAU });
      Sound.pop();
    } else if (phase === "idle" && near(L.cx, L.cy, c, r) < L.R) {
      M.stir = 1; Sound.pop(); Sound.tick(1);
      for (const p of balls) { p.vx += (random() - .5) * 7; p.vy -= 2 + random() * 4; p.vz += (random() - .5) * 7; }
    } else if (r > L.water) { ripples.push({ c, r, t: 0, a: 1 }); Sound.knock(2); }
    else if (phase === "idle" && tr && r < tr.y && r > tr.y - tr.h && abs(c - tr.x) * S.A < tr.w * (tr.box ? 1 : 1 - (tr.y - r) / tr.h) + U) {
      M.tree = 1; Sound.chime();
      for (const p of back) if (p.tw && random() < 160 / L.lights) burst(p.c, p.r, 1, 7 * U, [p.col], 5);
    } else firework(c, r, S.H * (.15 + random() * .05));
  }
  function follow(dt) {
    const dc = M.on ? M.c - M.lc : 0, dr = M.on ? M.r - M.lr : 0, go = hypot(dc * S.A, dr) / U;
    M.vx = mix(M.vx, dc * S.A / dt, .35); M.vy = mix(M.vy, dr / dt, .35);
    M.k = mix(M.k, M.on ? 1 : 0, min(1, dt * 7));
    M.px = mix(M.px, M.on ? (M.c / S.W - .5) * 2 : 0, min(1, dt * 3.5));
    M.stir = max(0, M.stir - dt * .7); M.tree = max(0, M.tree - dt * .5);
    M.wheel = mix(M.wheel, M.on && TH.wheel && near(L.wheel.x, L.wheel.y) < L.wheel.R && near(L.cx, L.cy) > L.R ? 1 : 0, min(1, dt * 2.5));
    // stardust falls from the wand
    if (M.on && sparks.length < 1800) for (let i = min(22, ceil(go * 3)) + (random() < dt * 20); i > 0; i--) {
      const u = random();
      sparks.push({ x: M.lc + dc * u + (random() - .5) * 3 * U, y: M.lr + dr * u + random() * U, vx: (random() - .5) * 11 * U, vy: (random() * 4 - 1.5) * U, l: .8 + random() * .5, d: .75 + random() * .6, g: 5 * U, c: random() < .55 ? PAL.gold : random() < .6 ? PAL.snow : PAL.pink });
    }
    if (M.on && phase === "idle" && near(L.cx, L.cy) < L.R) {
      const x = (M.c - L.cx) * S.A / L.R, y = (M.r - L.cy) / L.R, drag = M.down ? 1 : .3;
      if (M.down) M.stir = min(1, M.stir + go * .03);
      for (const p of balls) {
        const ex = p.x - x, ey = p.y - y, d = hypot(ex, ey) + .05;
        if (d < .5) { const f = (.5 - d) * 34 * dt / d; p.vx += ex * f; p.vy += ey * f; }
        p.vx += clamp(M.vx / L.R * drag, -5, 5) * dt * 2.4; p.vy += clamp(M.vy / L.R * drag, -5, 5) * dt * 2.4;
      }
      if (M.down) spin += clamp(M.vx / L.R, -8, 8) * dt;
    }
    M.rip -= dt;
    if (M.on && M.r > L.water && go > .25 && M.rip < 0) { M.rip = .16; ripples.push({ c: M.c, r: M.r, t: 0, a: .55 }); }
    for (const p of ripples) p.t += dt;
    ripples = ripples.filter(p => p.t < 1.7).slice(-7);
    M.lc = M.c; M.lr = M.r;
  }
  /* The wand's light: whatever it passes over brightens and warms. */
  function lamp() {
    if (M.k < .03) return;
    const { W, H, A, R, G, B } = S, q = H * .17;
    for (let r = max(0, floor(M.r - q)); r <= min(H - 1, M.r + q); r++) for (let c = max(0, floor(M.c - q / A)); c <= min(W - 1, M.c + q / A); c++) {
      const d = near(c, r) / q; if (d > 1) continue;
      const k = (1 - d) ** 2 * M.k, n = r * W + c;
      R[n] = R[n] * (1 + k * 1.8) + k * .42 * PAL.gold[0]; G[n] = G[n] * (1 + k * 1.5) + k * .4 * PAL.gold[1]; B[n] = B[n] * (1 + k * .9) + k * .4 * PAL.gold[2];
    }
  }
  function presents(dt) {
    for (const g of gifts) {
      g.vy = min(9 * U, g.vy + 14 * U * dt); g.vx *= 1 - dt * .8; g.x += g.vx * dt; g.y += g.vy * dt;
      const x = g.x + sin(t * 3 + g.p) * 1.5 * U, sp = L.art.gift[g.i];
      S.stamp(sp, x - sp.w / 2, g.y - sp.h, 1.1);
      if (g.y > L.water - U) { g.dead = 1; burst(x, g.y, 40, 11 * U, [BRIGHT[g.i], PAL.snow, PAL.gold], 9); Sound.knock(3); }
    }
    gifts = gifts.filter(g => !g.dead);
  }

  /* ---------- small pictures, drawn as shapes and turned into characters ---------- */
  const css = (c, k = 1) => `rgb(${c.map(v => min(255, v * k * 255) | 0)})`;
  function artwork() {
    const { H, W, A } = S, e = min(H * .0078, W * A * .0115), team = L.wide ? 4 : 2;
    const at = (w, h, s, f) => S.sprite(w * s, h * s, g => { g.scale(s, s); f(g); });
    const blob = (g, x, y, rx, ry, col, a = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
    const path = (g, d, fill, line, w) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } };
    const deer = (f, lead) => at(12, 11, e, g => {
      const a = f / 8 * TAU, fur = "#d08a50", dark = "#8f5630";
      const leg = (x, p, col) => { const s = sin(p), up = max(0, cos(p)); path(g, `M${x} 6.6L${x + s * .9 + .2} ${8.1 - up * .3}L${x + s * 2} ${9.9 - up * 1.3}`, 0, col, .62); };
      leg(3.5, a + 2.6, dark); leg(6.6, a + .7, dark);
      blob(g, 5.1, 5.9, 2.75, 1.3, fur, -.06); blob(g, 5, 6.55, 2.1, .6, "#eec08c");
      path(g, "M6.9 5.6L8.6 3.2", 0, fur, 1.35); blob(g, 9.2, 2.95, 1.15, .68, fur, .3); blob(g, 8.2, 2.35, .55, .25, dark, -.6);
      blob(g, 2.3, 5.1, .55, .42, "#fff");
      leg(3.1, a + 3.1, fur); leg(7, a, fur);
      path(g, "M8.6 2.3L8 .5M8.3 1.4L7 .9M8.900 2.200L9.500 .5M9.250 1.300L10.300 .9", 0, "#ffdf9a", .36);
      path(g, "M6.500 4.700L6.400 7.100M7.200 4.300L8.100 4.900", 0, "#e8323a", .5); blob(g, 7.6, 5.2, .32, .32, "#ffd257");
      blob(g, 10.2, 3.3, lead ? .55 : .32, lead ? .5 : .3, lead ? "#ff3a30" : "#3a2214"); blob(g, 9.3, 2.7, .17, .17, "#1c0f08");
    });
    const sled = at(16, 11, e, g => {
      blob(g, 3.9, 4, 2.5, 2.6, "#2f9e5b"); blob(g, 3.1, 3.2, 1, 1.1, "#5fce86"); path(g, "M2.700 1.500L5 1.300", 0, "#ffd257", .5);
      path(g, "M5.500 .8h2v2h-2z", "#ffd257"); path(g, "M6.500 .8v2M5.500 1.800h2", 0, "#e8323a", .35);
      blob(g, 8.3, 5, 1.75, 2.1, "#e3262e"); path(g, "M8.700 4.300L10.700 4.900", 0, "#e3262e", 1); blob(g, 11, 4.95, .5, .45, "#fff"); path(g, "M7 6.200h3", 0, "#241108", .5);
      blob(g, 8.9, 2.4, 1, 1, "#ffcfa6"); path(g, "M7.900 2.900Q9 2.300 10 2.700Q10 4.600 8.900 4.500Q7.800 4.300 7.900 2.900Z", "#fff");
      path(g, "M7.700 1.900Q8.300 .2 6.800 .5Q9.600 -.5 9.900 1.500Z", "#e3262e"); path(g, "M7.800 1.900L9.900 1.500", 0, "#fff", .6); blob(g, 6.7, .8, .5, .48, "#fff");
      path(g, "M.8 3.600Q2.600 3.800 3 5.600L9.800 5.900Q12 5.900 12.500 3.800Q14.300 4.200 13.300 6.400Q12.500 8.300 10.500 8.500H3.500Q1.200 8.200 .8 3.600Z", "#cf1f2a", "#ffd257", .42);
      path(g, "M4 7.200Q5.500 6.500 7 7.200T10 7.200", 0, "#ffd257", .35);
      path(g, "M4 8.600v1.500M10.500 8.600v1.500M1 10.200H12.300Q14.900 10.100 14.800 7.900Q14.300 7 13.700 7.700", 0, "#ffd257", .46);
    });
    const gift = TH.drop ? BRIGHT.map((c, i) => at(TH.drop.w, TH.drop.h, U, g => TH.drop.draw(g, i))) : BRIGHT.map(c => at(6, 6, U * .95, g => { path(g, "M.7 2.200H5.300V5.700H.7Z", css(c, .95)); path(g, "M.4 1.800H5.600V2.900H.4Z", css(c, 1.15)); path(g, "M3 1.800V5.700", 0, "#ffe9a8", .8); path(g, "M3 1.700Q1 -.6 1.300 1.300Q1.700 1.800 3 1.700Q5 -.6 4.700 1.300Q4.300 1.800 3 1.700", 0, "#ffe9a8", .45); }));
    const cab = BRIGHT.map(c => at(5, 5, L.wheel.R * .037, g => { path(g, "M.3 1.600Q2.500 -.9 4.700 1.600Z", "#f3fafa"); path(g, "M.8 1.500V3M4.200 1.500V3", 0, "#f3fafa", .35); path(g, "M.4 2.800H4.600L4 4.700H1Z", css(c, 1.1)); }));
    const bow = at(14, 6, L.R * .075, g => {
      path(g, "M6.500 2.600L4 5.700L5.500 5.300L6.300 5.900L7 3L7.700 5.900L8.500 5.300L10 5.700L7.500 2.600Z", "#e0a32c");
      path(g, "M7 2.300Q2.500 -1.400 1 1Q.2 4.200 7 2.500Q13.800 4.200 13 1Q11.500 -1.400 7 2.300Z", "#ffd257", "#b8780f", .25);
      path(g, "M6.500 2.300Q3.500 1 2.300 1.900Q3 3 6.500 2.400M7.500 2.300Q10.500 1 11.700 1.900Q11 3 7.500 2.400", "#c98a1a"); blob(g, 7, 2.4, 1, .95, "#fff0b8");
    });
    const star = at(10, 10, H * .0085, g => {
      const p = (s, a, b) => Array.from({ length: 10 }, (_, i) => { const q = i * PI / 5 - PI / 2, m = i % 2 ? b : a; return `${i ? "L" : "M"}${5 + cos(q) * m * s} ${5.3 + sin(q) * m * s}`; }).join("") + "Z";
      path(g, p(1, 4.8, 2.1), "#ffc33a"); path(g, p(.6, 4.8, 2.1), "#fff3c4");
    });
    const hook = at(8, 5, U * .95, g => { path(g, "M4 2.200a1.100 1.100 0 1 1 .1 0", 0, "#ffd257", .55); path(g, "M1.800 2.300H6.200V4.700H1.800Z", "#ffc94a"); path(g, "M2.900 2.600V4.500M4 2.600V4.500M5.100 2.600V4.500", 0, "#b8780f", .3); });
    L.art = { e, team, sled, deer: TH.flyer ? [] : [0, 1].map(l => Array.from({ length: 8 }, (_, f) => deer(f, l))), gift, cab, bow, star, hook };
    const f = TH.flyer, d = TH.strand;
    if (f) { const s = e * f.size * (L.wide ? 1 : 1.15); L.art.fly = Array.from({ length: f.n }, (_, i) => at(f.w, f.h, s, g => f.draw(g, i))); }
    if (d) L.art.strand = [0, 1, 2, 3, 4, 5].map(i => at(d.w, d.h, U * 1.05, g => d.draw(g, i)));
    if (TH.base) L.art.base = S.sprite(2.6 * L.R, .9 * L.R, g => { g.scale(L.R, L.R); g.translate(1.3, .27); TH.base(g); });
    if (TH.top) L.art.top = at(1, .35, L.R, g => { g.translate(.5, 0); TH.top(g); });
  }
  /* Scenery other than the Christmas village: far, left and right pieces on one wide picture. */
  function stage() {
    const { W, H, A } = S, k = H / 100, hx = L.hw / k, pad = 6 * U, w = W * A + pad * 2, s = L.wide ? min(1, hx / 86) : .52, px = L.wide ? .65 : .72;
    L.glints = []; L.pad = pad / A;
    const place = { left: { x: -hx * px, s: L.wide ? s : .46 }, right: { x: hx * (px + .03), s } };
    L.set = S.sprite(w, L.water + 1, g => {
      g.translate(w / 2, L.water); g.scale(k, k);
      const lamp = (x, y, r, col) => { const m = g.getTransform(); L.glints.push({ c: (m.a * x + m.c * y + m.e) / 5 - L.pad, r: (m.b * x + m.d * y + m.f) / 5, rad: r * hypot(m.b, m.d) / 5, col, tw: 1 + random() * TAU }); };
      TH.far && TH.far(g, hx, lamp);
      for (const q of ["left", "right"]) if (TH[q]) Themes.put(g, place[q].x, 0, place[q].s, g => TH[q](g, lamp));
    });
    L.tree = { x: W / 2 + place.right.x * k / A, y: L.water, h: 62 * s * k, w: 22 * s * k, box: true };
    Object.assign(X, { k, place, a: {}, spark: o => sparks.length < 2600 && sparks.push(o),
      pt: (q, x, y) => [W / 2 + (place[q].x + x * place[q].s) * k / A - M.px * 4 * U, L.water + y * place[q].s * k] });
    TH.make && TH.make(X);
  }
  /* A small shaded ball with soft edges; asp below 1 flattens it. */
  function dot(x, y, rad, col, i, asp = 1) {
    const { A, W, H, R, G, B, K } = S;
    for (let r = max(0, floor(y - rad)); r <= min(H - 1, ceil(y + rad)); r++) for (let c = max(0, floor(x - rad / A)); c <= min(W - 1, ceil(x + rad / A)); c++) {
      const dx = (c - x) * A, dy = (r - y) / asp, a = clamp((rad - hypot(dx, dy)) * 1.4 + .55); if (a < .05) continue;
      const li = i * (1.08 - .3 * (dx + dy) / (rad + .3)) * a, n = r * W + c, b = 1 - a;
      R[n] = R[n] * b + col[0] * li; G[n] = G[n] * b + col[1] * li; B[n] = B[n] * b + col[2] * li; if (a > .3) K[n] = 0;
    }
  }

  /* ---------- fixed scenery, rebuilt on resize ---------- */
  function layout() {
    const { W, H, A, N } = S, hw = W * A / 2;
    U = max(.6, H / 84);
    const R = min(H * .215, hw * .7), water = floor(H * .7), ped = R * .5;
    L = { hw, R, water, ped, cx: W / 2, cy: water - ped - R * .93 };
    L.wide = hw > R * 2.2;
    L.wheel = L.wide ? { x: W / 2 - hw * .6 / A, R: min(H * .25, hw * .3) } : { x: W / 2 - hw * .55 / A, R: hw * .5 };
    L.wheel.y = water - L.wheel.R - (L.wide ? 5 * U : R * 1.3);
    pr = new Float32Array(N); pg = new Float32Array(N); pb = new Float32Array(N);
    stars = Array.from({ length: N / 100 | 0 }, () => ({
      c: random() * W | 0, r: (random() ** 1.4) * water * .85 | 0, p: random() * TAU, s: .5 + random() * 2.5,
      k: ".`'.+*"[random() * 6 | 0], big: random() < .05, i: .25 + random() * .6, col: random() < .7 ? PAL.snow : PAL.pink
    })).filter(() => random() < TH.stars);
    flakes = Array.from({ length: N / (70 + 45 * U) * TH.fall.n | 0 }, () => ({ x: random() * W, y: random() * H, z: random(), p: random() * TAU }));
    motes = Array.from({ length: 70 }, () => ({ a: random() * TAU, q: random() ** .5 * .92, y: random(), s: .3 + random() * .7 }));
    back = [];
    const px = f => W / 2 + f * hw / A;
    // the glass never changes shape, so its shine and halo are worked out once
    const disc = [], halo = [], reach = R * 2.4;
    for (let r = floor(L.cy - reach); r <= L.cy + reach; r++) for (let c = floor(L.cx - reach / A); c <= L.cx + reach / A; c++) {
      const x = (c - L.cx) * A / R, y = (r - L.cy) / R, d = hypot(x, y); if (d > 2.4) continue;
      if (d > 1) { halo.push(c, r, d, exp(-(d - 1) * 3.4), atan2(y, x)); continue; }
      const z = sqrt(1 - d * d);
      disc.push(c, r, x, y, z, (1 - z) ** 3 * .55 + (z < .27 ? .6 : 0), abs(d - .84) < .045 && x < -.1 && y < .15 && y > -.75 ? .65 : 0, max(0, x * -.48 + y * -.56 + z * .675) ** 90 * 1.2 + max(0, x * .56 + y * .5 + z * .66) ** 60 * .35);
    }
    L.glass = { disc: Float32Array.from(disc), halo: Float32Array.from(halo) };
    L.set = null; Object.assign(X, { S, U, W, H, A, L, M, th: TH, wide: L.wide, t, still, dot, firework });
    if (TH.far || TH.left) stage();
    else if (L.wide) {
      for (const [x, h, w, k] of [[-.99, .2, .3, .5], [-.36, .17, .26, .45], [-.27, .12, .2, .4], [.33, .2, .28, .45], [.97, .24, .32, .5], [.9, .15, .24, .45]]) fir(px(x), H * h, R * w, k);
      house(px(-.82), H * .11, R * .5, .75); house(px(-.44), H * .09, R * .4, .7); church(px(.44), H * .13, R * .34, .75);
      fir(px(.7), H * .52, R * .92, 1, true);
    } else { fir(px(-.9), H * .2, R * .4, .5); house(px(-.72), H * .08, R * .5, .7); fir(px(.72), H * .4, R * .62, 1, true); }
    const mo = TH.moon; L.moon = L.wide ? { x: px(mo.x), y: H * mo.y, R: H * mo.R } : { x: px(mo.x), y: H * mo.y, R: hw * mo.R * 2.2 };
    L.lights = back.reduce((n, p) => n + (p.tw > 0), 0) || 1; artwork();
    // tables that spare the lake and the light rays a few hundred thousand sines a frame
    const col = f => Float32Array.from({ length: W }, (_, c) => f(c / U));
    L.wave = [.045, .11, .047].map(f => [col(c => sin(c * f)), col(c => cos(c * f))]);
    L.ang = new Uint16Array(N); L.far = new Float32Array(N);
    for (let r = 0, n = 0; r < H; r++) for (let c = 0; c < W; c++, n++) { const x = (c - W / 2) * A, y = r - H * .4; L.ang[n] = (atan2(y, x) / TAU + 1) * 2048 % 2048; L.far[n] = max(0, 1 - hypot(x, y) / (H * .7) * .75) * .24; }
    if (textLines) text = S.letter(textLines, FONT, ...box());
    clock.said = "";
  }
  const box = () => L.wide ? [.17, .62, .86] : [.2, .6, .92];

  const brick = (c, r, k, col, i, tw = 0) => back.push({ c: round(c), r: round(r), k, col, i, tw });
  /* A fir in overlapping tiers; the big one is dressed with garlands, lights and a star. */
  function fir(x, h, w, tone, dressed) {
    const { A } = S, base = L.water - round(2 * U), tiers = dressed ? 6 : 4, trunk = max(1, round(h * .06));
    for (let r = 0; r < trunk; r++) for (let c = -max(1, w * .09 / A); c <= max(1, w * .09 / A); c++) brick(x + c, base - r, "|", C.wood, tone * .7);
    for (let r = 0; r <= h; r++) {
      const v = r / h, u = (v * tiers) % 1, half = max(.4, w * (1 - v) ** .9 * (1.12 - u * .42) / A), m = floor(half);
      for (let c = -m; c <= m; c++) {
        const nx = c / half, edge = m - abs(c) < 1, y = base - trunk - r;
        const swag = dressed && abs((r / U + nx * nx * -2.6 + nx * 1.6) % 5 + 5) % 5 < .6;
        const li = tone * (.42 + .4 * max(0, .8 - abs(nx + .35)) + (1 - u) * .12 + random() * .14);
        if (swag) brick(x + c, y, "", C.gold, 1, 1 + floor(abs(c) * A / U) * 1.1 + floor(r / U));
        else if (u > .72 && random() < .62 && abs(nx) < .9) brick(x + c, y, "\"", C.snow, tone * .85);
        else brick(x + c, y, edge ? (c < 0 ? "/" : c > 0 ? "\\" : "^") : "/\\^<>*"[(random() * 6) | 0], edge && u < .3 ? C.snow : C.fir, li);
      }
    }
    // baubles, kept apart so each one reads
    const hung = [];
    for (let i = 0; dressed && i < 700 && hung.length < 80; i++) {
      const v = random() ** 1.5 * .93, half = w * (1 - v) ** .9 * .84, bx = (random() * 2 - 1) * half, y = base - trunk - v * h, rad = U * .95;
      if (hung.some(q => hypot(q[0] - bx, q[1] - y) < 3.6 * U)) continue;
      hung.push([bx, y]); const col = BRIGHT[random() * 6 | 0], tw = 1 + random() * TAU, m = ceil(rad);
      for (let r = -m; r <= m; r++) for (let c = -ceil(m / A); c <= m / A; c++) { const X = c * A, d = hypot(X, r); if (d < rad + .25) { const s = clamp(1 - hypot(X + rad * .35, r + rad * .4) / rad * 1.6); brick(x + bx / A + c, y + r, "", col.map(q => mix(q, 1, s * .8)), 1.35 - d / rad * .45, tw); } }
    }
    if (dressed) L.tree = { x, y: base, h: h + trunk, w: w * 1.15 };
  }
  function house(x, h, w, tone) {
    const { A } = S, m = round(w / A), wall = round(h * .5), base = L.water - round(2 * U), q = c => floor(abs(c) / U + .5);
    for (let r = 0; r < wall; r++) for (let c = -m; c <= m; c++) {
      const win = (q(c) % 6 === 2 || q(c) % 6 === 3) && r >= U && r < wall - U && r !== round(wall / 2), door = q(c) < 2 && r < wall - U;
      brick(x + c, base - r, door ? "H" : win ? "#" : abs(c) === m ? "|" : "=", door ? C.red : win ? C.gold : C.wood, door ? tone : win ? 1.15 : tone * (r % max(2, round(1.4 * U)) ? .46 : .3));
    }
    const roof = round(h * .62);
    for (let r = 0; r < roof; r++) { const e = round((m + 2) * (1 - r / roof)); for (let c = -e; c <= e; c++) brick(x + c, base - wall - r, abs(c) === e ? (c < 0 ? "/" : "\\") : r ? "%" : "\"", C.snow, tone * (.5 + .4 * (c < 0) + r / roof * .1)); }
    for (let r = 0; r < 3 * U; r++) for (let c = 0; c < 2.4 * U; c++) brick(x + m * .5 + c, base - wall - roof * .5 - r, "", r > 2.2 * U ? C.snow : C.red, tone * .7);
  }
  function church(x, h, w, tone) {
    const { A } = S, tw = max(2, round(w * .32 / A)), base = L.water - round(2 * U), tall = round(h * 1.2);
    house(x + w * .5 / A, h, w, tone);
    for (let r = 0; r < tall; r++) for (let c = -tw; c <= tw; c++) { const win = abs(c) < 1.6 * U && r / U % 5 > 2.6; brick(x - w / A + c, base - r, win ? "#" : abs(c) === tw ? "|" : ":", win ? C.gold : C.wood, win ? 1.1 : tone * .55); }
    for (let r = 0; r < h * .8; r++) { const e = floor((tw + 1) * (1 - r / (h * .8))); for (let c = -e; c <= e; c++) brick(x - w / A + c, base - tall - r, abs(c) === e ? (c < 0 ? "/" : c ? "\\" : "|") : "%", C.snow, tone * .9); }
    for (let i = -round(1.6 * U); i <= 1.6 * U; i++) { brick(x - w / A, base - tall - h * .8 - U + i, "", C.gold, 1.2); brick(x - w / A + i, base - tall - h * .8 - U * 1.4, "", C.gold, 1.2); }
  }

  /* ---------- the tumbling lots ---------- */
  function setCount(n) {
    n = clamp(n, 0, 30);
    while (balls.length > n) balls.pop();
    while (balls.length < n) {
      const i = balls.length;
      balls.push({ x: random() - .5, y: random() - .5, z: random() - .5, vx: 0, vy: 0, vz: 0, col: BRIGHT[i % 6], a: random() * TAU, b: random() * TAU });
    }
  }
  function physics(dt, power) {
    const rb = .158, lim = 1 - rb - .03;
    for (const p of balls) {
      const d = hypot(p.x, p.z) + .01, sw = mix(1.1, 7.5, power);
      p.vx += M.px * 1.3 * dt;
      p.vx += (-p.z / d * sw - p.vx * .9) * dt * 1.2; p.vz += (p.x / d * sw - p.vz * .9) * dt * 1.2;
      p.vy += (2.6 - power * 2.3 + sin(t * 3 + p.a) * power * 9) * dt;
      // the idle drum tosses lots that settle on the floor
      if (power < .1 && p.y > .35 && random() < dt * 1.1) { p.vy = -2 - random() * .9; p.vx += random() - .5; p.vz += random() - .5; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.a += (p.vx + p.vz) * dt * 3; p.b += p.vy * dt * 3;
      if (p.y > .56) { p.y = .56; if (p.vy > 0) p.vy *= -.45; p.vx *= .97; p.vz *= .97; }
      const q = hypot(p.x, p.y, p.z);
      if (q > lim) {
        const nx = p.x / q, ny = p.y / q, nz = p.z / q, v = p.vx * nx + p.vy * ny + p.vz * nz;
        p.x = nx * lim; p.y = ny * lim; p.z = nz * lim;
        if (v > 0) { p.vx -= 1.55 * v * nx; p.vy -= 1.55 * v * ny; p.vz -= 1.55 * v * nz; }
      }
    }
    for (let i = 0; i < balls.length; i++) for (let j = 0; j < i; j++) {
      const a = balls[i], b = balls[j], x = a.x - b.x, y = a.y - b.y, z = a.z - b.z, d = hypot(x, y, z) || .01;
      if (d < rb * 2) {
        const k = (rb * 2 - d) / d * .5; a.x += x * k; a.y += y * k; a.z += z * k; b.x -= x * k; b.y -= y * k; b.z -= z * k;
        const v = ((a.vx - b.vx) * x + (a.vy - b.vy) * y + (a.vz - b.vz) * z) / d;
        if (v < 0) { const m = v * .8 / d; a.vx -= m * x; a.vy -= m * y; a.vz -= m * z; b.vx += m * x; b.vy += m * y; b.vz += m * z; }
      }
    }
  }

  /* A two-tone capsule. gap > 0 pulls its halves apart along its axis. */
  function capsule(cx, cy, R, a, b, col, gap = 0, alpha = 1, leak = 0, dim = 1) {
    const { W, H, A } = S, ax = sin(b) * cos(a), ay = -cos(b), az = sin(b) * sin(a) * .7, al = hypot(ax, ay, az);
    const ux = ax / al, uy = ay / al, uz = az / al, el = hypot(ux, uy) || 1, e1x = uy / el, e1y = -ux / el; // e1 = u x z
    const e2x = -uz * e1y, e2y = uz * e1x, e2z = ux * e1y - uy * e1x, seamy = TH.id === "christmas";
    for (const half of gap ? [-1, 1] : [0]) {
      const ox = cx + ux * gap * half * R / A, oy = cy + uy * gap * half * R;
      for (let r = max(0, floor(oy - R)); r <= min(H - 1, oy + R); r++) for (let c = max(0, floor(ox - R / A)); c <= min(W - 1, ox + R / A); c++) {
        const x = (c - ox) * A / R, y = (r - oy) / R, d = x * x + y * y;
        if (d > 1) continue;
        let z = sqrt(1 - d), s = x * ux + y * uy + z * uz, inner = false;
        if (half && s * half < 0) { z = -z; s = x * ux + y * uy + z * uz; inner = true; if (s * half < 0) continue; }
        const seam = abs(s) < (seamy ? .09 : .05 * min(1, leak * 3 + gap)) && R > 3;
        let li = max(0, x * -.5 + y * -.55 + z * .67) * .85 + .16;
        const small = R < L.R * .5, sp = max(0, x * -.36 + y * -.48 + z * .8) ** 22 * (small ? .3 : .9);
        if (inner) li = .22;
        const em = TH.skin(s, (atan2(x * e2x + y * e2y + z * e2z, x * e1x + y * e1y) / TAU + 1) % 1, col, small, skin);
        if (em > .2) li = max(li, .95 + em * .3); li *= dim;
        const q = skin, n = r * W + c, glow = seam ? .35 + leak * 1.8 : leak * .25 * exp(-abs(s) * 5);
        const m = x => x * alpha;
        S.R[n] = S.R[n] * (1 - alpha) + m(q[0] * li + sp + glow); S.G[n] = S.G[n] * (1 - alpha) + m(q[1] * li + sp + glow * .8); S.B[n] = S.B[n] * (1 - alpha) + m(q[2] * li + sp + glow * .45);
        S.K[n] = seam && !leak ? Ascii.code("=") : 0;
      }
    }
  }

  const skin = [0, 0, 0], X = {};

  function sky(power) {
    const { W, A, R, G, B, K } = S;
    R.fill(0); G.fill(0); B.fill(0); K.fill(0);
    // aurora: a rippling hem with rays that fade upwards
    if (TH.aurora) for (let c = 0; c < W; c++) {
      const x = c * A / U;
      for (const [y0, ph, amp, up] of TH.aurora) {
        const hem = L.water * (y0 + .11 * sin(x * .06 + t * .13 + ph) + .05 * sin(x * .15 - t * .21 + ph));
        const ray = (.45 + .55 * sin(x * .55 + sin(x * .13 + t * .25 + ph) * 3.2 + t * .3)) * (.55 + .45 * sin(x * .045 - t * .11 + ph)) * amp * (1 - power * .3);
        const down = exp(-1 / (S.H * .13)); let k = ray;
        for (let r = min(L.water - 1, floor(hem + 3 * U)); r >= 0; r--) {
          const d = hem - r; if (d <= 0) k = ray * exp(d * 1.1 / U); else k *= down; if (k < .012) { if (d > 0) break; continue; }
          const n = r * W + c, v = clamp(d / (S.H * .22)); R[n] += k * (up[0] + v * .35); G[n] += k * up[1] * (1 - v * .45); B[n] += k * (up[2] + v * .25);
        }
      }
    }
    for (const s of stars) if (R[s.r * W + s.c] + G[s.r * W + s.c] < .3) S.put(s.c - M.px * 1.5, s.r, s.k, s.col, s.i * (.45 + .55 * sin(t * s.s + s.p)) * (1 - power * .4) + .06);
    for (const s of stars) if (s.big && s.r < L.water * .6) {
      const q = (.5 + .5 * sin(t * s.s + s.p)) ** 2, m = 2.2 * U * q, x = s.c - M.px * 1.5;
      for (let i = -ceil(m); i <= m; i++) S.lit(x, s.r + i, s.col, q * (1 - abs(i) / (m + 1)) ** 2);
      for (let i = -ceil(m / A); i <= m / A; i++) S.lit(x + i, s.r, s.col, q * (1 - abs(i) * A / (m + 1)) ** 2);
    }
    const m = { ...L.moon, x: L.moon.x - M.px * 2.5 };
    for (let r = floor(m.y - m.R * 2); r < m.y + m.R * 2; r++) for (let c = floor(m.x - m.R * 2 / A); c < m.x + m.R * 2 / A; c++) {
      if (r < 0 || c < 0 || c >= W || r >= L.water) continue;
      const x = (c - m.x) * A / m.R, y = (r - m.y) / m.R, d = hypot(x, y);
      const mo = TH.moon; if (d > 1) { S.lit(c, r, mo.col, exp(-(d - 1) * (mo.sun ? 2.4 : 3.5)) * (mo.sun ? .4 : .2)); continue; }
      S.put(c, r, "", mo.col, mo.sun ? 1.1 - d * .2 : .72 + .3 * (-x * .5 - y * .5) - .22 * (sin(x * 5 + 1) * sin(y * 6 + 2) > .45));
    }
  }

  /* Whatever passes by: in the sky, along the shore or on the water. */
  function flyer() {
    const { W, H, A } = S, f = TH.flyer, art = L.art.fly, sp = art[(t * 9 | 0) % f.n], k = (t / f.secs + .3) % 1.25;
    L.sleigh = null; if (k > 1) return;
    const tail = f.body ? 60 * U / A : 0, x = k * (W + sp.w * 2 + tail) - sp.w;
    const y = f.lane === "shore" ? L.water - sp.h + 1.4 * U : f.lane === "lake" ? L.water + H * .015 + sin(t * 1.4) * .5 * U : H * (L.wide ? .1 : .09) - sin(k * PI) * H * .04 + sin(t * 1.6) * U;
    const e = L.art.e * f.size; if (f.body) f.body(X, x, y, sp);
    S.stamp(sp, x, y, 1.1); L.sleigh = { x: x - tail * .5, y: y + sp.h / 2, len: sp.w + tail * .5, h: sp.h / 2 + U };
    if (still) return;
    if (f.trail && !f.body && sparks.length < 1500) for (let i = 0; i < 2; i++) sparks.push({ x: x + random() * sp.w * .12, y: y + sp.h * .7, vx: -(6 + random() * 12) * U, vy: (random() * 3 - 1) * U, l: .9, d: .6, g: 1.5 * U, c: f.trail[random() * 2 | 0] });
    if (f.spray) for (let i = 0; i < 4; i++) sparks.push({ x: x + .8 * e / A, y: y + 5 * e, vx: -(14 + random() * 12) * U, vy: -(8 + random() * 6) * U, l: 1, d: .9, g: 26 * U, k: .2, f: .5, c: random() < .6 ? [.45, .84, 1] : [.92, .99, 1] });
  }
  function sleigh() {
    const { W, H, A } = S, art = L.art, e = art.e, n = art.team, step = 11.5 * e / A, len = art.sled.w + n * step, k = (t / 19 + .3) % 1.25;
    L.sleigh = null; if (k > 1) return;
    const x = k * (W + len * 2) - len, y = H * (L.wide ? .12 : .1) - sin(k * PI) * H * .05 + sin(t * 1.6) * U, bob = i => sin(t * 9 - i * 1.3) * .55 * e;
    L.sleigh = { x, y: y + 5 * e, len, h: 7 * e };
    for (let i = 0, a = x + 10.5 * e / A, b = y + 5 * e; i < n; i++) {
      const c = x + art.sled.w + i * step + 6.4 * e / A, d = y + 5.4 * e + bob(i); S.line(a, b, c, d, C.gold, .7); a = c; b = d;
    }
    for (let i = 0; i < n; i++) S.stamp(art.deer[i === n - 1 ? 1 : 0][(t * 11 + i * 2.2 | 0) % 8], x + art.sled.w + i * step, y + bob(i), 1.1);
    S.stamp(art.sled, x, y, 1.12);
    if (!still && sparks.length < 1500) for (let i = 0; i < 2; i++) sparks.push({ x: x + random() * art.sled.w * .5, y: y + 10 * e, vx: -(6 + random() * 12) * U, vy: (random() * 3 - 1) * U, l: .9, d: .6, g: 1.5 * U, c: random() < .55 ? C.gold : C.snow });
  }

  function snowfall(dt, front, power) {
    const { W, H } = S;
    for (const f of flakes) {
      if ((f.z > .55) !== front) continue;
      f.y += (TH.fall.v + f.z * TH.fall.z) * U * dt; f.x += (sin(t * .8 + f.p) * 2.2 + 1.2 + power * 26 * f.z) * U * dt;
      if (M.k > .1) {
        const ex = (f.x - M.c) * S.A, ey = f.y - M.r, d = hypot(ex, ey) + .1, Z = 12 * U, V = 90 * U;
        if (d < Z) { const q = (1 - d / Z) * M.k * dt; f.x += (ex / d * 26 * U + clamp(M.vx, -V, V) * .8) * q / S.A; f.y += (ey / d * 26 * U + clamp(M.vy, -V, V) * .8) * q; }
      }
      if (f.x < 0) f.x += W; if (f.y < -2) f.y = TH.fall.v < 0 ? L.water + random() * (H - L.water) : -1;
      if (f.y > H) { f.y = -1; f.x = random() * W; } if (f.x > W) f.x -= W;
      if (!front && f.y > L.water) continue;
      TH.fall.draw(f, X);
    }
  }

  function wheel(power) {
    const { A } = S, { y, R } = L.wheel, x = L.wheel.x - M.px * 3, n = 12, rot = L.rot = (L.rot || 0) + L.dt * mix(.13, .9, max(power, M.wheel));
    S.line(x, y, x - R * .55 / A, L.water - 1, C.wire, .55); S.line(x, y, x + R * .55 / A, L.water - 1, C.wire, .55);
    for (let i = 0; i < n; i++) {
      const a = rot + i * TAU / n, col = BRIGHT[i % 6];
      S.line(x, y, x + cos(a) * R / A, y + sin(a) * R, col, k => .16 + .7 * max(0, sin(k * 9 - t * 4 + i)) ** 4);
    }
    const seg = round(R * TAU / A * .8);
    for (const [rr, li] of [[1, .8], [.975, .5], [.72, .4]]) for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, tx = abs(sin(a)), ty = abs(cos(a));
      const lamp = max(0, sin(a * 12 - t * 5)) ** 3;
      S.put(x + cos(a) * R * rr / A, y + sin(a) * R * rr, tx > ty * 2.2 ? "-" : ty > tx * 2.2 ? "|" : cos(a) * sin(a) > 0 ? "/" : "\\", lamp > .4 ? C.snow : C.red, li * (.6 + lamp));
    }
    for (let i = 0; i < n; i++) {
      const a = rot + i * TAU / n, px = x + cos(a) * R / A, py = y + sin(a) * R;
      const sp = L.art.cab[i % 6]; S.stamp(sp, px - sp.w / 2, py - sp.h * .1);
    }
    dot(x, y, 1.9 * U, C.gold, 1.1); dot(x, y, U, C.snow, 1.3);
  }

  function bulbs(power) {
    const { W, H } = S, art = L.art.strand, gap = round((art ? TH.strand.gap : 7) * U), mid = gap >> 1;
    const rows = [[H * .035, H * .11, 0], [H * .015, H * .2, 2]], wire = art ? [.55, .42, .3] : C.wire;
    for (const [y0, sag, ph] of art ? rows.slice(0, 1) : rows) for (let c = 0; c < W; c++) {
      const u = (c / W * 2) % 1 * 2 - 1, y = y0 + sag * (1 - u * u) + sin(t * .7 + ph + c * .02 / U) * .5 * U;
      S.put(c, y, abs(u) > .75 ? (u < 0 ? "\\" : "/") : "-", wire, .4);
      if (c % gap === mid) {
        const i = c / gap | 0, on = power > .05 ? (sin(t * 14 - i * 1.1) > 0 ? 1.5 : .25) : .65 + .35 * sin(t * 1.7 + i * 2.1 + ph);
        if (art) { const sp = art[(i + ph) % 6]; S.stamp(sp, c - sp.w / 2, y, .55 + on * .5); } else dot(c, y + 1.3 * U, .85 * U, BRIGHT[(i + ph) % 6], on * 1.15);
      }
    }
  }

  function globe(cx, cy, power) {
    const { W, A, R, G, B, K } = S, Rr = L.R, { disc, halo } = L.glass, jc = round(cx - L.cx), jr = round(cy - L.cy);
    // halo behind the glass
    const span = 1.9 + power * .5, [hr, hg, hb] = TH.halo, glow = .15 + power * .3;
    for (let i = 0; i < halo.length; i += 5) {
      const d = halo[i + 2], c = halo[i] + jc, r = halo[i + 1] + jr; if (d > span || c < 0 || c >= W || r < 0 || r >= L.water) continue;
      const k = halo[i + 3] * glow + (power > 0 ? max(0, sin(halo[i + 4] * 14 + t * 9 - d * 5)) ** 3 * power * .5 * (1 - d / span) : 0), n = r * W + c;
      R[n] += k * hr; G[n] += k * hg; B[n] += k * hb;
    }
    const each = f => { for (let i = 0; i < disc.length; i += 8) { const c = disc[i] + jc, r = disc[i + 1] + jr; if (c >= 0 && c < W && r >= 0 && r < L.water) f(r * W + c, disc[i + 2], disc[i + 3], disc[i + 4], i); } };
    // night inside the glass, and what lies on its floor
    const { floor: fl, air, level } = TH.glass;
    each((n, x, y, z) => {
      const drift = level === undefined ? y - .6 + .05 * sin(x * 7) - z * .06 : y - level + .035 * sin(x * 6 + t * 2.4) + .02 * sin(x * 13 - t * 3); K[n] = 0;
      if (drift > 0) { const i = level === undefined ? .5 - x * .2 + z * .25 : .34 + z * .2 + (drift < .05 ? .55 : 0) - y * .1; R[n] = i * fl[0]; G[n] = i * fl[1]; B[n] = i * fl[2]; }
      else { const v = 1 + (y + 1) * .4; R[n] = R[n] * .1 + air[0] * v; G[n] = G[n] * .1 + air[1] * v; B[n] = B[n] * .1 + air[2] * v; }
    });
    for (const f of motes) {
      const a = f.a + spin * f.s, y = mix(((f.y + t * .05 * f.s) % 1) * 1.5 - .9, sin(t * 3 * f.s + f.a * 5) * .8, clamp(max(power, M.stir) * 2.5)), q = f.q * sqrt(max(0, 1 - y * y));
      S.lit(cx + cos(a) * q * Rr / A, cy + y * Rr, PAL.snow, .35 + f.s * .4);
    }
    for (const p of [...balls].sort((a, b) => a.z - b.z)) {
      const k = 1 + p.z * .14;
      capsule(cx + p.x * k * Rr / A, cy + p.y * k * Rr, .165 * Rr * k, p.a, p.b, p.col, 0, 1, 0, .72 + p.z * .28);
    }
    const g = TH.glass.rim;
    each((n, x, y, z, i) => { const rim = disc[i + 5], arc = disc[i + 6], sp = disc[i + 7]; R[n] += rim * g[0] + arc * .8 + sp; G[n] += rim * g[1] + arc * .95 + sp; B[n] += rim * g[2] + arc + sp; });
    if (L.art.top) S.stamp(L.art.top, cx - L.art.top.w / 2, cy - Rr * 1.14, 1.05);
    if (L.art.base) return S.stamp(L.art.base, cx - L.art.base.w / 2, cy + Rr * .55, 1.05);
    // the turned red base with gold bands and snowflake inlay
    const prof = [.74, .78, .8, .9, .92, .92, .94, 1.04, 1.06], y0 = round(cy + Rr * .82), h = L.water - 1 - y0;
    for (let r = 0; r < h; r++) {
      const v = r / max(1, h - 1) * (prof.length - 1), i = min(prof.length - 2, floor(v)), rad = mix(prof[i], prof[i + 1], v - i) * Rr;
      const band = r < 1 || r > h - 2 || r === round(h * .3);
      for (let c = floor(-rad / A); c <= rad / A; c++) {
        const nx = c * A / rad; if (abs(nx) > 1) continue;
        const nz = sqrt(1 - nx * nx), a = asin(nx) + spin * .3, li = nz * .62 - nx * .32 + max(0, nz * .8 - nx * .6) ** 24 * .4 + .06;
        const inlay = !band && abs(((a * 2.2 + 99) % 1) - .5) * 2.6 + abs(((r / Rr * 5.2) % 1) - .5) < .4;
        S.put(cx + c, y0 + r, "", band ? C.gold : inlay ? C.snow : C.red, li);
      }
    }
    S.stamp(L.art.bow, cx - L.art.bow.w / 2, y0 - U, 1.1);
  }

  /* The frozen lake: a still, softly broken mirror. */
  function water() {
    const { W, H, A, R, G, B, K } = S, w0 = L.water, { mul, add, gl: shine, bank } = TH.lake;
    for (let r = w0; r < H; r++) {
      const k = (r - w0) / U, dk = exp(-k * .045) * .62;
      const src = clamp(round(w0 - 1 - (r - w0) * 1.25 - sin(k * .8 - t * 1.1) * .6 * U), 0, w0 - 1);
      const pair = a => [sin(a), cos(a)], [w1, w2, w3] = L.wave, [s1, c1] = pair(k * .9 + t * 2.1), [s2, c2] = pair(k * 1.7 + t * .9), [s3, c3] = pair(-k * 2.9 - t * 1.3);
      const sway = sin(k * 2.3 - t * 1.4) * .5, swing = .3 + k * .07;
      for (let c = 0; c < W; c++) {
        let hit = 0, push = 0;
        for (const p of ripples) {
          const x = (c - p.c) * A, y = (r - p.r) * 2.1, q = (hypot(x, y) - p.t * 15 * U) / (2.6 * U);
          if (abs(q) < 1) { const e = cos(q * PI / 2) * (1 - p.t / 1.7) * p.a; hit += e; push += e * (x < 0 ? -6 : 6) * U; }
        }
        const off = push + ((w1[0][c] * c1 + w1[1][c] * s1) * swing + sway) * U;
        const s = src * W + clamp(round(c + off), 0, W - 1), n = r * W + c;
        const gl = max(0, w2[0][c] * c2 + w2[1][c] * s2 + w3[0][c] * c3 + w3[1][c] * s3 - 1.45) * .7 + hit * .8;
        R[n] = R[s] * dk * mul[0] + add[0] + gl * shine[0]; G[n] = G[s] * dk * mul[1] + add[1] + gl * shine[1]; B[n] = B[s] * dk * mul[2] + add[2] + gl * shine[2];
        const m = max(R[n], G[n], B[n]);
        K[n] = m > .5 ? 0 : m > .2 ? Ascii.code(r % 2 ? "~" : "=") : m > .085 ? Ascii.code(r % 2 ? "-" : "~") : 0;
      }
    }
    for (let c = 0; c < W; c++) {
      const top = w0 - (1.6 + .9 * sin(c / U * .045 + 1) + .5 * sin(c / U * .11)) * U;
      for (let r = round(top); r <= w0; r++) S.put(c, r, r === w0 ? "~" : "", bank, r === w0 ? .45 : .62 + .12 * sin(c / U * .3 + r * 2 / U));
    }
  }

  /* ---------- sparks and fireworks ---------- */
  function burst(x, y, n, speed, cols, grav = 7) {
    for (let i = 0; i < n && sparks.length < 3200; i++) {
      const a = random() * TAU, v = speed * (.35 + random() ** .5 * .75);
      sparks.push({ x, y, vx: cos(a) * v / S.A, vy: sin(a) * v, l: 1, d: .5 + random() * .6, g: grav * U, c: cols[random() * cols.length | 0] });
    }
  }
  /* The kinds a theme lists take turns: a star, forked spokes, a round shell, a weeping willow, a splash, or a figure. */
  function firework(x, y, size, hush) {
    const kind = TH.show[shellNo++ % TH.show.length], n5 = VIVID.length, a0 = random() * n5 | 0, c = VIVID[a0], c2 = VIVID[(a0 + 1 + (random() * (n5 - 1) | 0)) % n5], drag = 4.2;
    // dx, dy is how far the spark ends up from the middle, so a figure opens and then holds its shape
    const fly = (dx, dy, col, o) => sparks.push({ x, y, vx: dx * drag / S.A, vy: dy * drag, l: 1.25, d: .62, g: 3 * U, k: drag, f: .25, c: col, ...o });
    flares.push({ x, y, t: 0, size, c });
    if (Themes.FIG[kind]) {
      const tilt = (random() - .5) * .3, p = cos(tilt), q = sin(tilt), m = size * 1.1;
      for (const [fx, fy, col] of Themes.FIG[kind]()) fly((fx * p - fy * q) * m, (fx * q + fy * p) * m, col, { l: 1.35 });
    } else if (kind === "willow") {
      for (let i = 0; i < 130; i++) { const q = random() * TAU, m = size * (.35 + random() ** .5 * .85); fly(cos(q) * m, sin(q) * m * .8 - size * .15, random() < .75 ? PAL.gold : PAL.snow, { l: 1.5, d: .5, k: 2.6, vx: cos(q) * m * 2.6 / S.A, vy: (sin(q) * m * .8 - size * .15) * 2.6, g: 24 * U, f: .7 }); }
    } else if (kind === "splash") {
      for (let i = 0; i < 190; i++) { const q = -PI / 2 + (random() - .5) * 2.1, m = size * (1.6 + random() * 2.4); sparks.push({ x, y: y + size * .4, vx: cos(q) * m / S.A, vy: sin(q) * m, l: 1.2, d: .62, g: size * 4.2, k: .5, f: .4, c: random() < .5 ? [.36, .8, 1] : random() < .6 ? [.9, .98, 1] : [.12, .55, .95] }); }
      for (let i = 0; i < 44; i++) { const q = i * TAU / 44; fly(cos(q) * size * 1.1, size * .4 + sin(q) * size * .3, [.75, .95, 1]); }
    } else if (kind === "star") {
      const tilt = (random() - .5) * .5 - PI / 2, pt5 = (i, s) => { const q = tilt + i * PI / 5, m = size * s * (i % 2 ? .42 : 1); return [cos(q) * m, sin(q) * m]; };
      for (const [s, col, n] of [[1.05, c, 15], [.97, c, 13], [.55, c2, 8], [.2, PAL.snow, 3]]) for (let i = 0; i < 10; i++) {
        const [ax, ay] = pt5(i, s), [bx, by] = pt5(i + 1, s);
        for (let j = 0; j < n; j++) fly(mix(ax, bx, j / n), mix(ay, by, j / n), j ? col : PAL.snow);
      }
    } else if (kind === "spokes") {
      const n = 14, a0 = random() * TAU;
      for (let i = 0; i < n; i++) {
        const q = a0 + i * TAU / n, m = size * (i % 2 ? .7 : 1.15), col = i % 2 ? c2 : c;
        for (let j = 1; j <= 20; j++) { const f = j / 20; fly(cos(q) * m * f, sin(q) * m * f, f > .85 ? PAL.snow : col, { g: (2 + f * f * 11) * U, d: .72 - f * .12, fork: j === 20 ? q : null }); }
      }
    } else {
      burst(x, y, 170, size * 1.05, [c, c, PAL.snow], 5);
      for (let i = 0; i < 48; i++) { const q = i * TAU / 48; fly(cos(q) * size * .95, sin(q) * size * .95, c2); }
    }
    hush || Sound.fire();
  }
  /* A shell climbs on a tail of sparks before it opens. */
  function rockets(dt) {
    for (const s of shells) {
      s.t += dt / .6; const k = 1 - (1 - min(1, s.t)) ** 2, y = mix(L.water, s.y, k);
      for (let i = 0; i < 4; i++) sparks.push({ x: s.x + (random() - .5) * U, y: y + random() * 2.5 * U, vx: (random() - .5) * 3 * U, vy: random() * 6 * U, l: .8, d: 1.9, g: 5 * U, c: random() < .6 ? PAL.gold : PAL.snow });
      if (s.t >= 1) firework(s.x, s.y, s.size);
    }
    shells = shells.filter(s => s.t < 1);
  }
  function particles(dt) {
    const { R, G, B, N, W, H, A } = S, keep = Math.pow(.012, dt), more = [];
    for (const f of flares) {
      f.t += dt * 2.4; const q = f.size * 1.5, k = max(0, 1 - f.t) ** 2 * .75;
      for (let r = max(0, floor(f.y - q)); r <= min(L.water, f.y + q); r++) for (let c = max(0, floor(f.x - q / A)); c <= min(W - 1, f.x + q / A); c++) {
        const d = 1 - hypot((c - f.x) * A, r - f.y) / q; if (d > 0) { const n = r * W + c, v = d * d * d * k; R[n] += f.c[0] * v; G[n] += f.c[1] * v; B[n] += f.c[2] * v; }
      }
    }
    flares = flares.filter(f => f.t < 1);
    if (!sparks.length && !L.trail) return;
    L.trail = 0;
    for (const p of sparks) {
      const e = max(0, 1 - dt * (p.k || 1.5));
      p.vx *= e; p.vy = p.vy * e + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * p.d;
      if (p.fork != null && p.l < .85) {
        for (const w of [-.9, -.3, .3, .9]) more.push({ x: p.x, y: p.y, vx: cos(p.fork + w) * 15 * U / A, vy: sin(p.fork + w) * 15 * U, l: .95, d: .95, g: 7 * U, k: 2.6, c: w * w > .5 ? PAL.gold : PAL.snow });
        p.fork = null;
      }
      // share the light between the four nearest cells, so movement looks smooth
      const c = floor(p.x), r = floor(p.y); if (c < 0 || r < 0 || c >= W - 1 || r >= H - 1) continue;
      const u = p.x - c, v = p.y - r, f = p.f || 1.1, i = min(1.15, p.l) * (1.25 - f * .5 + random() * f) * 1.25, n = r * W + c;
      for (let j = 0; j < 4; j++) {
        const m = n + (j & 1) + (j > 1 ? W : 0), w = i * min(1, (j & 1 ? u : 1 - u) * (j > 1 ? v : 1 - v) * 1.9);
        if (p.c[0] * w > pr[m]) pr[m] = p.c[0] * w; if (p.c[1] * w > pg[m]) pg[m] = p.c[1] * w; if (p.c[2] * w > pb[m]) pb[m] = p.c[2] * w;
      }
    }
    sparks = sparks.filter(p => p.l > .04 && p.y < H).concat(more);
    for (let n = 0; n < N; n++) if (pr[n] + pg[n] + pb[n] > .02) {
      R[n] += pr[n]; G[n] += pg[n]; B[n] += pb[n]; if (pr[n] > .15) S.K[n] = 0;
      pr[n] *= keep; pg[n] *= keep; pb[n] *= keep; L.trail = 1;
    } else pr[n] = pg[n] = pb[n] = 0;
  }

  function shock(cx, cy, rad, amp) {
    const { W, H, A, R, G, B, K, tR, tG, tB, tK } = S;
    tR.set(R); tG.set(G); tB.set(B); tK.set(K);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const x = (c - cx) * A, y = r - cy, d = hypot(x, y) + .01, q = (d - rad) / (6 * U);
      if (abs(q) > 1) continue;
      const k = cos(q * PI / 2), at = s => { const f = 1 - amp * k * s / d; return clamp(round(cy + y * f), 0, H - 1) * W + clamp(round(cx + x * f / A), 0, W - 1); };
      const n = r * W + c, a = at(1), e = k * k * amp * .07;
      R[n] = tR[at(1.5)] + e; G[n] = tG[a] + e * .6; B[n] = tB[at(.6)] + e * .4; K[n] = tK[a];
    }
  }

  const hue = [0, 0, 0];
  function lettering(time, out) {
    if (!text) return;
    const { W, A } = S, D = Ascii.DENSE_ID, cy = (text.r0 + text.r1) / 2;
    const far = hypot(W * A / 2, S.H * .2), sweep = still ? -99 : ((time * 34 * U) % (W * 1.6)) - W * .1;
    const age = p => still ? 9 : (time - hypot((p.c - W / 2) * A, p.r - cy) / far * .75 - p.h * .35) / .3;
    if (!text.small) for (const p of text.shade) {
      if (age(p) < 1.6 || p.h < out) continue;
      S.put(p.c, p.r, p.s < .6 ? "/" : ":", TH.shade, .62 - p.s * .34);
    }
    for (const p of text.cells) {
      const a = age(p); if (p.h < out) continue;
      const n = p.r * W + p.c;
      if (a < 0) { if (a > -1.2 && random() < .35) { S.lit(p.c, p.r, PAL.pink, .5); S.K[n] = 1 + random() * 93 | 0; } continue; }
      const g = clamp(1 - abs(p.c + p.r * .9 - sweep) / (7 * U));
      const hot = a < 2 ? (2 - a) * .5 : 0, sh = .92 + .1 * sin(time * 2.4 + (p.c * .09 + p.r * .2) / U);
      const li = (p.k === 255 ? 1 : min(1, .22 + p.s * .85)) * (text.small ? .95 : sh + g * .5) + hot;
      if (text.small) { hue[0] = PAL.snow[0]; hue[1] = PAL.snow[1]; hue[2] = PAL.snow[2]; } else TH.ink((p.c * A - p.r) / U, (p.c - W / 2) * A / U, (p.r - text.r0) / max(1, text.r1 - text.r0), p, still ? 4 : time, hue);
      const add = text.small ? 0 : g * .5;
      const lit = M.k > .03 ? clamp(1 - near(p.c, p.r) / (9 * U)) * M.k : 0;
      S.R[n] = hue[0] * li + add; S.G[n] = hue[1] * li + add + lit * .5; S.B[n] = hue[2] * li + add;
      S.K[n] = a < 1 || lit > .45 && random() < .25 ? 1 + random() * 93 | 0 : p.k === 255 ? D[floor(p.h * 9 + (still ? 0 : time * (1.2 + p.h))) % 9] : p.k;
    }
  }

  /* ---------- timeline ---------- */
  const T = { launch: 5, shake: 5.85, open: 7.05 }; // the globe whirls until launch, then one lot flies out, shakes and opens
  const spinFor = s => { T.launch = s; T.shake = s + .85; T.open = s + 2.05; };
  /* Seconds left to whirl, in lettering above the globe. */
  const clock = { said: "", text: null };
  function countdown() {
    const n = ceil(T.launch - pt); if (n < 1) return;
    const said = n < 60 ? "" + n : `${n / 60 | 0}:${("" + n % 60).padStart(2, "0")}`, { W, H, A } = S, mid = max(.075, (L.cy - L.R) / H - .085), half = L.wide ? .12 : .09;
    if (said !== clock.said) { clock.said = said; clock.text = S.letter([said], "Kanit,sans-serif", mid - half, mid + half, L.wide ? .3 : .6); }
    const c = clock.text, beat = 1 + .6 * exp((T.launch - pt - n) * 5);
    const y0 = (c.r0 + c.r1) / 2, z = (c.r1 - c.r0) * 1.1 + 1;
    for (let r = max(0, floor(y0 - z)); r < y0 + z; r++) for (let q = floor(W / 2 - z * 1.7 / A); q < W / 2 + z * 1.7 / A; q++) {
      const i = r * W + q, k = .85 * ease((1 - hypot((q - W / 2) * A / 1.7, r - y0) / z) * 1.6); if (k > 0) { S.R[i] *= 1 - k; S.G[i] *= 1 - k; S.B[i] *= 1 - k; }
    }
    for (const p of c.shade) S.put(p.c, p.r, ":", TH.shade, .5);
    for (const p of c.cells) S.put(p.c, p.r, p.k === 255 ? "#" : String.fromCharCode(p.k + 32), PAL.gold, min(1, .25 + p.s * .85) * beat);
  }
  function go(name) { phase = name; pt = 0; }
  function openUp() {
    go("reveal"); Sound.win(); const { W, H } = S;
    if (!still) { wave = 0; flash = 1; burst(W / 2, H * .4, 800, H * .75, [PAL.snow, PAL.gold, BRIGHT[0], cap.col], 9); }
    burstAt = .9; onReveal && onReveal();
  }

  function step(dt) {
    t += dt; pt += dt; L.dt = dt;
    const { W, H, A } = S;
    let power = 0;
    if (phase === "charge") power = ease(pt / 1.7) * mix(1, .75, ease((T.launch - pt - 2.5) / 2)) * (1 - ease((pt - T.launch) / .9)); // fastest just before the lot flies out
    spinV = mix(.45, 9, power); spin += spinV * dt;
    if (!still) physics(dt, power);

    follow(dt); L.tw = (L.tw || 0) + dt * (2.2 + power * 9 + M.tree * 14);
    const sh0 = max(power, M.stir * M.stir), jx = sh0 * sin(t * 47) * 1.1 * U, jy = sh0 * cos(t * 39) * .5 * U, bx = M.px * 4 * U;
    sky(power);
    snowfall(dt, false, power);
    for (const p of back) S.put(p.c - bx, p.r, p.k, p.col, p.tw ? p.i * (.62 + .38 * sin(L.tw + p.tw)) * (1 + M.tree * .7) : p.i);
    Object.assign(X, { t, dt, phase, power, still });
    if (L.set) {
      S.stamp(L.set, -L.pad - bx, 0); TH.back && TH.back(X);
      for (const p of L.glints) dot(p.c - bx, p.r, p.rad, p.col, (.72 + .4 * sin(L.tw + p.tw)) * (1 + M.tree * .8 + power * .3));
    } else {
      const st = L.art.star, tr = L.tree, x = tr.x - bx, y = tr.y - tr.h - st.h * .32, q = .8 + .2 * sin(t * 2.3) + M.tree * .6 + power * .4, z = H * .13;
      for (let r = max(0, floor(y - z)); r < y + z; r++) for (let c = max(0, floor(x - z / A)); c < min(W, x + z / A); c++) {
        const ex = (c - x) * A, ey = r - y, d = hypot(ex, ey) / z; if (d < 1) S.lit(c, r, C.gold, (1 - d) ** 2 * q * (.16 + .3 * max(0, cos(atan2(ey, ex) * 8 + t * .5)) ** 6));
      }
      S.stamp(st, x - st.w / 2, y - st.h / 2, 1 + q * .25);
    }
    if (TH.wheel) wheel(power);
    const lake = TH.flyer && TH.flyer.lane === "lake"; if (TH.flyer) lake || flyer(); else sleigh();
    bulbs(power);
    globe(L.cx + jx, L.cy + jy, power);
    water(); if (lake) flyer(); L.set && TH.front && TH.front(X); snowfall(dt, true, power); presents(dt);

    const show = phase === "reveal" ? (still ? 1 : ease(pt / .5)) : phase === "close" ? 1 - ease(pt / .55) : phase === "charge" ? ease((pt - T.launch) / .8) * .72 : 0;
    if (show > 0) {
      const d = 1 - show * .8, beam = phase !== "charge" && !still;
      if (beam) for (let i = 0; i < 2048; i++) { const a = i / 2048 * TAU; rays[i] = max(0, sin(a * 9 + t * .5) * .6 + sin(a * 5 - t * .33) * .5 - .25) * show; }
      for (let r = 0, n = 0; r < H; r++) for (let c = 0; c < W; c++, n++) {
        const ray = beam ? rays[L.ang[n]] * L.far[n] : 0;
        S.R[n] = S.R[n] * d + ray * PAL.gold[0]; S.G[n] = S.G[n] * d + ray * PAL.gold[1]; S.B[n] = S.B[n] * d + ray * (PAL.gold[2] + .15);
      }
    }

    lamp();
    if (phase === "charge") {
      if (pt < T.launch) {
        // sparks drawn into the globe
        for (let i = 0; i < 44; i++) {
          const k = (t * .9 + i / 44) % 1, a = i * 2.4 + k * 5 + t, d = L.R * (1.05 + (1 - k) * 1.5);
          dot(L.cx + cos(a) * d / A, L.cy + sin(a) * d, (.25 + k * .5) * U, BRIGHT[i % 6], power * (k + .2));
        }
        countdown();
        if (!risen && pt > T.launch - 2.3) { risen = 1; Sound.rise(T.launch - pt); }
      } else {
        const k = ease((pt - T.launch) / .85), big = min(H * .27, L.hw * .72), sh = ease((pt - T.shake) / (T.open - T.shake));
        const x = W / 2 + sin(t * 61) * sh * 1.8 * U, y = mix(L.cy - L.R * .4, H * .4, k) - sin(k * PI) * H * .1;
        capsule(x, y, mix(L.R * .15, big, outBack(k) * k) * (1 + sh * .07), t * 3.2 * (1 - k * .75), mix(4, .35, k) + sin(t * 26) * sh * .16, cap.col, 0, 1, sh);
        if (k > .5) S.stamp(L.art.hook, x - L.art.hook.w / 2, y - big * (1 + sh * .07) - 3.6 * U, 1.1);
        if (k < 1) burst(x, y, 8, 5 * U, [PAL.gold, cap.col], 5);
        const kn = pt > T.shake ? (pt - T.shake) / .27 | 0 : 0; if (kn > knocked) { knocked = kn; Sound.knock(kn); }
      }
      if (pt > tickAt && pt < T.launch) { Sound.tick(power); tickAt = pt + mix(.16, .035, power); }
      if (pt > T.launch && !cap.popped) { cap.popped = 1; Sound.pop(); }
      if (pt > T.open) openUp();
    } else if (phase === "reveal") {
      if (pt < 1 && !still) capsule(W / 2, H * .4 + pt * pt * H * .3, min(H * .27, L.hw * .72) * (1 + pt * .3), 0, .35 + pt * .9, cap.col, pt * 2.6 + .05, 1 - ease(pt / .8), 1 - pt);
      lettering(pt, 0);
      if (!still && pt > burstAt) {
        burstAt = pt + .55 + random() * .6; const left = shellNo + shells.length & 1;
        shells.push({ x: W * ((left ? .08 : .7) + random() * .22), y: H * (.13 + random() * .24), size: min(H * .2, L.hw * .4) * (.8 + random() * .35), t: 0 });
      }
    } else if (phase === "close") { lettering(9, pt / .5); if (pt > .55) { text = textLines = null; go("idle"); } }

    rockets(dt); particles(dt);
    if (wave >= 0) { wave += dt; const r = wave * H * 1.35; shock(W / 2, H * .4, r, 7 * U * (1 - wave / 1.1)); if (wave > 1.05) wave = -1; }
    if (flash > .02) { const f = flash * .8; for (let n = 0; n < S.N; n++) { S.R[n] += f; S.G[n] += f * .85; S.B[n] += f * .6; } flash *= Math.pow(.0005, dt); }
    if (!L.quiet) S.present(t, ground);
  }

  let last = 0, kick = 0, held = "";
  function frame(now) {
    const raw = (now - last) / 1000; last = now;
    if (still) {
      // reduced motion: the picture holds still while the set time runs, only the countdown changes
      if (phase === "charge") { pt += raw; if (pt >= T.launch) openUp(); if (kick || "" + ceil(T.launch - pt) !== held) { held = "" + ceil(T.launch - pt); kick = 1; } }
      if (kick) { kick = 0; step(.0001); }
    } else {
      if (phase === "charge") pt += max(0, raw - .05); // keep to the clock when frames are slow or the tab was hidden
      step(clamp(raw, .001, .05));
      // Coarser characters if this device cannot keep up
      if (raw < .25 && ++frames > 40) { slow = slow * .96 + raw * .04; if (slow > .034 && S.q < 2.4) { S.q *= 1.2; slow = 0; frames = 0; S.resize(); layout(); } }
    }
    requestAnimationFrame(frame);
  }

  return {
    init(canvas, id) {
      dress(id); S = new Ascii.Screen(canvas);
      const mq = matchMedia("(prefers-reduced-motion:reduce)"); still = mq.matches;
      mq.addEventListener("change", () => { still = mq.matches; kick = 1; });
      setCount(20); layout(); pointer(canvas.parentElement, canvas);
      if (still) { still = false; for (let i = 0; i < 90; i++) physics(.03, 0); still = true; }
      let w = canvas.clientWidth, h = canvas.clientHeight;
      const ro = new ResizeObserver(() => { if (canvas.clientWidth === w && canvas.clientHeight === h) return; w = canvas.clientWidth; h = canvas.clientHeight; S.resize(); layout(); kick = 1; });
      ro.observe(canvas); kick = 1; requestAnimationFrame(frame);
    },
    /* Change festival: a flash and a shockwave cover the swap. */
    theme(id) {
      if (TH.id === id) return; dress(id); gifts = []; shells = []; ripples = []; sparks = []; shellNo = 0;
      layout(); kick = 1; if (!still) { flash = 1.1; wave = 0; }
    },
    fontsReady() { S.resize(); layout(); kick = 1; },
    setCount(n) { setCount(n); kick = 1; },
    /* secs: how long the globe whirls before the lot comes out. No lines: the page shows the names itself. */
    draw(lines, done, secs) {
      spinFor(secs); risen = 0; held = clock.said = "";
      textLines = lines.length ? lines : null; text = textLines && S.letter(lines, FONT, ...box()); onReveal = done;
      cap = { col: BRIGHT[random() * 6 | 0] }; tickAt = 0; knocked = 0; kick = 1;
      go("charge");
    },
    skip() { if (phase === "charge") openUp(); },
    close() { if (phase !== "reveal") return; if (still) { text = textLines = null; go("idle"); kick = 1; } else go("close"); },
    /* Jump ahead in time, for checking a moment of the show. */
    advance(s) { L.quiet = true; for (; s > .04; s -= .04) step(.04); L.quiet = false; step(.04); },
    get phase() { return phase; }
  };
})();
