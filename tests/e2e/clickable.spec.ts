import { test, expect, type Page } from '@playwright/test';

async function installSpeechSpy(page: Page) {
  await page.addInitScript(() => {
    const spoken: Array<{ text: string; lang: string }> = [];
    (window as unknown as { __spokenCalls: typeof spoken }).__spokenCalls = spoken;

    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (window as unknown as { SpeechSynthesisUtterance: typeof MockUtterance }).SpeechSynthesisUtterance =
      MockUtterance;

    const mockSynth = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => [{ lang: 'fr-FR', name: 'Mock French' } as SpeechSynthesisVoice],
      addEventListener: () => {},
      removeEventListener: () => {},
      cancel: () => {},
      resume: () => {},
      speak: (utterance: MockUtterance) => {
        spoken.push({ text: utterance.text, lang: utterance.lang });
        setTimeout(() => utterance.onend?.(), 10);
      },
    };

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: mockSynth,
    });
  });
}

test('all navigation links, Anki CSVs, and search index respond 200 without JS errors', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('French Lessons');

  // Verify every sidebar lesson link loads and its Anki CSV endpoint returns 200
  const navLinks = page.locator('.sidebar .nav-link');
  const count = await navLinks.count();
  expect(count).toBeGreaterThanOrEqual(12);

  const hrefs: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const href = await navLinks.nth(i).getAttribute('href');
    if (href) hrefs.push(href);
  }

  for (const href of hrefs) {
    const res = await request.get(href);
    expect(res.status(), `Lesson page ${href}`).toBe(200);

    const slug = href.replace(/^\//, '');
    const csvRes = await request.get(`/anki/${slug}.csv`);
    expect(csvRes.status(), `Anki CSV /anki/${slug}.csv`).toBe(200);
  }

  const searchRes = await request.get('/search-index.json');
  expect(searchRes.status()).toBe(200);
  const searchJson = (await searchRes.json()) as unknown[];
  expect(searchJson.length).toBeGreaterThanOrEqual(12);

  expect(errors).toEqual([]);
});

test('sidebar collapse, filter, site search modal, and theme toggle work', async ({ page }) => {
  await page.goto('/vocabulary/alphabets');

  // Theme toggle
  const beforeTheme = await page.locator('html').getAttribute('data-theme');
  await page.click('#theme-toggle');
  const afterTheme = await page.locator('html').getAttribute('data-theme');
  expect(afterTheme).not.toBe(beforeTheme);

  // Sidebar collapse & expand
  await page.click('#sidebar-collapse');
  await expect(page.locator('html')).toHaveAttribute('data-sidebar-collapsed', 'true');
  await page.click('#sidebar-expand');
  await expect(page.locator('html')).toHaveAttribute('data-sidebar-collapsed', 'false');

  // Sidebar filter & clear
  await page.fill('#sidebar-search', 'Numbers');
  await expect(page.locator('.sidebar .nav-link:visible')).toHaveCount(1);
  await page.click('#sidebar-search-clear');
  await expect(page.locator('.sidebar .nav-link:visible')).toHaveCount(12);

  // Site search modal
  await page.click('#site-search-open');
  await expect(page.locator('#site-search-modal')).toBeVisible();
  await page.fill('#site-search-input', 'bonjour');
  await expect(page.locator('#site-search-results a').first()).toBeVisible();
  await page.click('#site-search-close');
  await expect(page.locator('#site-search-modal')).toBeHidden();
});

test('flashcard controls, collapsible headings, and all sound (🔊) icons work', async ({
  page,
}) => {
  await installSpeechSpy(page);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/vocabulary/alphabets');

  // 1. Flashcard sound icon
  const fcTts = page.locator('.fc-card__tts');
  await expect(fcTts).toBeVisible();
  await fcTts.click();

  // 2. Flip flashcard and mark Mastered
  await page.locator('.fc-card').click();
  await expect(page.locator('.fc-card__phonics')).toBeVisible();
  await page.getByRole('button', { name: '✓ Mastered' }).click();
  await expect(page.locator('.fc-deck__stats')).toContainText('Mastered: 1 /');

  // 3. Shuffle & Next/Prev
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.getByRole('button', { name: '← Prev' }).click();
  await page.getByRole('button', { name: 'Shuffle' }).click();

  // 4. Table sound icons (both [lang="fr"] letters and French column words)
  const tableTtsButtons = page.locator('.lesson-body .fr-tts-btn');
  const ttsCount = await tableTtsButtons.count();
  expect(ttsCount).toBeGreaterThan(10);

  await tableTtsButtons.first().click();
  await tableTtsButtons.nth(1).click();

  // Verify speechSynthesis.speak was called for flashcard + table buttons
  const spokenCalls = await page.evaluate(
    () => (window as unknown as { __spokenCalls: Array<{ text: string; lang: string }> }).__spokenCalls
  );
  expect(spokenCalls.length).toBeGreaterThanOrEqual(3);
  for (const call of spokenCalls) {
    expect(call.lang).toBe('fr-FR');
    expect(call.text.length).toBeGreaterThan(0);
  }

  // 5. Collapsible headings toolbar
  const collapseAllBtn = page.locator('.fr-collapsible-toolbar__btn');
  if ((await collapseAllBtn.count()) > 0) {
    await collapseAllBtn.click();
    await expect(page.locator('details.fr-collapsible').first()).not.toHaveAttribute('open', '');
    await collapseAllBtn.click();
    await expect(page.locator('details.fr-collapsible').first()).toHaveAttribute('open', '');
  }

  expect(errors).toEqual([]);
});
