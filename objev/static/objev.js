/* Objev project page. Examples are stored Objev-4B predictions exported by scripts/figures/web_examples.py. */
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
function s(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}
function inView(el, fn, threshold = 0.3) {
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { fn(); o.disconnect(); } }), { threshold }).observe(el);
}
function visible(el, fn, threshold = 0.25) {
  new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold }).observe(el);
}
// Bounding box of SVG path data written as M x,y L x,y ... Z
function pathBox(d) {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  if (d.includes("h")) { // rectangle written as M x,y h w v h h -w Z
    const [x, y, w, hh] = n; return [x, y, x + w, y + hh];
  }
  for (let i = 0; i < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return [x0, y0, x1, y1];
}

const META = {
  refcoco_one: { tab: "One Target", src: "RefCOCO val", cand: "SAM 2 automatic masks" },
  grefcoco_multi: { tab: "Several Targets", src: "gRefCOCO val", cand: "annotated COCO instances" },
  grefcoco_none: { tab: "No Target", src: "gRefCOCO val", cand: "annotated COCO instances" },
  reasonseg: { tab: "Reasoning", src: "ReasonSeg test", cand: "SAM 2 automatic masks" },
  mevis: { tab: "Video Tracks", src: "MeViS valid_u", cand: "annotated tracks over 8 sampled frames" },
  assoc: { tab: "Association", src: "DanceTrack val", cand: "tracker detections in the last frame" },
};
const VARIANT = { base: "Base", change_reference: "Change Reference", remove_target: "Remove Target" };

/* A picture or clip with candidate outlines drawn over it. */
class Stage {
  constructor(root, ex) {
    this.root = root; this.ex = ex;
    root.classList.add("stage");
    root.innerHTML = "";
    this.img = h("img", { alt: "", decoding: "async" });
    this.svg = s("svg", { viewBox: `0 0 ${ex.w} ${ex.h}`, preserveAspectRatio: "none" });
    this.gc = s("g"); this.gr = s("g");
    this.scanRect = s("rect", { class: "scan", x: 0, y: 0, width: ex.w * 0.35, height: ex.h });
    this.svg.append(this.gc, this.gr, this.scanRect);
    this.tag = h("div", { class: "tag" }); this.ftag = h("div", { class: "tag ftag" });
    root.append(this.img, this.svg, this.tag, this.ftag);
    ex.frames.forEach(f => { new Image().src = f; });
    this.frame = 0; this.paths = new Map(); this.cands = [];
  }
  setCands(cands) {
    this.cands = cands; this.gc.innerHTML = ""; this.paths.clear();
    for (const c of cands) {
      const p = s("path", { class: "cand", pathLength: 1 });
      p.dataset.id = c.id; this.gc.append(p); this.paths.set(c.id, p);
    }
    this.show(this.frame);
  }
  // An association clip: the reference shows on its first frame, the offered detections on its last.
  clip() { return Boolean(this.ex.variants) && this.ex.frames.length > 1; }
  show(k) {
    this.frame = k; this.img.src = this.ex.frames[k];
    const last = k === this.ex.frames.length - 1;
    for (const c of this.cands) {
      const d = this.clip() ? (last ? c.d[0] : "") : (c.d[k] ?? c.d[0]);
      this.paths.get(c.id).setAttribute("d", d || "M0,0");
      this.paths.get(c.id).style.display = d ? "" : "none";
    }
    this.gr.style.display = this.clip() && k !== 0 ? "none" : "";
  }
  draw(stagger = 30) {
    [...this.paths.values()].forEach((p, i) => {
      p.classList.remove("draw"); p.style.animationDelay = `${i * stagger}ms`;
      requestAnimationFrame(() => p.classList.add("draw"));
    });
  }
  select(ids) { for (const [id, p] of this.paths) p.classList.toggle("sel", ids.has(id)); }
  hot(id) {
    for (const [k, p] of this.paths) { p.classList.toggle("hot", k === id); p.classList.toggle("dim", id != null && k !== id); }
  }
  reference(d, label = "A") {
    this.gr.innerHTML = "";
    if (!d) return;
    const [x0, y0] = pathBox(d);
    const fs = this.ex.w / 40;
    this.gr.append(s("path", { class: "ref", d }),
      Object.assign(s("rect", { x: x0, y: y0 - fs * 1.25, width: fs * 1.25, height: fs * 1.25, fill: "#ffd38a", rx: fs * 0.2 })),
      Object.assign(s("text", { x: x0 + fs * 0.3, y: y0 - fs * 0.28, class: "reflabel", "font-size": fs }), { textContent: label }));
  }
  scan() {
    this.root.classList.remove("scanning"); void this.root.offsetWidth; this.root.classList.add("scanning");
  }
}

function selectedIds(cands) { return new Set(cands.filter(c => c.selected).map(c => c.id)); }
function candsOf(ex, v = 0) { return ex.candidates || ex.variants[v].candidates; }
function verdictText(ex, cands, ids) {
  const n = ids.size, N = cands.length;
  const unit = ex.key === "mevis" ? "tracks" : ex.key === "assoc" ? "detections" : "candidates";
  return n ? `${n} of ${N} ${unit} selected` : `None of ${N} ${unit} selected`;
}

/* ------------------------------------------------------------------ hero theatre */
function hero(EX) {
  const tabs = $("#thTabs"), media = $("#thMedia"), quote = $("#thQuote"), hist = $("#thHist"), verdict = $("#thVerdict");
  const pass = $("#thPass"), prog = $("#thProg"), task = $("#thTask"), nlab = $("#thN");
  let token = 0, idx = 0, loop = null, onScreen = true;
  EX.forEach((ex, i) => tabs.append(Object.assign(h("button"), { textContent: META[ex.key].tab, onclick: () => play(i) })));
  visible($("#theatre"), v => { onScreen = v; });

  async function play(i) {
    const my = ++token; idx = i; clearInterval(loop);
    $$("button", tabs).forEach((b, k) => b.classList.toggle("on", k === i));
    const ex = EX[i], cands = candsOf(ex), ids = selectedIds(cands);
    const stage = new Stage(h("div"), ex); media.innerHTML = ""; media.append(stage.root);
    stage.root.style.maxHeight = "460px"; stage.root.style.width = `min(100%, ${460 * ex.w / ex.h}px)`;
    stage.tag.textContent = META[ex.key].src;
    stage.setCands(cands);
    if (ex.key === "assoc") { stage.show(0); stage.reference(ex.variants[0].reference); stage.ftag.textContent = "Frame 1"; }
    task.textContent = `${ex.task} · ${META[ex.key].cand}`;
    nlab.textContent = `${cands.length} candidates`;
    verdict.classList.remove("on"); pass.classList.remove("run");
    hist.querySelectorAll(".b").forEach(b => b.remove());
    const bars = cands.map(c => { const b = h("div", { class: "b" }); hist.append(b); return b; });
    prog.style.transition = "none"; prog.style.width = "0";
    const total = ex.frames.length > 1 ? 10500 : 8200;
    requestAnimationFrame(() => { prog.style.transition = `width ${total}ms linear`; prog.style.width = "100%"; });
    quote.innerHTML = "";
    const caret = h("span", { class: "caret" }), text = document.createTextNode("");
    quote.append("“", text, caret);
    await wait(350); if (my !== token) return;
    for (const ch of ex.question) { text.data += ch; await wait(reduced ? 0 : 22); if (my !== token) return; }
    text.data += "”";
    if (ex.key === "assoc") {
      await wait(500);
      for (let k = 1; k < ex.frames.length; k++) { stage.show(k); stage.ftag.textContent = `Frame ${Math.round(1 + k * ex.gap / (ex.frames.length - 1))}`; await wait(140); if (my !== token) return; }
    } else if (ex.frames.length > 1) {
      let k = 0; loop = setInterval(() => { k = (k + 1) % ex.frames.length; stage.show(k); stage.ftag.textContent = `Frame ${k + 1} / 8`; }, 520);
      stage.ftag.textContent = "Frame 1 / 8";
    }
    stage.draw(ex.key === "assoc" ? 80 : 28);
    await wait(1000); if (my !== token) return;
    pass.classList.add("run"); stage.scan();
    await wait(1100); if (my !== token) return;
    bars.forEach((b, k) => { b.style.height = `${Math.max(1.5, cands[k].p * 100)}%`; b.classList.toggle("sel", cands[k].selected); });
    await wait(500); if (my !== token) return;
    stage.select(ids);
    verdict.querySelector("span").textContent = verdictText(ex, cands, ids) + (ids.size ? "" : ", target absent");
    verdict.classList.add("on");
    await wait(total - 3800 - ex.question.length * 22); if (my !== token) return;
    while (!onScreen || document.hidden) { await wait(400); if (my !== token) return; }
    play((idx + 1) % EX.length);
  }
  play(0);
}

/* ------------------------------------------------------------------ explorer */
function explorer(EX) {
  const tabs = $("#exTabs"), rowsEl = $("#exRows"), tau = $("#tau"), tauOut = $("#tauOut"), player = $("#exPlayer");
  let st = { i: 0, v: 0 }, stage, timer = null, playing = true;
  EX.forEach((ex, i) => {
    const b = h("button"); b.innerHTML = `${META[ex.key].tab}<small>${META[ex.key].src}</small>`;
    b.onclick = () => load(i); tabs.append(b);
  });
  tau.oninput = () => { tauOut.textContent = (+tau.value).toFixed(2); apply(); };
  // side by side, the side card takes the height of the picture and its player; its rows scroll
  const media = $(".ex-media"), side = $(".ex-side"), wide = matchMedia("(min-width: 981px)");
  const fit = () => { side.style.height = wide.matches ? `${Math.max(media.offsetHeight, 480)}px` : ""; };
  new ResizeObserver(fit).observe(media); wide.addEventListener("change", fit);

  function load(i, v = 0) {
    st = { i, v }; clearInterval(timer);
    $$("button", tabs).forEach((b, k) => b.classList.toggle("on", k === i));
    const ex = EX[i], cands = candsOf(ex, v);
    stage = new Stage($("#exStage"), ex);
    stage.tag.textContent = META[ex.key].src;
    stage.setCands(cands);
    stage.svg.addEventListener("mouseover", e => { const id = e.target.dataset?.id; if (id) hot(id); });
    stage.svg.addEventListener("mouseleave", () => hot(null));
    $("#exTask").textContent = ex.task;
    $("#exQ").textContent = `“${ex.question}”`;
    $("#exMeta").textContent = `${cands.length} candidates · ${META[ex.key].cand}`;
    const vb = $("#exVariants"); vb.innerHTML = "";
    if (ex.variants) ex.variants.forEach((va, k) => vb.append(Object.assign(h("button", { class: k === v ? "on" : "" }), { textContent: VARIANT[va.variant], onclick: () => load(i, k) })));
    vb.style.display = ex.variants ? "" : "none";
    if (ex.variants) stage.reference(ex.variants[v].reference);
    rowsEl.innerHTML = "";
    const order = cands.map((c, k) => [c, k]).sort((a, b) => b[0].p - a[0].p);
    for (const [c, k] of order) {
      const r = h("div", { class: "row" }); r.dataset.id = c.id;
      r.innerHTML = `<span class="id">#${k + 1}</span><span class="tr"><i></i></span><span class="pv">${c.p < 0.001 ? "<.001" : c.p.toFixed(3)}</span>`;
      r.onmouseenter = () => hot(c.id); r.onmouseleave = () => hot(null);
      rowsEl.append(r);
      requestAnimationFrame(() => requestAnimationFrame(() => { r.querySelector("i").style.width = `${Math.max(0.8, c.p * 100)}%`; }));
    }
    buildPlayer(ex);
    stage.draw(18);
    apply();
  }
  function hot(id) {
    stage.hot(id);
    $$(".row", rowsEl).forEach(r => r.classList.toggle("hot", r.dataset.id === id));
    if (id) { const r = $(`.row[data-id="${id}"]`, rowsEl); r && r.scrollIntoView({ block: "nearest" }); }
  }
  function apply() {
    const ex = EX[st.i], cands = candsOf(ex, st.v), t = +tau.value;
    const ids = new Set(cands.filter(c => c.p >= t).map(c => c.id));
    stage.select(ids);
    $$(".row", rowsEl).forEach(r => r.classList.toggle("sel", ids.has(r.dataset.id)));
    const stored = selectedIds(cands);
    const same = stored.size === ids.size && [...stored].every(x => ids.has(x));
    $("#exVerdict").innerHTML = `<b>${verdictText(ex, cands, ids)}</b><span>at τ = ${t.toFixed(2)}${same ? " · same as the stored answer" : ` · stored answer: ${stored.size} selected`}</span>`;
  }
  function buildPlayer(ex) {
    player.innerHTML = "";
    if (ex.frames.length === 1) return;
    const btn = h("button", { "aria-label": "Play or pause" });
    const dots = h("div", { class: "dots" });
    const lab = h("span");
    ex.frames.forEach((_, k) => dots.append(Object.assign(h("i"), { onclick: () => { playing = false; icon(); go(k); } })));
    player.append(btn, dots, lab);
    const icon = () => { btn.innerHTML = playing ? '<svg viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1.5" width="3" height="9"/><rect x="7" y="1.5" width="3" height="9"/></svg>' : '<svg viewBox="0 0 12 12" fill="currentColor"><path d="M3 1.5l7 4.5-7 4.5z"/></svg>'; };
    const go = k => {
      stage.show(k);
      $$("i", dots).forEach((d, j) => d.classList.toggle("on", j <= k));
      lab.textContent = ex.key === "assoc" ? `FRAME ${Math.round(1 + k * ex.gap / (ex.frames.length - 1))}` : `FRAME ${k + 1} / ${ex.frames.length}`;
      stage.ftag.textContent = ex.key === "assoc" ? (k === 0 ? "reference A" : k === ex.frames.length - 1 ? "offered detections" : "") : "";
      stage.ftag.style.display = stage.ftag.textContent ? "" : "none";
    };
    btn.onclick = () => { playing = !playing; icon(); };
    icon();
    let k = 0, hold = 0;
    go(0);
    timer = setInterval(() => {
      if (!playing) return;
      const last = ex.frames.length - 1;
      if (ex.key === "assoc" && (k === 0 || k === last) && hold++ < 8) return;
      hold = 0; k = (k + 1) % ex.frames.length; go(k);
    }, ex.key === "assoc" ? 180 : 600);
  }
  load(0);
}

/* ------------------------------------------------------------------ method */
function method(EX) {
  const one = EX.find(e => e.key === "refcoco_one"), multi = EX.find(e => e.key === "grefcoco_multi");
  const steps = $$("#steps .step"), scenes = $$("#canvas .scene");
  const DUR = [6500, 9000, 9500];
  let cur = -1, timer = null, live = false;

  // step 1: the candidate set
  const s1 = new Stage($("#s1Stage"), one); s1.tag.textContent = "RefCOCO val"; s1.setCands(one.candidates);
  $("#s1n").textContent = one.candidates.length;

  // step 2: box pooling over the 32-pixel visual token grid of the image
  const grid = $("#s2Grid"), tok = $("#s2Tok"), bxEl = $("#s2Box");
  grid.append(h("img", { src: one.frames[0], alt: "" }));
  const gs = s("svg", { viewBox: `0 0 ${one.w} ${one.h}`, preserveAspectRatio: "none" });
  const target = one.candidates.find(c => c.selected);
  const [bx0, by0, bx1, by1] = pathBox(target.d[0]);
  const cell = 32, cells = [];
  for (let y = 0; y < one.h; y += cell) for (let x = 0; x < one.w; x += cell) {
    const ow = Math.max(0, Math.min(x + cell, bx1) - Math.max(x, bx0)), oh = Math.max(0, Math.min(y + cell, by1) - Math.max(y, by0));
    const w = ow * oh / (cell * cell);
    if (w > 0) { const r = s("rect", { class: "cell", x, y, width: cell, height: cell }); r.dataset.w = w; gs.append(r); cells.push(r); }
  }
  for (let x = cell; x < one.w; x += cell) gs.append(s("line", { class: "gline", x1: x, x2: x, y1: 0, y2: one.h }));
  for (let y = cell; y < one.h; y += cell) gs.append(s("line", { class: "gline", y1: y, y2: y, x1: 0, x2: one.w }));
  gs.append(s("path", { class: "gbox", d: `M${bx0},${by0}H${bx1}V${by1}H${bx0}Z`, pathLength: 1 }));
  grid.append(gs);
  const box1000 = [bx0 / one.w, by0 / one.h, bx1 / one.w, by1 / one.h].map(v => Math.round(v * 1000));

  // step 3: one prefill over the prompt, then a Yes/No readout per option
  $("#s3q").textContent = `“${multi.question}”, ${multi.candidates.length} options`;
  const seq = $("#s3Seq"), out = $("#s3Out");
  const toks = [h("span", { class: "tok img" }, "image tokens"), h("span", { class: "tok q" }, `Question: ${multi.question}`)];
  multi.candidates.forEach((c, k) => {
    const b = pathBox(c.d[0]).map((v, j) => Math.round(v / (j % 2 ? multi.h : multi.w) * 1000));
    toks.push(h("span", { class: "tok opt", html: `Option ${k + 1}:<b></b>[${b.join(", ")}]` }));
  });
  const outs = [];
  multi.candidates.forEach((c, k) => {
    toks.push(h("span", { class: "tok dec" }, `Option ${k + 1} correct?`));
    const o = h("div", { class: "o" + (c.selected ? " sel" : ""), html: `<span>Option ${k + 1}</span><span class="tr"><i></i></span><span>${c.p.toFixed(2)}</span>` });
    out.append(o); outs.push([o, c]);
  });
  seq.append(...toks);

  const runs = [
    async my => { s1.draw(40); },
    async my => {
      cells.forEach(c => { c.style.opacity = 0; }); tok.classList.remove("on"); bxEl.classList.remove("on"); bxEl.textContent = "[x₁, y₁, x₂, y₂]";
      await wait(800); if (my !== cur) return;
      const gap = Math.min(25, 900 / cells.length);
      cells.forEach((c, k) => setTimeout(() => { c.style.opacity = 0.15 + 0.6 * c.dataset.w; }, k * gap));
      await wait(cells.length * gap + 400); if (my !== cur) return;
      const cr = $("#canvas").getBoundingClientRect(), tr = tok.getBoundingClientRect();
      for (const c of cells) {
        const r = c.getBoundingClientRect(), p = h("i", { class: "particle" });
        p.style.left = `${r.left + r.width / 2 - cr.left}px`; p.style.top = `${r.top + r.height / 2 - cr.top}px`;
        $("#canvas").append(p);
        p.animate([{ transform: "translate(0,0)", opacity: 0.9 }, { transform: `translate(${tr.left + tr.width / 2 - r.left - r.width / 2}px, ${tr.top + tr.height / 2 - r.top - r.height / 2}px) scale(.4)`, opacity: 0.2 }],
          { duration: 900 + Math.random() * 300, easing: "cubic-bezier(.5,0,.2,1)", delay: Math.random() * 250 }).onfinish = () => p.remove();
      }
      await wait(1150); if (my !== cur) return;
      tok.classList.add("on");
      await wait(500); if (my !== cur) return;
      bxEl.textContent = `[${box1000.join(", ")}]`; bxEl.classList.add("on");
    },
    async my => {
      toks.forEach(t => t.classList.remove("lit")); outs.forEach(([o]) => { o.querySelector("i").style.width = "0"; });
      await wait(500);
      for (const t of toks) { if (my !== cur) return; t.classList.add("lit"); await wait(reduced ? 0 : 55); }
      await wait(300); if (my !== cur) return;
      toks.forEach(t => t.classList.remove("lit"));
      outs.forEach(([o, c]) => { o.querySelector("i").style.width = `${Math.max(1, c.p * 100)}%`; });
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

/* ------------------------------------------------------------------ Objev-Bench */
function variantCards() {
  const L = [12, 56, 100, 144];
  const spec = {
    reorder: { a: { chips: "ABCD", gold: "B", q: "q", pos: "ABCD" }, b: { chips: "ABCD", gold: "B", q: "q", pos: "CADB" } },
    add: { a: { chips: "ABC", gold: "B", q: "q", pos: "ABC" }, b: { chips: "ABCE", gold: "B", q: "q", pos: "ABCE" } },
    change: { a: { chips: "ABCD", gold: "B", q: "q", pos: "ABCD" }, b: { chips: "ABCD", gold: "D", q: "q′", pos: "ABCD" } },
    remove: { a: { chips: "ABCD", gold: "B", q: "q", pos: "ABCD" }, b: { chips: "ACD", gold: "", q: "q", pos: "A_CD" } },
  };
  $$("#vcards .vc").forEach(card => {
    const sp = spec[card.dataset.kind], mini = $(".mini", card);
    const q = h("div", { class: "qline" }); mini.append(q);
    const chips = {};
    for (const c of "ABCDE") { const e = h("div", { class: "chip" }); mini.append(e); chips[c] = e; }
    const ans = h("div", { class: "qline", style: "top:auto;bottom:10px;background:transparent;border:0;text-align:right" }); mini.append(ans);
    let st = "a";
    const slot = {};
    const render = () => {
      const S = sp[st];
      q.textContent = `question ${S.q} · options`;
      for (const [c, e] of Object.entries(chips)) {
        const on = S.chips.includes(c);
        if (S.pos.includes(c)) slot[c] = S.pos.indexOf(c);
        e.style.opacity = on ? 1 : 0;
        e.style.left = `${L[slot[c] ?? 3]}px`;
        e.style.transform = on ? "none" : "scale(.6) translateY(14px)";
        e.classList.toggle("gold", S.gold === c);
        e.textContent = c;
      }
      ans.textContent = `answer = ${S.gold ? "{" + S.gold + "}" : "∅"}`;
      ans.style.color = st === "b" && (card.dataset.kind === "change" || card.dataset.kind === "remove") ? "var(--terra)" : "var(--ink-2)";
    };
    render();
    setInterval(() => { st = st === "a" ? "b" : "a"; render(); }, 2400 + Math.random() * 400);
  });
}

function benchGroup(EX) {
  const ex = EX.find(e => e.key === "assoc");
  const first = new Stage($("#gFirst"), { ...ex, frames: [ex.frames[0]] });
  const last = new Stage($("#gLast"), { ...ex, frames: [ex.frames[ex.frames.length - 1]] });
  first.tag.textContent = "Frame 1"; last.tag.textContent = `Frame ${ex.gap + 1}`;
  $("#gFirstCap").textContent = "Frame 1 · the reference A changes with the variant";
  $("#gLastCap").textContent = `Frame ${ex.gap + 1} · offered detections, Objev-4B selection filled`;
  const rows = $("#gRows"), score = $("#gScore");
  $("#gMeta").textContent = `${META.assoc.src} · ${ex.gap} frames apart · each variant answered by Objev-4B`;
  ex.variants.forEach((v, k) => {
    const pred = selectedIds(v.candidates);
    const ok = v.gold.length === pred.size && v.gold.every(g => pred.has(g));
    score.append(Object.assign(h("div", { html: `${VARIANT[v.variant]}<b>${v.gold.length ? "{" + v.gold.map(g => +g.slice(1) + 1).join(",") + "}" : "∅"} <span class="${ok ? "ok" : ""}">${ok ? "✓ exact" : "✗"}</span></b>` }), { onclick: () => { show(k); auto = false; } }));
  });
  let cur = 0, auto = true, live = false;
  function show(k) {
    cur = k; const v = ex.variants[k];
    $$("div", score).forEach((d, j) => d.classList.toggle("on", j === k));
    first.setCands([]); first.reference(v.reference);
    last.setCands(v.candidates); last.draw(60); last.select(selectedIds(v.candidates));
    rows.innerHTML = "";
    for (const c of v.candidates) {
      const r = h("div", { class: "row" + (c.selected ? " sel" : "") }); r.dataset.id = c.id;
      const gold = v.gold.includes(c.id);
      r.innerHTML = `<span class="id">#${+c.id.slice(1) + 1}</span><span class="tr"><i></i></span><span class="pv">${c.p < 0.001 ? "<.001" : c.p.toFixed(3)}${gold ? " ★" : ""}</span>`;
      r.onmouseenter = () => last.hot(c.id); r.onmouseleave = () => last.hot(null);
      rows.append(r);
      requestAnimationFrame(() => requestAnimationFrame(() => { r.querySelector("i").style.width = `${Math.max(0.8, c.p * 100)}%`; }));
    }
    rows.append(h("div", { class: "foot", style: "margin:8px 6px 0" }, "★ gold answer. The group counts only because all three variants are exact."));
  }
  show(0);
  visible($("#gScore"), v => { live = v; });
  setInterval(() => { if (auto && live && !document.hidden) show((cur + 1) % ex.variants.length); }, 4200);
}

/* ------------------------------------------------------------------ results */
const LB = [
  ["Zero-shot decision models"],
  ["Imajev-4B", "marks", 21.9, 4.2, 18.2, 4.1],
  ["d1-3B", "marks", 15.0, 0.9, 11.7, 1.1],
  ["Visual Jev-4B", "marks", 5.6, 0.7, 3.0, 0.5],
  ["Zero-shot vision-language models"],
  ["Qwen3-VL-32B", "generation", 41.4, 12.6, 35.6, 7.9],
  ["Qwen3.8-27B", "generation", 36.2, 7.1, 29.7, 4.1],
  ["Objev, one checkpoint for all tasks"],
  ["Objev-9B", "two orders", 75.3, 54.8, 71.6, 50.4, "alt"],
  ["Objev-9B", "", 73.5, 51.6, 69.5, 45.7, "ours"],
  ["Objev-4B", "two orders", 72.7, 53.3, 66.1, 44.9, "alt"],
  ["Objev-4B", "", 71.7, 49.1, 64.6, 40.1, "ours"],
  ["Objev-0.8B", "", 59.5, 33.6, 52.0, 26.2, "ours"],
];
function leaderboard() {
  const el = $("#lb"); let split = "test", metric = "exact", shown = false;
  const col = () => ({ dev: { exact: 2, group: 3 }, test: { exact: 4, group: 5 } })[split][metric];
  for (const r of LB) {
    if (r.length === 1) { el.append(h("div", { class: "grp" }, r[0])); continue; }
    const cls = r[6] ? `lbr ours${r[6] === "alt" ? " alt" : ""}` : "lbr";
    const row = h("div", { class: cls, html: `<span class="nm">${r[0]}${r[1] ? `<small>${r[1]}</small>` : ""}</span><span class="tr"><i></i></span><span class="val"></span>` });
    row._r = r; el.append(row);
  }
  const render = () => $$(".lbr", el).forEach(row => {
    const v = row._r[col()];
    $(".val", row).textContent = v.toFixed(1);
    $("i", row).style.width = shown ? `${v / 80 * 100}%` : "0";
  });
  for (const [id, set] of [["#lbSplit", v => split = v], ["#lbMetric", v => metric = v]])
    $$(`${id} button`).forEach(b => b.onclick = () => { $$(`${id} button`).forEach(x => x.classList.toggle("on", x === b)); set(b.dataset.v); render(); });
  render();
  inView(el, () => { shown = true; render(); });
}

function scatter() {
  const P = [ // name, image ms, test exact, kind, label dx, dy, anchor
    ["Imajev-4B", 87, 18.2, "dec", 10, 4, "start"], ["d1-3B", 44, 11.7, "dec", 10, 4, "start"], ["Visual Jev-4B", 66, 3.0, "dec", 10, 4, "start"],
    ["Qwen3-VL-32B", 164, 35.6, "vlm", -10, -6, "end"], ["Qwen3.8-27B", 172, 29.7, "vlm", 10, 12, "start"],
    ["Objev-0.8B", 62, 52.0, "ours", -11, 4, "end"], ["Objev-4B", 89, 64.6, "ours", -11, 5, "end"], ["Objev-9B", 106, 69.5, "ours", -11, -5, "end"],
    ["4B recipe, generated answer", 206, 68.1, "ctl", 0, -13, "end"],
  ];
  const W = 480, H = 330, m = { l: 34, r: 10, t: 22, b: 40 };
  const x = v => m.l + v / 220 * (W - m.l - m.r), y = v => H - m.b - v / 80 * (H - m.t - m.b);
  const g = s("svg", { viewBox: `0 0 ${W} ${H}` });
  for (const t of [0, 20, 40, 60, 80]) { g.append(s("line", { class: "ax", x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), "stroke-dasharray": t ? "2 4" : "" })); g.append(Object.assign(s("text", { class: "tick", x: m.l - 8, y: y(t) + 3, "text-anchor": "end" }), { textContent: t })); }
  for (const t of [0, 50, 100, 150, 200]) g.append(Object.assign(s("text", { class: "tick", x: x(t), y: H - m.b + 16, "text-anchor": "middle" }), { textContent: t }));
  g.append(Object.assign(s("text", { class: "tick", x: (W + m.l) / 2, y: H - 4, "text-anchor": "middle" }), { textContent: "MEDIAN MS PER IMAGE QUESTION" }));
  g.append(Object.assign(s("text", { class: "tick", x: m.l, y: 8 }), { textContent: "EXACT %" }));
  const C = { dec: "#738497", vlm: "#c27753", ours: "#514579", ctl: "#8a7cc8" };
  const dots = [];
  P.forEach(([n, ms, ex, k, dx, dy, an], i) => {
    const gr = s("g", { style: `opacity:0;transition:opacity .6s ${i * 80}ms` });
    const c = s("circle", { class: "dot", cx: x(ms), cy: y(ex), r: k === "ours" ? 7 : 5, fill: k === "ctl" ? "#fbf9f6" : C[k], stroke: C[k], "stroke-width": 2 });
    const tx = Object.assign(s("text", { class: "lbl" + (k === "ours" ? " ours" : ""), x: x(ms) + dx, y: y(ex) + dy, "text-anchor": an }), { textContent: n });
    gr.append(c, tx); g.append(gr); dots.push(gr);
  });
  $("#scatter").append(g);
  inView($("#scatter"), () => dots.forEach(d => { d.style.opacity = 1; }));
}

function race() {
  const L = [["Objev-0.8B", 60.5, 74.0, true], ["Objev-4B", 114.8, 77.8, true], ["RAS-13B", 254.8, 68.9, false]];
  const el = $("#race"); const lanes = [];
  for (const [n, ms, g, ours] of L) {
    const lane = h("div", { class: "lane" + (ours ? " ours" : ""), html: `<span class="nm">${n}</span><span class="tr"><i></i></span><span class="ms"><b>0</b> ms<small>${g.toFixed(1)} gIoU</small></span>` });
    el.append(lane); lanes.push([lane, ms]);
  }
  let raf;
  function run() {
    cancelAnimationFrame(raf);
    const t0 = performance.now(), slow = 8, max = 254.8;
    const step = now => {
      const t = (now - t0) / slow; let done = true;
      for (const [lane, ms] of lanes) {
        const f = Math.min(1, t / ms); if (f < 1) done = false;
        $("i", lane).style.width = `${f * ms / max * 100}%`;
        $("b", lane).textContent = (f * ms).toFixed(1);
      }
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  $("#replay").onclick = run;
  inView(el, run, 0.5);
}

const TASKS = [
  { t: "RefCOCO testA", m: "Acc@0.5", cand: "SAM 2 masks", ours: [82.3, 83.5, 83.4], recall: 86.4, refs: [["RAS-13B", 80.7], ["ChatRex-7B", 82.5], ["Imajev-4B", 12.1]] },
  { t: "gRefCOCO testA", m: "gIoU", cand: "Co-DETR masks", ours: [77.4, 80.7, 81.0], recall: 95.0, refs: [["RAS-13B", 74.8], ["TF-Verify", 52.4], ["Imajev-4B", 37.7]] },
  { t: "gRefCOCO testB", m: "gIoU", cand: "Co-DETR masks", ours: [65.8, 70.9, 70.5], recall: 94.3, refs: [["RAS-13B", 66.7], ["TF-Verify", 48.4], ["Imajev-4B", 43.7]] },
  { t: "ReasonSeg test", m: "gIoU", cand: "SAM 2 masks", ours: [52.6, 62.7, 63.5], recall: 61.9, refs: [["Sa2VA-4B<small>own masks</small>", 59.2], ["RAS-13B", 39.5], ["Imajev-4B", 15.7]] },
  { t: "MeViS valid", m: "J&F", cand: "SAM 2.1 tracks", ours: [41.6, 48.2, 50.2], recall: 72.3, refs: [["Sa2VA-4B<small>own masks</small>", 47.1], ["Imajev-4B", 24.5]] },
  { t: "Association", m: "Exact", cand: "eight-frame questions, given detections", ours: [57.5, 71.4, 73.8], recall: null, refs: [["Imajev-4B", 5.4]] },
];
function tasks() {
  const el = $("#tasks"); let size = 1, shown = false;
  const names = ["Objev-0.8B", "Objev-4B", "Objev-9B"];
  for (const T of TASKS) {
    const c = h("div", { class: "tk" });
    c.innerHTML = `<div class="h"><b>${T.t}</b><span>${T.m}</span></div><div class="big"><span class="bv"></span><small class="bn"></small></div><div class="cmp"></div><div class="cn">${T.recall ? `<i></i>candidate recall ${T.recall.toFixed(1)} · ` : ""}${T.cand}</div>`;
    const cmp = $(".cmp", c);
    const rows = [["__ours", 0], ...T.refs].map(([n, v]) => {
      const r = h("div", { class: "cr" + (n === "__ours" ? " ours" : ""), html: `<span class="n">${n}</span><span class="tr"><i></i></span><span class="v"></span>` });
      cmp.append(r); return [r, n, v];
    });
    if (T.recall) cmp.append(h("div", { class: "ceil" }));
    c._u = () => {
      $(".bv", c).textContent = T.ours[size].toFixed(1); $(".bn", c).textContent = names[size];
      for (const [r, n, v] of rows) {
        const val = n === "__ours" ? T.ours[size] : v;
        if (n === "__ours") $(".n", r).textContent = names[size];
        $(".v", r).textContent = val.toFixed(1);
        $("i", r).style.width = shown ? `${val}%` : "0";
      }
      const ceil = $(".ceil", cmp);
      if (ceil) { const tr = $(".tr", cmp); ceil.style.left = `${tr.offsetLeft + tr.offsetWidth * T.recall / 100}px`; }
    };
    el.append(c);
  }
  const render = () => $$(".tk", el).forEach(c => c._u());
  $$("#sizeSeg button").forEach(b => b.onclick = () => { $$("#sizeSeg button").forEach(x => x.classList.toggle("on", x === b)); size = +b.dataset.v; render(); });
  render(); addEventListener("resize", render);
  inView(el, () => { shown = true; render(); });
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
    const step = now => { const f = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - f, 3); el.textContent = fmt(to * e); if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, 0.6));
  $("#copy").onclick = () => {
    navigator.clipboard.writeText($("#bib").firstChild.textContent.trim());
    $("#copy").textContent = "COPIED"; setTimeout(() => { $("#copy").textContent = "COPY"; }, 1600);
  };
}

fetch("static/examples.json").then(r => r.json()).then(EX => {
  chrome(); hero(EX); explorer(EX); method(EX); variantCards(); benchGroup(EX); leaderboard(); scatter(); race(); tasks();
});
