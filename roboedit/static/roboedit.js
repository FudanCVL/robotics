// RoboEdit project page: navigation, reveal and counters, the example explorer (static/examples.json, archived
// outputs and judge scores), the setting diagrams and the leaderboard (static/results.json, the paper's main table).
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stagger = i => Math.min(i * 45, 600);  // list delays stop growing after about 13 items

  // Navigation
  const nav = $('#nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
  const lab = $('#lab'), labBtn = lab.querySelector('button');
  let closeTimer;
  const setLab = open => { lab.classList.toggle('open', open); labBtn.setAttribute('aria-expanded', open); };
  lab.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { clearTimeout(closeTimer); setLab(true); } });
  lab.addEventListener('pointerleave', e => { if (e.pointerType === 'touch') return; closeTimer = setTimeout(() => setLab(false), 220); });
  labBtn.addEventListener('click', e => { e.stopPropagation(); setLab(!lab.classList.contains('open')); });
  document.addEventListener('click', e => { if (!lab.contains(e.target)) setLab(false); });

  // Reveal once, then run the element's own entrance
  const onShow = new Map();
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      en.target.classList.add('in');
      io.unobserve(en.target);
      const fn = onShow.get(en.target);
      if (fn) fn();
    }
  }, { threshold: 0.15 });
  const watch = (node, fn) => { if (fn) onShow.set(node, fn); io.observe(node); };
  document.querySelectorAll('.reveal').forEach(n => watch(n));

  // Counters
  const fmt = (v, dec) => dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US');
  document.querySelectorAll('[data-count]').forEach(n => {
    const end = parseFloat(n.dataset.count), dec = +(n.dataset.dec || 0);
    n.textContent = fmt(still ? end : 0, dec);
    if (still) return;
    watch(n, () => {
      const t0 = performance.now(), dur = 1100;
      const step = t => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        n.textContent = fmt(end * e, dec);
        if (k < 1) requestAnimationFrame(step); else n.textContent = fmt(end, dec);
      };
      requestAnimationFrame(step);
    });
  });

  // Bars fill with transform only; delays are capped
  const fill = (bars, values) => bars.forEach((b, i) => {
    b.style.transitionDelay = still ? '0ms' : stagger(i) + 'ms';
    requestAnimationFrame(() => { b.style.transform = `scaleX(${Math.max(0, Math.min(1, values[i] / 100))})`; });
  });

  // Setting diagrams: context frames (dashed), current frame, arrow, goal frame (green)
  const DIAGRAM = {
    single: [['cur'], ['ar'], ['out']],
    chain: [['cur'], ['ar'], ['out'], ['ar'], ['out'], ['ar'], ['out']],
    memory: [['ctx'], ['ctx'], ['cur'], ['ar'], ['out']],
    multiview: [['cur', 'cur', 'cur'], ['ar'], ['out', 'out', 'out']],
    icl: [['ctx'], ['ctx'], ['cur'], ['ar'], ['out']],
  };
  document.querySelectorAll('.sc').forEach(card => {
    const mini = card.querySelector('.mini');
    let k = 0;
    for (const col of DIAGRAM[card.dataset.kind]) {
      if (col[0] === 'ar') { const a = el('i', 'ar'); a.style.transitionDelay = stagger(k++) + 'ms'; mini.append(a); continue; }
      const c = el('div', 'col');
      for (const kind of col) { const f = el('i', 'fr ' + kind); f.style.transitionDelay = stagger(k++) + 'ms'; c.append(f); }
      mini.append(c);
    }
  });

  // Evaluation flow draws once visible (CSS .in)
  const pipe = $('#pipe');
  if (pipe) watch(pipe);

  // Example explorer
  const DIM_NAMES = { G: 'Goal', I: 'Identity', E: 'Embodiment', P: 'Physics', S: 'Scene', C: 'Compat.' };
  const SOURCES = { real: 'Real Robot', simulation: 'Simulation', human: 'Human' };
  const state = { ex: 0, step: 0, model: 0, show: 'output' };
  let DATA;
  const img = $('#exImg');
  img.addEventListener('load', () => { $('#exStage').style.setProperty('--ar', `${img.naturalWidth}/${img.naturalHeight}`); img.classList.remove('swap'); });

  function setImage(src) {
    if (img.getAttribute('src') === src) return;
    img.classList.add('swap');
    setTimeout(() => { img.src = src; }, still ? 0 : 150);
  }

  function stepLabel(ex, s, i) {
    if (ex.task === 'chain') return `Turn ${i + 1}`;
    if (ex.task === 'multiview') return s.view;
    return '';
  }

  function renderExample(animate) {
    const ex = DATA.examples[state.ex], s = ex.steps[state.step], m = DATA.models[state.model];
    const perStep = ex.task === 'chain';
    $('#exTask').textContent = ex.title;
    $('#exQ').textContent = s.instruction;
    $('#exMeta').textContent = `${SOURCES[ex.source]} · ${ex.action}` +
      (perStep ? ' · each turn edits the model’s own previous output' : '');

    const steps = $('#exSteps');
    steps.replaceChildren();
    if (ex.steps.length > 1) ex.steps.forEach((st, i) => {
      const b = el('button', 'pill' + (i === state.step ? ' on' : ''), stepLabel(ex, st, i));
      b.onclick = () => { state.step = i; renderExample(false); };
      steps.append(b);
    });

    const out = s.outputs[m.id];
    setImage(state.show === 'output' ? out.img : s.target);
    $('#exTag').textContent = state.show === 'output' ? m.name : 'Recorded Target';
    $('#exTag').classList.toggle('tg', state.show === 'target');
    $('#exTagR').textContent = stepLabel(ex, s, state.step);

    const view = $('#exView');
    view.replaceChildren();
    for (const [key, name] of [['output', 'Output'], ['target', 'Recorded Target']]) {
      const b = el('button', 'pill' + (state.show === key ? ' on' : ''), name);
      b.onclick = () => { state.show = key; renderExample(false); };
      view.append(b);
    }

    const strip = $('#exStrip');
    strip.replaceChildren();
    for (const i of s.inputs) {
      const f = el('figure', 'thumb'); const im = el('img'); im.src = i.img; im.alt = i.label; im.loading = 'lazy';
      f.append(im, el('figcaption', null, i.label)); strip.append(f);
    }
    const t = el('figure', 'thumb tg'); const ti = el('img'); ti.src = s.target; ti.alt = 'Recorded target'; ti.loading = 'lazy';
    t.append(ti, el('figcaption', null, 'Target')); strip.append(t);

    const rows = $('#exRows');
    const score = id => perStep ? s.outputs[id].score : ex.summary[id].score;
    if (animate || !rows.children.length) {
      rows.replaceChildren();
      DATA.models.forEach((mm, i) => {
        const r = el('button', 'mrow', `<span class="nm">${mm.name}</span><span class="tr"><i></i></span><span class="pv"></span>`);
        r.onclick = () => { state.model = i; renderExample(false); };
        rows.append(r);
      });
    }
    const bars = [...rows.querySelectorAll('.tr i')];
    DATA.models.forEach((mm, i) => {
      const r = rows.children[i];
      r.classList.toggle('on', i === state.model);
      r.querySelector('.pv').textContent = score(mm.id).toFixed(1);
    });
    fill(bars, DATA.models.map(mm => score(mm.id)));

    const dims = perStep ? out.dims : ex.summary[m.id].dims;
    const order = ex.task === 'multiview' ? ['G', 'I', 'E', 'P', 'S', 'C'] : ['G', 'I', 'E', 'P', 'S'];
    const box = $('#exDims');
    box.replaceChildren();
    box.style.gridTemplateColumns = `repeat(${order.length},1fr)`;
    for (const d of order) {
      const v = dims[d];
      box.append(el('div', 'dim' + (v == null ? ' na' : ''), `<b>${d}</b><span>${v == null ? '–' : Math.round(v)}</span>`));
    }
    $('#exDimK').textContent = (perStep ? `${stepLabel(ex, s, state.step)} of ` : 'Case scores of ') +
      `${m.name}, rated 0 to 100 and averaged over three judgments. ` +
      (ex.task === 'multiview' ? 'Goal and compatibility are judged over all views together.' : 'The bars show the overall score O.');
  }

  // Leaderboard
  let RESULTS, metric = -1, lbShown = false;
  const GROUPS = [['control', 'Controls'], ['image', 'Image Editing Models'], ['video', 'Video Generation Models']];

  function renderBoard() {
    const lb = $('#lb');
    lb.replaceChildren();
    const value = r => metric < 0 ? r.average : r.scores[metric];
    const bars = [], values = [];
    for (const [kind, title] of GROUPS) {
      lb.append(el('div', 'grp', title));
      const rows = RESULTS.rows.filter(r => r.kind === kind)
        .sort((a, b) => (value(b) ?? -1) - (value(a) ?? -1));
      rows.forEach((r, i) => {
        const v = value(r);
        const cls = 'lbr' + (kind === 'control' ? ' ctl' : '') + (kind !== 'control' && i === 0 && v != null ? ' top' : '') + (v == null ? ' na' : '');
        const row = el('div', cls, `<div class="nm">${r.name}${r.size ? `<small>${r.size}</small>` : ''}</div><div class="tr"><i></i></div><div class="val">${v == null ? '—' : v.toFixed(metric < 0 ? 2 : 1)}</div>`);
        lb.append(row);
        bars.push(row.querySelector('i')); values.push(v ?? 0);
      });
    }
    if (lbShown) fill(bars, values);
    return [bars, values];
  }

  const seg = $('#lbSeg');
  Promise.all([fetch('static/examples.json').then(r => r.json()), fetch('static/results.json').then(r => r.json())])
    .then(([examples, results]) => {
      DATA = examples; RESULTS = results;
      const tabs = $('#exTabs');
      DATA.examples.forEach((ex, i) => {
        const b = el('button', i === 0 ? 'on' : '', ex.title);
        b.onclick = () => {
          tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
          Object.assign(state, { ex: i, step: 0, show: 'output' });
          renderExample(true);
        };
        tabs.append(b);
      });
      renderExample(true);

      [['Average', -1], ...RESULTS.settings.map((s, i) => [s, i])].forEach(([name, i]) => {
        const b = el('button', 'pill' + (i === metric ? ' on' : ''), name);
        b.onclick = () => { metric = i; seg.querySelectorAll('.pill').forEach(x => x.classList.toggle('on', x === b)); renderBoard(); };
        seg.append(b);
      });
      const [bars, values] = renderBoard();
      watch($('#lb'), () => { lbShown = true; fill(bars, values); });
    });

  // Citation
  $('#copy').addEventListener('click', () => {
    navigator.clipboard.writeText($('#bib').firstChild.textContent.trim()).then(() => {
      $('#copy').textContent = 'COPIED';
      setTimeout(() => { $('#copy').textContent = 'COPY'; }, 1600);
    });
  });
})();
