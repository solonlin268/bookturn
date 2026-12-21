import { expect, test } from '@playwright/test';

/** The library, as Vite serves it to the demo pages (it lies outside their root) */
const LIBRARY = `/@fs${process.cwd()}/src/dom/index.ts`;

/** The plain-JavaScript demo's book, as a page script sees it */
type Book = {
  bookmarks: { page: number }[];
  destroy(): void;
  goTo(page: number): void;
  options: { pages: unknown[] };
  setOptions(options: object): void;
  state: { page: number; playing: boolean };
};

test('many bookmarks: the tabs close up to stay beside the page', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: Book }).book;
    book.setOptions({ bookmarks: Array.from({ length: 12 }, (_, index) => ({ page: index + 1, label: `Mark ${index + 1}` })) });
  });
  const pageBox = (await page.locator('[data-bookturn] img').first().boundingBox())!;
  const tabs = page.locator('[data-bookturn-tab]');
  await expect(tabs).toHaveCount(12);
  await page.waitForTimeout(400);
  for (const box of await tabs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))) {
    expect(box.bottom).toBeLessThanOrEqual(pageBox.y + pageBox.height + 1);
    expect(box.height).toBeGreaterThanOrEqual(15);
  }
});

test('in a shadow root, the built-in buttons and the strip are styled', async ({ page }) => {
  await page.goto('/vanilla.html');
  const styles = await page.evaluate(async (library) => {
    const { createFlipbook, createThumbnails } = await import(library);
    const { samplePage } = await import('/pages.ts' as string);
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    container.style.cssText = 'position: relative; width: 800px; height: 400px';
    const strip = document.createElement('div');
    shadow.append(container, strip);
    const book = createFlipbook(container, { navButtons: true, pages: Array.from({ length: 6 }, (_, i) => samplePage(i + 1, 6)) });
    createThumbnails(strip, book);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const button = shadow.querySelector<HTMLElement>('[data-bookturn-nav]')!;
    const list = shadow.querySelector<HTMLElement>('[data-bookturn-thumbnails]')!;
    return { button: getComputedStyle(button).position, list: getComputedStyle(list).display, radius: getComputedStyle(button).borderRadius };
  }, LIBRARY);
  expect(styles.button).toBe('absolute');
  expect(styles.radius).toBe('50%');
  expect(styles.list).not.toBe('block');
});

test('after a tab is held to take it off, the keyboard still works the others', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: Book }).book;
    book.setOptions({ bookmarks: [{ page: 6 }, { page: 8 }], editBookmarks: true });
  });
  // A touch held on the tab for page 6 until it comes off
  await page.locator('[data-bookturn-tab="6"]').evaluate((el) => {
    const box = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: box.x + 4, clientY: box.y + 4, pointerType: 'touch' }));
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' })));
  await expect(page.locator('[data-bookturn-tab="6"]')).toHaveCount(0);
  await page.waitForTimeout(50);
  // Enter on the other tab goes to its page
  await page.locator('[data-bookturn-tab="8"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('spread')).toHaveText('Page 8–9 / 12');
});

test('autoplay waits for a mouse already resting over the book', async ({ page }) => {
  await page.goto('/vanilla.html');
  const area = (await page.locator('#book').boundingBox())!;
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  // A new book under the resting mouse, playing fast
  await page.evaluate(async (library) => {
    const { createFlipbook } = await import(library);
    const { samplePage } = await import('/pages.ts' as string);
    const win = window as unknown as { book: Book; fresh: Book };
    win.book.destroy();
    win.fresh = createFlipbook(document.querySelector('#book')!, {
      autoplay: 300,
      pages: Array.from({ length: 8 }, (_, i) => samplePage(i + 1, 8)),
    });
  }, LIBRARY);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => (window as unknown as { fresh: Book }).fresh.state.page)).toBe(1);
  // Mouse away: it plays
  await page.mouse.move(5, 5);
  await expect.poll(() => page.evaluate(() => (window as unknown as { fresh: Book }).fresh.state.page)).toBeGreaterThan(1);
});

test('a shorter book keeps a slideshow going', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.mouse.move(5, 5);
  const state = await page.evaluate(async () => {
    const book = (window as unknown as { book: Book }).book;
    book.setOptions({ duration: 0 });
    book.goTo(10);
    book.setOptions({ autoplay: 5000 });
    const playing = book.state.playing;
    book.setOptions({ pages: book.options.pages.slice(0, 6) });
    return { before: playing, after: book.state.playing, page: book.state.page };
  });
  expect(state).toEqual({ after: true, before: true, page: 6 });
});

test('bookmark controls take their names from bookmarkLabels and pageLabel', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: Book }).book;
    book.setOptions({
      bookmarkLabels: { add: (label: string) => `在${label}加書籤`, rename: (label: string) => `為${label}的書籤命名` },
      bookmarks: [],
      editBookmarks: true,
      pageLabel: (number: number) => `第 ${number} 頁`,
    });
    book.goTo(2);
  });
  await expect(page.getByRole('button', { name: '在第 3 頁加書籤' })).toHaveCount(1);
  await page.getByRole('button', { name: '在第 3 頁加書籤' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('F2');
  await expect(page.getByRole('textbox', { name: '為第 3 頁的書籤命名' })).toBeFocused();
});

test('the page edges and a torn-out stub take the colour of the pages, or paperColor', async ({ page }) => {
  await page.goto('/vanilla.html');
  const edge = page.locator('[data-bookturn-edge="after"]');
  // Read off the demo's pages (their margins are #f8f4ec), not the preset's #f4f3ee
  await expect.poll(() => edge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(248, 244, 236)');
  await page.evaluate(() => (window as any).book.setOptions({ paperColor: '#eadfc8' }));
  await expect.poll(() => edge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(234, 223, 200)');
});
