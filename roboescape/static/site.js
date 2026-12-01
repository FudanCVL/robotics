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

  /* ---------- robot embodiment: a console whose camera flies to the chosen target ----------
     x, y: the target in the still, as fractions; z: zoom; feed: the onboard view shown large */
  const PARTS = {
    wide: { name: 'Overview', title: 'PandaOmron', x: 0.5, y: 0.5, z: 1, feed: 'right', specs: ['7-DoF arm', 'Planar base', '3 RGB cameras'],
      text: 'A Franka Panda arm on an Omron base, with a carry basket and three onboard cameras. Pick a target to fly the camera to it.' },
    arm: { name: 'Manipulator', title: '7-DoF Franka Panda', x: 0.365, y: 0.215, z: 2.1, feed: 'right', specs: ['Mounted at 0.80 m', 'Gripper 0 to 8 cm'],
      text: 'Relative 6-DoF end-effector control in the base frame, with a parallel-jaw gripper.' },
    wrist: { name: 'Wrist camera', title: 'Wrist camera', x: 0.408, y: 0.136, z: 2.4, feed: 'wrist', specs: ['480×360 RGB', '75° field of view'],
      text: 'A palm camera that rides on the gripper and gives the close-up view of whatever the arm is working on.' },
    left: { name: 'Left camera', title: 'Left camera', x: 0.401, y: 0.039, z: 1.55, at: [0.36, 0.25], feed: 'left', specs: ['480×360 RGB', 'Pitched 48° down'],
      text: 'Fixed to the arm mount, 0.5 m behind and 1.05 m above it on the left, and pitched down so the basket stays in view.' },
    right: { name: 'Right camera', title: 'Right camera', x: 0.526, y: 0.031, z: 1.5, at: [0.42, 0.22], feed: 'right', specs: ['480×360 RGB', '60° vertical field of view'],
      text: 'Fixed to the arm mount, 0.5 m behind and 1.05 m above it on the right, looking over the workspace in front of the arm.' },
    basket: { name: 'Carry basket', title: 'Onboard carry basket', x: 0.297, y: 0.417, z: 2.4, feed: 'left', specs: ['Up to 3 items', 'At least 11 cm apart'],
      text: 'Carried items ride here between rooms. Items dropped on the floor cannot be picked up again.' },
    base: { name: 'Mobile base', title: 'Omron planar base', x: 0.396, y: 0.583, z: 1.9, specs: ['240 Hz physics', '30 Hz control', '20° tilt check'],
      text: 'World X and Y translation with yaw, a force-limited velocity drive, and a brake hold.' },
  };
  const rig = $('#rig'), rigCam = $('#rigCam'), rigBar = $('#rigBar'), partIds = Object.keys(PARTS), FLY = 950;
  partIds.forEach((id, i) => {
    const no = String(i).padStart(2, '0');
    rigBar.insertAdjacentHTML('beforeend', `<button type="button" data-part="${id}"><i>${no}</i>${PARTS[id].name}</button>`);
    if (i) rigCam.insertAdjacentHTML('beforeend', `<button type="button" class="rig-pin" data-part="${id}" aria-label="${PARTS[id].name}" style="left:${PARTS[id].x * 100}%;top:${PARTS[id].y * 100}%">${i}</button>`);
  });
  const rigTargets = $$('[data-part]', rig);
  let rigBusy = 0, rigTour = null;
  function setPart(id) {
    const p = PARTS[id], [x, y] = p.at || [p.x, p.y], shift = (f, v) => Math.min(0, Math.max(1 - p.z, f - p.z * v)) * 100;
    const feed = p.feed || rig.dataset.feed;
    if (feed !== rig.dataset.feed) {
      const live = $('#rigLive'), mon = $(`.mon[data-part="${feed}"]`, rig);
      $('img', live).src = $('img', mon).getAttribute('src');
      $('span', live).textContent = mon.dataset.label;
      live.style.animation = 'none'; void live.offsetWidth; live.style.animation = '';
    }
    rig.dataset.part = id; rig.dataset.feed = feed;
    rigBusy = performance.now() + FLY;
    rigCam.style.setProperty('--z', p.z);
    rigCam.style.transform = `translate(${shift(0.36, x)}%,${shift(0.44, y)}%) scale(${p.z})`;
    rigTargets.forEach(e => e.classList.toggle('on', e.dataset.part === (e.classList.contains('mon') ? feed : id)));
    $('#rigZoom').textContent = `Zoom ×${p.z.toFixed(1)}`;
    $('#rigKey').textContent = `Target ${String(partIds.indexOf(id)).padStart(2, '0')}`;
    $('#rigTitle').textContent = p.title;
    $('#rigText').textContent = p.text;
    $('#rigSpecs').innerHTML = p.specs.map(s => `<span>${esc(s)}</span>`).join('');
    const call = $('#rigCall'); call.style.animation = 'none'; void call.offsetWidth; call.style.animation = '';
  }
  // pins slide under a resting cursor while the camera flies, so a pin answers only to a pointer that
  // really moves over it, and not before the flight has ended
  const takePart = (el, hover) => {
    if (hover && performance.now() < rigBusy) return;
    if (el.dataset.part !== rig.dataset.part) setPart(el.dataset.part);
  };
  rigTargets.forEach(el => {
    if (el.classList.contains('rig-pin')) el.onpointermove = () => takePart(el, true);
    else el.onmouseenter = () => takePart(el);
    el.onfocus = el.onclick = () => takePart(el);
  });
  setPart('wide');
  // until a pointer or the keyboard reaches it, the console tours its own targets while it is on screen
  const endTour = () => { clearInterval(rigTour); rigTour = false; };
  rig.addEventListener('pointerenter', endTour);
  rig.addEventListener('focusin', endTour);
  if (!reduced) visible(rig, v => {
    if (rigTour === false) return;
    clearInterval(rigTour);
    if (v) rigTour = setInterval(() => setPart(partIds[(partIds.indexOf(rig.dataset.part) + 1) % partIds.length]), 3400);
  }, 0.5);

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

  /* ---------- method: the Hard showcase level, from a backward-chained plan to a rendered scene ----------
     three scenes share one set of nodes: the dependency chain grown back from the exit, the same nodes
     dropped onto their wall spots in the floor plan, and the floor plan replaced by the render */
  const DUR = [10000, 10000, 9000];
  const steps = $$('#steps .step'), mSvg = $('#mSvg'), mChips = $('#mChips');
  const SWATCH = { 黄: '#e8c33a', 黑: '#2b2930', 青: '#3fb6b2', 紫: '#8a5cc7', 粉: '#ee8fb5', 橙: '#ee8a3c', 绿: '#3e9e5e', 红: '#d64545', 白: '#f2f2f2', 蓝: '#3d6fd6' };
  const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7"/></svg>';
  const VW = 1000, VH = 627, MX = 34, PR = 15, CK = 2.3, CR = PR * CK, DECOY = '#9a958d';
  let M = null, L = null, stepCur = 0, stepTimer = null, stepLive = false;

  const add = (parent, tag, attrs, text) => { const e = svgEl(tag, attrs, text); parent.appendChild(e); return e; };
  const anim = (e, name, at, dur = 0.5, ease = 'var(--ease)') => { e.style.animation = `${name} ${dur}s ${ease} ${at}s both`; return e; };
  // shown for a while, then gone
  const flash = (e, at, hold) => { e.style.animation = `ms-in .3s ease ${at}s both, ms-out .4s ease ${at + hold}s forwards`; return e; };

  function layout(d) {
    const MS = (VW - 2 * MX) / d.w, MY = (VH - d.h * MS) / 2, px = ([x, y]) => ({ x: MX + x * MS, y: MY + y * MS });
    const startId = d.roomBoxes.find(r => r.label === 'Start').id;
    const ids = [...new Set([startId, ...d.walk.map(w => w.room)])];
    // a room card is the floor box widened to the middle of its walls, or to the picture edge on outer walls
    const rooms = ids.map((id, i) => {
      const b = d.roomBoxes.find(r => r.id === id);
      const x0 = b.x < 40 ? 0 : b.x - 1.5, y0 = b.y < 40 ? 0 : b.y - 1.5;
      const x1 = b.x + b.w > d.w - 40 ? d.w : b.x + b.w + 1.5, y1 = b.y + b.h > d.h - 40 ? d.h : b.y + b.h + 1.5;
      return { id, ...px([x0, y0]), w: (x1 - x0) * MS, h: (y1 - y0) * MS, cx: b.x + b.w / 2, cy: b.y + b.h / 2,
        label: i === 0 ? 'Start' : i === ids.length - 1 ? 'Exit' : `Room ${i + 1}` };
    });
    const room = Object.fromEntries(rooms.map(r => [r.id, r]));
    const stepRoom = {}, doors = [];
    let cur = startId;
    d.walk.forEach(w => {
      if (w.step) stepRoom[w.step] = w.room;
      if (w.type === 'move') { doors.push({ ...px(w.via), upright: Math.abs(room[w.room].cx - room[cur].cx) > Math.abs(room[w.room].cy - room[cur].cy) }); cur = w.room; }
    });
    // chain columns count back from the exit along the longest dependency path
    const plan = d.nodes.filter(n => n.step).sort((a, b) => a.step - b.step), dist = {}, cols = {};
    [...plan].reverse().forEach(n => { dist[n.step] = Math.max(-1, ...n.unlocks.map(s => dist[s])) + 1; (cols[dist[n.step]] = cols[dist[n.step]] || []).push(n); });
    const depth = Math.max(...Object.values(dist)), byStep = {}, order = [];
    Object.keys(cols).sort((a, b) => a - b).forEach(k => {
      cols[k].sort((a, b) => b.needs.length - a.needs.length || a.step - b.step).forEach((n, j) => {
        const t = { n, room: stepRoom[n.step], cx: 70 + (depth - k) * (VW - 140) / depth, cy: 300 + [0, -1, 1, -2, 2][j] * 150, ...px(n.spot) };
        byStep[n.step] = t; order.push(t);
      });
    });
    // a lock mounted on a door sits beside it, in the room it is operated from
    order.forEach(t => {
      const door = doors.find(o => Math.hypot(o.x - t.x, o.y - t.y) < 6);
      if (!door) return;
      const k = door.upright ? 'x' : 'y', mid = door.upright ? MX + room[t.room].cx * MS : MY + room[t.room].cy * MS;
      t[k] += mid > door[k] ? 30 : -30;
    });
    const decoys = d.nodes.filter(n => !n.step).map(n => ({ n, ...px(n.spot) }));
    return { MS, MY, rooms, doors, plan: plan.map(n => byStep[n.step]), order, byStep, decoys, stepRoom };
  }

  // a node is drawn at pin size: `face` is the photo with a step badge, `disc` the numbered pin
  function drawNode(g, t, face) {
    const col = t.n.step ? M.colors[t.n.kind] : DECOY;
    const at = add(g, 'g', { class: 'ms-node' }), body = add(at, 'g', { class: 'c' });
    const disc = add(body, 'g', { class: 'ms-disc' });
    add(disc, 'circle', { r: PR, fill: col });
    add(disc, 'text', { class: t.n.step ? 'ms-num' : 'ms-num x' }, t.n.step || '×');
    const f = face && add(body, 'g', { class: 'ms-face' });
    if (f) {
      add(f, 'clipPath', { id: `ms-c-${t.n.id}` }).appendChild(svgEl('circle', { r: PR }));
      add(f, 'circle', { r: PR, fill: '#2b2930' });
      add(f, 'image', { href: `static/${t.n.thumb}`, x: -PR, y: -PR, width: PR * 2, height: PR * 2, 'clip-path': `url(#ms-c-${t.n.id})`, preserveAspectRatio: 'xMidYMid slice' });
      add(f, 'circle', { r: PR, class: 'ms-rim', stroke: col });
      const badge = add(f, 'g', { transform: `translate(${PR - 3},${3 - PR})` });
      add(badge, 'circle', { r: 5.6, fill: col, class: 'ms-badge' });
      add(badge, 'text', { class: 'ms-bnum' }, t.n.step);
    }
    return { at, body, disc, face: f };
  }
  const inChain = t => `translate(${t.cx.toFixed(1)}px,${t.cy}px) scale(${CK})`;
  const onMap = t => `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) scale(1)`;

  function codeCells(g, t) {
    const s = t.n.info.content || t.n.info.code;
    if (!s) return;
    const chars = [...s], cw = 16, x0 = t.cx - chars.length * cw / 2, y = t.cy + CR + 44;
    chars.forEach((ch, i) => {
      const x = x0 + i * cw;
      if (SWATCH[ch]) add(g, 'rect', { x: x + 2, y: y - 6, width: 12, height: 12, rx: 3, fill: SWATCH[ch] });
      else if (ch === '_') add(g, 'rect', { class: 'ms-blank', x: x + 2, y: y - 6, width: 12, height: 12, rx: 3 });
      else add(g, 'text', { class: 'ms-digit', x: x + cw / 2, y }, ch);
    });
  }
  // the chain without its nodes: prerequisite links, doors on links that cross rooms, and captions;
  // `at` gives the time each node appears, and a link is drawn back from its consumer before that
  function drawChain(g, at) {
    M.graph.edges.forEach(([a, b]) => {
      // every link enters its consumer from the left; one from another row runs level, then turns between the columns
      const A = L.byStep[a], B = L.byStep[b], up = Math.sign(A.cy - B.cy), ty = B.cy + up * 16, tx = B.cx - Math.sqrt((CR + 6) ** 2 - 256 * up * up);
      const xe = (A.cx + B.cx) / 2, turn = up ? ` L${xe + 14},${ty} Q${xe},${ty} ${xe},${ty + up * 14} L${xe},${A.cy - up * 14} Q${xe},${A.cy} ${xe - 14},${A.cy}` : '';
      const line = add(g, 'path', { class: 'ms-edge', pathLength: 1, d: `M${(tx - 7).toFixed(1)},${ty}${turn} L${(A.cx + CR + 6).toFixed(1)},${A.cy}` });
      const head = add(g, 'path', { class: 'ms-head', d: 'M-10,-5.5 L0,0 L-10,5.5 L-7,0 z', transform: `translate(${tx.toFixed(1)},${ty})` });
      const door = L.stepRoom[a] !== L.stepRoom[b] && add(g, 'rect', { class: 'ms-doorbar c', x: (A.cx + B.cx) / 2 - 5, y: (A.cy + B.cy) / 2 - 17, width: 10, height: 34, rx: 3 });
      if (!at) return;
      anim(line, 'ms-draw', at(a) - 0.4, 0.35, 'ease-out');
      anim(head, 'ms-in', at(a) + 0.3, 0.25);
      if (door) anim(door, 'ms-pop', at(a) + 0.3, 0.35);
    });
    L.plan.forEach(t => {
      const cap = add(g, 'g');
      add(cap, 'text', { class: 'ms-name', x: t.cx, y: t.cy + CR + 22 }, t.n.title);
      codeCells(cap, t);
      if (at) anim(cap, 'ms-in', at(t.n.step) + 0.15, 0.4);
    });
  }
  function arrowNote(g, text, x, y, dir, at) {
    const x2 = x + dir * 250, note = add(g, 'g');
    add(note, 'text', { class: 'ms-note', x, y, 'text-anchor': dir > 0 ? 'start' : 'end' }, text);
    const line = add(note, 'path', { class: 'ms-note-line', pathLength: 1, d: `M${x},${y + 18} L${x2 - dir * 6},${y + 18}` });
    const head = add(note, 'path', { class: 'ms-note-head', d: 'M-10,-5.5 L0,0 L-10,5.5 L-7,0 z', transform: `translate(${x2},${y + 18}) rotate(${dir > 0 ? 0 : 180})` });
    anim($('text', note), 'ms-in', at, 0.4);
    anim(line, 'ms-draw', at + 0.1, 0.7, 'ease-out');
    anim(head, 'ms-in', at + 0.8, 0.25);
  }
  function legend(g) {
    const x = VW - 300, y = 438;
    [['Clue', M.colors.clue], ['Lock', M.colors.lock], ['Exit', M.colors.exit], ['Decoy', DECOY], ['Door']].forEach(([name, col], i) => {
      if (col) add(g, 'circle', { cx: x, cy: y + i * 28, r: 7, fill: col });
      else add(g, 'rect', { class: 'ms-doorbar', x: x - 4, y: y + i * 28 - 10, width: 8, height: 20, rx: 2.5 });
      add(g, 'text', { class: 'ms-legend', x: x + 20, y: y + i * 28 }, name);
    });
  }

  function drawCards(g, at) {
    add(add(g, 'pattern', { id: 'ms-grid', width: 22, height: 22, patternUnits: 'userSpaceOnUse' }), 'circle', { class: 'ms-dot', cx: 11, cy: 11, r: 1.3 });
    return L.rooms.map((r, i) => {
      const card = add(g, 'g', { class: 'c' });
      add(card, 'rect', { class: 'ms-room', x: r.x, y: r.y, width: r.w, height: r.h, rx: 10 });
      add(card, 'rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10, fill: 'url(#ms-grid)' });
      const label = add(card, 'text', { class: 'ms-rlabel', x: r.x + r.w / 2, y: r.y + r.h / 2 }, r.label);
      if (at) anim(card, 'ms-card', at(i), 0.6);
      return label;
    });
  }
  function drawDoors(g, at) {
    L.doors.forEach((d, i) => {
      const e = add(g, 'rect', { class: 'ms-doorbar c', x: d.x - (d.upright ? 5 : 26), y: d.y - (d.upright ? 26 : 5), width: d.upright ? 10 : 52, height: d.upright ? 52 : 10, rx: 3 });
      if (at) anim(e, 'ms-pop', at(i), 0.4);
    });
  }
  function drawRender(g, at) {
    L.rooms.forEach((r, i) => {
      add(g, 'clipPath', { id: `ms-r${i}` }).appendChild(svgEl('rect', { x: r.x, y: r.y, width: r.w, height: r.h, rx: 10 }));
      anim(add(g, 'image', { href: `static/levels/${M.tier}.jpg`, x: MX, y: L.MY, width: M.w * L.MS, height: M.h * L.MS, 'clip-path': `url(#ms-r${i})` }), 'ms-in', at(i), 1);
    });
  }
  function drawPins(g, list) {
    return list.map(t => { const p = drawNode(g, t); p.at.style.transform = onMap(t); return p; });
  }

  const SCENES = [
    // 1 backward generation: the exit comes first, and every node asks for the ones before it
    g => {
      const T0 = 1.2, DT = 0.5, when = Object.fromEntries(L.order.map((t, i) => [t.n.step, T0 + i * DT])), at = s => when[s];
      const done = T0 + (L.order.length - 1) * DT + 0.6, sweep = done + 0.5;
      legend(add(g, 'g'));
      arrowNote(g, 'Built backward from the exit', VW - 40, 46, -1, 0.3);
      drawChain(add(g, 'g'), at);
      L.order.forEach((t, i) => {
        if (i) flash(add(g, 'circle', { class: 'ms-open', cx: t.cx, cy: t.cy, r: CR }), at(t.n.step) - 0.35, 0.35);
        const p = drawNode(g, t, true);
        p.at.style.transform = inChain(t);
        p.disc.style.opacity = 0;
        anim(p.body, 'ms-pop', at(t.n.step), 0.45);
        anim(add(g, 'circle', { class: 'ms-wave c', cx: t.cx, cy: t.cy, r: CR }), 'ms-wave', sweep + (t.n.step - 1) * 0.14, 0.7, 'ease-out');
      });
      arrowNote(g, 'Solved forward from the start', 40, VH - 62, 1, sweep);
      return [[`${L.plan.length} atoms chained back from the exit`, done], ['Prerequisites always come first', sweep + L.plan.length * 0.14 + 0.3]];
    },
    // 2 room layout: the chain dissolves and its nodes fly, room by room, to their wall spots
    g => {
      const gone = add(g, 'g');
      drawChain(gone);
      anim(gone, 'ms-out', 0.3, 0.5, 'ease');
      drawCards(add(g, 'g'), i => 0.7 + i * 0.18);
      drawDoors(add(g, 'g'), i => 1.9 + i * 0.12);
      const hl = add(g, 'g'), key = add(g, 'g');
      legend(key);
      let t = 2.7;
      L.rooms.forEach(r => {
        const here = L.plan.filter(n => n.room === r.id);
        flash(add(hl, 'rect', { class: 'ms-room-on', x: r.x, y: r.y, width: r.w, height: r.h, rx: 10 }), t - 0.2, 0.7 + here.length * 0.14);
        here.forEach((n, k) => {
          const p = drawNode(g, n, true), go = t + k * 0.14;
          p.at.style.transform = onMap(n);
          p.at.style.setProperty('--from', inChain(n));
          anim(p.at, 'ms-fly', go, 0.9);
          anim(p.face, 'ms-out', go + 0.3, 0.4, 'ease');
          anim(p.disc, 'ms-in', go + 0.3, 0.4, 'ease');
        });
        t += 0.55 + here.length * 0.14;
      });
      const placed = t + 0.4;
      drawPins(g, L.decoys).forEach((p, j) => anim(p.body, 'ms-pop', placed + 0.3 + j * 0.1, 0.4));
      return [[`${M.rooms} rooms and an exit`, 1.7], ['Door prerequisites in earlier rooms', placed], [`${L.decoys.length} decoys`, placed + 0.9]];
    },
    // 3 staged scene: every room is replaced by its render, then the plan is checked pin by pin
    g => {
      drawCards(add(g, 'g')).forEach(label => anim(label, 'ms-out', 0.3, 0.4, 'ease'));
      drawRender(add(g, 'g'), i => 0.6 + i * 0.4);
      const dressed = 0.6 + L.rooms.length * 0.4 + 0.6;
      drawDoors(add(g, 'g'));
      legend(add(g, 'g'));
      drawPins(g, L.decoys);
      drawPins(g, L.plan).forEach((p, i) => anim(add(p.at, 'circle', { class: 'ms-ok c', r: PR + 5 }), 'ms-pop', dressed + 0.5 + i * 0.22, 0.35));
      const checked = dressed + 0.5 + L.plan.length * 0.22;
      return [['Solver finds the plan', checked], ['Reference controller escapes', checked + 0.6], ['Admitted', checked + 1.2, true]];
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
      const chips = SCENES[i](add(mSvg, 'g'));
      mChips.innerHTML = chips.map(([t, at, final]) => `<span class="ms-chip${final ? ' final' : ''}" style="animation-delay:${at}s">${CHECK}${t}</span>`).join('');
    }
    if (stepLive) stepTimer = setTimeout(() => go((i + 1) % steps.length), DUR[i]);
  }
  steps.forEach((b, k) => b.onclick = () => go(k));
  mSvg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  visible($('#canvas'), v => { const was = stepLive; stepLive = v; if (v && !was) go(stepCur); if (!v) clearTimeout(stepTimer); }, 0.35);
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
