(() => {
  "use strict";
  const PROJECTS = [{
    id: "robomurphy", title: "RoboMurphy: Benchmarking Closed-Loop Recovery of Robot-Use Agents under Chained Physical Traps", coverTitle: "RoboMurphy",
    description: "Tests whether agents can change course when a physical trap disrupts their plan. Each of 101 dual-arm tasks has a version with traps and one without.",
    topic: "Agents", url: "robomurphy/", keywords: "robotics manipulation isaac sim replanning counterfactual pairs"
  }, {
    id: "inverse-forcing", title: "Inverse Forcing for World Action Modeling", coverTitle: "Inverse Forcing",
    description: "Trains robots to reconstruct the present from predicted observations and actions. The extra training task improves generalization without adding work at inference.",
    topic: "Robotics", url: "inverse-forcing/", planet: "planet-04-agent-loop",
    keywords: "inverse-forcing world models WAM post-training manipulation OpenWAM Motus VPP2 Fast-WAM LingBot-VA Lihong Lin Kaining Ying"
  }, {
    id: "wbench-long", title: "WBench-Long: Benchmarking Interactive World Models from Minute to Hour", coverTitle: "WBench-Long",
    description: "840 first-person navigation sessions from one minute to one hour that test whether interactive world models keep following commands and remember the places they revisit.",
    topic: "World Models", url: "https://meituan-longcat.github.io/WBench/long/", keywords: "world models interactive video long horizon evaluation benchmark navigation spatial memory"
  }, {
    id: "roboedit", title: "RoboEdit: Benchmarking Visual Goal Editing for Embodied Manipulation", coverTitle: "RoboEdit",
    description: "A benchmark of 1,757 robot, human and simulated manipulation cases in which an image editing model turns the current view into the goal state an instruction asks for.",
    topic: "Robotics", url: "roboedit/", keywords: "robotics manipulation image editing visual goals benchmark"
  }, {
    id: "vis-anatomy", title: "Beyond Mask AP: Error Anatomy for Video Instance Segmentation", coverTitle: "VIS-Anatomy",
    description: "Splits each object's error exactly into seven pixel types, so two systems with the same AP can be told apart by how they fail.",
    topic: "Vision", url: "vis-anatomy/", keywords: "video instance segmentation evaluation error analysis metric"
  }, {
    id: "sam1k", title: "SAM1K: Tracking over a Thousand Objects with Frozen SAM", coverTitle: "SAM1K",
    description: "Tracks a thousand prompted objects in one streaming pass of unmodified SAM 2.1 or SAM 3 weights.",
    topic: "Vision", url: "sam1k/", keywords: "segment anything video object tracking multi-object efficiency MOSE1K"
  }, {
    id: "roboescape", title: "RoboEscape: Generating Verifiable Escape Rooms for Long-Horizon Robot-Use Agents", coverTitle: "RoboEscape",
    description: "Multi-room escape rooms for robot-use agents, each level verified by a symbolic solver and a reference controller in Isaac Sim.",
    topic: "Agents", url: "roboescape/", keywords: "robot agents escape room long horizon isaac sim benchmark foundation models"
  }, {
    id: "objev", title: "Objev: A Unified Object-Centric Decision Model", coverTitle: "Objev",
    description: "Scores every candidate mask, box or track in one forward pass to select one, several or no instances.",
    topic: "Vision", url: "objev/", keywords: "referring segmentation reasoning video track selection object association"
  }, {
    id: "wbench", title: "WBench: A Comprehensive Multi-turn Benchmark for Interactive Video World Model Evaluation", coverTitle: "WBench",
    description: "A comprehensive multi-turn benchmark for interactive video world models.",
    topic: "World Models", url: "https://meituan-longcat.github.io/WBench/", keywords: "world models interactive video evaluation benchmark navigation"
  }];

  const menuToggle = document.querySelector("#menu-toggle");
  const mobileNav = document.querySelector("#mobile-nav");
  function closeMenu() {
    mobileNav.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
  }
  menuToggle.addEventListener("click", () => {
    const opening = mobileNav.hidden;
    mobileNav.hidden = !opening;
    menuToggle.setAttribute("aria-expanded", String(opening));
    menuToggle.setAttribute("aria-label", opening ? "Close navigation" : "Open navigation");
  });
  mobileNav.querySelectorAll("a").forEach(link => link.addEventListener("click", closeMenu));
  document.addEventListener("click", event => { if (!event.target.closest(".site-header")) closeMenu(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !mobileNav.hidden) { closeMenu(); menuToggle.focus(); }
  });
  window.matchMedia("(min-width: 761px)").addEventListener("change", event => { if (event.matches) closeMenu(); });

  const grid = document.querySelector("#research-grid");
  if (!grid) return;
  const search = document.querySelector("#research-search");
  const searchToggle = document.querySelector("#search-toggle");
  const research = document.querySelector("#research");
  const topicButtons = [...document.querySelectorAll("[data-topic]")];
  const emptyState = document.querySelector("#empty-state");
  const reset = document.querySelector("#reset-search");
  let selectedTopic = "all";

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function createCard(project) {
    const article = make("article", "work-card");
    const link = make("a", "work-link");
    link.href = project.url;
    const visual = make("div", project.planet ? "project-cover planet-cover" : "project-cover cover-plate");
    visual.setAttribute("aria-hidden", "true");
    const image = make("img");
    image.alt = "";
    image.loading = "lazy";
    if (project.planet) {
      const path = `static/planets/${project.planet}`;
      image.width = 1536;
      image.height = 1024;
      image.sizes = "(max-width: 520px) 119vw, (max-width: 960px) 57vw, 480px";
      image.srcset = `${path}-512.webp 512w, ${path}.webp 1024w, ${path}-full.webp 1536w`;
      image.src = `${path}.webp`;
    } else {
      image.width = 1448;
      image.height = 1086;
      image.sizes = "(max-width: 520px) calc(76vw - 30px), (max-width: 960px) 38vw, min(26vw, 290px)";
      image.srcset = `static/covers/${project.id}-640.webp 640w, static/covers/${project.id}-960.webp 960w, static/covers/${project.id}.webp 1448w`;
      image.src = `static/covers/${project.id}-960.webp`;
    }
    const label = make("span", "cover-title", project.coverTitle);
    visual.append(image, label);
    const meta = make("div", "work-meta");
    meta.append(make("span", "topic-label", project.topic === "Vision" ? "Vision & Video" : project.topic), make("span", "preview-label", "Preprint 2026"));
    const heading = make("h3", "work-title", project.title);
    heading.id = `work-${project.id}`;
    link.setAttribute("aria-labelledby", heading.id);
    link.append(visual, meta, heading, make("p", "work-description", project.description));
    article.append(link);
    return article;
  }

  const works = PROJECTS.map(project => ({
    topic: project.topic,
    text: `${project.title} ${project.description} ${project.keywords} ${project.topic}`.normalize("NFKC").toLowerCase(),
    card: createCard(project)
  }));
  grid.append(...works.map(work => work.card));
  for (const button of topicButtons) {
    const topic = button.dataset.topic;
    button.querySelector("span").textContent = topic === "all" ? works.length : works.filter(work => work.topic === topic).length;
  }

  function filterProjects() {
    const terms = search.value.trim().normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const work of works) {
      const matchesTopic = selectedTopic === "all" || selectedTopic === work.topic;
      work.card.hidden = !(matchesTopic && terms.every(term => work.text.includes(term)));
      if (!work.card.hidden) shown++;
    }
    emptyState.hidden = shown > 0;
    document.querySelector("#result-count").textContent = `${shown} ${shown === 1 ? "project" : "projects"}`;
    for (const button of topicButtons) button.setAttribute("aria-pressed", String(button.dataset.topic === selectedTopic));
  }

  function focusSearch() {
    closeMenu();
    research.scrollIntoView({ block: "start" });
    search.focus({ preventScroll: true });
  }
  searchToggle.addEventListener("click", focusSearch);
  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.matches("input, textarea, select") || event.target.isContentEditable) return;
    event.preventDefault();
    focusSearch();
  });
  search.addEventListener("input", filterProjects);
  search.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    if (search.value) { search.value = ""; filterProjects(); } else searchToggle.focus();
  });
  document.querySelector("#project-search").addEventListener("submit", event => {
    event.preventDefault();
    const links = grid.querySelectorAll(".work-card:not([hidden]) .work-link");
    if (links.length === 1) links[0].click();
    else (links[0] || reset).focus();
  });
  reset.addEventListener("click", () => { search.value = ""; selectedTopic = "all"; filterProjects(); focusSearch(); });
  for (const button of topicButtons) button.addEventListener("click", () => { selectedTopic = button.dataset.topic; filterProjects(); });
  for (const link of document.querySelectorAll("[data-explore-topic]")) {
    link.addEventListener("click", () => { selectedTopic = link.dataset.exploreTopic; search.value = ""; filterProjects(); });
  }
  filterProjects();
})();
