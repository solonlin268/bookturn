import type { Spread } from '../core/layout';
import type { PaperName } from '../core/paper';
import type { Bookmark, Flipbook, FlipbookOptions, FlipbookState, PageSource } from '../dom/flipbook';

import type { Thumbnails, ThumbnailsOptions } from '../dom/thumbnails';

import { createFlipbook } from '../dom/flipbook';
import { createThumbnails } from '../dom/thumbnails';

/**
 * `<book-turn>`: the flipbook as a custom element, for pages without a framework.
 *
 * ```html
 * <book-turn pages="p1.jpg, p2.jpg, p3.jpg" style="height: 600px"></book-turn>
 * <script type="module">
 *   import { defineBookTurn } from 'bookturn/element';
 *   defineBookTurn();
 * </script>
 * ```
 *
 * Attributes: `pages` (URLs separated by spaces or ", ", a JSON array of sources, or a page count), `page`, `mode`, `cover`
 * (`"false"` to pair 1–2), `direction` (`"rtl"` for a book that opens to the left), `hard-cover`, `page-edges`, `paper`, `aspect-ratio`, `image-fit` (`"cover"`),
 * `duration`, `max-zoom`, `label`, `tearable`, `crumple` (`"false"` so that shaking a torn page doesn't crumple it), `nav-buttons`, `slider`, `edit-bookmarks`, `bookmarks` (a JSON array of
 * `{ page, color, label }`), `sync-url` (its value names the key; empty: `page`), `autoplay`
 * (its value is the ms per spread; empty: 4000), and
 * `no-corners` / `no-swipe` / `no-wheel` / `no-keyboard` / `no-pinch` / `no-double-tap` to turn
 * interactions off. Everything else, including `renderPage` for HTML pages, is a property:
 * `element.options = { … }`.
 *
 * The element's own children stay in it and go fullscreen with it: put your controls there.
 * Children with `slot="prev"` / `slot="next"` are what the built-in buttons (`nav-buttons`) show
 * instead of their chevrons: they are moved into the buttons (see `navIcons` in bookturn/dom), and
 * are hidden while there are no buttons. `slot="slider-thumb"` is the same for the thumb of the
 * slider (`slider`).
 *
 * Events (detail in brackets): `pagechange` (page), `spreadchange` (spread), `flipstart` (spread),
 * `flipend` (spread), `tear` (spread), `zoomchange` (zoom), `fullscreenchange` (boolean),
 * `bookmarkschange` (bookmarks), `playingchange` (boolean), `bookchange` (the underlying Flipbook,
 * created on connecting and destroyed on disconnecting, or null).
 */
export interface BookTurnElement extends HTMLElement {
  /** The underlying Flipbook while connected, e.g. for createThumbnails */
  readonly book: Flipbook | null;
  /** The bookmarks as they are now, including those added in the book */
  readonly bookmarks: Bookmark[];
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void> | void;
  goTo(page: number): void;
  next(): void;
  /** Options beyond the attributes; merged over them */
  options: Partial<FlipbookOptions>;
  page: number;
  pause(): void;
  play(): void;
  prev(): void;
  resetZoom(): void;
  readonly state: FlipbookState | null;
  toggleBookmark(page?: number, bookmark?: Omit<Bookmark, 'page'>): void;
  toggleFullscreen(): Promise<void> | void;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(value: number): void;
}

const ATTRIBUTES = [
  'aspect-ratio',
  'autoplay',
  'bookmarks',
  'cover',
  'direction',
  'duration',
  'edit-bookmarks',
  'nav-buttons',
  'hard-cover',
  'image-fit',
  'label',
  'max-zoom',
  'mode',
  'no-corners',
  'no-double-tap',
  'no-keyboard',
  'no-pinch',
  'no-swipe',
  'no-wheel',
  'page',
  'page-edges',
  'pages',
  'paper',
  'paper-color',
  'slider',
  'sync-url',
  'crumple',
  'tearable',
];

/**
 * The `pages` attribute: a page count, a JSON array of sources, or URLs separated by whitespace.
 * A comma right before the whitespace is allowed ("a.jpg, b.jpg"), but a comma on its own does not
 * separate, the same as srcset: URLs often contain commas (data: URLs, image CDN transforms such as
 * `w_800,h_1100`).
 */
export function parsePages(value: null | string): PageSource[] | number {
  if (!value) return [];
  const text = value.trim();
  if (/^\d+$/.test(text)) return Number(text);
  if (text.startsWith('[')) {
    try {
      return JSON.parse(text) as PageSource[];
    } catch {
      return [];
    }
  }
  return text
    .split(/\s+/)
    .map((item) => item.replace(/^,+|,+$/g, ''))
    .filter(Boolean);
}

/** The `bookmarks` attribute: a JSON array */
function parseBookmarks(value: null | string): Bookmark[] | undefined {
  if (value === null) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as Bookmark[]) : [];
  } catch {
    return [];
  }
}

function numberAttribute(element: HTMLElement, name: string) {
  const value = element.getAttribute(name);
  if (value === null || value.trim() === '') return undefined;
  const number = value.includes('/') ? parseRatio(value) : Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/** `autoplay`: present is on (a number is its pace in ms), "false" or absent is off */
function autoplayAttribute(element: HTMLElement) {
  const value = element.getAttribute('autoplay');
  if (value === null || value === 'false') return false;
  const ms = Number(value);
  return value.trim() !== '' && ms > 0 ? ms : true;
}

/** "3/4" for aspect-ratio */
function parseRatio(value: string) {
  const [a, b] = value.split('/').map(Number);
  return a !== undefined && b ? a / b : Number.NaN;
}

/**
 * Register `<book-turn>` (or another tag name), and `<book-turn-thumbnails>` with it (the same name
 * with `-thumbnails`). Safe to call more than once. Defined lazily so that importing this module on
 * a server, where HTMLElement does not exist, does nothing.
 */
export function defineBookTurn(name = 'book-turn') {
  defineBookTurnThumbnails(`${name}-thumbnails`);
  if (typeof customElements === 'undefined' || customElements.get(name)) return;

  // Zero-specificity defaults the page's own CSS can override
  if (!document.querySelector(`style[data-bookturn-style="${name}"]`)) {
    const style = document.createElement('style');
    style.dataset.bookturnStyle = name;
    // Button content waiting for its button (nav-buttons) is not shown in the element. Not :where:
    // a class on the child should not show it either
    style.textContent =
      `:where(${name}) { display: block; position: relative; }\n` +
      `${name} > [slot='prev'], ${name} > [slot='next'], ${name} > [slot='slider-thumb'] { display: none; }`;
    document.head.append(style);
  }

  class Element extends HTMLElement implements BookTurnElement {
    static observedAttributes = ATTRIBUTES;
    #book: Flipbook | null = null;
    #host: HTMLElement | null = null;
    /** Page shown when last disconnected: moving the element in the DOM should not lose its place */
    #lastPage: null | number = null;
    /** The bookmarks as they were when detached (reader's changes included), for reattaching */
    #lastBookmarks: Bookmark[] | null = null;
    /** Parsed `pages` attribute, kept so unrelated attribute changes don't hand over a "new" page list (which redraws every page) */
    #pages: { parsed: PageSource[] | number; source: null | string } = { parsed: [], source: null };
    #options: Partial<FlipbookOptions> = {};
    /** Children with slot="prev" / "next" / "slider-thumb", in the buttons and slider while the book has them */
    #icons: { next?: Node; prev?: Node; 'slider-thumb'?: Node } = {};
    /** The same object while the same children are given: the book compares each entry by identity */
    #iconsGiven: FlipbookOptions['navIcons'];
    #watching: MutationObserver | null = null;

    get options() {
      return this.#options;
    }
    set options(value: Partial<FlipbookOptions>) {
      this.#options = value;
      // Bookmarks only when given: anything else set here leaves the reader's tabs alone
      if ('bookmarks' in value) this.#lastBookmarks = null;
      this.#book?.setOptions(this.#resolve('bookmarks' in value));
      this.#restoreIcons();
    }

    get book() {
      return this.#book;
    }

    get bookmarks() {
      return this.#book?.bookmarks ?? this.#lastBookmarks ?? this.#resolve(true).bookmarks ?? [];
    }

    get page() {
      return this.#book?.state.page ?? numberAttribute(this, 'page') ?? 1;
    }
    set page(value: number) {
      if (this.#book) this.#book.goTo(value);
      else this.setAttribute('page', String(value));
    }

    #parsedPages() {
      const source = this.getAttribute('pages');
      if (source !== this.#pages.source) this.#pages = { parsed: parsePages(source), source };
      return this.#pages.parsed;
    }

    get state() {
      return this.#book?.state ?? null;
    }

    attributeChangedCallback(attribute: string) {
      // Set while detached: the newer page wins over the one remembered on disconnect
      if (attribute === 'page' && !this.#book) this.#lastPage = null;
      if (attribute === 'bookmarks' && !this.#book) this.#lastBookmarks = null;
      if (!this.#book) return;
      if (attribute === 'page') {
        const page = numberAttribute(this, 'page');
        if (page !== undefined) this.#book.goTo(page);
        return;
      }
      // Marks change only when their own attribute does: marks made in the book stay otherwise
      if (attribute === 'bookmarks') {
        this.#book.setOptions({ bookmarks: parseBookmarks(this.getAttribute('bookmarks')) ?? [] });
        return;
      }
      this.#book.setOptions(this.#resolve());
      this.#restoreIcons();
    }

    connectedCallback() {
      if (this.#book) return;
      const emit = (type: string, detail: unknown) =>
        this.dispatchEvent(new CustomEvent(type, { detail }));
      const host = document.createElement('div');
      host.style.cssText = 'position: absolute; inset: 0;';
      this.prepend(host);
      this.#host = host;
      this.#findIcons();
      this.#watching = new MutationObserver(() => {
        if (!this.#findIcons()) return;
        const { navIcons, sliderThumb } = this.#resolve();
        this.#book?.setOptions({ navIcons, sliderThumb });
      });
      this.#watching.observe(this, { childList: true });
      this.#book = createFlipbook(host, {
        ...this.#resolve(true),
        ...(this.#lastBookmarks ? { bookmarks: this.#lastBookmarks } : {}),
        fullscreenTarget: this,
        onBookmarksChange: (bookmarks) => emit('bookmarkschange', bookmarks),
        onFlipEnd: (spread: Spread) => emit('flipend', spread),
        onFlipStart: (spread: Spread) => emit('flipstart', spread),
        onFullscreenChange: (value) => emit('fullscreenchange', value),
        onPageChange: (page) => emit('pagechange', page),
        onPlayingChange: (playing) => emit('playingchange', playing),
        onSpreadChange: (spread) => emit('spreadchange', spread),
        onTear: (spread: Spread) => emit('tear', spread),
        onZoomChange: (zoom) => emit('zoomchange', zoom),
        page: this.#lastPage ?? numberAttribute(this, 'page'),
      });
      emit('bookchange', this.#book);
    }

    disconnectedCallback() {
      this.#lastPage = this.#book?.state.page ?? this.#lastPage;
      this.#lastBookmarks = this.#book?.bookmarks ?? this.#lastBookmarks;
      this.#watching?.disconnect();
      this.#watching = null;
      this.#book?.destroy();
      this.#restoreIcons();
      this.#host?.remove();
      this.#book = null;
      this.#host = null;
      this.dispatchEvent(new CustomEvent('bookchange', { detail: null }));
    }

    enterFullscreen() {
      return this.#book?.enterFullscreen() ?? Promise.resolve();
    }
    exitFullscreen() {
      return this.#book?.exitFullscreen();
    }
    goTo(page: number) {
      this.#book?.goTo(page);
    }
    next() {
      this.#book?.next();
    }
    pause() {
      this.#book?.pause();
    }
    play() {
      this.#book?.play();
    }
    prev() {
      this.#book?.prev();
    }
    resetZoom() {
      this.#book?.resetZoom();
    }
    toggleBookmark(page?: number, bookmark?: Omit<Bookmark, 'page'>) {
      this.#book?.toggleBookmark(page, bookmark);
    }
    toggleFullscreen() {
      return this.#book?.toggleFullscreen();
    }
    zoomIn() {
      this.#book?.zoomIn();
    }
    zoomOut() {
      this.#book?.zoomOut();
    }
    zoomTo(value: number) {
      this.#book?.zoomTo(value);
    }

    /** Pick up children with slot="prev" / "next" / "slider-thumb"; whether they changed */
    #findIcons() {
      let changed = false;
      for (const slot of ['prev', 'next', 'slider-thumb'] as const) {
        const child = this.querySelector(`:scope > [slot='${slot}']`) ?? undefined;
        const held = this.#icons[slot];
        // A new child replaces the one held; one taken out of the element (or the button) is gone
        const now = child ?? (held && this.contains(held) ? held : undefined);
        if (now !== held) {
          this.#icons[slot] = now;
          changed = true;
        }
      }
      return changed;
    }

    /** Content the book gave back (buttons or slider gone, or the book) goes back into the element */
    #restoreIcons() {
      for (const icon of Object.values(this.#icons)) if (icon && !icon.parentNode) this.append(icon);
    }

    #navIcons(): FlipbookOptions['navIcons'] {
      const { next, prev } = this.#icons;
      if (!next && !prev) return undefined;
      if (this.#iconsGiven?.next !== next || this.#iconsGiven?.prev !== prev) this.#iconsGiven = { next, prev };
      return this.#iconsGiven;
    }

    /** @param marks include bookmarks (on creation, or `options` set) */
    #resolve(marks = false): FlipbookOptions {
      const flag = (attribute: string) => !this.hasAttribute(attribute);
      const mode = this.getAttribute('mode');
      const direction = this.getAttribute('direction');
      const imageFit = this.getAttribute('image-fit');
      const fromAttributes: FlipbookOptions = {
        aspectRatio: numberAttribute(this, 'aspect-ratio'),
        autoplay: autoplayAttribute(this),
        corners: flag('no-corners'),
        cover: this.getAttribute('cover') === 'false' ? false : undefined,
        direction: direction === 'rtl' || direction === 'ltr' ? direction : undefined,
        doubleTap: flag('no-double-tap'),
        duration: numberAttribute(this, 'duration'),
        editBookmarks: this.hasAttribute('edit-bookmarks') && this.getAttribute('edit-bookmarks') !== 'false',
        imageFit: imageFit === 'contain' || imageFit === 'cover' ? imageFit : undefined,
        hardCover: this.hasAttribute('hard-cover') && this.getAttribute('hard-cover') !== 'false',
        keyboard: flag('no-keyboard'),
        label: this.getAttribute('label') ?? undefined,
        maxZoom: numberAttribute(this, 'max-zoom'),
        mode: mode === 'single' || mode === 'double' || mode === 'auto' ? mode : undefined,
        navButtons: this.hasAttribute('nav-buttons') && this.getAttribute('nav-buttons') !== 'false',
        navIcons: this.#navIcons(),
        pageEdges: this.hasAttribute('page-edges') && this.getAttribute('page-edges') !== 'false',
        pages: this.#parsedPages(),
        paper: (this.getAttribute('paper') as null | PaperName) ?? undefined,
        paperColor: this.getAttribute('paper-color') ?? undefined,
        pinch: flag('no-pinch'),
        slider: this.hasAttribute('slider') && this.getAttribute('slider') !== 'false',
        sliderThumb: this.#icons['slider-thumb'],
        swipe: flag('no-swipe'),
        // The value names the key; present but empty is the default key
        syncUrl: this.hasAttribute('sync-url') && this.getAttribute('sync-url') !== 'false' ? this.getAttribute('sync-url') || true : false,
        crumple: this.getAttribute('crumple') === 'false' ? false : undefined,
        tearable: this.hasAttribute('tearable') && this.getAttribute('tearable') !== 'false',
        wheel: flag('no-wheel'),
      };
      const resolved = { ...fromAttributes, ...this.#options } as FlipbookOptions;
      if (marks) {
        // From `options` first, then the attribute; neither leaves the key out altogether
        if (resolved.bookmarks === undefined) {
          const attribute = parseBookmarks(this.getAttribute('bookmarks'));
          if (attribute) resolved.bookmarks = attribute;
          else delete resolved.bookmarks;
        }
      } else {
        delete resolved.bookmarks;
      }
      // An attribute that was removed comes through as undefined, which restores the default
      return resolved;
    }
  }

  customElements.define(name, Element);
}

/**
 * `<book-turn-thumbnails for="book-id">`: a strip of page thumbnails linked to the `<book-turn>`
 * with that id (see createThumbnails). Attributes: `for`, `orientation` (`"vertical"`), `size`
 * (thumbnail height in px), `label`. `renderThumbnail` is a property: `element.options = { … }`.
 * Registered by defineBookTurn.
 */
export interface BookTurnThumbnailsElement extends HTMLElement {
  /** Options beyond the attributes; merged over them */
  options: Partial<ThumbnailsOptions>;
}

/** Register `<book-turn-thumbnails>` on its own (defineBookTurn does it too). Safe to call more than once */
export function defineBookTurnThumbnails(name = 'book-turn-thumbnails') {
  if (typeof customElements === 'undefined' || customElements.get(name)) return;

  if (!document.querySelector(`style[data-bookturn-style="${name}"]`)) {
    const style = document.createElement('style');
    style.dataset.bookturnStyle = name;
    style.textContent = `:where(${name}) { display: block; }`;
    document.head.append(style);
  }

  class Element extends HTMLElement implements BookTurnThumbnailsElement {
    static observedAttributes = ['for', 'label', 'orientation', 'size'];
    #options: Partial<ThumbnailsOptions> = {};
    #strip: { book: Flipbook; thumbnails: Thumbnails } | null = null;
    /** The `<book-turn>` followed, to hear when its book is created or destroyed */
    #target: HTMLElement | null = null;
    #relink = () => this.#link();

    get options() {
      return this.#options;
    }
    set options(value: Partial<ThumbnailsOptions>) {
      this.#options = value;
      this.#strip?.thumbnails.setOptions(this.#resolve());
    }

    attributeChangedCallback(attribute: string) {
      if (attribute === 'for') this.#link();
      else this.#strip?.thumbnails.setOptions(this.#resolve());
    }

    connectedCallback() {
      this.#link();
      // The book may come later in the document, or be defined later: look once more
      void Promise.resolve().then(() => this.isConnected && this.#link());
    }

    disconnectedCallback() {
      this.#follow(null);
      this.#strip?.thumbnails.destroy();
      this.#strip = null;
    }

    #follow(target: HTMLElement | null) {
      if (target === this.#target) return;
      this.#target?.removeEventListener('bookchange', this.#relink);
      this.#target = target;
      target?.addEventListener('bookchange', this.#relink);
    }

    #link() {
      if (!this.isConnected) return;
      const id = this.getAttribute('for');
      const root = this.getRootNode() as Document | ShadowRoot;
      const target = id ? root.getElementById(id) : null;
      this.#follow(target);
      const book = (target as Partial<BookTurnElement> | null)?.book ?? null;
      if (book === (this.#strip?.book ?? null)) return;
      this.#strip?.thumbnails.destroy();
      this.#strip = book ? { book, thumbnails: createThumbnails(this, book, this.#resolve()) } : null;
    }

    #resolve(): ThumbnailsOptions {
      const orientation = this.getAttribute('orientation');
      const size = numberAttribute(this, 'size');
      return {
        label: this.getAttribute('label') ?? undefined,
        orientation: orientation === 'vertical' ? 'vertical' : 'horizontal',
        size,
        ...this.#options,
      };
    }
  }

  customElements.define(name, Element);
}
