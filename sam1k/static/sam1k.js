/* SAM1K project page. Example frames are stored SAM1K predictions exported by paper/scripts/web_examples.py of the
   research repository; every number on the page is copied from the paper tables. */
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const NS = "http://www.w3.org/2000/svg";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === "html" ? (e.innerHTML = v) : e.setAttribute(k, v);
  e.append(...kids);
  return e;
}
function s(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.append(e);
  return e;
}
function inView(el, fn, threshold = 0.3) {
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { fn(); o.disconnect(); } }), { threshold }).observe(el);
}
function visible(el, fn, threshold = 0.25) {
  new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold }).observe(el);
}
const cap = w => w.replace(/(^|[\s-])\w/g, c => c.toUpperCase());
const fmt = n => n.toLocaleString("en-US");

/* ------------------------------------------------------------------ hero clip */
function hero() {
  const v = $("#heroVid"), fr = $("#thFrame"), prog = $("#thProg");
  visible($("#theatre"), on => { if (on && !reduced) v.play().catch(() => {}); else v.pause(); }, 0.2);
  const tick = () => {
    if (v.duration) {
      const f = Math.min(298, Math.round(v.currentTime * 15) * 2); // every second frame at 15 fps
      fr.textContent = `MOSE1K 000 Interchange · Frame ${f} / 300`;
      prog.style.transform = `scaleX(${v.currentTime / v.duration})`;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ examples explorer */
// one video per example: input, ground truth, SAM1K-2.1 and SAM1K-3 as 2x2 tiles, so switching views keeps the time
const VARIANTS = [["rgb", "Input"], ["gt", "Ground Truth"], ["s2", "SAM1K-2.1"], ["s3", "SAM1K-3"]];
const QUAD = { rgb: [0, 0], gt: [1, 0], s2: [0, 1], s3: [1, 1] };
const METRICS = [["JF", "J&F", 1], ["J_vis", "J<sub>vis</sub>", 1], ["IDF1", "IDF1", 1], ["FP", "FP", -1]];

function explorer(EX) {
  const vids = EX.videos, tabs = $("#exTabs"), vid = $("#exVid"), stage = $("#exStage"), lens = $("#lens");
  const cv = $("canvas", lens), ctx = cv.getContext("2d");
  let vi = 0, kind = "s3", inview = false, paused = reduced;

  vids.forEach((v, i) => {
    const b = h("button", { html: `${cap(v.scene)}<small>${fmt(v.targets)} targets · ${v.condition}</small>` });
    b.onclick = () => { vi = i; load(); };
    tabs.append(b);
  });
  const vb = $("#exVariants");
  VARIANTS.forEach(([k, name]) => {
    const b = h("button", { "data-k": k }); b.textContent = name;
    b.onclick = () => { kind = k; view(); };
    vb.append(b);
  });

  const pl = $("#exPlayer");
  const play = h("button", { "aria-label": "Play or pause" }), scrub = h("div", { class: "scrub" }, h("i")), lab = h("span", { class: "fl" });
  pl.append(play, scrub, lab);
  const icon = () => play.innerHTML = !vid.paused
    ? '<svg viewBox="0 0 12 12" fill="currentColor"><rect x="2.5" y="2" width="2.4" height="8" rx=".6"/><rect x="7.1" y="2" width="2.4" height="8" rx=".6"/></svg>'
    : '<svg viewBox="0 0 12 12" fill="currentColor"><path d="M3 1.8v8.4L10 6z"/></svg>';
  vid.addEventListener("play", icon); vid.addEventListener("pause", icon);
  play.onclick = () => { paused = !vid.paused; paused ? vid.pause() : vid.play().catch(() => {}); };
  const seek = e => {
    const r = scrub.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (vid.duration) vid.currentTime = f * (vid.duration - 0.05);
  };
  scrub.addEventListener("pointerdown", e => { scrub.setPointerCapture(e.pointerId); seek(e); scrub.onpointermove = seek; });
  scrub.addEventListener("pointerup", () => { scrub.onpointermove = null; });
  visible($(".explorer"), on => { inview = on; if (on && !paused) vid.play().catch(() => {}); else vid.pause(); }, 0.35);

  function load() {
    const v = vids[vi];
    $$("button", tabs).forEach((b, i) => b.classList.toggle("on", i === vi));
    vid.poster = `static/vid/${v.id.slice(0, 3)}.jpg`;
    vid.src = `static/vid/${v.id.slice(0, 3)}.mp4`;
    if (inview && !paused) vid.play().catch(() => {});
    $("#exTask").textContent = `MOSE1K Short · ${v.id.slice(0, 3)}`;
    $("#exQ").textContent = `${cap(v.scene)}, ${cap(v.condition)}`;
    $("#exMeta").textContent = `${fmt(v.targets)} targets · ${v.n_frames} frames · 1920 × 1080`;
    view(); icon();
  }
  function view() {
    const v = vids[vi];
    vid.className = `q-${kind}`;
    $$("button", vb).forEach(b => b.classList.toggle("on", b.dataset.k === kind));
    $("#exTag").textContent = VARIANTS.find(x => x[0] === kind)[1];
    const col = kind === "s2" ? 1 : kind === "s3" ? 2 : 0;
    let t = `<tr><th></th><th${col === 1 ? ' class="col-on"' : ""}>SAM1K-2.1</th><th${col === 2 ? ' class="col-on"' : ""}>SAM1K-3</th></tr>`;
    for (const [k, name, dir] of METRICS) {
      const a = v.metrics.s2[k], b = v.metrics.s3[k], best = dir * a > dir * b ? 1 : dir * b > dir * a ? 2 : 0;
      t += `<tr><td>${name}${dir < 0 ? "<small>lower is better</small>" : ""}</td>` +
        [a, b].map((x, j) => `<td class="${best === j + 1 ? "best " : ""}${col === j + 1 ? "col-on" : ""}">${x.toFixed(1)}</td>`).join("") + "</tr>";
    }
    $("#exTable").innerHTML = t;
  }
  // frame label, scrubber and lens follow the video
  let px = 0, py = 0, zoom = false;
  const Z = 2;
  function tick() {
    const v = vids[vi];
    if (vid.duration) {
      const f = Math.min(v.n_frames - 1, Math.round(vid.currentTime * v.fps) * v.step);
      lab.textContent = `Frame ${f} / ${v.n_frames}`;
      $("i", scrub).style.transform = `scaleX(${vid.currentTime / vid.duration})`;
      $("#exFtag").textContent = f === 0 && kind !== "rgb" ? "prompt" : "";
    }
    if (zoom && vid.videoWidth) {
      const r = stage.getBoundingClientRect(), L = lens.offsetWidth, tw = vid.videoWidth / 2, th = vid.videoHeight / 2;
      if (cv.width !== Math.round(L * devicePixelRatio)) cv.width = cv.height = Math.round(L * devicePixelRatio);
      const [qx, qy] = QUAD[kind], k = tw / r.width, sw = L / Z * k;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(vid, qx * tw + px * k - sw / 2, qy * th + py * k - sw / 2, sw, sw, 0, 0, cv.width, cv.height);
    }
    requestAnimationFrame(tick);
  }
  stage.addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    const r = stage.getBoundingClientRect(), L = lens.offsetWidth;
    px = e.clientX - r.left; py = e.clientY - r.top;
    lens.style.transform = `translate(${px - L / 2}px,${py - L / 2}px)`;
    zoom = true; stage.classList.add("zoom");
  });
  stage.addEventListener("pointerleave", () => { zoom = false; stage.classList.remove("zoom"); });
  load(); requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ speed race */
// race_<method>.mp4 already shows, at clip time s, the frame the method has finished after s * speed seconds of
// tracking, so the clips only have to play together
function speedRace(EX) {
  const R = EX.race, grid = $("#race"), clock = $("#raceClock");
  const mmss = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  const cards = R.methods.map(m => {
    const ours = m.key !== "pf";
    const c = h("div", { class: "rc" + (ours ? " ours" : ""), html: `<div class="rv"><video muted playsinline preload="auto" poster="static/vid/race.jpg" src="static/vid/race_${m.key}.mp4"></video><div class="done"></div></div>
      <div class="rb"><div class="rn"><b>${m.label}</b><span class="fc">Frame 0 / ${R.frames}</span></div><div class="pb"><i></i></div>
      <div class="rs"><span><b>${fmt(m.ms)}</b> ms / frame</span><span><b>${m.gib.toFixed(1)}</b> GiB</span><span>J&amp;F <b>${m.jf.toFixed(1)}</b></span></div></div>` });
    grid.append(c);
    return { m, c, v: $("video", c) };
  });
  R.oom.forEach(n => $("#raceOom").append(h("span", {}, n)));
  const master = cards[0].v;
  let live = false, restart = null;
  const all = f => cards.forEach(x => f(x.v));
  function start() { clearTimeout(restart); all(v => { v.currentTime = 0; }); all(v => v.play().catch(() => {})); }
  master.addEventListener("ended", () => { restart = setTimeout(() => live && start(), 2500); });
  $("#raceReplay").onclick = start;
  visible(grid, on => {
    live = on;
    if (on && !reduced) { if (master.ended || master.currentTime === 0) start(); else all(v => v.play().catch(() => {})); }
    else all(v => v.pause());
  }, 0.3);
  function tick() {
    const t = master.currentTime, gpu = t * R.speed;
    for (const { m, c, v } of cards) {
      if (v !== master && !master.paused && Math.abs(v.currentTime - t) > 0.12) v.currentTime = t; // keep the clips in step
      const f = Math.min(R.frames - 1, Math.floor(gpu * 1000 / m.ms));
      $(".fc", c).textContent = `Frame ${f} / ${R.frames}`;
      $(".pb i", c).style.transform = `scaleX(${(f + 1) / R.frames})`;
      const fin = f >= R.frames - 1;
      c.classList.toggle("fin", fin);
      if (fin) $(".done", c).textContent = `Done in ${mmss((R.frames - 1) * m.ms / 1000)}`;
    }
    clock.innerHTML = `GPU time <b>${mmss(gpu)}</b> &nbsp;·&nbsp; ${R.speed}× real time`;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------------------ method animation */
const STEPS = [
  { t: "Step 1 · one window per object",
    eq: `W<sub>t</sub><sup>o</sup> = S × S tokens at (y<sub>0</sub>, x<sub>0</sub>)<span class="cm">S comes from the classes {8, 12, 16, 24, 32, 48, 64}. Queries, positions and memory reads use the absolute coordinates of the frame.</span>`,
    note: `Memory attention takes only the image tokens inside the window as queries, and the decoded mask is pasted into a full-frame canvas whose outside value is the logit SAM gives an <b>absent</b> object.` },
  { t: "Step 2 · background memory once, a patch per object",
    eq: `M̂<sub>t</sub><sup>o</sup>(p) = P<sub>t</sub><sup>o</sup>(p) if p ∈ R<sub>t</sub><sup>o</sup>, else B<sub>t</sub>(p)<span class="cm">B<sub>t</sub> is encoded with an all-background mask, P<sub>t</sub><sup>o</sup> from the image features and mask cropped to the window.</span>`,
    note: `Because M̂ covers the whole grid, windows can <b>move and resize</b> across frames without re-encoding past memories. A prompt anchor reads the prompt-frame memory around the object's first position.` },
  { t: "Step 3 · one shared pass for all windows",
    eq: `y = (e<sup>ℓ<sub>Q</sub></sup>y<sub>Q</sub> + e<sup>ℓ<sub>G</sub></sup>y<sub>G</sub> − e<sup>ℓ<sub>G∩Q</sub></sup>y<sub>G∩Q</sub>) / (e<sup>ℓ<sub>Q</sub></sup> + e<sup>ℓ<sub>G</sub></sup> − e<sup>ℓ<sub>G∩Q</sub></sup>)<span class="cm">Partial softmax results merge through their normalizers, so the merge is exact.</span>`,
    note: `One attention call over the shared keys serves the queries of <b>every window</b>. The keys inside a window are subtracted, so each query attends to its own tokens there and to the shared states everywhere else.` },
  { t: "Step 4 · satellite tokens reach outside the window",
    eq: `score(q) = lse<sub>j∈𝒫<sub>o</sub></sub>(q·k<sub>j</sub>/√D) − lse<sub>j∈ℬ</sub>(q·k<sub>j</sub>/√D)<span class="cm">The K = 64 outside tokens with the highest score join the window as ordinary queries.</span>`,
    note: `The shared pass has no object pointers, so it is the same for every object. Satellites read the object's <b>own memory and pointers</b> at their positions, a light substitute for a full-grid pass per object.` },
  { t: "Step 5 · windows shrink only as objects are added",
    eq: `f* = max f such that ĉ<sub>0</sub> + Σ<sub>o</sub> ĉ(max(S<sub>o</sub>, f)) ≤ L<span class="cm">Each window is the smallest class covering its mask plus a 50% margin, then enlarged to at least f*.</span>`,
    note: `With few objects every window spans the full grid and SAM1K equals the base tracker. With a thousand, most windows are 8 to 16 tokens wide, and accuracy wins when even the smallest bound misses the frame time target.` },
];

function method() {
  const W = 32, H = 18, C = 20; // token grid of the schematic
  const svg = s("svg", { viewBox: `0 0 ${W * C} ${H * C}`, class: "grid-svg" });
  $("#scSvg").append(svg);
  const bg = s("rect", { x: 0, y: 0, width: W * C, height: H * C, class: "bg" }, svg);
  for (let i = 1; i < W; i++) s("line", { x1: i * C, y1: 0, x2: i * C, y2: H * C, class: "gl" }, svg);
  for (let j = 1; j < H; j++) s("line", { x1: 0, y1: j * C, x2: W * C, y2: j * C, class: "gl" }, svg);
  const sweep = s("rect", { x: 0, y: 0, width: 180, height: H * C, class: "sweep" }, svg);
  // objects with their window class in tokens; the extra objects appear in step 5
  const rnd = (() => { let a = 7; return () => (a = (a * 16807) % 2147483647) / 2147483647; })();
  const pal = ["#ff9f7a", "#7ad3ff", "#b8f07a", "#ffd36b", "#e79bff", "#7affc4", "#ff7aa8", "#9ea8ff"];
  const base = [[5, 4, 1.6, 4], [12, 3, 1, 3], [20, 5, 2.2, 6], [27, 3, 1, 3], [7, 11, 1.2, 3], [15, 12, 2.4, 6], [24, 12, 1.4, 4], [29, 15, 0.9, 3], [3, 15, 1, 3]];
  const objs = base.map(([x, y, r, S], i) => ({ x, y, r, S, c: pal[i % pal.length], extra: false }));
  for (let i = 0; i < 26; i++) objs.push({ x: 1 + rnd() * 30, y: 1 + rnd() * 16, r: 0.45 + rnd() * 0.3, S: 2, c: pal[i % pal.length], extra: true });
  const gObj = s("g", {}, svg), gWin = s("g", {}, svg), gSat = s("g", {}, svg), gHud = s("g", {}, svg);
  for (const o of objs) {
    o.el = s("ellipse", { cx: o.x * C, cy: o.y * C, rx: o.r * C, ry: o.r * C * 0.78, fill: o.c, class: "ob" }, gObj);
    if (o.extra) o.el.style.opacity = 0;
    const S = o.S * C, x = o.x * C - S / 2, y = o.y * C - S / 2;
    o.patch = s("rect", { x, y, width: S, height: S, fill: o.c, "fill-opacity": .22, class: "patch" }, gWin);
    o.win = s("rect", { x, y, width: S, height: S, rx: 3, class: "win", stroke: o.c }, gWin);
    if (o.extra) { o.win.style.display = "none"; o.patch.style.display = "none"; o.win.style.opacity = 0; }
  }
  // satellites of three objects: positions off the window, linked to its centre
  for (const k of [0, 2, 5]) {
    const o = objs[k];
    for (let j = 0; j < 4; j++) {
      const a = rnd() * Math.PI * 2, d = (o.S / 2 + 1.5 + rnd() * 4) * C;
      const sx = Math.min(W * C - 8, Math.max(8, o.x * C + Math.cos(a) * d)), sy = Math.min(H * C - 8, Math.max(8, o.y * C + Math.sin(a) * d));
      s("line", { x1: o.x * C, y1: o.y * C, x2: sx, y2: sy, class: "link" }, gSat);
      s("rect", { x: sx - 4, y: sy - 4, width: 8, height: 8, rx: 1.5, class: "sat" }, gSat);
    }
  }
  const hud = (i, txt) => {
    const g = s("g", { class: `hud hud-${i}` }, gHud);
    s("rect", { x: 10, y: H * C - 34, width: txt.length * 7.1 + 20, height: 24, rx: 4, fill: "rgba(19,18,24,.82)" }, g);
    s("text", { x: 20, y: H * C - 18, class: "lbl" }, g).textContent = txt;
    return g;
  };
  hud(1, "windows from S ∈ {8, 12, 16, 24, 32, 48, 64}");
  hud(2, "background memory once per frame · a patch inside each window");
  hud(3, "shared pass over all 4,096 tokens, no object pointers");
  hud(4, "K = 64 satellite tokens per window");
  const h5 = hud(5, "objects: 9");
  const h5t = $("text", h5);

  const steps = $$("#steps .step"), title = $("#scTitle"), note = $("#scNote"), list = $("#steps");
  let cur = -1, timer = null, live = false, t5 = null;
  const DUR = 6500;
  function go(i) {
    cur = i; clearInterval(t5);
    steps.forEach((b, j) => { b.classList.toggle("on", j === i); b.style.setProperty("--dur", DUR + "ms"); });
    // restart the progress bar of the active step
    const p = $(".prog", steps[i]); p.style.animation = "none"; void p.offsetWidth; p.style.animation = "";
    svg.setAttribute("class", `grid-svg st-${i + 1}`);
    title.textContent = STEPS[i].t;
    note.innerHTML = `<div class="eq">${STEPS[i].eq}</div><div class="note-txt">${STEPS[i].note}</div>`;
    // step 5: objects are added and every window shrinks from the full grid to its own class
    for (const o of objs) {
      if (o.extra) { o.el.style.opacity = 0; o.win.style.display = i === 4 ? "" : "none"; o.win.style.opacity = 0; }
      o.win.style.setProperty("--s5", i === 4 ? Math.min(W, H) / o.S : 1);
    }
    if (i === 4) {
      let n = 9; h5t.textContent = `objects: ${n} · all windows full size`;
      const extras = objs.filter(o => o.extra);
      t5 = setInterval(() => {
        if (n - 9 >= extras.length) { clearInterval(t5); h5t.textContent = `objects: ${n} · windows at their own class`; objs.forEach(o => o.win.style.setProperty("--s5", 1)); return; }
        for (let k = 0; k < 4 && n - 9 < extras.length; k++) { const o = extras[n++ - 9]; o.el.style.opacity = 1; o.win.style.opacity = 1; }
        const f = Math.max(1, (Math.min(W, H) / 3) * (1 - (n - 9) / extras.length));
        objs.forEach(o => o.win.style.setProperty("--s5", Math.max(1, f / o.S * 1.6)));
        h5t.textContent = `objects: ${n} · lower bound shrinking`;
      }, 520);
    }
  }
  const auto = () => { clearInterval(timer); timer = setInterval(() => live && go((cur + 1) % steps.length), DUR); };
  steps.forEach((b, i) => b.onclick = () => { go(i); auto(); });
  go(0);
  visible($("#canvas"), on => { live = on && !reduced; list.classList.toggle("paused", !live); if (live) auto(); else clearInterval(timer); }, 0.3);
}

/* ------------------------------------------------------------------ MOSE1K scenes */
function scenes(EX) {
  const el = $("#scenes");
  for (const v of EX.scenes) {
    el.append(h("div", { class: "sc", html: `<div class="im"><video muted loop playsinline preload="none" poster="static/img/scene_${v.id.slice(0, 3)}.webp" src="static/vid/scene_${v.id.slice(0, 3)}.mp4" aria-label="${v.scene}"></video></div><div class="tx"><b>${cap(v.scene)}</b><span>${fmt(v.targets)} targets · ${v.condition}</span></div>` }));
  }
  // loops play only while the cards are on screen
  $$("video", el).forEach(v => visible(v, on => { if (on && !reduced) v.play().catch(() => {}); else v.pause(); }, 0.2));
}

/* ------------------------------------------------------------------ scaling chart (paper Fig. 1 bottom, stress_mean.json) */
const NS_ = [16, 32, 64, 128, 256, 512, 1024];
const SCALE = {
  // [ms, GiB, J&F] per target count; null = out of memory
  "SAM1K-2.1": { c: "var(--violet)", ours: 1, d: [[109, 2.8, 74.8], [97, 4.0, 74.4], [110, 5.4, 74.0], [164, 7.2, 73.3], [192, 9.6, 73.5], [275, 15.2, 73.8], [441, 24.8, 74.2]] },
  "SAM1K-3": { c: "#9a80e8", ours: 1, d: [[224, 5.6, 81.5], [186, 6.1, 80.9], [287, 7.2, 80.6], [291, 6.6, 79.8], [299, 7.1, 79.9], [491, 7.6, 80.1], [892, 7.9, 79.9]] },
  "SAM 2.1": { c: "var(--slate)", d: [[109, 2.6, 74.7], [210, 3.4, 74.8], [412, 5.2, 72.9], [816, 7.6, 72.1], [1638, 11.8, 72.5], [3258, 20.2, 72.8], [6553, 37.0, 72.6]] },
  "SAM 3": { c: "var(--terra)", d: [[258, 7.4, 80.9], [460, 10.9, 79.8], [893, 17.9, 79.7], [1770, 31.9, 79.1], null, null, null] },
  "SAM 3.1": { c: "var(--green)", d: [[75, 4.7, 71.0], [92, 5.7, 68.6], [125, 7.8, 69.7], [192, 11.9, 68.4], [338, 20.2, 67.6], null, null] },
  "Cutie": { c: "#b3aa9c", d: [[173, 6.0, 52.2], [292, 10.4, 56.9], [529, 20.3, 60.6], null, null, null, null] },
};
function scaleChart() {
  const host = $("#scale"), leg = $("#scaleLegend");
  let metric = "ms", drawn = false;
  for (const [n, m] of Object.entries(SCALE)) leg.append(h("span", { class: m.ours ? "ours" : "", html: `<i class="${m.ours ? "" : "d"}" style="border-color:${m.c}"></i>${n}` }));
  function draw() {
    // the viewBox follows the panel width, so text keeps its CSS size on every screen
    const Wd = Math.max(320, host.clientWidth), Ht = Wd < 560 ? 340 : 380, P = { l: 40, r: Wd < 560 ? 44 : 60, t: 22, b: 38 };
    const k = { ms: 0, gib: 1, jf: 2 }[metric];
    const Y = metric === "ms" ? { lo: Math.log10(50), hi: Math.log10(10000), log: 1, ticks: [100, 300, 1000, 3000, 10000], f: v => v >= 1000 ? `${v / 1000}k` : v }
      : metric === "gib" ? { lo: 0, hi: 48, ticks: [0, 12, 24, 36, 48], f: v => v } : { lo: 50, hi: 85, ticks: [50, 60, 70, 80], f: v => v };
    const x = i => P.l + (Wd - P.l - P.r) * i / 6;
    const y = v => { const t = Y.log ? (Math.log10(v) - Y.lo) / (Y.hi - Y.lo) : (v - Y.lo) / (Y.hi - Y.lo); return Ht - P.b - (Ht - P.t - P.b) * t; };
    const svg = s("svg", { viewBox: `0 0 ${Wd} ${Ht}` });
    for (const t of Y.ticks) {
      s("line", { x1: P.l, x2: Wd - P.r, y1: y(t), y2: y(t), class: "ax", "stroke-dasharray": t === Y.ticks[0] ? "" : "2 4" }, svg);
      s("text", { x: P.l - 10, y: y(t) + 4, "text-anchor": "end", class: "tick" }, svg).textContent = Y.f(t);
    }
    NS_.forEach((n, i) => s("text", { x: x(i), y: Ht - P.b + 20, "text-anchor": "middle", class: "tick" }, svg).textContent = Wd < 560 && n >= 1000 ? "1k" : fmt(n));
    s("text", { x: P.l, y: P.t - 10, class: "tick" }, svg).textContent = { ms: "MS / FRAME", gib: "PEAK GIB", jf: "J&F" }[metric];
    s("text", { x: Wd - P.r, y: Ht - 2, "text-anchor": "end", class: "tick" }, svg).textContent = "TARGETS";
    if (metric === "gib") s("text", { x: Wd - P.r + 6, y: y(48) + 4, class: "oom", fill: "var(--terra)" }, svg).textContent = "48 GIB";
    // clip that reveals the lines from left to right once (transform only)
    const clipId = "scClip" + metric;
    const cp = s("clipPath", { id: clipId }, s("defs", {}, svg));
    const cr = s("rect", { x: 0, y: 0, width: Wd, height: Ht }, cp);
    if (!drawn && !reduced) { cr.style.transform = "scaleX(0)"; cr.style.transition = "transform 1.2s cubic-bezier(.2,.7,.1,1)"; }
    const g = s("g", { "clip-path": `url(#${clipId})` }, svg);
    const ends = [];
    for (const [name, m] of Object.entries(SCALE)) {
      const pts = m.d.map((p, i) => p && [x(i), y(p[k]), p[k]]).filter(Boolean);
      s("path", { d: "M" + pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L"), class: "ln", stroke: m.c, "stroke-dasharray": m.ours ? "" : "5 4", "stroke-width": m.ours ? 2.6 : 1.8 }, g);
      pts.forEach(p => s("circle", { cx: p[0], cy: p[1], r: m.ours ? 3.4 : 2.6, fill: m.c }, g));
      const last = pts[pts.length - 1];
      if (pts.length < 7) { // out of memory beyond the last point
        const X = last[0], Yy = last[1], d = 5;
        s("path", { d: `M${X + 9 - d},${Yy - d}l${2 * d},${2 * d}M${X + 9 - d},${Yy + d}l${2 * d},${-2 * d}`, stroke: m.c, "stroke-width": 2, "stroke-linecap": "round" }, g);
        s("text", { x: X + 9, y: Yy - 11, "text-anchor": "middle", class: "oom", fill: m.c }, g).textContent = "OOM";
      } else ends.push([name, m, last]);
    }
    // value labels at 1,024 targets, spread so they never overlap
    ends.sort((a, b) => a[2][1] - b[2][1]);
    let prev = -Infinity;
    for (const [name, m, p] of ends) {
      const yy = Math.max(p[1] + 4, prev + 15); prev = yy;
      const v = metric === "ms" ? fmt(Math.round(p[2])) : p[2].toFixed(1);
      s("text", { x: p[0] + 9, y: yy, class: "lbl", fill: m.c, "font-weight": m.ours ? 500 : 400 }, svg).textContent = v;
    }
    host.innerHTML = ""; host.append(svg);
    if (!drawn && !reduced) inView(host, () => { requestAnimationFrame(() => { cr.style.transform = "scaleX(1)"; }); drawn = true; }, 0.3);
  }
  $$("#scMetric button").forEach(b => b.onclick = () => { $$("#scMetric button").forEach(x => x.classList.toggle("on", x === b)); metric = b.dataset.v; draw(); });
  draw();
  let w = host.clientWidth;
  new ResizeObserver(() => { if (Math.abs(host.clientWidth - w) > 24) { w = host.clientWidth; draw(); } }).observe(host);
}

/* ------------------------------------------------------------------ MOSE1K leaderboard (paper Table: MOSE1K) */
const MK = [
  ["Released predictors", [["SAM 2.1", "", null, null], ["SAM 3.1", "", null, null], ["SAM-MT", "", null, null]]],
  ["Workarounds", [["SAM 2.1 Freed", "16 fr.", [58.8, 42.6, 58.7, 12.8], [50.7, 22.6, 34.9, 15.4]],
                   ["SAM 3 Chunks", "64 obj.", [61.5, 50.7, 64.2, 46.5], [54.0, 36.9, 47.3, 35.9]]]],
  ["Ours, one streaming pass", [["SAM1K-2.1", "", [61.5, 45.0, 60.6, 15.7], [53.1, 25.5, 37.8, 15.2], 1],
                                ["SAM1K-3", "", [65.3, 51.7, 66.6, 31.7], [59.8, 38.5, 53.3, 24.0], 1]]],
];
function mose1k() {
  const el = $("#mk");
  let split = "short", m = 0, shown = false;
  for (const [g, rows] of MK) {
    el.append(h("div", { class: "grp", html: g }));
    for (const [n, sub, a, b, ours] of rows) {
      const r = h("div", { class: "lbr" + (ours ? " ours" : "") + (a ? "" : " oom"), html: `<span class="nm">${n}${sub ? `<small>${sub}</small>` : ""}</span><span class="tr"><i></i></span><span class="val"></span>` });
      r._d = { short: a, long: b };
      el.append(r);
    }
  }
  function render() {
    for (const r of $$(".lbr", el)) {
      const d = r._d[split];
      $(".val", r).textContent = d ? d[m].toFixed(1) : "OOM";
      $("i", r).style.transform = `scaleX(${shown && d ? d[m] / 100 : 0})`;
    }
  }
  const seg = (id, fn) => $$(`#${id} button`).forEach(b => b.onclick = () => { $$(`#${id} button`).forEach(x => x.classList.toggle("on", x === b)); fn(b.dataset.v); render(); });
  seg("mkSplit", v => split = v); seg("mkMetric", v => m = +v);
  render(); inView(el, () => { shown = true; render(); });
}

/* ------------------------------------------------------------------ real videos (paper Table: real videos) */
const RV = [ // name, median objects, [base J&F, base ms, ours J&F, ours ms, ΔJ&F] for SAM 2.1 and SAM 3; ms null = OOM
  ["OVIS", 4, [84.4, 34, 84.5, 34, "+0.1"], [88.2, 104, 88.2, 106, "0.0"]],
  ["MOSEv2", 1, [45.8, 16, 46.1, 20, "+0.3"], [61.6, 68, 61.8, 76, "+0.2"]],
  ["OVIS-Dense", 39, [85.2, 265, 85.1, 183, "0.0"], [88.6, 532, 88.8, 313, "+0.2"]],
  ["OVIS-DenseXL", 104, [85.2, 755, 85.4, 300, "+0.2"], [88.6, 1484, 88.9, 513, "+0.3"]],
  ["HeLa-Late", 214, [94.4, 1360, 94.4, 165, "0.0"], [94.4, 1475, 94.8, 295, "+0.4"]],
  ["PSC-Late", 345, [79.3, 2189, 79.1, 178, "−0.2"], [81.1, null, 81.3, 306, "+0.2"]],
  ["TOIAM", 1004, [64.3, null, 65.2, 698, "+0.9"], [88.6, null, 88.6, 988, "0.0"]],
];
function realVideos() {
  const el = $("#rv");
  let b = 0, shown = false;
  const lanes = RV.map(([n, obj]) => {
    const l = h("div", { class: "lane", html: `<span class="nm">${n}<small>${fmt(obj)} obj.</small></span><span class="bars"><span class="tr base"><i></i></span><span class="tr ours"><i></i></span></span><span class="ms"></span>` });
    el.append(l); return l;
  });
  const lo = Math.log10(10), hi = Math.log10(3000), w = v => (Math.log10(v) - lo) / (hi - lo);
  function render() {
    RV.forEach((row, i) => {
      const [bj, bms, oj, oms, d] = row[2 + b], l = lanes[i];
      const tb = $(".tr.base", l), to = $(".tr.ours", l);
      tb.classList.toggle("oom", bms === null);
      $("i", tb).style.transform = `scaleX(${shown && bms ? w(bms) : 0})`;
      $("i", to).style.transform = `scaleX(${shown ? w(oms) : 0})`;
      $(".ms", l).innerHTML = `${bms ? fmt(bms) : '<span class="oomt">OOM</span>'} → <b>${fmt(oms)}</b> ms<small>J&amp;F ${bj.toFixed(1)} → ${oj.toFixed(1)} (${d})</small>`;
    });
  }
  $$("#rvBase button").forEach(x => x.onclick = () => { $$("#rvBase button").forEach(y => y.classList.toggle("on", y === x)); b = +x.dataset.v; render(); });
  render(); inView(el, () => { shown = true; render(); });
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
    const to = +el.dataset.count, dec = +(el.dataset.dec || 0), t0 = performance.now(), D = reduced ? 1 : 1400;
    const f = v => dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-US");
    const step = now => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, 0.6));
  $("#copy").onclick = () => {
    navigator.clipboard.writeText($("#bib").firstChild.textContent.trim());
    $("#copy").textContent = "COPIED"; setTimeout(() => { $("#copy").textContent = "COPY"; }, 1600);
  };
}

chrome(); hero(); method(); scaleChart(); mose1k(); realVideos();
fetch("static/examples.json").then(r => r.json()).then(EX => { explorer(EX); speedRace(EX); scenes(EX); });
