/** What every page has: the font for its language, the menus in the header, and the copy buttons */
import { pageLocale } from './i18n';
import { $, copy } from './ui';

/**
 * Called by each page's script. A function, not code that runs on import: the package is marked
 * free of side effects (package.json), so a module imported only to run would be dropped.
 */
export function setUpPage() {
  const locale = pageLocale();

  // Chinese pages load a serif drawn for Han characters; it comes in slices by character, so only
  // the ones on the page are downloaded. English pages never load it.
  if (locale === 'zh-hant') void import('@fontsource-variable/noto-serif-tc');
  if (locale === 'zh-hans') void import('@fontsource-variable/noto-serif-sc');

  // ── Small-screen menu: close it once a link is chosen ─

  const menu = $<HTMLDetailsElement>('.menu');
  menu?.addEventListener('click', (event) => {
    if ((event.target as HTMLElement).closest('a')) menu.open = false;
  });

  // ── Language menu: keep the reader's place when they switch ─

  document.querySelectorAll<HTMLAnchorElement>('[data-language]').forEach((link) => {
    link.addEventListener('click', () => {
      if (location.hash) link.hash = location.hash;
    });
  });
  $<HTMLDetailsElement>('.language')?.addEventListener('focusout', (event) => {
    const details = event.currentTarget as HTMLDetailsElement;
    if (!details.contains(event.relatedTarget as Node | null)) details.open = false;
  });

  // ── Copy buttons ────────────────────────────────────────

  document.querySelectorAll<HTMLElement>('[data-copy]').forEach((button) => {
    button.addEventListener('click', () => copy(button.dataset.copy ?? '', $('.install-state', button) ?? button));
  });
  document.querySelectorAll<HTMLElement>('[data-copy-from]').forEach((button) => {
    button.addEventListener('click', () => copy(document.getElementById(button.dataset.copyFrom ?? '')?.textContent ?? '', button));
  });
}
