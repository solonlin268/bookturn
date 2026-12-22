import { expect, type Page, test } from '@playwright/test';

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

for (const [name, path] of [
  ['without zone.js', '/angular.html'],
  ['with zone.js', '/angular.html?zone'],
] as const) {
  test(`Angular (${name}): page bound both ways, corner drag, options and templates`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(path);
    const book = page.getByRole('region', { name: /Flipbook/ });
    await expect(book.getByRole('img', { name: 'Page 1' })).toBeVisible();
    await expect(page.locator('div[data-bookturn]')).toHaveCount(1);
    // The first spread rendered before the book was made is gone
    await expect(page.locator('bookturn-flipbook > div > img')).toHaveCount(0);

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByTestId('page')).toHaveText('page 2');
    await page.waitForTimeout(900);

    // A new but identical pages array must not rebuild the page elements
    await page.evaluate(() => {
      document.querySelector<HTMLImageElement>('div[data-bookturn] img[alt="Page 2"]')!.dataset.marked = 'yes';
    });
    await page.getByRole('button', { name: /Re-render/ }).click();
    await page.getByRole('button', { name: /Re-render/ }).click();
    await expect(page.locator('img[alt="Page 2"][data-marked="yes"]')).toHaveCount(1);

    // Corner drag
    const corner = page.locator('[data-bookturn-corner="next-bottom"]');
    const box = (await corner.boundingBox())!;
    await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
    await page.mouse.down();
    await page.mouse.move(box.x - 450, box.y - 80, { steps: 12 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/screens/angular-fold.png' });
    await page.mouse.up();
    await expect(page.getByTestId('page')).toHaveText('page 4');
    await page.waitForTimeout(900);

    // Out of range comes back clamped, also when that page is already shown
    for (let time = 0; time < 2; time++) {
      await page.getByRole('button', { name: 'Set page 999' }).click();
      await expect(page.getByTestId('page')).toHaveText('page 12');
      await page.waitForTimeout(2200);
    }

    // A new pageLabel updates the alt text of pages already drawn
    await page.locator('input[name=chinese]').check();
    await expect(book.getByRole('img', { name: '第 12 頁' })).toBeVisible();
    await page.locator('input[name=chinese]').uncheck();

    // Bookmarks go both ways
    await page.getByRole('button', { exact: true, name: 'Bookmark' }).click();
    await expect(page.getByTestId('marks')).toHaveText('3 bookmarks');
    const tab = page.getByRole('button', { exact: true, name: 'Page 12' });
    await tab.focus();
    await tab.press('Delete');
    await expect(page.getByTestId('marks')).toHaveText('2 bookmarks');

    // Pages from a template: state updates reach them, clicks and typing work
    await page.locator('input[name=html]').check();
    await page.getByRole('button', { name: 'Clicked 0' }).first().click();
    await expect(page.getByRole('button', { name: 'Clicked 1' }).first()).toBeVisible();
    const note = page.getByRole('textbox', { name: 'Note 12' });
    await note.fill('-0');
    await note.press('ArrowLeft');
    await expect(note).toHaveValue('-0');
    await expect(page.getByTestId('page')).toHaveText('page 12');

    // The template knows when the book is zoomed
    await expect(page.locator('.html-page[data-zoomed=true]')).toHaveCount(0);
    await book.focus();
    await page.keyboard.press('+');
    await expect(page.locator('.html-page[data-zoomed=true]').filter({ visible: true })).toHaveCount(1);
    await page.keyboard.press('0');

    // Taken away and put back: nothing left behind, and the page kept by its binding
    await page.locator('input[name=shown]').uncheck();
    await expect(page.locator('[data-bookturn], .html-page, [data-bookturn-thumbnails]')).toHaveCount(0);
    await page.locator('input[name=shown]').check();
    await expect(page.getByRole('heading', { name: 'Angular page 12' })).toBeVisible();
    await expect(page.locator('div[data-bookturn]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

test('Angular: templates in the turn buttons', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/angular.html');
  const prev = page.getByRole('button', { name: 'Previous page' });
  const next = page.getByRole('button', { name: 'Next page' });
  await expect(next.locator('path')).toHaveAttribute('d', 'M9.5 6l6 6-6 6');

  await page.getByRole('checkbox', { name: 'Own arrows' }).check();
  await expect(next.locator('path')).toHaveAttribute('d', 'M5 12h14M13 6l6 6-6 6');
  await expect(prev.locator('path')).toHaveAttribute('d', 'M19 12H5M11 6l-6 6 6 6');
  await expect(prev.locator('svg')).toHaveAttribute('data-disabled', 'true');
  await expect(page.locator('[data-bookturn-nav] svg')).toHaveCount(2);
  await expect(next).toHaveAccessibleName('Next page');
  await next.click();
  await expect(prev.locator('svg')).toHaveAttribute('data-disabled', 'false');

  // The buttons off and on again, still with the template
  await page.getByRole('checkbox', { name: 'Turn buttons' }).uncheck();
  await expect(page.locator('.own-arrow')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Turn buttons' }).check();
  await expect(next.locator('.own-arrow')).toHaveCount(1);

  await page.getByRole('checkbox', { name: 'Own arrows' }).uncheck();
  await expect(next.locator('path')).toHaveAttribute('d', 'M9.5 6l6 6-6 6');
  await expect(page.locator('[data-bookturn-nav] svg')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('Angular: controls laid over the book, and the thumbnail strip', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/angular.html');
  await expect(page.locator('.float-button')).toHaveText('Fullscreen');
  await page.locator('.float-button').click();
  await expect(page.locator('.float-button')).toHaveText('Exit');
  await page.locator('.float-button').click();
  await expect(page.locator('.float-button')).toHaveText('Fullscreen');

  const strip = page.getByRole('listbox', { name: 'Pages' });
  await expect(strip.getByRole('option')).toHaveCount(7);
  await strip.locator('[data-page="8"]').click();
  await expect(page.getByTestId('page')).toHaveText('page 8');
  await expect(strip.getByRole('option', { name: /^Pages 8–9 of 12/ })).toHaveAttribute('aria-selected', 'true');

  // Autoplay stopped by the reader is reported
  await page.locator('input[name=autoplay]').check();
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page.locator('input[name=autoplay]')).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('Angular: a shorter book and its page set together open on that page', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/angular.html');
  await page.getByRole('button', { name: 'Set page 999' }).click();
  await expect(page.getByTestId('page')).toHaveText('page 12');
  await page.waitForTimeout(2200);
  await page.getByRole('button', { name: 'Short book, page 1' }).click();
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('page')).toHaveText('page 1');
  await expect(page.getByRole('region', { name: /Flipbook/ }).getByRole('img', { name: 'Page 1', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
