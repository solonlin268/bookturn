import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

type Book = { destroy(): void; setOptions(options: object): void };
const MIRRORED = 'matrix(-1, 0, 0, 1, 0, 0)';

/** The built-in button that turns that way, and the side it is on */
function button(page: Page, direction: 'next' | 'prev', root: Locator | Page = page) {
  return root.locator(`[data-bookturn-nav="${direction}"]`);
}

async function side(page: Page, locator: Locator) {
  const surface = (await page.getByRole('region', { name: /Flipbook/ }).first().boundingBox())!;
  const box = (await locator.boundingBox())!;
  return box.x + box.width / 2 < surface.x + surface.width / 2 ? 'left' : 'right';
}

test('navIcons (vanilla): custom content, replaced and given back, mirrored in rtl', async ({ page }) => {
  await page.goto('/vanilla.html');
  const prev = page.getByRole('button', { name: 'Previous page' });
  const next = page.getByRole('button', { name: 'Next page' });
  await expect(next.locator('svg')).toHaveCount(1);

  // A node and an HTML string
  await page.evaluate(() => {
    const icon = document.createElement('b');
    icon.id = 'my-prev';
    icon.textContent = 'P';
    Object.assign(window, { myPrev: icon });
    (window as unknown as { book: Book }).book.setOptions({
      navIcons: { next: '<i id="my-next">N</i>', prev: icon },
    });
  });
  // At once, not on the next frame
  await expect(prev.locator('#my-prev')).toHaveCount(1);
  await expect(next.locator('#my-next')).toHaveCount(1);
  await expect(next.locator('svg')).toHaveCount(0);
  // The names stay those of navLabels; the content is hidden from screen readers
  await expect(prev).toHaveAccessibleName('Previous page');
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveAttribute('aria-hidden', 'true');
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', 'none');
  expect(await side(page, prev)).toBe('left');

  // Right to left: they swap sides and the content is mirrored with them
  await page.locator('#rtl').check();
  await expect.poll(() => side(page, next)).toBe('left');
  expect(await side(page, prev)).toBe('right');
  await expect(next.locator('#my-next')).toHaveCount(1);
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', MIRRORED);
  await expect(prev.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', MIRRORED);
  await next.click();
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');

  // Replaced: the node is taken out of the button, the chevron is back where an entry is left out
  const taken = await page.evaluate(() => {
    const book = (window as unknown as { book: Book; myPrev: HTMLElement }).book;
    book.setOptions({ navIcons: { next: '<i id="other">O</i>' } });
    return (window as unknown as { myPrev: HTMLElement }).myPrev.isConnected;
  });
  expect(taken).toBe(false);
  await expect(prev.locator('svg')).toHaveCount(1);
  await expect(next.locator('#other')).toHaveCount(1);

  // Given back on destroy too
  const back = await page.evaluate(() => {
    const w = window as unknown as { book: Book; myPrev: HTMLElement };
    w.book.setOptions({ navIcons: { prev: w.myPrev } });
    const inside = w.myPrev.isConnected;
    w.book.destroy();
    return { after: w.myPrev.parentNode === null, inside };
  });
  expect(back).toEqual({ after: true, inside: true });
});

test('navIcons (Vue): #prev / #next slots render into the buttons', async ({ page }) => {
  await page.goto('/');
  const prev = page.getByRole('button', { name: 'Previous page' });
  const next = page.getByRole('button', { name: 'Next page' });
  await expect(prev.locator('svg.nav-arrow')).toHaveCount(1);
  await expect(next.locator('svg.nav-arrow')).toHaveCount(1);
  await expect(page.locator('[data-bookturn-nav] svg')).toHaveCount(2);
  await expect(prev).toBeDisabled();
  await next.click();
  await expect(prev).toBeEnabled();
  await page.waitForTimeout(900);

  // Right to left: on is on the left, its arrow mirrored to point outwards
  await page.locator('input[name="rtl"]').check();
  await expect.poll(() => side(page, next)).toBe('left');
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', MIRRORED);
  await expect(next.locator('svg.nav-arrow')).toHaveCount(1);
});

test('navIcons (React): ReactNodes portalled into the buttons', async ({ page }) => {
  await page.goto('/react.html');
  const prev = page.getByRole('button', { name: 'Previous page' });
  const next = page.getByRole('button', { name: 'Next page' });
  // Off by default: the chevrons
  await expect(next.locator('path')).toHaveAttribute('d', 'M9.5 6l6 6-6 6');

  await page.getByRole('checkbox', { name: 'Own arrows' }).check();
  await expect(next.locator('path')).toHaveAttribute('d', 'M5 12h14M13 6l6 6-6 6');
  await expect(prev.locator('path')).toHaveAttribute('d', 'M19 12H5M11 6l-6 6 6 6');
  await expect(page.locator('[data-bookturn-nav] svg')).toHaveCount(2);
  await expect(next).toHaveAccessibleName('Next page');

  // Re-rendering keeps them
  await page.getByRole('button', { name: /Re-render/ }).click();
  await expect(next.locator('path')).toHaveAttribute('d', 'M5 12h14M13 6l6 6-6 6');

  await page.getByRole('checkbox', { name: 'Right to left' }).check();
  await expect.poll(() => side(page, next)).toBe('left');
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', MIRRORED);

  // Off again: the chevrons are back
  await page.getByRole('checkbox', { name: 'Own arrows' }).uncheck();
  await expect(next.locator('path')).toHaveAttribute('d', 'M9.5 6l6 6-6 6');
  await expect(page.locator('[data-bookturn-nav] svg')).toHaveCount(2);
});

test('navIcons (<book-turn>): slot="prev" / "next" children go into the buttons', async ({ page }) => {
  await page.goto('/element.html');
  const element = page.locator('#book');
  const prev = button(page, 'prev', element);
  const next = button(page, 'next', element);
  await expect(next).toBeVisible();

  // Added after the book was made
  await page.evaluate(() => {
    const book = document.querySelector('#book')!;
    book.insertAdjacentHTML('beforeend', '<span slot="prev" id="slot-prev">‹‹</span><span slot="next" id="slot-next">››</span>');
  });
  await expect(prev.locator('#slot-prev')).toHaveCount(1);
  await expect(next.locator('#slot-next')).toHaveCount(1);
  await expect(next).toHaveAccessibleName('Next page');
  expect(await side(page, next)).toBe('right');

  await page.locator('#rtl').check();
  await expect.poll(() => side(page, next)).toBe('left');
  await expect(next.locator('[data-bookturn-nav-icon]')).toHaveCSS('transform', MIRRORED);

  // No buttons: back in the element, and not shown there
  await page.evaluate(() => document.querySelector('#book')!.removeAttribute('nav-buttons'));
  await expect(page.locator('#book > #slot-next')).toHaveCount(1);
  await expect(page.locator('#slot-next')).toBeHidden();
  await page.evaluate(() => document.querySelector('#book')!.setAttribute('nav-buttons', ''));
  await expect(next.locator('#slot-next')).toHaveCount(1);

  // Moved elsewhere in the page: the book is made again, with them in its buttons
  await page.evaluate(() => {
    const book = document.querySelector('#book')!;
    book.parentElement!.append(book);
  });
  await expect(next.locator('#slot-next')).toHaveCount(1);
  await expect(prev.locator('#slot-prev')).toHaveCount(1);
  await expect(page.locator('[data-bookturn-nav]')).toHaveCount(2);
});
