import { expect, type Page, test } from '@playwright/test';

/** A book of square pages: 2 is a wide image (red on top, blue below), 3 a tall one, all green */
async function openMixed(page: Page, options: object = {}) {
  await page.goto('/vanilla.html');
  await page.evaluate((more) => {
    const draw = (width: number, height: number, colours: string[]) => {
      const canvas = Object.assign(document.createElement('canvas'), { height, width });
      const context = canvas.getContext('2d')!;
      colours.forEach((colour, index) => {
        context.fillStyle = colour;
        context.fillRect(0, (height / colours.length) * index, width, height);
      });
      return canvas.toDataURL();
    };
    const wide = draw(400, 200, ['rgb(200, 0, 0)', 'rgb(0, 0, 200)']);
    const tall = draw(200, 400, ['rgb(0, 160, 0)']);
    const square = draw(200, 200, ['rgb(240, 230, 210)']);
    const { book } = window as unknown as { book: { goTo(page: number): void; setOptions(o: object): void } };
    book.setOptions({ aspectRatio: 1, duration: 0, pages: [square, wide, tall, square, square, square], ...more });
    book.goTo(2);
  }, options);
  await expect(page.locator('div[data-bookturn] img[alt="Page 3"]')).toBeVisible();
}

const styleOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const { backgroundImage, objectFit } = getComputedStyle(el);
    return { backgroundImage, objectFit };
  });

test('an image of another shape is shown whole, in margins the colour of its own edges', async ({ page }) => {
  await openMixed(page);
  const wide = 'div[data-bookturn] img[alt="Page 2"]';
  await expect.poll(async () => (await styleOf(page, wide)).backgroundImage).toContain('linear-gradient');
  const style = await styleOf(page, wide);
  expect(style.objectFit).toBe('contain');
  expect(style.backgroundImage).toMatch(/rgb\(200, 0, 0\).*rgb\(0, 0, 200\)/);
  expect((await styleOf(page, 'div[data-bookturn] img[alt="Page 3"]')).backgroundImage).toMatch(/to right.*rgb\(0, 160, 0\)/);
  // One that fits has none
  await page.evaluate(() => (window as unknown as { book: { goTo(page: number): void } }).book.goTo(4));
  await expect(page.locator('div[data-bookturn] img[alt="Page 4"]')).toBeVisible();
  expect((await styleOf(page, 'div[data-bookturn] img[alt="Page 4"]')).backgroundImage).toBe('none');
  // The thumbnails are fitted the same way
  const thumbnail = '[data-bookturn-thumbnails] [data-page="2"] img';
  await expect.poll(async () => (await styleOf(page, thumbnail)).backgroundImage).toContain('rgb(200, 0, 0)');
});

test("imageFit: 'cover' fills the page, and can be changed on the go", async ({ page }) => {
  await openMixed(page, { imageFit: 'cover' });
  const wide = 'div[data-bookturn] img[alt="Page 2"]';
  await expect.poll(() => styleOf(page, wide)).toEqual({ backgroundImage: 'none', objectFit: 'cover' });
  expect((await styleOf(page, '[data-bookturn-thumbnails] [data-page="2"] img')).objectFit).toBe('cover');
  await page.evaluate(() =>
    (window as unknown as { book: { setOptions(o: object): void } }).book.setOptions({ imageFit: 'contain' }),
  );
  await expect.poll(async () => (await styleOf(page, wide)).objectFit).toBe('contain');
});

test('<book-turn image-fit="cover">', async ({ page }) => {
  await page.goto('/element.html');
  const image = 'book-turn img[alt="Page 1"]';
  await expect.poll(async () => (await styleOf(page, image)).objectFit).toBe('contain');
  await page.evaluate(() => document.querySelector('book-turn')!.setAttribute('image-fit', 'cover'));
  await expect.poll(async () => (await styleOf(page, image)).objectFit).toBe('cover');
});
