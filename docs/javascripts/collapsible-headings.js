(() => {
  const HEADING_SELECTOR = "h2, h3, h4";
  const DEFAULT_OPEN = true;

  function getHeadingLevel(el) {
    return Number(el.tagName.slice(1));
  }

  function wrapHeadingSections(container, minLevel = 2) {
    const children = Array.from(container.children);
    let i = 0;

    while (i < children.length) {
      const el = children[i];
      if (!el.matches || !el.matches(HEADING_SELECTOR)) {
        i += 1;
        continue;
      }

      const level = getHeadingLevel(el);
      if (level !== minLevel) {
        i += 1;
        continue;
      }

      const sectionNodes = [];
      let j = i + 1;
      while (j < children.length) {
        const next = children[j];
        if (next.matches && next.matches(HEADING_SELECTOR) && getHeadingLevel(next) <= level) {
          break;
        }
        sectionNodes.push(next);
        j += 1;
      }

      // Drop a trailing <hr> that only served as a divider before the next heading.
      if (
        j < children.length &&
        sectionNodes.length > 0 &&
        sectionNodes[sectionNodes.length - 1].tagName === "HR"
      ) {
        const trailingHr = sectionNodes.pop();
        trailingHr.remove();
      }

      const details = document.createElement("details");
      details.className = `fr-collapsible fr-collapsible--h${level}`;
      if (DEFAULT_OPEN) {
        details.open = true;
      }

      const summary = document.createElement("summary");
      summary.className = "fr-collapsible__summary";

      const body = document.createElement("div");
      body.className = "fr-collapsible__body";

      container.insertBefore(details, el);
      summary.appendChild(el);
      details.appendChild(summary);
      details.appendChild(body);

      sectionNodes.forEach((node) => body.appendChild(node));

      // Recursively wrap nested subsections (e.g., h3 inside h2, h4 inside h3).
      if (level < 4) {
        wrapHeadingSections(body, level + 1);
      }

      i = j;
    }
  }

  function openAncestorsForTarget(target) {
    if (!target) return;
    let current = target.closest("details.fr-collapsible");
    while (current) {
      current.open = true;
      current = current.parentElement ? current.parentElement.closest("details.fr-collapsible") : null;
    }
  }

  function expandHashTarget() {
    const rawHash = window.location.hash;
    if (!rawHash || rawHash.length <= 1) return;

    const id = decodeURIComponent(rawHash.slice(1));
    const target = document.getElementById(id);
    if (!target) return;

    openAncestorsForTarget(target);
    target.scrollIntoView({ block: "start" });
  }

  function addToggleAllButton(article) {
    const sections = Array.from(article.querySelectorAll("details.fr-collapsible"));
    if (sections.length < 2) return;

    const firstSection = sections[0];
    const toolbar = document.createElement("div");
    toolbar.className = "fr-collapsible-toolbar";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fr-collapsible-toolbar__btn";

    function syncLabel() {
      const allOpen = sections.every((s) => s.open);
      btn.textContent = allOpen ? "Collapse all sections" : "Expand all sections";
      btn.setAttribute("aria-expanded", String(allOpen));
    }

    btn.addEventListener("click", () => {
      const shouldOpen = !sections.every((s) => s.open);
      sections.forEach((s) => {
        s.open = shouldOpen;
      });
      syncLabel();
    });

    sections.forEach((s) => s.addEventListener("toggle", syncLabel));
    syncLabel();

    toolbar.appendChild(btn);
    firstSection.parentElement.insertBefore(toolbar, firstSection);
  }

  function initCollapsibleHeadings() {
    const article = document.querySelector("article.md-content__inner");
    if (!article || article.dataset.collapsibleHeadingsInit === "true") return;
    article.dataset.collapsibleHeadingsInit = "true";

    wrapHeadingSections(article, 2);
    addToggleAllButton(article);
    expandHashTarget();

    // Ensure clicking in-page anchor / TOC links expands collapsed target sections.
    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const hash = link.getAttribute("href");
      if (!hash || hash.length <= 1) return;
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) {
        openAncestorsForTarget(target);
      }
    });
  }

  window.addEventListener("hashchange", expandHashTarget);

  if (typeof document$ !== "undefined" && document$.subscribe) {
    document$.subscribe(initCollapsibleHeadings);
  } else {
    document.addEventListener("DOMContentLoaded", initCollapsibleHeadings);
  }
})();
