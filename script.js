const state = {
  data: null,
  query: "",
  filter: "all",
};

const ui = {
  title: document.getElementById("page-title"),
  subtitle: document.getElementById("page-subtitle"),
  heroIntro: document.getElementById("hero-intro"),
  statsGrid: document.getElementById("stats-grid"),
  quickLinks: document.getElementById("quick-links"),
  overviewGrid: document.getElementById("overview-grid"),
  routeGrid: document.getElementById("route-grid"),
  contentRoot: document.getElementById("content-root"),
  navRoot: document.getElementById("sidebar-nav"),
  searchInput: document.getElementById("search-input"),
  searchStatus: document.getElementById("search-status"),
  filterBar: document.getElementById("filter-bar"),
  navToggle: document.getElementById("nav-toggle"),
  sidebar: document.getElementById("sidebar"),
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
    watchSections();
  } catch (error) {
    ui.contentRoot.innerHTML =
      '<div class="empty-state">The revision data could not be loaded. Make sure <code>site-data.json</code> is in the same folder as this page.</div>';
    ui.searchStatus.textContent = "Unable to load guide data.";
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
  ui.navToggle?.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    ui.navToggle.setAttribute("aria-expanded", String(open));
  });

  ui.backToTop?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("scroll", () => {
    if (!ui.backToTop) {
      return;
    }
    ui.backToTop.style.display = window.scrollY > 700 ? "inline-flex" : "";
  });
}

function renderPage(data) {
  document.title = `${data.title} | THA Revision Hub`;
  ui.title.textContent = data.title;
  ui.subtitle.textContent = data.subtitle;

  renderHeroIntro(data.frontBlocks);
  renderStats(data.stats);
  renderQuickLinks(data.sections, data.stats);
  renderOverview(data.frontBlocks, data.sections);
  renderRouteMap(data.frontBlocks, data.sections);
  renderFilters();
  renderNavigation(data.sections);
  renderSections(data.sections);
}

function renderHeroIntro(frontBlocks) {
  const introParagraphs = [];

  for (const block of frontBlocks) {
    if (block.type !== "paragraph") {
      continue;
    }
    if (block.text === "CONTENTS") {
      break;
    }
    introParagraphs.push(block.text);
  }

  ui.heroIntro.innerHTML = introParagraphs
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

function renderQuickLinks(sections, stats) {
  const glossary = sections.find((section) => section.kind === "glossary-section");
  const fieldwork = sections.find((section) => /FIELDWORK/i.test(section.title));
  const caseStudySection = sections.find((section) => section.groups.length > 0);
  const uk = sections.find((section) => /UK CHALLENGES/i.test(section.title));

  const items = [
    {
      title: "Glossary Sprint",
      meta: `${stats.glossaryCount} quick-definition sections`,
      href: glossary ? `#${glossary.slug}` : "#all-sections",
    },
    {
      title: "Case Study Run",
      meta: `${stats.caseStudyCount} named examples`,
      href: caseStudySection ? `#${caseStudySection.slug}` : "#all-sections",
    },
    {
      title: "Fieldwork Focus",
      meta: "Coastal and rural investigations",
      href: fieldwork ? `#${fieldwork.slug}` : "#all-sections",
    },
    {
      title: "Paper 3 Challenges",
      meta: "UK pressure points and responses",
      href: uk ? `#${uk.slug}` : "#all-sections",
    },
  ];

  ui.quickLinks.innerHTML = items
    .map(
      (item) => `
        <a class="mini-link" href="${item.href}">
          <span>${item.title}</span>
          <span>${item.meta}</span>
        </a>
      `,
    )
    .join("");
}

function renderOverview(frontBlocks, sections) {
  const coverageTable = frontBlocks.find((block) => block.type === "table");
  const glossarySections = sections.filter((section) => section.kind === "glossary-section");
  const paperSections = sections.filter((section) => section.kind === "paper-section");

  const coverageHtml = coverageTable ? renderCoverageMap(coverageTable.rows) : "";

  const sideCards = [
    {
      title: "Best Way To Use This Site",
      items: [
        "Use the search bar for named examples, key words, or processes.",
        "Jump into glossaries for fast memory work, then move into the paper sections.",
        "Open exam practice cards when you want questions without scrolling through the whole guide.",
      ],
    },
    {
      title: "At A Glance",
      items: [
        `${glossarySections.length} glossary sections for key terms.`,
        `${paperSections.length} full topic sections from the original guide.`,
        `${paperSections.reduce((sum, section) => sum + section.groups.length, 0)} case studies kept and reorganised into cards.`,
      ],
    },
  ];

  ui.overviewGrid.innerHTML = `
    <div class="coverage-card">
      <h3>Coverage Map</h3>
      <p>The original booklet covered three papers. This view keeps the same coverage, but makes the route through it much easier.</p>
      ${coverageHtml}
    </div>
    <div class="overview-side">
      ${sideCards
        .map(
          (card) => `
            <div class="study-card">
              <h3>${card.title}</h3>
              <ul>${card.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
            </div>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderCoverageMap(rows) {
  if (!rows.length || !rows[0].length) {
    return "";
  }

  const columns = rows[0].map((cell) => {
    const lines = cell.split("\n").map((line) => line.trim()).filter(Boolean);
    const heading = lines.shift() || "Paper";
    return `
      <div class="coverage-column">
        <h4>${escapeHtml(heading)}</h4>
        <ul>${lines.map((line) => `<li>${escapeHtml(stripBullet(line))}</li>`).join("")}</ul>
      </div>
    `;
  });

  return `<div class="coverage-grid">${columns.join("")}</div>`;
}

function renderRouteMap(frontBlocks, sections) {
  const routeGroups = buildRouteGroups(frontBlocks);

  ui.routeGrid.innerHTML = routeGroups
    .map((group) => {
      const href = resolveRouteHref(group.title, sections);
      const preview = group.items.slice(0, 4);
      return `
        <article class="route-card">
          <h3>${escapeHtml(group.title)}</h3>
          <p>${preview.length ? "Jump points from the original contents page." : "Direct section link."}</p>
          ${
            preview.length
              ? `<ul>${preview.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
              : ""
          }
          <a class="route-card__link" href="${href}">Open section</a>
        </article>
      `;
    })
    .join("");
}

function buildRouteGroups(frontBlocks) {
  const groups = [];
  let current = null;
  let started = false;

  for (const block of frontBlocks) {
    if (block.type !== "paragraph") {
      continue;
    }
    if (block.text === "CONTENTS") {
      started = true;
      continue;
    }
    if (!started) {
      continue;
    }
    if (block.kind === "bullet") {
      if (current) {
        current.items.push(stripBullet(block.text));
      }
      continue;
    }
    current = { title: block.text, items: [] };
    groups.push(current);
  }

  return groups;
}

function resolveRouteHref(title, sections) {
  if (title === "KEY WORDS") {
    const glossary = sections.find((section) => section.kind === "glossary-section");
    return glossary ? `#${glossary.slug}` : "#all-sections";
  }

  const prefix = normalize(title.split(":")[0]);
  const direct = sections.find((section) => normalize(section.title).startsWith(prefix));
  if (direct) {
    return `#${direct.slug}`;
  }

  return "#all-sections";
}

function renderFilters() {
  const filters = [
    { id: "all", label: "All" },
    { id: "glossary", label: "Glossary" },
    { id: "papers", label: "Paper Topics" },
    { id: "case-studies", label: "Case Studies" },
    { id: "fieldwork", label: "Fieldwork" },
    { id: "uk", label: "UK Challenges" },
  ];

  ui.filterBar.innerHTML = filters
    .map(
      (filter) => `
        <button
          class="filter-chip ${filter.id === state.filter ? "is-active" : ""}"
          type="button"
          data-filter="${filter.id}"
        >
          ${filter.label}
        </button>
      `,
    )
    .join("");
}

function renderNavigation(sections) {
  const groups = [
    {
      title: "Start Here",
      links: [
        { href: "#overview", label: "Overview", meta: "Coverage and study advice", search: "overview start here coverage" },
        { href: "#route-map", label: "Route Map", meta: "Content groups from the guide", search: "route map contents" },
      ],
    },
    {
      title: "Key Words",
      links: sections
        .filter((section) => section.kind === "glossary-section")
        .map((section) => ({
          href: `#${section.slug}`,
          label: section.title.replace(/^KEY WORDS:\s*/, ""),
          meta: "Glossary",
          search: collectSearchText(section),
          category: getSectionCategory(section),
        })),
    },
    {
      title: "Topic Sections",
      links: sections
        .filter((section) => section.kind === "paper-section")
        .flatMap((section) => {
          const base = [
            {
              href: `#${section.slug}`,
              label: section.title,
              meta: section.groups.length ? `${section.groups.length} case studies` : "Section",
              search: collectSearchText(section),
              category: getSectionCategory(section),
            },
          ];

          const children = section.groups.map((group) => ({
            href: `#${group.slug}`,
            label: group.title,
            meta: "Case study",
            search: collectSearchText(group),
            child: true,
            category: "case-studies",
          }));

          return [...base, ...children];
        }),
    },
  ];

  ui.navRoot.innerHTML = groups
    .map(
      (group) => `
        <div class="nav-group" data-nav-group>
          <p class="nav-title">${group.title}</p>
          <div class="nav-links">
            ${group.links
              .map(
                (link) => `
                  <a
                    class="nav-link ${link.child ? "nav-link--child" : ""}"
                    href="${link.href}"
                    data-search="${escapeHtmlAttr(normalize(link.search || `${link.label} ${link.meta || ""}`))}"
                    data-category="${link.category || "all"}"
                  >
                    ${escapeHtml(link.label)}
                    ${link.meta ? `<span class="nav-link__meta">${escapeHtml(link.meta)}</span>` : ""}
                  </a>
                `,
              )
              .join("")}
          </div>
        </div>
      `,
    )
    .join("");
}

function renderSections(sections) {
  ui.contentRoot.innerHTML = "";

  sections.forEach((section) => {
    const sectionElement = document.createElement("section");
    sectionElement.className = "content-section";
    sectionElement.id = section.slug;
    sectionElement.dataset.search = normalize(collectSearchText(section));
    sectionElement.dataset.category = getSectionCategory(section);
    sectionElement.innerHTML = `
      <div class="content-section__header">
        <div>
          <span class="section-tag ${sectionTagClass(section)}">${escapeHtml(sectionTagLabel(section))}</span>
          <h2>${escapeHtml(section.title)}</h2>
        </div>
        <p class="section-meta">${section.groups.length ? `${section.groups.length} case studies in this section` : "Core revision content"}</p>
      </div>
      <div class="section-body"></div>
    `;

    const body = sectionElement.querySelector(".section-body");
    renderBlockStream(section.blocks, body, { defaultChecklistLabel: "Self-assessment checklist" });

    if (section.groups.length) {
      const groupGrid = document.createElement("div");
      groupGrid.className = "case-study-grid";

      section.groups.forEach((group) => {
        const groupElement = renderCaseStudy(group);
        groupGrid.appendChild(groupElement);
      });

      body.appendChild(groupGrid);
    }

    ui.contentRoot.appendChild(sectionElement);
  });
}

function renderCaseStudy(group) {
  const card = document.createElement("article");
  card.className = "case-study-card";
  card.id = group.slug;
  card.dataset.search = normalize(collectSearchText(group));

  const bodyBlocks = [...group.blocks];
  if (bodyBlocks[0] && bodyBlocks[0].type === "paragraph" && bodyBlocks[0].kind === "case-study-heading") {
    bodyBlocks.shift();
  }

  const teaser = bodyBlocks.find((block) => block.type === "paragraph" && block.kind !== "minor-heading");
  card.innerHTML = `
    <div class="case-study-card__header">
      <div>
        <span class="case-tag">Case Study</span>
        <h3>${escapeHtml(group.title)}</h3>
      </div>
      <p class="case-meta">${escapeHtml(teaser ? teaser.text.slice(0, 110) + (teaser.text.length > 110 ? "..." : "") : "Named example from the original guide.")}</p>
    </div>
    <div class="case-study-card__body"></div>
  `;

  const body = card.querySelector(".case-study-card__body");
  renderBlockStream(bodyBlocks, body, { defaultChecklistLabel: "Checklist" });
  return card;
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
    const heading = document.createElement("h3");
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

  const header = document.createElement("thead");
  const headerRow = document.createElement("tr");
  rows[0].forEach((cell) => {
    const th = document.createElement("th");
    th.textContent = cell;
    headerRow.appendChild(th);
  });
  header.appendChild(headerRow);
  table.appendChild(header);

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

    state.filter = button.dataset.filter;
    ui.filterBar
      .querySelectorAll("[data-filter]")
      .forEach((chip) => chip.classList.toggle("is-active", chip === button));
    applyFilters();
  });

  ui.contentRoot?.addEventListener("click", (event) => {
    const card = event.target.closest(".glossary-card");
    if (card) {
      const expanded = card.classList.toggle("is-revealed");
      card.setAttribute("aria-expanded", String(expanded));
      return;
    }

    const navLink = event.target.closest("a[href^='#']");
    if (navLink && document.body.classList.contains("nav-open")) {
      document.body.classList.remove("nav-open");
      ui.navToggle?.setAttribute("aria-expanded", "false");
    }
  });

  ui.navRoot?.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (link && document.body.classList.contains("nav-open")) {
      document.body.classList.remove("nav-open");
      ui.navToggle?.setAttribute("aria-expanded", "false");
    }
  });
}

function applyFilters() {
  const sectionElements = [...document.querySelectorAll(".content-section")];
  const navLinks = [...document.querySelectorAll(".nav-link")];
  let visibleSections = 0;

  sectionElements.forEach((sectionElement) => {
    const queryMatch = !state.query || sectionElement.dataset.search.includes(state.query);
    const filterMatch = matchesCategory(state.filter, sectionElement.dataset.category);

    const groupCards = [...sectionElement.querySelectorAll(".case-study-card")];
    let visibleGroups = 0;

    groupCards.forEach((card) => {
      const groupMatch = !state.query || card.dataset.search.includes(state.query);
      card.classList.toggle("hidden-by-filter", !groupMatch);
      if (groupMatch) {
        visibleGroups += 1;
      }
    });

    const showSection = filterMatch && (queryMatch || visibleGroups > 0);
    sectionElement.classList.toggle("hidden-by-filter", !showSection);

    if (showSection) {
      visibleSections += 1;
    }
  });

  navLinks.forEach((link) => {
    const queryMatch = !state.query || link.dataset.search.includes(state.query);
    const filterMatch = matchesCategory(state.filter, link.dataset.category || "all");
    link.classList.toggle("hidden-by-filter", !(queryMatch && filterMatch));
  });

  document.querySelectorAll("[data-nav-group]").forEach((group) => {
    const visibleLinks = group.querySelectorAll(".nav-link:not(.hidden-by-filter)").length;
    group.classList.toggle("hidden-by-filter", visibleLinks === 0);
  });

  ui.searchStatus.textContent = state.query
    ? `Showing ${visibleSections} matching section${visibleSections === 1 ? "" : "s"} for "${ui.searchInput.value.trim()}".`
    : `Showing ${visibleSections} section${visibleSections === 1 ? "" : "s"} in the current filter.`;
}

function watchSections() {
  const targets = [...document.querySelectorAll(".content-section, .case-study-card")];
  const navLinks = [...document.querySelectorAll(".nav-link")];

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (!visible) {
        return;
      }

      const id = visible.target.id;
      navLinks.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
      });
    },
    {
      rootMargin: "-18% 0px -55% 0px",
      threshold: [0.15, 0.3, 0.6],
    },
  );

  targets.forEach((target) => observer.observe(target));
}

function getSectionCategory(section) {
  if (section.kind === "glossary-section") {
    return "glossary";
  }
  if (/FIELDWORK/i.test(section.title)) {
    return "fieldwork";
  }
  if (/UK CHALLENGES/i.test(section.title)) {
    return "uk";
  }
  if (section.groups.length > 0) {
    return "case-studies";
  }
  return "papers";
}

function matchesCategory(activeFilter, sectionCategory) {
  if (activeFilter === "all") {
    return true;
  }
  if (activeFilter === "papers") {
    return sectionCategory === "papers" || sectionCategory === "case-studies";
  }
  return sectionCategory === activeFilter;
}

function sectionTagLabel(section) {
  if (section.kind === "glossary-section") {
    return "Glossary";
  }
  if (/FIELDWORK/i.test(section.title)) {
    return "Fieldwork";
  }
  if (/UK CHALLENGES/i.test(section.title)) {
    return "UK Focus";
  }
  return "Paper Topic";
}

function sectionTagClass(section) {
  if (section.kind === "glossary-section") {
    return "section-tag--glossary";
  }
  if (/FIELDWORK/i.test(section.title)) {
    return "section-tag--fieldwork";
  }
  if (/UK CHALLENGES/i.test(section.title)) {
    return "section-tag--uk";
  }
  return "";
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

  const avgFirst = average(firstLengths);
  const avgLater = average(laterLengths);

  return (
    rows[0].every((cell) => cell.length < 72 && !cell.includes("\n")) &&
    avgLater > avgFirst * 1.25
  );
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
}

function stripBullet(text) {
  return text.replace(/^›\s*/, "").trim();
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

function escapeHtmlAttr(value) {
  return escapeHtml(value);
}
