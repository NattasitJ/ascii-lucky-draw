/* All sound is synthesised; nothing to download. Winning tunes: Jingle Bells, Auld Lang Syne, Mo Li Hua and
   Bach's Toccata in D minor (all public domain); the two Thai festivals play short original phrases. */
const Sound = (() => {
  let ac, out, noise;
  const S = { on: true };
  S.unlock = () => {
    if (!S.on) return;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = .5;
        const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      ac.resume().catch(() => {});
    } catch { ac = null; }
  };
  const ok = () => S.on && ac && ac.state === "running";
  const env = (v, at, dur) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(v, at + .006);
    g.gain.exponentialRampToValueAtTime(.0001, at + dur); g.connect(out); return g;
  };
  const tone = (f, v, dur, wait = 0, type = "sine", to) => {
    const at = ac.currentTime + wait, o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(env(v, at, dur)); o.start(at); o.stop(at + dur + .05);
  };
  const hiss = (f, v, dur, wait = 0, to, q = 1) => {
    const at = ac.currentTime + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter();
    s.buffer = noise; s.loop = true; b.type = "bandpass"; b.Q.value = q;
    b.frequency.setValueAtTime(f, at); if (to) b.frequency.exponentialRampToValueAtTime(to, at + dur);
    s.connect(b); b.connect(env(v, at, dur)); s.start(at, Math.random() * .5); s.stop(at + dur + .05);
  };
  const bar = (f, v, wait) => { tone(f, v, .9, wait); tone(f * 3.98, v * .25, .18, wait); };
  // One instrument per festival
  const VOICE = {
    bell: bar,
    organ: (f, v, wait) => { for (const [m, k] of [[.5, .5], [1, .45], [2, .25], [3, .1]]) tone(f * m, v * k, .75, wait, "sawtooth"); },
    pluck: (f, v, wait) => { tone(f, v * 1.5, .7, wait, "triangle"); tone(f * 2.01, v * .5, .3, wait, "triangle"); hiss(f * 4, v * .3, .03, wait); },
    wood: (f, v, wait) => { for (const d of [0, .06]) { tone(f, v * 1.3, .22, wait + d, "triangle"); tone(f * 2.7, v * .4, .06, wait + d); } },
    khim: (f, v, wait) => { tone(f, v * 1.2, 1.5, wait, "triangle"); tone(f * 2.004, v * .5, 1.1, wait); tone(f * 3.01, v * .2, .5, wait); }
  };
  const PERC = {
    sleigh: i => hiss(8200, i % 2 ? .05 : .1, .07, .2 + i * .17, 0, 7),
    drum: i => i % 4 === 3 || (tone(i % 4 ? 130 : 88, .45, .22, .2 + i * .15, "sine", 50), hiss(i % 4 ? 5200 : 900, .07, .1, .2 + i * .15)),
    ching: i => (tone(i % 2 ? 2350 : 2620, .07, i % 2 ? .08 : .6, .2 + i * .2), hiss(6800, .04, .06, .2 + i * .2, 0, 6)),
    thunder: i => i % 5 || hiss(110, .5, 1.5, .1 + i * .2, 45, .7)
  };
  S.tick = p => ok() && (tone(500 + Math.random() * 900 + p * 500, .09, .05, 0, "triangle"), hiss(7800, .14, .07, 0, 0, 7));
  S.rise = d => ok() && (hiss(300, .16, d, 0, 5000, 2), tone(90, .12, d, 0, "sawtooth", 420));
  S.pop = () => ok() && (tone(240, .4, .22, 0, "sine", 900), hiss(1200, .2, .2, 0, 4000));
  S.knock = i => ok() && tone(160 + i * 40, .35, .12, 0, "triangle", 90);
  S.win = () => {
    if (!ok()) return;
    tone(130, .8, .7, 0, "sine", 38); hiss(5000, .4, 1.1, 0, 500, .6);
    const th = S.theme, play = VOICE[th.voice];
    for (const [f, b] of th.tune) { play(f, .2, .2 + b * th.beat); play(f / 2, .1, .2 + b * th.beat); }
    for (let i = 0; i < 16; i++) PERC[th.perc](i);
  };
  S.chime = () => ok() && [...new Set(S.theme.tune.map(n => n[0]))].sort((a, b) => a - b).slice(0, 5).forEach((f, i) => VOICE[S.theme.voice](f, .13, i * .08));
  S.fire = () => ok() && (tone(100, .16, .4, 0, "sine", 45), hiss(2600, .07, .7, .05, 700, .7));
  return S;
})();
