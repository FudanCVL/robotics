// Curated 16-Task Representative Showcase + Trap-Only Modal with Clickable Real Model Rollouts

const CURATED_IDS = [
  "E03", "E04", "E17", "E20",
  "M25", "M05", "M07", "M18",
  "H04", "H05", "H09", "H07",
  "P24", "P23", "P15", "P11",
];

const PILLAR_NAMES = {
  K: "Kinematics",
  D: "Dynamics",
  M: "Mechanisms",
  T: "Tools & Fields",
  S: "System State",
};

function fmtTerm(term) {
  if (!term) return "—";
  if (term === "tool_budget") return "Budget exhausted";
  if (term === "model_finish") return "Model finish";
  if (term === "model_turn_end") return "Turn ended";
  return term.replace(/_/g, " ");
}

function modelLogoImg(m) {
  return `<img class="mdl-logo ${m.iconMono ? "mdl-logo--mono" : ""}" src="${m.icon}" alt="" width="17" height="17" />`;
}

let openModalFn = null;
let filterByPillarFn = null;

export function openTaskModal(taskId) {
  if (openModalFn) openModalFn(taskId);
}

export function jumpToPillarFilter(pillarCode) {
  if (filterByPillarFn) filterByPillarFn(pillarCode);
}

export function initExplorer(data) {
  const allTasks = data.tasks;
  const models = data.models;
  const tasksById = Object.fromEntries(allTasks.map((t) => [t.id, t]));
  const modelsById = Object.fromEntries(models.map((m) => [m.id, m]));
  const curatedTasks = CURATED_IDS.map((id) => tasksById[id]).filter(Boolean);

  const gridEl = document.getElementById("task-grid");
  const countEl = document.getElementById("explorer-count");
  const tierEl = document.getElementById("filter-tier");
  const pillarEl = document.getElementById("filter-pillar");

  const modalEl = document.getElementById("task-modal");
  const modalIdEl = document.getElementById("modal-id");
  const modalTitleEl = document.getElementById("modal-title");
  const modalBadgesEl = document.getElementById("modal-badges");
  const modalBodyEl = document.getElementById("modal-body");
  const modalCloseBtn = document.getElementById("modal-close");

  const state = {
    tier: "ALL",
    pillar: "ALL",
  };

  function getFiltered() {
    return curatedTasks.filter((t) => {
      if (state.tier !== "ALL" && t.tierCode !== state.tier) return false;
      if (state.pillar !== "ALL" && t.pillar !== state.pillar) return false;
      return true;
    });
  }

  function renderGrid() {
    const visible = getFiltered();

    countEl.textContent =
      visible.length === 0
        ? "No curated highlights match this combination"
        : `Showing ${visible.length} of ${curatedTasks.length} representative tasks (${allTasks.length} in full benchmark)`;

    if (visible.length === 0) {
      gridEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:36px 16px;color:var(--ink-3);">No matching highlights for this Tier + Pillar combination. Reset either filter above.</div>`;
      return;
    }

    gridEl.innerHTML = visible
      .map((t) => {
        const dots = models
          .slice(0, 4)
          .map((m) => {
            const pass = t.models[m.id]?.trap?.solved;
            return `<i class="mdot ${pass ? "is-pass" : ""}" title="${m.name}: ${pass ? "Solved" : "Failed"}"></i>`;
          })
          .join("");
        const rolloutCount = t.modelVideos ? Object.keys(t.modelVideos).length : 0;

        return `
        <button type="button" class="task-card" data-tid="${t.id}">
          <div class="task-thumb">
            <img src="assets/thumbs/${t.id}.jpg?v=5" alt="${t.id} ${t.title}" loading="lazy" />
            <div class="thumb-tl">
              <span class="tbadge">${t.id} · ${t.traps}T</span>
              ${t.pair === "latent" ? `<span class="tbadge tbadge--latent">Latent</span>` : ""}
            </div>
            <div class="thumb-tr">
              ${rolloutCount > 0 ? `<span class="tbadge tbadge--video">▶ ${rolloutCount} Models</span>` : t.hasPairVideo ? `<span class="tbadge tbadge--video">▶ Trap</span>` : ""}
              ${t.hardenedR2 ? `<span class="tbadge tbadge--hardened">R2</span>` : ""}
            </div>
          </div>
          <div class="task-body">
            <div class="task-meta-line">
              <span>${t.pillar} · ${PILLAR_NAMES[t.pillar]}</span>
              <span>${t.theme}</span>
            </div>
            <h3 class="task-title">${t.title}</h3>
            <p class="task-desc">${t.summary}</p>
            <div class="task-foot">
              <span class="model-dots" aria-label="${t.solvedFullCount} of 4 full-suite models solved">${dots}</span>
              <span class="solve-label ${t.solvedFullCount === 0 ? "solve-label--zero" : ""}">
                ${t.solvedFullCount === 0 ? "0/4 unsolved" : `${t.solvedFullCount}/4 solved`}
              </span>
            </div>
          </div>
        </button>`;
      })
      .join("");
  }

  function bindPillGroup(el, key, attr) {
    if (!el) return;
    el.addEventListener("click", (e) => {
      const btn = e.target.closest(".pill");
      if (!btn) return;
      el.querySelectorAll(".pill").forEach((b) => b.classList.toggle("is-active", b === btn));
      state[key] = btn.dataset[attr];
      renderGrid();
    });
  }

  bindPillGroup(tierEl, "tier", "tier");
  bindPillGroup(pillarEl, "pillar", "pillar");

  gridEl.addEventListener("click", (e) => {
    const card = e.target.closest(".task-card");
    if (!card) return;
    showModal(card.dataset.tid);
  });

  filterByPillarFn = (code) => {
    state.pillar = code;
    state.tier = "ALL";
    tierEl?.querySelectorAll(".pill").forEach((b) => b.classList.toggle("is-active", b.dataset.tier === "ALL"));
    pillarEl?.querySelectorAll(".pill").forEach((b) => b.classList.toggle("is-active", b.dataset.pillar === code));
    renderGrid();
    document.getElementById("explorer")?.scrollIntoView({ behavior: "smooth" });
  };

  // ========================================================================
  // TRAP-ONLY TASK MODAL WITH CLICKABLE PER-MODEL ROLLOUT VIDEOS
  // ========================================================================
  function showModal(tid) {
    const t = tasksById[tid];
    if (!t) return;

    modalIdEl.textContent = t.id;
    modalTitleEl.textContent = t.title;
    modalBadgesEl.innerHTML = `
      <span class="mono-pill">${t.tier} · ${t.traps} Trap${t.traps > 1 ? "s" : ""}</span>
      <span class="mono-pill">${t.pillar} · ${PILLAR_NAMES[t.pillar]}</span>
      <span class="mono-pill">${t.theme}</span>
      <span class="mono-pill" style="${t.pair === "latent" ? "background:var(--crimson-soft);color:var(--crimson);border-color:var(--crimson-border);" : ""}">${t.pair === "latent" ? "Latent Physics" : "Parametric Geometry"}</span>
      <span class="mono-pill">Budget ${t.budget} calls</span>
      <span class="mono-pill">Reference Trap ${t.oracleTrapS}s</span>
      ${t.hardenedR2 ? `<span class="mono-pill" style="background:var(--brass-soft);color:var(--brass);">R2 Hardened</span>` : ""}
    `;

    // Build available Trap video sources: Reference Trap + each model rollout
    const sources = [];
    if (t.hasPairVideo) {
      sources.push({
        key: "ref",
        label: "Reference Trap",
        iconHtml: `<img class="mdl-logo mdl-logo--ref" src="assets/favicon.svg" alt="" width="17" height="17" />`,
        video: `assets/videos/pairs/${t.id}_trap.mp4?v=5`,
        solved: true,
        badgeHtml: `<span class="status-pill status-pill--solved">REFERENCE · MPS 100%</span>`,
        metaText: `14-DoF Scripted Trap Demo · Oracle ${t.oracleTrapS} s`,
      });
    }
    const mvMap = t.modelVideos || {};
    models.forEach((m) => {
      const mv = mvMap[m.id];
      const ep = t.models[m.id]?.trap;
      if (!mv || !ep) return;
      sources.push({
        key: m.id,
        label: m.short,
        fullName: m.name,
        iconHtml: modelLogoImg(m),
        video: `${mv.video}?v=5`,
        solved: ep.solved,
        badgeHtml: `<span class="status-pill ${ep.solved ? "status-pill--solved" : "status-pill--failed"}">${ep.solved ? "SOLVED" : "FAIL"} · ${ep.mps.toFixed(0)}% MPS</span>`,
        metaText: `${m.name} · ${ep.calls}/${ep.budget} calls · ${mv.speed}× 3-View RTX · ${fmtTerm(ep.term)}`,
      });
    });

    let activeKey = sources.length > 0 ? sources[0].key : null;

    const switcherHtml = sources.length > 0
      ? `<div class="modal-switcher" id="modal-switcher" role="tablist" aria-label="Select Trap video source">
          ${sources
            .map(
              (s) => `
            <button type="button" class="modal-src-btn ${s.key === activeKey ? "is-active" : ""}" data-src="${s.key}" role="tab" aria-selected="${s.key === activeKey}">
              ${s.iconHtml}
              <span>${s.label}</span>
              ${s.key !== "ref" ? `<i class="modal-src-dot ${s.solved ? "modal-src-dot--pass" : "modal-src-dot--fail"}"></i>` : ""}
            </button>`
            )
            .join("")}
        </div>`
      : "";

    const stageHtml = sources.length > 0
      ? `<div class="modal-stage-card" id="modal-stage-card">
          <div class="modal-stage-head">
            <div class="modal-stage-title" id="modal-stage-title"></div>
            <span class="mono-dim" id="modal-stage-meta"></span>
          </div>
          <div class="modal-stage-media">
            <video id="modal-player" controls autoplay muted loop playsinline poster="assets/thumbs/${t.id}.jpg?v=5"></video>
          </div>
        </div>`
      : `<div class="modal-stage-card">
          <div class="modal-stage-media">
            <img src="assets/thumbs/${t.id}.jpg?v=5" alt="${t.id} ${t.title}" />
          </div>
        </div>`;

    const rowsHtml = models
      .map((m) => {
        const tr = t.models[m.id]?.trap;
        const hasVid = Boolean(mvMap[m.id]);
        const fmtRes = (ep) => {
          if (!ep) return `<span class="mono-dim">—</span>`;
          const cls = ep.solved ? "status-pill--solved" : "status-pill--failed";
          return `<span class="status-pill ${cls}">${ep.solved ? "SOLVED" : "FAIL"}</span> <span class="mono-dim">${ep.mps.toFixed(0)}% MPS · ${ep.calls}/${ep.budget}</span>`;
        };
        return `
        <tr class="modal-model-row ${hasVid ? "is-clickable" : ""}" ${hasVid ? `data-watch="${m.id}" title="Click to watch ${m.name}'s rollout video"` : ""}>
          <td><span class="mdl-cell">${modelLogoImg(m)}${m.name}</span></td>
          <td>${fmtRes(tr)}</td>
          <td class="r mono">${tr ? `${tr.plateau.toFixed(0)}%` : "—"}</td>
          <td class="r mono">${tr ? fmtTerm(tr.term) : "—"}</td>
          <td class="r">${hasVid ? `<span class="modal-watch-btn">▶ Watch</span>` : `<span class="mono-dim">—</span>`}</td>
        </tr>`;
      })
      .join("");

    modalBodyEl.innerHTML = `
      ${switcherHtml}
      ${stageHtml}
      <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-md);padding:14px 16px;">
        <div class="mono-dim" style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">Chained Physical Trap Summary</div>
        <p style="margin:0;font-size:0.94rem;line-height:1.58;color:var(--ink);">${t.summary}</p>
      </div>
      <div class="table-scroll">
        <table class="data-table data-table--compact">
          <thead>
            <tr>
              <th>Model (seed 0)</th>
              <th>Trap Result</th>
              <th class="r">Plateau</th>
              <th class="r">Termination</th>
              <th class="r">Rollout</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    function selectSource(key) {
      const srcObj = sources.find((s) => s.key === key);
      if (!srcObj) return;
      activeKey = key;

      const stageCard = document.getElementById("modal-stage-card");
      const titleEl = document.getElementById("modal-stage-title");
      const metaEl = document.getElementById("modal-stage-meta");
      const player = document.getElementById("modal-player");

      stageCard?.classList.toggle("is-solved", Boolean(srcObj.solved));
      if (titleEl) titleEl.innerHTML = `${srcObj.iconHtml}<span>${srcObj.fullName || srcObj.label}</span> ${srcObj.badgeHtml}`;
      if (metaEl) metaEl.textContent = srcObj.metaText;
      if (player) {
        player.src = srcObj.video;
        player.load();
        player.play().catch(() => {});
      }

      modalBodyEl.querySelectorAll(".modal-src-btn").forEach((b) => {
        const on = b.dataset.src === key;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", String(on));
      });
      modalBodyEl.querySelectorAll(".modal-model-row").forEach((r) => {
        const on = r.dataset.watch === key;
        r.classList.toggle("is-watching", on);
        const btn = r.querySelector(".modal-watch-btn");
        if (btn) btn.textContent = on ? "● Playing" : "▶ Watch";
      });
    }

    if (activeKey) selectSource(activeKey);

    modalBodyEl.onclick = (e) => {
      const srcBtn = e.target.closest(".modal-src-btn");
      if (srcBtn) {
        selectSource(srcBtn.dataset.src);
        return;
      }
      const row = e.target.closest(".modal-model-row[data-watch]");
      if (row) {
        selectSource(row.dataset.watch);
        document.getElementById("modal-stage-card")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };

    modalEl.hidden = false;
    document.body.style.overflow = "hidden";
    modalCloseBtn.focus();
  }

  function closeModal() {
    if (modalEl.hidden) return;
    modalEl.querySelectorAll("video").forEach((v) => v.pause());
    modalEl.hidden = true;
    document.body.style.overflow = "";
  }

  modalCloseBtn.addEventListener("click", closeModal);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  openModalFn = showModal;
  renderGrid();
}
