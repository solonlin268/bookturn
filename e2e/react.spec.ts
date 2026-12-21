import { expect, test } from '@playwright/test';

test('React: controlled page, corner drag, re-renders and React pages', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/react.html');
  const book = page.getByRole('region', { name: /Flipbook/ });
  await expect(book.getByRole('img', { name: 'Page 1' })).toBeVisible();
  // StrictMode mounts twice: exactly one book must be left
  await expect(page.locator('div[data-bookturn]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByTestId('page')).toHaveText('page 2');
  await page.waitForTimeout(900);

  // Re-rendering the parent (new pages array each time) must not rebuild the page elements
  const marked = await page.evaluate(() => {
    const image = document.querySelector<HTMLImageElement>('div[data-bookturn] img[alt="Page 2"]')!;
    image.dataset.marked = 'yes';
    return true;
  });
  expect(marked).toBe(true);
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
  await page.screenshot({ path: 'test-results/screens/react-fold.png' });
  await page.mouse.up();
  await expect(page.getByTestId('page')).toHaveText('page 4');
  await page.waitForTimeout(900);

  // Controlled value out of range comes back clamped
  await page.getByRole('button', { name: 'Set page 999' }).click();
  await expect(page.getByTestId('page')).toHaveText('page 12');
  await page.waitForTimeout(2200);

  // Changing pageLabel updates the alt text of pages already drawn
  await page.locator('input[name=chinese]').check();
  await expect(book.getByRole('img', { name: '第 12 頁' })).toBeVisible();
  await page.locator('input[name=chinese]').uncheck();

  // Locked: the owner refuses page changes, so the book goes back to the controlled page
  await page.locator('input[name=locked]').check();
  await page.getByRole('button', { name: 'Previous page' }).click();
  await page.waitForTimeout(2000);
  await expect(book.getByRole('img', { name: 'Page 12' })).toBeVisible();
  await expect(book.getByRole('img', { name: 'Page 10' })).toBeHidden();
  await page.locator('input[name=locked]').uncheck();

  // React-rendered pages: state updates reach them, clicks and typing work
  await page.locator('input[name=html]').check();
  await page.getByRole('button', { name: 'Clicked 0' }).first().click();
  await expect(page.getByRole('button', { name: 'Clicked 1' }).first()).toBeVisible();
  const note = page.getByRole('textbox', { name: 'Note 12' });
  await note.fill('-0');
  await note.press('ArrowLeft');
  await expect(note).toHaveValue('-0');
  await expect(page.getByTestId('page')).toHaveText('page 12');

  expect(errors).toEqual([]);
});
