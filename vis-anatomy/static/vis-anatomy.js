/* VIS-Anatomy project page. examples.json and results.json are exported from the paper's archive by
   scripts/web_examples.py and scripts/web_results.py of the research repository. */
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const NS = "http://www.w3.org/2000/svg";
const wait = ms => new Promise(r => setTimeout(r, ms));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "html" ? (e.innerHTML = v) : e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
function s(tag, attrs = {}, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}
function inView(el, fn, threshold = 0.3) {
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { fn(); o.disconnect(); } }), { threshold }).observe(el);
}
function visible(el, fn, threshold = 0.25) {
  new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold }).observe(el);
}

/* the seven types and the correct share, in the order of the paper's bars */
const TYPES = [
  ["correct", "Correct", "#009E73", "pixels on the object and the track"],
  ["neighbour", "Neighbour", "#D55E00", "track on a same-class object"],
  ["class", "Class", "#F0E442", "track on an object of another class"],
  ["background", "Background", "#666666", "track off every object, object visible"],
  ["ghost", "Ghost", "#BBBBBB", "track off every object, object absent"],
  ["stolen", "Stolen", "#CC79A7", "object covered by a neighbour's track"],
  ["absent", "Absent", "#0072B2", "object missed, its track empty"],
  ["partial", "Partial", "#56B4E9", "object missed, its track present"],
];
const COLOR = Object.fromEntries(TYPES.map(t => [t[0], t[2]]));
const LABEL = Object.fromEntries(TYPES.map(t => [t[0], t[1]]));
const ERR = TYPES.slice(1).map(t => t[0]);
const HATCH = "repeating-linear-gradient(135deg,#303639 0 2px,#BBBBBB 2px 6px)";
const fill = k => k === "ghost" ? HATCH : COLOR[k];
const CATEGORY = { Vehical: "vehicle" };   // OVIS spells the class "Vehical"
const noun = ex => (CATEGORY[ex.category] || ex.category).toLowerCase();
const plural = (n, w) => `${n} ${w}${n === 1 || w === "fish" ? "" : w.endsWith("s") ? "es" : "s"}`;
const dominant = ex => ERR.reduce((a, b) => ex.shares[b] > ex.shares[a] ? b : a);
const STORY = {
  neighbour: w => `The track spreads onto another ${w} of the same class.`,
  ghost: w => `The track stays on after the ${w} has left the view.`,
  stolen: w => `Another ${w}'s track covers this ${w}.`,
  absent: w => `The track is empty while the ${w} is still visible.`,
  partial: w => `The track covers only part of the ${w}.`,
  background: w => `The track spills off the ${w} onto the background.`,
};
const pct = v => `${(100 * v).toFixed(1)}%`;

/* ------------------------------------------------------------------ frame stage and timeline */
class Stage {
  constructor(root, ex) {
    this.root = root; this.ex = ex;
    root.innerHTML = "";
    root.style.aspectRatio = `${ex.size[0]} / ${ex.size[1]}`;
    this.raw = h("img", { alt: "", decoding: "async" });
    this.an = h("img", { alt: `VIS-Anatomy overlay of a ${noun(ex)}`, decoding: "async", class: "an" });
    this.tag = h("div", { class: "tag" }); this.ftag = h("div", { class: "tag ftag" });
    root.append(this.raw, this.an, this.tag, this.ftag);
    ex.frames.forEach(f => { new Image().src = f.raw; new Image().src = f.anatomy; });
    this.k = 0;
  }
  show(k) {
    this.k = k; const f = this.ex.frames[k];
    this.raw.src = f.raw; this.an.src = f.anatomy;
    this.ftag.textContent = `Frame ${f.frame + 1} / ${this.ex.length}`;
  }
}

/* Pixels per frame, stacked by type, over the whole video; the shown frames are ticked below. */
class Timeline {
  constructor(root, ex, onSeek) {
    this.root = root; this.ex = ex; root.innerHTML = "";
    const L = ex.length, H = 100;
    const tot = ex.counts.map(c => Object.values(c).reduce((a, b) => a + b, 0));
    const max = Math.max(...tot, 1);
    this.svg = s("svg", { viewBox: `0 0 ${L} ${H + 14}`, preserveAspectRatio: "none", role: "img", "aria-label": "Pixels per frame by error type" });
    this.groups = {};
    for (const [k] of TYPES) { this.groups[k] = s("g", { "data-type": k }); this.svg.append(this.groups[k]); }
    ex.counts.forEach((c, f) => {
      let y = H;
      for (const [k] of TYPES) {
        const v = c[k] / max * H;
        if (v <= 0) continue;
        y -= v;
        this.groups[k].append(s("rect", { x: f + 0.08, y, width: 0.84, height: v, fill: k === "ghost" ? "#9a9a9a" : COLOR[k] }));
      }
    });
    ex.frames.forEach(fr => this.svg.append(s("rect", { class: "tick", x: fr.frame + 0.15, y: H + 5, width: 0.7, height: 6 })));
    this.cur = s("rect", { class: "cur", x: 0, y: 0.5, width: 1, height: H + 13 });
    this.svg.append(this.cur);
    const cap = h("div", { class: "tl-cap", html: `<span>Frame 1</span><span>Pixels per frame by type</span><span>Frame ${L}</span>` });
    root.append(this.svg, cap);
    if (onSeek) {
      this.svg.style.cursor = "pointer";
      this.svg.addEventListener("click", e => {
        const r = this.svg.getBoundingClientRect(), f = (e.clientX - r.left) / r.width * L;
        let best = 0;
        ex.frames.forEach((fr, k) => { if (Math.abs(fr.frame + 0.5 - f) < Math.abs(ex.frames[best].frame + 0.5 - f)) best = k; });
        onSeek(best);
      });
    }
  }
  at(k) { const f = this.ex.frames[k].frame; this.cur.setAttribute("x", f); this.cur.setAttribute("width", Math.max(1, this.ex.length / 140)); }
  focus(type) { for (const [k, g] of Object.entries(this.groups)) g.style.opacity = !type || k === type ? 1 : 0.15; }
}

function unionBar(el, shares, shown = true) {
  el.innerHTML = "";
  for (const [k] of TYPES) {
    const i = h("i", { title: `${LABEL[k]} ${pct(shares[k])}` });
    i.style.background = fill(k); i.style.flexGrow = shown ? shares[k] : 0; i.style.flexBasis = "0";
    el.append(i);
  }
}

/* ------------------------------------------------------------------ hero theatre */
function hero(EX) {
  const tabs = $("#thTabs"), quote = $("#thQuote"), bar = $("#thBar"), thr = $("#thThr"), legend = $("#thLegend"), prog = $("#thProg");
  let token = 0, idx = 0, onScreen = true;
  EX.forEach((ex, i) => {
    const d = dominant(ex);
    const b = h("button", { html: `<i style="background:${fill(d)}"></i>${LABEL[d]}` });
    b.onclick = () => play(i); tabs.append(b);
  });
  for (let t = 0.5; t < 0.951; t += 0.05) thr.append(h("span", { style: `left:${t * 100}%` }));
  for (const [k, l] of TYPES) legend.append(h("span", { "data-k": k, html: `<i style="background:${fill(k)}"></i>${l}` }));
  visible($("#theatre"), v => { onScreen = v; });

  async function play(i) {
    const my = ++token; idx = i;
    $$("button", tabs).forEach((b, k) => b.classList.toggle("on", k === i));
    const ex = EX[i], d = dominant(ex);
    const stage = new Stage($("#thStage"), ex), tl = new Timeline($("#thTl"), ex);
    stage.tag.textContent = `${ex.system}`;
    $("#thSys").textContent = `${plural(ex.same_class, noun(ex))} in the clip · one object and its matched track`;
    quote.innerHTML = `“${STORY[d](noun(ex))}”`;
    $("#thJ").textContent = ex.J.toFixed(2);
    $("#thHits").textContent = `${ex.ap_hits} of 10`;
    $$("span", thr).forEach((t, k) => t.classList.toggle("hit", ex.J >= 0.5 + 0.05 * k - 1e-9));
    $$("span", legend).forEach(e => e.classList.toggle("big", e.dataset.k === d || e.dataset.k === "correct"));
    unionBar(bar, ex.shares, false);
    const total = 9600;
    prog.style.transition = "none"; prog.style.width = "0";
    requestAnimationFrame(() => requestAnimationFrame(() => { prog.style.transition = `width ${total}ms linear`; prog.style.width = "100%"; }));
    stage.show(0); tl.at(0);
    setTimeout(() => { if (my === token) unionBar(bar, ex.shares, true); }, 500);
    for (let k = 1; k < ex.frames.length; k++) {
      await wait(reduced ? 0 : 760); if (my !== token) return;
      stage.show(k); tl.at(k);
    }
    await wait(total - 760 * (ex.frames.length - 1)); if (my !== token) return;
    while (!onScreen || document.hidden) { await wait(400); if (my !== token) return; }
    play((idx + 1) % EX.length);
  }
  play(0);
}

/* ------------------------------------------------------------------ explorer */
function explorer(EX) {
  const tabs = $("#exTabs"), rows = $("#exRows"), player = $("#exPlayer");
  let stage, tl, timer = null, playing = true, view = "an", live = false, cur = 0;
  EX.forEach((ex, i) => {
    const d = dominant(ex);
    const b = h("button", { html: `${LABEL[d]}<small>${ex.system}</small>` });
    b.onclick = () => load(i); tabs.append(b);
  });
  $$("#exView button").forEach(b => b.onclick = () => {
    view = b.dataset.v; $$("#exView button").forEach(x => x.classList.toggle("on", x === b));
    $("#exStage").classList.toggle("raw", view === "raw");
  });
  visible($("#exStage"), v => { live = v; });

  function load(i) {
    clearInterval(timer);
    $$("button", tabs).forEach((b, k) => b.classList.toggle("on", k === i));
    const ex = EX[i], d = dominant(ex);
    stage = new Stage($("#exStage"), ex); stage.tag.textContent = "OVIS valid";
    tl = new Timeline($("#exTl"), ex, k => { playing = false; icon(); go(k); });
    $("#exSys").textContent = ex.system;
    $("#exQ").textContent = STORY[d](noun(ex));
    $("#exMeta").textContent = `${ex.length} frames · ${plural(ex.same_class, noun(ex))} in the clip · score-free matching`;
    rows.innerHTML = "";
    for (const [k, l, , desc] of TYPES) {
      const v = ex.shares[k];
      const r = h("div", { class: "row" + (v === 0 ? " zero" : "") });
      r.innerHTML = `<span class="sw" style="background:${fill(k)}"></span><span class="nm">${l}<small>${desc}</small></span><span class="tr"><i style="background:${fill(k)}"></i></span><span class="pv">${pct(v)}</span>`;
      r.onmouseenter = () => { tl.focus(k); r.classList.add("hot"); };
      r.onmouseleave = () => { tl.focus(null); r.classList.remove("hot"); };
      rows.append(r);
      requestAnimationFrame(() => requestAnimationFrame(() => { r.querySelector("i").style.transform = `scaleX(${v})`; }));
    }
    const sep = ex.shares.neighbour + ex.shares.stolen;
    $("#exVerdict").innerHTML = `<b>Separation ${pct(sep)}</b><span>mask IoU ${ex.J.toFixed(3)} · ${ex.ap_hits} of 10 AP thresholds</span>`;
    buildPlayer(ex);
  }
  let icon = () => {}, go = () => {};
  function buildPlayer(ex) {
    player.innerHTML = "";
    const btn = h("button", { "aria-label": "Play or pause" });
    const dots = h("div", { class: "dots" });
    const lab = h("span", { class: "fl" });
    ex.frames.forEach((_, k) => dots.append(Object.assign(h("i"), { onclick: () => { playing = false; icon(); go(k); } })));
    player.append(btn, dots, lab);
    icon = () => { btn.innerHTML = playing ? '<svg viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1.5" width="3" height="9"/><rect x="7" y="1.5" width="3" height="9"/></svg>' : '<svg viewBox="0 0 12 12" fill="currentColor"><path d="M3 1.5l7 4.5-7 4.5z"/></svg>'; };
    go = k => {
      cur = k; stage.show(k); tl.at(k);
      $$("i", dots).forEach((d, j) => d.classList.toggle("on", j <= k));
      lab.textContent = `FRAME ${ex.frames[k].frame + 1} / ${ex.length}`;
    };
    btn.onclick = () => { playing = !playing; icon(); };
    playing = true; icon(); go(0);
    timer = setInterval(() => { if (playing && live && !document.hidden) go((cur + 1) % ex.frames.length); }, 900);
  }
  load(0);
}

/* ------------------------------------------------------------------ method */
function method(EX) {
  const steps = $$("#steps .step"), scenes = $$("#canvas .scene");
  const DUR = [7000, 9000, 8000];
  let cur = -1, timer = null, live = false;
  const INK = "#1d1b21", MUT = "#7c766e";

  // step 1: three objects of one class, four tracks in score order
  const m1 = $("#mMatch");
  const G = [[150, 90], [150, 180], [150, 270]], P = [[470, 70], [470, 150], [470, 230], [470, 310]];
  const hung = [[0, 1], [1, 0], [2, 2]], ap = [[0, 1], [1, 0]];
  m1.append(s("text", { class: "m-lbl", x: 150, y: 30, "text-anchor": "middle" }, "objects"),
    s("text", { class: "m-lbl", x: 470, y: 30, "text-anchor": "middle" }, "tracks, score ↓"));
  const e1 = hung.map(([g, p]) => { const e = s("path", { class: "edge", d: `M${G[g][0] + 26},${G[g][1]} L${P[p][0] - 26},${P[p][1]}`, pathLength: 1 }); m1.append(e); return e; });
  const e2 = ap.map(([g, p]) => { const e = s("path", { class: "edge ap", d: `M${G[g][0] + 26},${G[g][1] + 6} L${P[p][0] - 26},${P[p][1] + 6}` }); m1.append(e); return e; });
  G.forEach(([x, y], k) => m1.append(s("circle", { cx: x, cy: y, r: 24, fill: "#fbf9f6", stroke: INK, "stroke-width": 2, "stroke-dasharray": "5 4" }), s("text", { class: "m-txt", x, y: y + 5, "text-anchor": "middle" }, `G${k + 1}`)));
  P.forEach(([x, y], k) => m1.append(s("rect", { x: x - 24, y: y - 20, width: 48, height: 40, rx: 10, fill: "#fbf9f6", stroke: INK, "stroke-width": 2 }), s("text", { class: "m-txt", x, y: y + 5, "text-anchor": "middle" }, `M${k + 1}`)));
  const k1 = s("g", { class: "fade" }), k2 = s("g", { class: "fade" });
  k1.append(s("line", { x1: 40, x2: 70, y1: 344, y2: 344, stroke: "#514579", "stroke-width": 2 }), s("text", { class: "m-lbl", x: 78, y: 348 }, "score-free: maximum total video IoU"));
  k2.append(s("line", { x1: 360, x2: 390, y1: 344, y2: 344, stroke: "#c27753", "stroke-width": 2, "stroke-dasharray": "4 4" }), s("text", { class: "m-lbl", x: 398, y: 348 }, "AP: by score, IoU ≥ t"));
  m1.append(k1, k2);

  // step 2: one object on three frames, regions painted in the priority of the definition
  const m2 = $("#mSplit"), defs = s("defs"); m2.append(defs);
  const panels = [
    { x: 10, t: "object and track present", G: true, M: true },
    { x: 220, t: "track empty", G: true, M: false },
    { x: 430, t: "object absent", G: false, M: true },
  ];
  const layers = [];
  panels.forEach((pn, k) => {
    const ox = pn.x, g = s("g");
    const shp = {
      G: `M${ox + 50},${120} q0,-50 50,-50 h20 q50,0 50,50 v50 q0,50 -50,50 h-20 q-50,0 -50,-50z`,
      O: `M${ox + 120},${150} q0,-40 40,-40 h10 q30,0 30,40 v60 q0,40 -30,40 h-10 q-40,0 -40,-40z`,
      X: `M${ox + 20},${215} h60 v55 h-60z`,
      M: `M${ox + 75},${95} h110 v120 h-110z`,
      S: `M${ox + 30},${150} h55 v90 h-55z`,
    };
    const clip = (id, d) => { const c = s("clipPath", { id }); c.append(s("path", { d })); defs.append(c); return `url(#${id})`; };
    const cM = clip(`cM${k}`, shp.M), cG = clip(`cG${k}`, shp.G), cS = clip(`cS${k}`, shp.S);
    const add = (type, d, clipPath) => { const p = s("path", { class: "region", d, fill: COLOR[type], "clip-path": clipPath || "" }); p.dataset.t = type; g.append(p); layers.push(p); return p; };
    if (pn.G && pn.M) { add("partial", shp.G); add("stolen", shp.S, cG); }
    if (pn.G && !pn.M) { add("absent", shp.G); add("stolen", shp.S, cG); }
    if (pn.M) {
      add(pn.G ? "background" : "ghost", shp.M);
      add("class", shp.X, cM);
      add("neighbour", shp.O, cM);
      if (pn.G) add("correct", shp.G, cM);
    }
    // outlines: objects dashed, tracks solid
    g.append(s("path", { d: shp.O, fill: "none", stroke: MUT, "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
    g.append(s("path", { d: shp.X, fill: "none", stroke: MUT, "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
    g.append(s("path", { d: shp.S, fill: "none", stroke: MUT, "stroke-width": 1.5 }));
    if (pn.G) g.append(s("path", { d: shp.G, fill: "none", stroke: INK, "stroke-width": 2.2, "stroke-dasharray": "6 4" }));
    if (pn.M) g.append(s("path", { d: shp.M, fill: "none", stroke: INK, "stroke-width": 2.2 }));
    g.append(s("text", { class: "m-lbl", x: ox + 100, y: 300, "text-anchor": "middle" }, pn.t));
    m2.append(g);
  });
  const key = s("g"); m2.append(key);
  [["- - -", "object"], ["——", "track"]].forEach(([sym, l], k) => key.append(s("text", { class: "m-lbl", x: 20 + k * 120, y: 26 }, `${sym} ${l}`)));
  key.append(s("text", { class: "m-lbl", x: 260, y: 26 }, "grey: neighbour, its track, another class"));
  const m2leg = s("g"); m2.append(m2leg);
  TYPES.forEach(([k, l], j) => {
    const x = 20 + (j % 4) * 155, y = 326 + Math.floor(j / 4) * 22;
    const it = s("g", { class: "fade" }); it.dataset.t = k;
    it.append(s("rect", { x, y: y - 10, width: 11, height: 11, rx: 2, fill: COLOR[k] }), s("text", { class: "m-lbl", x: x + 17, y }, l));
    m2leg.append(it);
  });

  // step 3: the shares of the first example, exactly as exported
  const ex = EX[0], m3 = $("#mSum");
  const x0 = 30, W = 580, y0 = 120, bh = 44;
  m3.append(s("text", { class: "m-lbl", x: x0, y: 40 }, `${ex.system} · one ${noun(ex)} · ${ex.length} frames`));
  m3.append(s("text", { class: "m-big", x: x0, y: 80 }, "J + the seven error shares = 1"));
  let x = x0; const segs = [];
  for (const [k, l] of TYPES) {
    const w = ex.shares[k] * W; if (w <= 0) continue;
    const r = s("rect", { class: "region", x, y: y0, width: w, height: bh, fill: COLOR[k] }); r.dataset.t = k;
    m3.append(r); segs.push([r, k, x, w]); x += w;
  }
  m3.append(s("rect", { x: x0, y: y0, width: W, height: bh, fill: "none", stroke: INK, "stroke-width": 1.2, rx: 3 }));
  for (let k = 0; k < 10; k++) {
    const t = 0.5 + 0.05 * k, hit = ex.J >= t - 1e-9;
    m3.append(s("line", { x1: x0 + t * W, x2: x0 + t * W, y1: y0 + bh + 6, y2: y0 + bh + (hit ? 20 : 14), stroke: hit ? "#514579" : MUT, "stroke-width": 1.5 }));
  }
  m3.append(s("text", { class: "m-lbl", x: x0, y: y0 + bh + 36 }, `AP thresholds .50 to .95: J = ${ex.J.toFixed(3)} passes ${ex.ap_hits}`));
  const notes = s("g", { class: "fade" });
  const big = ERR.filter(k => ex.shares[k] >= 0.005);
  big.forEach((k, j) => {
    const seg = segs.find(sg => sg[1] === k); if (!seg) return;
    const cx = seg[2] + seg[3] / 2, ly = y0 + bh + 70 + j * 22;
    notes.append(s("line", { x1: cx, x2: cx, y1: y0 - 6, y2: y0 - 18, stroke: COLOR[k], "stroke-width": 2 }));
    notes.append(s("text", { class: "m-lbl", x: x0, y: ly }, `${LABEL[k]} ${pct(ex.shares[k])}`));
  });
  notes.append(s("text", { class: "m-txt", x: x0 + 300, y: y0 + bh + 92 }, `Separation = Neighbour + Stolen = ${pct(ex.shares.neighbour + ex.shares.stolen)}`));
  m3.append(notes);

  const runs = [
    async my => {
      e1.forEach(e => e.classList.remove("on")); e2.forEach(e => e.classList.remove("on")); k1.classList.remove("on"); k2.classList.remove("on");
      await wait(500); if (my !== cur) return;
      k1.classList.add("on");
      for (const e of e1) { e.classList.add("on"); await wait(380); if (my !== cur) return; }
      await wait(900); if (my !== cur) return;
      k2.classList.add("on"); e2.forEach(e => e.classList.add("on"));
    },
    async my => {
      layers.forEach(l => l.classList.remove("on")); $$("g.fade", m2leg).forEach(g => g.classList.remove("on"));
      await wait(500);
      const order = ["correct", "neighbour", "class", "background", "ghost", "stolen", "absent", "partial"];
      for (const t of order) {   // eight steps of 0.6 s, under the 1.2 s per-item cap of the page
        if (my !== cur) return;
        layers.filter(l => l.dataset.t === t).forEach(l => l.classList.add("on"));
        $$("g.fade", m2leg).filter(g => g.dataset.t === t).forEach(g => g.classList.add("on"));
        await wait(reduced ? 0 : 600);
      }
    },
    async my => {
      segs.forEach(([r]) => r.classList.remove("on")); notes.classList.remove("on");
      await wait(400);
      for (const [r] of segs) { if (my !== cur) return; r.classList.add("on"); await wait(reduced ? 0 : 140); }
      await wait(400); if (my !== cur) return;
      notes.classList.add("on");
    },
  ];
  function go(i) {
    cur = i; clearTimeout(timer);
    steps.forEach((b, k) => { b.classList.toggle("on", k === i); b.style.setProperty("--dur", `${DUR[k]}ms`); const p = b.querySelector(".prog"); p.style.animation = "none"; void p.offsetWidth; p.style.animation = ""; });
    scenes.forEach((sc, k) => sc.classList.toggle("on", k === i));
    runs[i](i);
    if (live) timer = setTimeout(() => go((i + 1) % 3), DUR[i]);
  }
  steps.forEach((b, k) => b.onclick = () => { go(k); });
  visible($("#canvas"), v => { const was = live; live = v; if (v && !was) go(cur < 0 ? 0 : cur); if (!v) clearTimeout(timer); }, 0.35);
}

/* ------------------------------------------------------------------ results */
function profiles(R) {
  const el = $("#prof"), leg = $("#pfLegend");
  let m = "ap", shown = false;
  for (const [k, l] of TYPES) leg.append(h("span", { html: `<i style="background:${fill(k)}"></i>${l}` }));
  el.append(h("div", { class: "pr head", html: `<span>System</span><span>Share of the union, object mean</span><span class="val">Sep.</span>` }));
  const rows = R.profiles.ap.map((r, i) => {
    const row = h("div", { class: "pr" + (r.sam3 ? " sam" : ""), html: `<span class="nm">${r.name}</span><span class="bar"></span><span class="val"></span>` });
    for (const [k] of TYPES) { const i = h("i"); i.style.background = fill(k); i.style.flexBasis = "0"; i.style.flexGrow = 0; $(".bar", row).append(i); }
    el.append(row); return row;
  });
  const render = () => rows.forEach((row, i) => {
    const r = R.profiles[m][i], v = { correct: r.J, ...r };
    $$(".bar i", row).forEach((e, j) => { const k = TYPES[j][0]; e.style.flexGrow = shown ? v[k] : 0; e.title = `${TYPES[j][1]} ${v[k].toFixed(1)}%`; });
    $(".val", row).innerHTML = `${(r.neighbour + r.stolen).toFixed(1)}<small>J ${r.J.toFixed(1)}</small>`;
  });
  $$("#pfSeg button").forEach(b => b.onclick = () => { $$("#pfSeg button").forEach(x => x.classList.toggle("on", x === b)); m = b.dataset.v; render(); });
  render();
  inView(el, () => { shown = true; render(); });
}

/* own output to stage swap for every specialist, one dumbbell per row */
function dumbbell(el, rows, own, swap, ref, lo, hi, step, unit) {
  const W = 480, rh = 30, m = { l: 132, r: 16, t: 26, b: 50 }, H = m.t + rows.length * rh + m.b;
  const x = v => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r);
  const g = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" });
  for (let t = lo; t <= hi + 1e-9; t += step) {
    g.append(s("line", { class: "ax", x1: x(t), x2: x(t), y1: m.t - 6, y2: H - m.b + 4, "stroke-dasharray": "2 4" }));
    g.append(s("text", { class: "tk", x: x(t), y: H - m.b + 18, "text-anchor": "middle" }, t));
  }
  g.append(s("text", { class: "tk", x: W - m.r, y: H - m.b + 34, "text-anchor": "end" }, unit));
  g.append(s("line", { x1: x(ref), x2: x(ref), y1: m.t - 14, y2: H - m.b + 4, stroke: "#514579", "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
  const right = x(ref) > W - 90;   // keep the label inside the plot
  g.append(s("text", { class: "lbl ours", x: x(ref) + (right ? -6 : 6), y: m.t - 8, "text-anchor": right ? "end" : "start" }, `SAM 3 · ${ref}`));
  const moves = [];
  rows.forEach((r, i) => {
    const y = m.t + i * rh + rh / 2;
    g.append(s("text", { class: "lbl", x: m.l - 12, y: y + 4, "text-anchor": "end" }, r.name));
    g.append(s("line", { x1: x(r[own]), x2: x(r[swap]), y1: y, y2: y, stroke: "#d9d1c5", "stroke-width": 3, "stroke-linecap": "round" }));
    g.append(s("circle", { cx: x(r[own]), cy: y, r: 5, fill: "#738497" }));
    const d = s("circle", { cx: x(r[own]), cy: y, r: 6, fill: "#514579", style: `transition:transform 1s var(--ease) ${Math.min(i * 60, 420)}ms` });
    g.append(d); moves.push([d, x(r[swap]) - x(r[own])]);
  });
  const key = s("g");
  const ky = H - m.b + 30;   // legend under the axis, left; the unit sits right
  key.append(s("circle", { cx: 12, cy: ky, r: 5, fill: "#738497" }), s("text", { class: "tk", x: 21, y: ky + 3 }, "OWN OUTPUT"),
    s("circle", { cx: 116, cy: ky, r: 6, fill: "#514579" }), s("text", { class: "tk", x: 126, y: ky + 3 }, "STAGE SWAP"));
  g.append(key);
  el.append(g);
  inView(el, () => moves.forEach(([d, dx]) => { d.style.transform = `translateX(${dx}px)`; }));
}

function results(R) {
  const M = R.macros;
  // the hero and summary numbers come from the paper's macros
  $("#stSpec").innerHTML = `${M.MtAPSpecSepMin}–${M.MtAPSpecSepMax}<small>%</small>`;
  $("#stSam").dataset.count = M.MtAPFwdSep; $("#stSam").textContent = M.MtAPFwdSep;
  $("#stSwap").innerHTML = `${M.CoOvCvSepMin}–${M.CoOvCvSepMax}<small>%</small>`;
  $("#bsSwap").innerHTML = `${M.CoOvCvSepMin}–${M.CoOvCvSepMax}<small style="font-size:22px">%</small>`;
  $("#bsSam").dataset.count = M.OVFwdSep; $("#bsSam").textContent = M.OVFwdSep;
  profiles(R);
  dumbbell($("#swapSep"), R.swap, "sep_own", "sep_swap", +M.OVFwdSep, 0, 20, 5, "SEPARATION %");
  dumbbell($("#swapJ"), R.swap, "J_own", "J_swap", +M.OVFwdJ, 50, 80, 10, "MEAN MASK IOU %");
}

/* ------------------------------------------------------------------ page chrome */
function chrome() {
  // projects menu: opens on hover with a pointer, on click on touch screens, closes on a click outside or Escape
  const lab = $("#lab"), btn = $("button", lab);
  const set = on => { lab.classList.toggle("open", on); btn.setAttribute("aria-expanded", on); };
  const hover = matchMedia("(hover: hover)").matches;
  btn.onclick = e => { e.stopPropagation(); set(hover || !lab.classList.contains("open")); };
  if (hover) { lab.onmouseenter = () => set(true); lab.onmouseleave = () => set(false); }
  document.addEventListener("click", e => { if (!lab.contains(e.target)) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });

  const nav = $("#nav");
  addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 10), { passive: true });
  const links = $$(".nav nav a");
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
  }), { rootMargin: "-45% 0px -50% 0px" });
  links.forEach(a => spy.observe($(a.getAttribute("href"))));
  $$(".reveal").forEach(el => inView(el, () => el.classList.add("in"), 0.12));
  $$("[data-count]").forEach(el => inView(el, () => {
    const to = +el.dataset.count, dec = +(el.dataset.dec || 0), t0 = performance.now(), D = 1400;
    const fmt = v => dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-US");
    if (reduced) { el.textContent = fmt(to); return; }
    const step = now => { const f = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - f, 3); el.textContent = fmt(to * e); if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, 0.6));
  $("#copy").onclick = () => {
    navigator.clipboard.writeText($("#bib").firstChild.textContent.trim());
    $("#copy").textContent = "COPIED"; setTimeout(() => { $("#copy").textContent = "COPY"; }, 1600);
  };
}

Promise.all([fetch("static/examples.json").then(r => r.json()), fetch("static/results.json").then(r => r.json())]).then(([EX, R]) => {
  results(R); chrome(); hero(EX); explorer(EX); method(EX);
});
