import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

type Book = { destroy(): void; setOptions(options: object): void };

const thumb = (page: Page) => page.locator('[data-bookturn-slider-thumb]');
const tip = (page: Page) => page.locator('[data-bookturn-slider-tip]');

/** Press the slider that far along (0 to 1) and hold it there; returns where, in px */
async function hold(page: Page, along: number) {
  const slider = page.getByRole('slider', { name: 'Page' });
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const x = box.x + box.width * along;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  return x;
}

async function centre(page: Page, selector: string) {
  const box = (await page.locator(selector).boundingBox())!;
  return box.x + box.width / 2;
}

test('slider content (vanilla): thumb and tip, replaced and given back', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    const mine = document.createElement('b');
    mine.style.cssText = 'display: block; width: 30px; height: 20px';
    mine.id = 'mine';
    const asked: number[] = [];
    Object.assign(window, { asked, mine });
    (window as unknown as { book: Book }).book.setOptions({
      slider: true,
      sliderThumb: mine,
      sliderTip: ([first]: [number, number]) => {
        asked.push(first);
        if (first === 1) return null;
        // Grows by itself later, as an image does once it has loaded
        const box = document.createElement('em');
        box.style.cssText = 'display: block; width: 20px; height: 10px';
        setTimeout(() => (box.style.width = '120px'), 100);
        return box;
      },
    });
  });
  const x = await hold(page, 0.5);
  await expect.poll(async () => Math.abs((await centre(page, '#mine')) - x)).toBeLessThan(1.5);
  await expect(thumb(page)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(tip(page).locator('em')).toHaveCSS('width', '120px');
  await expect.poll(async () => Math.abs((await centre(page, '[data-bookturn-slider-tip]')) - x)).toBeLessThan(1.5);
  // Asked once per spread, not on every frame
  expect(await page.evaluate(() => (window as unknown as { asked: number[] }).asked)).toEqual([6]);
  // Screen readers get the text either way
  await expect(page.getByRole('slider', { name: 'Page' })).toHaveAttribute('aria-valuetext', /6–7/);
  // null: the usual text
  await hold(page, 0);
  await expect(tip(page)).toHaveText(/1/);
  await page.mouse.up();

  const after = await page.evaluate(async () => {
    const { book, mine } = window as unknown as { book: Book; mine: HTMLElement };
    book.setOptions({ sliderThumb: '<i id="other">O</i>' });
    const replaced = mine.parentNode === null;
    book.setOptions({ sliderThumb: mine });
    book.setOptions({ slider: false });
    const off = mine.parentNode === null;
    book.setOptions({ slider: true });
    // Made again on the next frame
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const inside = mine.isConnected;
    book.destroy();
    return { destroyed: mine.parentNode === null, inside, off, replaced };
  });
  expect(after).toEqual({ destroyed: true, inside: true, off: true, replaced: true });
});

for (const [name, path] of [
  ['Vue', '/'],
  ['React', '/react.html'],
  ['Angular', '/angular.html'],
] as const) {
  test(`slider content (${name}): rendered into the slider, switched on and off`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(path);
    await page.getByRole('checkbox', { exact: true, name: 'Slider' }).check();
    const own = page.getByRole('checkbox', { name: 'Own slider content' });
    await own.check();
    await expect(thumb(page).locator('.own-thumb')).toHaveText('◆');
    await hold(page, 0.5);
    await expect(tip(page).locator('.own-tip')).toHaveText(new RegExp(`^${name} \\d+`));
    const before = await tip(page).textContent();
    const box = (await page.getByRole('slider', { name: 'Page' }).boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.9, box.y + 20, { steps: 4 });
    await expect(tip(page).locator('.own-tip')).not.toHaveText(before!);
    await page.mouse.up();
    // Off: the dot and the text are back
    await own.uncheck();
    await expect(thumb(page).locator('*')).toHaveCount(0);
    await expect(thumb(page)).toHaveCSS('width', '16px');
    await hold(page, 0.5);
    await expect(tip(page)).toHaveText(/\d/);
    await expect(tip(page).locator('.own-tip')).toHaveCount(0);
    await page.mouse.up();
    // And on again, slider and all
    await own.check();
    await page.getByRole('checkbox', { exact: true, name: 'Slider' }).uncheck();
    await expect(thumb(page)).toHaveCount(0);
    await page.getByRole('checkbox', { exact: true, name: 'Slider' }).check();
    await expect(thumb(page).locator('.own-thumb')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

test('slider content (<book-turn>): a slot="slider-thumb" child, and the tip through options', async ({ page }) => {
  await page.goto('/element.html');
  await page.evaluate(() => {
    const book = document.querySelector('#book')! as HTMLElement & { options: object };
    book.insertAdjacentHTML('beforeend', '<b slot="slider-thumb" id="slot-thumb">◆</b>');
    book.options = { ...book.options, sliderTip: ([first]: [number, number]) => `<u>from ${first}</u>` };
  });
  // No slider yet: kept in the element, unseen
  await expect(page.locator('#book > #slot-thumb')).toBeHidden();
  await page.locator('#slider').check();
  await expect(thumb(page).locator('#slot-thumb')).toBeVisible();
  await hold(page, 0.5);
  await expect(tip(page).locator('u')).toHaveText(/^from \d+$/);
  await page.mouse.up();
  await page.locator('#slider').uncheck();
  await expect(page.locator('#book > #slot-thumb')).toBeHidden();
  // Moved elsewhere in the page: the book is made again, with it in its slider
  await page.locator('#slider').check();
  await page.evaluate(() => {
    const book = document.querySelector('#book')!;
    book.parentElement!.append(book);
  });
  await expect(thumb(page).locator('#slot-thumb')).toHaveCount(1);
});

test('slider content: asked again for another spread, whatever its label says', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    (window as unknown as { book: Book }).book.setOptions({
      slider: true,
      sliderTip: ([first]: [number, number]) => `<u>${first}</u>`,
      spreadLabel: () => 'Chapter 1',
    });
  });
  await hold(page, 0);
  await expect(tip(page)).toHaveText('1');
  await hold(page, 0.5);
  await expect(tip(page)).toHaveText('6');
});

test('slider: a mouse button let go unseen ends the drag', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => (window as unknown as { book: Book }).book.setOptions({ slider: true }));
  // The mouse's pointer id differs between browsers
  await page.locator('[data-bookturn-slider]').evaluate((el: HTMLElement) => {
    el.addEventListener('pointerdown', (event) => (el.dataset.pointer = String(event.pointerId)));
  });
  await hold(page, 0.5);
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  // As after a context menu took the pointerup: the next move says no button is down
  await page.locator('[data-bookturn-slider]').evaluate((el) => {
    const box = el.getBoundingClientRect();
    const pointerId = Number(el.dataset.pointer);
    const init = { bubbles: true, buttons: 0, clientX: box.right, clientY: box.top + 20, pointerId, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointermove', init));
  });
  await expect(tip(page)).toBeHidden();
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
});

test('slider: another finger that comes and goes on it does not end the drag', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => (window as unknown as { book: Book }).book.setOptions({ slider: true }));
  await hold(page, 0.2);
  // A finger is captured by what it presses, and gives that up as it lifts
  await page.locator('[data-bookturn-slider]').evaluate((el) => {
    const init = { bubbles: true, isPrimary: false, pointerId: 77, pointerType: 'touch' };
    for (const type of ['pointerdown', 'pointerup', 'lostpointercapture']) el.dispatchEvent(new PointerEvent(type, init));
  });
  const box = (await page.getByRole('slider', { name: 'Page' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20, { steps: 4 });
  await expect(tip(page)).toBeVisible();
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  await page.mouse.up();
});

test('slider: a finger on the page while another drags it is not a pinch', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP only');
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1000, height: 800 } });
  const page = await context.newPage();
  await page.goto('/vanilla.html');
  await page.evaluate(() => (window as unknown as { book: Book }).book.setOptions({ slider: true }));
  const slider = page.getByRole('slider', { name: 'Page' });
  await expect(slider).toBeVisible();
  const box = (await slider.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchEnd' | 'touchMove' | 'touchStart', ...touchPoints: { id: number; x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { touchPoints, type });
  const dragging = (along: number) => ({ id: 0, x: box.x + box.width * along, y: box.y + box.height / 2 });
  const resting = (up: number) => ({ id: 1, x: box.x + box.width / 2, y: box.y - 60 - up });
  await touch('touchStart', dragging(0.1));
  await touch('touchMove', dragging(0.3));
  await touch('touchStart', dragging(0.3), resting(0));
  // The one on the page moves away as well: as a pinch, that would zoom in
  for (const [along, up] of [[0.35, 60], [0.42, 140], [0.5, 220]] as const) await touch('touchMove', dragging(along), resting(up));
  await expect(page.getByTestId('spread')).toHaveText('Page 6–7 / 12');
  expect(await page.evaluate(() => (window as unknown as { book: { state: { zoom: number } } }).book.state.zoom)).toBe(1);
  await touch('touchEnd');
  await context.close();
});

for (const name of ['react', 'vue'] as const) {
  test(`slider content (${name}): a shorter book is not asked about pages it does not have`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/vanilla.html');
    await page.evaluate(
      async ({ name, source }) => {
        // The very copy of Vue the component imports: two would not work together
        const component = await (await fetch(source.replace('index.ts', 'Flipbook.vue'))).text();
        const vue = /"([^"]*\/deps\/vue\.js[^"]*)"/.exec(component)?.[1];
        const load = (path: string) => import(/* @vite-ignore */ path);
        const stage = document.createElement('div');
        stage.style.cssText = 'position: fixed; inset: 0; z-index: 9; background: #fff';
        // In place of the page's own book
        (window as unknown as { book: Book }).book.destroy();
        document.body.append(stage);
        const { Flipbook } = await load(source);
        // Asked about a book other than the one given
        let given = 0;
        const wrong: string[] = [];
        const tipFor = ([first]: [number, number], total: number) => {
          if (total !== given) wrong.push(`${first}/${total} of ${given}`);
        };
        const pages = (count: number) => ({ pages: Array.from({ length: count }, () => '/large-page.svg'), slider: true });
        let show: (count: number) => void;
        if (name === 'react') {
          const React = await load('/@id/react');
          const client = await load('/@id/react-dom/client');
          // Pre-bundled CommonJS: everything is on the default export
          const h = (React.default ?? React).createElement;
          const root = (client.default ?? client).createRoot(stage);
          const sliderTip = (spread: [number, number], total: number) => (tipFor(spread, total), h('u', null, spread[0]));
          show = (count) => {
            given = count;
            root.render(h(Flipbook, { ...pages(count), sliderTip }));
          };
        } else {
          const { createApp, h, ref } = await load(vue!);
          const count = ref((given = 60));
          const slots = {
            'slider-tip': ({ spread, total }: { spread: [number, number]; total: number }) => (tipFor(spread, total), h('u', spread[0])),
          };
          createApp({ render: () => h(Flipbook, pages(count.value), slots) }).mount(stage);
          show = (value) => (count.value = given = value);
        }
        show(60);
        Object.assign(window, { show, wrong });
      },
      { name, source: `/@fs${process.cwd()}/src/${name}/index.ts` },
    );
    await hold(page, 0.7);
    await expect(tip(page).locator('u')).toHaveText('42');
    await page.mouse.up();
    await page.evaluate(() => (window as unknown as { show(count: number): void }).show(12));
    await expect(page.getByRole('slider', { name: 'Page' })).toHaveAttribute('aria-valuemax', '7');
    await hold(page, 0.5);
    await expect(tip(page).locator('u')).toHaveText('6');
    await page.mouse.up();
    expect(await page.evaluate(() => (window as unknown as { wrong: string[] }).wrong)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
