(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- hero title split ---------- */
  $$('[data-split]').forEach(el => {
    const t = el.textContent;
    el.textContent = '';
    [...t].forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = c;
      s.style.animationDelay = `${0.25 + i * 0.055}s`;
      el.appendChild(s);
    });
  });

  /* ---------- statement word highlight on scroll ---------- */
  const stmt = $('[data-words]');
  if (stmt) {
    const words = stmt.textContent.trim().split(/\s+/);
    stmt.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
  }
  const stmtWords = stmt ? $$('.w', stmt) : [];

  /* ---------- nav / progress / statement ---------- */
  const nav = $('#nav'), bar = $('.progress i');
  const darkSections = $$('.dark, .ink, .hero');
  const links = $$('.nav-links a');
  const targets = links.map(a => $(a.getAttribute('href')));
  function onScroll() {
    const y = scrollY, h = innerHeight;
    nav.classList.toggle('is-solid', y > h * 0.6);
    const probe = 40;
    const onDark = darkSections.some(s => { const r = s.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
    nav.classList.toggle('on-dark', onDark);
    bar.style.transform = `scaleX(${y / Math.max(1, document.documentElement.scrollHeight - h)})`;
    let active = -1;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < h * 0.4) active = i; });
    links.forEach((a, i) => a.classList.toggle('is-active', i === active));
    if (stmtWords.length) {
      const r = stmt.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (h * 0.85 - r.top) / (r.height + h * 0.35)));
      const n = Math.round(p * stmtWords.length);
      stmtWords.forEach((w, i) => w.classList.toggle('on', i < n));
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- reveal + counters ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(countUp);
    io.unobserve(e.target);
  }), { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  const observe = el => io.observe(el);
  $$('.reveal').forEach(observe);

  function countUp(el) {
    const end = +el.dataset.count, dur = reduce ? 0 : 1600, t0 = performance.now();
    const tick = t => {
      const p = dur ? Math.min(1, (t - t0) / dur) : 1;
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- episodes explorer ---------- */
  const LEVELS = {
    basic:  { rooms: 1, plan: 4 },
    easy:   { rooms: 3, plan: 10 },
    medium: { rooms: 4, plan: 19 },
    hard:   { rooms: 4, plan: 16 },
    pro:    { rooms: 6, plan: 27 },
  };
  const video = $('#epVideo'), stage = $('.ex-stage'), consoleEl = $('#epConsole');
  const tabs = $$('#epTabs button'), glider = $('.tab-glider');
  const playBtn = $('#epPlay');
  let EP = null, cur = null, lastIdx = -1;

  function moveGlider(btn) {
    glider.style.width = btn.offsetWidth + 'px';
    glider.style.transform = `translateX(${btn.offsetLeft}px)`;
  }
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`; };
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  function select(tier, instant) {
    if (!EP) return;
    cur = { tier, ...EP[tier] };
    tabs.forEach(b => b.classList.toggle('is-active', b.dataset.tier === tier));
    moveGlider(tabs.find(b => b.dataset.tier === tier));
    $('#epModel').textContent = cur.model;
    $('#epLevel').textContent = cur.level;
    $('#epRooms').textContent = LEVELS[tier].rooms;
    $('#epPlan').textContent = `${LEVELS[tier].plan} steps · ${cur.mechanisms} mechanisms`;
    $('#epSpeed').textContent = `${Math.round(cur.speed)}×`;
    const total = cur.map_w + 960;
    stage.style.setProperty('--ar', (total / 720).toFixed(4));
    stage.style.setProperty('--mapw', (cur.map_w / total * 100).toFixed(2) + '%');
    lastIdx = -1;
    const swap = () => {
      video.src = `static/episode-${tier}.mp4`;
      video.poster = `static/episode-${tier}.jpg`;
      video.play().catch(() => {});
      video.classList.remove('is-swapping');
      playBtn.classList.remove('is-paused');
    };
    if (instant) swap(); else { video.classList.add('is-swapping'); setTimeout(swap, 380); }
  }

  function findIdx(acts, t) {
    let lo = 0, hi = acts.length - 1, ans = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (acts[m][0] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
    return ans;
  }
  function renderConsole(i) {
    const acts = cur.actions, rows = [];
    for (let k = i - 7; k <= i + 4; k++) {
      if (k < 0 || k >= acts.length) { rows.push('<li>&nbsp;</li>'); continue; }
      const [t, f, a] = acts[k];
      rows.push(`<li class="${k === i ? 'cur' : ''}"><span class="t">${fmt(t)}</span><span class="f ${f}">${f}</span>(${esc(a)})</li>`);
    }
    consoleEl.innerHTML = rows.join('');
  }
  function loop() {
    if (cur && video.duration) {
      const sim = video.currentTime * cur.speed;
      $('#epBar').style.width = (video.currentTime / video.duration * 100) + '%';
      $('#epTime').textContent = fmt(Math.min(sim, cur.sim_s));
      const i = findIdx(cur.actions, sim);
      if (i !== lastIdx) {
        lastIdx = i;
        $('#epCalls').textContent = i + 1;
        renderConsole(i);
      }
    }
    requestAnimationFrame(loop);
  }

  tabs.forEach(b => b.addEventListener('click', () => select(b.dataset.tier)));
  playBtn.addEventListener('click', () => {
    if (video.paused) { video.play(); playBtn.classList.remove('is-paused'); }
    else { video.pause(); playBtn.classList.add('is-paused'); }
  });
  // play only when visible
  new IntersectionObserver(es => es.forEach(e => {
    if (!cur) return;
    if (e.isIntersecting && !playBtn.classList.contains('is-paused')) video.play().catch(() => {});
    else if (!e.isIntersecting) video.pause();
  }), { threshold: 0.2 }).observe(stage);
  addEventListener('resize', () => { const a = tabs.find(b => b.classList.contains('is-active')); if (a) moveGlider(a); });

  fetch('static/episodes.json').then(r => r.json()).then(j => { EP = j; select('pro', true); requestAnimationFrame(loop); });
  moveGlider(tabs.find(b => b.classList.contains('is-active')));

  /* ---------- robot embodiment & interface ---------- */
  const PARTS = {
    arm:    ['7-DoF Franka Panda', 'Relative 6-DoF end-effector control in base frame; parallel-jaw gripper with 0–8 cm stroke.'],
    cams:   ['Onboard Cameras', 'Left (48° pitch, frames basket) & right (60° VFOV) scene cameras + 75° palm wrist camera.'],
    basket: ['Onboard Carry Basket', 'Holds up to 3 carried items (≥ 11 cm spacing). Items dropped on the floor cannot be picked up.'],
    base:   ['Omron Planar Base', 'World X/Y translation + yaw with force-limited velocity drive, brake hold, and ≤ 20° tilt check.'],
  };
  const pins = $$('#robotStage .pin'), specs = $$('#robotSpecs .spec'), callout = $('#robotCallout');
  function setPart(id) {
    pins.forEach(p => p.classList.toggle('is-active', p.dataset.part === id));
    specs.forEach(s => s.classList.toggle('is-active', s.dataset.part === id));
    const [t, d] = PARTS[id];
    callout.innerHTML = `<b>${t}</b><span>${d}</span>`;
  }
  [...pins, ...specs].forEach(el => {
    el.addEventListener('mouseenter', () => setPart(el.dataset.part));
    el.addEventListener('click', () => setPart(el.dataset.part));
  });
  setPart('arm');

  const CAMS = {
    exit: {
      meta: [['basket', '2 access cards'], ['gripper', '0.080 m (open)'], ['view', 'Pro · gen-4561-0179 · approaching exit']],
    },
    valve: {
      meta: [['basket', 'empty'], ['gripper', 'grasping valve wheel'], ['view', 'Pro · gen-4561-0179 · wrist reading gauge']],
    },
  };
  const camTrio = $('#camTrio'), camMeta = $('#camMeta'), camBtns = $$('#camSeg button');
  function setCam(scene) {
    camBtns.forEach(b => b.classList.toggle('is-active', b.dataset.scene === scene));
    camTrio.classList.add('is-swapping');
    setTimeout(() => {
      $('#camLeft').src = `static/robot/${scene}-left.jpg`;
      $('#camRight').src = `static/robot/${scene}-right.jpg`;
      $('#camWrist').src = `static/robot/${scene}-wrist.jpg`;
      camMeta.innerHTML = CAMS[scene].meta.map(([k, v]) => `<span><em>${k}</em>${v}</span>`).join('');
      camTrio.classList.remove('is-swapping');
    }, 150);
  }
  camBtns.forEach(b => b.addEventListener('click', () => setCam(b.dataset.scene)));
  camMeta.innerHTML = CAMS.exit.meta.map(([k, v]) => `<span><em>${k}</em>${v}</span>`).join('');

  const TOOLS = [
    { id: 'observe', sig: 'observe() → cameras.jpg + proprioception',
      desc: 'Returns the composite 3-camera RGB view (left, right, wrist; 480×360 each), 7 arm joint angles & velocities, finger width, gripper pose in base frame, planar base pose, and anonymous basket item IDs.',
      code: '→ { gripper_width_m: 0.080, basket_contents: ["item_1", "item_2"], base_pose_reset_xy_yaw: [2.14, -1.08, 1.57] }' },
    { id: 'base', sig: 'base(linear, lateral, angular, seconds)',
      desc: 'Applies forward, lateral, and yaw velocities to the Omron planar base for the requested duration. Interrupted early if monitored contact penetration exceeds 2 mm.',
      code: 'base(linear=0.30, lateral=0.0, angular=0.45, seconds=2.0)' },
    { id: 'arm', sig: 'arm(delta_m, rotation_rad, seconds)',
      desc: 'Moves the Franka Panda end-effector by a relative 3D translation and rotation in the base frame. Interrupted if contact penetration exceeds 2 mm, returning partial execution.',
      code: 'arm(delta_m=[0.18, 0.0, -0.12], rotation_rad=[0.0, -0.93, 0.0], seconds=2.0)' },
    { id: 'gripper', sig: 'gripper(width)',
      desc: 'Sets the parallel-jaw finger opening between 0.00 m (closed) and 0.08 m (open) to grasp cards, tools, levers, or release items into the onboard basket.',
      code: 'gripper(width=0.0)   # close jaws around access card' },
    { id: 'wait', sig: 'wait(seconds)',
      desc: 'Advances the 240 Hz PhysX simulation while holding the base and arm steady—useful while doors finish swinging open or displays settle.',
      code: 'wait(seconds=2.0)' },
    { id: 'finish', sig: 'finish()',
      desc: 'Ends the episode. Escape success is decided strictly by the simulator verdict (entire base outside, exit button pressed, valid transitions, max tilt ≤ 20°).',
      code: 'finish()   # verdict.json: { solved: true, max_tilt_deg: 0.0 }' },
    { id: 'shell', sig: 'shell(cmd) · sandboxed workspace', shell: true,
      desc: 'A sandboxed shell with a separate call counter. Agents can keep notes across context compactions and crop or zoom into camera images in Python to read fine clues.',
      code: 'python3 -c "from PIL import Image; Image.open(\'observations/obs-042/cameras.jpg\').crop((960,0,1440,360)).save(\'wrist.png\')"' },
  ];
  const toolPills = $('#toolPills'), toolDetail = $('#toolDetail');
  function setTool(id) {
    const t = TOOLS.find(x => x.id === id);
    $$('button', toolPills).forEach(b => b.classList.toggle('is-active', b.dataset.tool === id));
    toolDetail.innerHTML = `<div class="tool-sig">${esc(t.sig)}</div><p class="tool-desc">${esc(t.desc)}</p><pre class="tool-code">${esc(t.code)}</pre>`;
  }
  TOOLS.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tool = t.id;
    b.className = t.shell ? 'is-shell' : '';
    b.textContent = t.shell ? '+ shell' : `${t.id}()`;
    b.addEventListener('click', () => setTool(t.id));
    toolPills.appendChild(b);
  });
  setTool('observe');

  /* ---------- method: sticky figure focus ---------- */
  const PANELS = [[0, 17.2], [17.4, 55.8], [56, 77.4], [77.6, 100]];
  const focus = $('#figFocus'), steps = $$('.step');
  function setStep(i) {
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    const [a, b] = PANELS[i];
    focus.style.left = a + '%';
    focus.style.width = (b - a) + '%';
  }
  const stepIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setStep(+e.target.dataset.step); }),
    { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => stepIO.observe(s));
  setStep(0);

  /* ---------- mechanisms ---------- */
  const MECH = {
    Operate: { note: 'buttons, levers, cranks, dials, drawers and lockers', items: [[1, 'Button'], [2, 'Lever'], [3, 'Crank'], [4, 'Dial'], [5, 'Drum'], [6, 'Valve'], [7, 'Slider'], [8, 'Drawer'], [9, 'Locker'], [10, 'Pressure plate']] },
    Read: { note: 'clues to find, and keypads to enter them', items: [[11, 'Clock'], [12, 'Gauge'], [13, 'Picture'], [14, 'Display'], [15, 'Radio'], [21, 'Reader'], [22, 'Keypad'], [23, 'Letter keypad'], [24, 'Colour keypad'], [25, 'Symbol keypad']] },
    Carry: { note: 'items to pick up, transport and insert', items: [[16, 'Socket'], [17, 'Gear post'], [18, 'Access card'], [19, 'Magnet'], [20, 'UV lamp'], [26, 'Gear'], [27, 'Screwdriver'], [28, 'Can'], [29, 'Battery'], [30, 'Slide']] },
  };
  const mg = $('#mechGroups');
  Object.entries(MECH).forEach(([name, g]) => {
    const el = document.createElement('div');
    el.className = 'mech-group';
    el.innerHTML = `<h3>${name}<small>${g.note}</small></h3><div class="mech-grid">${g.items.map(([i, l], k) =>
      `<figure class="tile" style="--d:${(k * 0.05).toFixed(2)}s"><img src="static/mech/${String(i).padStart(2, '0')}.jpg" alt="${l}" loading="lazy"><figcaption>${l}</figcaption></figure>`).join('')}</div>`;
    mg.appendChild(el);
    observe(el);
  });

  /* ---------- interactive level atlas ---------- */
  const TIERS = [
    { id: 'basic', roman: '0', name: 'Basic', sub: '1 room',
      m: [['1', 'room'], ['3', 'mechanisms'], ['4', 'plan steps'], ['0', 'decoys']] },
    { id: 'easy', roman: 'I', name: 'Easy', sub: '3 rooms',
      m: [['3', 'rooms'], ['13.3', 'mean steps'], ['6.8', 'mechanisms'], ['1.6', 'mean decoys']] },
    { id: 'medium', roman: 'II', name: 'Medium', sub: '4 rooms',
      m: [['4', 'rooms'], ['16.6', 'mean steps'], ['8.9', 'mechanisms'], ['1.9 / 0.8', 'split / 1-way']] },
    { id: 'hard', roman: 'III', name: 'Hard', sub: '4 rooms',
      m: [['4', 'rooms'], ['17.0', 'mean steps'], ['10.3', 'mechanisms'], ['3.1 / 2.0', 'split / 1-way']] },
    { id: 'pro', roman: 'IV', name: 'Pro', sub: '6–12 rooms',
      m: [['8.6', 'mean rooms'], ['25.3', 'mean steps'], ['13.2', 'mechanisms'], ['4.8 / 4.3', 'split / 1-way']] },
  ];
  const KIND_LABELS = { clue: 'Clue', lock: 'Lock / Door', item: 'Item placed', exit: 'Exit button', other: 'Decoy' };
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}, text) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (text !== undefined) el.textContent = text;
    return el;
  };

  const tn = $('#tierNav'), tf = $('#tierFacts'), mapSvg = $('#mapSvg'), dagSvg = $('#dagSvg');
  const mapViewport = $('#mapViewport'), mapBadge = $('#mapBadge'), inspector = $('#inspector');
  const walkPlay = $('#walkPlay'), walkPrev = $('#walkPrev'), walkNext = $('#walkNext');
  const walkRange = $('#walkRange'), walkTitle = $('#walkTitle'), walkCount = $('#walkCount');
  const togDecoys = $('#togDecoys'), togLinks = $('#togLinks');
  const zoomIn = $('#zoomIn'), zoomOut = $('#zoomOut'), zoomReset = $('#zoomReset');
  const legendBtns = $$('#atlasLegend button');

  const cache = {};
  const A = {
    tierIdx: 4, data: null, showDecoys: true, showLinks: false,
    selected: null, hovered: null, filter: null,
    walkStep: 0, playing: false, timer: null,
    zoom: 1, panX: 0, panY: 0,
  };

  TIERS.forEach((t, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.innerHTML = `<b>${t.roman}</b><span>${t.name}</span>`;
    b.addEventListener('click', () => loadTier(k));
    tn.appendChild(b);
  });

  function stopWalk() {
    A.playing = false;
    clearInterval(A.timer);
    A.timer = null;
    walkPlay.classList.remove('is-playing');
    walkPlay.setAttribute('aria-label', 'Play reference plan');
  }

  function applyViewBox() {
    if (!A.data) return;
    const { w, h } = A.data;
    const vw = w / A.zoom, vh = h / A.zoom;
    const maxX = Math.max(0, w - vw), maxY = Math.max(0, h - vh);
    A.panX = Math.min(maxX, Math.max(0, A.panX));
    A.panY = Math.min(maxY, Math.max(0, A.panY));
    mapSvg.setAttribute('viewBox', `${A.panX.toFixed(1)} ${A.panY.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    zoomReset.textContent = `${Math.round(A.zoom * 100)}%`;
    mapViewport.classList.toggle('can-pan', A.zoom > 1.01);
  }

  function setZoom(next) {
    if (!A.data) return;
    const z = Math.min(2.6, Math.max(1, next));
    const { w, h } = A.data;
    const cx = A.panX + w / A.zoom / 2, cy = A.panY + h / A.zoom / 2;
    A.zoom = z;
    A.panX = cx - w / A.zoom / 2;
    A.panY = cy - h / A.zoom / 2;
    applyViewBox();
  }

  zoomIn.addEventListener('click', () => setZoom(A.zoom + 0.35));
  zoomOut.addEventListener('click', () => setZoom(A.zoom - 0.35));
  zoomReset.addEventListener('click', () => { A.zoom = 1; A.panX = 0; A.panY = 0; applyViewBox(); });

  let drag = null;
  mapViewport.addEventListener('pointerdown', e => {
    if (A.zoom <= 1.01 || e.target.closest('.m-node, .m-ow')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: A.panX, py: A.panY };
    mapViewport.setPointerCapture(e.pointerId);
    mapViewport.classList.add('is-panning');
  });
  mapViewport.addEventListener('pointermove', e => {
    if (!drag || !A.data) return;
    const rect = mapSvg.getBoundingClientRect();
    const sx = (A.data.w / A.zoom) / Math.max(1, rect.width);
    const sy = (A.data.h / A.zoom) / Math.max(1, rect.height);
    A.panX = drag.px - (e.clientX - drag.x) * sx;
    A.panY = drag.py - (e.clientY - drag.y) * sy;
    applyViewBox();
  });
  const endDrag = () => { drag = null; mapViewport.classList.remove('is-panning'); };
  mapViewport.addEventListener('pointerup', endDrag);
  mapViewport.addEventListener('pointercancel', endDrag);
  mapViewport.addEventListener('dblclick', e => {
    if (e.target.closest('.m-node')) return;
    setZoom(A.zoom > 1.05 ? 1 : 1.75);
  });

  togDecoys.addEventListener('click', () => {
    A.showDecoys = !A.showDecoys;
    togDecoys.classList.toggle('is-on', A.showDecoys);
    syncAtlas();
  });
  togLinks.addEventListener('click', () => {
    A.showLinks = !A.showLinks;
    togLinks.classList.toggle('is-on', A.showLinks);
    syncAtlas();
  });
  legendBtns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    A.filter = A.filter === f ? null : f;
    legendBtns.forEach(x => x.classList.toggle('is-active', x.dataset.filter === A.filter));
    syncAtlas();
  }));

  function ancestorsOf(step, data) {
    const seen = new Set(), stack = [step];
    while (stack.length) {
      const cur = stack.pop();
      for (const [a, b] of data.graph.edges) {
        if (b === cur && !seen.has(a)) { seen.add(a); stack.push(a); }
      }
    }
    return seen;
  }

  function renderInspector(node, custom) {
    if (custom) {
      inspector.innerHTML = `
        <div class="ins-top"><div class="ins-head">
          <div class="ins-tags"><span class="ins-tag ${custom.trap ? 'is-trap' : 'is-color'}" style="--c:#eda100">${custom.tag}</span></div>
          <h3>${custom.title}</h3>
        </div></div>
        <p class="ins-desc">${custom.text}</p>`;
      return;
    }
    if (!node) {
      const d = A.data;
      const planN = d.nodes.filter(n => n.step).length;
      const decN = d.nodes.length - planN;
      inspector.innerHTML = `
        <div class="ins-top"><div class="ins-head">
          <div class="ins-tags">
            <span class="ins-tag">${d.level}</span>
            <span class="ins-tag">${d.rooms} ${d.rooms === 1 ? 'room' : 'rooms'}</span>
          </div>
          <h3>${TIERS[A.tierIdx].name} representative level</h3>
        </div></div>
        <p class="ins-desc">${planN} mechanisms form the verified ${d.walk.length}-step escape plan${decN ? `, surrounded by ${decN} decoy fixtures` : ''}${d.oneway.length ? ` and ${d.oneway.length} one-way ${d.oneway.length === 1 ? 'door' : 'doors'}` : ''}. Click any numbered pin or press Play to trace how clues unlock doors.</p>`;
      return;
    }
    const c = node.step ? (A.data.colors[node.kind] || '#8f8f8f') : '#8f8f8f';
    const tag = node.step ? `Step ${node.step} · ${KIND_LABELS[node.kind]}` : 'Decoy (×)';
    const thumb = node.thumb ? `<img class="ins-thumb" src="static/${node.thumb}" alt="${node.title}">` : '';
    const codes = [];
    if (node.info.hint) codes.push(`<span class="ins-code"><span>Uses hint</span> ${esc(node.info.hint)}</span>`);
    if (node.info.content) codes.push(`<span class="ins-code"><span>Reveals</span> ${esc(node.info.content)}</span>`);
    if (node.info.code) codes.push(`<span class="ins-code"><span>Enters code</span> ${esc(node.info.code)}</span>`);
    const byStep = new Map(A.data.nodes.filter(n => n.step).map(n => [n.step, n]));
    const mkChip = s => {
      const target = byStep.get(s);
      if (!target) return '';
      const tc = A.data.colors[target.kind] || '#8f8f8f';
      return `<button type="button" class="ins-jump" data-jump="${target.id}"><i style="--c:${tc}"></i>#${s} ${target.title}</button>`;
    };
    const rel = [];
    if (node.needs.length) rel.push(`<span>Requires</span>${node.needs.map(mkChip).join('')}`);
    if (node.unlocks.length) rel.push(`<span>Unlocks</span>${node.unlocks.map(mkChip).join('')}`);
    inspector.innerHTML = `
      <div class="ins-top">${thumb}<div class="ins-head">
        <div class="ins-tags">
          <span class="ins-tag is-color" style="--c:${c}">${tag}</span>
          ${node.roomLabel ? `<span class="ins-tag">${esc(node.roomLabel)}</span>` : ''}
          ${node.trapOpener ? `<span class="ins-tag is-trap">Opens trap door</span>` : ''}
        </div>
        <h3>${esc(node.title)}</h3>
      </div></div>
      <p class="ins-desc">${esc(node.text)}</p>
      ${codes.length ? `<div class="ins-codes">${codes.join('')}</div>` : ''}
      ${rel.length ? `<div class="ins-rel">${rel.join('')}</div>` : ''}`;
    $$('[data-jump]', inspector).forEach(btn => btn.addEventListener('click', () => {
      A.selected = btn.dataset.jump;
      A.hovered = null;
      syncAtlas();
    }));
  }

  function curve(x1, y1, x2, y2, lift = 0.22) {
    const dx = x2 - x1, dy = y2 - y1;
    const mx = (x1 + x2) / 2 - dy * lift, my = (y1 + y2) / 2 + dx * lift;
    return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }

  function buildAtlas(d) {
    A.data = d;
    A.selected = null; A.hovered = null; A.walkStep = 0; A.zoom = 1; A.panX = 0; A.panY = 0;
    stopWalk();
    mapSvg.innerHTML = '';
    dagSvg.innerHTML = '';

    // markers for one-way / trap / dependency arrows
    const defs = svgEl('defs');
    [['arr-ow', '#eda100'], ['arr-trap', '#d63384'], ['arr-link', '#f0a540'], ['arr-dag', '#8c8a82'], ['arr-dag-hi', '#f0a540'], ['arr-dag-done', '#1baf7a']].forEach(([id, col]) => {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5.5, markerHeight: 5.5, orient: 'auto-start-reverse' });
      m.appendChild(svgEl('path', { d: 'M1,1.5 L9,5 L1,8.5 z', fill: col }));
      defs.appendChild(m);
    });
    mapSvg.appendChild(defs);

    // base overhead photo
    const img = svgEl('image', { href: `static/levels/${d.tier}.jpg`, x: 0, y: 0, width: d.w, height: d.h, preserveAspectRatio: 'none' });
    mapSvg.appendChild(img);

    // clickable room overlay rectangles
    const gRooms = svgEl('g', { id: 'gRooms' });
    d.roomBoxes.forEach(rb => {
      const r = svgEl('rect', { class: 'm-room', 'data-room': rb.id, x: rb.x, y: rb.y, width: rb.w, height: rb.h, rx: 6 });
      r.addEventListener('click', () => { A.selected = null; syncAtlas(); });
      gRooms.appendChild(r);
    });
    mapSvg.appendChild(gRooms);

    // dependency link arcs on map
    const gLinks = svgEl('g', { id: 'gLinks' });
    const byStep = new Map(d.nodes.filter(n => n.step).map(n => [n.step, n]));
    d.graph.edges.forEach(([a, b]) => {
      const na = byStep.get(a), nb = byStep.get(b);
      if (!na || !nb) return;
      const p = svgEl('path', {
        class: 'm-link', 'data-from': a, 'data-to': b,
        d: curve(na.spot[0], na.spot[1], nb.spot[0], nb.spot[1], 0.16),
        stroke: '#f0a540', 'stroke-width': 2.5, 'marker-end': 'url(#arr-link)', opacity: 0,
      });
      gLinks.appendChild(p);
    });
    mapSvg.appendChild(gLinks);

    // walk trail
    const gTrail = svgEl('g', { id: 'gTrail' });
    gTrail.appendChild(svgEl('polyline', { class: 'm-trail-bg', id: 'trailBg', points: '' }));
    gTrail.appendChild(svgEl('polyline', { class: 'm-trail', id: 'trailFg', points: '' }));
    mapSvg.appendChild(gTrail);

    // start / exit labels
    const gLabels = svgEl('g');
    d.labels.forEach(lb => {
      const g = svgEl('g', { class: 'm-label', transform: `translate(${lb.xy[0]},${lb.xy[1]})` });
      const w = lb.text.length * 10.5 + 18;
      g.appendChild(svgEl('rect', { x: -w / 2, y: -13, width: w, height: 26 }));
      g.appendChild(svgEl('text', {}, lb.text));
      gLabels.appendChild(g);
    });
    mapSvg.appendChild(gLabels);

    // one-way / trap arrows
    const gOw = svgEl('g', { id: 'gOw' });
    d.oneway.forEach(ow => {
      const g = svgEl('g', { class: `m-ow ${ow.trap ? 'is-trap' : ''}`, 'data-trap': ow.trap ? '1' : '0' });
      g.appendChild(svgEl('line', {
        x1: ow.from[0], y1: ow.from[1], x2: ow.to[0], y2: ow.to[1],
        stroke: ow.trap ? '#d63384' : '#eda100', 'stroke-width': 5,
        'marker-end': ow.trap ? 'url(#arr-trap)' : 'url(#arr-ow)',
      }));
      g.appendChild(svgEl('line', {
        x1: ow.from[0], y1: ow.from[1], x2: ow.to[0], y2: ow.to[1],
        stroke: 'transparent', 'stroke-width': 24,
      }));
      const msg = ow.trap
        ? { trap: true, tag: 'Trap door', title: 'Irreversible trap door', text: 'A one-way door on the exit path: crossing it before collecting prerequisites in earlier rooms strands the robot permanently.' }
        : { trap: false, tag: 'One-way door', title: 'One-way door', text: 'Latches shut after the robot passes through. Can only be opened from the entrance side.' };
      g.addEventListener('mouseenter', () => renderInspector(null, msg));
      g.addEventListener('mouseleave', () => syncAtlas());
      g.addEventListener('click', () => renderInspector(null, msg));
      gOw.appendChild(g);
    });
    mapSvg.appendChild(gOw);

    // robot puck
    const gRobot = svgEl('g', { class: 'm-robot', id: 'mRobot', transform: `translate(${d.start[0]},${d.start[1]})`, opacity: 0 });
    gRobot.appendChild(svgEl('circle', { class: 'r-pulse', r: 15 }));
    gRobot.appendChild(svgEl('circle', { r: 11, fill: '#f0a540', stroke: '#0e0e0d', 'stroke-width': 2.5 }));
    gRobot.appendChild(svgEl('circle', { r: 4, fill: '#fff' }));
    mapSvg.appendChild(gRobot);

    // mechanism markers
    const gNodes = svgEl('g', { id: 'gNodes' });
    const R = d.w < 700 ? 15 : 16;
    d.nodes.forEach(n => {
      const g = svgEl('g', {
        class: `m-node ${n.step ? 'is-plan' : 'is-decoy'}`,
        'data-id': n.id, 'data-step': n.step || '', 'data-kind': n.step ? n.kind : 'decoy',
      });
      const dist = Math.hypot(n.spot[0] - n.device[0], n.spot[1] - n.device[1]);
      if (dist > 8) {
        g.appendChild(svgEl('line', { class: 'm-tether', x1: n.device[0], y1: n.device[1], x2: n.spot[0], y2: n.spot[1] }));
        g.appendChild(svgEl('circle', { cx: n.device[0], cy: n.device[1], r: 3, fill: '#fff', opacity: 0.75 }));
      }
      // the CSS hover scale replaces an element's SVG transform, so the position sits on an outer group
      const spot = svgEl('g', { transform: `translate(${n.spot[0]},${n.spot[1]})` });
      const pin = svgEl('g', { class: 'm-pin' });
      spot.appendChild(pin);
      pin.appendChild(svgEl('circle', { class: 'm-hit', r: R + 7 }));
      pin.appendChild(svgEl('circle', { class: 'm-ring', r: R + 3 }));
      const fill = n.step ? (d.colors[n.kind] || '#8f8f8f') : '#8f8f8f';
      pin.appendChild(svgEl('circle', {
        r: R, fill,
        stroke: n.trapOpener ? '#d63384' : '#fff',
        'stroke-width': n.trapOpener ? 4 : 2.2,
      }));
      pin.appendChild(svgEl('text', {}, n.step ? String(n.step) : '×'));
      g.appendChild(spot);
      g.addEventListener('mouseenter', () => { A.hovered = n.id; syncAtlas(); });
      g.addEventListener('mouseleave', () => { if (A.hovered === n.id) A.hovered = null; syncAtlas(); });
      g.addEventListener('click', e => {
        e.stopPropagation();
        A.selected = A.selected === n.id ? null : n.id;
        syncAtlas();
      });
      gNodes.appendChild(g);
    });
    mapSvg.appendChild(gNodes);

    // dependency graph SVG
    const GW = 380, GH = 165, padX = 22, padY = 22;
    dagSvg.setAttribute('viewBox', `0 0 ${GW} ${GH}`);
    const dDefs = svgEl('defs');
    [['d-arr', 'rgba(14,14,13,.38)'], ['d-arr-hi', '#f0a540'], ['d-arr-done', '#1baf7a']].forEach(([id, col]) => {
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto' });
      m.appendChild(svgEl('path', { d: 'M1,1.5 L9,5 L1,8.5 z', fill: col }));
      dDefs.appendChild(m);
    });
    dagSvg.appendChild(dDefs);

    const gpos = {};
    Object.entries(d.graph.nodes).forEach(([s, [ux, uy]]) => {
      gpos[s] = [padX + ux * (GW - padX * 2), padY + (1 - uy) * (GH - padY * 2)];
    });
    const dR = 11.5;
    d.graph.edges.forEach(([a, b]) => {
      const p1 = gpos[a], p2 = gpos[b];
      if (!p1 || !p2) return;
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], len = Math.hypot(dx, dy) || 1;
      const sx = p1[0] + dx / len * (dR + 2), sy = p1[1] + dy / len * (dR + 2);
      const ex = p2[0] - dx / len * (dR + 4), ey = p2[1] - dy / len * (dR + 4);
      const mx = (sx + ex) / 2;
      dagSvg.appendChild(svgEl('path', {
        class: 'd-edge', 'data-from': a, 'data-to': b,
        d: `M${sx.toFixed(1)},${sy.toFixed(1)} C${mx.toFixed(1)},${sy.toFixed(1)} ${mx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`,
        'marker-end': 'url(#d-arr)',
      }));
    });
    d.nodes.filter(n => n.step).forEach(n => {
      const p = gpos[n.step];
      if (!p) return;
      const g = svgEl('g', { class: 'd-node', 'data-id': n.id, 'data-step': n.step, transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` });
      g.appendChild(svgEl('circle', {
        class: 'd-dot', r: dR, fill: d.colors[n.kind] || '#8f8f8f',
        stroke: n.trapOpener ? '#d63384' : '#fff', 'stroke-width': n.trapOpener ? 2.6 : 1.6,
      }));
      g.appendChild(svgEl('text', {}, String(n.step)));
      g.addEventListener('mouseenter', () => { A.hovered = n.id; syncAtlas(); });
      g.addEventListener('mouseleave', () => { if (A.hovered === n.id) A.hovered = null; syncAtlas(); });
      g.addEventListener('click', () => { A.selected = A.selected === n.id ? null : n.id; syncAtlas(); });
      dagSvg.appendChild(g);
    });

    walkRange.max = d.walk.length;
    walkRange.value = 0;
    mapBadge.innerHTML = `<b>${TIERS[A.tierIdx].name}</b> · ${d.level} · ${d.rooms} ${d.rooms === 1 ? 'room' : 'rooms'}`;
    applyViewBox();
    syncAtlas();
  }

  function syncAtlas() {
    const d = A.data;
    if (!d) return;
    const byId = new Map(d.nodes.map(n => [n.id, n]));
    const doneSteps = new Set();
    let curRoom = null, curWalkAtomId = null;

    // trail & robot position
    const pts = [d.start];
    for (let i = 0; i < A.walkStep && i < d.walk.length; i++) {
      const w = d.walk[i];
      if (w.via) pts.push(w.via);
      if (w.xy) pts.push(w.xy);
      if (w.step) doneSteps.add(w.step);
      curRoom = w.room || curRoom;
    }
    const lastW = A.walkStep > 0 ? d.walk[A.walkStep - 1] : null;
    if (lastW && lastW.step) {
      const found = d.nodes.find(n => n.step === lastW.step);
      if (found) curWalkAtomId = found.id;
    }
    const poly = A.walkStep > 0 ? pts.map(p => p.join(',')).join(' ') : '';
    $('#trailBg').setAttribute('points', poly);
    $('#trailFg').setAttribute('points', poly);
    const robot = $('#mRobot');
    const lastPt = pts[pts.length - 1];
    robot.setAttribute('transform', `translate(${lastPt[0]},${lastPt[1]})`);
    robot.setAttribute('opacity', A.walkStep > 0 ? '1' : '0');

    // walk bar text
    walkRange.value = A.walkStep;
    walkCount.textContent = `${A.walkStep} / ${d.walk.length}`;
    if (A.walkStep === 0) {
      walkTitle.innerHTML = 'Press play to trace the verified escape plan';
    } else if (A.walkStep === d.walk.length) {
      walkTitle.innerHTML = `${esc(lastW.text)} <em>Escaped!</em>`;
    } else {
      walkTitle.innerHTML = `${esc(lastW.text)}${lastW.detail ? ` <em>${esc(lastW.detail)}</em>` : ''}`;
    }

    // active focus node
    const focusId = A.hovered || A.selected || curWalkAtomId;
    const focusNode = focusId ? byId.get(focusId) : null;
    const related = new Set();
    if (focusNode && focusNode.step) {
      related.add(focusNode.step);
      ancestorsOf(focusNode.step, d).forEach(s => related.add(s));
      focusNode.unlocks.forEach(s => related.add(s));
    }

    // room highlight
    const activeRoom = (focusNode && focusNode.room) || curRoom;
    $$('.m-room', mapSvg).forEach(r => r.classList.toggle('is-active', r.dataset.room === activeRoom));

    // map nodes
    $$('.m-node', mapSvg).forEach(el => {
      const isDecoy = !el.dataset.step;
      const stepNum = +el.dataset.step;
      const hidden = isDecoy && !A.showDecoys;
      el.classList.toggle('is-hidden', hidden);
      el.classList.toggle('is-done', !isDecoy && doneSteps.has(stepNum));
      let hi = false, dim = false;
      if (A.filter) {
        const match = (A.filter === 'trap' && byId.get(el.dataset.id).trapOpener) || el.dataset.kind === A.filter;
        hi = match; dim = !match;
      } else if (focusNode) {
        hi = el.dataset.id === focusNode.id || (!isDecoy && related.has(stepNum));
        dim = !hi;
      }
      el.classList.toggle('is-hi', hi);
      el.classList.toggle('is-dim', dim);
    });

    // one-way arrows filter
    $$('.m-ow', mapSvg).forEach(el => {
      const isTrap = el.dataset.trap === '1';
      let dim = false;
      if (A.filter === 'trap') dim = !isTrap;
      else if (A.filter === 'oneway') dim = isTrap;
      else if (A.filter) dim = true;
      el.classList.toggle('is-dim', dim);
    });

    // map dependency links
    $$('.m-link', mapSvg).forEach(el => {
      const a = +el.dataset.from, b = +el.dataset.to;
      const onChain = focusNode && focusNode.step && related.has(a) && related.has(b) && (b === focusNode.step || a === focusNode.step || (ancestorsOf(focusNode.step, d).has(b)));
      el.classList.toggle('is-active', !!onChain);
      el.setAttribute('opacity', onChain ? '0.95' : (A.showLinks ? '0.32' : '0'));
    });

    // DAG nodes & edges
    $$('.d-node', dagSvg).forEach(el => {
      const s = +el.dataset.step;
      const hi = focusNode && (el.dataset.id === focusNode.id || related.has(s));
      const dim = focusNode ? !hi : (A.filter ? byId.get(el.dataset.id).kind !== A.filter && !(A.filter === 'trap' && byId.get(el.dataset.id).trapOpener) : false);
      el.classList.toggle('is-hi', !!hi);
      el.classList.toggle('is-dim', !!dim);
    });
    $$('.d-edge', dagSvg).forEach(el => {
      const a = +el.dataset.from, b = +el.dataset.to;
      const hi = focusNode && focusNode.step && related.has(a) && related.has(b) && (b === focusNode.step || a === focusNode.step || ancestorsOf(focusNode.step, d).has(b));
      const done = doneSteps.has(a) && doneSteps.has(b);
      el.classList.toggle('is-hi', !!hi);
      el.classList.toggle('is-done', !hi && done);
      el.classList.toggle('is-dim', !!(focusNode && !hi));
      el.setAttribute('marker-end', hi ? 'url(#d-arr-hi)' : (done ? 'url(#d-arr-done)' : 'url(#d-arr)'));
    });

    renderInspector(focusNode);
  }

  function stepWalk(next) {
    if (!A.data) return;
    A.walkStep = Math.max(0, Math.min(A.data.walk.length, next));
    A.selected = null;
    syncAtlas();
  }

  walkPlay.addEventListener('click', () => {
    if (!A.data) return;
    if (A.playing) { stopWalk(); return; }
    if (A.walkStep >= A.data.walk.length) A.walkStep = 0;
    A.playing = true;
    walkPlay.classList.add('is-playing');
    walkPlay.setAttribute('aria-label', 'Pause reference plan');
    stepWalk(A.walkStep + 1);
    A.timer = setInterval(() => {
      if (A.walkStep >= A.data.walk.length) { stopWalk(); return; }
      stepWalk(A.walkStep + 1);
    }, 950);
  });
  walkPrev.addEventListener('click', () => { stopWalk(); stepWalk(A.walkStep - 1); });
  walkNext.addEventListener('click', () => { stopWalk(); stepWalk(A.walkStep + 1); });
  walkRange.addEventListener('input', () => { stopWalk(); stepWalk(+walkRange.value); });

  new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && A.playing) stopWalk(); }), { threshold: 0.1 }).observe($('#atlas'));

  function loadTier(k) {
    A.tierIdx = k;
    const t = TIERS[k];
    $$('button', tn).forEach((b, i) => b.classList.toggle('is-active', i === k));
    tf.innerHTML = t.m.map(([n, l]) => `<div class="tm"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
    mapSvg.classList.add('is-swapping');
    const done = data => { buildAtlas(data); requestAnimationFrame(() => mapSvg.classList.remove('is-swapping')); };
    if (cache[t.id]) { setTimeout(() => done(cache[t.id]), 180); return; }
    fetch(`static/levels/${t.id}.json`).then(r => r.json()).then(data => { cache[t.id] = data; done(data); });
  }
  loadTier(4);

  /* ---------- leaderboard (paper, Table: Main Results) ---------- */
  const BOARD = {
    main: {
      note: 'Escape rate over the 80 multi-room levels (Easy, Medium, Hard, Pro; 20 each). Claude Opus 5.5 played Easy only.',
      rows: [
        ['GPT-6.2 Sol', 'Codex', 19, '15/80', 'E 7 · M 6 · H 1 · P 1'],
        ['GPT-6.2 Astra', 'Codex', 16, '13/80', 'E 9 · M 4 · H 0 · P 0'],
        ['DeepSeek-V4.1-Flash', 'Claude Code', 0, '0/80', ''],
        ['LongCat-2.5', 'Claude Code', 0, '0/80', ''],
        ['Claude Opus 5.5', 'Claude Code', null, 'Easy 0/20', ''],
      ],
    },
    basic: {
      note: 'Escape rate over the 20 single-room Basic levels, played by all 11 models.',
      rows: [
        ['GPT-6.2 Sol', 'Codex', 60, '12/20'],
        ['GPT-6.2 Astra', 'Codex', 60, '12/20'],
        ['Gemini 4 Neon', 'Claude Code', 60, '12/20'],
        ['Gemini 4 Argon', 'Claude Code', 30, '6/20'],
        ['Gemini 4 Hydrogen', 'Antigravity', 25, '5/20'],
        ['Claude Opus 5.5', 'Claude Code', 15, '3/20'],
        ['Kimi-K3.1-Pro', 'Claude Code', 5, '1/20'],
        ['DeepSeek-V4.1-Flash', 'Claude Code', 0, '0/20'],
        ['LongCat-2.5', 'Claude Code', 0, '0/20'],
        ['MiniMax-M3.1-Flash', 'Claude Code', 0, '0/20'],
        ['Qwen3.8-27B', 'Claude Code', 0, '0/20'],
      ],
    },
  };
  const rowsEl = $('#boardRows'), noteEl = $('#boardNote'), board = $('.board');
  let boardSeen = false, boardSet = 'main';
  function renderBoard(set) {
    boardSet = set;
    const d = BOARD[set];
    noteEl.textContent = d.note;
    $$('#boardSeg button').forEach(b => b.classList.toggle('is-active', b.dataset.set === set));
    const max = 100;
    rowsEl.innerHTML = d.rows.map(([m, h, v, frac, tiers], k) => `
      <li class="row ${v === null ? 'na' : ''}">
        <span class="rk">${String(k + 1).padStart(2, '0')}</span>
        <span class="nm">${m}</span>
        <span class="hs">${h}${tiers ? `<br>${tiers}` : ''}</span>
        <span class="tr"><i class="${v ? '' : 'zero'}" data-w="${v ? v / max * 100 : 0}" style="--d:${(k * 0.06).toFixed(2)}s"></i></span>
        <span class="sc">${v === null ? '—' : v + '%'}<small>${frac}</small></span>
      </li>`).join('');
    if (boardSeen) requestAnimationFrame(() => requestAnimationFrame(fillBars));
  }
  function fillBars() { $$('.tr i', rowsEl).forEach(i => { i.style.width = i.dataset.w + '%'; }); }
  $$('#boardSeg button').forEach(b => b.addEventListener('click', () => renderBoard(b.dataset.set)));
  renderBoard('main');
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !boardSeen) { boardSeen = true; setTimeout(fillBars, 250); } }), { threshold: 0.3 }).observe(board);

  /* ---------- bibtex ---------- */
  $('#copyBib').addEventListener('click', e => {
    navigator.clipboard.writeText($('#bibText').textContent).then(() => {
      e.target.textContent = 'Copied';
      setTimeout(() => (e.target.textContent = 'Copy'), 1600);
    });
  });
})();
