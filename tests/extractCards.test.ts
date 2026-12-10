import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cardsToAnkiCsv, extractCardsFromMarkdown } from '../src/lib/extractCards.ts';

test('extractCardsFromMarkdown parses numbers.md and generates valid Anki CSV', () => {
  const md = fs.readFileSync(path.resolve('src/content/lessons/vocabulary/numbers.md'), 'utf8');
  const cards = extractCardsFromMarkdown(md);

  assert.ok(cards.length >= 21, `Expected at least 21 number cards, got ${cards.length}`);
  assert.equal(cards[0].french, 'zéro');
  assert.equal(cards[0].phonics, '/ze.ʁo/ (zay-roh)');
  assert.equal(cards[0].extra, '0');

  const csv = cardsToAnkiCsv(cards);
  assert.ok(csv.startsWith('French,Phonics,Meaning,Extra\n'));
  assert.ok(csv.includes('zéro,/ze.ʁo/ (zay-roh),'));
});

test('extractCardsFromMarkdown parses greetings.md and professions.md', () => {
  const greetings = fs.readFileSync(
    path.resolve('src/content/lessons/vocabulary/greetings.md'),
    'utf8'
  );
  const greetingCards = extractCardsFromMarkdown(greetings);
  assert.ok(greetingCards.length >= 15);
  assert.equal(greetingCards[0].french, 'Bonjour');

  const professions = fs.readFileSync(
    path.resolve('src/content/lessons/vocabulary/professions.md'),
    'utf8'
  );
  const profCards = extractCardsFromMarkdown(professions);
  assert.ok(profCards.length > 0, 'Expected professions cards from Male/Female columns');
});
