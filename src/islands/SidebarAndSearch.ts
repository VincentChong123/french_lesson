const SIDEBAR_STORAGE_KEY = 'french_lesson_sidebar_collapsed';

interface SearchEntry {
  id: string;
  title: string;
  category: string;
  text: string;
}

function setSidebarCollapsed(collapsed: boolean) {
  document.documentElement.dataset.sidebarCollapsed = collapsed ? 'true' : 'false';
  localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? 'true' : 'false');

  const collapseBtn = document.getElementById('sidebar-collapse');
  const expandBtn = document.getElementById('sidebar-expand');
  collapseBtn?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  expandBtn?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

export function initSidebarCollapse() {
  const collapseBtn = document.getElementById('sidebar-collapse');
  const expandBtn = document.getElementById('sidebar-expand');

  if (collapseBtn && collapseBtn.dataset.bound !== 'true') {
    collapseBtn.dataset.bound = 'true';
    collapseBtn.addEventListener('click', () => setSidebarCollapsed(true));
  }

  if (expandBtn && expandBtn.dataset.bound !== 'true') {
    expandBtn.dataset.bound = 'true';
    expandBtn.addEventListener('click', () => setSidebarCollapsed(false));
  }
}

export function initSidebarSearch() {
  const input = document.getElementById('sidebar-search') as HTMLInputElement | null;
  const clearBtn = document.getElementById('sidebar-search-clear');
  const emptyState = document.getElementById('sidebar-search-empty');
  const navGroups = Array.from(document.querySelectorAll<HTMLElement>('.sidebar .nav-group'));

  if (!input || input.dataset.bound === 'true') return;
  input.dataset.bound = 'true';

  const applyFilter = () => {
    const query = input.value.trim().toLowerCase();
    if (clearBtn) {
      clearBtn.hidden = query.length === 0;
    }

    let totalVisible = 0;
    for (const group of navGroups) {
      const items = Array.from(group.querySelectorAll<HTMLElement>('.nav-list > li'));
      let groupVisible = 0;
      for (const item of items) {
        const text = (item.textContent ?? '').trim().toLowerCase();
        const match = !query || text.includes(query);
        item.hidden = !match;
        if (match) {
          groupVisible += 1;
          totalVisible += 1;
        }
      }
      group.hidden = groupVisible === 0;
    }

    if (emptyState) {
      emptyState.hidden = totalVisible > 0;
    }
  };

  input.addEventListener('input', applyFilter);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      applyFilter();
      input.focus();
    });
  }
}

function buildSnippet(text: string, query: string, maxLen = 110): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query);
  if (idx === -1) {
    return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
  }
  const start = Math.max(0, idx - 35);
  const end = Math.min(text.length, idx + query.length + 75);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

export function initSiteSearch(base: string) {
  const openBtn = document.getElementById('site-search-open');
  const modal = document.getElementById('site-search-modal') as HTMLDialogElement | null;
  const closeBtn = document.getElementById('site-search-close');
  const input = document.getElementById('site-search-input') as HTMLInputElement | null;
  const resultsEl = document.getElementById('site-search-results');

  if (!openBtn || !modal || !input || !resultsEl || modal.dataset.bound === 'true') return;
  modal.dataset.bound = 'true';

  let cachedIndex: SearchEntry[] | null = null;
  let loadingPromise: Promise<SearchEntry[]> | null = null;

  const loadIndex = async (): Promise<SearchEntry[]> => {
    if (cachedIndex) return cachedIndex;
    if (!loadingPromise) {
      loadingPromise = fetch(`${base}/search-index.json`)
        .then((res) => (res.ok ? res.json() : []))
        .then((data: SearchEntry[]) => {
          cachedIndex = Array.isArray(data) ? data : [];
          return cachedIndex;
        })
        .catch(() => []);
    }
    return loadingPromise;
  };

  const findPageMatches = (query: string) => {
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>('.lesson-body h2, .lesson-body h3, .lesson-body tbody tr, .lesson-body li, .lesson-body p')
    );
    const seen = new Set<string>();
    const matches: { el: HTMLElement; text: string }[] = [];

    for (const el of candidates) {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text || !text.toLowerCase().includes(query)) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      matches.push({ el, text });
      if (matches.length >= 6) break;
    }
    return matches;
  };

  const renderResults = async () => {
    const query = input.value.trim().toLowerCase();
    resultsEl.replaceChildren();

    if (!query) {
      const hint = document.createElement('p');
      hint.className = 'search-modal__empty';
      hint.textContent = 'Type to search this page or jump to any lesson.';
      resultsEl.appendChild(hint);
      return;
    }

    const pageMatches = findPageMatches(query);
    if (pageMatches.length > 0) {
      const section = document.createElement('div');
      section.className = 'search-modal__group';

      const label = document.createElement('p');
      label.className = 'search-modal__label';
      label.textContent = 'On This Page';
      section.appendChild(label);

      for (const match of pageMatches) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-modal__item';
        btn.textContent = buildSnippet(match.text, query, 120);
        btn.addEventListener('click', () => {
          modal.close();
          const details = match.el.closest('details');
          if (details) details.open = true;
          match.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          match.el.classList.add('search-hit-highlight');
          window.setTimeout(() => match.el.classList.remove('search-hit-highlight'), 1800);
        });
        section.appendChild(btn);
      }
      resultsEl.appendChild(section);
    }

    const index = await loadIndex();
    const siteMatches = index
      .filter(
        (entry) =>
          entry.title.toLowerCase().includes(query) ||
          entry.category.toLowerCase().includes(query) ||
          entry.text.toLowerCase().includes(query)
      )
      .slice(0, 10);

    if (siteMatches.length > 0) {
      const section = document.createElement('div');
      section.className = 'search-modal__group';

      const label = document.createElement('p');
      label.className = 'search-modal__label';
      label.textContent = 'All Lessons';
      section.appendChild(label);

      for (const entry of siteMatches) {
        const link = document.createElement('a');
        link.className = 'search-modal__item';
        link.href = `${base}/${entry.id}`;

        const titleEl = document.createElement('span');
        titleEl.className = 'search-modal__item-title';
        titleEl.textContent = `${entry.title} (${entry.category})`;

        const snippetEl = document.createElement('span');
        snippetEl.className = 'search-modal__item-snippet';
        snippetEl.textContent = buildSnippet(entry.text, query, 100);

        link.append(titleEl, snippetEl);
        section.appendChild(link);
      }
      resultsEl.appendChild(section);
    }

    if (pageMatches.length === 0 && siteMatches.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'search-modal__empty';
      empty.textContent = `No results for "${input.value.trim()}".`;
      resultsEl.appendChild(empty);
    }
  };

  const openModal = () => {
    if (!modal.open) modal.showModal();
    input.focus();
    input.select();
    void loadIndex();
    void renderResults();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => modal.close());
  input.addEventListener('input', () => void renderResults());

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (modal.open) {
        modal.close();
      } else {
        openModal();
      }
    }
  });
}
