import { expect, type Page, test } from '@playwright/test';

const shot = (name: string) => `test-results/screens/${name}.png`;

function watchErrors(page: import('@playwright/test').Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

test('createFlipbook: buttons, corner drag, keyboard, destroy', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/vanilla.html');
  await expect(page.getByTestId('spread')).toHaveText('Page 1 / 12');
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(900);

  const corner = page.locator('[data-bookturn-corner="next-bottom"]');
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
  await page.mouse.down();
  await page.mouse.move(box.x - 450, box.y - 80, { steps: 12 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot('vanilla-fold') });
  await page.mouse.up();
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 12');
  await page.waitForTimeout(900);

  await page.getByRole('region', { name: /Flipbook/ }).focus();
  await page.keyboard.press('End');
  await expect(page.getByTestId('spread')).toHaveText('Page 12 / 12');
  await page.waitForTimeout(1800);

  // Arrow keys turn and do not scroll the page
  const scrolled = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('spread')).toHaveText('Page 10–11 / 12');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);

  // A zoom call that changes nothing must not cut a running turn short
  await page.evaluate(() => {
    const book = (window as unknown as { book: { next(): void; resetZoom(): void } }).book;
    book.next();
    book.resetZoom();
  });
  await page.waitForTimeout(150);
  // Mid-turn, a page is clipped along the fold, or (this is the demo's hard back cover) rotated
  // about the spine; a turn cut short leaves neither
  const clipped = await page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>('[data-bookturn] div')].filter(
        (element) =>
          (element.style.clipPath.startsWith('polygon') || element.style.transform.includes('rotateY')) &&
          element.querySelector('img') &&
          element.style.visibility !== 'hidden',
      ).length,
  );
  expect(clipped).toBeGreaterThan(0);
  await page.waitForTimeout(900);

  await page.evaluate(() => (window as unknown as { book: { destroy(): void } }).book.destroy());
  await expect(page.locator('[data-bookturn]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('<book-turn>: attributes, events, children and attribute changes', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/element.html');
  // cover="false": the first spread is 1–2
  await expect(page.getByTestId('spread')).toHaveText('Page 1–2 / 10');
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 3–4 / 10');
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot('element-turn') });
  await page.waitForTimeout(600);

  // Changing an attribute re-lays out without playing a turn
  const flips: string[] = [];
  await page.exposeFunction('recordFlip', (spread: string) => flips.push(spread));
  await page.evaluate(() => {
    const element = document.querySelector('book-turn')!;
    element.addEventListener('flipstart', (event) => (window as unknown as { recordFlip(s: string): void }).recordFlip(String((event as CustomEvent).detail)));
    element.removeAttribute('cover');
    element.setAttribute('mode', 'single');
  });
  await expect(page.getByTestId('spread')).toHaveText('Page 3 / 10');
  await page.waitForTimeout(500);
  expect(flips).toEqual([]);

  // An unknown paper name falls back to the default instead of breaking the book
  await page.evaluate(() => document.querySelector('book-turn')!.setAttribute('paper', 'glossy'));
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 4 / 10');
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 5 / 10');
  await page.waitForTimeout(900);
  await page.evaluate(() => (document.querySelector('book-turn') as unknown as { goTo(page: number): void }).goTo(3));
  await page.waitForTimeout(1200);

  // Removed from the page: cleaned up; added back: works again
  await page.evaluate(() => {
    const element = document.querySelector('book-turn')!;
    const parent = element.parentElement!;
    element.remove();
    parent.prepend(element);
  });
  await expect(page.locator('[data-bookturn]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next ›' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 4 / 10');
  await page.waitForTimeout(900);

  // A page set while detached wins over the page remembered on disconnect
  await page.evaluate(() => {
    const element = document.querySelector('book-turn')! as HTMLElement & { page: number };
    const parent = element.parentElement!;
    element.remove();
    element.page = 7;
    parent.prepend(element);
  });
  await expect(page.getByTestId('spread')).toHaveText('Page 7 / 10');
  expect(errors).toEqual([]);
});

test('<book-turn>: unrelated attribute changes keep custom pages as they are', async ({ page }) => {
  await page.goto('/element.html');
  await page.evaluate(() => {
    const element = document.createElement('book-turn') as HTMLElement & { options: object };
    element.id = 'custom';
    element.style.height = '400px';
    // A list (not a count): re-parsing it gives a new array, which used to redraw every page
    element.setAttribute('pages', 'a.jpg b.jpg c.jpg d.jpg');
    element.options = {
      renderPage: (box: HTMLElement, number: number) => {
        box.innerHTML = `<input name="field-${number}" aria-label="Field ${number}">`;
      },
    };
    document.body.append(element);
  });
  const field = page.getByRole('textbox', { name: 'Field 1' });
  await field.fill('kept');
  await page.evaluate(() => {
    const element = document.querySelector('#custom')!;
    element.setAttribute('no-wheel', '');
    element.setAttribute('label', 'Renamed');
  });
  await expect(page.getByRole('region', { name: 'Renamed' })).toBeVisible();
  await expect(field).toHaveValue('kept');
});

test('page edges: as thick as the pages on each side', async ({ page }) => {
  await page.goto('/vanilla.html');
  const before = page.locator('[data-bookturn-edge="before"]');
  const after = page.locator('[data-bookturn-edge="after"]');
  // On the cover nothing has been read yet
  await expect(before).toBeHidden();
  const closed = (await after.boundingBox())!.width;
  expect(closed).toBeGreaterThan(2);

  // Turning the cover: no stack on the left until the cover has landed there (before that there
  // is no left page for it to sit beside)
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.waitForTimeout(200);
  await expect(before).toBeHidden();
  await page.waitForTimeout(1200);
  await expect(before).toBeVisible();

  // Turning back to the cover: the cover leaves the left stack as soon as it lifts, so no stack
  // is left beside a side with no page
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await page.waitForTimeout(200);
  await expect(before).toBeHidden();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('spread')).toHaveText('Page 1 / 12');

  await page.evaluate(() => {
    const book = (window as unknown as { book: { goTo(n: number): void; setOptions(o: object): void } }).book;
    book.setOptions({ duration: 0 });
    book.goTo(6);
  });
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  await page.waitForTimeout(400);
  const read = (await before.boundingBox())!.width;
  const left = (await after.boundingBox())!.width;
  expect(read).toBeGreaterThanOrEqual(2);
  expect(left).toBeLessThan(closed);
  // Pages 1–5 on the left, 8–12 on the right: about the same
  expect(Math.abs(read - left)).toBeLessThan(2);

  // On the last page nothing is left to come
  await page.evaluate(() => (window as unknown as { book: { goTo(n: number): void } }).book.goTo(12));
  await expect(page.getByTestId('spread')).toHaveText('Page 12 / 12');
  await expect(after).toBeHidden();

  // Resizing: the stack stays against the page at once, no easing behind it
  await page.setViewportSize({ width: 900, height: 700 });
  await page.waitForTimeout(80);
  const edge = (await before.boundingBox())!;
  // The left edge of the page on show (the last page, alone on the left)
  const pageLeft = await page.evaluate(() =>
    Math.min(
      ...[...document.querySelectorAll<HTMLElement>('[data-bookturn] img')]
        .filter((img) => getComputedStyle(img).visibility === 'visible' && img.getBoundingClientRect().width > 0)
        .map((img) => img.getBoundingClientRect().left),
    ),
  );
  expect(Math.abs(edge.x + edge.width - pageLeft)).toBeLessThan(1.5);
});

test('page edges: only to look at; a swipe that starts on them turns one page', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => (window as unknown as { book: { goTo(n: number): void } }).book.goTo(2));
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(900);
  const box = (await page.locator('[data-bookturn-edge="after"]').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.7];
  // A click, or a drag along them, goes nowhere
  await page.mouse.click(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 60, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 400, y + 10, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 12');
});

test('touch: a drag that starts on what a page holds turns it', async ({ browser, browserName }) => {
  // Touch events come through the Chrome DevTools protocol
  test.skip(browserName !== 'chromium', 'CDP only');
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1000, height: 800 } });
  const page = await context.newPage();
  await page.goto('/vanilla.html');
  await page.evaluate(() => (window as unknown as { book: { goTo(n: number): void } }).book.goTo(2));
  await expect(page.locator('#spread')).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(900);
  // The pages are images: a finger on one is held by it (implicit capture) until the book takes
  // the drag over, which used to read as a cancel and put the sheet back
  const right = page.locator('[data-bookturn] img[alt="Page 3"]').filter({ visible: true }).first();
  const box = (await right.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchEnd' | 'touchMove' | 'touchStart', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { touchPoints: type === 'touchEnd' ? [] : [{ x, y }], type });
  const [x, y] = [box.x + box.width * 0.6, box.y + box.height / 2];
  await expect.poll(() => page.evaluate(([px, py]) => document.elementFromPoint(px!, py!)?.tagName, [x, y])).toBe('IMG');
  await touch('touchStart', x, y);
  for (let step = 1; step <= 12; step += 1) {
    await touch('touchMove', x - step * 25, y + step);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd');
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12');
  await context.close();
});

test('bookmarks: tabs beside the book, added and taken off in the book', async ({ page }) => {
  await page.goto('/vanilla.html');
  const spread = page.getByTestId('spread');
  const marks = page.getByTestId('marks');
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const image = (number: number) => box(`img[alt="Page ${number}"]`);
  await expect(marks).toHaveText('2 bookmarks');

  // A tab stands out on the side its page is on: ahead, on the right, beyond the open pages
  let tab = await box('[data-bookturn-tab="6"]');
  expect(tab.x).toBeGreaterThanOrEqual((await image(1)).x + (await image(1)).width - 1);
  await page.locator('[data-bookturn-tab="6"]').click();
  await expect(spread).toHaveText('Page 6–7 / 12');
  // Open: it is stuck on its own page, on the left, and stands out of it (once the pages have settled)
  await page.waitForTimeout(2500);
  tab = await box('[data-bookturn-tab="6"]');
  const left = (await image(6)).x;
  expect(tab.x).toBeLessThan(left);
  expect(tab.x + tab.width).toBeGreaterThan(left + 4);

  // Pointing at the fore-edge beside page 7 shows the tab to come; clicking it sticks it on
  const ghost = page.getByRole('button', { name: 'Add a bookmark: Page 7' });
  await expect(ghost).toHaveCSS('opacity', '0');
  const band = await box('[data-bookturn-tab-slot="right"]');
  await page.mouse.move(band.x + band.width / 2, band.y + band.height / 2);
  await expect(ghost).toHaveCSS('opacity', '0.7');
  await ghost.click();
  await expect(marks).toHaveText('3 bookmarks');
  await expect(page.locator('[data-bookturn-tab="7"]')).toBeVisible();
  await expect(spread).toHaveText('Page 6–7 / 12');

  // … named after its page for now
  const field = page.getByRole('textbox', { name: 'Name the bookmark: Page 7' });
  await expect(page.locator('[data-bookturn-tab="7"]')).toHaveAccessibleName('Page 7');
  await expect(field).toBeHidden();
  // A double click renames it in place: typing stays in the field (arrows do not turn), Enter keeps it
  await page.locator('[data-bookturn-tab="7"]').dblclick();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('placeholder', 'Page 7');
  await page.keyboard.type('Spine');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(field).toBeHidden();
  await expect(page.locator('[data-bookturn-tab="7"]')).toHaveAccessibleName('Spine');
  await expect(spread).toHaveText('Page 6–7 / 12');
  // A double click renames it; Escape keeps the old name
  await page.locator('[data-bookturn-tab="7"]').dblclick();
  await expect(field).toHaveValue('Spine');
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-bookturn-tab="7"]')).toHaveAccessibleName('Spine');
  await expect(page.locator('[data-bookturn-tab="7"]')).toBeFocused();
  // F2 too; an empty name goes back to the page label
  await page.keyboard.press('F2');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-bookturn-tab="7"]')).toHaveAccessibleName('Page 7');
  await expect(marks).toHaveText('3 bookmarks');
  // Page 6 has one already: nothing to add beside it
  await expect(page.getByRole('button', { name: 'Add a bookmark: Page 6' })).toBeHidden();

  // Pointing at a tab shows its ×; clicking the × takes it off, without turning
  tab = await box('[data-bookturn-tab="7"]');
  await page.mouse.move(tab.x + tab.width / 2, tab.y + tab.height / 2);
  const cross = page.locator('[data-bookturn-tab="7"] > [aria-hidden]');
  await expect(cross).toHaveCSS('opacity', '1');
  const at = await cross.boundingBox();
  await page.mouse.click(at!.x + at!.width / 2, at!.y + at!.height / 2);
  await expect(marks).toHaveText('2 bookmarks');
  await expect(spread).toHaveText('Page 6–7 / 12');

  // From the keyboard: Delete on a tab
  await page.locator('[data-bookturn-tab="6"]').focus();
  await page.keyboard.press('Delete');
  await expect(marks).toHaveText('1 bookmarks');
  await expect(spread).toHaveText('Page 6–7 / 12');

  // From outside: the page shown gets a tab, reported back
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
  await expect(marks).toHaveText('2 bookmarks');
  await expect(page.locator('[data-bookturn-tab="6"]')).toBeVisible();

  // Editing off: tabs stay and still take you there, but none can be added or taken off
  await page.locator('#edit-bookmarks').uncheck();
  await page.waitForTimeout(100);
  await expect(page.locator('[data-bookturn-tab-slot="right"]')).toBeHidden();
  await page.locator('[data-bookturn-tab="6"]').focus();
  await page.keyboard.press('Delete');
  await expect(marks).toHaveText('2 bookmarks');
});

test('bookmarks: a tab goes with its page when it is torn out, and comes back with it', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: { goTo(page: number): void; setOptions(o: object): void } }).book;
    book.setOptions({
      bookmarks: [{ page: 2 }, { page: 3 }, { page: 4 }, { page: 9 }],
      duration: 0,
      paper: 'newspaper',
      tearable: true,
    });
    book.goTo(2);
    book.setOptions({ duration: 700 });
  });
  const tab = (number: number) => page.locator(`[data-bookturn-tab="${number}"]`);
  await expect(tab(3)).toHaveCSS('opacity', '1');

  // Tear out the sheet with pages 3 and 4
  const corner = (await page.locator('[data-bookturn-corner="next-bottom"]').boundingBox())!;
  const r = (await page.locator('[data-bookturn]').first().boundingBox())!;
  const spineX = r.x + r.width / 2;
  const start = { x: corner.x + corner.width - 6, y: corner.y + corner.height - 6 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(start.x + ((spineX - start.x) * i) / 15, start.y);
  await page.waitForTimeout(300);
  // Far past the spine but inside the window: Firefox drops pointer events outside it,
  // so a release out there would never arrive
  const far = { x: Math.max(r.x - 150, 2), y: Math.max(r.y - 150, 2) };
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(spineX + ((far.x - spineX) * i) / 20, start.y + ((far.y - start.y) * i) / 20);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12');
  await page.waitForTimeout(2500);

  // Their tabs are gone with them (and can't be reached), but still in the list
  await expect(tab(3)).toHaveCSS('opacity', '0');
  await expect(tab(4)).toHaveCSS('opacity', '0');
  await expect(tab(4)).toHaveAttribute('aria-hidden', 'true');
  expect(await page.evaluate(() => (window as unknown as { book: { bookmarks: unknown[] } }).book.bookmarks.length)).toBe(4);
  // Page 2 lies open in its place, with its tab stuck on it
  await expect(tab(2)).toHaveCSS('opacity', '1');
  await expect(tab(2)).toHaveCSS('z-index', '35');

  // Turning on makes the book whole again: the tabs come back
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('#spread')).toHaveText('Page 6–7 / 12');
  await page.waitForTimeout(1500);
  await expect(tab(3)).toHaveCSS('opacity', '1');
  await expect(tab(4)).toHaveCSS('opacity', '1');
});

test('bookmarks on touch: tap the fore-edge to add, tap an open tab to name it', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: { goTo(page: number): void; setOptions(o: object): void } }).book;
    book.setOptions({ duration: 0 });
    book.goTo(8);
  });
  await expect(page.locator('#spread')).toHaveText('Page 8–9 / 12');

  // No pointing on touch: a tap on the fore-edge shows the tab to come, a tap on it sticks it on
  const band = (await page.locator('[data-bookturn-tab-slot="right"]').boundingBox())!;
  await page.touchscreen.tap(band.x + band.width / 2, band.y + band.height - 20);
  const ghost = page.getByRole('button', { name: 'Add a bookmark: Page 9' });
  await expect(ghost).toHaveCSS('opacity', '0.7');
  const plus = (await ghost.boundingBox())!;
  await page.touchscreen.tap(plus.x + plus.width - 10, plus.y + plus.height / 2);
  const tab = page.locator('[data-bookturn-tab="9"]');
  await expect(tab).toHaveAccessibleName('Page 9');

  // Tapping the tab of the open page names it (it would go nowhere)
  const box = (await tab.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width - 10, box.y + box.height / 2);
  const field = page.getByRole('textbox', { name: 'Name the bookmark: Page 9' });
  await expect(field).toBeFocused();
  await page.keyboard.type('Press');
  await page.keyboard.press('Enter');
  await expect(tab).toHaveAccessibleName('Press');
  await expect(page.locator('#spread')).toHaveText('Page 8–9 / 12');
  await context.close();
});

test('navButtons: each side of the book, the way it reads, off at the ends and while zoomed', async ({ page }) => {
  await page.goto('/vanilla.html');
  const spread = page.getByTestId('spread');
  const prev = page.getByRole('button', { name: 'Previous page' });
  const next = page.getByRole('button', { name: 'Next page' });
  const surface = page.getByRole('region', { name: /Flipbook/ });
  const box = (await surface.boundingBox())!;

  // On the cover there is no way back
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();
  expect((await prev.boundingBox())!.x).toBeLessThan(box.x + box.width / 2);
  expect((await next.boundingBox())!.x).toBeGreaterThan(box.x + box.width / 2);
  // The book keeps clear of them
  const pages = (await page.locator('[data-bookturn] img').first().boundingBox())!;
  expect(pages.x).toBeGreaterThan((await prev.boundingBox())!.x + (await prev.boundingBox())!.width);

  await next.click();
  await expect(spread).toHaveText('Page 2–3 / 12');
  await expect(prev).toBeEnabled();
  await page.waitForTimeout(900);
  await prev.click();
  await expect(spread).toHaveText('Page 1 / 12');
  await page.waitForTimeout(900);

  // Right to left: on is to the left
  await page.locator('#rtl').check();
  await expect.poll(async () => (await next.boundingBox())!.x).toBeLessThan(box.x + box.width / 2);
  await next.click();
  await expect(spread).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(900);

  // Zoomed in: out of the way, and out of the tab order
  await page.evaluate(() => (window as unknown as { book: { zoomIn(): void } }).book.zoomIn());
  await expect(next).toHaveCSS('opacity', '0');
  await expect(next).toHaveAttribute('tabindex', '-1');

  // Off: gone
  await page.evaluate(() => (window as unknown as { book: { setOptions(o: object): void } }).book.setOptions({ navButtons: false }));
  await expect(page.locator('[data-bookturn-nav]')).toHaveCount(0);
});

test('bookmarks: the name keeps its place on the tab while its sheet turns', async ({ page }) => {
  await page.goto('/vanilla.html');
  // Page 4 is on the back of a paper sheet; page 2 is on the back of the cover, a board
  for (const [from, number] of [[2, 4], [1, 2]] as const) {
    await page.evaluate(
      ([start, mark]) => {
        const { book } = window as unknown as { book: { goTo(n: number): void; setOptions(o: object): void } };
        book.setOptions({ bookmarks: [{ label: 'Ab', page: mark }], duration: 0 });
        book.goTo(start!);
      },
      [from, number],
    );
    await page.waitForTimeout(400);
    // Where the name is on the tab, in the tab's own box: on the copy that turns with the sheet
    // (as laid out, before its transform), and once it has landed
    const place = (selector: string) =>
      page.evaluate((query) => {
        const tab = document.querySelector<HTMLElement>(query)!;
        const text = tab.firstElementChild as HTMLElement;
        return { left: text.offsetLeft, shown: getComputedStyle(tab).display !== 'none', top: text.offsetTop };
      }, selector);
    await page.evaluate(() => {
      const { book } = window as unknown as { book: { next(): void; setOptions(o: object): void } };
      book.setOptions({ duration: 1500 });
      book.next();
    });
    const flap = `[data-bookturn-tab-flap="${number}"]`;
    await expect(page.locator(flap)).toBeVisible();
    const turning = await place(flap);
    await expect(page.locator(flap)).toBeHidden({ timeout: 4000 });
    const landed = await place(`[data-bookturn-tab="${number}"]`);
    expect(Math.abs(turning.left - landed.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(turning.top - landed.top)).toBeLessThanOrEqual(1);
  }
});

test('slider: shows where the book is, the book turns with it as it is dragged', async ({ page }) => {
  await page.goto('/vanilla.html');
  const spread = page.getByTestId('spread');
  const slider = page.getByRole('slider', { name: 'Page' });
  const tip = page.locator('[data-bookturn-slider-tip]');
  await expect(slider).toHaveCount(0);
  const before = (await page.getByRole('region', { name: /Flipbook/ }).boundingBox())!;
  await page.locator('#slider').check();
  await expect(slider).toHaveAttribute('aria-valuetext', 'Page 1 of 12');
  // Under the book, not over it
  const surface = (await page.getByRole('region', { name: /Flipbook/ }).boundingBox())!;
  const box = (await slider.boundingBox())!;
  expect(surface.height).toBe(before.height - 44);
  expect(box.y).toBeGreaterThanOrEqual(surface.y + surface.height - 1);
  const y = box.y + box.height / 2;

  // Dragging names the pages and turns the book as it goes (7 spreads: 0 to 6)
  const entries = await page.evaluate(() => history.length);
  await page.mouse.move(box.x + 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
  await expect(tip).toHaveText('Pages 6–7 of 12');
  await expect(spread).toHaveText('Page 6–7 / 12');
  // Back again without letting go: the book comes along, and comes to rest there
  await page.mouse.move(box.x + box.width / 6, y, { steps: 5 });
  await expect(spread).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(1200);
  await expect(page.locator('[data-bookturn] img[alt="Page 2"]')).toBeVisible();
  await page.mouse.move(box.x + box.width / 2, y, { steps: 5 });
  await page.mouse.up();
  await expect(spread).toHaveText('Page 6–7 / 12');
  await expect(tip).toBeHidden();
  await page.waitForTimeout(1200);
  // The thumb keeps to the pointer between spreads too, and settles on one when let go
  const thumb = page.locator('[data-bookturn-slider-thumb]');
  const off = async (x: number) => {
    const at = (await thumb.boundingBox())!;
    return Math.abs(at.x + at.width / 2 - x);
  };
  await page.mouse.down();
  for (const along of [0.52, 0.54, 0.56]) {
    await page.mouse.move(box.x + box.width * along, y);
    await expect.poll(() => off(box.x + box.width * along)).toBeLessThan(1.5);
  }
  await page.mouse.up();
  await expect.poll(() => off(box.x + box.width / 2)).toBeLessThan(1.5);
  // The whole drag is one step back in the browser's history
  await expect(page).toHaveURL(/#leaf=6$/);
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);

  // It follows the book, and has keys of its own
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(slider).toHaveAttribute('aria-valuenow', '5');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(spread).toHaveText('Page 6–7 / 12');
  await page.keyboard.press('End');
  await expect(spread).toHaveText('Page 12 / 12');

  // Right to left: the end is on the left
  await page.locator('#rtl').check();
  await page.mouse.click(box.x + box.width - 2, y);
  await expect(spread).toHaveText('Page 1 / 12');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(spread).toHaveText('Page 2–3 / 12');

  // One page at a time: a step a page
  await page.evaluate(() => (window as unknown as { book: { setOptions(o: object): void } }).book.setOptions({ mode: 'single' }));
  await expect(slider).toHaveAttribute('aria-valuemax', '12');

  // Off: gone, and the book has its height back
  await page.locator('#slider').uncheck();
  await expect(slider).toHaveCount(0);
  expect((await page.getByRole('region', { name: /Flipbook/ }).boundingBox())!.height).toBe(before.height);
});

for (const [name, url, toggle] of [
  ['Vue', '/', '[name="slider"]'],
  ['React', '/react.html', '[name="slider"]'],
  ['<book-turn>', '/element.html', '#slider'],
] as const) {
  test(`slider through ${name}: turned on and off, turns the book`, async ({ page }) => {
    await page.goto(url);
    const slider = page.getByRole('slider', { name: 'Page' });
    await page.locator(toggle).check();
    await slider.focus();
    await page.keyboard.press('Home');
    await expect(slider).toHaveAttribute('aria-valuenow', '1');
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuenow', '2');
    await page.locator(toggle).uncheck();
    await expect(slider).toHaveCount(0);
  });
}

test('bookmarks: a tab goes over with its turning sheet, and away with a torn-out one', async ({ page }) => {
  await page.goto('/vanilla.html');
  const book = (fn: string) => page.evaluate(fn);
  await book(`book.setOptions({ bookmarks: [{ page: 3 }, { page: 4 }, { page: 5 }], duration: 0, paper: 'newspaper', tearable: true }); book.goTo(2)`);
  const tab = (number: number) => page.locator(`[data-bookturn-tab="${number}"]`);
  const flap = (number: number) => page.locator(`[data-bookturn-tab-flap="${number}"]`);
  const surface = (await page.getByRole('region', { name: /Flipbook/ }).boundingBox())!;
  const middle = surface.x + surface.width / 2;

  // Halfway over: page 4's tab, on the back of the turning sheet, shows on the flap, left of where it was
  await book(`book.setOptions({ duration: 3000 }); book.next()`);
  await page.waitForTimeout(1500);
  await expect(flap(4)).toBeVisible();
  const over = (await flap(4).boundingBox())!;
  expect(over.x).toBeLessThan((await tab(5).boundingBox())!.x - 40);
  // It lands where the tab of an open left-hand page lies, with nothing left over
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12', { timeout: 4000 });
  await page.waitForTimeout(200);
  await expect(flap(4)).toBeHidden();
  expect((await tab(4).boundingBox())!.x).toBeLessThan(middle);
  await expect(tab(4)).toHaveCSS('z-index', '35');

  // Tear out the sheet with pages 5 and 6 (fast and far): page 5's tab goes with it, never back to
  // the book; page 7 lies open at once, its tab on it
  await book(`book.setOptions({ bookmarks: [{ page: 5 }, { page: 7 }], duration: 700 })`);
  await page.waitForTimeout(200);
  const corner = (await page.locator('[data-bookturn-corner="next-bottom"]').boundingBox())!;
  const r = (await page.locator('[data-bookturn]').first().boundingBox())!;
  const spineX = r.x + r.width / 2;
  const start = { x: corner.x + corner.width - 6, y: corner.y + corner.height - 6 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(start.x + ((spineX - start.x) * i) / 15, start.y);
  await page.waitForTimeout(300);
  // Far past the spine but inside the window: Firefox drops pointer events outside it,
  // so a release out there would never arrive
  const far = { x: Math.max(r.x - 150, 2), y: Math.max(r.y - 150, 2) };
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(spineX + ((far.x - spineX) * i) / 20, start.y + ((far.y - start.y) * i) / 20);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForTimeout(100);
  await expect(tab(7)).toHaveCSS('z-index', '35');
  // Not lying in the book anywhere while the sheet falls
  for (let i = 0; i < 6; i++) {
    const style = await tab(5).evaluate((el) => ({ shown: el.style.visibility !== 'hidden' && el.style.opacity !== '0', transform: el.style.transform }));
    if (style.shown) expect(style.transform).toContain('matrix');
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(2000);
  await expect(tab(5)).toHaveCSS('opacity', '0');
  await expect(flap(5)).toBeHidden();
});

/** Tear the sheet with pages 3 and 4 out, carry it to `middle` and shake it. The mouse stays down */
async function shakeSheet(
  page: Page,
  middle: (book: { height: number; width: number; x: number; y: number }) => { x: number; y: number },
  crumples = true,
) {
  const corner = (await page.locator('[data-bookturn-corner="next-bottom"]').boundingBox())!;
  const r = (await page.locator('[data-bookturn]').first().boundingBox())!;
  const spineX = r.x + r.width / 2;
  const start = { x: corner.x + corner.width - 6, y: corner.y + corner.height - 6 };
  let at = start;
  const drag = async (to: { x: number; y: number }, steps: number) => {
    const from = at;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
      await page.waitForTimeout(16);
    }
    at = to;
  };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await drag({ x: spineX, y: start.y }, 15);
  await page.waitForTimeout(300);
  await drag({ x: Math.max(r.x - 150, 2), y: Math.max(r.y - 150, 2) }, 20);
  await page.waitForTimeout(200);
  // Torn out and carried back over the book: still a whole sheet
  const to = middle(r);
  await drag(to, 14);
  await page.waitForTimeout(400);
  await expect(page.locator('[data-bookturn-crumple]')).toHaveCount(0);
  for (let i = 0; i < 8; i++) await drag({ x: to.x + (i % 2 ? 0 : r.width * 0.16), y: to.y }, 5);
  await expect(page.locator('[data-bookturn-crumple]')).toHaveCount(crumples ? 1 : 0);
}

async function openForCrumpling(page: Page, options: object = {}) {
  await page.goto('/vanilla.html');
  await page.evaluate((more) => {
    const { book } = window as unknown as { book: { goTo(page: number): void; setOptions(o: object): void } };
    book.setOptions({ duration: 0, tearable: true, ...more });
    book.goTo(2);
    book.setOptions({ duration: 700 });
  }, options);
}

test('shaking a torn-out sheet crumples it into a ball, thrown when let go', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openForCrumpling(page);
  await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height * 0.45 }));
  const ball = page.locator('[data-bookturn-crumple]');
  // Image pages are painted on one canvas
  await expect(ball.locator('canvas')).toHaveCount(1);
  await expect(ball).toHaveAttribute('aria-hidden', 'true');

  await page.mouse.up();
  await expect(ball).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12');
  expect(errors).toEqual([]);
});

test('crumpling a page whose image is missing does not make canvases without end', async ({ page }) => {
  await page.addInitScript(() => {
    const create = document.createElement.bind(document);
    const counter = window as unknown as { canvases: number };
    counter.canvases = 0;
    document.createElement = ((name: string, options?: ElementCreationOptions) => {
      if (name === 'canvas') counter.canvases++;
      return create(name, options);
    }) as typeof document.createElement;
  });
  await openForCrumpling(page, { pages: Array.from({ length: 12 }, (_, index) => `/missing-${index}.png`) });
  await page.route('**/missing-*.png', (route) => route.abort());
  const before = await page.evaluate(() => (window as unknown as { canvases: number }).canvases);
  await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height * 0.45 }));
  const made = (await page.evaluate(() => (window as unknown as { canvases: number }).canvases)) - before;
  expect(made).toBeLessThanOrEqual(6);
  await page.mouse.up();
});

test('the shadow of a crumpled sheet reaches past the edge of the book', async ({ page }) => {
  await openForCrumpling(page);
  await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height + 40 }));
  // All of its outline lies within what is painted
  const cut = await page.evaluate(() => {
    const ball = document.querySelector('[data-bookturn-crumple]')!;
    const shape = ball.previousElementSibling!.firstElementChild as HTMLElement;
    const numbers = shape.style.clipPath.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const ys = numbers.filter((_, index) => index % 2 === 1);
    return Math.max(...ys) - shape.offsetHeight;
  });
  expect(cut).toBeLessThanOrEqual(1);
  await page.mouse.up();
});

test('crumple: false leaves a torn-out sheet as it is, however it is shaken', async ({ page }) => {
  await openForCrumpling(page, { crumple: false });
  await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height * 0.45 }), false);
  await page.mouse.up();
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12');
});

test('<book-turn>: crumples unless crumple="false"', async ({ page }) => {
  for (const off of [false, true]) {
    await page.goto('/element.html');
    await page.evaluate((set) => {
      const element = document.querySelector('book-turn')!;
      element.setAttribute('page', '2');
      if (set) element.setAttribute('crumple', 'false');
    }, off);
    await page.waitForTimeout(1500);
    await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height * 0.45 }), !off);
    await page.mouse.up();
  }
});

test('crumpling a page with a large canvas on it copies its pixels about once, not once a facet', async ({ page }) => {
  await openForCrumpling(page);
  await page.evaluate(() => {
    const { book } = window as unknown as { book: { setOptions(o: object): void } };
    book.setOptions({
      renderPage: (element: HTMLElement) => {
        const canvas = Object.assign(document.createElement('canvas'), { height: 1600, width: 1131 });
        canvas.style.cssText = 'display: block; width: 100%; height: 100%';
        const context = canvas.getContext('2d')!;
        context.fillStyle = 'rgb(200, 30, 30)';
        context.fillRect(0, 0, 1131, 1600);
        element.append(canvas);
      },
    });
  });
  await page.waitForTimeout(300);
  await shakeSheet(page, (r) => ({ x: r.x + r.width * 0.35, y: r.y + r.height * 0.45 }));
  const { pixels, red } = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll<HTMLCanvasElement>('[data-bookturn-crumple] canvas')];
    return {
      pixels: canvases.reduce((sum, { height, width }) => sum + height * width, 0) / (1131 * 1600),
      red: canvases.filter((canvas) => {
        const middle = canvas.getContext('2d')!.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data;
        return middle[0] === 200 && middle[3] === 255;
      }).length,
    };
  });
  // Both sides of the sheet, their facets overlapping a little
  expect(pixels).toBeLessThan(6);
  expect(red).toBeGreaterThan(20);
  await page.mouse.up();
});
