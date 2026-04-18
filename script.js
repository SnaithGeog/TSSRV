const FILTERS = [
  { id: "all", label: "All Sections" },
  { id: "glossary", label: "Key Words" },
  { id: "paper-1", label: "Paper 1" },
  { id: "paper-2", label: "Paper 2" },
  { id: "paper-3", label: "Paper 3" },
  { id: "case-studies", label: "Case Studies" },
  { id: "exam-practice", label: "Exam Practice" },
  { id: "fieldwork", label: "Fieldwork" },
  { id: "uk", label: "UK Challenges" },
];

const state = {
  data: null,
  query: "",
  filter: "all",
  emptyState: null,
};

const ui = {
  title: document.getElementById("page-title"),
  subtitle: document.getElementById("page-subtitle"),
  heroIntro: document.getElementById("hero-intro"),
  statsGrid: document.getElementById("stats-grid"),
  quickStart: document.getElementById("quick-start"),
  homeGrid: document.getElementById("home-grid"),
  searchInput: document.getElementById("search-input"),
  filterBar: document.getElementById("filter-bar"),
  browserStatus: document.getElementById("browser-status"),
  jumpGrid: document.getElementById("jump-grid"),
  contentRoot: document.getElementById("content-root"),
  backToTop: document.getElementById("back-to-top"),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  bindChrome();

  try {
    state.data = await loadData();
    renderPage(state.data);
    bindInteractions();
    applyFilters();
    openHashTarget();
  } catch (error) {
    ui.contentRoot.innerHTML =
      '<div class="empty-state">The revision data could not be loaded. Make sure <code>site-data.json</code> is in the same folder as this page.</div>';
    ui.browserStatus.textContent = "Unable to load guide data.";
    console.error(error);
  }
}

async function loadData() {
  const response = await fetch("site-data.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load site-data.json (${response.status})`);
  }
  return response.json();
}

function bindChrome() {
  ui.backToTop?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", () => {
    if (!ui.backToTop) {
      return;
    }

    ui.backToTop.style.display = window.scrollY > 700 ? "inline-flex" : "none";
  });

  window.addEventListener("hashchange", () => {
    openHashTarget();
  });
}

function bindInteractions() {
  ui.searchInput?.addEventListener("input", (event) => {
    state.query = normalize(event.target.value);
    applyFilters();
  });

  ui.filterBar?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) {
      return;
    }

    setFilter(button.dataset.filter);
    applyFilters();
  });

  document.body.addEventListener("click", (event) => {
    const glossaryCard = event.target.closest(".glossary-card");
    if (glossaryCard) {
      const expanded = glossaryCard.classList.toggle("is-revealed");
      glossaryCard.setAttribute("aria-expanded", String(expanded));
      return;
    }

    const actionButton = event.target.closest(".action-button");
    if (actionButton) {
      handleActionButton(actionButton);
      return;
    }

    const jumpButton = event.target.closest(".jump-button");
    if (jumpButton) {
      if (jumpButton.dataset.filter) {
        setFilter(jumpButton.dataset.filter);
        applyFilters();
      }
      openTarget(jumpButton.dataset.openId);
    }
  });
}

function handleActionButton(button) {
  const filter = button.dataset.filter;
  const openId = button.dataset.openId;
  const scrollTarget = button.dataset.scrollTo;
  const clearSearch = button.dataset.clearSearch === "true";
  const presetQuery = button.dataset.query || "";

  if (clearSearch) {
    ui.searchInput.value = "";
    state.query = "";
  }

  if (presetQuery) {
    ui.searchInput.value = presetQuery;
    state.query = normalize(presetQuery);
  }

  if (filter) {
    setFilter(filter);
  }

  applyFilters();

  if (scrollTarget) {
    const target = document.querySelector(scrollTarget);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  if (openId) {
    window.setTimeout(() => {
      openTarget(openId);
    }, 160);
  }
}

function renderPage(data) {
  document.title = `${data.title} | THA Revision Hub`;
  ui.title.textContent = data.title;
  ui.subtitle.textContent = data.subtitle;

  renderHeroIntro(data.frontBlocks);
  renderStats(data.stats);
  renderQuickStart(data.sections);
  renderHomeGrid(data.sections, data.stats);
  renderFilterBar();
  renderSections(data.sections);
}

function renderHeroIntro(frontBlocks) {
  const paragraphs = [];

  for (const block of frontBlocks) {
    if (block.type !== "paragraph") {
      continue;
    }
    if (block.text === "CONTENTS") {
      break;
    }
    if (block.text === "KEY WORDS") {
      continue;
    }
    paragraphs.push(block.text);
  }

  ui.heroIntro.innerHTML = paragraphs
    .slice(0, 2)
    .map((text) => `<p>${escapeHtml(text)}</p>`)
    .join("");
}

function renderStats(stats) {
  const cards = [
    { value: stats.majorSectionCount, label: "Major Sections" },
    { value: stats.caseStudyCount, label: "Case Studies" },
    { value: stats.glossaryCount, label: "Glossaries" },
    { value: stats.examPracticeTables, label: "Exam Practice Sets" },
  ];

  ui.statsGrid.innerHTML = cards
    .map(
      (card) => `
        <div class="stat-card">
          <span class="stat-card__value">${card.value}</span>
          <span class="stat-card__label">${card.label}</span>
        </div>
      `,
    )
    .join("");
}

function renderQuickStart(sections) {
  const glossary = sections.find((section) => section.kind === "glossary-section");
  const paper1 = sections.find((section) => getSectionPaper(section) === "paper-1");
  const caseStudies = sections.find((section) => section.groups.length > 0);

  const buttons = [
    {
      label: "Open Key Words",
      filter: "glossary",
      openId: glossary?.slug,
    },
    {
      label: "Browse Paper 1",
      filter: "paper-1",
      openId: paper1?.slug,
    },
    {
      label: "Case Studies",
      filter: "case-studies",
      openId: caseStudies?.slug,
    },
  ];

  ui.quickStart.innerHTML = buttons
    .filter((button) => button.openId)
    .map(
      (button) => `
        <button
          class="action-button action-button--ghost"
          type="button"
          data-filter="${button.filter}"
          data-open-id="${button.openId}"
          data-scroll-to="#section-browser"
          data-clear-search="true"
        >
          ${button.label}
        </button>
      `,
    )
    .join("");
}

function renderHomeGrid(sections, stats) {
  const glossarySections = sections.filter((section) => section.kind === "glossary-section");
  const paper1Sections = sections.filter((section) => getSectionPaper(section) === "paper-1");
  const paper2Sections = sections.filter((section) => getSectionPaper(section) === "paper-2");
  const paper3Sections = sections.filter((section) => getSectionPaper(section) === "paper-3");
  const examSections = sections.filter((section) => sectionHasExamPractice(section));
  const caseStudySections = sections.filter((section) => section.groups.length > 0);

  const cards = [
    {
      id: "glossary",
      className: "home-card--glossary",
      kicker: `${stats.glossaryCount} sections`,
      title: "Key Words",
      description: "Use the glossary sets like quick flashcards before moving into longer case studies and exam questions.",
      items: glossarySections.slice(0, 4).map((section) => cleanSectionTitle(section.title)),
      primaryLabel: "Browse Key Words",
      secondaryLabel: "Open First Glossary",
      filter: "glossary",
      openId: glossarySections[0]?.slug,
    },
    {
      id: "paper-1",
      className: "home-card--paper-1",
      kicker: `${paper1Sections.length} topic areas`,
      title: "Paper 1",
      description: "Coasts, rivers, weather hazards, and ecosystems in one place.",
      items: paper1Sections.map((section) => cleanSectionTitle(section.title)).slice(0, 4),
      primaryLabel: "Browse Paper 1",
      secondaryLabel: "Open First Topic",
      filter: "paper-1",
      openId: paper1Sections[0]?.slug,
    },
    {
      id: "paper-2",
      className: "home-card--paper-2",
      kicker: `${paper2Sections.length} topic areas`,
      title: "Paper 2",
      description: "Cities, development, and energy resource management with named examples.",
      items: paper2Sections.map((section) => cleanSectionTitle(section.title)).slice(0, 4),
      primaryLabel: "Browse Paper 2",
      secondaryLabel: "Open First Topic",
      filter: "paper-2",
      openId: paper2Sections[0]?.slug,
    },
    {
      id: "paper-3",
      className: "home-card--paper-3",
      kicker: `${paper3Sections.length} topic areas`,
      title: "Paper 3",
      description: "Fieldwork investigations and UK challenge content, grouped together.",
      items: paper3Sections.map((section) => cleanSectionTitle(section.title)).slice(0, 4),
      primaryLabel: "Browse Paper 3",
      secondaryLabel: "Open First Topic",
      filter: "paper-3",
      openId: paper3Sections[0]?.slug,
    },
    {
      id: "case-studies",
      className: "home-card--case-studies",
      kicker: `${stats.caseStudyCount} named examples`,
      title: "Case Studies",
      description: "Jump straight into the named places and examples students usually need most.",
      items: caseStudySections
        .flatMap((section) => section.groups.map((group) => group.title))
        .slice(0, 4),
      primaryLabel: "Browse Case Studies",
      secondaryLabel: "Open First One",
      filter: "case-studies",
      openId: caseStudySections[0]?.slug,
    },
    {
      id: "exam-practice",
      className: "home-card--exam-practice",
      kicker: `${stats.examPracticeTables} sections with questions`,
      title: "Exam Practice",
      description: "Use this route when you just want question prompts and mark values without hunting through the whole guide.",
      items: examSections.map((section) => cleanSectionTitle(section.title)).slice(0, 4),
      primaryLabel: "Browse Exam Practice",
      secondaryLabel: "Open First Question Set",
      filter: "exam-practice",
      openId: examSections[0]?.slug,
    },
  ];

  ui.homeGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="home-card ${card.className}">
          <div class="home-card__top">
            <div>
              <span class="stat-chip">${escapeHtml(card.kicker)}</span>
              <h3>${escapeHtml(card.title)}</h3>
            </div>
          </div>
          <p>${escapeHtml(card.description)}</p>
          <ul>${card.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          <div class="home-card__actions">
            <button
              class="action-button action-button--primary"
              type="button"
              data-filter="${card.filter}"
              data-scroll-to="#section-browser"
              data-clear-search="true"
            >
              ${card.primaryLabel}
            </button>
            <button
              class="action-button action-button--ghost"
              type="button"
              data-filter="${card.filter}"
              data-open-id="${card.openId || ""}"
              data-scroll-to="#section-browser"
              data-clear-search="true"
            >
              ${card.secondaryLabel}
            </button>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderFilterBar() {
  ui.filterBar.innerHTML = FILTERS.map(
    (filter) => `
      <button
        class="filter-chip ${filter.id === state.filter ? "is-active" : ""}"
        type="button"
        data-filter="${filter.id}"
      >
        ${filter.label}
      </button>
    `,
  ).join("");
}

function renderSections(sections) {
  ui.contentRoot.innerHTML = "";

  sections.forEach((section) => {
    ui.contentRoot.appendChild(renderSectionCard(section));
  });
}

function renderSectionCard(section) {
  const details = document.createElement("details");
  const paper = getSectionPaper(section);
  const special = getSectionSpecial(section);
  const hasCaseStudies = section.groups.length > 0;
  const hasExamPractice = sectionHasExamPractice(section);
  const summary = buildSectionSummary(section);
  const pills = buildSectionPills(section, hasExamPractice);

  details.className = "section-card";
  details.id = section.slug;
  details.dataset.search = normalize(collectSearchText(section));
  details.dataset.kind = section.kind;
  details.dataset.paper = paper;
  details.dataset.special = special.join(" ");
  details.dataset.hasCaseStudies = String(hasCaseStudies);
  details.dataset.hasExamPractice = String(hasExamPractice);
  details.dataset.label = cleanSectionTitle(section.title);

  details.innerHTML = `
    <summary class="section-card__summary">
      <div>
        <span class="section-badge ${sectionBadgeClass(section)}">${sectionBadgeText(section)}</span>
        <h3>${escapeHtml(cleanSectionTitle(section.title))}</h3>
        <p class="section-card__meta">${escapeHtml(summary)}</p>
        <div class="summary-pills">${pills.map((pill) => `<span class="summary-pill">${escapeHtml(pill)}</span>`).join("")}</div>
      </div>
      <span class="section-card__toggle">Open</span>
    </summary>
    <div class="section-card__content"></div>
  `;

  const body = details.querySelector(".section-card__content");
  renderBlockStream(section.blocks, body, { defaultChecklistLabel: "Self-assessment checklist" });

  if (section.groups.length) {
    const stack = document.createElement("div");
    stack.className = "case-stack";
    section.groups.forEach((group) => {
      stack.appendChild(renderCaseCard(group));
    });
    body.appendChild(stack);
  }

  return details;
}

function renderCaseCard(group) {
  const details = document.createElement("details");
  const bodyBlocks = [...group.blocks];

  if (bodyBlocks[0] && bodyBlocks[0].type === "paragraph" && bodyBlocks[0].kind === "case-study-heading") {
    bodyBlocks.shift();
  }

  const teaser = firstMeaningfulParagraph(bodyBlocks);

  details.className = "case-card";
  details.id = group.slug;
  details.dataset.search = normalize(collectSearchText(group));
  details.dataset.label = group.title;
  details.innerHTML = `
    <summary class="case-card__summary">
      <div>
        <span class="case-badge">Case Study</span>
        <h4>${escapeHtml(group.title)}</h4>
        <p class="case-card__meta">${escapeHtml(truncate(teaser, 150))}</p>
      </div>
      <span class="case-card__toggle">Open</span>
    </summary>
    <div class="case-card__content"></div>
  `;

  const body = details.querySelector(".case-card__content");
  renderBlockStream(bodyBlocks, body, { defaultChecklistLabel: "Checklist" });
  return details;
}

function renderBlockStream(blocks, mountPoint, options = {}) {
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const next = blocks[index + 1];

    if (
      block.type === "paragraph" &&
      block.text === "Self-Assessment Checklist" &&
      next &&
      next.type === "table" &&
      next.kind === "rag-checklist"
    ) {
      mountPoint.appendChild(renderChecklist(next.rows, block.text));
      index += 1;
      continue;
    }

    if (block.type === "paragraph") {
      mountPoint.appendChild(renderParagraph(block));
      continue;
    }

    mountPoint.appendChild(renderTableBlock(block, options.defaultChecklistLabel));
  }
}

function renderParagraph(block) {
  if (block.text.startsWith("DO NOT REVISE") || block.text.startsWith("Important:")) {
    const notice = document.createElement("div");
    notice.className = "notice-block";
    notice.textContent = block.text;
    return notice;
  }

  if (block.kind === "minor-heading") {
    const heading = document.createElement("h4");
    heading.className = "minor-heading";
    heading.textContent = block.text;
    return heading;
  }

  const paragraph = document.createElement("p");
  if (block.kind === "bullet") {
    paragraph.className = "bullet-line";
    paragraph.textContent = stripBullet(block.text);
    return paragraph;
  }

  paragraph.textContent = block.text;
  return paragraph;
}

function renderTableBlock(block, fallbackChecklistLabel = "Checklist") {
  switch (block.kind) {
    case "glossary":
      return renderGlossary(block.rows);
    case "exam-questions":
      return renderExamQuestions(block.rows);
    case "rag-checklist":
      return renderChecklist(block.rows, fallbackChecklistLabel);
    default:
      return renderGenericTable(block.rows);
  }
}

function renderGlossary(rows) {
  const wrap = document.createElement("div");
  wrap.className = "glossary-grid";

  rows.slice(1).forEach((row) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "glossary-card";
    card.setAttribute("aria-expanded", "false");
    card.innerHTML = `
      <span class="glossary-card__term">${escapeHtml(row[0] || "")}</span>
      <span class="glossary-card__hint">Tap to reveal the definition</span>
      <div class="glossary-card__definition">${linesToHtml(row[1] || "")}</div>
    `;
    wrap.appendChild(card);
  });

  return wrap;
}

function renderExamQuestions(rows) {
  const grid = document.createElement("div");
  grid.className = "question-grid";

  rows.slice(1).forEach((row) => {
    const card = document.createElement("article");
    card.className = "question-card";
    card.innerHTML = `
      <span class="question-card__marks">${escapeHtml((row[1] || "").trim())} marks</span>
      <p>${escapeHtml(row[0] || "")}</p>
    `;
    grid.appendChild(card);
  });

  return grid;
}

function renderChecklist(rows, label) {
  const details = document.createElement("details");
  details.className = "study-details";

  const summary = document.createElement("summary");
  summary.textContent = label;
  details.appendChild(summary);
  details.appendChild(renderRawTable(rows));
  return details;
}

function renderGenericTable(rows) {
  if (!rows.length) {
    return document.createElement("div");
  }

  if (rows[0].length === 2) {
    if (looksLikeComparison(rows) || looksLikeHeaderRow(rows)) {
      return renderComparison(rows);
    }
    return renderPairList(rows);
  }

  return renderRawTable(rows);
}

function renderPairList(rows) {
  const wrap = document.createElement("div");
  wrap.className = "pair-list";

  rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "pair-row";
    item.innerHTML = `
      <div class="pair-key">${escapeHtml(row[0] || "")}</div>
      <div class="pair-value">${linesToHtml(row[1] || "")}</div>
    `;
    wrap.appendChild(item);
  });

  return wrap;
}

function renderComparison(rows) {
  const wrap = document.createElement("div");
  wrap.className = "comparison-table";

  const head = document.createElement("div");
  head.className = "comparison-head";
  head.innerHTML = `
    <div>${escapeHtml(rows[0][0] || "")}</div>
    <div>${escapeHtml(rows[0][1] || "")}</div>
  `;
  wrap.appendChild(head);

  rows.slice(1).forEach((row) => {
    const item = document.createElement("div");
    item.className = "comparison-row";
    item.innerHTML = `
      <div class="comparison-cell">${linesToHtml(row[0] || "")}</div>
      <div class="comparison-cell">${linesToHtml(row[1] || "")}</div>
    `;
    wrap.appendChild(item);
  });

  return wrap;
}

function renderRawTable(rows) {
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";

  const table = document.createElement("table");
  table.className = "content-table";

  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  rows[0].forEach((cell) => {
    const th = document.createElement("th");
    th.textContent = cell;
    headRow.appendChild(th);
  });
  head.appendChild(headRow);
  table.appendChild(head);

  const body = document.createElement("tbody");
  rows.slice(1).forEach((row) => {
    const tr = document.createElement("tr");
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.className = "table-cell";
      td.innerHTML = linesToHtml(cell);
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });

  table.appendChild(body);
  wrap.appendChild(table);
  return wrap;
}

function applyFilters() {
  const sections = [...ui.contentRoot.querySelectorAll(".section-card")];
  const query = state.query;
  const visibleSections = [];

  sections.forEach((section) => {
    const visible = matchesSection(section, query, state.filter);
    section.classList.toggle("is-hidden", !visible);

    if (!visible) {
      section.open = false;
    } else {
      visibleSections.push(section);
    }

    section.querySelectorAll(".case-card").forEach((card) => {
      const caseVisible = !query || card.dataset.search.includes(query);
      card.classList.toggle("is-hidden", !caseVisible);
      if (!caseVisible) {
        card.open = false;
      }
    });
  });

  syncFilterChips();
  updateBrowserStatus(visibleSections.length);
  renderJumpGrid(visibleSections);
  toggleEmptyState(visibleSections.length === 0);
}

function matchesSection(section, query, filter) {
  const searchMatch = !query || section.dataset.search.includes(query);
  if (!searchMatch) {
    return false;
  }

  switch (filter) {
    case "glossary":
      return section.dataset.kind === "glossary-section";
    case "paper-1":
    case "paper-2":
    case "paper-3":
      return section.dataset.paper === filter;
    case "case-studies":
      return section.dataset.hasCaseStudies === "true";
    case "exam-practice":
      return section.dataset.hasExamPractice === "true";
    case "fieldwork":
      return section.dataset.special.includes("fieldwork");
    case "uk":
      return section.dataset.special.includes("uk");
    default:
      return true;
  }
}

function renderJumpGrid(visibleSections) {
  if (!visibleSections.length) {
    ui.jumpGrid.innerHTML = "";
    return;
  }

  ui.jumpGrid.innerHTML = visibleSections
    .map(
      (section) => `
        <button class="jump-button" type="button" data-open-id="${section.id}">
          ${escapeHtml(section.dataset.label || section.id)}
        </button>
      `,
    )
    .join("");
}

function updateBrowserStatus(visibleCount) {
  const filterLabel = FILTERS.find((filter) => filter.id === state.filter)?.label || "All Sections";
  if (!state.query) {
    ui.browserStatus.textContent = `Showing ${visibleCount} section${visibleCount === 1 ? "" : "s"} in ${filterLabel}.`;
    return;
  }

  ui.browserStatus.textContent = `Showing ${visibleCount} section${visibleCount === 1 ? "" : "s"} in ${filterLabel} for "${ui.searchInput.value.trim()}".`;
}

function toggleEmptyState(show) {
  if (!state.emptyState) {
    state.emptyState = document.createElement("div");
    state.emptyState.className = "empty-state";
    state.emptyState.textContent = "No sections match that search yet. Try a different keyword or switch filters.";
    ui.contentRoot.appendChild(state.emptyState);
  }

  state.emptyState.style.display = show ? "block" : "none";
}

function syncFilterChips() {
  ui.filterBar.querySelectorAll("[data-filter]").forEach((chip) => {
    chip.classList.toggle("is-active", chip.dataset.filter === state.filter);
  });
}

function setFilter(filter) {
  state.filter = filter || "all";
}

function openHashTarget() {
  const targetId = decodeURIComponent(window.location.hash.replace(/^#/, ""));
  if (!targetId) {
    return;
  }

  const target = document.getElementById(targetId);
  if (!target) {
    return;
  }

  if (!target.classList.contains("section-card") && !target.classList.contains("case-card")) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  setFilter("all");
  syncFilterChips();
  applyFilters();
  openTarget(targetId, false);
}

function openTarget(id, pushHash = true) {
  if (!id) {
    return;
  }

  const target = document.getElementById(id);
  if (!target) {
    return;
  }

  openDetailHierarchy(target);
  highlightTarget(target);
  target.scrollIntoView({ behavior: "smooth", block: "start" });

  if (pushHash) {
    history.replaceState(null, "", `#${id}`);
  }
}

function openDetailHierarchy(element) {
  let current = element;

  while (current) {
    if (current.tagName === "DETAILS") {
      current.open = true;
    }
    current = current.parentElement?.closest("details") || null;
  }
}

function highlightTarget(element) {
  if (!element.classList.contains("section-card") && !element.classList.contains("case-card")) {
    return;
  }

  document.querySelectorAll(".is-highlighted").forEach((node) => {
    node.classList.remove("is-highlighted");
  });

  element.classList.add("is-highlighted");
  window.setTimeout(() => {
    element.classList.remove("is-highlighted");
  }, 1800);
}

function buildSectionSummary(section) {
  if (section.kind === "glossary-section") {
    return `${countGlossaryTerms(section)} terms turned into quick-definition cards.`;
  }

  if (section.groups.length) {
    const names = section.groups.map((group) => group.title).slice(0, 3);
    return `Includes ${names.join(", ")}${section.groups.length > 3 ? ", and more" : ""}.`;
  }

  return truncate(firstMeaningfulParagraph(section.blocks), 170);
}

function buildSectionPills(section, hasExamPractice) {
  const pills = [];

  if (section.kind === "glossary-section") {
    pills.push(`${countGlossaryTerms(section)} terms`);
  }

  if (section.groups.length) {
    pills.push(`${section.groups.length} case stud${section.groups.length === 1 ? "y" : "ies"}`);
  }

  if (hasExamPractice) {
    pills.push("Exam practice");
  }

  if (getSectionSpecial(section).includes("fieldwork")) {
    pills.push("Fieldwork");
  }

  if (getSectionSpecial(section).includes("uk")) {
    pills.push("UK focus");
  }

  return pills;
}

function sectionBadgeText(section) {
  if (section.kind === "glossary-section") {
    return "Key Words";
  }

  const paper = getSectionPaper(section);
  switch (paper) {
    case "paper-1":
      return "Paper 1";
    case "paper-2":
      return "Paper 2";
    case "paper-3":
      return "Paper 3";
    default:
      return "Section";
  }
}

function sectionBadgeClass(section) {
  if (section.kind === "glossary-section") {
    return "section-badge--glossary";
  }

  const paper = getSectionPaper(section);
  if (paper) {
    return `section-badge--${paper}`;
  }

  return "";
}

function getSectionPaper(section) {
  if (/^PAPER 1/i.test(section.title)) {
    return "paper-1";
  }
  if (/^PAPER 2/i.test(section.title)) {
    return "paper-2";
  }
  if (/^PAPER 3/i.test(section.title)) {
    return "paper-3";
  }
  return "";
}

function getSectionSpecial(section) {
  const special = [];
  if (/FIELDWORK/i.test(section.title)) {
    special.push("fieldwork");
  }
  if (/UK CHALLENGES/i.test(section.title)) {
    special.push("uk");
  }
  return special;
}

function sectionHasExamPractice(section) {
  const blocks = [...section.blocks];
  const groupBlocks = section.groups.flatMap((group) => group.blocks);

  return [...blocks, ...groupBlocks].some(
    (block) => block.type === "table" && block.kind === "exam-questions",
  );
}

function countGlossaryTerms(section) {
  const glossaryTable = section.blocks.find(
    (block) => block.type === "table" && block.kind === "glossary",
  );
  if (!glossaryTable) {
    return 0;
  }
  return Math.max(glossaryTable.rows.length - 1, 0);
}

function cleanSectionTitle(title) {
  return title
    .replace(/^KEY WORDS:\s*/i, "")
    .replace(/^PAPER \d\s+[–-]\s+TOPIC \d+:\s*/i, "")
    .replace(/^PAPER \d\s+[–-]\s+GEOGRAPHICAL INVESTIGATIONS:\s*/i, "")
    .replace(/^PAPER \d\s+[–-]\s+/i, "")
    .trim();
}

function firstMeaningfulParagraph(blocks) {
  const paragraph = blocks.find(
    (block) =>
      block.type === "paragraph" &&
      block.kind !== "minor-heading" &&
      block.kind !== "case-study-heading" &&
      block.kind !== "bullet",
  );

  return paragraph ? paragraph.text : "Open this section to read the full content.";
}

function collectSearchText(item) {
  const parts = [item.title || ""];
  const blocks = item.blocks || [];
  const groups = item.groups || [];

  blocks.forEach((block) => {
    if (block.type === "paragraph") {
      parts.push(block.text);
    } else if (block.type === "table") {
      parts.push(block.rows.flat().join(" "));
    }
  });

  groups.forEach((group) => {
    parts.push(collectSearchText(group));
  });

  return parts.join(" ");
}

function linesToHtml(text) {
  const lines = String(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return "";
  }

  const html = [];
  let bulletBuffer = [];

  const flushBullets = () => {
    if (!bulletBuffer.length) {
      return;
    }
    html.push(
      `<ul>${bulletBuffer.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`,
    );
    bulletBuffer = [];
  };

  lines.forEach((line) => {
    if (/^[•-]\s*/.test(line)) {
      bulletBuffer.push(line.replace(/^[•-]\s*/, ""));
      return;
    }

    flushBullets();
    html.push(`<p>${escapeHtml(line)}</p>`);
  });

  flushBullets();
  return html.join("");
}

function looksLikeHeaderRow(rows) {
  const joined = rows[0].join(" ").toLowerCase();
  return /(marks|scale|key points|method|where used|details|pros|cons|advantages|disadvantages|current situation|transport strategy|impact type|theme|category|sector|technique|topic|statement)/.test(
    joined,
  );
}

function looksLikeComparison(rows) {
  if (rows.length < 3 || rows[0].length !== 2) {
    return false;
  }

  const firstLengths = rows[0].map((cell) => cell.length);
  const laterLengths = rows
    .slice(1)
    .flat()
    .map((cell) => cell.length);

  const averageFirst = average(firstLengths);
  const averageLater = average(laterLengths);

  return (
    rows[0].every((cell) => cell.length < 72 && !cell.includes("\n")) &&
    averageLater > averageFirst * 1.25
  );
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
}

function stripBullet(text) {
  return text.replace(/^›\s*/, "").trim();
}

function truncate(text, maxLength = 140) {
  if (!text || text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength).trim()}...`;
}

function normalize(text) {
  return String(text).toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
