/* RoboEscape project page, following the Objev page (objev/static/objev.js). */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const inView = (el, fn, threshold = 0.3) =>
    new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { fn(); o.disconnect(); } }), { threshold }).observe(el);
  const visible = (el, fn, threshold = 0.25) =>
    new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold }).observe(el);

  /* ---------- page chrome ---------- */
  const nav = $('#nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), { passive: true });
  const links = $$('.nav nav a');
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => spy.observe($(a.getAttribute('href'))));
  // projects menu: opens on hover with a pointer, on click on touch screens, closes on a click outside or Escape
  const lab = $('#lab'), labBtn = $('button', lab);
  const setLab = on => { lab.classList.toggle('open', on); labBtn.setAttribute('aria-expanded', on); };
  const hover = matchMedia('(hover: hover)').matches;
  labBtn.onclick = e => { e.stopPropagation(); setLab(hover || !lab.classList.contains('open')); };
  if (hover) { lab.onmouseenter = () => setLab(true); lab.onmouseleave = () => setLab(false); }
  document.addEventListener('click', e => { if (!lab.contains(e.target)) setLab(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setLab(false); });
  $$('.reveal').forEach(el => inView(el, () => el.classList.add('in'), 0.12));
  $$('[data-count]').forEach(el => inView(el, () => {
    const to = +el.dataset.count, t0 = performance.now(), D = 1400;
    const step = now => { const f = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - f, 3); el.textContent = Math.round(to * e); if (f < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, 0.6));
  $('#copy').onclick = () => {
    navigator.clipboard.writeText($('#bib').firstChild.textContent.trim());
    $('#copy').textContent = 'COPIED'; setTimeout(() => { $('#copy').textContent = 'COPY'; }, 1600);
  };

  /* ---------- hero theatre: each tier's showcased level, played by every model that has it ---------- */
  const ROOMS = { basic: 'one-room', easy: 'three-room', medium: 'four-room', hard: 'four-room', pro: 'six-room' };
  const PLAN = { basic: 4, easy: 10, medium: 19, hard: 16, pro: 27 };
  const ORDER = ['pro', 'basic', 'easy', 'medium', 'hard'];
  const fmt = s => { s = Math.max(0, s); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
  const video = $('#epVideo'), epStage = $('#epStage'), playBtn = $('#epPlay'), quote = $('#epQuote'), callsEl = $('#epConsole');
  const epTabs = $$('#epTabs button'), verdict = $('#epVerdict'), modelsEl = $('#epModels');
  let EP = null, cur = null, lastIdx = -1, token = 0, onScreen = true, rate = 1;
  const actionCache = {};
  const rateBtns = $$('#epRate button');
  const showSpeed = () => { const x = cur.speed * rate; $('#epSpeed').textContent = `${x < 1 ? +x.toFixed(1) : Math.round(x)}× real time`; };

  async function play(tier, model) {
    const my = ++token;
    const level = EP[tier], m = level.models.find(x => x.id === (model || level.default));
    epTabs.forEach(b => b.classList.toggle('on', b.dataset.tier === tier));
    modelsEl.innerHTML = level.models.map(x =>
      `<button data-m="${x.id}" class="${x.solved ? 'ok' : 'no'}${x.id === m.id ? ' on' : ''}" title="${x.solved ? 'Escaped' : `Not escaped, ${x.progress}% progress`}"><i></i>${esc(x.name)}</button>`).join('');
    modelsEl.querySelectorAll('button').forEach(b => b.onclick = () => play(tier, b.dataset.m));
    cur = { tier, level: level.level, ...m, actions: [] };
    const total = m.map_w + 960;
    epStage.style.setProperty('--ar', (total / 720).toFixed(4));
    epStage.style.setProperty('--mapw', (m.map_w / total * 100).toFixed(2) + '%');
    $('#epTask').textContent = `${tier} level · ${level.level}`;
    showSpeed();
    $('#epCalls').textContent = `reference plan ${PLAN[tier]} steps`;
    verdict.classList.remove('on');
    verdict.classList.toggle('fail', !m.solved);
    $('#epVerdictText').textContent = m.solved ? 'Escaped, judged by the simulator'
      : `Not escaped. The attempt ended when ${m.ending}, at ${m.progress}% progress.`;
    lastIdx = -1; callsEl.innerHTML = '';
    actionCache[m.file] ||= fetch(`static/episodes/${m.file}.json`).then(r => r.json());
    video.classList.add('swap');
    const [actions] = await Promise.all([actionCache[m.file], wait(300)]);
    if (my !== token) return;
    cur.actions = actions;
    video.src = `static/episodes/${m.file}.mp4`;
    video.poster = `static/episodes/${m.file}.jpg`;
    video.defaultPlaybackRate = video.playbackRate = rate;
    video.classList.remove('swap');
    playBtn.classList.remove('paused');
    video.play().catch(() => {});
    quote.innerHTML = '';
    const caret = document.createElement('span'), text = document.createTextNode('');
    caret.className = 'caret';
    quote.append(text, caret);
    const name = `${ROOMS[tier]} ${tier[0].toUpperCase() + tier.slice(1)} level`;
    for (const ch of m.solved ? `${m.name} escapes a ${name}.` : `${m.name} does not escape this ${name}.`) {
      text.data += ch; await wait(reduced ? 0 : 22); if (my !== token) return;
    }
  }
  function findIdx(acts, t) {
    let lo = 0, hi = acts.length - 1, ans = 0;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (acts[m][0] <= t) { ans = m; lo = m + 1; } else hi = m - 1; }
    return ans;
  }
  function tick() {
    if (cur && cur.actions.length && video.duration) {
      const f = video.currentTime / video.duration, sim = video.currentTime * cur.speed;
      $('#epBar').style.width = `${f * 100}%`;
      $('#epTime').textContent = fmt(Math.min(sim, cur.sim_s));
      verdict.classList.toggle('on', f > 0.97);
      const i = findIdx(cur.actions, sim);
      if (i !== lastIdx) {
        lastIdx = i;
        const rows = [];
        for (let k = Math.max(0, i - 8); k <= i; k++) {
          const [t, fn, a] = cur.actions[k];
          rows.push(`<li class="${k === i ? 'cur' : ''}"><span class="t">${fmt(t)}</span><span class="f">${fn}</span>(${esc(a)})</li>`);
        }
        callsEl.innerHTML = rows.join('');
      }
    }
    requestAnimationFrame(tick);
  }
  epTabs.forEach(b => b.onclick = () => play(b.dataset.tier));
  rateBtns.forEach(b => b.onclick = () => {
    rate = +b.dataset.r;
    rateBtns.forEach(o => o.classList.toggle('on', o === b));
    video.defaultPlaybackRate = video.playbackRate = rate;
    if (cur) showSpeed();
  });
  playBtn.onclick = () => {
    if (video.paused) { video.play(); playBtn.classList.remove('paused'); }
    else { video.pause(); playBtn.classList.add('paused'); }
  };
  video.addEventListener('ended', async () => {
    const my = token;
    await wait(1500);
    while (!onScreen || document.hidden) { await wait(400); if (my !== token) return; }
    if (my === token) play(ORDER[(ORDER.indexOf(cur.tier) + 1) % ORDER.length]);
  });
  visible($('#theatre'), v => {
    onScreen = v;
    if (!cur) return;
    if (v && !playBtn.classList.contains('paused') && !video.ended) video.play().catch(() => {});
    if (!v) video.pause();
  });
  fetch('static/episodes.json').then(r => r.json()).then(j => { EP = j; play('pro'); requestAnimationFrame(tick); });

  /* ---------- robot embodiment ---------- */
  const PARTS = {
    arm: ['7-DoF Franka Panda', 'Relative 6-DoF end-effector control in the base frame, with a parallel-jaw gripper of 0 to 8 cm stroke.'],
    cams: ['Three onboard cameras', 'A left camera pitched 48° to frame the basket, a right camera with 60° vertical field of view, and a 75° palm camera.'],
    basket: ['Onboard carry basket', 'Holds up to three carried items at least 11 cm apart. Items dropped on the floor cannot be picked up again.'],
    base: ['Omron planar base', 'World X and Y translation with yaw, a force-limited velocity drive, brake hold, and a 20° tilt check.'],
  };
  const pins = $$('.robot-stage .pin'), specRows = $$('.spec');
  function setPart(id) {
    pins.forEach(p => p.classList.toggle('hot', p.dataset.part === id));
    specRows.forEach(r => r.classList.toggle('hot', r.dataset.part === id));
    $('#robotTitle').textContent = PARTS[id][0];
    $('#robotText').textContent = PARTS[id][1];
  }
  [...pins, ...specRows].forEach(el => { el.onmouseenter = () => setPart(el.dataset.part); el.onclick = () => setPart(el.dataset.part); });
  setPart('arm');

  const TOOLS = [
    { id: 'observe', sig: 'observe() → cameras.jpg + proprioception',
      desc: 'Returns the three camera views, the 7 arm joint angles and velocities, finger width, gripper pose in the base frame, planar base pose, and anonymous basket item IDs.',
      code: '→ { gripper_width_m: 0.080, basket_contents: ["item_1", "item_2"], base_pose_reset_xy_yaw: [2.14, -1.08, 1.57] }' },
    { id: 'base', sig: 'base(linear, lateral, angular, seconds)',
      desc: 'Drives the planar base with forward, lateral, and yaw velocities for the given duration, and stops early when monitored contact penetration exceeds 2 mm.',
      code: 'base(linear=0.30, lateral=0.0, angular=0.45, seconds=2.0)' },
    { id: 'arm', sig: 'arm(delta_m, rotation_rad, seconds)',
      desc: 'Moves the end-effector by a relative translation and rotation in the base frame. A contact guard interrupts it beyond 2 mm penetration and reports the partial motion.',
      code: 'arm(delta_m=[0.18, 0.0, -0.12], rotation_rad=[0.0, -0.93, 0.0], seconds=2.0)' },
    { id: 'gripper', sig: 'gripper(width)',
      desc: 'Sets the finger opening between 0.00 m (closed) and 0.08 m (open) to grasp cards, tools, or levers, or to release items into the basket.',
      code: 'gripper(width=0.0)   # close around the access card' },
    { id: 'wait', sig: 'wait(seconds)',
      desc: 'Advances the simulation while the base and arm hold still, for example while a door finishes swinging open.',
      code: 'wait(seconds=2.0)' },
    { id: 'finish', sig: 'finish()',
      desc: 'Ends the episode. Success is decided by the simulator: the whole base outside, the exit button pressed, valid transitions, and tilt at most 20°.',
      code: 'finish()   # verdict.json: { solved: true, max_tilt_deg: 0.0 }' },
    { id: 'shell', sig: 'shell(cmd) · sandboxed workspace', shell: true,
      desc: 'A sandboxed shell with its own call counter. Agents keep notes across context compaction and crop or zoom camera images in Python to read small clues.',
      code: 'python3 -c "from PIL import Image; Image.open(\'observations/obs-042/cameras.jpg\').crop((960,0,1440,360)).save(\'wrist.png\')"' },
  ];
  const toolPills = $('#toolPills'), toolDetail = $('#toolDetail');
  function setTool(id) {
    const t = TOOLS.find(x => x.id === id);
    $$('button', toolPills).forEach(b => b.classList.toggle('on', b.dataset.tool === id));
    toolDetail.innerHTML = `<div class="tool-sig">${esc(t.sig)}</div><p class="tool-desc">${esc(t.desc)}</p><pre class="tool-code">${esc(t.code)}</pre>`;
  }
  TOOLS.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tool = t.id;
    if (t.shell) b.className = 'shell';
    b.textContent = t.shell ? '+ shell' : `${t.id}()`;
    b.onclick = () => setTool(t.id);
    toolPills.appendChild(b);
  });
  setTool('observe');

  /* ---------- mechanisms ---------- */
  const MECH = [
    ['Operate', 'buttons, levers, dials', [[1, 'Button'], [2, 'Lever'], [3, 'Crank'], [4, 'Dial'], [5, 'Drum'], [6, 'Valve'], [7, 'Slider'], [8, 'Drawer'], [9, 'Locker'], [10, 'Pressure plate']]],
    ['Read', 'clues and keypads', [[11, 'Clock'], [12, 'Gauge'], [13, 'Picture'], [14, 'Display'], [15, 'Radio'], [21, 'Reader'], [22, 'Keypad'], [23, 'Letter keypad'], [24, 'Colour keypad'], [25, 'Symbol keypad']]],
    ['Carry', 'items to insert', [[16, 'Socket'], [17, 'Gear post'], [18, 'Access card'], [19, 'Magnet'], [20, 'UV lamp'], [26, 'Gear'], [27, 'Screwdriver'], [28, 'Can'], [29, 'Battery'], [30, 'Slide']]],
  ];
  const mechTabs = $('#mechTabs'), mechGrid = $('#mechGrid');
  MECH.forEach(([name, note, items], k) => {
    const b = document.createElement('button');
    b.innerHTML = `${name}<small>${note}</small>`;
    b.onclick = () => {
      $$('button', mechTabs).forEach(x => x.classList.toggle('on', x === b));
      mechGrid.innerHTML = items.map(([i, l]) => `<figure class="tile"><img src="static/mech/${String(i).padStart(2, '0')}.jpg" alt="${l}" loading="lazy"><figcaption>${l}</figcaption></figure>`).join('');
    };
    mechTabs.appendChild(b);
    if (k === 0) b.onclick();
  });

  /* ---------- method: the Hard showcase level built step by step ----------
     rooms are laid out as a strip from Start to Exit; mechanisms sit as photo tiles in the room where the plan
     operates them, and a lock that opens a door is tied to that door */
  const DUR = [7000, 10500, 9500, 10500];
  const steps = $$('#steps .step'), mSvg = $('#mSvg'), mChips = $('#mChips');
  const ATOM_TILES = [[2, 'Lever'], [8, 'Drawer'], [11, 'Clock'], [13, 'Picture'], [22, 'Keypad'], [16, 'Socket'], [4, 'Dial'], [21, 'Reader'], [10, 'Plate']];
  const SWATCH = { 黄: '#e8c33a', 黑: '#2b2930', 青: '#3fb6b2', 紫: '#8a5cc7', 粉: '#ee8fb5', 橙: '#ee8a3c', 绿: '#3e9e5e', 红: '#d64545', 白: '#f2f2f2', 蓝: '#3d6fd6' };
  const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg>';
  const VW = 1000, VH = 540, GAP = 44, RY = 96, RH = 372, TR = 25;
  let M = null, L = null, stepCur = 0, stepTimer = null, stepLive = false;

  const add = (parent, tag, attrs, text) => { const e = svgEl(tag, attrs, text); parent.appendChild(e); return e; };
  const anim = (e, name, at, dur = 0.5, ease = 'var(--ease)') => { e.style.animation = `${name} ${dur}s ${ease} ${at}s both`; return e; };

  function layout(d) {
    const startId = d.roomBoxes.find(r => r.label === 'Start').id;
    const ids = [...new Set([startId, ...d.walk.map(w => w.room)])], n = ids.length, CW = (VW - GAP * (n - 1)) / n;
    const rooms = ids.map((id, i) => ({ id, box: d.roomBoxes.find(r => r.id === id), x: i * (CW + GAP), w: CW, label: i === 0 ? 'Start' : i === n - 1 ? 'Exit' : `Room ${i + 1}` }));
    const ri = Object.fromEntries(ids.map((id, i) => [id, i]));
    // where each plan step is operated, and which lock opens each door (the last lock before the move through it)
    const stepRoom = {}, doors = [];
    let lastLock = null;
    d.walk.forEach(w => {
      if (w.step) { stepRoom[w.step] = w.room; if (d.nodes.find(n => n.step === w.step).kind === 'lock') lastLock = w.step; }
      if (w.type === 'move' && ri[w.room] > doors.length) {
        const ow = d.oneway.find(o => Math.hypot((o.from[0] + o.to[0]) / 2 - w.via[0], (o.from[1] + o.to[1]) / 2 - w.via[1]) < 40);
        doors.push({ x: rooms[doors.length].x + CW + GAP / 2, y: RY + RH / 2, kind: ow ? (ow.trap ? 'trap' : 'oneway') : 'lock', opener: lastLock });
      }
    });
    const tiles = {};
    rooms.forEach(r => {
      const here = [...d.nodes.filter(n => n.step && stepRoom[n.step] === r.id).sort((a, b) => a.step - b.step),
                    ...d.nodes.filter(n => !n.step && n.room === r.id)];
      here.forEach((n, k) => {
        const single = here.length === 1;
        tiles[n.id] = { n, x: single ? r.x + CW / 2 : r.x + CW / 2 + (k % 2 ? 36 : -36), y: RY + 96 + Math.floor(k / 2) * 86 };
      });
    });
    const byStep = Object.fromEntries(Object.values(tiles).filter(t => t.n.step).map(t => [t.n.step, t]));
    // the plan as a route: tiles in order, through door centres between rooms
    const route = [[rooms[0].x + CW / 2, RY + RH - 40]], hit = {};
    let cur = ids[0];
    d.walk.forEach(w => {
      if (w.type === 'move') {
        const a = ri[cur], b = ri[w.room], door = doors[Math.min(a, b)];
        route.push([door.x, door.y], [rooms[b].x + CW / 2, RY + RH - 40]);
        cur = w.room;
      } else if (w.step) { route.push([byStep[w.step].x, byStep[w.step].y]); hit[w.step] = route.length - 1; }
    });
    return { rooms, doors, tiles, byStep, ri, stepRoom, CW, pts: route, hit, route: 'M' + route.map(p => p.map(v => v.toFixed(1)).join(',')).join(' L'), end: route.at(-1) };
  }

  // timing along the route: constant speed between points, a pause at every mechanism the plan operates
  function schedule(move, dwell) {
    const { pts, hit } = L, at = Object.fromEntries(Object.entries(hit).map(([s, i]) => [i, +s]));
    let len = 0;
    const cum = pts.map((p, i) => (len += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
    const times = [0], points = [0], arrive = {};
    pts.forEach((p, i) => {
      if (!i) return;
      const t = times.at(-1) + (cum[i] - cum[i - 1]) / len * move;
      times.push(t); points.push(cum[i] / len);
      if (at[i]) { arrive[at[i]] = t; times.push(t + dwell); points.push(cum[i] / len); }
    });
    const T = times.at(-1);
    return { T, arrive, keyTimes: times.map(t => (t / T).toFixed(4)).join(';'), keyPoints: points.map(f => f.toFixed(4)).join(';') };
  }

  function defs() {
    const d = add(mSvg, 'defs');
    [['ms-a', 'rgba(29,27,33,.45)', 12], ['ms-a-ok', '#1baf7a', 12], ['ms-a-ow', '#eda100', 20], ['ms-a-trap', '#d63384', 20]].forEach(([id, col, s]) => {
      const m = add(d, 'marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: s, markerHeight: s, markerUnits: 'userSpaceOnUse', orient: 'auto' });
      add(m, 'path', { d: 'M1,1.6 L9.5,5 L1,8.4 L3,5 z', fill: col });
    });
  }

  function drawRooms(g, at, dressed) {
    L.rooms.forEach((r, i) => {
      const card = add(g, 'g', { class: 'c' });
      add(card, 'rect', { class: 'ms-room', x: r.x, y: RY, width: r.w, height: RH, rx: 14 });
      if (dressed !== undefined) {
        const b = r.box, crop = add(card, 'svg', { x: r.x, y: RY, width: r.w, height: RH, viewBox: `${b.x} ${b.y} ${b.w} ${b.h}`, preserveAspectRatio: 'xMidYMid slice' });
        add(crop, 'image', { href: `static/levels/${M.tier}.jpg`, x: 0, y: 0, width: M.w, height: M.h });
        add(card, 'rect', { class: 'ms-room-rim', x: r.x, y: RY, width: r.w, height: RH, rx: 14 });
        if (dressed) anim(crop, 'ms-in', dressed, 1.2);
      }
      add(card, 'text', { class: 'ms-rlabel', x: r.x + r.w / 2, y: RY - 18 }, r.label);
      if (at !== undefined) anim(card, 'ms-slide', at + i * 0.35, 0.6);
    });
  }
  function drawDoors(g, at) {
    L.doors.forEach((d, i) => {
      const e = add(g, 'g', { class: `ms-door ${d.kind}` });
      add(e, 'rect', { x: d.x - 7, y: d.y - 34, width: 14, height: 68, rx: 4 });
      if (d.kind !== 'lock') add(e, 'line', { x1: d.x - 17, y1: d.y + 52, x2: d.x + 13, y2: d.y + 52, 'marker-end': `url(#${d.kind === 'trap' ? 'ms-a-trap' : 'ms-a-ow'})` });
      if (at !== undefined) anim(e, 'ms-in', at + (i + 1) * 0.35 + 0.2);
      d.el = e;
    });
  }
  // a door slides open once the lock tied to it has been operated
  const openDoors = when => L.doors.forEach(d => { const slab = $('rect', d.el); slab.classList.add('c'); anim(slab, 'ms-open', when(d.opener) + 0.15, 0.5); });
  function codeCells(g, t, at) {
    const s = t.n.info.content || t.n.info.code;
    if (!s) return;
    const chars = [...s], cw = 15, x0 = t.x - chars.length * cw / 2, y = t.y + TR + 17;
    const row = add(g, 'g', { class: 'ms-code' });
    chars.forEach((ch, i) => {
      const x = x0 + i * cw;
      if (SWATCH[ch]) add(row, 'rect', { x: x + 1.5, y: y - 6, width: 12, height: 12, rx: 3, fill: SWATCH[ch] });
      else if (ch === '_') add(row, 'rect', { class: 'ms-slot', x: x + 1.5, y: y - 6, width: 12, height: 12, rx: 3 });
      else add(row, 'text', { x: x + cw / 2, y }, ch);
    });
    if (at !== undefined) anim(row, 'ms-in', at);
  }
  function drawTile(g, t) {
    const { n } = t, col = n.step ? M.colors[n.kind] : '#9a958d';
    const p = add(g, 'g', { transform: `translate(${t.x},${t.y})` });
    const tile = add(p, 'g', { class: `c ms-tile${n.step ? '' : ' decoy'}` });
    add(tile, 'clipPath', { id: `ms-c-${n.id}` }).appendChild(svgEl('circle', { r: TR }));
    add(tile, 'circle', { r: TR, fill: '#2b2930' });
    add(tile, 'image', { href: `static/${n.thumb}`, x: -TR, y: -TR, width: TR * 2, height: TR * 2, 'clip-path': `url(#ms-c-${n.id})`, preserveAspectRatio: 'xMidYMid slice' });
    add(tile, 'circle', { r: TR, class: 'ms-tile-rim', stroke: col });
    const badge = add(tile, 'g', { transform: `translate(${TR - 4},${-TR + 4})` });
    add(badge, 'circle', { r: 11, fill: col, class: 'ms-badge' });
    add(badge, 'text', { class: 'ms-num' }, n.step || '×');
    return { p, tile };
  }
  function bend(a, b, r = TR + 5) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    const s = [a[0] + ux * r, a[1] + uy * r], e = [b[0] - ux * (r + 2), b[1] - uy * (r + 2)];
    const bow = Math.abs(dx) < 4 ? 22 : 0, cx = (s[0] + e[0]) / 2 - bow, cy = (s[1] + e[1]) / 2;
    return `M${s[0].toFixed(1)},${s[1].toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${e[0].toFixed(1)},${e[1].toFixed(1)}`;
  }
  // dependencies inside a room as arrows; a lock that opens a door is tied to that door instead
  function drawLinks(g, at) {
    const out = [];
    M.graph.edges.forEach(([a, b]) => {
      if (L.stepRoom[a] !== L.stepRoom[b]) return;
      const e = add(g, 'path', { class: 'ms-edge', d: bend([L.byStep[a].x, L.byStep[a].y], [L.byStep[b].x, L.byStep[b].y]), 'marker-end': 'url(#ms-a)', pathLength: 1 });
      if (at) anim(e, 'ms-draw', at(a), 0.45);
      out.push([a, b, e]);
    });
    L.doors.forEach(d => {
      const t = L.byStep[d.opener];
      const e = add(g, 'path', { class: 'ms-tie', d: `M${t.x + TR + 3},${t.y} C${d.x - 10},${t.y} ${d.x - 30},${d.y - 40} ${d.x - 9},${d.y - 26}`, pathLength: 1 });
      if (at) anim(e, 'ms-draw', at(d.opener) + 0.2, 0.45);
      out.push([d.opener, null, e]);
    });
    return out;
  }
  function mover(g, cls, path, at, dur, end, sched) {
    const m = add(g, 'g', { class: cls });
    if (reduced) m.setAttribute('transform', `translate(${end[0]},${end[1]})`);
    else add(m, 'animateMotion', { path, begin: `${at}s`, dur: `${sched ? sched.T : dur}s`, fill: 'freeze', rotate: 'auto',
      ...(sched ? { calcMode: 'linear', keyTimes: sched.keyTimes, keyPoints: sched.keyPoints } : {}) });
    anim(m, 'ms-in', at, 0.3);
    return m;
  }
  // a top-down mobile manipulator facing +x: base, arm mount, arm and gripper
  function robot(g, ghost) {
    const r = add(g, 'g', { class: ghost ? 'ms-robot ghost' : 'ms-robot', transform: 'scale(1.35)' });
    add(r, 'rect', { class: 'base', x: -16, y: -14, width: 32, height: 28, rx: 8 });
    add(r, 'circle', { class: 'mount', cx: 1, cy: 0, r: 6 });
    add(r, 'path', { class: 'arm', d: 'M1,0 L22,0 M22,-6 L22,6 M22,-6 L28,-6 M22,6 L28,6' });
    return r;
  }
  const planTiles = () => Object.values(L.tiles).filter(t => t.n.step).sort((a, b) => a.n.step - b.n.step);
  const decoyTiles = () => Object.values(L.tiles).filter(t => !t.n.step);

  const SCENES = [
    // 1 atoms: a symbolic rule paired with a physical template, and the bridge that reads motion as facts
    g => {
      const T = 118, G = 16, x0 = 20, y0 = 34;
      ATOM_TILES.forEach(([i, name], k) => {
        const x = x0 + (k % 3) * (T + G), y = y0 + Math.floor(k / 3) * (T + G + 22);
        const tile = add(g, 'g', { class: 'c' });
        add(tile, 'clipPath', { id: `ms-t${k}` }).appendChild(svgEl('rect', { x, y, width: T, height: T, rx: 14 }));
        add(tile, 'image', { href: `static/mech/${String(i).padStart(2, '0')}.jpg`, x, y, width: T, height: T, 'clip-path': `url(#ms-t${k})`, preserveAspectRatio: 'xMidYMid slice' });
        add(tile, 'text', { class: 'ms-cap', x: x + T / 2, y: y + T + 19 }, name);
        anim(tile, 'ms-pop', 0.2 + k * 0.07, 0.55);
        if (name === 'Keypad') {
          anim(add(g, 'rect', { class: 'ms-ring', x: x - 5, y: y - 5, width: T + 10, height: T + 10, rx: 18 }), 'ms-in', 1.4, 0.4);
          anim(add(g, 'path', { class: 'ms-link', d: `M${x + T + 6},${y + T / 2} C${x + T + 50},${y + T / 2} 470,270 508,270`, pathLength: 1 }), 'ms-draw', 1.6, 0.5);
        }
      });
      const card = add(g, 'rect', { class: 'ms-card', x: 508, y: 70, width: 472, height: 400, rx: 16 });
      anim(card, 'ms-in', 1.8, 0.4);
      const line = (x, y, txt, cls, at) => anim(add(g, 'text', { class: cls, x, y }, txt), 'ms-rise', at, 0.45);
      line(542, 130, 'keypad_open(door, code)', 'ms-sig', 2.0);
      line(542, 188, 'pre', 'ms-key-pre', 2.4); line(602, 188, 'locked(door)', 'ms-fact', 2.4);
      line(602, 222, 'exposed(code)', 'ms-fact', 2.6);
      line(542, 270, 'add', 'ms-key-add', 2.9); line(602, 270, 'open(door)', 'ms-fact', 2.9);
      add(g, 'line', { class: 'ms-sep', x1: 542, x2: 946, y1: 314, y2: 314 });
      line(542, 352, 'BRIDGE', 'ms-mini', 3.3);
      ['2', '1', '9'].forEach((k, i) => {
        const key = add(g, 'g', { class: 'c' });
        const r = add(key, 'rect', { class: 'ms-pad', x: 542 + i * 50, y: 378, width: 40, height: 40, rx: 8 });
        add(key, 'text', { class: 'ms-padn', x: 562 + i * 50, y: 398 }, k);
        anim(key, 'ms-pop', 3.4 + i * 0.1, 0.4);
        anim(r, 'ms-press', 3.9 + i * 0.4, 0.4, 'ease-out');
      });
      anim(add(g, 'path', { class: 'ms-link', d: 'M700,398 L756,398', pathLength: 1, 'marker-end': 'url(#ms-a)' }), 'ms-draw', 5.2, 0.35);
      const fact = add(g, 'g', { class: 'c' });
      add(fact, 'rect', { class: 'ms-fact-chip', x: 772, y: 378, width: 140, height: 40, rx: 20 });
      add(fact, 'text', { class: 'ms-fact-ok', x: 842, y: 398 }, 'open(door)');
      anim(fact, 'ms-pop', 5.5, 0.5);
      return [['52 atoms in 15 families', 0.8], ['Motion measured into facts', 5.8]];
    },
    // 2 backward generation: rooms grow from the start, then locks are chained back from the exit
    g => {
      drawRooms(add(g, 'g'), 0.2);
      drawDoors(add(g, 'g'), 0.2);
      const P = planTiles(), T0 = 2.4, DT = 0.55, at = s => T0 + (P.length - s) * DT;
      drawLinks(add(g, 'g'), a => at(a) + 0.3);
      const gt = add(g, 'g'), gl = add(g, 'g');
      P.forEach(t => { anim(drawTile(gt, t).tile, 'ms-pop', at(t.n.step), 0.45); codeCells(gl, t, at(t.n.step) + 0.3); });
      L.doors.forEach(d => anim(add(g, 'circle', { class: 'ms-lockdot c', cx: d.x, cy: d.y, r: 5 }), 'ms-pop', at(d.opener) + 0.55, 0.35));
      const tD = T0 + P.length * DT + 0.2;
      decoyTiles().forEach((t, j) => anim(drawTile(gt, t).tile, 'ms-pop', tD + j * 0.1, 0.4));
      return [[`${M.rooms} rooms grown from Start`, 1.8], [`${P.length} atoms chained back from Exit`, tD - 0.2], [`${decoyTiles().length} decoys`, tD + 0.6]];
    },
    // 3 checks and staging: solver, trap test, clue review, then every room is dressed
    g => {
      drawRooms(add(g, 'g'), undefined, 7.2);
      drawDoors(add(g, 'g'));
      const sched = schedule(2.6, 0.08), at = s => 0.5 + sched.arrive[s];
      openDoors(at);
      const links = drawLinks(add(g, 'g'));
      links.forEach(([a, b, e]) => {
        const ok = add(e.parentNode, 'path', { class: `${e.getAttribute('class')} ok`, d: e.getAttribute('d'), pathLength: 1, ...(b ? { 'marker-end': 'url(#ms-a-ok)' } : {}) });
        anim(ok, 'ms-draw', at(b || a) + (b ? -0.1 : 0.1), 0.3);
      });
      const gt = add(g, 'g'), gl = add(g, 'g');
      Object.values(L.tiles).forEach(t => {
        const { p } = drawTile(gt, t);
        if (!t.n.step) return;
        anim(add(p, 'circle', { r: TR + 6, class: 'ms-okring c' }), 'ms-pop', at(t.n.step), 0.35);
        if (t.n.kind === 'clue') anim(add(p, 'circle', { r: TR, class: 'ms-pulse c' }), 'ms-ring', 6.1 + t.n.step * 0.05, 0.9, 'ease-out');
        codeCells(gl, t);
      });
      $$('.ms-code', gl).forEach(c => anim(c, 'ms-out', 7.2, 0.8, 'ease'));
      const solver = mover(g, 'ms-solver', L.route, 0.5, 0, L.end, sched);
      robot(solver, true);
      solver.style.animation = `ms-in .3s ease .5s both, ms-out .4s ease ${0.6 + sched.T}s forwards`;
      const k = L.doors.findIndex(d => d.kind === 'trap');
      if (k >= 0) {
        const a = L.rooms[k], b = L.rooms[k + 1], d = L.doors[k];
        const flash = add(g, 'rect', { class: 'ms-flash', x: b.x, y: RY, width: b.w, height: RH, rx: 14 });
        flash.style.animation = 'ms-flash 1.4s ease 5.2s both, ms-out .6s ease 6.8s forwards';
        const ghost = mover(g, 'ms-ghost', `M${a.x + a.w / 2},${RY + RH - 40} L${d.x},${d.y} L${b.x + b.w / 2},${RY + RH - 40}`, 4.1, 1.1, [b.x + b.w / 2, RY + RH - 40]);
        add(ghost, 'circle', { r: 13 });
        anim(add(ghost, 'text', { class: 'ms-num big' }, '×'), 'ms-in', 5.2, 0.2);
        ghost.style.animation = 'ms-in .3s ease 4.1s both, ms-out .5s ease 6.8s forwards';
      }
      return [[`Solver · ${M.walk.length}-step plan`, 0.6 + sched.T], ['Trap test', 5.6], ['Clue review', 6.6], ['Staging', 7.8]];
    },
    // 4 physical admission: the reference controller drives the robot through the plan in Isaac Sim
    g => {
      drawRooms(add(g, 'g'), undefined, 0);
      drawDoors(add(g, 'g'));
      const t0 = 0.4, sched = schedule(3.8, 0.28), at = s => t0 + sched.arrive[s], end = t0 + sched.T;
      openDoors(at);
      const trail = add(g, 'path', { class: 'ms-trail', d: L.route, pathLength: 1, 'stroke-dashoffset': reduced ? 0 : 1 });
      if (!reduced) add(trail, 'animate', { attributeName: 'stroke-dashoffset', begin: `${t0}s`, dur: `${sched.T}s`, fill: 'freeze', calcMode: 'linear',
        keyTimes: sched.keyTimes, values: sched.keyPoints.split(';').map(f => (1 - f).toFixed(4)).join(';') });
      const gt = add(g, 'g');
      Object.values(L.tiles).forEach(t => {
        const { p } = drawTile(gt, t);
        if (!t.n.step) return;
        anim(add(p, 'circle', { r: TR, class: 'ms-pulse op c' }), 'ms-ring', at(t.n.step), 0.7, 'ease-out');
        anim(add(p, 'circle', { r: TR + 6, class: 'ms-okring c' }), 'ms-pop', at(t.n.step) + 0.2, 0.35);
      });
      robot(mover(g, 'ms-bot', L.route, t0, 0, L.end, sched));
      const exit = L.rooms.at(-1), iw = exit.w - 20, ih = iw * 0.75, ix = exit.x + 10, iy = RY + RH - ih - 10;
      const inset = add(g, 'g', { class: 'c' });
      add(inset, 'clipPath', { id: 'ms-inset' }).appendChild(svgEl('rect', { x: ix, y: iy, width: iw, height: ih, rx: 10 }));
      add(inset, 'image', { href: 'static/robot/exit-wrist.jpg', x: ix, y: iy, width: iw, height: ih, 'clip-path': 'url(#ms-inset)', preserveAspectRatio: 'xMidYMid slice' });
      add(inset, 'rect', { class: 'ms-inset-rim', x: ix, y: iy, width: iw, height: ih, rx: 10 });
      anim(inset, 'ms-pop', end + 0.3, 0.6);
      return [['Escaped in Isaac Sim', end + 0.4], ['Penetration < 5 mm', end + 0.9], ['Gaps ≤ 2 mm', end + 1.3], ['Admitted', end + 1.9, true]];
    },
  ];

  function go(i) {
    stepCur = i; clearTimeout(stepTimer);
    steps.forEach((b, k) => {
      b.classList.toggle('on', k === i); b.style.setProperty('--dur', `${DUR[k]}ms`);
      const p = $('.prog', b); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
    });
    $('#figTitle').textContent = `Step ${i + 1} · ${$('h3', steps[i]).textContent}`;
    if (M) {
      mSvg.replaceChildren();
      defs();
      const chips = SCENES[i](add(mSvg, 'g'));
      mSvg.setCurrentTime(0);
      mChips.innerHTML = chips.map(([t, at, final]) => `<span class="ms-chip${final ? ' final' : ''}" style="animation-delay:${at}s">${CHECK}${t}</span>`).join('');
    }
    if (stepLive) stepTimer = setTimeout(() => go((i + 1) % steps.length), DUR[i]);
  }
  steps.forEach((b, k) => b.onclick = () => go(k));
  visible($('#canvas'), v => { const was = stepLive; stepLive = v; if (v && !was) go(stepCur); if (!v) clearTimeout(stepTimer); }, 0.35);
  mSvg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  fetch('static/levels/hard.json').then(r => r.json()).then(d => { M = d; L = layout(d); go(stepCur); });

  /* ---------- interactive level atlas ---------- */
  const TIERS = [
    { id: 'basic', name: 'Basic', sub: '1 room',
      m: [['1', 'room'], ['3', 'mechanisms'], ['4', 'plan steps'], ['0', 'decoys']] },
    { id: 'easy', name: 'Easy', sub: '3 rooms',
      m: [['3', 'rooms'], ['13.3', 'mean steps'], ['6.8', 'mechanisms'], ['1.6', 'mean decoys']] },
    { id: 'medium', name: 'Medium', sub: '4 rooms',
      m: [['4', 'rooms'], ['16.6', 'mean steps'], ['8.9', 'mechanisms'], ['1.9 / 0.8', 'split / 1-way']] },
    { id: 'hard', name: 'Hard', sub: '4 rooms',
      m: [['4', 'rooms'], ['17.0', 'mean steps'], ['10.3', 'mechanisms'], ['3.1 / 2.0', 'split / 1-way']] },
    { id: 'pro', name: 'Pro', sub: '6–12 rooms',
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
    b.innerHTML = `${t.name}<small>${t.sub}</small>`;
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

  /* layered layout: each step one column right of the latest prerequisite it needs, prerequisites pulled
     right next to the step they feed, rows ordered by the mean row of their neighbours to avoid crossings */
  function dagLayout(edges, steps) {
    const W = 380, pad = 22, DY = 42, preds = {}, succs = {}, col = {};
    steps.forEach(s => { preds[s] = []; succs[s] = []; });
    edges.forEach(([a, b]) => { preds[b].push(a); succs[a].push(b); });
    const topo = [...steps].sort((a, b) => a - b);
    topo.forEach(s => { col[s] = Math.max(-1, ...preds[s].map(p => col[p])) + 1; });
    [...topo].reverse().forEach(s => { if (succs[s].length) col[s] = Math.min(...succs[s].map(c => col[c])) - 1; });
    const cols = [];
    topo.forEach(s => (cols[col[s]] ||= []).push(s));
    const row = {};
    const place = () => cols.forEach(c => c.forEach((s, i) => { row[s] = i - (c.length - 1) / 2; }));
    const mean = (s, nb) => nb[s].length ? nb[s].reduce((t, x) => t + row[x], 0) / nb[s].length : row[s];
    place();
    for (let it = 0; it < 4; it++) {
      cols.forEach(c => c.sort((a, b) => mean(a, preds) - mean(b, preds))); place();
      [...cols].reverse().forEach(c => c.sort((a, b) => mean(a, succs) - mean(b, succs))); place();
    }
    const dx = Math.min(58, (W - pad * 2) / Math.max(cols.length - 1, 1));
    const rows = Math.max(...cols.map(c => c.length)), H = pad * 2 + (rows - 1) * DY;
    const x0 = (W - dx * (cols.length - 1)) / 2;
    dagSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const pos = {};
    steps.forEach(s => { pos[s] = [x0 + col[s] * dx, H / 2 + row[s] * DY]; });
    return pos;
  }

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

  const DOOR_MSG = [{ trap: false, tag: 'One-way door', title: 'One-way door', text: 'Latches shut after the robot passes through. Can only be opened from the entrance side.' },
    { trap: true, tag: 'Trap door', title: 'Irreversible trap door', text: 'A one-way door on the exit path: crossing it before collecting prerequisites in earlier rooms strands the robot permanently.' }];

  /* the inspector sits above the graph: keep it at its tallest content so hovering a node never moves the graph */
  let fitWidth = 0;
  function fitInspector() {
    fitWidth = inspector.clientWidth;
    inspector.style.minHeight = '';
    let h = 0;
    const measure = () => { h = Math.max(h, inspector.offsetHeight); };
    renderInspector(null); measure();
    A.data.nodes.forEach(n => { renderInspector(n); measure(); });
    if (A.data.oneway.length) DOOR_MSG.forEach(m => { renderInspector(null, m); measure(); });
    inspector.style.minHeight = h + 'px';
    syncAtlas();
  }
  new ResizeObserver(() => { if (A.data && inspector.clientWidth !== fitWidth) fitInspector(); }).observe(inspector);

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
    [['arr-ow', '#eda100'], ['arr-trap', '#d63384'], ['arr-link', '#a796ff'], ['arr-dag', '#8c8a82'], ['arr-dag-hi', '#6a5cae'], ['arr-dag-done', '#1baf7a']].forEach(([id, col]) => {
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
        stroke: '#a796ff', 'stroke-width': 2.5, 'marker-end': 'url(#arr-link)', opacity: 0,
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
      const msg = DOOR_MSG[ow.trap ? 1 : 0];
      g.addEventListener('mouseenter', () => renderInspector(null, msg));
      g.addEventListener('mouseleave', () => syncAtlas());
      g.addEventListener('click', () => renderInspector(null, msg));
      gOw.appendChild(g);
    });
    mapSvg.appendChild(gOw);

    // robot puck
    const gRobot = svgEl('g', { class: 'm-robot', id: 'mRobot', transform: `translate(${d.start[0]},${d.start[1]})`, opacity: 0 });
    gRobot.appendChild(svgEl('circle', { class: 'r-pulse', r: 15 }));
    gRobot.appendChild(svgEl('circle', { r: 11, fill: '#a796ff', stroke: '#131218', 'stroke-width': 2.5 }));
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
      spot.appendChild(svgEl('circle', { class: 'm-hit', r: R + 4 }));
      spot.appendChild(pin);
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
    const gpos = dagLayout(d.graph.edges, d.nodes.filter(n => n.step).map(n => n.step));
    const dDefs = svgEl('defs');
    [['d-arr', 'rgba(29,27,33,.38)'], ['d-arr-hi', '#6a5cae'], ['d-arr-done', '#1baf7a']].forEach(([id, col]) => {
      // fixed size in graph units (not scaled by stroke width); the tip sits 4 units past the line end
      const m = svgEl('marker', { id, viewBox: '0 0 10 10', refX: 3.8, refY: 5, markerWidth: 7, markerHeight: 7, markerUnits: 'userSpaceOnUse', orient: 'auto' });
      m.appendChild(svgEl('path', { d: 'M1,1.6 L9.5,5 L1,8.4 L3,5 z', fill: col }));
      dDefs.appendChild(m);
    });
    dagSvg.appendChild(dDefs);

    const dR = 11.5;
    d.graph.edges.forEach(([a, b]) => {
      const p1 = gpos[a], p2 = gpos[b];
      if (!p1 || !p2) return;
      // leave and enter each circle radially, on the side facing the other node, so edges converging on one
      // node arrive at different points of its rim with their heads pointing at its centre
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1], k = Math.max(10, dx * 0.45);
      const clamp = v => Math.max(-0.8, Math.min(0.8, v));
      const out = clamp(Math.atan2(dy, dx)), inn = clamp(Math.atan2(-dy, dx));
      const ux = Math.cos(out), uy = Math.sin(out), vx = -Math.cos(inn), vy = Math.sin(inn);
      const sx = p1[0] + ux * (dR + 2), sy = p1[1] + uy * (dR + 2);
      const ex = p2[0] + vx * (dR + 6), ey = p2[1] + vy * (dR + 6);
      const f = n => n.toFixed(1);
      dagSvg.appendChild(svgEl('path', {
        class: 'd-edge', 'data-from': a, 'data-to': b,
        d: `M${f(sx)},${f(sy)} C${f(sx + ux * k)},${f(sy + uy * k)} ${f(ex + vx * k)},${f(ey + vy * k)} ${f(ex)},${f(ey)}`,
        'marker-end': 'url(#d-arr)',
      }));
    });
    d.nodes.filter(n => n.step).forEach(n => {
      const p = gpos[n.step];
      if (!p) return;
      const g = svgEl('g', { class: 'd-node', 'data-id': n.id, 'data-step': n.step, transform: `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})` });
      g.appendChild(svgEl('circle', { class: 'd-hit', r: dR + 3 }));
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
    fitInspector();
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
    $$('button', tn).forEach((b, i) => b.classList.toggle('on', i === k));
    tf.innerHTML = t.m.map(([n, l]) => `<div class="tm"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');
    mapSvg.classList.add('is-swapping');
    const done = data => { buildAtlas(data); requestAnimationFrame(() => mapSvg.classList.remove('is-swapping')); };
    if (cache[t.id]) { setTimeout(() => done(cache[t.id]), 180); return; }
    fetch(`static/levels/${t.id}.json`).then(r => r.json()).then(data => { cache[t.id] = data; done(data); });
  }
  loadTier(4);

  /* ---------- results (paper, main results table) ---------- */
  const BOARD = {
    main: {
      note: 'Escape rate over the 80 multi-room levels, 20 each in Easy, Medium, Hard, and Pro. Claude Opus 5.5 played the 20 Easy levels only.',
      rows: [
        ['Codex harness'],
        ['GPT-6.2 Sol', '15/80', 19],
        ['GPT-6.2 Astra', '13/80', 16],
        ['Claude Code harness'],
        ['DeepSeek-V4.1-Flash', '0/80', 0],
        ['LongCat-2.5', '0/80', 0],
        ['Claude Opus 5.5', 'Easy 0/20', null],
      ],
    },
    basic: {
      note: 'Escape rate over the 20 single-room Basic levels, played by all 11 models.',
      rows: [
        ['Codex harness'],
        ['GPT-6.2 Sol', '12/20', 60],
        ['GPT-6.2 Astra', '12/20', 60],
        ['Claude Code harness'],
        ['Gemini 4 Neon', '12/20', 60],
        ['Gemini 4 Argon', '6/20', 30],
        ['Claude Opus 5.5', '3/20', 15],
        ['Kimi-K3.1-Pro', '1/20', 5],
        ['DeepSeek-V4.1-Flash', '0/20', 0],
        ['LongCat-2.5', '0/20', 0],
        ['MiniMax-M3.1-Flash', '0/20', 0],
        ['Qwen3.8-27B', '0/20', 0],
        ['Antigravity harness'],
        ['Gemini 4 Hydrogen', '5/20', 25],
      ],
    },
  };
  const lb = $('#lb');
  let boardShown = false, boardSet = 'main';
  function renderBoard() {
    const d = BOARD[boardSet];
    $('#boardNote').textContent = d.note;
    $$('#boardSeg button').forEach(b => b.classList.toggle('is-active', b.dataset.set === boardSet));
    lb.innerHTML = d.rows.map(r => r.length === 1 ? `<div class="grp">${r[0]}</div>` :
      `<div class="lbr${r[2] === null ? ' na' : ''}"><span class="nm">${r[0]}<small>${r[1]}</small></span><span class="tr"><i data-w="${r[2] || 0}"></i></span><span class="val">${r[2] === null ? '—' : r[2] + '%'}</span></div>`).join('');
    if (boardShown) requestAnimationFrame(() => requestAnimationFrame(fillBoard));
  }
  const fillBoard = () => $$('.tr i', lb).forEach(i => { i.style.width = `${i.dataset.w}%`; });
  $$('#boardSeg button').forEach(b => b.onclick = () => { boardSet = b.dataset.set; renderBoard(); });
  renderBoard();
  inView(lb, () => { boardShown = true; fillBoard(); });

  // escapes per tier out of 20, from the same table
  const TIER_RESULTS = [
    ['Easy', '3 rooms · 13.3 steps', [['GPT-6.2 Sol', 7], ['GPT-6.2 Astra', 9], ['DeepSeek-V4.1', 0], ['LongCat-2.5', 0], ['Claude Opus 5.5', 0]]],
    ['Medium', '4 rooms · 16.6 steps', [['GPT-6.2 Sol', 6], ['GPT-6.2 Astra', 4], ['DeepSeek-V4.1', 0], ['LongCat-2.5', 0]]],
    ['Hard', '4 rooms · 17.0 steps', [['GPT-6.2 Sol', 1], ['GPT-6.2 Astra', 0], ['DeepSeek-V4.1', 0], ['LongCat-2.5', 0]]],
    ['Pro', '8.6 rooms · 25.3 steps', [['GPT-6.2 Sol', 1], ['GPT-6.2 Astra', 0], ['DeepSeek-V4.1', 0], ['LongCat-2.5', 0]]],
  ];
  const tasks = $('#tasks');
  tasks.innerHTML = TIER_RESULTS.map(([t, cn, rows]) => {
    const best = rows.reduce((a, b) => (b[1] > a[1] ? b : a));
    return `<div class="tk"><div class="h"><b>${t}</b><span>20 levels</span></div>
      <div class="big">${best[1] * 5}%<small>${best[0]}</small></div>
      <div class="cmp">${rows.map(([n, v]) => `<div class="cr${n === best[0] ? ' top' : ''}"><span class="n">${n}</span><span class="tr"><i data-w="${v * 5}"></i></span><span class="v">${v}</span></div>`).join('')}</div>
      <div class="cn">Mean ${cn}</div></div>`;
  }).join('');
  inView(tasks, () => $$('.tr i', tasks).forEach(i => { i.style.width = `${i.dataset.w}%`; }));

  // terminal outcomes and physical incidents, as the paper's behaviour figure
  const ENDS = [['Escaped', '#1baf7a'], ['Stranded', '#d63384'], ['Needed item on floor', '#eda100'], ['Budget exhausted', '#738497'], ['Model ended it', '#d8cfc2']];
  const INC = ['Item on floor', 'Outside plan', 'Door bypass', 'Base stuck'];
  const outBars = $('#outBars'), outInc = $('#outInc');
  let OUT = null, outSet = 'main', outShown = false;
  $('#outLegend').innerHTML = ENDS.map(([n, c], k) => `<button data-k="${k}"><i style="background:${c}"></i>${n}</button>`).join('');
  $$('#outLegend button').forEach(b => {
    b.onmouseenter = () => outBars.setAttribute('data-hi', b.dataset.k);
    b.onmouseleave = () => outBars.removeAttribute('data-hi');
  });
  function renderOut() {
    const S = OUT[outSet];
    $$('#outSeg button').forEach(b => b.classList.toggle('is-active', b.dataset.set === outSet));
    outBars.innerHTML = S.models.map(m => `<div class="or"><span class="nm">${m.name}</span><span class="ob">${m.ends.map((c, k) => c ? `<i data-k="${k}" style="flex:${c};background:${ENDS[k][1]}" title="${ENDS[k][0]}: ${c} of ${m.n}">${c / m.n >= 0.07 ? c : ''}</i>` : '').join('')}</span></div>`).join('');
    const cols = INC.map((_, j) => j).filter(j => S.models.some(m => m.incidents[j]));
    outInc.style.setProperty('--cols', cols.length);
    outInc.innerHTML = `<span></span>${cols.map(j => `<span class="ih">${INC[j]}${j === 3 ? ` <small>${S.stuck}+ cmds</small>` : ''}</span>`).join('')}`
      + S.models.map(m => `<span class="nm">${m.name}</span>${cols.map(j => {
        const p = Math.round(100 * m.incidents[j] / m.n);
        return `<span class="ic" title="${INC[j]}: ${m.incidents[j]} of ${m.n}"><span class="tr"><i style="width:${p}%"></i></span><b>${p}%</b></span>`;
      }).join('')}`).join('');
    if (outShown) requestAnimationFrame(() => requestAnimationFrame(() => $('#results').classList.add('out-in')));
  }
  $$('#outSeg button').forEach(b => b.onclick = () => { outSet = b.dataset.set; $('#results').classList.remove('out-in'); renderOut(); });
  fetch('static/outcomes.json').then(r => r.json()).then(d => { OUT = d; renderOut(); });
  inView(outBars, () => { outShown = true; $('#results').classList.add('out-in'); });
})();
