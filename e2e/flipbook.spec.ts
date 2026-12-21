import { expect, test } from '@playwright/test';

const shot = (name: string) => `test-results/screens/${name}.png`;

test('turns, folds, riffles and zooms', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto('/');
  const book = page.getByRole('region', { name: /Flipbook/ });
  await expect(book.getByRole('img', { name: 'Page 1' })).toBeVisible();
  await page.screenshot({ path: shot('1-cover') });

  // Next button: cover → 2–3
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 16');
  await page.waitForTimeout(900);

  // Hold the bottom-right corner and drag halfway: a fold, frozen mid-turn
  const corner = page.locator('[data-bookturn-corner="next-bottom"]');
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
  await page.mouse.down();
  await page.mouse.move(box.x - 450, box.y - 80, { steps: 12 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot('2-corner-fold') });
  await page.mouse.up();
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 16');

  // Riffle to the end
  await page.getByRole('button', { name: 'Jump to end' }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: shot('3-riffle') });
  await expect(page.getByTestId('spread')).toHaveText('Page 16 / 16');
  await page.waitForTimeout(1800);

  // Keyboard back, then double-click zoom
  await book.focus();
  await page.keyboard.press('Home');
  await page.waitForTimeout(1800);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(900);
  await book.dblclick({ position: { x: 700, y: 250 } });
  await expect(page.getByText('Zoom 2.0×')).toBeVisible();
  await page.screenshot({ path: shot('4-zoom') });
  await book.dblclick({ position: { x: 700, y: 250 } });
  await expect(page.getByText('Zoom 1.0×')).toBeVisible();

  expect(errors).toEqual([]);
});

test('v-model:page gets the clamped page back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jump to end' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 16 / 16');
  await page.waitForTimeout(1800);
  await page.getByRole('button', { name: 'Bind page 999' }).click();
  await expect(page.getByTestId('bound-page')).toHaveText('v-model 16');
});

test('changing the layout does not play a turn', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByTestId('spread')).toHaveText('Page 4–5 / 16');
  // The spread changes as the turn starts: wait for it to end, however slow the runner is
  await expect(page.locator('.log')).toHaveText(/^flipEnd 4–5/);
  const before = await page.locator('.log').textContent();
  await page.locator('input[name=cover]').uncheck();
  await expect(page.getByTestId('spread')).toHaveText('Page 3–4 / 16');
  await page.locator('select[name=mode]').selectOption('single');
  await page.locator('select[name=mode]').selectOption('double');
  await page.waitForTimeout(900);
  expect(await page.locator('.log').textContent()).toBe(before);
});

test('controls inside HTML pages keep their clicks and keys', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[name=html]').check();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(900);
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 16');

  await page.getByRole('button', { name: 'Clicked 0' }).first().click();
  await expect(page.getByRole('button', { name: 'Clicked 1' }).first()).toBeVisible();

  const field = page.locator('input[name=note-2]');
  await field.click();
  await field.pressSequentially('a-0');
  await field.press('ArrowLeft');
  await field.press('ArrowRight');
  await expect(field).toHaveValue('a-0');
  await expect(page.getByTestId('spread')).toHaveText('Page 2–3 / 16');
  await expect(page.getByText('Zoom 1.0×')).toBeVisible();
});

test('single mode, magazine paper, HTML pages and no cover', async ({ page }) => {
  await page.goto('/');
  await page.locator('select[name=paper]').selectOption('magazine');
  await page.locator('input[name=html]').check();
  await page.locator('input[name=cover]').uncheck();
  await expect(page.getByTestId('spread')).toHaveText('Page 1–2 / 16');
  await expect(page.getByRole('heading', { name: 'Chapter 2' })).toBeVisible();

  // The pages themselves (the book need not fill its region: the built-in buttons take room)
  const pageBox = async (heading: string) =>
    (await page.locator('article', { has: page.getByRole('heading', { name: heading }) }).boundingBox())!;
  const left = await pageBox('Chapter 1');
  const right = await pageBox('Chapter 2');
  // Drag from the blank lower middle of the right page (clear of its form) towards the left: the
  // sheet folds from where it is held
  await page.mouse.move(right.x + right.width * 0.5, right.y + right.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(left.x + left.width * 0.9, right.y + right.height * 0.67, { steps: 14 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot('5-html-page-drag') });
  await page.mouse.up();
  await expect(page.getByTestId('spread')).toHaveText('Page 3–4 / 16');

  await page.locator('select[name=mode]').selectOption('single');
  await page.locator('input[name=html]').uncheck();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Previous page' }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: shot('6-single-back') });
  await page.waitForTimeout(800);
  await expect(page.getByTestId('spread')).toHaveText('Page 2 / 16');
});

test('HTML pages show through the back of a lifted sheet, as an inert copy', async ({ page }) => {
  await page.goto('/');
  await page.locator('select[name=mode]').selectOption('single');
  await page.locator('input[name=html]').check();
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(900);

  const corner = page.locator('[data-bookturn-corner="next-bottom"]');
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
  await page.mouse.down();
  await page.mouse.move(box.x - 300, box.y - 260, { steps: 10 });
  await page.waitForTimeout(300);

  const copy = page.locator('[data-bookturn-ghost]');
  await expect(copy).toHaveCount(1);
  await expect(copy).toContainText('Chapter 2');
  expect(
    await copy.evaluate((el: HTMLElement) => ({
      hidden: el.getAttribute('aria-hidden'),
      inert: el.inert,
      named: el.querySelectorAll('[id], [name]').length,
    })),
  ).toEqual({ hidden: 'true', inert: true, named: 0 });
  // Hidden from assistive technology: its button is not announced as a second one
  await expect(copy.locator('button')).toHaveCount(1);
  await expect(copy.getByRole('button')).toHaveCount(0);

  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  await expect(copy).toHaveCount(0);
});

test('a torn-out sheet falls when the release never arrives', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const book = (window as unknown as { book: { goTo(page: number): void; setOptions(o: object): void } }).book;
    book.setOptions({ animated: false, paper: 'newspaper', tearable: true });
    book.goTo(3);
    book.setOptions({ animated: true });
  });
  const corner = page.locator('[data-bookturn-corner="next-bottom"]');
  const box = (await corner.boundingBox())!;
  const r = (await page.locator('[data-bookturn]').first().boundingBox())!;
  const spineX = r.x + r.width / 2;
  const start = { x: box.x + box.width - 6, y: box.y + box.height - 6 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(start.x + ((spineX - start.x) * i) / 15, start.y);
  await page.waitForTimeout(300);
  // Pull on past the reach of the spine, well beyond the top left of the book: it tears
  // Far past the spine but inside the window: Firefox drops pointer events outside it,
  // so a release out there would never arrive
  const far = { x: Math.max(r.x - 150, 2), y: Math.max(r.y - 150, 2) };
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(spineX + ((far.x - spineX) * i) / 20, start.y + ((far.y - start.y) * i) / 20);
    await page.waitForTimeout(16);
  }
  await expect(page.locator('#spread')).toHaveText('Page 4–5 / 12');

  // The button comes up somewhere the page never hears of it; the next move it sees has no button
  // down. The sheet must not stay stuck to the pointer: it falls, and the turn ends.
  await page.evaluate(
    ({ x, y }) => {
      // To the corner, which holds the pointer capture, as the browser would send it
      document
        .querySelector('[data-bookturn-corner="next-bottom"]')!
        .dispatchEvent(
          new PointerEvent('pointermove', { bubbles: true, buttons: 0, clientX: x, clientY: y, pointerType: 'mouse' }),
        );
    },
    { x: spineX, y: r.y + r.height / 2 },
  );
  await page.waitForTimeout(3000);
  const leftovers = await page.evaluate(
    () => [...document.querySelectorAll<HTMLElement>('[data-bookturn] div')].filter((d) => d.style.opacity && Number(d.style.opacity) < 1 && d.style.display !== 'none' && d.style.clipPath.length > 2000).length,
  );
  expect(leftovers).toBe(0);
  await page.mouse.up();
});

test('the copy on the back of a lifted sheet does not load or run embedded content again', async ({ page }) => {
  await page.goto('/vanilla.html');
  const source = await page.evaluate(
    () => performance.getEntriesByType('resource').find((entry) => entry.name.includes('/src/dom/index.ts'))!.name,
  );
  await page.evaluate(async (url) => {
    const { createFlipbook } = await import(url);
    const counts = { connected: 0, loaded: 0 };
    Object.assign(window, { counts });
    customElements.define(
      'x-counter',
      class extends HTMLElement {
        connectedCallback() {
          counts.connected++;
        }
      },
    );
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:9999';
    document.body.append(host);
    createFlipbook(host, {
      aspectRatio: 0.7,
      layout: 'single',
      pages: 4,
      renderPage: (page: HTMLElement, number: number) => {
        page.innerHTML = `<p>Page ${number}</p><x-counter><b>inside</b></x-counter>
          <iframe srcdoc="<script>parent.counts.loaded++</script>" style="width:120px;height:80px"></iframe>
          <video autoplay muted style="width:100px;height:60px"></video>`;
      },
    });
  }, source);
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => ({ ...(window as unknown as { counts: object }).counts }));

  const corner = page.locator('[data-bookturn-corner="next-bottom"]').last();
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
  await page.mouse.down();
  await page.mouse.move(box.x - 200, box.y - 200, { steps: 10 });
  await page.waitForTimeout(500);

  const copy = page.locator('[data-bookturn-ghost]');
  await expect(copy).toHaveCount(1);
  expect(
    await copy.evaluate((el) => ({
      custom: el.querySelectorAll('x-counter').length,
      inside: el.textContent?.includes('inside'),
      live: el.querySelectorAll('iframe, video').length,
    })),
  ).toEqual({ custom: 0, inside: true, live: 0 });
  expect(await page.evaluate(() => ({ ...(window as unknown as { counts: object }).counts }))).toEqual(before);
  await page.mouse.up();
});

test('a right-to-left book: mirrored book, readable pages, turned the other way', async ({ page }) => {
  await page.goto('/vanilla.html');
  const source = await page.evaluate(
    () => performance.getEntriesByType('resource').find((entry) => entry.name.includes('/src/dom/index.ts'))!.name,
  );
  await page.evaluate(async (url) => {
    const { createFlipbook } = await import(url);
    const host = document.createElement('div');
    host.id = 'rtl';
    host.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:9999';
    document.body.append(host);
    const book = createFlipbook(host, {
      aspectRatio: 0.7,
      direction: 'rtl',
      mode: 'double',
      pages: 8,
      renderPage: (element: HTMLElement, number: number) => {
        element.innerHTML = `<p style="margin:0;text-align:left"><span class="start">Page ${number}</span></p>`;
      },
    });
    Object.assign(window, { rtlBook: book });
  }, source);
  const book = page.locator('#rtl');
  const pageBox = (number: number) => book.locator('span.start', { hasText: `Page ${number}` }).first();
  const left = async (number: number) => (await pageBox(number).boundingBox())!.x;

  // Keys: in a right-to-left book ← goes forward
  await book.locator('[role=region]').focus();
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => (window as unknown as { rtlBook: { state: { spread: number[] } } }).rtlBook.state.spread)).toEqual([2, 3]);
  // Page 2 is on the right of the spine, page 3 on the left
  expect(await left(2)).toBeGreaterThan(await left(3));
  // The pages themselves are not mirrored: text starts at the left of its page
  const region = (await book.locator('[role=region]').boundingBox())!;
  expect(await left(3)).toBeLessThan(region.x + region.width / 4);
  await expect(book.locator('[aria-live]')).toHaveText('Pages 2–3 of 8');

  // The corner that turns forward is at the bottom left; dragging it to the right turns
  const corner = book.locator('[data-bookturn-corner="next-bottom"]');
  const box = (await corner.boundingBox())!;
  expect(box.x).toBeLessThan(region.x + region.width / 2);
  await page.mouse.move(box.x + 5, box.y + box.height - 5);
  await page.mouse.down();
  await page.mouse.move(region.x + region.width * 0.85, box.y + box.height - 20, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => (window as unknown as { rtlBook: { state: { spread: number[] } } }).rtlBook.state.spread)).toEqual([4, 5]);

  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1000);
  await expect(book.locator('[aria-live]')).toHaveText('Pages 2–3 of 8');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(1000);
  await expect(book.locator('[aria-live]')).toHaveText('Pages 4–5 of 8');
});

test('an HTML cover turning as a board cannot be clicked or tabbed into', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[name=html]').check();
  await expect(page.locator('input[name=hard-cover]')).toBeChecked();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.waitForTimeout(200);
  // The cover's content, rotating about the spine (not clipped like paper)
  const states = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-bookturn] div')]
      // (Page layers only: the board's shading and edge are rotated too, but hold nothing)
      .filter((el) => el.style.transform.includes('rotateY') && el.style.visibility !== 'hidden' && el.querySelector('article'))
      .map((el) => [...el.querySelectorAll<HTMLElement>('div')].some((box) => box.inert)),
  );
  expect(states.length).toBeGreaterThan(0);
  expect(states.every(Boolean)).toBe(true);
});
