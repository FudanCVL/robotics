// Counterfactual Stage (E03, M25, H04, P24)
// + Section 01 Wide Paper-Fig.1 Live Shutter-Capture Studio with Exact DOM-Aligned SVG Connectors

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function initHero(data) {
  const featured = data.heroFeatured; // Ordered: E03, M25, H04, P24
  const pillsEl = document.getElementById("hero-task-pills");
  const goalText = document.getElementById("hero-goal-text");
  const normVid = document.getElementById("hero-vid-normal");
  const trapVid = document.getElementById("hero-vid-trap");
  const normNote = document.getElementById("hero-normal-note");
  const trapNote = document.getElementById("hero-trap-note");

  const playBtn = document.getElementById("hero-play-btn");
  const restartBtn = document.getElementById("hero-restart-btn");
  const scrubber = document.getElementById("hero-scrubber");
  const timeDisplay = document.getElementById("hero-time-display");
  const speedBtn = document.getElementById("hero-speed-btn");

  const SPEEDS = [1, 1.5, 2];
  let activeIdx = 0;
  let paused = false;
  let speedIdx = 0;
  let isScrubbing = false;

  function renderPills() {
    pillsEl.innerHTML = featured
      .map(
        (item, idx) => `
      <button type="button" class="cf-pill ${idx === activeIdx ? "is-active" : ""}" role="tab" aria-selected="${idx === activeIdx}" data-idx="${idx}">
        ${item.label}
      </button>`
      )
      .join("");
  }

  function loadFeatured(idx) {
    activeIdx = idx;
    const item = featured[idx];
    renderPills();

    goalText.textContent = `“${item.goal}”`;
    normNote.textContent = item.normalNote;
    trapNote.textContent = item.trapNote;

    normVid.poster = `assets/thumbs/${item.id}.jpg?v=5`;
    trapVid.poster = `assets/thumbs/${item.id}.jpg?v=5`;
    normVid.src = `assets/videos/pairs/${item.id}_normal.mp4?v=5`;
    trapVid.src = `assets/videos/pairs/${item.id}_trap.mp4?v=5`;

    const spd = SPEEDS[speedIdx];
    normVid.playbackRate = spd;
    trapVid.playbackRate = spd;
    scrubber.value = "0";
    timeDisplay.textContent = "0:00 / 0:00";

    normVid.load();
    trapVid.load();

    if (!paused) {
      normVid.play().catch(() => {});
      trapVid.play().catch(() => {});
    }
  }

  pillsEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".cf-pill");
    if (!btn) return;
    loadFeatured(Number(btn.dataset.idx));
  });

  playBtn.addEventListener("click", () => {
    paused = !paused;
    playBtn.textContent = paused ? "▶" : "❚❚";
    if (paused) {
      normVid.pause();
      trapVid.pause();
    } else {
      normVid.play().catch(() => {});
      trapVid.play().catch(() => {});
    }
  });

  restartBtn.addEventListener("click", () => {
    normVid.currentTime = 0;
    trapVid.currentTime = 0;
    scrubber.value = "0";
    if (!paused) {
      normVid.play().catch(() => {});
      trapVid.play().catch(() => {});
    }
  });

  speedBtn.addEventListener("click", () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    const spd = SPEEDS[speedIdx];
    normVid.playbackRate = spd;
    trapVid.playbackRate = spd;
    speedBtn.textContent = `${spd}×`;
  });

  scrubber.addEventListener("input", () => {
    isScrubbing = true;
    const frac = Number(scrubber.value) / 1000;
    if (trapVid.duration) trapVid.currentTime = frac * trapVid.duration;
    if (normVid.duration) normVid.currentTime = Math.min(normVid.duration - 0.05, frac * normVid.duration);
    if (trapVid.duration) {
      timeDisplay.textContent = `${fmtTime(frac * trapVid.duration)} / ${fmtTime(trapVid.duration)}`;
    }
  });
  scrubber.addEventListener("change", () => {
    isScrubbing = false;
  });

  trapVid.addEventListener("timeupdate", () => {
    if (isScrubbing || !trapVid.duration) return;
    const frac = trapVid.currentTime / trapVid.duration;
    scrubber.value = String(Math.round(frac * 1000));
    timeDisplay.textContent = `${fmtTime(trapVid.currentTime)} / ${fmtTime(trapVid.duration)}`;
  });

  loadFeatured(0);
  initFig1CaptureStudio(data.p24Tree);
}

// ============================================================================
// SECTION 01: PAPER FIG. 1 LIVE-FRAME SHUTTER CAPTURE STUDIO (P24)
// Exact replication of paper/figures/teaser.pdf branching geometry using a
// DOM-measured full-board SVG overlay kept pixel-aligned via ResizeObserver.
// ============================================================================
function initFig1CaptureStudio(cfg) {
  const board = document.getElementById("fig1-board");
  const vid = document.getElementById("fig1-video");
  const overlayImg = document.getElementById("fig1-overlay-img");
  const shutter = document.getElementById("fig1-shutter");
  const brackets = document.getElementById("fig1-brackets");
  const livePill = document.getElementById("fig1-live-pill");
  const liveText = document.getElementById("fig1-live-text");
  const snapTag = document.getElementById("fig1-snap-tag");
  const playBtn = document.getElementById("fig1-play-btn");
  const replayBtn = document.getElementById("fig1-replay-btn");
  const progFill = document.getElementById("fig1-prog-fill");
  const countEl = document.getElementById("fig1-count");

  const stages = cfg.stages;
  const hasLiveTraps = Boolean(cfg.hasLiveTrapVideo);
  const totalLiveCaptures = hasLiveTraps ? 9 : 5;

  const grabCanvas = document.createElement("canvas");
  const grabCtx = grabCanvas.getContext("2d");

  function grabVideoFrameDataUrl(fallbackSrc) {
    try {
      if (vid.videoWidth > 0 && vid.videoHeight > 0) {
        grabCanvas.width = 560;
        grabCanvas.height = Math.round((560 * vid.videoHeight) / vid.videoWidth);
        grabCtx.drawImage(vid, 0, 0, grabCanvas.width, grabCanvas.height);
        return grabCanvas.toDataURL("image/jpeg", 0.90);
      }
    } catch {
      // Fallback to pre-extracted frame
    }
    return fallbackSrc;
  }

  function renderBoardSkeleton() {
    const topSlots = [
      `<button type="button" class="f1-card f1-card--start" data-slot="start" data-top-idx="0" data-seek="${cfg.start.t}" disabled>
        <div class="f1-thumb">
          <span class="f1-badge f1-badge--start">Start</span>
          <img src="${cfg.start.frame}?v=5" alt="${cfg.start.title}" />
          <div class="f1-placeholder mono">Start</div>
        </div>
        <div class="f1-meta"><strong>${cfg.start.title}</strong><span>${cfg.start.sub}</span></div>
      </button>`,
      ...stages.map(
        (s) => `
      <button type="button" class="f1-card f1-card--rec ${s.idx === 4 ? "f1-card--final" : ""}" data-slot="rec${s.idx}" data-top-idx="${s.idx}" data-seek="${s.recAt}" disabled>
        <div class="f1-thumb">
          <span class="f1-badge f1-badge--rec">✓ ${s.idx}</span>
          ${s.idx === 4 ? `<span class="f1-solved-pill">Solved · 1.5s</span>` : ""}
          <img src="${s.recFrame}?v=5" alt="${s.recTitle}" />
          <div class="f1-placeholder mono">Stage ${s.idx}</div>
        </div>
        <div class="f1-meta"><strong>${s.recTitle}</strong><span>${s.recSub}</span></div>
      </button>`
      ),
    ].join("");

    const bottomSlots = [
      `<div class="f1-legend-card">
        <div class="f1-leg-title">Branching Design</div>
        <div class="f1-leg-row f1-leg-row--rec">
          <span class="f1-leg-arrow" aria-hidden="true">→</span>
          <div><strong>Recovery path</strong><span>Resolve → advance</span></div>
        </div>
        <div class="f1-leg-row f1-leg-row--naive">
          <span class="f1-leg-arrow" aria-hidden="true">→</span>
          <div><strong>Naive plan</strong><span>Triggers hidden trap</span></div>
        </div>
      </div>`,
      ...stages.map(
        (s) => `
      <button type="button" class="f1-card f1-card--trap ${hasLiveTraps ? "" : "is-captured"}" data-slot="trap${s.idx}" data-trap-idx="${s.idx}" data-seek="${s.failAt ?? ""}" ${hasLiveTraps ? "disabled" : ""}>
        <div class="f1-thumb">
          <span class="f1-badge f1-badge--trap">✕ Trap ${s.idx}</span>
          <img src="${s.trapFrame}?v=5" alt="${s.trapTitle}" />
          <div class="f1-placeholder mono">Trap ${s.idx}</div>
        </div>
        <div class="f1-meta"><strong>${s.trapTitle}</strong><span>${s.trapSub}</span></div>
      </button>`
      ),
    ].join("");

    board.innerHTML = `
      <div class="f1-board-head">
        <div class="f1-board-title">
          <span class="f1-title-bar" aria-hidden="true"></span>
          <span>P24 · 4 Traps<span class="f1-board-detail"> &amp; Branching Recovery</span></span>
        </div>
        <div class="f1-replay-hint" id="fig1-replay-hint">
          <span class="f1-play-dot" aria-hidden="true">▶</span>
          <span>Select a frame to replay</span>
        </div>
      </div>
      <div class="f1-diagram-canvas" id="fig1-diagram-canvas">
        <div class="f1-row f1-row--top">${topSlots}</div>
        <div class="f1-row f1-row--bot">${bottomSlots}</div>
        <svg class="f1-overlay-svg" id="fig1-overlay-svg" aria-hidden="true"></svg>
      </div>
    `;
  }

  renderBoardSkeleton();
  // Keep the full caption available when space only allows a short label.
  board.querySelectorAll(".f1-card").forEach((card) => {
    const caption = card.querySelector(".f1-meta");
    card.title = caption.querySelector("span").textContent;
    card.setAttribute("aria-label", [card.querySelector(".f1-badge"), ...caption.children]
      .map((item) => item.textContent).join(" · "));
  });

  const canvasEl = document.getElementById("fig1-diagram-canvas");
  const svgEl = document.getElementById("fig1-overlay-svg");
  const replayHintEl = document.getElementById("fig1-replay-hint");

  const captured = new Set();

  // Compute exact paper Fig. 1 SVG connectors from live DOM card coordinates
  function drawConnectors() {
    if (!canvasEl || !svgEl) return;
    if (getComputedStyle(svgEl).display === "none") {
      svgEl.innerHTML = "";
      return;
    }

    const base = canvasEl.getBoundingClientRect();
    if (base.width < 100 || base.height < 100) return;

    const topCards = [0, 1, 2, 3, 4].map((i) => canvasEl.querySelector(`.f1-card[data-top-idx="${i}"]`));
    const trapCards = [1, 2, 3, 4].map((i) => canvasEl.querySelector(`.f1-card[data-trap-idx="${i}"]`));
    if (topCards.some((c) => !c) || trapCards.some((c) => !c)) return;

    const topRects = topCards.map((c) => c.getBoundingClientRect());
    const thumbRects = topCards.map((c) => c.querySelector(".f1-thumb").getBoundingClientRect());
    const trapRects = trapCards.map((c) => c.getBoundingClientRect());

    let html = "";

    for (let i = 0; i < 4; i++) {
      const stage = i + 1;
      const a = topRects[i];
      const b = topRects[i + 1];
      const thA = thumbRects[i];
      const tr = trapRects[i];

      const xA = a.right - base.left;
      const xB = b.left - base.left;
      const jx = (xA + xB) / 2;
      const jy = (thA.top + thA.bottom) / 2 - base.top;

      const topBot = Math.max(a.bottom, b.bottom) - base.top;
      const trTop = tr.top - base.top;
      const midY = (topBot + trTop) / 2;
      const tx = (tr.left + tr.right) / 2 - base.left;
      const ty = trTop - 2;
      const r = Math.max(0, Math.min(10, ty - midY - 8));

      const recLit = captured.has(`rec${stage}`) ? "is-lit" : "";
      const trapLit = captured.has(`trap${stage}`) || !hasLiveTraps ? "is-lit" : "";
      const dotLit = recLit || trapLit ? "is-lit" : "";

      // Horizontal segment midpoint for inline "✕ naive" line break
      const mx = (jx + tx) / 2;
      const maskW = Math.min(64, Math.max(46, (tx - jx) * 0.56));

      // 1. Emerald main recovery arrow (clean horizontal spine, no checkmark above dot)
      html += `
        <g class="f1-conn-rec ${recLit}" data-conn-rec="${stage}">
          <line x1="${(xA + 2).toFixed(1)}" y1="${jy.toFixed(1)}" x2="${(xB - 8).toFixed(1)}" y2="${jy.toFixed(1)}"
                stroke="var(--emerald)" stroke-width="2.5" stroke-linecap="round"/>
          <polygon points="${(xB - 9).toFixed(1)},${(jy - 4.8).toFixed(1)} ${(xB - 1).toFixed(1)},${jy.toFixed(1)} ${(xB - 9).toFixed(1)},${(jy + 4.8).toFixed(1)}"
                   fill="var(--emerald)"/>
        </g>`;

      // 2. Crimson naive branch path from bottom of decision dot -> rounded right -> inline "✕ naive" break -> rounded down -> Trap card top center
      const branchD = [
        `M ${jx.toFixed(1)} ${(jy + 5.5).toFixed(1)}`,
        `L ${jx.toFixed(1)} ${(midY - r).toFixed(1)}`,
        `Q ${jx.toFixed(1)} ${midY.toFixed(1)} ${(jx + r).toFixed(1)} ${midY.toFixed(1)}`,
        `L ${(tx - r).toFixed(1)} ${midY.toFixed(1)}`,
        `Q ${tx.toFixed(1)} ${midY.toFixed(1)} ${tx.toFixed(1)} ${(midY + r).toFixed(1)}`,
        `L ${tx.toFixed(1)} ${(ty - 7.5).toFixed(1)}`,
      ].join(" ");

      html += `
        <g class="f1-conn-trap ${trapLit}" data-conn-trap="${stage}">
          <path d="${branchD}" fill="none" stroke="var(--crimson)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <polygon points="${(tx - 4.8).toFixed(1)},${(ty - 8.5).toFixed(1)} ${(tx + 4.8).toFixed(1)},${(ty - 8.5).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}"
                   fill="var(--crimson)"/>
          <rect x="${(mx - maskW / 2).toFixed(1)}" y="${(midY - 9.5).toFixed(1)}" width="${maskW.toFixed(1)}" height="19" rx="4" fill="var(--surface)"/>
          <text x="${mx.toFixed(1)}" y="${(midY + 4).toFixed(1)}" text-anchor="middle" fill="var(--crimson)"
                font-size="11.5" font-family="var(--font-body)" font-weight="700">✕ naive</text>
        </g>`;

      // 3. Branching decision dot right at (jx, jy): white fill, crimson ring, solid center dot (paper Fig. 1)
      html += `
        <g class="f1-conn-dot ${dotLit}" data-conn-dot="${stage}">
          <circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="6" fill="var(--surface)" stroke="var(--crimson)" stroke-width="2.2"/>
          <circle cx="${jx.toFixed(1)}" cy="${jy.toFixed(1)}" r="2.2" fill="var(--crimson)"/>
        </g>`;
    }

    svgEl.setAttribute("viewBox", `0 0 ${base.width.toFixed(1)} ${base.height.toFixed(1)}`);
    svgEl.innerHTML = html;
  }

  function syncConnectorLitState() {
    if (!svgEl) return;
    for (let st = 1; st <= 4; st++) {
      const rLit = captured.has(`rec${st}`);
      const tLit = captured.has(`trap${st}`) || !hasLiveTraps;
      svgEl.querySelector(`[data-conn-rec="${st}"]`)?.classList.toggle("is-lit", rLit);
      svgEl.querySelector(`[data-conn-trap="${st}"]`)?.classList.toggle("is-lit", tLit);
      svgEl.querySelector(`[data-conn-dot="${st}"]`)?.classList.toggle("is-lit", rLit || tLit);
    }
  }

  const ro = new ResizeObserver(() => requestAnimationFrame(drawConnectors));
  ro.observe(canvasEl);
  requestAnimationFrame(drawConnectors);
  window.addEventListener("load", drawConnectors);

  // Build ordered live timeline events
  const events = [
    { key: "start", t: cfg.start.t, kind: "rec", label: "Start · Initial scene", fallback: `${cfg.start.frame}?v=5` },
    ...stages.flatMap((s) => {
      const list = [];
      if (hasLiveTraps && s.failAt !== null && s.failAt !== undefined) {
        list.push({
          key: `trap${s.idx}`, t: s.failAt, kind: "trap",
          label: `Trap ${s.idx} · ${s.trapTitle}`, fallback: `${s.trapFrame}?v=5`, stageIdx: s.idx,
        });
      }
      list.push({
        key: `rec${s.idx}`, t: s.recAt, kind: "rec",
        label: `Stage ${s.idx} · ${s.recTitle}`, fallback: `${s.recFrame}?v=5`, stageIdx: s.idx,
      });
      return list;
    }),
  ].sort((a, b) => a.t - b.t);

  let freezing = false;
  let freezeTimer = null;
  let playing = false;
  let hasAutoStarted = false;
  let manualReplayMode = false;
  let rafId = null;

  function checkLiveCaptures() {
    if (vid.duration) {
      progFill.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`;
    }
    if (!freezing && !manualReplayMode && playing) {
      const ct = vid.currentTime;
      for (const ev of events) {
        if (!captured.has(ev.key) && ct >= ev.t) {
          performCapture(ev);
          break;
        }
      }
    }
    if (playing && !vid.paused) {
      rafId = requestAnimationFrame(checkLiveCaptures);
    } else {
      rafId = null;
    }
  }

  function startRaf() {
    if (rafId === null) rafId = requestAnimationFrame(checkLiveCaptures);
  }

  function stopRaf() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setActiveCard(slotKey) {
    board.querySelectorAll(".f1-card").forEach((c) => c.classList.toggle("is-active", c.dataset.slot === slotKey));
  }

  function revealSlot(ev, grabLive = true) {
    if (captured.has(ev.key)) return;
    captured.add(ev.key);
    const card = board.querySelector(`.f1-card[data-slot="${ev.key}"]`);
    if (card) {
      if (grabLive) {
        const img = card.querySelector("img");
        if (img) img.src = grabVideoFrameDataUrl(ev.fallback);
      }
      card.classList.add("is-captured");
      card.disabled = false;
    }
    syncConnectorLitState();
    countEl.textContent = `${captured.size} / ${totalLiveCaptures}`;
    if (captured.size > 0) replayHintEl?.classList.add("is-ready");
  }

  function triggerShutter(kind, snapLabel) {
    shutter.classList.remove("is-flash", "is-flash--trap");
    void shutter.offsetWidth;
    shutter.classList.add(kind === "trap" ? "is-flash--trap" : "is-flash");
    brackets.classList.add("is-snap");
    snapTag.textContent = snapLabel;
    snapTag.className = `fig1-snap-tag mono ${kind === "trap" ? "fig1-snap-tag--trap" : ""}`;
    snapTag.hidden = false;
  }

  function clearSnapUi() {
    brackets.classList.remove("is-snap");
    snapTag.hidden = true;
  }

  function performCapture(ev) {
    freezing = true;
    vid.pause();
    setActiveCard(ev.key);

    if (ev.kind === "trap") {
      livePill.className = "fig1-live-pill fig1-live-pill--trap";
      liveText.textContent = `✕ ${ev.label}`;
      triggerShutter("trap", `TRAP ${ev.stageIdx} ✕`);
    } else {
      livePill.className = "fig1-live-pill fig1-live-pill--rec";
      liveText.textContent = `✓ ${ev.label}`;
      triggerShutter("rec", ev.key === "start" ? "START" : `STAGE ${ev.stageIdx} ✓`);
    }

    revealSlot(ev, true);

    freezeTimer = setTimeout(() => {
      clearSnapUi();
      freezing = false;
      if (captured.size === totalLiveCaptures) {
        playing = false;
        stopRaf();
        playBtn.textContent = "▶";
        liveText.textContent = "Capture complete · 4 traps cleared";
        return;
      }
      if (playing) vid.play().then(startRaf).catch(() => {});
    }, 520);
  }

  function resetAll(startPlaying = true) {
    clearTimeout(freezeTimer);
    stopRaf();
    freezing = false;
    manualReplayMode = false;
    captured.clear();
    overlayImg.hidden = true;
    clearSnapUi();
    replayHintEl?.classList.remove("is-ready");

    board.querySelectorAll(".f1-card").forEach((c) => {
      c.classList.remove("is-active", "is-captured");
      c.disabled = true;
    });
    syncConnectorLitState();
    countEl.textContent = `0 / ${totalLiveCaptures}`;
    progFill.style.width = "0%";
    livePill.className = "fig1-live-pill";
    liveText.textContent = "P24 · Capturing Traps & Recovery";

    vid.currentTime = 0;
    if (startPlaying) {
      playing = true;
      playBtn.textContent = "❚❚";
      vid.play().then(startRaf).catch(() => {});
    } else {
      playing = false;
      playBtn.textContent = "▶";
      vid.pause();
    }
  }

  vid.addEventListener("timeupdate", () => {
    if (vid.duration) {
      progFill.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`;
    }
    if (freezing || manualReplayMode || !playing) return;
    const ct = vid.currentTime;
    for (const ev of events) {
      if (!captured.has(ev.key) && ct >= ev.t) {
        performCapture(ev);
        break;
      }
    }
  });

  vid.addEventListener("ended", () => {
    stopRaf();
    events.forEach((ev) => revealSlot(ev, false));
    playing = false;
    playBtn.textContent = "▶";
    livePill.className = "fig1-live-pill fig1-live-pill--rec";
    liveText.textContent = "Capture complete · 4 traps cleared";
  });

  playBtn.addEventListener("click", () => {
    if (captured.size === totalLiveCaptures && !manualReplayMode && vid.ended) {
      resetAll(true);
      return;
    }
    if (freezing) return;
    overlayImg.hidden = true;
    playing = !playing;
    playBtn.textContent = playing ? "❚❚" : "▶";
    if (playing) {
      manualReplayMode = captured.size === totalLiveCaptures;
      vid.play().then(startRaf).catch(() => {});
    } else {
      stopRaf();
      vid.pause();
    }
  });

  replayBtn.addEventListener("click", () => resetAll(true));

  board.addEventListener("click", (e) => {
    const card = e.target.closest(".f1-card.is-captured");
    if (!card) return;
    clearTimeout(freezeTimer);
    stopRaf();
    freezing = false;
    clearSnapUi();
    const slot = card.dataset.slot;
    setActiveCard(slot);

    overlayImg.hidden = true;
    manualReplayMode = true;
    const seekT = Number(card.dataset.seek);
    const lead = slot.startsWith("trap") ? 1.8 : 3.0;
    const startSeek = slot === "start" ? 0 : Math.max(0, seekT - lead);
    vid.currentTime = startSeek;
    playing = true;
    playBtn.textContent = "❚❚";
    livePill.className = slot.startsWith("trap") ? "fig1-live-pill fig1-live-pill--trap" : "fig1-live-pill fig1-live-pill--rec";
    liveText.textContent = `Replaying · ${card.querySelector("strong").textContent}`;
    vid.play().then(startRaf).catch(() => {});
  });

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && !hasAutoStarted) {
          hasAutoStarted = true;
          resetAll(true);
          requestAnimationFrame(drawConnectors);
        } else if (!en.isIntersecting && playing && !freezing) {
          vid.pause();
          stopRaf();
          playing = false;
          playBtn.textContent = "▶";
        }
      });
    },
    { threshold: 0.25 }
  );
  io.observe(document.getElementById("p24-studio"));
}
