import { initVoices, speakFrench } from '../lib/frenchTts';

const FRENCH_HEADERS = new Set(['french', 'native french']);

function attachSpeakButton(target: Element, text: string) {
  if ((target as HTMLElement).dataset.ttsAttached === 'true') return;
  const cleanText = (text || '').trim();
  if (!cleanText) return;

  (target as HTMLElement).dataset.ttsAttached = 'true';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fr-tts-btn';
  btn.title = `Listen: ${cleanText}`;
  btn.setAttribute('aria-label', `Pronounce ${cleanText} in French`);
  btn.textContent = '🔊';
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    speakFrench(cleanText, btn);
  });

  target.appendChild(document.createTextNode(' '));
  target.appendChild(btn);
}

export function initFrenchTTS() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  initVoices();

  document.querySelectorAll('.lesson-body [lang="fr"]').forEach((el) => {
    attachSpeakButton(el, el.textContent ?? '');
  });

  document.querySelectorAll('.lesson-body table').forEach((table) => {
    const headers = Array.from(table.querySelectorAll('thead th'));
    headers.forEach((th, colIdx) => {
      const headerText = (th.textContent ?? '').trim().toLowerCase();
      if (!FRENCH_HEADERS.has(headerText)) return;

      table.querySelectorAll('tbody tr').forEach((row) => {
        const cell = row.children[colIdx];
        if (cell && !cell.querySelector('[lang="fr"]')) {
          attachSpeakButton(cell, cell.textContent ?? '');
        }
      });
    });
  });
}

function getHeadingLevel(el: Element): number {
  return Number(el.tagName.slice(1));
}

function wrapHeadingSections(container: Element, minLevel = 2) {
  const children = Array.from(container.children);
  let i = 0;

  while (i < children.length) {
    const el = children[i];
    if (!el.matches || !el.matches('h2, h3, h4')) {
      i += 1;
      continue;
    }

    const level = getHeadingLevel(el);
    if (level !== minLevel) {
      i += 1;
      continue;
    }

    const sectionNodes: Element[] = [];
    let j = i + 1;
    while (j < children.length) {
      const next = children[j];
      if (next.matches && next.matches('h2, h3, h4') && getHeadingLevel(next) <= level) {
        break;
      }
      sectionNodes.push(next);
      j += 1;
    }

    if (
      j < children.length &&
      sectionNodes.length > 0 &&
      sectionNodes[sectionNodes.length - 1].tagName === 'HR'
    ) {
      sectionNodes.pop()?.remove();
    }

    const details = document.createElement('details');
    details.className = `fr-collapsible fr-collapsible--h${level}`;
    details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'fr-collapsible__summary';

    const body = document.createElement('div');
    body.className = 'fr-collapsible__body';

    container.insertBefore(details, el);
    summary.appendChild(el);
    details.appendChild(summary);
    details.appendChild(body);

    sectionNodes.forEach((node) => body.appendChild(node));
    if (level < 4) {
      wrapHeadingSections(body, level + 1);
    }

    i = j;
  }
}

export function initCollapsibleHeadings() {
  const article = document.querySelector('.lesson-body');
  if (!article || (article as HTMLElement).dataset.collapsibleInit === 'true') return;
  (article as HTMLElement).dataset.collapsibleInit = 'true';

  wrapHeadingSections(article, 2);

  const sections = Array.from(article.querySelectorAll('details.fr-collapsible')) as HTMLDetailsElement[];
  if (sections.length < 2) return;

  const toolbar = document.createElement('div');
  toolbar.className = 'fr-collapsible-toolbar';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fr-collapsible-toolbar__btn';

  const updateLabel = () => {
    const anyOpen = sections.some((d) => d.open);
    btn.textContent = anyOpen ? 'Collapse all' : 'Expand all';
  };

  btn.addEventListener('click', () => {
    const anyOpen = sections.some((d) => d.open);
    sections.forEach((d) => {
      d.open = !anyOpen;
    });
    updateLabel();
  });

  sections.forEach((d) => d.addEventListener('toggle', updateLabel));
  updateLabel();

  toolbar.appendChild(btn);
  article.insertBefore(toolbar, sections[0]);
}

export function initLessonEnhancements() {
  initFrenchTTS();
  initCollapsibleHeadings();
}
