export interface Flashcard {
  id: string;
  french: string;
  phonics: string;
  meaning: string;
  extra?: string;
}

const FRENCH_COLS = new Set(['french', 'native french']);
const PHONICS_COLS = new Set([
  'phonics',
  'phonics (ipa & guide)',
  'word phonics',
  'pronunciation',
]);
const MEANING_COLS = new Set([
  'english',
  'explanation (english)',
  'meaning',
  'when to use',
]);
const EXTRA_COLS = new Set([
  'numeric',
  'grammar note',
  'full sample sentence',
  'example',
  'gender / number',
  'sound / effect',
]);

/** Strip common inline Markdown/HTML syntax for clean TTS and CSV text. */
export function cleanCellText(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function makeCardId(french: string, index: number): string {
  const slug = french
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'card'}-${index}`;
}

/**
 * Extract flashcards from Markdown tables in a lesson file.
 * Supports standard `French` / `Native French` tables as well as `Male (Masculine)` / `Female (Feminine)`.
 */
export function extractCardsFromMarkdown(markdown: string): Flashcard[] {
  const lines = markdown.split(/\r?\n/);
  const cards: Flashcard[] = [];
  const seen = new Set<string>();

  let i = 0;
  while (i < lines.length - 1) {
    const headerLine = lines[i];
    const sepLine = lines[i + 1];

    if (
      headerLine.trim().startsWith('|') &&
      sepLine.trim().startsWith('|') &&
      isSeparatorRow(sepLine)
    ) {
      const headers = splitRow(headerLine).map((h) => cleanCellText(h).toLowerCase());
      const frenchIdx = headers.findIndex((h) => FRENCH_COLS.has(h));
      const mascIdx = headers.indexOf('male (masculine)');
      const femIdx = headers.indexOf('female (feminine)');
      const phonicsIdx = headers.findIndex((h) => PHONICS_COLS.has(h));
      const meaningIdx = headers.findIndex((h) => MEANING_COLS.has(h));
      const extraIndices = headers
        .map((h, idx) => (EXTRA_COLS.has(h) ? idx : -1))
        .filter((idx) => idx !== -1);

      const hasFrenchSource = frenchIdx !== -1 || mascIdx !== -1;

      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        if (hasFrenchSource) {
          const cells = splitRow(lines[i]).map(cleanCellText);

          let french = '';
          if (frenchIdx !== -1) {
            french = cells[frenchIdx] ?? '';
          } else if (mascIdx !== -1) {
            const masc = cells[mascIdx] ?? '';
            const fem = femIdx !== -1 ? (cells[femIdx] ?? '') : '';
            french = fem && fem !== masc ? `${masc} / ${fem}` : masc;
          }

          if (french && !seen.has(french.toLowerCase())) {
            seen.add(french.toLowerCase());
            const phonics = phonicsIdx !== -1 ? (cells[phonicsIdx] ?? '') : '';
            const meaning = meaningIdx !== -1 ? (cells[meaningIdx] ?? '') : '';
            const extraParts = extraIndices
              .map((idx) => cells[idx])
              .filter(Boolean);

            cards.push({
              id: makeCardId(french, cards.length),
              french,
              phonics,
              meaning,
              ...(extraParts.length > 0 ? { extra: extraParts.join(' · ') } : {}),
            });
          }
        }
        i += 1;
      }
      continue;
    }

    i += 1;
  }

  return cards;
}

function escapeCsvField(value: string): string {
  const str = value ?? '';
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Convert flashcards into an Anki-ready RFC-4180 CSV string. */
export function cardsToAnkiCsv(cards: Flashcard[]): string {
  const header = ['French', 'Phonics', 'Meaning', 'Extra'].join(',');
  const rows = cards.map((card) =>
    [
      escapeCsvField(card.french),
      escapeCsvField(card.phonics),
      escapeCsvField(card.meaning),
      escapeCsvField(card.extra ?? ''),
    ].join(',')
  );
  return [header, ...rows].join('\n') + '\n';
}
