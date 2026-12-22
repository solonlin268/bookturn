import '@fontsource-variable/newsreader/opsz.css';
import './styles/index.css';
import { type Flipbook, mountHero, mountMini } from './books';
import { features } from './content/features';
import { pageLocale } from './i18n';
import { setUpPlayground } from './playground';
import { setUpShowcase } from './showcase';
import { $, copy } from './ui';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const locale = pageLocale();

// Chinese pages load a serif drawn for Han characters; it comes in slices by character, so only
// the ones on the page are downloaded. English pages never load it.
if (locale === 'zh-hant') void import('@fontsource-variable/noto-serif-tc');
if (locale === 'zh-hans') void import('@fontsource-variable/noto-serif-sc');

// ── Hero ────────────────────────────────────────────────

const heroContainer = $('#hero-book');
if (heroContainer) {
  const hero = mountHero(heroContainer);
  // Turn one page by itself shortly after load, so it reads as a book and not a picture
  let touched = false;
  heroContainer.addEventListener('pointerdown', () => (touched = true), { once: true });
  setTimeout(() => {
    if (!touched && !reducedMotion.matches && hero.state.page === 3) hero.next();
  }, 1800);
}

// ── Feature demos: built when they come near the screen ─


/** Turn a page; at the end of the book, go back to the first spread */
const turnOn = (book: Flipbook) => (book.state.canNext ? book.next() : book.goTo(2));

const PLAY_EVERY = 4000;
/** After the visitor touches a demo, leave it alone this long */
const IDLE_AFTER_USE = 6000;

/**
 * While a demo is on screen, it shows what it does every few seconds, so a visitor who only scrolls
 * still sees it work. It holds off while the pointer is on it, shortly after it was used, when it
 * is zoomed, and in a hidden tab; reduced motion turns it off.
 */
function autoplay(element: HTMLElement, book: Flipbook, play: (book: Flipbook) => void) {
  let hovering = false;
  let visible = false;
  let lastUse = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  element.addEventListener('pointerenter', () => (hovering = true));
  element.addEventListener('pointerleave', () => (hovering = false));
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const) {
    element.addEventListener(type, () => (lastUse = Date.now()), { passive: true });
  }
  const tick = () => {
    const idle = Date.now() - lastUse > IDLE_AFTER_USE;
    if (visible && !hovering && idle && !document.hidden && !reducedMotion.matches && book.state.zoom <= 1) play(book);
  };
  new IntersectionObserver(
    ([entry]) => {
      clearInterval(timer);
      timer = undefined;
      visible = entry?.isIntersecting ?? false;
      if (!visible) return;
      // The first play comes a little sooner, so the card moves soon after it scrolls in
      setTimeout(tick, 600);
      timer = setInterval(tick, PLAY_EVERY);
    },
    { threshold: 0.75 },
  ).observe(element);
}

const demos = document.querySelectorAll<HTMLElement>('[data-demo]');
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target as HTMLElement;
      observer.unobserve(element);
      const feature = features.find((item) => item.id === element.dataset.demo);
      if (!feature?.demo) continue;
      const book = mountMini(element, { ...feature.demo, name: feature.title[locale] });
      autoplay(element, book, feature.demo.play ?? turnOn);
      const card = element.closest('.feature');
      const buttons = [...(card?.querySelectorAll<HTMLButtonElement>('[data-action]') ?? [])];
      buttons.forEach((button) => {
        const action = feature.demo?.actions?.[Number(button.dataset.action)];
        if (!action) return;
        button.addEventListener('click', () => {
          action.run(book);
          // Choices: the one just picked is the one pressed
          if (button.hasAttribute('aria-pressed')) {
            buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
          }
        });
      });
    }
  },
  { rootMargin: '300px 0px' },
);
demos.forEach((element) => observer.observe(element));

// ── Showcase ────────────────────────────────────────────

setUpShowcase();

// ── Playground ──────────────────────────────────────────

setUpPlayground();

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
