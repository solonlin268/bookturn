import type { Layout, Spread } from '../core/layout';
import type { Flipbook, PageSource } from './flipbook';

import { createLayout } from '../core/layout';
import { samePages, tabColor } from './flipbook';
import { marginBackground, marginsOf } from './imageFit';
import { activeIn, addStyle } from './style';

export interface ThumbnailsOptions {
  /** Accessible name of the strip. Default 'Pages' */
  label?: string;
  /** Default 'horizontal'. A vertical strip fills the container's height */
  orientation?: 'horizontal' | 'vertical';
  /**
   * Thumbnails of your own, e.g. for pages drawn by `renderPage`: an image URL, an element (put into
   * the thumbnail, which already has the page's shape), or null for the page number. Called for
   * every page, once its thumbnail comes near the visible part of the strip. Default: image pages
   * show their `thumb` (or `src`), blank pages blank paper, other pages their number
   */
  renderThumbnail?: (page: number) => HTMLElement | null | string;
  /** Height of a thumbnail in CSS pixels; the width follows the book's aspectRatio. Default 96 */
  size?: number;
}

export interface Thumbnails {
  destroy(): void;
  /** The strip's own root element, inside the container */
  readonly element: HTMLElement;
  setOptions(changes: Partial<ThumbnailsOptions>): void;
}

/** The groups of the strip: each spread the book can show, in reading order */
export function thumbnailSpreads(layout: Layout): Spread[] {
  const spreads: Spread[] = [];
  let at: null | number = layout.total > 0 ? 1 : null;
  while (at !== null) {
    spreads.push(layout.spreadOf(at));
    at = layout.next(at);
  }
  return spreads;
}

/**
 * Zero-specificity defaults the page's own CSS can override. Colours come from custom properties:
 * `--bookturn-thumbnails-accent` (the current spread; default currentColor) and
 * `--bookturn-thumbnails-paper` (default white)
 */
const CSS = `
:where([data-bookturn-thumbnails]) {
  display: flex; align-items: center; gap: 12px; padding: 8px 4px 10px;
  overflow: auto; overscroll-behavior: contain; scrollbar-width: thin;
}
:where([data-bookturn-thumbnails][aria-orientation='vertical']) { flex-direction: column; height: 100%; padding: 4px 10px 4px 8px; }
:where([data-bookturn-thumbnails] [role='option']) {
  position: relative; display: flex; flex: none; cursor: pointer; opacity: 0.72;
  outline-offset: 3px; transition: opacity 150ms ease;
}
/* Centred while they fit; auto margins (unlike justify-content) still let the start scroll into view */
:where([data-bookturn-thumbnails] [role='option']:first-child) { margin-inline-start: auto; }
:where([data-bookturn-thumbnails] [role='option']:last-child) { margin-inline-end: auto; }
:where([data-bookturn-thumbnails][aria-orientation='vertical'] [role='option']:first-child) { margin-inline-start: 0; margin-block-start: auto; }
:where([data-bookturn-thumbnails][aria-orientation='vertical'] [role='option']:last-child) { margin-inline-end: 0; margin-block-end: auto; }
:where([data-bookturn-thumbnails] [role='option']:hover),
:where([data-bookturn-thumbnails] [role='option'][aria-selected='true']) { opacity: 1; }
:where([data-bookturn-thumbnails] [role='option'])::after {
  content: ''; position: absolute; left: 0; right: 0; bottom: -6px; height: 2px; border-radius: 1px;
  background: var(--bookturn-thumbnails-accent, currentColor); opacity: 0; transition: opacity 150ms ease;
}
:where([data-bookturn-thumbnails][aria-orientation='vertical'] [role='option'])::after {
  left: auto; top: 0; bottom: 0; right: -6px; width: 2px; height: auto;
}
:where([data-bookturn-thumbnails] [role='option'][aria-selected='true'])::after { opacity: 1; }
:where([data-bookturn-thumbnails] [data-page]) {
  position: relative; overflow: hidden; display: grid; place-items: center;
  background: var(--bookturn-thumbnails-paper, #fff); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  color: rgba(0, 0, 0, 0.4); font: 11px/1 ui-sans-serif, system-ui, sans-serif; font-variant-numeric: tabular-nums;
}
:where([data-bookturn-thumbnails] [data-page] > img) { display: block; width: 100%; height: 100%; object-fit: cover; }
:where([data-bookturn-thumbnails] [data-mark]) {
  position: absolute; top: 0; width: 6px; height: 12px; clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%);
}
@media (prefers-reduced-motion: reduce) {
  :where([data-bookturn-thumbnails] [role='option']), :where([data-bookturn-thumbnails] [role='option'])::after { transition: none; }
}
`;

/** After the reader scrolls the strip, it leaves the current spread out of view this long (ms) */
const HANDS_OFF = 1500;

/**
 * A strip of page thumbnails linked to `book`: it shows where the reader is and takes them anywhere
 * (the book riffles there). It lives in its own container, so the book keeps its size and the strip
 * can go anywhere on the page; it follows the book through `book.subscribe`.
 *
 * Grouped by spread like the book (the cover alone), right to left for an 'rtl' book. One tab stop:
 * the arrow keys move between spreads, Enter or Space goes there, Home / End.
 */
export function createThumbnails(container: HTMLElement, book: Flipbook, initial: ThumbnailsOptions = {}): Thumbnails {
  const options: ThumbnailsOptions = { ...initial };
  const doc = container.ownerDocument;
  addStyle(container, 'thumbnails', CSS);

  const root = doc.createElement('div');
  root.dataset.bookturnThumbnails = '';
  root.setAttribute('role', 'listbox');
  container.append(root);

  let groups: { el: HTMLElement; pages: Map<number, HTMLElement>; spread: Spread }[] = [];
  /** What the groups were built from: a change in any of it rebuilds them */
  let built: { key: string; pages: (typeof book.options)['pages']; render: ThumbnailsOptions['renderThumbnail'] } | null =
    null;
  let labels: unknown[] = [];
  let marksKey = '';
  let current = -1;
  /** The group that takes the tab stop (roving tabindex) */
  let focusIndex = 0;
  let userScrolledAt = -Infinity;
  let destroyed = false;

  const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vertical = () => options.orientation === 'vertical';
  const size = () => Math.max(16, options.size ?? 96);

  // Thumbnails load once they come near the visible part of the strip
  const loader =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              loader?.unobserve(entry.target);
              fill(entry.target as HTMLElement);
            }
          },
          { root, rootMargin: `${size() * 2}px` },
        )
      : null;

  function sourceOf(number: number): PageSource | undefined {
    const { pages } = book.options;
    return typeof pages === 'number' ? undefined : pages[number - 1];
  }

  /** Put a page's thumbnail into its box: an image, the app's own, the page number, or blank paper */
  function fill(box: HTMLElement) {
    const number = Number(box.dataset.page);
    const source = sourceOf(number);
    // Without renderThumbnail: an image page's small version, or the page itself; a null page (or
    // src) is blank paper, and a page drawn by renderPage shows its number
    const content = options.renderThumbnail
      ? options.renderThumbnail(number)
      : source === undefined
        ? null
        : typeof source === 'string'
          ? source
          : (source?.thumb ?? source?.src ?? '');
    if (typeof content === 'string') {
      if (!content) return;
      const img = doc.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      img.src = content;
      // A page's own image fits its thumbnail as it does the page. (One from renderThumbnail fills it)
      const { aspectRatio, imageFit } = book.options;
      if (!options.renderThumbnail && imageFit === 'contain') {
        img.style.objectFit = imageFit;
        img.addEventListener('load', () => (img.style.backgroundImage = marginBackground(marginsOf(img, aspectRatio))));
      }
      box.append(img);
    } else if (content) {
      box.append(content);
    } else {
      box.textContent = String(number);
    }
  }

  function build(layout: Layout) {
    loader?.disconnect();
    root.replaceChildren();
    const { aspectRatio } = book.options;
    const height = size();
    const width = Math.round(height * aspectRatio);
    groups = thumbnailSpreads(layout).map((spread) => {
      const el = doc.createElement('div');
      el.setAttribute('role', 'option');
      el.tabIndex = -1;
      const pages = new Map<number, HTMLElement>();
      for (let number = spread[0]; number <= spread[1]; number++) {
        const box = doc.createElement('div');
        box.dataset.page = String(number);
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
        el.append(box);
        pages.set(number, box);
        if (loader) loader.observe(box);
        else fill(box);
      }
      root.append(el);
      return { el, pages, spread };
    });
    labels = [];
    marksKey = '';
    current = -1;
    focusIndex = Math.min(focusIndex, Math.max(groups.length - 1, 0));
  }

  /** Bring the current spread back into view (unless the reader is looking elsewhere in the strip) */
  function reveal(index: number, behavior: ScrollBehavior) {
    const el = groups[index]?.el;
    if (!el) return;
    const box = root.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const margin = 16;
    const [start, end, boxStart, boxEnd] = vertical()
      ? [rect.top, rect.bottom, box.top, box.bottom]
      : [rect.left, rect.right, box.left, box.right];
    // scrollBy, not scrollIntoView: that would scroll the page around the strip too
    const delta =
      start < boxStart + margin ? start - boxStart - margin : end > boxEnd - margin ? end - boxEnd + margin : 0;
    if (!delta) return;
    root.scrollBy({ behavior: reducedMotion() ? 'auto' : behavior, [vertical() ? 'top' : 'left']: delta });
  }

  function setFocusIndex(index: number) {
    groups[focusIndex]?.el.setAttribute('tabindex', '-1');
    focusIndex = index;
    groups[focusIndex]?.el.setAttribute('tabindex', '0');
  }

  /** Bring the strip up to date with the book */
  function sync() {
    if (destroyed) return;
    const { state } = book;
    const settings = book.options;
    const key = [state.total, state.isDouble, settings.cover, settings.aspectRatio, settings.imageFit, size()].join(':');
    const render = options.renderThumbnail;
    const rebuild = !built || built.key !== key || built.render !== render || !samePages(built.pages, settings.pages);
    if (rebuild) {
      build(createLayout({ cover: settings.cover, double: state.isDouble, total: state.total }));
      built = { key, pages: settings.pages, render };
    }
    root.dir = settings.direction === 'rtl' ? 'rtl' : 'ltr';
    root.setAttribute('aria-orientation', vertical() ? 'vertical' : 'horizontal');
    root.setAttribute('aria-label', options.label ?? 'Pages');

    // Bookmarks: a ribbon on each marked page, in its tab's colour, on the page's outer edge
    const marks = book.bookmarks.filter((mark) => mark.page <= state.total);
    const nextMarksKey = JSON.stringify(marks);
    const nextLabels = [settings.spreadLabel, settings.pageLabel, nextMarksKey];
    if (rebuild || nextMarksKey !== marksKey) {
      marksKey = nextMarksKey;
      for (const old of root.querySelectorAll('[data-mark]')) old.remove();
      for (const mark of marks) {
        const group = groups.find(({ spread }) => mark.page >= spread[0] && mark.page <= spread[1]);
        const box = group?.pages.get(mark.page);
        if (!group || !box) continue;
        const ribbon = doc.createElement('span');
        ribbon.dataset.mark = '';
        ribbon.title = mark.label ?? settings.pageLabel(mark.page);
        ribbon.style.background = mark.color ?? tabColor(mark.page);
        // The first of two pages has its fore-edge on the outside (its start); the others at the end
        const first = group.spread[0] !== group.spread[1] && mark.page === group.spread[0];
        ribbon.style.insetInlineStart = first ? '3px' : '';
        ribbon.style.insetInlineEnd = first ? '' : '3px';
        box.append(ribbon);
      }
    }
    // Names: the book's own spread labels, with the names of any bookmarks on the spread
    if (nextLabels.some((value, index) => value !== labels[index])) {
      labels = nextLabels;
      for (const { el, spread } of groups) {
        const named = marks
          .filter((mark) => mark.label && mark.page >= spread[0] && mark.page <= spread[1])
          .map((mark) => mark.label);
        el.setAttribute('aria-label', [settings.spreadLabel(spread, state.total), ...named].join(', '));
      }
    }

    const index = groups.findIndex(({ spread }) => spread[0] === state.spread[0]);
    if (index !== current) {
      for (const [position, group] of groups.entries()) {
        group.el.setAttribute('aria-selected', String(position === index));
      }
      const first = current === -1;
      current = index;
      // The tab stop follows the book, unless the reader is moving through the strip with the keys
      if (index >= 0 && !root.contains(activeIn(root))) setFocusIndex(index);
      else setFocusIndex(focusIndex);
      if (index >= 0 && performance.now() - userScrolledAt > HANDS_OFF) reveal(index, first ? 'auto' : 'smooth');
    }
  }

  function go(index: number) {
    const group = groups[index];
    if (group) book.goTo(group.spread[0]);
  }

  function onKeyDown(event: KeyboardEvent) {
    const from = groups.findIndex(({ el }) => el === event.target);
    if (from < 0) return;
    const rtl = root.dir === 'rtl';
    const forward = vertical() ? ['ArrowDown'] : [rtl ? 'ArrowLeft' : 'ArrowRight'];
    const back = vertical() ? ['ArrowUp'] : [rtl ? 'ArrowRight' : 'ArrowLeft'];
    let to: null | number = null;
    if (forward.includes(event.key)) to = Math.min(from + 1, groups.length - 1);
    else if (back.includes(event.key)) to = Math.max(from - 1, 0);
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = groups.length - 1;
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      go(from);
      return;
    } else return;
    event.preventDefault();
    setFocusIndex(to);
    groups[to]!.el.focus({ preventScroll: true });
    reveal(to, 'smooth');
  }

  function onClick(event: MouseEvent) {
    const target = event.target as Element;
    const index = groups.findIndex(({ el }) => el.contains(target));
    if (index < 0) return;
    setFocusIndex(index);
    // The page clicked (either of two); the same spread either way
    const page = Number(target.closest<HTMLElement>('[data-page]')?.dataset.page);
    if (page) book.goTo(page);
    else go(index);
  }

  // The reader scrolling the strip: wheel, touch, or the scrollbar (a press on the strip itself)
  const scrolled = () => (userScrolledAt = performance.now());
  root.addEventListener('wheel', scrolled, { passive: true });
  root.addEventListener('touchmove', scrolled, { passive: true });
  root.addEventListener('pointerdown', (event) => event.target === root && scrolled());
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('click', onClick);

  const unsubscribe = book.subscribe(sync);
  sync();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unsubscribe();
      loader?.disconnect();
      root.remove();
    },
    element: root,
    setOptions(changes) {
      const before = `${size()}:${vertical()}`;
      Object.assign(options, changes);
      // Size and orientation change every box: build again (a new renderThumbnail does too, in sync)
      if (`${size()}:${vertical()}` !== before) built = null;
      sync();
    },
  };
}
