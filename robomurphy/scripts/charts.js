// Pillars Strip, Sortable Leaderboard Table, and 5 Scroll-Animated Rising SVG Charts

import { openTaskModal, jumpToPillarFilter } from "./explorer.js";

function modelLogoHtml(m) {
  return `<img class="mdl-logo ${m.iconMono ? "mdl-logo--mono" : ""}" src="${m.icon}" alt="" width="18" height="18" />`;
}

function harnessLogoHtml(m) {
  return `<span class="harness-cell"><img class="harness-logo" src="${m.harnessIcon}" alt="" width="15" height="15" /><span>${m.harness}</span></span>`;
}

export function initPillars(data) {
  const el = document.getElementById("pillars-grid");
  el.innerHTML = data.pillars
    .map((p) => {
      const latPct = Math.round((p.latent / p.count) * 100);
      return `
      <article class="pillar-card motion-reveal" style="--p-col:${p.color};">
        <div class="pillar-top">
          <span class="pillar-code">${p.code}</span>
          <span class="pillar-cnt">${p.count} tasks</span>
        </div>
        <h4>${p.name}</h4>
        <div class="pillar-split">
          <div class="pillar-bar" title="${p.latent} latent / ${p.parametric} parametric">
            <i class="anim-fill-x" style="--w:${latPct}%;"></i>
          </div>
          <div class="pillar-split-meta">
            <span>${p.latent} latent</span>
            <span>${p.parametric} param.</span>
          </div>
        </div>
        <button type="button" class="pillar-jump" data-pillar="${p.code}">Filter ${p.code} tasks →</button>
      </article>`;
    })
    .join("");

  el.addEventListener("click", (e) => {
    const btn = e.target.closest(".pillar-jump");
    if (!btn) return;
    jumpToPillarFilter(btn.dataset.pillar);
  });
}

export function initLeaderboardAndCharts(data) {
  const tooltip = document.getElementById("chart-tooltip");

  function showTip(evt, html) {
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    const x = Math.min(window.innerWidth - tooltip.offsetWidth - 14, evt.clientX + 14);
    const y = Math.min(window.innerHeight - tooltip.offsetHeight - 14, evt.clientY + 14);
    tooltip.style.left = `${Math.max(10, x)}px`;
    tooltip.style.top = `${Math.max(10, y)}px`;
  }
  function hideTip() {
    tooltip.hidden = true;
  }

  // ========================================================================
  // SORTABLE LEADERBOARD TABLE
  // ========================================================================
  const lbTable = document.getElementById("lb-table");
  const lbModeToggle = document.getElementById("lb-mode-toggle");

  let lbMode = "main";
  let sortKey = "allTrap";
  let sortAsc = false;

  const fullModels = data.models.filter((m) => !m.partial);
  const partialModels = data.models.filter((m) => m.partial);

  function sortList(list, key, asc) {
    return [...list].sort((a, b) => {
      const av = typeof key === "function" ? key(a) : a[key];
      const bv = typeof key === "function" ? key(b) : b[key];
      return asc ? av - bv : bv - av;
    });
  }

  const MAIN_COLS = [
    { key: "name", label: "Model", align: "", sortable: false },
    { key: "harness", label: "Harness", align: "", sortable: false },
    { key: "cov", label: "Cov.", align: "c", sortable: false },
    { key: "easy", label: "Easy (1T)", align: "r", sortable: true, get: (m) => m.easy[0] },
    { key: "medium", label: "Med (2T)", align: "r", sortable: true, get: (m) => m.medium[0] },
    { key: "hard", label: "Hard (3T)", align: "r", sortable: true, get: (m) => m.hard[0] },
    { key: "pro", label: "Pro (4T)", align: "r", sortable: true, get: (m) => (m.pro ? m.pro[0] : -1) },
    { key: "allTrap", label: "All SR (MPS)", align: "r", sortable: true, get: (m) => m.allTrap },
    { key: "calls", label: "Calls", align: "r", sortable: true, get: (m) => m.calls },
    { key: "tokensK", label: "Out Tok.", align: "r", sortable: true, get: (m) => m.tokensK },
    { key: "plateau", label: "Plateau", align: "r", sortable: true, get: (m) => m.plateau },
    { key: "crr", label: "CRR", align: "r", sortable: true, get: (m) => m.crr },
  ];

  const CF_COLS = [
    { key: "name", label: "Model", align: "", sortable: false },
    { key: "pairs", label: "Pairs", align: "r", sortable: false },
    { key: "trapSr", label: "Trap SR", align: "r", sortable: true, get: (m) => m.pairedTrapSr ?? m.allTrap },
    { key: "normalSr", label: "Norm. SR", align: "r", sortable: true, get: (m) => m.normalSr },
    { key: "deltaSr", label: "ΔSR (Gap)", align: "r", sortable: true, get: (m) => m.deltaSr },
    { key: "pcs", label: "PCS", align: "r", sortable: true, get: (m) => m.pcs },
    { key: "far", label: "Over-Caution (FAR)", align: "r", sortable: true, get: (m) => m.far },
    { key: "timeX", label: "Time×", align: "r", sortable: true, get: (m) => m.timeX },
    { key: "trapOnly", label: "Trap-Only", align: "r", sortable: true, get: (m) => m.trapOnly },
    { key: "baseFail", label: "Base Fail", align: "r", sortable: true, get: (m) => m.baseFail },
    { key: "revGap", label: "Rev. Gap", align: "r", sortable: true, get: (m) => m.revGap },
  ];

  function renderLeaderboard() {
    const cols = lbMode === "main" ? MAIN_COLS : CF_COLS;
    const activeCol = cols.find((c) => c.key === sortKey) || cols.find((c) => c.sortable);
    const orderedFull = sortList(fullModels, activeCol.get, sortAsc);

    const headHtml = cols
      .map((c) => {
        const arrow = c.sortable && c.key === activeCol.key ? (sortAsc ? " ↑" : " ↓") : "";
        return `<th class="${c.align} ${c.sortable ? "is-sortable" : ""}" data-sort="${c.key}">${c.label}${arrow}</th>`;
      })
      .join("");

    let bodyHtml = "";

    if (lbMode === "main") {
      bodyHtml += `
        <tr class="row-ref">
          <td><span class="mdl-cell"><img class="mdl-logo mdl-logo--ref" src="assets/favicon.svg" alt="" width="18" height="18" />Reference Controller</span></td>
          <td>Scripted IK</td>
          <td class="c mono">101</td>
          <td class="r mono">100.0</td><td class="r mono">100.0</td><td class="r mono">100.0</td><td class="r mono">100.0</td>
          <td class="r mono"><strong>100.0</strong> <span class="sub-val">(100)</span></td>
          <td class="r mono">—</td><td class="r mono">—</td><td class="r mono">—</td><td class="r mono">—</td>
        </tr>`;

      const rowFn = (m, isPartial) => {
        const fmtPair = (arr) =>
          arr ? `${arr[0].toFixed(1)}<span class="sub-val">(${arr[1].toFixed(0)})</span>` : `<span class="mono-dim">—</span>`;
        return `
          <tr class="${isPartial ? "row-partial" : ""}">
            <td><span class="mdl-cell">${modelLogoHtml(m)}${m.name}</span></td>
            <td>${harnessLogoHtml(m)}</td>
            <td class="c mono">${m.cov}</td>
            <td class="r mono">${fmtPair(m.easy)}</td>
            <td class="r mono">${fmtPair(m.medium)}</td>
            <td class="r mono">${fmtPair(m.hard)}</td>
            <td class="r mono">${fmtPair(m.pro)}</td>
            <td class="r mono">
              <span class="bar-cell">
                <span class="mini-bar"><i class="anim-fill-x" style="--w:${m.allTrap}%;background:${m.color}"></i></span>
                <strong>${m.allTrap.toFixed(1)}</strong><span class="sub-val">(${m.allMps.toFixed(1)})</span>
              </span>
            </td>
            <td class="r mono">${m.calls.toFixed(1)}</td>
            <td class="r mono">${m.tokensK.toFixed(1)}K</td>
            <td class="r mono">${Math.round(m.plateau)}%</td>
            <td class="r mono">${m.crr.toFixed(1)}%</td>
          </tr>`;
      };

      bodyHtml += orderedFull.map((m) => rowFn(m, false)).join("");
      bodyHtml += partialModels.map((m) => rowFn(m, true)).join("");
    } else {
      const rowFn = (m, isPartial) => `
        <tr class="${isPartial ? "row-partial" : ""}">
          <td><span class="mdl-cell">${modelLogoHtml(m)}${m.name}</span></td>
          <td class="r mono">${m.pairs}</td>
          <td class="r mono">${(m.pairedTrapSr ?? m.allTrap).toFixed(1)}%</td>
          <td class="r mono"><strong>${m.normalSr.toFixed(1)}%</strong></td>
          <td class="r mono" style="color:var(--crimson);font-weight:600;">+${m.deltaSr.toFixed(1)} pp</td>
          <td class="r mono">${m.pcs.toFixed(1)}%</td>
          <td class="r mono">
            <span class="bar-cell">
              <span class="mini-bar"><i class="anim-fill-x" style="--w:${m.far}%;background:var(--brass)"></i></span>
              ${m.far.toFixed(1)}%
            </span>
          </td>
          <td class="r mono">${m.timeX.toFixed(1)}×</td>
          <td class="r mono">${m.trapOnly.toFixed(1)}%</td>
          <td class="r mono">${m.baseFail.toFixed(1)}%</td>
          <td class="r mono">${m.revGap.toFixed(1)}%</td>
        </tr>`;
      bodyHtml += orderedFull.map((m) => rowFn(m, false)).join("");
      bodyHtml += partialModels.map((m) => rowFn(m, true)).join("");
    }

    lbTable.innerHTML = `<thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody>`;
  }

  lbTable.addEventListener("click", (e) => {
    const th = e.target.closest("th.is-sortable");
    if (!th) return;
    const k = th.dataset.sort;
    if (sortKey === k) sortAsc = !sortAsc;
    else {
      sortKey = k;
      sortAsc = k === "calls" || k === "tokensK" || k === "plateau" || k === "far" || k === "baseFail";
    }
    renderLeaderboard();
  });

  lbModeToggle.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    lbMode = btn.dataset.lb;
    sortKey = lbMode === "main" ? "allTrap" : "pcs";
    sortAsc = false;
    lbModeToggle.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderLeaderboard();
  });

  renderLeaderboard();

  // ========================================================================
  // 5-TAB SCROLL-ANIMATED RISING SVG CHARTS
  // ========================================================================
  const workbenchEl = document.getElementById("charts-workbench");
  const chartTabsEl = document.getElementById("chart-tabs");
  const subCtrlEl = document.getElementById("chart-subcontrols");
  const stageEl = document.getElementById("chart-stage");
  const capEl = document.getElementById("chart-caption");

  let activeChart = "tiers";
  let tierMetric = "sr";
  let chartInView = false;

  // Trigger rising bar / sweeping line CSS transitions cleanly when visible
  function triggerChartRise() {
    stageEl.classList.remove("is-animated");
    if (!chartInView) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        stageEl.classList.add("is-animated");
      });
    });
  }

  const chartIo = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          chartInView = true;
          triggerChartRise();
          chartIo.unobserve(en.target);
        }
      });
    },
    { threshold: 0.2 }
  );
  chartIo.observe(workbenchEl);

  function bindTipTargets(container) {
    container.querySelectorAll("[data-tip]").forEach((el) => {
      el.addEventListener("mouseenter", (e) => showTip(e, el.dataset.tip));
      el.addEventListener("mousemove", (e) => showTip(e, el.dataset.tip));
      el.addEventListener("mouseleave", hideTip);
    });
  }

  // CHART 1: TIER DECAY (RISING BARS)
  function renderTierChart() {
    subCtrlEl.innerHTML = `
      <div class="segmented segmented--sm" id="tier-metric-seg">
        <button type="button" class="seg-btn ${tierMetric === "sr" ? "is-active" : ""}" data-m="sr">Trap SR (%)</button>
        <button type="button" class="seg-btn ${tierMetric === "mps" ? "is-active" : ""}" data-m="mps">Progress MPS (%)</button>
        <button type="button" class="seg-btn ${tierMetric === "calls" ? "is-active" : ""}" data-m="calls">Mean Calls</button>
      </div>`;

    document.getElementById("tier-metric-seg").addEventListener("click", (e) => {
      const b = e.target.closest(".seg-btn");
      if (!b) return;
      tierMetric = b.dataset.m;
      renderTierChart();
    });

    const W = 940, H = 340;
    const pad = { t: 44, r: 24, b: 48, l: 54 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;

    const tiers = [
      { key: "easy", code: "E", label: "Easy (1 Trap)", n: 26 },
      { key: "medium", code: "M", label: "Medium (2 Traps)", n: 25 },
      { key: "hard", code: "H", label: "Hard (3 Traps)", n: 25 },
      { key: "pro", code: "P", label: "Pro (4 Traps)", n: 25 },
    ];

    const maxY = tierMetric === "calls" ? 260 : 100;
    const ticks = tierMetric === "calls" ? [0, 65, 130, 195, 260] : [0, 25, 50, 75, 100];
    const yOf = (v) => pad.t + ch - (v / maxY) * ch;

    const models = data.models;
    const groupW = cw / tiers.length;
    const barGap = 5;
    const barW = Math.min(30, (groupW - 44 - barGap * (models.length - 1)) / models.length);

    let grid = ticks
      .map(
        (tv) => `
      <line x1="${pad.l}" y1="${yOf(tv)}" x2="${W - pad.r}" y2="${yOf(tv)}" stroke="var(--line)" stroke-dasharray="${tv === 100 && tierMetric !== "calls" ? "4 4" : "0"}"/>
      <text x="${pad.l - 10}" y="${yOf(tv) + 4}" text-anchor="end" fill="var(--ink-3)" font-size="11" font-family="var(--font-mono)">${tv}${tierMetric === "calls" ? "" : "%"}</text>`
      )
      .join("");

    if (tierMetric !== "calls") {
      grid += `<text x="${W - pad.r}" y="${yOf(100) - 7}" text-anchor="end" fill="var(--emerald)" font-size="11" font-family="var(--font-mono)">Reference controller 100%</text>`;
    }

    let bars = "";
    let animIdx = 0;
    tiers.forEach((tr, ti) => {
      const gx = pad.l + ti * groupW + (groupW - (models.length * barW + (models.length - 1) * barGap)) / 2;
      bars += `<text x="${pad.l + (ti + 0.5) * groupW}" y="${H - 16}" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="600">${tr.label}</text>`;

      models.forEach((m, mi) => {
        let val = null;
        if (tierMetric === "calls") val = m.tierCalls[tr.code];
        else if (m[tr.key]) val = tierMetric === "sr" ? m[tr.key][0] : m[tr.key][1];

        const bx = gx + mi * (barW + barGap);
        if (val === null || val === undefined) {
          bars += `<text x="${bx + barW / 2}" y="${yOf(0) - 6}" text-anchor="middle" fill="var(--ink-3)" font-size="10" font-family="var(--font-mono)">n/a</text>`;
          return;
        }
        const bh = Math.max(2, yOf(0) - yOf(val));
        const by = yOf(0) - bh;
        const delay = (animIdx++) * 26;
        const unit = tierMetric === "calls" ? " calls" : "%";
        const tip = `<strong>${m.name}</strong><br>${tr.label}: <strong>${val.toFixed(1)}${unit}</strong>${m.partial ? "<br><em>Partial quota coverage</em>" : ""}`;
        bars += `
          <g data-tip="${tip.replace(/"/g, "&quot;")}" style="cursor:pointer;">
            <rect class="svg-rise-y" style="--d:${delay}ms;" x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="4" fill="${m.color}" fill-opacity="${m.partial ? 0.42 : 0.92}" stroke="${m.color}" stroke-width="${m.partial ? 1.5 : 0}" stroke-dasharray="${m.partial ? "3 2" : "0"}"/>
            <text class="svg-fade-in" style="--d:${delay + 180}ms;" x="${bx + barW / 2}" y="${by - 6}" text-anchor="middle" fill="var(--ink-2)" font-size="10" font-family="var(--font-mono)" font-weight="600">${Math.round(val)}</text>
          </g>`;
      });
    });

    const legend = models
      .map(
        (m, idx) => `
      <g transform="translate(${pad.l + idx * 168}, 10)">
        <image class="${m.iconMono ? "mdl-logo--mono" : ""}" href="${m.icon}" x="0" y="0" width="15" height="15"/>
        <text x="20" y="12" fill="var(--ink-2)" font-size="11.5" font-weight="600">${m.short}</text>
        <line x1="20" y1="17" x2="78" y2="17" stroke="${m.color}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${m.partial ? "4 2" : "0"}"/>
      </g>`
      )
      .join("");

    stageEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tier breakdown chart">${legend}${grid}${bars}</svg>`;
    capEl.innerHTML =
      tierMetric === "calls"
        ? `Tool calls ~3× from Easy (38–54) to Pro (130–182) as trap depth rises.`
        : `Success drops steeply from 1-trap Easy to 4-trap Pro; Pro MPS stays >20 pp above SR. Dashed = Kimi partial run.`;
    bindTipTargets(stageEl);
    triggerChartRise();
  }

  // CHART 2: PILLAR BOTTLENECK (RISING PAIRED BARS)
  function renderPillarChart() {
    subCtrlEl.innerHTML = `<span class="mono-pill" style="background:var(--crimson-soft);color:var(--crimson);border-color:var(--crimson-border);">Solid = Trap SR · Dashed = Paired Normal SR</span>`;

    const W = 940, H = 350;
    const pad = { t: 48, r: 24, b: 56, l: 54 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;
    const yOf = (v) => pad.t + ch - (v / 100) * ch;

    const pillars = data.pillars;
    const models = fullModels;
    const groupW = cw / pillars.length;
    const barGap = 5;
    const barW = Math.min(28, (groupW - 36 - barGap * (models.length - 1)) / models.length);

    const dX = pad.l + 1 * groupW + 6;
    const highlight = `
      <rect x="${dX}" y="${pad.t - 8}" width="${groupW - 12}" height="${ch + 14}" rx="10" fill="var(--crimson-soft)" stroke="var(--crimson-border)" stroke-dasharray="4 3"/>
      <text x="${dX + (groupW - 12) / 2}" y="${pad.t + 9}" text-anchor="middle" fill="var(--crimson)" font-size="10.5" font-family="var(--font-mono)" font-weight="700">D gap: −41 to −77 pp</text>`;

    const grid = [0, 25, 50, 75, 100]
      .map(
        (tv) => `
      <line x1="${pad.l}" y1="${yOf(tv)}" x2="${W - pad.r}" y2="${yOf(tv)}" stroke="var(--line)"/>
      <text x="${pad.l - 10}" y="${yOf(tv) + 4}" text-anchor="end" fill="var(--ink-3)" font-size="11" font-family="var(--font-mono)">${tv}%</text>`
      )
      .join("");

    let bars = "";
    let animIdx = 0;
    pillars.forEach((p, pi) => {
      const gx = pad.l + pi * groupW + (groupW - (models.length * barW + (models.length - 1) * barGap)) / 2;
      bars += `<text x="${pad.l + (pi + 0.5) * groupW}" y="${H - 26}" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="700">${p.code} · ${p.short}</text>`;
      bars += `<text x="${pad.l + (pi + 0.5) * groupW}" y="${H - 10}" text-anchor="middle" fill="var(--ink-3)" font-size="10.5" font-family="var(--font-mono)">${p.latent}/${p.count} latent</text>`;

      models.forEach((m, mi) => {
        const sc = data.pillarScores[m.id][p.code];
        const bx = gx + mi * (barW + barGap);
        const normH = Math.max(2, yOf(0) - yOf(sc.normal));
        const trapH = Math.max(2, yOf(0) - yOf(sc.trap));
        const gap = (sc.normal - sc.trap).toFixed(1);
        const delay = (animIdx++) * 22;
        const tip = `<strong>${m.name} · ${p.code} (${p.short})</strong><br>Trap SR: <strong>${sc.trap}%</strong> (MPS ${sc.mps}%)<br>Normal SR: <strong>${sc.normal}%</strong><br>Trap–Normal Gap: <strong>−${gap} pp</strong>`;
        bars += `
          <g data-tip="${tip.replace(/"/g, "&quot;")}" style="cursor:pointer;">
            <rect class="svg-rise-y" style="--d:${delay}ms;" x="${bx}" y="${yOf(0) - normH}" width="${barW}" height="${normH}" rx="4" fill="${m.color}" fill-opacity="0.14" stroke="${m.color}" stroke-width="1.3" stroke-dasharray="3 2"/>
            <rect class="svg-rise-y" style="--d:${delay + 70}ms;" x="${bx}" y="${yOf(0) - trapH}" width="${barW}" height="${trapH}" rx="4" fill="${m.color}" fill-opacity="0.93"/>
          </g>`;
      });
    });

    const legend = models
      .map(
        (m, idx) => `
      <g transform="translate(${pad.l + idx * 190}, 10)">
        <image class="${m.iconMono ? "mdl-logo--mono" : ""}" href="${m.icon}" x="0" y="0" width="15" height="15"/>
        <text x="20" y="12" fill="var(--ink-2)" font-size="11.5" font-weight="600">${m.name}</text>
        <line x1="20" y1="17" x2="108" y2="17" stroke="${m.color}" stroke-width="2.6" stroke-linecap="round"/>
      </g>`
      )
      .join("");

    stageEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pillar Trap vs Normal comparison">${highlight}${legend}${grid}${bars}</svg>`;
    capEl.innerHTML = `<strong>Implicit Dynamics (D)</strong> is the universal bottleneck: 21/22 latent physics, −41 to −77 pp Trap–Normal gap.`;
    bindTipTargets(stageEl);
    triggerChartRise();
  }

  // CHART 3: COUNTERFACTUAL ATTRIBUTION (EXPAND-X) & OVER-CAUTION FAR (RISE-Y)
  function renderCounterfactualChart() {
    subCtrlEl.innerHTML = `<span class="mono-pill">Matched seed 0 pairs · n=101 (*n=35)</span>`;

    const W = 940, H = 330;
    const leftW = 540;
    const rightX = 595, rightW = 320;
    const models = data.models;

    const segs = [
      { key: "pcs", label: "PCS (both pass)", color: "#1E6B52" },
      { key: "trapOnly", label: "Trap-only fail", color: "#354C60" },
      { key: "baseFail", label: "Base control fail", color: "#94232A" },
      { key: "revGap", label: "Reverse gap", color: "#B07D3B" },
    ];

    let leftSvg = `<text x="14" y="20" fill="var(--ink)" font-size="13" font-weight="700">(a) Counterfactual Outcome Decomposition</text>`;
    const lx = 115, lw = leftW - lx - 16, rowH = 38, topY = 52;

    models.forEach((m, i) => {
      const y = topY + i * (rowH + 14);
      leftSvg += `<image class="${m.iconMono ? "mdl-logo--mono" : ""}" href="${m.icon}" x="12" y="${y + 11}" width="15" height="15"/>`;
      leftSvg += `<text x="33" y="${y + 23}" text-anchor="start" fill="var(--ink)" font-size="11.5" font-weight="600">${m.short}</text>`;
      let acc = 0;
      segs.forEach((s, si) => {
        const val = m[s.key];
        const w = (val / 100) * lw;
        const delay = i * 70 + si * 40;
        const tip = `<strong>${m.name}</strong><br>${s.label}: <strong>${val.toFixed(1)}%</strong>`;
        if (w > 1) {
          leftSvg += `
            <g data-tip="${tip.replace(/"/g, "&quot;")}" style="cursor:pointer;">
              <rect class="svg-grow-x" style="--d:${delay}ms;" x="${lx + acc}" y="${y + 4}" width="${w}" height="${rowH - 8}" fill="${s.color}" rx="2"/>
              ${w > 34 ? `<text class="svg-fade-in" style="--d:${delay + 200}ms;" x="${lx + acc + w / 2}" y="${y + 23}" text-anchor="middle" fill="#fff" font-size="10.5" font-family="var(--font-mono)" font-weight="600">${Math.round(val)}%</text>` : ""}
            </g>`;
        }
        acc += w;
      });
    });

    segs.forEach((s, i) => {
      const lx0 = 14 + i * 130;
      leftSvg += `<rect x="${lx0}" y="${H - 22}" width="10" height="10" rx="2" fill="${s.color}"/>`;
      leftSvg += `<text x="${lx0 + 14}" y="${H - 13}" fill="var(--ink-2)" font-size="10.5">${s.label}</text>`;
    });

    let rightSvg = `<text x="${rightX}" y="20" fill="var(--ink)" font-size="13" font-weight="700">(b) Nominal Over-Caution (FAR &amp; Time×)</text>`;
    const rTop = 58, rH = 212;
    const rY = (v) => rTop + rH - (v / 100) * rH;
    const bw = 42, bgap = 18;

    [0, 50, 100].forEach((tv) => {
      rightSvg += `<line x1="${rightX}" y1="${rY(tv)}" x2="${rightX + rightW}" y2="${rY(tv)}" stroke="var(--line)"/>`;
    });

    models.forEach((m, i) => {
      const bx = rightX + 14 + i * (bw + bgap);
      const bh = (m.far / 100) * rH;
      const by = rY(m.far);
      const delay = i * 75;
      const tip = `<strong>${m.name}</strong><br>False-Alarm Rate (FAR): <strong>${m.far.toFixed(1)}%</strong><br>Mean Normal Duration: <strong>${m.timeX.toFixed(1)}× oracle</strong>`;
      rightSvg += `
        <g data-tip="${tip.replace(/"/g, "&quot;")}" style="cursor:pointer;">
          <rect class="svg-rise-y" style="--d:${delay}ms;" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="5" fill="${m.color}" fill-opacity="0.9"/>
          <text class="svg-fade-in" style="--d:${delay + 200}ms;" x="${bx + bw / 2}" y="${by - 6}" text-anchor="middle" fill="var(--ink)" font-size="11" font-family="var(--font-mono)" font-weight="700">${Math.round(m.far)}%</text>
          <rect class="svg-fade-in" style="--d:${delay + 220}ms;" x="${bx + 2}" y="${by - 32}" width="${bw - 4}" height="16" rx="4" fill="var(--surface-2)" stroke="var(--line-2)"/>
          <text class="svg-fade-in" style="--d:${delay + 220}ms;" x="${bx + bw / 2}" y="${by - 21}" text-anchor="middle" fill="var(--ink-2)" font-size="9.5" font-family="var(--font-mono)" font-weight="600">${m.timeX.toFixed(1)}×</text>
          <text x="${bx + bw / 2}" y="${rTop + rH + 18}" text-anchor="middle" fill="var(--ink-2)" font-size="10.5" font-weight="600">${m.short.split(" ")[0]}</text>
          <text x="${bx + bw / 2}" y="${rTop + rH + 31}" text-anchor="middle" fill="var(--ink-3)" font-size="10" font-family="var(--font-mono)">${m.short.split(" ")[1] || ""}</text>
        </g>`;
    });

    stageEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Counterfactual failure attribution and over-caution">${leftSvg}${rightSvg}</svg>`;
    capEl.innerHTML = `Astra models show only 3–4% base control failure (errors are trap-driven), yet over-probe 21%–25% of Normal scenes (2.2×–2.5× time).`;
    bindTipTargets(stageEl);
    triggerChartRise();
  }

  // CHART 4: MILESTONE SURVIVAL (LINE DRAW) & PLATEAUS (GROW-X)
  function renderSurvivalChart() {
    subCtrlEl.innerHTML = `<span class="mono-pill">Pooled full-suite Trap runs (n=404) · Median plateau 89.1%</span>`;

    const W = 940, H = 340;
    const pad = { t: 42, r: 34, b: 48, l: 56 };
    const leftEnd = 520;
    const cw = leftEnd - pad.l;
    const ch = H - pad.t - pad.b;

    const xOf = (pct) => pad.l + (pct / 100) * cw;
    const yOf = (pct) => pad.t + ch - (pct / 100) * ch;

    const tierStyle = [
      { key: "E", label: "Easy (64%)", color: "#76726A", dy: 4 },
      { key: "M", label: "Medium (46%)", color: "#AE7B34", dy: -3 },
      { key: "H", label: "Hard (44%)", color: "#C05A4B", dy: 11 },
      { key: "P", label: "Pro (27%)", color: "#94232A", dy: 4 },
    ];

    let leftSvg = `<text x="${pad.l}" y="20" fill="var(--ink)" font-size="13" font-weight="700">(a) Milestone Survival Across Difficulty Tiers</text>`;
    [0, 25, 50, 75, 100].forEach((v) => {
      leftSvg += `<line x1="${pad.l}" y1="${yOf(v)}" x2="${leftEnd}" y2="${yOf(v)}" stroke="var(--line)"/>`;
      leftSvg += `<text x="${pad.l - 10}" y="${yOf(v) + 4}" text-anchor="end" fill="var(--ink-3)" font-size="11" font-family="var(--font-mono)">${v}%</text>`;
      leftSvg += `<line x1="${xOf(v)}" y1="${pad.t}" x2="${xOf(v)}" y2="${pad.t + ch}" stroke="var(--line)" stroke-dasharray="3 3"/>`;
      leftSvg += `<text x="${xOf(v)}" y="${H - 18}" text-anchor="middle" fill="var(--ink-3)" font-size="11" font-family="var(--font-mono)">${v}%</text>`;
    });
    leftSvg += `<text x="${pad.l + cw / 2}" y="${H - 2}" text-anchor="middle" fill="var(--ink-2)" font-size="11.5">Milestones completed (%)</text>`;

    tierStyle.forEach((ts, ti) => {
      const pts = data.survivalCurves[ts.key];
      const d = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${xOf(x).toFixed(1)},${yOf(y).toFixed(1)}`).join(" ");
      const last = pts[pts.length - 1];
      leftSvg += `<path class="svg-draw-line" style="--d:${ti * 110}ms;" pathLength="1" d="${d}" fill="none" stroke="${ts.color}" stroke-width="2.8" stroke-linejoin="round"/>`;
      leftSvg += `<circle class="svg-fade-in" style="--d:${ti * 110 + 480}ms;" cx="${xOf(last[0])}" cy="${yOf(last[1])}" r="4.5" fill="${ts.color}"/>`;
      leftSvg += `<text class="svg-fade-in" style="--d:${ti * 110 + 480}ms;" x="${xOf(last[0]) + 8}" y="${yOf(last[1]) + ts.dy}" fill="${ts.color}" font-size="11" font-family="var(--font-mono)" font-weight="700">${ts.label}</text>`;
    });

    const rx = 640, rw = 270;
    let rightSvg = `<text x="${rx}" y="20" fill="var(--ink)" font-size="13" font-weight="700">(b) Failure Plateau Share &amp; Exits</text>`;
    data.models.forEach((m, i) => {
      const y = 62 + i * 52;
      const bw = (m.plateau / 100) * (rw - 110);
      const delay = i * 80;
      const tip = `<strong>${m.name}</strong><br>Median Plateau Share: <strong>${m.plateau.toFixed(1)}%</strong><br>Failures with ≥1 milestone: <strong>${m.failProgress.toFixed(1)}%</strong><br>Budget / Early stops: <strong>${m.budgetFails}B / ${m.earlyFails}E</strong><br>Anomaly Detection Latency: <strong>${m.adl.toFixed(2)} calls</strong>`;
      rightSvg += `
        <g data-tip="${tip.replace(/"/g, "&quot;")}" style="cursor:pointer;">
          <image class="${m.iconMono ? "mdl-logo--mono" : ""}" href="${m.icon}" x="${rx}" y="${y - 12}" width="14" height="14"/>
          <text x="${rx + 19}" y="${y}" fill="var(--ink)" font-size="11.5" font-weight="600">${m.short}</text>
          <text x="${rx + rw}" y="${y}" text-anchor="end" fill="var(--ink-3)" font-size="10.5" font-family="var(--font-mono)">${m.budgetFails}B / ${m.earlyFails}E</text>
          <rect x="${rx}" y="${y + 8}" width="${rw - 48}" height="12" rx="6" fill="var(--surface-2)"/>
          <rect class="svg-grow-x" style="--d:${delay}ms;" x="${rx}" y="${y + 8}" width="${bw}" height="12" rx="6" fill="${m.color}" fill-opacity="0.9"/>
          <text class="svg-fade-in" style="--d:${delay + 200}ms;" x="${rx + rw}" y="${y + 18}" text-anchor="end" fill="var(--ink)" font-size="11" font-family="var(--font-mono)" font-weight="700">${Math.round(m.plateau)}%</text>
        </g>`;
    });

    stageEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Milestone survival curve and failure plateau shares">${leftSvg}${rightSvg}</svg>`;
    capEl.innerHTML = `<strong>59.1%</strong> of failed runs clear ≥1 trap before stalling (median 125 milestone-free calls vs. 27 when solved).`;
    bindTipTargets(stageEl);
    triggerChartRise();
  }

  // CHART 5: 101-TASK SOLVE CONSENSUS MATRIX (DIAGONAL CASCADE)
  function renderMatrixChart() {
    subCtrlEl.innerHTML = `<span class="mono-pill">Click any task tile to inspect · Hover for details</span>`;

    const tiers = [
      { code: "E", label: "Easy", count: 26 },
      { code: "M", label: "Medium", count: 25 },
      { code: "H", label: "Hard", count: 25 },
      { code: "P", label: "Pro", count: 25 },
    ];

    let html = `<div class="matrix-wrap"><div></div>`;
    data.pillars.forEach((p) => {
      html += `<div class="mx-col-head" style="--p-col:${p.color};">${p.code} · ${p.short}<span>${p.count} tasks</span></div>`;
    });

    tiers.forEach((tr, ri) => {
      html += `<div class="mx-row-head">${tr.label}<span>${tr.count} tasks</span></div>`;
      data.pillars.forEach((p, ci) => {
        const group = data.tasks.filter((t) => t.tierCode === tr.code && t.pillar === p.code);
        const tiles = group
          .map((t, ti) => {
            const delay = (ri * 3 + ci * 2 + ti) * 14;
            const solvedNames = fullModels
              .filter((m) => t.models[m.id]?.trap?.solved)
              .map((m) => m.short)
              .join(", ");
            const tip = `<strong>${t.id} · ${t.title}</strong><br>${t.tier} · ${p.short} · ${t.pair === "latent" ? "Latent" : "Parametric"}${t.hardenedR2 ? " · R2 Hardened" : ""}<br>Solved: <strong>${t.solvedFullCount}/4</strong> ${solvedNames ? `(${solvedNames})` : "(Unsolved)"}`;
            return `<button type="button" class="mx-tile mx-tile--anim ${t.hardenedR2 ? "is-hardened" : ""}" style="--d:${delay}ms;" data-s="${t.solvedFullCount}" data-tid="${t.id}" data-tip="${tip.replace(/"/g, "&quot;")}">${t.id.slice(1)}${t.pair === "latent" ? `<i class="mx-latent-dot" aria-hidden="true"></i>` : ""}</button>`;
          })
          .join("");
        html += `<div class="mx-cell-group">${tiles}</div>`;
      });
    });

    html += `</div>
      <div class="mx-legend">
        <span><i class="mx-leg-box mx-tile" data-s="0"></i>0/4 Unsolved (17)</span>
        <span><i class="mx-leg-box mx-tile" data-s="1"></i>1/4</span>
        <span><i class="mx-leg-box mx-tile" data-s="2"></i>2/4</span>
        <span><i class="mx-leg-box mx-tile" data-s="3"></i>3/4</span>
        <span><i class="mx-leg-box mx-tile" data-s="4"></i>4/4</span>
        <span><i class="dot" style="background:var(--crimson);margin-right:5px;"></i>Latent pair (32)</span>
        <span><i class="mx-leg-box" style="border:1.5px dashed var(--ink);"></i>R2 Hardened (17)</span>
      </div>`;

    stageEl.innerHTML = html;
    capEl.innerHTML = `<strong>84/101</strong> solved by ≥1 model · <strong>17</strong> universally unsolved (9 in D, 11 latent). Click any tile to inspect.`;

    bindTipTargets(stageEl);
    stageEl.querySelectorAll(".mx-tile").forEach((btn) => {
      btn.addEventListener("click", () => {
        hideTip();
        openTaskModal(btn.dataset.tid);
      });
    });
    triggerChartRise();
  }

  const renderers = {
    tiers: renderTierChart,
    pillars: renderPillarChart,
    counterfactual: renderCounterfactualChart,
    survival: renderSurvivalChart,
    matrix: renderMatrixChart,
  };

  chartTabsEl.addEventListener("click", (e) => {
    const tab = e.target.closest(".chart-tab");
    if (!tab) return;
    activeChart = tab.dataset.chart;
    chartTabsEl.querySelectorAll(".chart-tab").forEach((b) => b.classList.toggle("is-active", b === tab));
    renderers[activeChart]();
  });

  renderTierChart();
}
