import { expect, test } from '@playwright/test';

type Book = { goTo(page: number): void; setOptions(options: Record<string, unknown>): void };
type Demo = { book: Book };

// The vanilla demo keeps its page in the URL under `leaf` (syncUrl: 'leaf')

test('syncUrl: a link opens the page, turning writes it, back and forward go through the spreads', async ({ page }) => {
  await page.goto('/vanilla.html#x=1&leaf=7');
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  const start = await page.evaluate(() => history.length);

  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 8–9 / 12');
  // Written once the turn has settled, the other part kept
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#x=1&leaf=8');

  // A riffle through several sheets is one entry
  await page.evaluate(() => (window as unknown as Demo).book.goTo(12));
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#x=1&leaf=12');
  expect(await page.evaluate(() => history.length)).toBe(start + 2);

  await page.goBack();
  await expect(page.getByTestId('spread')).toHaveText('Page 8–9 / 12');
  await page.goBack();
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  await page.goForward();
  await expect(page.getByTestId('spread')).toHaveText('Page 8–9 / 12');
  // Going back and forth adds nothing
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => history.length)).toBe(start + 2);

  // A page typed into the URL
  await page.evaluate(() => (location.hash = 'x=1&leaf=4'));
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 12');
});

test('syncUrl: a page out of range is tidied in place; an anchor is left alone', async ({ page }) => {
  await page.goto('/vanilla.html#leaf=99');
  await expect(page.getByTestId('spread')).toHaveText('Page 12 / 12');
  expect(await page.evaluate(() => location.hash)).toBe('#leaf=12');

  await page.goto('/vanilla.html#notes');
  await expect(page.getByTestId('spread')).toHaveText('Page 1 / 12');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => location.hash)).toBe('#notes');
});

test('autoplay: turns on its own, holds back under the pointer, stops when the reader turns', async ({ page }) => {
  await page.goto('/vanilla.html');
  await expect(page.getByTestId('spread')).toHaveText('Page 1 / 12');
  const autoplay = page.getByRole('checkbox', { name: 'Autoplay' });

  await page.evaluate(() => (window as unknown as Demo).book.setOptions({ autoplay: 300 }));
  await expect(autoplay).toBeChecked();
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 12');
  // Autoplay's turns replace the URL's entry rather than adding one each
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#leaf=2');

  // Pointing at the book holds it
  const box = (await page.locator('#book').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(900);
  const held = await page.getByTestId('spread').textContent();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('spread')).toHaveText(held!);
  await expect(autoplay).toBeChecked();

  // Away from it, it goes on
  await page.mouse.move(5, 5);
  await expect(page.getByTestId('spread')).not.toHaveText(held!, { timeout: 3000 });

  // A key turns the page: autoplay stops, and says so
  await page.getByRole('region', { name: /Flipbook/ }).focus();
  const before = await page.getByTestId('spread').textContent();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('spread')).not.toHaveText(before!);
  await expect(autoplay).not.toBeChecked();
  const stopped = await page.getByTestId('spread').textContent();
  await page.getByRole('button', { name: 'Previous', exact: true }).focus();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('spread')).toHaveText(stopped!);
});

for (const [name, path, shown] of [
  ['Vue', '/', 'spread'],
  ['React', '/react.html', 'page'],
] as const) {
  test(`autoplay through ${name}: the prop starts it, the reader stops it and the binding follows`, async ({ page }) => {
    await page.goto(path);
    const status = page.getByTestId(shown);
    const before = await status.textContent();
    const autoplay = page.getByRole('checkbox', { name: 'Autoplay' });
    await autoplay.check();
    await expect(status).not.toHaveText(before!, { timeout: 5000 });
    await expect(autoplay).toBeChecked();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(autoplay).not.toBeChecked();
  });
}
