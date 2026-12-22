import { expect, test } from '@playwright/test';

function watchErrors(page: import('@playwright/test').Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

type Window = { book: { destroy(): void; setOptions(options: object): void }; strip: { destroy(): void } };

test('thumbnails: spreads, the current one, clicks and keys', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/vanilla.html');
  const strip = page.getByRole('listbox', { name: 'Pages' });
  const options = strip.getByRole('option');
  // 12 pages with a cover: 1, 2–3 … 10–11, 12
  await expect(options).toHaveCount(7);
  await expect(options.first()).toHaveAccessibleName('Page 1 of 12');
  await expect(options.nth(1).locator('[data-page]')).toHaveCount(2);
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await expect(strip.locator('img').first()).toHaveAttribute('src', /^data:/);

  // A click takes the book there
  await strip.getByRole('option', { name: /^Pages 4–5 of 12/ }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 12');
  await expect(strip.getByRole('option', { name: /^Pages 4–5 of 12/ })).toHaveAttribute('aria-selected', 'true');
  await expect(options.first()).toHaveAttribute('aria-selected', 'false');
  // The book turning is followed too
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(strip.getByRole('option', { name: /^Pages 6–7 of 12/ })).toHaveAttribute('aria-selected', 'true');

  // One tab stop; the arrows move between spreads, Enter goes there, Home / End
  await expect(strip.locator('[tabindex="0"]')).toHaveCount(1);
  await strip.locator('[tabindex="0"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(strip.getByRole('option', { name: /^Pages 8–9 of 12/ })).toBeFocused();
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('spread')).toHaveText('Page 8–9 / 12');
  await page.keyboard.press('End');
  await expect(options.last()).toBeFocused();
  await page.keyboard.press(' ');
  await expect(page.getByTestId('spread')).toHaveText('Page 12 / 12');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowLeft');
  await expect(options.first()).toBeFocused();
  await expect(strip.locator('[tabindex="0"]')).toHaveCount(1);

  // The layout follows the book's
  await page.evaluate(() => (window as unknown as Window).book.setOptions({ mode: 'single' }));
  await expect(options).toHaveCount(12);
  await expect(options.last()).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => (window as unknown as Window).book.setOptions({ cover: false, mode: 'double' }));
  await expect(options).toHaveCount(6);
  await expect(options.first()).toHaveAccessibleName('Pages 1–2 of 12');

  // Destroying the book first leaves the strip harmless; destroying it removes it
  await page.evaluate(() => (window as unknown as Window).book.destroy());
  await options.first().click();
  await page.evaluate(() => (window as unknown as Window).strip.destroy());
  await expect(page.locator('[data-bookturn-thumbnails]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('thumbnails: bookmarks show in their tab colours', async ({ page }) => {
  await page.goto('/vanilla.html');
  const strip = page.getByRole('listbox', { name: 'Pages' });
  const marks = strip.locator('[data-mark]');
  // The demo starts with pages 4 and 6 marked; a tab's colour goes by its page, the same as the book's
  await expect(marks).toHaveCount(2);
  await expect(strip.locator('[data-page="4"] [data-mark]')).toHaveCSS('background-color', 'rgb(196, 221, 143)');
  await expect(strip.locator('[data-page="6"] [data-mark]')).toHaveCSS('background-color', 'rgb(159, 208, 207)');
  await expect(page.locator('[data-bookturn-tab="4"]')).toHaveCSS('background-color', 'rgb(196, 221, 143)');
  await expect(strip.getByRole('option', { name: 'Pages 4–5 of 12, Folding' })).toBeVisible();

  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await expect(marks).toHaveCount(3);
  await expect(strip.locator('[data-page="1"] [data-mark]')).toHaveCSS('background-color', 'rgb(242, 209, 107)');
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await expect(marks).toHaveCount(2);
});

test('thumbnails: a right-to-left book reads right to left', async ({ page }) => {
  await page.goto('/vanilla.html');
  const options = page.getByRole('listbox', { name: 'Pages' }).getByRole('option');
  const x = async (index: number) => (await options.nth(index).boundingBox())!.x;
  expect(await x(0)).toBeLessThan(await x(1));

  await page.getByLabel('Right to left').check();
  await expect(page.locator('[data-bookturn-thumbnails]')).toHaveAttribute('dir', 'rtl');
  expect(await x(0)).toBeGreaterThan(await x(1));
  // Within a spread too: page 2 on the right of page 3
  const spread = options.nth(1);
  const two = (await spread.locator('[data-page="2"]').boundingBox())!.x;
  const three = (await spread.locator('[data-page="3"]').boundingBox())!.x;
  expect(two).toBeGreaterThan(three);
  // ← goes forward
  await options.first().focus();
  await page.keyboard.press('ArrowLeft');
  await expect(spread).toBeFocused();
});

test('thumbnails: the Vue, React and element wrappers', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  let strip = page.getByRole('listbox', { name: 'Pages' });
  await expect(strip.getByRole('option')).toHaveCount(9);
  // The page clicked is the page shown once there is room for one only
  await strip.locator('[data-page="7"]').click();
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 16');
  await page.locator('select[name="mode"]').selectOption('single');
  await expect(strip.getByRole('option')).toHaveCount(16);
  await expect(strip.getByRole('option', { name: 'Page 7 of 16' })).toHaveAttribute('aria-selected', 'true');
  // HTML pages have no image: their number stands in
  await page.getByLabel('HTML pages').check();
  await expect(strip.locator('[data-page="3"]')).toHaveText('3');

  await page.goto('/react.html');
  strip = page.getByRole('listbox', { name: 'Pages' });
  await expect(strip.getByRole('option')).toHaveCount(7);
  await strip.locator('[data-page="8"]').click();
  await expect(page.getByTestId('page')).toHaveText('page 8');
  await expect(strip.getByRole('option', { name: /^Pages 8–9 of 12/ })).toHaveAttribute('aria-selected', 'true');
  // A re-render with a new but identical pages array keeps the strip as it is
  const first = await strip.locator('img').first().elementHandle();
  await page.getByRole('button', { name: /Re-render/ }).click();
  expect(await first!.evaluate((element) => element.isConnected)).toBe(true);

  await page.goto('/element.html');
  strip = page.getByRole('listbox', { name: 'Pages' });
  // No cover: 1–2 … 9–10
  await expect(strip.getByRole('option')).toHaveCount(5);
  await strip.getByRole('option', { name: 'Pages 5–6 of 10, Letters' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 5–6 / 10');
  // Moved in the document, the book is made again; the strip follows the new one
  await page.evaluate(() => {
    const book = document.querySelector('#book')!;
    book.parentElement!.append(book);
  });
  await page.getByLabel('Single page').check();
  await expect(strip.getByRole('option')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('thumbnails: the current spread is kept in view, unless the reader scrolls the strip', async ({ page }) => {
  await page.setViewportSize({ height: 900, width: 520 });
  await page.goto('/vanilla.html');
  const strip = page.locator('[data-bookturn-thumbnails]');
  const options = strip.getByRole('option');
  const inView = async (index: number) => {
    const box = (await strip.boundingBox())!;
    const item = (await options.nth(index).boundingBox())!;
    return item.x >= box.x && item.x + item.width <= box.x + box.width;
  };
  // Narrow: one page at a time, 12 thumbnails, more than fit
  await expect(options).toHaveCount(12);
  expect(await inView(11)).toBe(false);
  await page.evaluate(() => (window as unknown as { book: { goTo(page: number): void } }).book.goTo(12));
  await expect.poll(() => inView(11)).toBe(true);

  // Scrolled back by the reader: the strip stays where they put it while the book turns
  await strip.hover();
  await page.mouse.wheel(-2000, 0);
  await expect.poll(() => inView(0)).toBe(true);
  await page.evaluate(() => (window as unknown as { book: { goTo(page: number): void } }).book.goTo(10));
  await page.waitForTimeout(500);
  expect(await inView(0)).toBe(true);
});

for (const path of ['/', '/react.html', '/angular.html', '/vanilla.html', '/element.html']) {
  test(`demo ${path}: turn buttons and thumbnails can be switched off and on`, async ({ page }) => {
    await page.goto(path);
    const nav = page.locator('[data-bookturn-nav]');
    const strip = page.locator('.strip');
    await expect(nav).toHaveCount(2);
    await expect(strip).toBeVisible();
    await page.getByRole('checkbox', { name: 'Turn buttons' }).uncheck();
    await expect(nav).toHaveCount(0);
    await page.getByRole('checkbox', { name: 'Thumbnails' }).uncheck();
    await expect(strip).toBeHidden();
    await page.getByRole('checkbox', { name: 'Turn buttons' }).check();
    await page.getByRole('checkbox', { name: 'Thumbnails' }).check();
    await expect(nav).toHaveCount(2);
    await expect(strip).toBeVisible();
  });
}
