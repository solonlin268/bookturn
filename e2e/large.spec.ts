import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/**
 * A book of thousands of pages costs what a short one does: only the pages showing (and the ones
 * about to) are in the document, and a long jump riffles through a bounded number of sheets.
 * Uses the benchmark page, large.html.
 */

/** Page images requested so far: each page is its own URL there */
function countRequests(page: Page) {
  const seen = new Set<string>();
  page.on('request', (request) => {
    if (request.url().includes('large-page.svg')) seen.add(request.url());
  });
  return seen;
}

async function open(page: Page, query: string) {
  await page.goto(`/large.html?${query}`);
  await page.waitForFunction(() => (window as unknown as { bench?: { ready: number } }).bench?.ready);
  // Neighbours are preloaded once the browser is idle
  await page.waitForTimeout(2500);
}

const count = (page: Page, selector: string) => page.evaluate((s) => document.querySelectorAll(s).length, selector);

/** Watch the largest number of elements (and images) in the book over the coming frames */
async function watchPeak(page: Page) {
  await page.evaluate(() => {
    const peak = { elements: 0, images: 0 };
    (window as unknown as { peak: typeof peak }).peak = peak;
    const tick = () => {
      peak.elements = Math.max(peak.elements, document.querySelectorAll('[data-bookturn] *').length);
      peak.images = Math.max(peak.images, document.querySelectorAll('[data-bookturn] img').length);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return () => page.evaluate(() => (window as unknown as { peak: { elements: number; images: number } }).peak);
}

test('the document holds as much for 3000 pages as for 12', async ({ page }) => {
  const sizes: number[] = [];
  for (const n of [12, 3000]) {
    const requested = countRequests(page);
    await open(page, `n=${n}`);
    sizes.push(await count(page, '[data-bookturn] *'));
    // The cover and the spread after it, nothing further
    expect(await count(page, '[data-bookturn] img')).toBeLessThanOrEqual(3);
    expect([...requested].every((url) => Number(new URL(url).searchParams.get('p')) <= 3)).toBe(true);
    page.removeAllListeners('request');
  }
  expect(sizes[1]).toBe(sizes[0]);
});

test('a jump across 3000 pages riffles a bounded number of sheets, quickly', async ({ page }) => {
  const requested = countRequests(page);
  await open(page, 'n=3000');
  const peak = await watchPeak(page);
  requested.clear();
  const started = Date.now();
  await page.evaluate(() => (window as unknown as { bench: { goTo(page: number): void } }).bench.goTo(3000));
  await expect(page.getByTestId('spread')).toHaveText('Page 3000 / 3000');
  await page.waitForFunction(() => (window as unknown as { bench: { flips: number } }).bench.flips > 0);
  // Like a jump in a short book: about 1.6 s, not a minute and a half
  expect(Date.now() - started).toBeLessThan(4000);
  // 26 sheets at most, two pages each, plus the spreads at either end
  const { elements, images } = await peak();
  expect(images).toBeLessThanOrEqual(60);
  expect(elements).toBeLessThanOrEqual(300);
  expect(requested.size).toBeLessThanOrEqual(60);
  // Once landed, only the last spread and its neighbour are left
  await page.waitForTimeout(300);
  expect(await count(page, '[data-bookturn] img')).toBeLessThanOrEqual(3);
});

test('React mounts custom pages only for the pages in the scene', async ({ page }) => {
  await open(page, 'n=3000&ui=react&html=1');
  // The spread showing and its neighbours, not 3000 portals
  expect(await count(page, '[data-bookturn] .html-page')).toBeLessThanOrEqual(4);
  const peak = await watchPeak(page);
  await page.evaluate(() => (window as unknown as { bench: { goTo(page: number): void } }).bench.goTo(3000));
  await page.waitForFunction(() => (window as unknown as { bench: { flips: number } }).bench.flips > 0);
  expect((await peak()).elements).toBeLessThanOrEqual(600);
  await page.waitForTimeout(300);
  expect(await count(page, '[data-bookturn] .html-page')).toBeLessThanOrEqual(4);
});
