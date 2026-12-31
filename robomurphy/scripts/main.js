// Main Application Bootstrap: Theme, Nav Spy, Fullscreen Hero Parallax, Scroll Motion, Count-Up KPIs, BibTeX

import { initHero } from "./hero.js?v=9";
import { initExplorer } from "./explorer.js";
import { initPillars, initLeaderboardAndCharts } from "./charts.js";
import { initMotorTools } from "./cases.js";

function initTheme() {
  const html = document.documentElement;
  const saved = localStorage.getItem("robomurphy-theme");
  if (saved === "dark" || saved === "light") {
    html.dataset.theme = saved;
  }
  const btn = document.getElementById("theme-toggle");
  btn?.addEventListener("click", () => {
    const next = html.dataset.theme === "dark" ? "light" : "dark";
    html.dataset.theme = next;
    localStorage.setItem("robomurphy-theme", next);
  });
}

function initMobileMenu() {
  const btn = document.getElementById("mobile-menu-btn");
  const drawer = document.getElementById("mobile-drawer");
  if (!btn || !drawer) return;
  btn.addEventListener("click", () => {
    const open = drawer.hidden;
    drawer.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  });
  drawer.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      drawer.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
  });
}

function initScrollProgress() {
  const bar = document.getElementById("scroll-progress-bar");
  if (!bar) return;
  const update = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
    bar.style.width = `${pct}%`;
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();
}

function initHeroParallax() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = matchMedia("(pointer: coarse)");
  if (reduced.matches || coarse.matches) return;

  const card = document.getElementById("hero-poster-card");
  const layer = document.getElementById("hero-parallax-layer");
  if (!card || !layer) return;

  card.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    layer.style.transform = `translate3d(${(-nx * 18).toFixed(1)}px, ${(-ny * 12).toFixed(1)}px, 0)`;
  });

  card.addEventListener("mouseleave", () => {
    layer.style.transform = "translate3d(0px, 0px, 0)";
  });
}

function initNavSpy() {
  const links = [...document.querySelectorAll(".nav-links a[data-nav]")];
  const sections = links.map((a) => document.getElementById(a.dataset.nav)).filter(Boolean);

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = en.target.id;
        links.forEach((a) => a.classList.toggle("is-active", a.dataset.nav === id));
      });
    },
    { rootMargin: "-25% 0px -65% 0px" }
  );
  sections.forEach((s) => io.observe(s));
}

function initScrollMotion() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function animateCount(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = "1";
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) return;
    const suffix = el.dataset.suffix || "";
    const decimals = String(el.dataset.count).includes(".") ? 1 : 0;
    const dur = 760;
    const t0 = performance.now();

    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent = `${decimals ? val.toFixed(1) : Math.round(val)}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = `${decimals ? target.toFixed(1) : target}${suffix}`;
    }
    requestAnimationFrame(step);
  }

  if (reduced.matches) {
    document.querySelectorAll(".motion-reveal").forEach((el) => el.classList.add("is-revealed"));
    return;
  }

  const revealIo = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-revealed");
        en.target.querySelectorAll("[data-count]").forEach(animateCount);
        revealIo.unobserve(en.target);
      });
    },
    { threshold: 0.06, rootMargin: "0px 0px -42px 0px" }
  );

  const countIo = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          animateCount(en.target);
          countIo.unobserve(en.target);
        }
      });
    },
    { threshold: 0.25 }
  );

  document.querySelectorAll(".poster-stats [data-count]").forEach((el) => countIo.observe(el));

  document.querySelectorAll(".findings-grid, .pillars-grid, .desid-grid").forEach((grid) => {
    [...grid.children].forEach((child, idx) => {
      child.style.setProperty("--reveal-delay", `${idx * 70}ms`);
    });
  });

  document.querySelectorAll(".motion-reveal").forEach((el) => revealIo.observe(el));
}

function initBibtex() {
  const btn = document.getElementById("copy-bibtex");
  const code = document.getElementById("bibtex-text");
  if (!btn || !code) return;
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      btn.textContent = "Copied ✓";
      setTimeout(() => (btn.textContent = "Copy"), 1800);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      btn.textContent = "Selected";
      setTimeout(() => (btn.textContent = "Copy"), 1800);
    }
  });
}

async function boot() {
  initTheme();
  initMobileMenu();
  initScrollProgress();
  initHeroParallax();
  initNavSpy();
  initBibtex();
  initMotorTools();

  try {
    const res = await fetch("data/benchmark.json?v=5", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    initHero(data);
    initPillars(data);
    initExplorer(data);
    initLeaderboardAndCharts(data);
  } catch (err) {
    console.error("Failed to load benchmark.json:", err);
  }

  initScrollMotion();
}

boot();
