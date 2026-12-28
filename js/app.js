/* State, fairness and controls. The page keeps everything in this browser only. */
{
  const $ = id => document.getElementById(id), KEY = "ascii-christmas-draw-v1";
  const SAMPLE = "Oliver,Amelia,Noah,Isla,Leo,Freya,Theo,Clara,Hugo,Maya,Felix,Ruby,Jasper,Nora,Arthur,Ivy,Miles,Stella,Oscar,Hazel,Finn,Alice,Ezra,Holly".split(",").join("\n");
  let st = {
    fest: "christmas", mode: "lucky", names: SAMPLE, sample: true, batch: 1, spin: 5, keep: false, sound: true, cur: "p1", nextId: 5,
    prizes: [{ id: "p1", name: "Christmas hamper", qty: 5, per: 1, spin: 5 }, { id: "p2", name: "Gift voucher", qty: 3, per: 1, spin: 5 }, { id: "p3", name: "Wireless earbuds", qty: 2, per: 1, spin: 5 }, { id: "p4", name: "Weekend getaway", qty: 1, per: 1, spin: 5 }],
    log: [], pairs: null, done: 0
  };
  let th = Themes.get(), shown = null, tab = "names", said = "";

  // Unbiased: rejects the uneven tail of the 32-bit range
  const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const list = () => st.names.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const pool = () => {
    const all = list(); if (st.keep) return all;
    for (const e of st.log) { const i = all.indexOf(e.n); if (i >= 0) all.splice(i, 1); }
    return all;
  };
  const used = p => st.log.filter(e => e.id === p.id).length, left = p => Math.max(0, p.qty - used(p));
  const named = () => st.prizes.filter(p => p.name.trim());
  const pair = () => st.mode === "pair";
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private window */ } };

  function plan() {
    if (pair()) {
      const all = st.pairs || list(), n = all.length;
      if (n < 2) return { n: 0, title: "Gift exchange", sub: "Add at least two names" };
      return { n: st.done < n ? 1 : 0, title: st.pairs && st.done < n ? `${all[st.done]}'s turn` : "Gift exchange", sub: st.done < n ? `${st.done} of ${n} matched` : `All ${n} matched. See Results in Setup` };
    }
    const who = pool().length, ps = named();
    if (!list().length) return { n: 0, title: "No names yet", sub: "Open Setup to add some" };
    if (!who) return { n: 0, title: "Everyone has been drawn", sub: "See results or start over in Setup" };
    if (!ps.length) return { n: Math.min(st.batch, who), title: "Pick a winner", sub: `${who} names in the ${th.pot}` };
    let p = ps.find(x => x.id === st.cur) || ps[0]; st.cur = p.id;
    return { n: Math.min(p.per, who, left(p)), p, title: p.name, sub: left(p) ? `${left(p)} of ${p.qty} left · ${who} names in the ${th.pot}` : "All of these are won" };
  }

  function draw() {
    if (Scene.phase === "charge") return Scene.skip();
    const pl = plan(); if (!pl.n) return;
    Sound.unlock();
    let got;
    if (pair()) {
      // One closed loop of shuffled names: nobody can draw themselves
      if (!st.pairs) { st.pairs = shuffle(list()); st.done = 0; }
      const a = st.pairs; got = [{ g: a[st.done], n: a[(st.done + 1) % a.length] }];
    } else {
      const src = shuffle(pool()); got = src.slice(0, pl.n).map(n => ({ n, id: pl.p?.id, p: pl.p?.name }));
    }
    shown = null; said = "";
    if (innerWidth <= 860) panel(false);
    Scene.draw(got.length > 6 ? [] : got.map(e => e.n), () => {
      if (pair()) st.done++; else st.log.push(...got);
      shown = got; said = pair() ? `${got[0].g} gives a gift to` : got[0].p || "Winner";
      const ps = named(), i = ps.findIndex(p => p.id === st.cur);
      if (!pair() && i >= 0 && !left(ps[i])) { const nx = [...ps.slice(i + 1), ...ps.slice(0, i)].find(left); if (nx) st.cur = nx.id; }
      save(); render(); board();
    }, pl.p ? pl.p.spin : st.spin);
    render();
  }
  function back() { shown = null; said = ""; Scene.close(); render(); }

  /* More than six winners would make the ASCII lettering too small to read, so they get a board of plain type,
     in as many columns as keep it largest. */
  function board() {
    const el = $("board"); if (el.hidden) return;
    const font = getComputedStyle(el).fontFamily, g = document.createElement("canvas").getContext("2d"); g.font = `800 100px ${font}`;
    el.style.bottom = `${$("hud").offsetHeight - 40}px`;
    const n = shown.length, wide = Math.max(...shown.map(e => g.measureText(e.n).width)) / 100 + 1, w = el.clientWidth - 4, h = el.clientHeight;
    let fs = 0; for (let k = 1; k <= 6; k++) fs = Math.max(fs, Math.min(w / (k * wide), h / (Math.ceil(n / k) * 1.4)));
    el.style.fontSize = `${Math.max(15, Math.min(fs * .98, innerHeight * .1))}px`; el.style.setProperty("--w", `${wide}em`);
    if (el.childElementCount) return;
    el.replaceChildren(...shown.map((e, i) => { const l = document.createElement("li"); l.textContent = e.n; l.style.animationDelay = `${i * Math.min(.09, 1.6 / n)}s`; return l; }));
  }

  function render() {
    const pl = plan(), busy = Scene.phase === "charge", total = pair() ? (st.pairs || list()).length - st.done : pool().length;
    $("prize").textContent = pl.title; $("sub").textContent = pl.sub;
    const choice = !pair() && named().length > 1;
    $("prev").style.visibility = $("next").style.visibility = choice ? "" : "hidden";
    $("pick").hidden = !!shown; $("prev").disabled = $("next").disabled = busy; const many = shown?.length > 6; $("plain").hidden = !shown || many; $("board").hidden = !many; if (!many) $("board").replaceChildren();
    $("over").textContent = said;
    $("plain").textContent = shown ? shown.map(e => e.n).join("  ·  ") : "";
    $("go").textContent = busy ? "Skip to result" : shown ? (pl.n ? "Draw again" : "All done") : pair() ? "Draw a match" : pl.n > 1 ? `Draw ${pl.n} winners` : "Draw a winner";
    $("go").disabled = !busy && !pl.n; $("back").hidden = !shown;
    $("hint").textContent = shown ? (pl.n ? `Next: ${pl.title}` : pl.sub) : st.sample && !busy ? "Sample names and prizes. Add yours in Setup" : "";
    $("sound").textContent = `Sound ${st.sound ? "on" : "off"}`; $("sound").setAttribute("aria-pressed", st.sound); Sound.on = st.sound;

    const all = list(), dup = all.length - new Set(all).size, log = results();
    $("t-names").lastElementChild.textContent = all.length;
    $("t-prizes").lastElementChild.textContent = named().length;
    $("t-log").lastElementChild.textContent = log.length;
    for (const k of ["names", "prizes", "log"]) { $("p-" + k).hidden = k !== tab; $("t-" + k).setAttribute("aria-selected", k === tab); $("t-" + k).tabIndex = k === tab ? 0 : -1; }
    $("m-lucky").checked = !pair(); $("m-pair").checked = pair();
    const lock = pair() && !!st.pairs;
    if ($("names").value !== st.names) $("names").value = st.names;
    $("names").readOnly = lock; $("dedupe").disabled = lock || !dup; $("wipe").disabled = lock || !all.length; $("file").disabled = lock;
    for (const id of ["m-lucky", "m-pair"]) $(id).disabled = busy;
    $("note").textContent = lock ? "Names are locked while matching is under way. Start over in Results to edit them." : `${all.length} ${all.length === 1 ? "name" : "names"}${dup ? `, ${dup} repeated. Each repeat is an extra chance to win.` : ""}`;
    $("opts").hidden = pair(); $("noprize").hidden = pair() || !!named().length; $("allspin").hidden = !pair() && !!named().length;
    $("allspin").firstElementChild.textContent = pair() ? "Gift exchange spin time in seconds" : "Spin time in seconds";
    $("keep").checked = st.keep;
    st.prizes.forEach(p => { const s = $("left-" + p.id); if (s) s.textContent = `${used(p)} of ${p.qty} won`; });
    $("none").hidden = !!log.length;
    const li = log.map((e, i) => { const l = document.createElement("li"), n = document.createElement("i"), b = document.createElement("strong"); n.textContent = i + 1; b.textContent = e.a; l.append(n, b); if (e.b) { const s = document.createElement("span"); s.textContent = e.b; l.append(s); } return l; });
    $("log").replaceChildren(...li.reverse());
    for (const id of ["copy", "undo", "reset"]) $(id).disabled = !log.length || busy;
    Scene.setCount(total);
  }
  const results = () => pair() ? (st.pairs || []).slice(0, st.done).map((g, i, a) => ({ a: `${g} -> ${st.pairs[(i + 1) % st.pairs.length]}` })) : st.log.map(e => ({ a: e.n, b: e.p }));

  // A labelled whole-number box that keeps o[key] within its limits
  const LIM = { qty: [1, 999], per: [1, 50], batch: [1, 50], spin: [2, 600] };
  const whole = (v, key) => Math.min(LIM[key][1], Math.max(LIM[key][0], parseInt(v) || LIM[key][0]));
  function bind(q, o, key) {
    [q.min, q.max] = LIM[key]; q.type = "number"; q.inputMode = "numeric"; q.value = o()[key];
    q.oninput = () => { o()[key] = whole(q.value, key); commit(); };
    q.onblur = () => { q.value = o()[key]; };
  }
  function num(p, key, label) {
    const l = document.createElement("label"), q = document.createElement("input"); q.id = `${key}-${p.id}`;
    bind(q, () => p, key); l.append(label, q); return l;
  }
  function prizes() {
    $("prizes").replaceChildren(...st.prizes.map(p => {
      const l = document.createElement("li"), n = document.createElement("input"), q = num(p, "qty", "Quantity"), r = num(p, "per", "Names per round"), v = num(p, "spin", "Spin seconds"), x = document.createElement("button"), s = document.createElement("small");
      n.type = "text"; n.id = "name-" + p.id; n.value = p.name; n.placeholder = "Prize name"; n.setAttribute("aria-label", "Prize name");
      x.textContent = "Del"; x.setAttribute("aria-label", `Delete ${p.name}`); s.id = "left-" + p.id;
      n.oninput = () => { p.name = n.value; st.sample = false; commit(); };
      x.onclick = () => { st.prizes = st.prizes.filter(o => o !== p); prizes(); commit(); $("add").focus(); };
      l.append(n, x, q, r, v, s); return l;
    }));
  }
  /* Dress the whole page for a festival. Sample prizes change with it; prizes you typed stay. */
  function festival(id, first) {
    const old = th; th = Themes.get(id); st.fest = th.id;
    old.prizes.forEach((name, i) => { const p = st.prizes.find(p => p.id === "p" + (i + 1)); if (p && p.name === name) p.name = th.prizes[i]; });
    const root = document.documentElement.style;
    for (const k in th.css) root.setProperty("--" + k, th.css[k]);
    root.setProperty("--head", th.head);
    for (const k of ["wand", "mitt"]) th[k] ? root.setProperty("--" + k, th[k]()) : root.removeProperty("--" + k);
    document.title = $("title").textContent = th.title; Sound.theme = th;
    for (const b of $("fests").children) b.setAttribute("aria-checked", b.value === th.id);
    if (first) return;
    Scene.theme(th.id); prizes(); commit(); fonts(); Sound.unlock(); Sound.chime();
  }
  // Canvas lettering needs the real fonts before it can use them
  const fonts = () => { const id = th.id; Promise.all([document.fonts.load("800 40px Kanit", "ก"), document.fonts.load(`800 40px ${th.big}`, "Aก"), document.fonts.load('500 20px "IBM Plex Mono"', "A")]).then(() => id === th.id && Scene.fontsReady(), () => {}); };
  const nextFest = () => { const l = Themes.list; festival(l[(l.indexOf(th) + 1) % l.length].id); };

  /* The menu bar stays out of the picture until the pointer comes near the top. */
  let hide = 0;
  const bar = on => { clearTimeout(hide); if (on) $("bar").classList.add("on"); else hide = setTimeout(() => { $("bar").classList.remove("on"); fests(false); }, 600); };
  const fests = on => { $("fests").hidden = !on; $("theme").setAttribute("aria-expanded", on); };

  const commit = () => { save(); render(); };
  const setNames = v => { st.names = v; st.sample = false; commit(); };

  function panel(on) {
    $("panel").hidden = !on; $("open").setAttribute("aria-expanded", on);
    if (on) $("t-" + tab).focus(); else if ($("panel").contains(document.activeElement)) $("open").focus();
  }
  const flip = d => { const ps = named(), i = ps.findIndex(p => p.id === st.cur); st.cur = ps[(i + d + ps.length) % ps.length].id; commit(); };
  // Destructive buttons ask for a second press
  const twice = (b, f) => { const label = b.textContent; let h; const off = () => { b.textContent = label; b.classList.remove("arm"); h = 0; }; b.onclick = () => { if (h) { clearTimeout(h); off(); f(); } else { b.textContent = b.dataset.ask; b.classList.add("arm"); h = setTimeout(off, 3000); } }; };
  const say = (b, msg) => { const o = b.dataset.o ||= b.textContent; b.textContent = msg; setTimeout(() => b.textContent = o, 1800); };

  function start(d) {
    let old = d?.st; if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable */ }
    if (old && Array.isArray(old.prizes) && Array.isArray(old.log) && typeof old.names === "string") st = { ...st, ...old };
    st.spin = whole(st.spin, "spin");
    for (const p of st.prizes) { p.per = whole(p.per || st.batch, "per"); p.spin = whole(p.spin || st.spin, "spin"); }
    st.batch = whole(st.batch, "batch");
    if (d?.tab) tab = d.tab;
    $("fests").replaceChildren(...Themes.list.map(f => {
      const b = document.createElement("button"), s = document.createElement("span"); b.value = f.id; b.id = "fest-" + f.id; b.setAttribute("role", "menuitemradio");
      s.style.background = `linear-gradient(90deg,${f.swatch.map((c, i) => `${c} ${i * 33.4}% ${(i + 1) * 33.4}%`).join()})`; b.append(s, f.name);
      b.onclick = () => { if (f !== th) festival(f.id); if (!matchMedia("(hover:hover)").matches) fests(false); }; return b;
    }));
    festival(st.fest, true);
    Scene.init($("view"), th.id);
    prizes(); render(); if (d?.open) panel(true);

    $("go").onclick = draw; $("back").onclick = back; $("prev").onclick = () => flip(-1); $("next").onclick = () => flip(1);
    $("open").onclick = () => panel($("panel").hidden); $("shut").onclick = () => panel(false);
    $("theme").onclick = () => fests($("fests").hidden);
    $("grip").onclick = () => { const on = !$("bar").classList.contains("on"); clearTimeout(hide); $("bar").classList.toggle("on", on); if (!on) fests(false); };
    let near = false; const edge = on => { if (on !== near) bar(near = on); };
    $("stage").addEventListener("pointermove", e => { if (e.pointerType === "mouse") edge(e.clientY < 64 || (near && !!e.target.closest("#bar"))); });
    $("stage").addEventListener("pointerleave", e => { if (e.pointerType === "mouse") edge(false); });
    $("stage").addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" && !e.target.closest("#bar,#grip")) bar(false); });
    bar(true); hide = setTimeout(() => near || bar(false), 2600);
    $("sound").onclick = () => { st.sound = !st.sound; commit(); if (st.sound) Sound.unlock(); };
    if (!document.fullscreenEnabled) $("full").hidden = true;
    $("full").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { $("full").hidden = true; });
    document.addEventListener("fullscreenchange", () => { $("full").textContent = document.fullscreenElement ? "Exit full screen" : "Full screen"; });
    const tabs = ["names", "prizes", "log"];
    tabs.forEach((k, i) => {
      $("t-" + k).onclick = () => { tab = k; render(); };
      $("t-" + k).onkeydown = e => { const m = { ArrowRight: 1, ArrowLeft: 2 }[e.key]; if (m) { tab = tabs[(i + m) % 3]; render(); $("t-" + tab).focus(); } };
    });
    $("m-lucky").onchange = $("m-pair").onchange = e => { st.mode = e.target.value; if (shown) back(); commit(); };
    $("names").oninput = e => setNames(e.target.value);
    $("dedupe").onclick = () => setNames([...new Set(list())].join("\n"));
    twice($("wipe"), () => { setNames(""); $("names").focus(); });
    $("file").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const add = (await f.text()).replace(/^\uFEFF/, "").split(/\r?\n/).map(l => l.split(/[,\t;]/)[0].trim().replace(/^"|"$/g, "")).filter(Boolean);
      setNames([...(st.sample ? [] : list()), ...add].join("\n")); e.target.value = "";
    };
    bind($("batch"), () => st, "batch"); bind($("spin"), () => st, "spin");
    $("keep").onchange = e => { st.keep = e.target.checked; commit(); };
    $("add").onclick = () => { const id = "p" + st.nextId++; st.prizes.push({ id, name: "", qty: 1, per: 1, spin: 5 }); prizes(); commit(); $("name-" + id).focus(); };
    $("copy").onclick = e => { const b = e.currentTarget; navigator.clipboard.writeText(results().map((r, i) => `${i + 1}. ${r.a}${r.b ? ` - ${r.b}` : ""}`).join("\n")).then(() => say(b, "Copied"), () => say(b, "Copy was blocked")); };
    $("undo").onclick = () => { if (pair()) { if (--st.done <= 0) { st.done = 0; st.pairs = null; } } else { const e = st.log.pop(); if (e?.id) st.cur = e.id; } if (shown) back(); commit(); };
    twice($("reset"), () => { if (pair()) { st.pairs = null; st.done = 0; } else { st.log = []; st.cur = st.prizes[0]?.id; } if (shown) back(); commit(); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { if (!$("fests").hidden) { fests(false); $("theme").focus(); } else if (!$("panel").hidden) panel(false); else if (shown) back(); return; }
      if ((e.key === " " || e.key === "Enter") && !e.repeat && !e.target.closest("button,input,textarea,select,label")) { e.preventDefault(); draw(); }
      if (e.key.toLowerCase() === "t" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest("input,textarea,select")) nextFest();
    });
    self.claude?.hot?.snapshot?.(() => ({ st, tab, open: !$("panel").hidden }));
    addEventListener("resize", board); fonts();
  }
  const hot = self.claude?.hot; hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
