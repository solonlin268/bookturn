import { expect, test } from '@playwright/test';

/**
 * Browsers without element fullscreen (iPhone) fall back to covering the viewport. Ancestors that
 * form a stacking context (isolation, transform…) must not trap the cover under the page's header.
 */
test('fallback fullscreen covers the page even inside a stacking context', async ({ page }) => {
  await page.goto('/vanilla.html');
  await page.evaluate(() => {
    // Behave like iPhone Safari: no element fullscreen at all. (After load: WebKit sets these up
    // lazily, putting back what an init script took away; the book only looks when asked)
    delete (Element.prototype as Partial<Element>).requestFullscreen;
    delete (Element.prototype as { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen;
    const main = document.querySelector('main')!;
    main.style.isolation = 'isolate';
    main.style.transform = 'translateZ(0)';
    const header = document.createElement('header');
    header.id = 'site-header';
    header.style.cssText = 'position: fixed; inset: 0 0 auto 0; height: 60px; z-index: 2147483647; background: red;';
    document.body.append(header);
  });
  await page.getByRole('button', { name: 'Fullscreen' }).click();

  const result = await page.evaluate(() => {
    const container = document.querySelector('#book')!;
    const top = document.elementFromPoint(window.innerWidth / 2, 20);
    const rect = container.getBoundingClientRect();
    return {
      coversViewport: rect.top === 0 && rect.left === 0 && rect.width === window.innerWidth && rect.height === window.innerHeight,
      inTopLayer: container.matches(':popover-open'),
      onTop: !!top && container.contains(top),
      scrollLocked: getComputedStyle(document.documentElement).overflow === 'hidden',
    };
  });
  expect(result).toEqual({ coversViewport: true, inTopLayer: true, onTop: true, scrollLocked: true });

  // Esc leaves (the fallback has no built-in exit) and everything is restored
  await page.keyboard.press('Escape');
  const after = await page.evaluate(() => ({
    inTopLayer: document.querySelector('#book')!.matches(':popover-open'),
    popover: document.querySelector('#book')!.hasAttribute('popover'),
    scroll: getComputedStyle(document.documentElement).overflow,
  }));
  expect(after).toEqual({ inTopLayer: false, popover: false, scroll: 'visible' });
});
