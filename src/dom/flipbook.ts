import type { Corner, Layer, Mark, PointerInput, Shade, Turning } from '../core/engine';
import type { Point, Size } from '../core/geometry';
import type { Layout, Spread } from '../core/layout';
import type { Paper, PaperOption } from '../core/paper';

import { FlipEngine } from '../core/engine';
import { createFullscreen } from '../core/fullscreen';
import { clamp, clipPolygon } from '../core/geometry';
import { createLayout } from '../core/layout';
import { resolvePaper } from '../core/paper';
import { createCrumpleView } from './crumple';
import { type ImageFit, marginBackground, marginsOf } from './imageFit';
import { readHashPage, writeHashPage } from './hash';
import { activeIn, addStyle } from './style';
import { backgroundColour, css, marginColour, median } from './paperColor';
import type { Rgb } from './paperColor';

/** One page: an image URL, or an image with a high-resolution version for zooming and alt text */
export type PageSource =
  | null
  | string
  | {
      alt?: string;
      /** null draws a blank page (e.g. a page that was never scanned) */
      src: null | string;
      /** Swapped in while zoomed; without it zooming just enlarges `src` */
      srcLarge?: null | string;
      /** A small version for thumbnails (see createThumbnails); without it they load `src` */
      thumb?: null | string;
    };

/**
 * A marked page: a tab sticking out of the book's fore-edge, on the side its page is on. Clicking
 * it takes the book to the page.
 */
export interface Bookmark {
  /** Default: a different colour for each */
  color?: string;
  /** The tab's text and accessible name. Default: the page label */
  label?: string;
  page: number;
}

export interface FlipbookOptions {
  /** Page width / height; every page is the same. Default 1/√2 (A-series paper) */
  aspectRatio?: number;
  /**
   * How an image of another shape than the page fits it: 'contain' shows all of it, in margins the
   * colour of its own edges; 'cover' fills the page and crops what doesn't fit. Default 'contain'
   */
  imageFit?: ImageFit;
  /**
   * Turn the pages by themselves, one spread every so many ms (true: 4000), stopping at the last.
   * Pointing at the book or focusing it holds the next turn back; turning it yourself stops it
   * (see `play` / `pause`, `state.playing`). Default false
   */
  autoplay?: boolean | number;
  /**
   * Tabs marking pages (see Bookmark). Changes made in the book (editBookmarks) or through
   * `toggleBookmark` are reported through onBookmarksChange; setting this again replaces them.
   * Tabs take a little room beside the book
   */
  bookmarks?: Bookmark[];
  /** Corner interaction: lift on hover, drag to turn, tap to turn (off while zoomed). Default true */
  corners?: boolean;
  /** Double mode only: page 1 is a cover shown alone. false pairs 1–2, 3–4… Default true */
  cover?: boolean;
  /**
   * The first and last pages are a hardcover's boards: their sheets turn as rigid boards, rotating
   * about the spine, while the pages inside bend as paper. They never tear. Default false
   */
  hardCover?: boolean;
  /**
   * Which way the book opens. 'rtl': bound on the right and turned from left to right, for Japanese
   * and Chinese vertical text, Arabic and Hebrew. Page 1 is still the first page; only the book is
   * mirrored, never the pages themselves. Default 'ltr'
   */
  direction?: 'ltr' | 'rtl';
  /**
   * Only with `tearable`: shake a torn-out sheet and it crumples into a ball, a little more with each
   * stroke, and is thrown the way the hand was going when let go. Not shaken, it drifts down as
   * before. Default true
   */
  crumple?: boolean;
  /** Double-click (double-tap on touch) toggles 1× / 2×. Default true */
  doubleTap?: boolean;
  /** Turn duration in ms; 0 disables animation. Default 700 */
  duration?: number;
  /**
   * The reader marks pages in the book: point at the fore-edge beside an open page and click the
   * tab that shows to stick one on (named after its page); double-click a tab (or F2) to name it; point
   * at a tab and click its × (or press Delete on it; on touch, hold it) to take it off. Default false
   */
  editBookmarks?: boolean;
  /** Element to take fullscreen. Default: the container */
  fullscreenTarget?: HTMLElement | null;
  /**
   * Legacy browsers only (no popover: iOS 16 and earlier): z-index of the fixed-position fallback.
   * Elsewhere the fallback uses the top layer and ignores it. Default 1000
   */
  fullscreenZIndex?: number;
  /**
   * ←→ and Page Up / Down turn, Home / End go to the first / last page, + − 0 zoom (once the book
   * has focus). In an 'rtl' book ← turns forward. Default true
   */
  keyboard?: boolean;
  /** Accessible name of the book */
  label?: string;
  /** Default 3 */
  maxZoom?: number;
  /** auto: two pages when the container is at least as wide as it is tall. Default 'auto' */
  mode?: 'auto' | 'double' | 'single';
  /** Bookmarks were added, renamed or taken away: in the book (editBookmarks) or by toggleBookmark */
  onBookmarksChange?: (bookmarks: Bookmark[]) => void;
  onFlipEnd?: (spread: Spread) => void;
  onFlipStart?: (spread: Spread) => void;
  onFullscreenChange?: (fullscreen: boolean) => void;
  onPageChange?: (page: number) => void;
  /** Autoplay started or stopped (see `autoplay`): by `play` / `pause`, by the reader, or at the end */
  onPlayingChange?: (playing: boolean) => void;
  /** Pages shown [first, last]; on page or layout change, and once on creation */
  onSpreadChange?: (spread: Spread) => void;
  /** Anything in `state` changed (page, zoom, layout, fullscreen) */
  onStateChange?: (state: FlipbookState) => void;
  /**
   * A sheet was torn out (`tearable`). It counts as turning to `spread`: onFlipStart and
   * onPageChange come with it, onFlipEnd once the sheet has fallen away.
   */
  onTear?: (spread: Spread) => void;
  onZoomChange?: (zoom: number) => void;
  /** Initial page (1-based) */
  page?: number;
  /** Alt text for each page image, when the page itself has none */
  pageLabel?: (page: number) => string;
  /**
   * Show the edges of the stacked pages on either side, as thick as the pages on that side: the
   * left grows as you read. Only to look at: a drag that starts on them is a drag on the page.
   * Takes a little room beside the book. Default false
   */
  pageEdges?: boolean;
  /**
   * Built-in buttons each side of the book to turn back and on (the one for "on" on the right, or
   * on the left in an 'rtl' book). Off when the book can't go further that way, out of the way
   * while zoomed in. Plain zero-specificity CSS: `[data-bookturn-nav]`, with `--bookturn-nav-size`,
   * `--bookturn-nav-background` and `--bookturn-nav-color`. Default false
   */
  navButtons?: boolean;
  /**
   * What the built-in buttons show instead of their chevrons (navButtons). Draw them as for a
   * left-to-right book: `prev` pointing back (left), `next` pointing on (right); in an 'rtl' book
   * the buttons swap sides and their content is mirrored with them, as the book is. A string is
   * HTML (trusted markup only); a Node is moved into the button as it is, not copied (a fragment is
   * copied), and taken out again when replaced or on destroy. The content is hidden from screen
   * readers: the buttons keep their names from navLabels
   */
  navIcons?: { next?: Node | string; prev?: Node | string };
  /** Accessible names of the built-in buttons. Default 'Previous page' and 'Next page' */
  navLabels?: { next?: string; prev?: string };
  /**
   * A slider under the book: shows how far in the reader is, and takes them anywhere. Press or drag
   * along it and the book turns with it, the pages it is at named beside it (spreadLabel). The book
   * gets a little less height. Plain zero-specificity CSS: `[data-bookturn-slider]`, with
   * `--bookturn-slider-color` and `--bookturn-slider-track`. Default false
   */
  slider?: boolean;
  /** Accessible name of the slider. Default 'Page' */
  sliderLabel?: string;
  /**
   * What the slider's thumb shows instead of its dot, centred where the dot would be. A string is
   * HTML (trusted markup only); a Node is moved into the slider, not copied (a fragment is copied),
   * and taken out again when replaced or on destroy. To look at only: all of the slider is dragged
   */
  sliderThumb?: Node | string;
  /**
   * What shows beside the thumb while it is dragged, for the spread it is at: a chapter's name, a
   * picture of the page. A string is HTML (trusted markup only); null shows spreadLabel's text.
   * Called once per spread come to. Screen readers get spreadLabel either way
   */
  sliderTip?: (spread: Spread, total: number) => Node | null | string | undefined;
  /**
   * Accessible names (and tooltips) of the bookmark controls, given the page's label (pageLabel):
   * `add`, the tab to come at the fore-edge (default 'Add a bookmark: Page 3'), and `rename`, the
   * field that names a tab (default 'Name the bookmark: Page 3')
   */
  bookmarkLabels?: { add?: (page: string) => string; rename?: (page: string) => string };
  /** Image sources, or the number of pages when they are drawn by `renderPage` */
  pages: number | PageSource[];
  /**
   * What screen readers announce once the book shows other pages (turned, jumped or a new layout),
   * and what the slider shows while it is dragged.
   * Default `Page 2–3 of 12`
   */
  spreadLabel?: (spread: Spread, total: number) => string;
  /** Paper preset ('newspaper', 'book', 'magazine', 'cardstock', 'bible') or custom values. Default 'newspaper' */
  paper?: PaperOption;
  /**
   * The colour of the paper itself, a CSS colour: the page edges beside the book, what a torn-out
   * sheet leaves in the spine and its torn rim, the blank back of a sheet. By default it is read
   * from the pages: the margins of image pages (when the image can be read: same origin, a data
   * URL, or CORS), or the background of custom pages; the covers don't count. Until then, and when
   * nothing can be read, the paper preset's
   */
  paperColor?: string;
  /** Two-finger pinch and Ctrl + wheel (trackpad pinch) zoom. Default true */
  pinch?: boolean;
  /** Load the first visible page images at high priority (when the book is the LCP element) */
  priority?: boolean;
  /**
   * Draw a page yourself instead of an image: fill `element` (it already has the page's size).
   * Called once per page element; return a cleanup function if needed. The same page may be drawn
   * again later in a new element.
   */
  renderPage?: (element: HTMLElement, page: number) => (() => void) | void;
  /** Drag or swipe on the page to turn. Default true */
  swipe?: boolean;
  /**
   * Keep the page in the URL fragment, `#page=12`, so a link opens the book there and the browser's
   * back and forward buttons go through the spreads read. A string names the key instead of `page`
   * (two books on one page need two keys). Other `key=value` parts of the fragment are kept; a
   * fragment in another form (an anchor) is never written to. Default false
   */
  syncUrl?: boolean | string;
  /**
   * Hold a sheet half turned and keep pulling it further than paper reaches, and it tears out of
   * the book. It counts as a turn; the torn page is back once the book turns again. Default false
   */
  tearable?: boolean;
  /** Wheel turns pages; the page does not scroll while the pointer is over the book. Default true */
  wheel?: boolean;
  /** Initial zoom */
  zoom?: number;
  /** Step for zoomIn / zoomOut and the keyboard. Default 0.5 */
  zoomStep?: number;
}

export interface FlipbookState {
  canNext: boolean;
  canPrev: boolean;
  isDouble: boolean;
  isFullscreen: boolean;
  maxZoom: number;
  page: number;
  /** Autoplay is running (it may be held back for the moment, while the reader points at the book) */
  playing: boolean;
  spread: Spread;
  total: number;
  zoom: number;
}

/** Options that have a default, and so always have a value in `Flipbook.options` */
type Defaulted =
  | 'aspectRatio'
  | 'corners'
  | 'cover'
  | 'crumple'
  | 'direction'
  | 'doubleTap'
  | 'duration'
  | 'editBookmarks'
  | 'fullscreenZIndex'
  | 'hardCover'
  | 'imageFit'
  | 'keyboard'
  | 'label'
  | 'maxZoom'
  | 'mode'
  | 'navButtons'
  | 'pageEdges'
  | 'pageLabel'
  | 'paper'
  | 'pinch'
  | 'priority'
  | 'slider'
  | 'sliderLabel'
  | 'spreadLabel'
  | 'swipe'
  | 'tearable'
  | 'wheel'
  | 'zoomStep';
export type ResolvedFlipbookOptions = FlipbookOptions & Required<Pick<FlipbookOptions, Defaulted>>;

export interface Flipbook {
  /** The bookmarks as they are now, including changes made in the book */
  readonly bookmarks: Bookmark[];
  destroy(): void;
  /** The book's own root element, inside the container */
  readonly element: HTMLElement;
  enterFullscreen(): Promise<void>;
  exitFullscreen(): Promise<void> | void;
  goTo(page: number): void;
  next(): void;
  /** The options as they are now, defaults filled in */
  readonly options: Readonly<ResolvedFlipbookOptions>;
  /** Stop autoplay */
  pause(): void;
  /** Start autoplay (at the interval `autoplay` gives, or 4 s); from the last spread it starts over */
  play(): void;
  prev(): void;
  resetZoom(): void;
  /** Change options after creation. Callbacks can be replaced too */
  setOptions(changes: Partial<FlipbookOptions>): void;
  readonly state: FlipbookState;
  /**
   * Follow the book from outside without taking over its callbacks (the thumbnail strip does). The
   * listener is called after anything in `state`, `bookmarks` or `options` may have changed; read
   * what you need from the book. Returns a function that stops it.
   */
  subscribe(listener: () => void): () => void;
  /**
   * Mark a page with a tab (default: the page shown, or the first of the two), or take its tab
   * away. `bookmark` gives its colour and label
   */
  toggleBookmark(page?: number, bookmark?: Omit<Bookmark, 'page'>): void;
  toggleFullscreen(): Promise<void> | void;
  zoomIn(): void;
  zoomOut(): void;
  /** Zoom around a point in the view (default: its centre) */
  zoomTo(value: number, x?: number, y?: number): void;
}

/** Autoplay's pace when `autoplay` is just true */
const AUTOPLAY_INTERVAL = 4000;

const DEFAULTS: { [K in Defaulted]-?: NonNullable<FlipbookOptions[K]> } = {
  aspectRatio: 1 / Math.SQRT2,
  corners: true,
  cover: true,
  crumple: true,
  direction: 'ltr',
  hardCover: false,
  imageFit: 'contain',
  doubleTap: true,
  duration: 700,
  editBookmarks: false,
  fullscreenZIndex: 1000,
  keyboard: true,
  label: 'Flipbook. Use the arrow keys to turn pages.',
  maxZoom: 3,
  mode: 'auto',
  navButtons: false,
  pageEdges: false,
  pageLabel: (page: number) => `Page ${page}`,
  spreadLabel: ([start, end]: Spread, total: number) =>
    start === end ? `Page ${start} of ${total}` : `Pages ${start}–${end} of ${total}`,
  paper: 'newspaper',
  pinch: true,
  priority: false,
  slider: false,
  sliderLabel: 'Page',
  swipe: true,
  tearable: false,
  wheel: true,
  zoomStep: 0.5,
};

/** Controls inside custom pages keep their own clicks, typing and text selection */
const INTERACTIVE =
  'a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [data-bookturn-interactive]';

/** Inline style; prefixed properties (webkitClipPath for older Safari) included */
type Style = Partial<Record<keyof CSSStyleDeclaration | "webkitClipPath", number | string | undefined>>;

/** Bookmarks as given: on real pages, one per page, in the order given */
function cleanBookmarks(list: Bookmark[] | undefined): Bookmark[] {
  const seen = new Set<number>();
  // Copies: the caller's objects (or a framework's reactive proxies) may change under the book
  return (list ?? [])
    .filter((mark) => {
      if (!Number.isInteger(mark.page) || mark.page < 1 || seen.has(mark.page)) return false;
      seen.add(mark.page);
      return true;
    })
    .map((mark) => ({ ...mark }));
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function setStyle(element: HTMLElement, style: Style) {
  for (const [key, value] of Object.entries(style)) {
    (element.style as unknown as Record<string, string>)[key] = value === undefined ? '' : String(value);
  }
}

function div(style: Style = {}) {
  const element = document.createElement('div');
  setStyle(element, style);
  return element;
}

/** Page edges (see pageEdges): the thickest stack, and the thickness of one sheet, in page widths */
const EDGE_MAX = 0.045;
const EDGE_SHEET = 0.0016;
/** How far a tab sticks out beside the book, as a share of the page width */
const TAB_REACH = 0.12;
const TAB_COLORS = ['#f2d16b', '#9fd0cf', '#f3a8a0', '#c4dd8f'];
/** A tab's colour when none is given: by its page, so it keeps it as others come and go */
export const tabColor = (page: number) => TAB_COLORS[(page - 1) % TAB_COLORS.length]!;

/** A tab's own easing: moving between lanes, and coming and going */
const TAB_TRANSITION = 'top 300ms ease, opacity 200ms ease';

/** Room kept each side of the book for the built-in buttons (navButtons), at most */
const NAV_ROOM = 56;
const NAV_LABELS = { next: 'Next page', prev: 'Previous page' };
const BOOKMARK_LABELS = {
  add: (page: string) => `Add a bookmark: ${page}`,
  rename: (page: string) => `Name the bookmark: ${page}`,
};
/** The built-in buttons' look: zero specificity, so the page's own CSS wins */
const NAV_CSS = `
:where([data-bookturn-nav]) {
  position: absolute; top: 50%; z-index: 90;
  display: grid; place-items: center;
  width: var(--bookturn-nav-size, 40px); height: var(--bookturn-nav-size, 40px);
  margin: 0; padding: 0; border: 0; border-radius: 50%;
  transform: translateY(-50%);
  background: var(--bookturn-nav-background, rgba(24, 24, 24, 0.55));
  color: var(--bookturn-nav-color, #fff);
  cursor: pointer;
  transition: opacity 150ms ease, background-color 150ms ease;
}
:where([data-bookturn-nav][data-side='left']) { left: 8px; }
:where([data-bookturn-nav][data-side='right']) { right: 8px; }
:where([data-bookturn-nav-icon]) { display: grid; place-items: center; }
:where([data-bookturn-nav-icon][data-mirrored]) { transform: scaleX(-1); }
:where([data-bookturn-nav]:hover:not(:disabled)) { background: var(--bookturn-nav-background, rgba(24, 24, 24, 0.75)); }
:where([data-bookturn-nav]:disabled) { opacity: 0.3; cursor: default; }
:where([data-bookturn-nav][data-zoomed]) { opacity: 0; pointer-events: none; }
`;
/** Height of the strip the slider takes under the book, in px: all of it can be pressed */
export const SLIDER_ROOM = 44;
/** The slider's look: zero specificity, so the page's own CSS wins */
const SLIDER_CSS = `
:where([data-bookturn-slider]) {
  position: absolute; bottom: 0; left: 50%; z-index: 91;
  height: ${SLIDER_ROOM}px;
  transform: translateX(-50%);
  color: var(--bookturn-slider-color, currentColor);
  cursor: pointer; touch-action: pan-y;
  user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
}
:where([data-bookturn-slider]:focus-visible) { outline: 2px solid currentColor; outline-offset: -4px; border-radius: 6px; }
:where([data-bookturn-slider-track], [data-bookturn-slider-fill]) {
  position: absolute; top: 50%; height: 4px; margin-top: -2px; border-radius: 2px;
}
:where([data-bookturn-slider-track]) { left: 0; right: 0; background: var(--bookturn-slider-track, currentColor); opacity: 0.25; }
:where([data-bookturn-slider-fill]) { background: currentColor; }
:where([data-bookturn-slider-thumb]) {
  position: absolute; top: 50%; width: 16px; height: 16px; margin: -8px 0 0 -8px;
  border-radius: 50%; background: currentColor;
}
:where([data-bookturn-slider-thumb][data-custom]) {
  display: flex; width: auto; height: auto; margin: 0; border-radius: 0; background: none;
  transform: translate(-50%, -50%); pointer-events: none;
}
@media (prefers-reduced-motion: no-preference) {
  :where([data-bookturn-slider]:not([data-sliding]) > :is([data-bookturn-slider-fill], [data-bookturn-slider-thumb])) {
    transition: left 0.2s ease-out, width 0.2s ease-out;
  }
}
:where([data-bookturn-slider-tip]) {
  position: absolute; bottom: 100%; margin-bottom: -4px; padding: 5px 8px; border-radius: 4px;
  transform: translateX(-50%);
  background: rgba(20, 18, 16, 0.88); color: #fff;
  font: 500 12px/1.2 system-ui, sans-serif; white-space: nowrap; pointer-events: none;
}
`;
/** The built-in buttons' chevrons, drawn as for a left-to-right book */
const NAV_CHEVRONS = {
  next: 'M9.5 6l6 6-6 6',
  prev: 'M14.5 6l-6 6 6 6',
};
const chevron = (path: string) =>
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" ' +
  `stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;


const FILL: Style = { display: 'block', height: '100%', width: '100%' };
const OVERLAY: Style = { inset: '0', pointerEvents: 'none', position: 'absolute' };

/**
 * Whether two page lists draw the same pages. Compared by content, not identity: frameworks often
 * pass a new but identical array on every render, and a "new" list redraws every page.
 */
export function samePages(a: FlipbookOptions['pages'] | undefined, b: FlipbookOptions['pages'] | undefined) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const key = (source: PageSource) =>
    source === null || typeof source === 'string'
      ? source
      : `${source.src}\u0000${source.srcLarge ?? ''}\u0000${source.alt ?? ''}\u0000${source.thumb ?? ''}`;
  return a.every((source, index) => key(source) === key(b[index]!));
}

/** Part of a page, in px from its top left */
type Box = { height: number; width: number; x: number; y: number };

/** Elements that would load, play or run again if a copy of them went into the document */
const LIVE = 'iframe, frame, video, audio, object, embed, portal';

/**
 * Stand-in for an element that must not run twice: an empty box that takes up the same space, so
 * the copy keeps the page's layout
 */
function placeholderFor(element: Element) {
  const box = document.createElement('div');
  const style = element.getAttribute('style');
  if (style) box.setAttribute('style', style);
  const className = element.getAttribute('class');
  if (className) box.setAttribute('class', className);
  const rect = element.getBoundingClientRect();
  if (!box.style.width && rect.width) box.style.width = `${rect.width}px`;
  if (!box.style.height && rect.height) box.style.height = `${rect.height}px`;
  if (!box.style.display) box.style.display = getComputedStyle(element).display === 'inline' ? 'inline-block' : 'block';
  return box;
}

/**
 * Stand-in for a canvas in a copy that shows only `part` of the page: a box of the same size, with
 * the canvas's pixels in that part alone. A crumpled sheet is dozens of such copies, and a whole
 * canvas in each (a page of a PDF, say) would take hundreds of megabytes.
 */
function canvasPart(source: HTMLElement, canvas: HTMLCanvasElement, part: Box) {
  const box = placeholderFor(canvas);
  const [width, height] = [canvas.offsetWidth, canvas.offsetHeight];
  const computed = getComputedStyle(canvas);
  // Rules that name `canvas` don't reach the stand-in. Its size is that of the layout: the sheet is
  // turned and moved as it is torn, so what it measures on the screen says nothing
  setStyle(box, {
    bottom: computed.bottom,
    boxSizing: 'border-box',
    height: `${height}px`,
    left: computed.left,
    margin: computed.margin,
    opacity: computed.opacity,
    position: computed.position === 'static' ? 'relative' : computed.position,
    right: computed.right,
    top: computed.top,
    transform: computed.transform,
    transformOrigin: computed.transformOrigin,
    width: `${width}px`,
  });
  if (!width || !height || !canvas.width || !canvas.height) return box;
  // Where it lies on the page. Turned or scaled by CSS, that can't be told: all of it then, coarsely
  let [x, y] = [0, 0];
  let plain = true;
  let at: Element | null = canvas;
  while (at instanceof HTMLElement && at !== source) {
    x += at.offsetLeft;
    y += at.offsetTop;
    plain &&= getComputedStyle(at).transform === 'none';
    at = at.offsetParent;
  }
  plain &&= at === source;
  const left = plain ? Math.max(0, part.x - x) : 0;
  const top = plain ? Math.max(0, part.y - y) : 0;
  const right = plain ? Math.min(width, part.x + part.width - x) : width;
  const bottom = plain ? Math.min(height, part.y + part.height - y) : height;
  if (right <= left || bottom <= top) return box;
  const [kx, ky] = [canvas.width / width, canvas.height / height];
  // No more pixels than the screen shows
  const most = plain ? Math.min(window.devicePixelRatio || 1, 2) : 0.5;
  const piece = document.createElement('canvas');
  piece.width = Math.ceil((right - left) * Math.min(kx, most));
  piece.height = Math.ceil((bottom - top) * Math.min(ky, most));
  setStyle(piece, {
    height: `${bottom - top}px`,
    left: `${left}px`,
    position: 'absolute',
    top: `${top}px`,
    width: `${right - left}px`,
  });
  piece
    .getContext('2d')
    ?.drawImage(canvas, left * kx, top * ky, (right - left) * kx, (bottom - top) * ky, 0, 0, piece.width, piece.height);
  box.append(piece);
  return box;
}

/**
 * A copy of a custom page's content for the back of a sheet, mirrored. What `cloneNode` leaves
 * behind is carried over by hand: typed form values and canvas pixels.
 *
 * Nothing in the copy may run: inserting a copied iframe, video or plugin would load it again
 * (requests, scripts, autoplay sound), and a copied custom element would be upgraded and run its
 * `connectedCallback`. Those come out as empty boxes of the same size; a custom element keeps its
 * light-DOM children inside a plain box. (Copied scripts are never run by the browser.)
 *
 * @param part the only part of the page the copy will show (px from its top left)
 */
function snapshotPage(source: HTMLElement, part?: Box) {
  const copy = source.cloneNode(true) as HTMLElement;
  const fields = 'input, select, textarea';
  const from = source.querySelectorAll<HTMLInputElement>(fields);
  copy.querySelectorAll<HTMLInputElement>(fields).forEach((field, index) => {
    const original = from[index];
    // A file input's value can't be set (it throws); there is nothing to show for it anyway
    if (original && field.type !== 'file') {
      field.value = original.value;
      field.checked = original.checked;
    }
  });
  const canvases = source.querySelectorAll('canvas');
  copy.querySelectorAll('canvas').forEach((canvas, index) => {
    // Only part of it is wanted: see below
    if (part) return;
    try {
      canvas.getContext('2d')?.drawImage(canvases[index]!, 0, 0);
    } catch {
      // A WebGL or detached canvas: leave it blank
    }
  });
  const originals = [...source.querySelectorAll('*')];
  [...copy.querySelectorAll('*')].forEach((element, index) => {
    const original = originals[index];
    if (!original) return;
    if (element.matches(LIVE)) {
      element.replaceWith(placeholderFor(original));
    } else if (part && original instanceof HTMLCanvasElement) {
      element.replaceWith(canvasPart(source, original, part));
    } else if (element.localName.includes('-')) {
      const box = placeholderFor(original);
      box.style.removeProperty('width');
      box.style.removeProperty('height');
      box.append(...element.childNodes);
      element.replaceWith(box);
    }
  });
  for (const element of copy.querySelectorAll('[autoplay], [autofocus]')) {
    element.removeAttribute('autoplay');
    element.removeAttribute('autofocus');
  }
  for (const element of [copy, ...copy.querySelectorAll('*')]) {
    element.removeAttribute('id');
    element.removeAttribute('name');
    element.removeAttribute('form');
    element.removeAttribute('for');
  }
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.dataset.bookturnGhost = '';
  setStyle(copy, {
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'none',
    position: 'absolute',
    transform: 'scaleX(-1)',
  });
  return copy;
}

function image(src: string, alt: string, style: Style = FILL) {
  const element = document.createElement('img');
  element.src = src;
  element.alt = alt;
  element.draggable = false;
  setStyle(element, style);
  return element;
}

interface LayerView {
  /** The page image (image pages only) */
  base: HTMLImageElement | null;
  /** Custom page container (renderPage) */
  box: HTMLElement | null;
  cleanup: (() => void) | null;
  edge: HTMLElement;
  el: HTMLElement;
  /**
   * Holds the page's content. In an 'rtl' book the whole book is mirrored, and this mirrors the
   * content back so it reads the right way round; the shading in `edge` stays mirrored with the book
   */
  face: HTMLElement;
  ghost: HTMLImageElement | null;
  /** Custom pages: snapshot of the front page's content, showing through the back (see snapshotPage) */
  ghostCopy: { el: HTMLElement; page: number } | null;
  large: HTMLImageElement | null;
  number: null | number;
}

interface ShadeView {
  cast: HTMLElement;
  castStrip: HTMLElement;
  drop: HTMLElement;
  dropShape: HTMLElement;
  flap: HTMLElement;
  flapStrip: HTMLElement;
}

/**
 * Create a flipbook inside `container`. The book fills the container, so give it a size. The
 * container is also what goes fullscreen by default, so controls placed in it come along.
 *
 * Draws no controls unless `navButtons` or `slider`: drive it with the returned methods and follow `state`
 * through the callbacks.
 */
export function createFlipbook(container: HTMLElement, initial: FlipbookOptions): Flipbook {
  const options: FlipbookOptions = { ...initial };
  const get = <K extends keyof typeof DEFAULTS>(key: K) =>
    (options[key] ?? DEFAULTS[key]) as NonNullable<FlipbookOptions[K]> & (typeof DEFAULTS)[K];

  // ── DOM ──────────────────────────────────────────────────────
  const root = div({ height: '100%', position: 'relative', width: '100%' });
  root.dataset.bookturn = '';
  const surface = div({
    inset: '0',
    outlineOffset: '-2px',
    overflow: 'hidden',
    position: 'absolute',
    userSelect: 'none',
    webkitUserSelect: 'none',
  });
  surface.tabIndex = 0;
  surface.setAttribute('role', 'region');
  const zoomLayer = div({
    alignItems: 'center',
    display: 'flex',
    justifyContent: 'center',
    left: '0',
    position: 'absolute',
    top: '0',
  });
  const book = div({ flexShrink: '0', position: 'relative' });
  /** The two-page-wide book, shifted so the visible pages sit in `book` */
  const sheet = div({ left: '0', position: 'absolute', top: '0' });
  book.append(sheet);
  zoomLayer.append(book);
  surface.append(zoomLayer);
  /** Screen readers hear the pages that are showing when they change (see spreadLabel) */
  const announcer = div({
    clipPath: 'inset(50%)',
    height: '1px',
    overflow: 'hidden',
    position: 'absolute',
    whiteSpace: 'nowrap',
    width: '1px',
  });
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  root.append(surface, announcer);
  container.append(root);

  // ── State ────────────────────────────────────────────────────
  let destroyed = false;
  let view = { height: 0, width: 0 };
  let zoom = 1;
  /** Offset of the zoomed layer within the view (≤ 0) */
  let pan = { x: 0, y: 0 };
  let page = 1;
  /** Paper colours read from the pages (see paperColor), by page; pages already looked at */
  const swatches = new Map<number, Rgb>();
  const swatched = new Set<number>();
  /** The paper preset, in the colour of the paper the pages are on (see paperColor) */
  function paperFrom(): Paper {
    const preset = resolvePaper(get('paper'));
    const read = median([...swatches.values()]);
    const colour = options.paperColor ?? (read ? css(read) : null);
    return colour ? { ...preset, backColor: colour } : preset;
  }
  let paper: Paper = paperFrom();
  /** Take the paper colour up again: once a page has told it, or the options changed */
  function repaper() {
    paper = paperFrom();
    engine.configure({ paper });
    scheduleRender();
  }
  /**
   * Read the paper colour off a page, once, unless it is set (see paperColor). Not the covers: a
   * cover is board, often coloured. A handful of pages is enough
   */
  function swatch(number: number, read: () => Rgb | null) {
    if (options.paperColor || swatched.has(number) || swatches.size >= 6) return;
    const covers = total() > 2 && (number === 1 || number === total());
    if (covers) return;
    swatched.add(number);
    const colour = read();
    if (!colour) return;
    swatches.set(number, colour);
    const before = paper.backColor;
    if (paperFrom().backColor !== before) repaper();
  }
  let reducedMotion = false;
  /** Very old browsers without clip-path get no animation, just a page change */
  const canClip =
    typeof CSS === 'undefined' ||
    CSS.supports('clip-path', 'polygon(0 0)') ||
    CSS.supports('-webkit-clip-path', 'polygon(0 0)');
  let preload = false;
  let firstRender = true;
  /** Bookmarks: from the options, and as changed in the book */
  let bookmarks = cleanBookmarks(options.bookmarks);
  /** The page the book opened at without a page in the URL: what a URL without one means */
  let startPage = 1;
  /** A page change the URL has yet to hear of, once the book settles: a new entry, or in place of the current one */
  let urlPending: 'push' | 'replace' | null = null;
  /** Autoplay is on, and the turn it is making now (any other page change stops it) */
  let playing = false;
  let autoTurning = false;
  let autoTimer = 0;
  /** The pointer is over the book, or focus is in it: autoplay holds the next turn back */
  let hovered = false;
  let focused = false;

  const total = () => (typeof options.pages === 'number' ? options.pages : options.pages.length);
  const rtl = () => get('direction') === 'rtl';
  /** hardCover and page count last given to the engine (see setOptions) */
  let hardWas = `${get('hardCover')}:${total()}`;
  /** The covers: page 1 and the last page, and so the sheets they are printed on */
  const hardPages = () => (get('hardCover') ? (number: number) => number === 1 || number === total() : undefined);
  /**
   * An 'rtl' book is the 'ltr' one in a mirror: the engine always works left to right, and the
   * pointer it sees is mirrored about the middle of the view
   */
  function mirrorX(x: number) {
    const rect = surface.getBoundingClientRect();
    return rect.left + rect.right - x;
  }
  const sliderRoom = () => (get('slider') ? SLIDER_ROOM : 0);
  const isDouble = () => {
    const mode = get('mode');
    // Before measuring, auto counts as double. By the container's shape: the slider taking some of
    // the height does not make a portrait one landscape
    return mode === 'auto' ? !view.width || view.width >= view.height + sliderRoom() : mode === 'double';
  };
  /** Every facet of a crumpled sheet is a copy of the page: fewer of them for custom pages */
  const crumpleDetail = () => get('crumple') && (options.renderPage ? 'coarse' : 'fine');
  const animated = () => canClip && get('duration') > 0 && !reducedMotion;
  let layout: Layout = createLayout({ cover: get('cover'), double: isDouble(), total: total() });

  function pageSize(): null | Size {
    if (!view.width || !view.height) return null;
    // Page edges and tabs need room on both sides (kept even, so the book stays centred)
    const tabs = bookmarks.some((mark) => mark.page <= total()) || get('editBookmarks');
    const across = (layout.double ? 2 : 1) + (get('pageEdges') ? 2 * EDGE_MAX : 0) + (tabs ? 2 * TAB_REACH : 0);
    // Room for the built-in buttons each side (less on a narrow screen, where they lie over the book)
    const room = get('navButtons') ? 2 * Math.min(NAV_ROOM, view.width * 0.06) : 0;
    const height = Math.min(view.height * zoom, ((view.width - room) * zoom) / across / get('aspectRatio'));
    return { height: Math.floor(height), width: Math.floor(height * get('aspectRatio')) };
  }

  let tornNotified: FlipEngine['torn'] = null;
  const engine = new FlipEngine({
    animated: animated(),
    duration: get('duration'),
    layout,
    // Pointer x arrives mirrored in an 'rtl' book (see `input`), and the book itself is mirrored
    // on screen: mirror its box the same way
    locate: (x, y) => {
      const rect = book.getBoundingClientRect();
      return { x: x - (rtl() ? mirrorX(rect.right) : rect.left), y: y - rect.top };
    },
    onChange: () => {
      scheduleRender();
      // A page torn out (or back in place) changes what can be turned to
      if (engine.torn !== tornNotified) {
        tornNotified = engine.torn;
        notify();
      }
    },
    onFlipEnd: (start) => options.onFlipEnd?.(layout.spreadOf(start)),
    onFlipStart: (start) => options.onFlipStart?.(layout.spreadOf(start)),
    onTear: (start) => {
      setPage(start);
      options.onTear?.(layout.spreadOf(start));
    },
    hard: hardPages(),
    paper,
    crumple: crumpleDetail(),
    tearable: get('tearable'),
  });

  const fullscreen = createFullscreen(() => options.fullscreenTarget ?? container, {
    onChange: (value) => {
      options.onFullscreenChange?.(value);
      notify();
    },
    zIndex: get('fullscreenZIndex'),
  });

  function state(): FlipbookState {
    return {
      canNext: engine.neighbour('next', layout.spreadOf(page)[0]) !== null,
      canPrev: engine.neighbour('prev', layout.spreadOf(page)[0]) !== null,
      isDouble: layout.double,
      isFullscreen: fullscreen.isFullscreen,
      maxZoom: get('maxZoom'),
      page,
      playing,
      spread: layout.spreadOf(page),
      total: total(),
      zoom,
    };
  }
  /** Listeners added through `subscribe` */
  const listeners = new Set<() => void>();
  function notify() {
    options.onStateChange?.(state());
    for (const listener of listeners) listener();
  }

  // ── Page and layout ──────────────────────────────────────────

  function spreadChanged(spread: Spread) {
    announcer.textContent = get('spreadLabel')(spread, total());
    options.onSpreadChange?.(spread);
  }

  const clampPage = (target: number) => clamp(Math.trunc(target) || 1, 1, Math.max(total(), 1));

  function setPage(target: number) {
    // A strip or a button still linked to a book that is gone
    if (destroyed) return;
    const value = clampPage(target);
    if (value === page) return;
    const before = layout.spreadOf(page);
    page = value;
    // Autoplay's turns replace the URL's entry: back should go through what the reader read, not
    // through every page of a slideshow
    urlPending = autoTurning && urlPending !== 'push' ? 'replace' : 'push';
    // The reader (or the app) moved the book: autoplay gives way for good
    if (!autoTurning) pause();
    options.onPageChange?.(page);
    const after = layout.spreadOf(page);
    if (after[0] !== before[0] || after[1] !== before[1]) spreadChanged(after);
    if (after[0] !== before[0]) {
      if (sliding) engine.riffleTo(after[0]);
      else engine.turnTo(after[0]);
    }
    notify();
  }

  /**
   * Re-derive layout and page size after the view, zoom or options changed. A new layout changes
   * every coordinate: no animation, just show the right spread.
   */
  function refresh() {
    const double = isDouble();
    const changed = double !== layout.double || total() !== layout.total || get('cover') !== layout.cover;
    if (changed) {
      const wasDouble = layout.double;
      const before = layout.spreadOf(page);
      layout = createLayout({ cover: get('cover'), double, total: total() });
      engine.configure({ layout });
      engine.jump(page);
      const after = layout.spreadOf(page);
      if (after[0] !== before[0] || after[1] !== before[1]) spreadChanged(after);
      // Single and double layouts differ: back to actual size
      if (double !== wasDouble && zoom !== 1) setZoom(1, 0, 0);
    }
    applySize();
    pan = clampPan(pan.x, pan.y);
    scheduleRender();
    notify();
  }

  // ── Zoom ─────────────────────────────────────────────────────

  function setZoom(value: number, x: number, y: number) {
    const changed = value !== zoom;
    zoom = value;
    pan = clampPan(x, y);
    if (changed) options.onZoomChange?.(zoom);
    applySize();
    scheduleRender();
    notify();
  }

  /**
   * Hand the engine a new page size, but only if it differs: a new size makes the engine finish
   * whatever turn is in progress, and a zoom call that changes nothing must not cut a turn short.
   */
  function applySize() {
    const size = pageSize();
    const current = engine.size;
    if (size?.width !== current?.width || size?.height !== current?.height) engine.configure({ size });
  }

  /** Pan no further than the edge of the content */
  function clampPan(x: number, y: number) {
    return {
      x: clamp(x, view.width * (1 - zoom), 0),
      y: clamp(y, view.height * (1 - zoom), 0),
    };
  }

  /**
   * Zoom around a point in the view, keeping what is under it in place. Close to 1× snaps to 1×,
   * avoiding a "looks unzoomed but can't turn" state like 1.02×.
   */
  function zoomTo(value: number, fx = view.width / 2, fy = view.height / 2) {
    const target = value < 1.05 ? 1 : clamp(value, 1, Math.max(get('maxZoom'), 1));
    const cx = (fx - pan.x) / zoom;
    const cy = (fy - pan.y) / zoom;
    setZoom(target, fx - cx * target, fy - cy * target);
  }

  function toView(clientX: number, clientY: number) {
    const rect = surface.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  // ── Rendering ────────────────────────────────────────────────

  const layers = new Map<string, LayerView>();
  const shades: ShadeView[] = [];
  /** Crack and torn-edge patches (see Mark) */
  const marks: HTMLElement[] = [];
  const crumpleView = createCrumpleView(
    sheet,
    (number, part) => {
      const box = layers.get(`page-${number}`)?.box;
      if (box) {
        const copy = snapshotPage(box, part);
        copy.style.transform = '';
        return copy;
      }
      const src = sourceOf(number)?.src;
      return src ? image(src, '') : null;
    },
    (number) => !!layers.get(`page-${number}`)?.box,
    () => rtl(),
    () => paper.backColor,
    () => get('imageFit'),
  );
  const corners = new Map<string, { corner: Corner; el: HTMLElement }>();
  let queued = false;

  function scheduleRender() {
    if (queued || destroyed) return;
    queued = true;
    // Batches the several changes one interaction makes; runs before the next paint
    queueMicrotask(render);
  }

  function sourceOf(number: null | number) {
    if (number === null || typeof options.pages === 'number') return null;
    const source = options.pages[number - 1];
    if (source === undefined || source === null) return null;
    if (typeof source === 'string') return { alt: get('pageLabel')(number), large: null, src: source };
    return { alt: source.alt ?? get('pageLabel')(number), large: source.srcLarge ?? null, src: source.src };
  }

  function createLayerView(number: null | number): LayerView {
    const el = div({ position: 'absolute', top: '0', transformOrigin: '0 0' });
    const view: LayerView = {
      base: null,
      box: null,
      cleanup: null,
      edge: div(OVERLAY),
      el,
      face: div({ inset: '0', position: 'absolute' }),
      ghost: null,
      ghostCopy: null,
      large: null,
      number,
    };
    el.append(view.face);
    if (number !== null && options.renderPage) {
      view.box = div({ inset: '0', overflow: 'hidden', position: 'absolute' });
      view.face.append(view.box);
      const cleanup = options.renderPage(view.box, number);
      view.cleanup = typeof cleanup === 'function' ? cleanup : null;
    } else if (number !== null) {
      const source = sourceOf(number);
      if (source?.src) {
        const img = image(source.src, source.alt);
        if (firstRender && get('priority')) {
          img.loading = 'eager';
          img.setAttribute('fetchpriority', 'high');
        }
        view.face.append(img);
        view.base = img;
        img.addEventListener('load', () => {
          swatch(number, () => marginColour(img));
          // Its margins, if it has any, can be coloured now
          scheduleRender();
        });
      }
    }
    setStyle(view.edge, { boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.06)' });
    el.append(view.edge);
    return view;
  }

  function removeLayerView(view: LayerView) {
    view.cleanup?.();
    view.el.remove();
  }

  /** Add or remove an optional image in a layer */
  function toggleImage(view: LayerView, slot: 'ghost' | 'large', src: null | string | undefined, style: Style) {
    const current = view[slot];
    if (!src) {
      current?.remove();
      view[slot] = null;
      return;
    }
    if (current) {
      if (current.getAttribute('src') !== src) current.src = src;
      setStyle(current, style);
      return;
    }
    const created = image(src, '', style);
    view.face.append(created);
    view[slot] = created;
  }

  function updateLayer(view: LayerView, layer: Layer, size: Size, busy: boolean) {
    setStyle(view.el, {
      backgroundColor: layer.number === null ? paper.backColor : '#fff',
      clipPath: layer.clip,
      height: `${size.height}px`,
      left: `${layer.x}px`,
      opacity: layer.opacity,
      transform: layer.transform,
      visibility: layer.hidden ? 'hidden' : undefined,
      webkitClipPath: layer.clip,
      width: `${size.width}px`,
      willChange: busy ? 'transform' : undefined,
      zIndex: layer.z,
    });
    view.face.style.transform = rtl() ? 'scaleX(-1)' : '';
    // A custom page's own background is the paper it is on (once it has drawn something)
    const content = view.box?.firstElementChild;
    if (content && layer.number !== null) swatch(layer.number, () => backgroundColour(content));
    // A custom page that is hidden or mid-turn can't be used: keep it out of clicks and tab order
    // (Mid-turn: clipped along a fold, or moved, as a board rotating about the spine or a torn-off sheet)
    if (view.box) view.box.inert = layer.hidden || !!layer.clip || !!layer.transform;
    // Alt text follows pageLabel (e.g. after a language switch) without redrawing the page
    if (view.base && layer.number !== null) {
      const alt = sourceOf(layer.number)?.alt ?? '';
      if (view.base.alt !== alt) view.base.alt = alt;
      const fit = get('imageFit');
      setStyle(view.base, {
        backgroundImage: fit === 'contain' ? marginBackground(marginsOf(view.base, size.width / size.height)) : '',
        objectFit: fit,
      });
    }

    const zoomed = zoom > 1;
    const ghost = layer.ghost && !layer.hidden ? sourceOf(layer.ghost)?.src : null;
    if (options.renderPage) {
      // Custom pages: the same show-through, from a snapshot of the front page's content
      updateGhostCopy(view, layer.ghost && !layer.hidden ? layer.ghost : null, layer.number === null, layer.ghostShare ?? 1);
    } else if (layer.number !== null) {
      toggleImage(
        view,
        'large',
        zoomed && !layer.hidden && !view.box ? sourceOf(layer.number)?.large : null,
        { ...FILL, inset: '0', objectFit: get('imageFit'), position: 'absolute' },
      );
      // The back of a turning sheet: the other side's ink shows faintly through
      toggleImage(view, 'ghost', view.box ? null : ghost, {
        ...FILL,
        inset: '0',
        objectFit: get('imageFit'),
        mixBlendMode: 'multiply',
        opacity: paper.showThrough * (layer.ghostShare ?? 1),
        position: 'absolute',
        transform: 'scaleX(-1)',
      });
    } else {
      // Blank back of a sheet: the front, mirrored and very faint
      toggleImage(view, 'ghost', ghost, {
        ...FILL,
        inset: '0',
        objectFit: get('imageFit'),
        opacity: paper.ghost * (layer.ghostShare ?? 1),
        position: 'absolute',
        transform: 'scaleX(-1)',
      });
    }
    // Shadow along the spine in double mode, on the inner edge of each page
    const spine =
      layout.double && layer.number !== null
        ? `linear-gradient(to ${layout.isLeft(layer.number) ? 'left' : 'right'}, rgba(0, 0, 0, 0.14), rgba(0, 0, 0, 0) 7%)`
        : undefined;
    setStyle(view.edge, { backgroundImage: spine });
  }

  /**
   * Show (or remove) a mirrored, faint copy of a custom page's content on the back of a sheet, the
   * way image pages show their own image through. The copy is a snapshot taken when the sheet
   * lifts: rendering the page a second time through the framework would mount its components
   * twice and duplicate its controls. The copy can't be used: inert, hidden from assistive
   * technology, without ids or form names, so nothing in it can be clicked, read, referenced or
   * submitted.
   *
   * @param blank the back of the sheet has nothing printed on it (single-page mode)
   * @param share how much of it shows (see Layer.ghostShare)
   */
  function updateGhostCopy(view: LayerView, page: null | number, blank: boolean, share: number) {
    const current = view.ghostCopy;
    if (current && current.page !== page) {
      current.el.remove();
      view.ghostCopy = null;
    }
    const full = blank ? paper.ghost : paper.showThrough;
    if (page === null || full <= 0) {
      view.ghostCopy?.el.remove();
      view.ghostCopy = null;
      return;
    }
    if (!view.ghostCopy) {
      const source = layers.get(`page-${page}`)?.box;
      // The front's content may not be drawn yet (frameworks render it a moment later): next frame
      if (!source || !source.firstElementChild) return;
      const el = snapshotPage(source);
      view.face.append(el);
      view.ghostCopy = { el, page };
    }
    setStyle(view.ghostCopy.el, { mixBlendMode: blank ? undefined : 'multiply', opacity: full * share });
  }

  function createShadeView(): ShadeView {
    const strip = () => div({ left: '0', position: 'absolute', top: '0', transformOrigin: '0 0' });
    const view = {
      cast: div(OVERLAY),
      castStrip: strip(),
      // Transformed in book coordinates along with a torn-out sheet
      drop: div({ ...OVERLAY, transformOrigin: '0 0' }),
      dropShape: div({ background: '#000', inset: '0', position: 'absolute' }),
      flap: div({ ...OVERLAY, transformOrigin: '0 0' }),
      flapStrip: strip(),
    };
    view.cast.append(view.castStrip);
    view.drop.append(view.dropShape);
    view.flap.append(view.flapStrip);
    sheet.append(view.cast, view.drop, view.flap);
    return view;
  }

  function updateShade(view: ShadeView, shade: Shade | undefined, size: Size) {
    if (!shade) {
      for (const el of [view.cast, view.drop, view.flap]) el.style.display = 'none';
      return;
    }
    // Shadow on the revealed page, next to the fold
    setStyle(view.cast, {
      clipPath: shade.cast?.clip,
      display: shade.cast ? '' : 'none',
      opacity: shade.opacity,
      webkitClipPath: shade.cast?.clip,
      zIndex: shade.castZ,
    });
    if (shade.cast) {
      setStyle(view.castStrip, {
        backgroundImage: paper.revealShade,
        height: `${shade.length}px`,
        transform: shade.cast.transform,
        width: `${shade.cast.width}px`,
      });
    }
    // The flap's shadow on the page below: a blurred black copy of its shape
    setStyle(view.drop, {
      display: shade.drop ? '' : 'none',
      filter: `blur(${Math.max(size.width * paper.dropBlur, 4) * shade.dropSpread}px)`,
      opacity: shade.dropOpacity * paper.dropOpacity,
      transform: shade.dropTransform,
      zIndex: shade.dropZ,
    });
    const dropClip = shade.dropClip ?? shade.flap.clip;
    setStyle(view.dropShape, { clipPath: dropClip, webkitClipPath: dropClip });
    // Light and shade across the flap: the fold is curved paper
    setStyle(view.flap, {
      clipPath: shade.flap.clip,
      display: '',
      opacity: shade.opacity,
      transform: shade.transform,
      webkitClipPath: shade.flap.clip,
      zIndex: shade.flapZ + 2,
    });
    setStyle(view.flapStrip, {
      backgroundImage: paper.flapShade,
      height: `${shade.length}px`,
      transform: shade.flap.transform,
      width: `${shade.flap.width}px`,
    });
  }

  function updateMark(el: HTMLElement, mark: Mark | undefined) {
    if (!mark) {
      el.style.display = 'none';
      return;
    }
    setStyle(el, {
      backgroundColor: mark.color,
      backgroundImage: mark.background,
      clipPath: mark.clip,
      display: '',
      opacity: mark.opacity,
      transform: mark.transform,
      webkitClipPath: mark.clip,
      zIndex: mark.z,
    });
  }

  function createCornerView(key: string) {
    const el = div({ cursor: 'pointer', position: 'absolute', touchAction: 'none', zIndex: 80 });
    el.dataset.bookturnCorner = key;
    const current = () => corners.get(key)!.corner;
    const release = (event: PointerEvent) => {
      const target = engine.releaseCorner(input(event));
      if (target !== null) setPage(target);
    };
    el.addEventListener('pointerenter', (event) => {
      if (!buttonHeld(event)) engine.hoverCorner(current(), input(event));
    });
    el.addEventListener('pointermove', (event) => {
      if (engine.draggingCorner) {
        event.stopPropagation();
        // The button was let go without a pointerup reaching us (released outside the window, or
        // focus went elsewhere): that was the release
        if (event.pointerType === 'mouse' && !(event.buttons & 1)) return release(event);
      } else if (buttonHeld(event)) {
        // Still holding the button from a drag that has ended (the book was resized mid-drag, say):
        // that is not a hover, so don't lift a corner that would then follow the pointer
        return;
      }
      engine.moveCorner(current(), input(event));
    });
    el.addEventListener('pointerleave', () => engine.leaveCorner());
    el.addEventListener('pointerdown', (event) => {
      if (event.button > 0 || !engine.pressCorner(current(), input(event))) return;
      event.stopPropagation();
      el.setPointerCapture?.(event.pointerId);
    });
    el.addEventListener('pointerup', (event) => {
      if (!engine.draggingCorner) return;
      event.stopPropagation();
      release(event);
    });
    el.addEventListener('pointercancel', () => engine.cancelCorner());
    // Capture lost mid-drag: the pointerup may never come, so put the sheet back now
    el.addEventListener('lostpointercapture', () => engine.cancelCorner());
    el.addEventListener('dblclick', (event) => event.stopPropagation());
    sheet.append(el);
    return el;
  }

  // ── Page edges ───────────────────────────────────────────────

  /**
   * The edges of the pages stacked on either side of the open spread (see pageEdges): `before`
   * left of the book, `after` right of it (mirrored with the book when it reads right to left).
   * Each is as thick as the sheets on its side. Only to look at: the pointer goes through to the
   * surface, so a swipe that starts on one (they lie right against the page) turns a page.
   */
  const edges = {
    after: createEdge('after'),
    before: createEdge('before'),
  };

  /**
   * First and last page a stack holds, nearest the open spread first; null when it holds none.
   * Sheets in the air are on neither stack: a sheet leaves its stack as it lifts and joins the
   * other one only once it lands, so a stack never shows beside a side that has no page.
   */
  function edgeRange(side: 'after' | 'before'): null | [near: number, far: number] {
    // Every spread a sheet in the air turns from or to, and the one lying open (sheets of a riffle
    // not launched yet are still on their stack)
    const spreads = [engine.shown];
    const sheets = engine.riffle ? engine.riffle.sheets : engine.motion ? [engine.motion] : [];
    for (const sheet of sheets) spreads.push(sheet.from, sheet.to);
    // A spread with a page torn out: on that side lies the page showing in its place (the sheets
    // in between are gone), or nothing at all
    const torn = engine.torn;
    const pagesOf = (spread: number): [number, number] => {
      const [first, last] = layout.spreadOf(spread);
      if (!torn || torn.spread !== spread || !layout.double) return [first, last];
      if (torn.side === 'left') return [torn.page === null ? 1 : layout.spreadOf(torn.page)[0], last];
      return [first, torn.page === null ? total() : layout.spreadOf(torn.page)[1]];
    };
    const start = Math.min(...spreads.map((spread) => pagesOf(spread)[0]));
    const end = Math.max(...spreads.map((spread) => pagesOf(spread)[1]));
    if (side === 'after') return end < total() ? [end + 1, total()] : null;
    // Single mode shows one page: what has been read is out of sight, like the turned pages
    if (!layout.double) return null;
    return start > 1 ? [start - 1, 1] : null;
  }

  function createEdge(side: 'after' | 'before') {
    const el = div({
      display: 'none',
      pointerEvents: 'none',
      position: 'absolute',
      top: '0',
      zIndex: '1',
    });
    el.dataset.bookturnEdge = side;
    el.setAttribute('aria-hidden', 'true');
    // Anchored to the book's side, so only the outer edge moves as the stack grows or shrinks
    if (side === 'after') el.style.left = '100%';
    else el.style.right = '100%';
    sheet.append(el);
    return el;
  }

  /** Page width the stacks were last drawn for: a change means a resize or zoom, not a turn */
  let edgesDrawnAt = 0;
  /** How thick each stack is drawn, in px (tabs stand out past it) */
  const edgeWidth = { after: 0, before: 0 };

  function updateEdges(size: Size) {
    const shown = get('pageEdges');
    // Thickness changes with a turn are eased; with a resize or zoom (or reduced motion) the stack
    // keeps up with the pages at once
    const ease = !reducedMotion && size.width === edgesDrawnAt;
    for (const side of ['before', 'after'] as const) {
      const el = edges[side];
      const range = shown ? edgeRange(side) : null;
      if (!range) {
        setStyle(el, { display: 'none', width: '0px' });
        edgeWidth[side] = 0;
        continue;
      }
      // The whole book is so thick (one sheet each, up to a limit), shared out between the sides,
      // so a long book still shows how far in you are
      const sheets = Math.ceil((Math.abs(range[1] - range[0]) + 1) / 2);
      const allSheets = Math.max(Math.ceil(total() / 2), 1);
      const book = Math.min(size.width * EDGE_MAX, allSheets * size.width * EDGE_SHEET);
      const thickness = Math.max(2, (book * sheets) / allSheets);
      edgeWidth[side] = thickness;
      const outward = side === 'after' ? 'right' : 'left';
      // Fine lines, one per few sheets, and the stack darkening a little towards the book where it
      // is tucked under the cover's shadow. Both faint: the edges are the colour of the pages
      const lines = Math.max(1.5, Math.min(3, thickness / sheets));
      setStyle(el, {
        background:
          `repeating-linear-gradient(to ${outward}, rgba(0, 0, 0, 0.05) 0 1px, transparent 1px ${lines}px), ` +
          `linear-gradient(to ${outward}, rgba(0, 0, 0, 0.07), rgba(0, 0, 0, 0) 60%), ${paper.backColor}`,
        borderRadius: side === 'after' ? '0 2px 2px 0' : '2px 0 0 2px',
        boxShadow: `${side === 'after' ? 1 : -1}px 1px 2px rgba(0, 0, 0, 0.3)`,
        display: '',
        height: `${size.height}px`,
        transition: ease ? 'width 300ms ease' : 'none',
        width: `${thickness}px`,
      });
    }
    edgesDrawnAt = size.width;
  }

  // ── Bookmarks ────────────────────────────────────────────────

  /** Report a change made in the book, and show it */
  function bookmarksChanged() {
    if (destroyed) return;
    options.onBookmarksChange?.(bookmarks.map((mark) => ({ ...mark })));
    for (const listener of listeners) listener();
    // Tabs take room: the first or the last one changes the page size
    applySize();
    scheduleRender();
  }

  /** The page an action applies to when none is given: the one shown, or the first of the two */
  const currentPage = () => {
    const [start, end] = layout.spreadOf(page);
    return start === 1 && end === 1 ? 1 : start;
  };

  function toggleBookmark(target = currentPage(), bookmark: Omit<Bookmark, 'page'> = {}) {
    const number = clamp(Math.trunc(target) || 1, 1, Math.max(total(), 1));
    bookmarks = bookmarks.some((mark) => mark.page === number)
      ? bookmarks.filter((mark) => mark.page !== number)
      : [...bookmarks, { ...bookmark, page: number }];
    bookmarksChanged();
  }

  interface TabView {
    /** Where it was last put (book coordinates), for the field that renames it */
    box: null | { inner: number; side: 'left' | 'right'; width: number; x: number; y: number };
    color: string;
    cross: HTMLElement;
    /** How much of it lies over its page as see-through film (0 in the stack) */
    film: number;
    el: HTMLButtonElement;
    /**
     * The part of it folded over with its turning sheet (a copy: the tab itself stays where it was
     * stuck, cut along the fold), made when first needed
     */
    flap: HTMLElement | null;
    /** Going over with a turning sheet */
    carried: boolean;
    /** Where it lands, once it is all the way over */
    landing: null | { box: { inner: number; width: number; x: number; y: number }; open: boolean; side: 'left' | 'right' };
    text: HTMLElement;
  }
  const tabs = new Map<number, TabView>();
  /** The tab being renamed, and the field over it */
  let renaming: null | { field: HTMLInputElement; page: number } = null;
  /** Where a new tab would go, beside each open page, shown while the pointer is there (editBookmarks) */
  const tabSlots = new Map<'left' | 'right', { band: HTMLElement; ghost: HTMLButtonElement }>();
  /** Reader can add and remove tabs right now */
  let editing = false;
  /** A touch held on a tab, to take it off */
  let tabHeld = 0;
  /** The click that ends a hold (which took a tab off) must not also go to the page */
  let swallowClick = false;

  function tabButton() {
    const el = document.createElement('button');
    el.type = 'button';
    setStyle(el, {
      alignItems: 'center',
      appearance: 'none',
      border: '0',
      color: 'rgba(0, 0, 0, 0.75)',
      cursor: 'pointer',
      display: 'flex',
      justifyContent: 'center',
      margin: '0',
      padding: '0',
      position: 'absolute',
      transition: TAB_TRANSITION,
    });
    // A tab is not the page: pressing it does not start a turn, nor does a double click zoom
    el.addEventListener('pointerdown', (event) => event.stopPropagation());
    el.addEventListener('dblclick', (event) => event.stopPropagation());
    return el;
  }

  /** What a bookmark control is called, for a page (see bookmarkLabels) */
  function bookmarkLabel(kind: 'add' | 'rename', number: number) {
    return (options.bookmarkLabels?.[kind] ?? BOOKMARK_LABELS[kind])(get('pageLabel')(number));
  }

  function createTab(number: number) {
    const el = tabButton();
    el.dataset.bookturnTab = String(number);
    const text = div({ overflow: 'hidden', padding: '0 3px', pointerEvents: 'none', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
    // The ×, shown on a tab the pointer is on, while the reader can take tabs off: a badge on its
    // outer top corner, clear of the text
    const cross = div({
      alignItems: 'center',
      background: 'rgba(28, 28, 28, 0.88)',
      borderRadius: '50%',
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.3)',
      color: '#fff',
      display: 'flex',
      font: '500 12px/1 system-ui, sans-serif',
      height: '16px',
      justifyContent: 'center',
      opacity: '0',
      pointerEvents: 'none',
      position: 'absolute',
      top: '-6px',
      transition: 'opacity 150ms ease',
      width: '16px',
    });
    cross.textContent = '×';
    cross.setAttribute('aria-hidden', 'true');
    el.append(text, cross);
    const remove = () => toggleBookmark(number);
    /** Out of sight (turning, gone with its page): it does nothing until it is back */
    const hidden = () => el.style.opacity === '0';
    /** How the last press on it came: a tap on the tab of an open page renames it (touch) */
    let pressedBy = 'mouse';
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      if (hidden()) return;
      // Touch has no double click (and no pointing at): tapping the tab of a page that is already
      // open, which would go nowhere, names it instead
      if (editing && pressedBy !== 'mouse' && event.detail > 0 && el.dataset.placed === 'open') {
        startRename(number);
        return;
      }
      setPage(number);
    });
    // The ×: its own target, so keyboard activation (no pointer) and clicks on the part of it past
    // the tab's edge both do the right thing
    cross.addEventListener('click', (event) => {
      event.stopPropagation();
      if (editing && !hidden()) remove();
    });
    el.addEventListener('dblclick', () => editing && !hidden() && startRename(number));
    el.addEventListener('keydown', (event) => {
      if (!editing || hidden()) return;
      if (event.key === 'F2') {
        event.preventDefault();
        event.stopPropagation();
        startRename(number);
        return;
      }
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      event.preventDefault();
      event.stopPropagation();
      remove();
      surface.focus({ preventScroll: true });
    });
    const showCross = (on: boolean) => {
      const visible = on && editing && !hidden();
      cross.style.opacity = visible ? '1' : '0';
      cross.style.pointerEvents = visible ? 'auto' : 'none';
    };
    el.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && showCross(true));
    el.addEventListener('pointerleave', () => showCross(false));
    // Focused from the keyboard: Delete takes it off, so show the ×
    el.addEventListener('focus', () => el.matches(':focus-visible') && showCross(true));
    el.addEventListener('blur', () => showCross(false));
    // Touch: hold to take it off
    let start: null | { x: number; y: number } = null;
    const release = () => {
      clearTimeout(tabHeld);
      start = null;
    };
    el.addEventListener('pointerdown', (event) => {
      pressedBy = event.pointerType;
      // A click swallowed after a hold may never have come (a long press makes no click)
      swallowClick = false;
      if (!editing || event.pointerType === 'mouse' || hidden()) return;
      start = { x: event.clientX, y: event.clientY };
      clearTimeout(tabHeld);
      tabHeld = window.setTimeout(() => {
        start = null;
        // The click that may end this press (on whatever now lies under the finger) does nothing.
        // Only that one: the tab is gone, so the press may end elsewhere, or with no click at all
        swallowClick = true;
        const done = () => window.setTimeout(() => (swallowClick = false));
        window.addEventListener('pointerup', done, { capture: true, once: true });
        window.addEventListener('pointercancel', done, { capture: true, once: true });
        remove();
      }, 500);
    });
    el.addEventListener('pointermove', (event) => {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) release();
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    sheet.append(el);
    return { box: null, color: '', cross, el, film: 0, carried: false, flap: null, landing: null, text };
  }

  /**
   * Rename a tab in place: the tab itself takes the typing, growing in over the page as the name
   * gets longer (a tab is too narrow to type in). Enter or leaving it keeps the name; Escape keeps
   * the old one; an empty name goes back to the page label.
   */
  function startRename(number: number) {
    const view = tabs.get(number);
    const mark = bookmarks.find((item) => item.page === number);
    if (!view?.box || !mark || !editing) return;
    finishRename(true);
    const field = document.createElement('input');
    field.type = 'text';
    field.value = mark.label ?? '';
    field.placeholder = get('pageLabel')(number);
    field.spellcheck = false;
    field.setAttribute('aria-label', bookmarkLabel('rename', number));
    field.dataset.bookturnTabName = String(number);
    setStyle(field, {
      appearance: 'none',
      border: '0',
      boxSizing: 'border-box',
      caretColor: 'rgba(0, 0, 0, 0.75)',
      color: 'rgba(0, 0, 0, 0.75)',
      font: view.text.style.font,
      margin: '0',
      outline: 'none',
      padding: '0 6px',
      position: 'absolute',
      textAlign: 'center',
      // The book is not selectable; the name being typed must be
      userSelect: 'text',
      webkitUserSelect: 'text',
      zIndex: '36',
    });
    renaming = { field, page: number };
    // The field takes the tab's place
    view.el.style.visibility = 'hidden';
    view.cross.style.opacity = '0';
    placeRename();
    const stop = (event: Event) => event.stopPropagation();
    // Typing is not reading: keys stay in the field, presses do not turn or zoom
    field.addEventListener('pointerdown', stop);
    field.addEventListener('dblclick', stop);
    field.addEventListener('click', stop);
    field.addEventListener('input', placeRename);
    field.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter') finishRename(true, true);
      else if (event.key === 'Escape') finishRename(false, true);
    });
    field.addEventListener('blur', () => finishRename(true));
    sheet.append(field);
    field.focus({ preventScroll: true });
    field.select();
  }

  /** For sizing the rename field to its text */
  let textMeasure: CanvasRenderingContext2D | null = null;

  /** Put the rename field over its tab, as the tab is now, as long as the name needs */
  function placeRename() {
    if (!renaming) return;
    const view = tabs.get(renaming.page);
    const box = view?.box;
    if (!view || !box) return;
    const { field } = renaming;
    textMeasure ??= document.createElement('canvas').getContext('2d');
    let textWidth = 0;
    if (textMeasure) {
      textMeasure.font = field.style.font;
      textWidth = textMeasure.measureText(field.value || field.placeholder).width;
    }
    /** The part of the tab that is not film: it stands out past the stack (or comes from under it) */
    const solid = box.width - view.film;
    // At least the whole tab, longer as the name needs
    const wide = Math.round(Math.max(box.width, Math.min(textWidth + 18, (engine.size?.width ?? 400) * 0.6)));
    // From the tab's outer end, in over the page
    const outer = box.side === 'left' ? box.x : box.x + box.width;
    // The field is mirrored back in an 'rtl' book, so its own sides are the other way round
    const onScreen = rtl() ? (box.side === 'left' ? 'right' : 'left') : box.side;
    const film = `color-mix(in srgb, ${view.color} 55%, transparent)`;
    const over = Math.max(0, wide - solid);
    setStyle(field, {
      // Like the tab: see-through film where it lies over the page, the colour where it stands out
      background: `linear-gradient(to ${onScreen}, ${film} ${over}px, ${view.color} ${over}px)`,
      borderRadius: onScreen === 'left' ? '3px 0 0 3px' : '0 3px 3px 0',
      // A line under the text, the only sign it is being written on
      boxShadow: `inset 0 -1.5px 0 rgba(0, 0, 0, 0.3), ${onScreen === 'left' ? -1 : 1}px 1px 3px rgba(0, 0, 0, 0.28)`,
      height: view.el.style.height,
      left: `${box.side === 'left' ? outer : outer - wide}px`,
      top: `${box.y}px`,
      transform: rtl() ? 'scaleX(-1)' : '',
      width: `${wide}px`,
    });
  }

  /** Close the rename field, keeping what was typed (or not); back to the tab when asked */
  function finishRename(keep: boolean, refocus = false) {
    const current = renaming;
    if (!current) return;
    renaming = null;
    current.field.remove();
    const view = tabs.get(current.page);
    if (view) view.el.style.visibility = '';
    const index = bookmarks.findIndex((item) => item.page === current.page);
    if (keep && index >= 0) {
      const name = current.field.value.trim();
      const before = bookmarks[index]!;
      if (name !== (before.label ?? '')) {
        const { label: _old, ...rest } = before;
        bookmarks = bookmarks.map((item, at) => (at === index ? (name ? { ...rest, label: name } : rest) : item));
        bookmarksChanged();
      }
    }
    if (refocus) tabs.get(current.page)?.el.focus({ preventScroll: true });
  }

  function createTabSlot(side: 'left' | 'right') {
    // The band along the fore-edge: pointing anywhere on it shows the tab to come
    const band = div({ position: 'absolute', zIndex: '35' });
    band.dataset.bookturnTabSlot = side;
    const ghost = tabButton();
    setStyle(ghost, { fontSize: '15px', opacity: '0', pointerEvents: 'none' });
    ghost.textContent = '+';
    const show = (on: boolean) => {
      ghost.style.opacity = on ? '0.7' : '0';
      // Hidden, it does not keep the page under it from being pressed
      ghost.style.pointerEvents = on ? '' : 'none';
    };
    band.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && show(true));
    band.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && show(false));
    // Touch can't point: a tap on the fore-edge shows the tab to come, a tap on it sticks it on
    let shownFor = 0;
    band.addEventListener('click', (event) => {
      if (event.target !== band) return;
      event.stopPropagation();
      show(true);
      clearTimeout(shownFor);
      shownFor = window.setTimeout(() => !ghost.matches(':hover, :focus') && show(false), 4000);
    });
    ghost.addEventListener('focus', () => show(true));
    ghost.addEventListener('blur', () => show(false));
    ghost.addEventListener('click', (event) => {
      event.stopPropagation();
      const number = Number(band.dataset.page);
      show(false);
      if (!number || bookmarks.some((mark) => mark.page === number)) return;
      // The tab to come goes away with this: from the keyboard, carry on from the new tab
      const focused = activeIn(ghost) === ghost;
      // Named after its page for now; a double click renames it
      toggleBookmark(number);
      if (focused) queueMicrotask(() => (tabs.get(number)?.el ?? surface).focus({ preventScroll: true }));
    });
    band.append(ghost);
    sheet.append(band);
    return { band, ghost };
  }

  /**
   * The pages lying open now, and those gone with a sheet just torn out of that side (they come
   * back when the book turns again, see Torn)
   */
  function openPages() {
    const sides = { ...layout.sidesOf(engine.shown) };
    const torn = engine.torn;
    let gone: [number, number] | null = null;
    if (torn && layout.double && torn.spread === engine.shown) {
      const original = sides[torn.side];
      if (original !== null) {
        gone =
          torn.side === 'right'
            ? [original, torn.page === null ? total() : torn.page - 1]
            : [torn.page === null ? 1 : torn.page + 1, original];
      }
      sides[torn.side] = torn.page;
    }
    return { gone, sides };
  }

  function updateBookmarks(size: Size, zoomed: boolean, turning: Turning[]) {
    const { height, width } = size;
    const label = (mark: Bookmark) => mark.label ?? get('pageLabel')(mark.page);
    // While pages turn, tabs stay where they were (those stuck on an open page are lifted off);
    // they move across once the book has settled
    const settled = !engine.busy;
    editing = get('editBookmarks') && !zoomed;
    const reach = Math.max(20, width * TAB_REACH);
    /** How much of a tab is stuck on an open page */
    const overlap = Math.round(reach * 0.4);
    const list = bookmarks.filter((mark) => mark.page <= total());
    // One lane per tab, plus one for the tab to come while the reader can add one, between 8% and
    // 95% of the page's height. Too many to fit: the lanes close up (then the tabs get thinner,
    // then they overlap, each still showing its top edge) rather than run off the page
    const first = height * 0.08;
    const lanes = list.length + (editing ? 1 : 0);
    const natural = Math.max(22, height * 0.055);
    const step = Math.min(natural + 6, (height * 0.95 - first) / Math.max(lanes, 1));
    const tall = Math.max(Math.min(natural, 16), Math.min(natural, step - 2));
    const { gone, sides } = openPages();
    const open = [sides.left, sides.right].filter((number): number is number => number !== null);
    const [start, end] = layout.spreadOf(engine.shown);
    const low = open.length ? Math.min(...open) : start;
    const high = open.length ? Math.max(...open) : end;
    /** Where a page is: open on its side of the spine, in the stack on one side, or out of sight */
    const placeOf = (number: number): null | { open: boolean; side: 'left' | 'right' } => {
      if (gone && number >= gone[0] && number <= gone[1]) return null;
      if (layout.double && number === sides.left) return { open: true, side: 'left' };
      if (number === sides.right) return { open: true, side: 'right' };
      if (number > high) return { open: false, side: 'right' };
      // In single-page mode the pages before are out of sight
      return number < low && layout.double ? { open: false, side: 'left' } : null;
    };
    /**
     * A tab's box: out past a side's stack by `reach`; on an open page it also runs in over the
     * page's edge (stuck on it), otherwise it comes out from under the stack
     */
    const boxOf = (side: 'left' | 'right', lane: number, onPage: boolean) => {
      const key = side === 'left' ? 'before' : 'after';
      const stack = edgeWidth[key];
      const inner = stack + (onPage ? overlap : 0);
      const span = inner + reach;
      return {
        inner,
        width: span,
        x: side === 'left' ? -stack - reach : 2 * width - (onPage ? overlap : 0),
        y: first + lane * step,
      };
    };
    // (Thinner tabs keep their text size while it fits)
    const font = `500 ${Math.round(Math.min(11, natural * 0.42, tall * 0.7))}px/1 system-ui, sans-serif`;
    /** Paint a tab (or the tab to come) for its side and place */
    const paint = (el: HTMLElement, color: string, side: 'left' | 'right', box: ReturnType<typeof boxOf>, onPage: boolean) => {
      const outward = side === 'left' ? 'left' : 'right';
      // The part on the page is see-through film, like a sticky index tab
      const film = `color-mix(in srgb, ${color} 55%, transparent)`;
      setStyle(el, {
        background: onPage
          ? `linear-gradient(to ${outward}, ${film} ${overlap}px, ${color} ${overlap}px)`
          : color,
        borderRadius: side === 'left' ? '3px 0 0 3px' : '0 3px 3px 0',
        boxShadow: onPage
          ? `${side === 'left' ? -1 : 1}px 1px 3px rgba(0, 0, 0, 0.28)`
          : `${side === 'left' ? -1 : 1}px 1px 2px rgba(0, 0, 0, 0.25)`,
        boxSizing: 'border-box',
        height: `${tall}px`,
        // The text sits on the part that stands out
        paddingLeft: side === 'right' ? `${box.inner}px` : '0px',
        paddingRight: side === 'left' ? `${box.inner}px` : '0px',
        width: `${box.width}px`,
      });
    };

    const waiting = !settled && turning.some((turn) => !turn.carry);
    /** Pages on a sheet that is turning, with the sheet */
    const riding = new Map<number, Turning>();
    for (const turn of turning) {
      if (turn.front !== null) riding.set(turn.front, turn);
      if (turn.back !== null) riding.set(turn.back, turn);
    }
    const square = (box: { width: number; x: number; y: number }): Point[] => [
      { x: box.x, y: box.y },
      { x: box.x + box.width, y: box.y },
      { x: box.x + box.width, y: box.y + tall },
      { x: box.x, y: box.y + tall },
    ];
    const clipOf = (points: Point[], box: { x: number; y: number }) =>
      points.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${points.map((q) => `${q.x - box.x}px ${q.y - box.y}px`).join(', ')})`;
    /** Back to lying flat: whole, where it is put, no copy */
    const flatten = (view: TabView) => {
      view.carried = false;
      view.landing = null;
      setStyle(view.el, { clipPath: '', transform: '', transformOrigin: '', transition: TAB_TRANSITION, visibility: '' });
      if (view.flap) view.flap.style.display = 'none';
    };
    /**
     * A tab on a turning sheet. It stays where it was stuck, and the part past the fold (all of it,
     * for a board past upright) shows on the other side of the spine, the way it will lie once
     * the sheet is over: the copy is drawn there and carried back by the sheet's motion, so the
     * name reads right all the way over.
     */
    const carry = (view: TabView, mark: Bookmark, lane: number, turn: Turning) => {
      const from = view.box!;
      const side = turn.side === 'left' ? 'right' : 'left';
      // Where it lands: the page on the sheet's back lies open there, its front goes into the stack
      const open = layout.double && mark.page === turn.back;
      const lands = boxOf(side, lane, open);
      view.carried = true;
      const color = view.color || (mark.color ?? tabColor(mark.page));
      const flap = view.flap ?? div({ alignItems: 'center', display: 'flex', justifyContent: 'center', pointerEvents: 'none', position: 'absolute' });
      if (!view.flap) {
        flap.setAttribute('aria-hidden', 'true');
        flap.dataset.bookturnTabFlap = String(mark.page);
        flap.append(div({ overflow: 'hidden', padding: '0 3px', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }));
        view.flap = flap;
        sheet.append(flap);
      }
      const text = flap.firstElementChild as HTMLElement;
      if (text.textContent !== view.text.textContent) text.textContent = view.text.textContent;
      setStyle(text, { color: 'rgba(0, 0, 0, 0.75)', font, transform: rtl() ? 'scaleX(-1)' : undefined });
      paint(flap, color, side, lands, open);
      // Out of reach while it moves; a sheet torn out fades as it falls, its tabs with it
      const fade = turn.opacity === undefined ? '1' : String(turn.opacity);
      setStyle(view.el, { opacity: fade, pointerEvents: 'none', transition: turn.carry ? 'none' : TAB_TRANSITION });
      flap.style.opacity = fade;
      /** A torn-out sheet's own motion, before anything else (book coordinates) */
      const carried = turn.carry ? `matrix(${turn.carry.join(', ')}) ` : '';
      setStyle(view.cross, { opacity: '0', pointerEvents: 'none' });

      if (turn.hinge) {
        // A board: the tab turns with it about the spine, its own face while that faces the viewer
        const { angle, perspective, toward } = turn.hinge;
        const upright = angle < Math.PI / 2;
        view.landing = upright ? null : { box: lands, open, side };
        const about = (box: { x: number; y: number }) => `${width - box.x}px ${height / 2 - box.y}px`;
        setStyle(view.el, {
          clipPath: '',
          transform: `perspective(${perspective}px) rotateY(${toward * angle}rad)`,
          transformOrigin: about(from),
          visibility: upright ? '' : 'hidden',
        });
        setStyle(flap, {
          clipPath: '',
          display: upright ? 'none' : 'flex',
          left: `${lands.x}px`,
          top: `${lands.y}px`,
          transform: `perspective(${perspective}px) rotateY(${-toward * (Math.PI - angle)}rad)`,
          transformOrigin: about(lands),
          zIndex: String(turn.flapZ + 2),
        });
        return;
      }

      // Paper: cut along the fold; what is past it is reflected across the fold
      const { mid, n } = turn.fold!;
      const past = (q: Point) => (q.x - mid.x) * n.x + (q.y - mid.y) * n.y;
      const flat = clipPolygon(square(from), (q) => -past(q));
      // (A torn-out sheet lands nowhere)
      view.landing = flat.length < 3 && !turn.carry ? { box: lands, open, side } : null;
      setStyle(view.el, {
        clipPath: clipOf(flat, from),
        transform: carried,
        // About the book's origin, so the sheet's motion applies in book coordinates
        transformOrigin: carried ? `${-from.x}px ${-from.y}px` : '',
        visibility: flat.length < 3 ? 'hidden' : '',
      });
      // The copy lies where it lands (mirrored across the spine from where it was); reflecting it
      // back across the spine and then across the fold puts it on the flap, the right way round
      const over = clipPolygon(square(lands), (q) => past({ x: 2 * width - q.x, y: q.y }));
      const k = mid.x * n.x + mid.y * n.y;
      const l11 = 1 - 2 * n.x * n.x;
      const l12 = -2 * n.x * n.y;
      const l22 = 1 - 2 * n.y * n.y;
      setStyle(flap, {
        clipPath: clipOf(over, lands),
        display: over.length < 3 ? 'none' : 'flex',
        left: '0px',
        top: '0px',
        transform:
          carried +
          `matrix(${-l11}, ${-l12}, ${l12}, ${l22}, ${2 * width * l11 + 2 * k * n.x}, ${2 * width * l12 + 2 * k * n.y}) ` +
          `translate(${lands.x}px, ${lands.y}px)`,
        transformOrigin: '0 0',
        zIndex: String(turn.flapZ + 2),
      });
    };

    // This runs every frame of a turn, for every tab: no searching the list once per tab
    const marked = new Set(list.map((mark) => mark.page));
    for (const [number, view] of tabs) {
      if (marked.has(number)) continue;
      if (renaming?.page === number) finishRename(false);
      view.el.remove();
      view.flap?.remove();
      tabs.delete(number);
    }
    list.forEach((mark, lane) => {
      const view = tabs.get(mark.page) ?? createTab(mark.page);
      tabs.set(mark.page, view);
      let place = placeOf(mark.page);
      const shown = (on: boolean) => {
        view.el.style.opacity = on ? '1' : '0';
        view.el.style.pointerEvents = on ? '' : 'none';
        view.el.tabIndex = on ? 0 : -1;
        if (on) view.el.removeAttribute('aria-hidden');
        else view.el.setAttribute('aria-hidden', 'true');
        if (!on) {
          setStyle(view.cross, { opacity: '0', pointerEvents: 'none' });
          // Focus can't stay on something out of sight (and hidden from assistive technology)
          if (activeIn(view.el) === view.el) surface.focus({ preventScroll: true });
        }
      };
      // Only when it changed: setting text replaces it, and with many tabs that is a relayout of
      // every one of them on every frame of a turn
      const name = label(mark);
      if (view.el.title !== name) {
        view.el.setAttribute('aria-label', name);
        view.el.title = name;
        view.text.textContent = name;
      }
      // On a sheet that is turning (or being torn out): it goes with it
      const ride = riding.get(mark.page);
      if (ride && view.box && view.el.style.opacity !== '0') {
        carry(view, mark, lane, ride);
        return;
      }
      // Gone with its page (torn out), or out of sight; it comes back with the page
      if (!place) {
        if (view.carried) flatten(view);
        if (renaming?.page === mark.page) finishRename(true);
        shown(false);
        return;
      }
      // Left showing by a sheet torn out (still falling): open where it lies
      const bared = turning.find((turn) => turn.carry && turn.reveals === mark.page);
      if (bared) place = { open: true, side: bared.side };
      if (view.carried) {
        // Its sheet has stopped turning: over, it lies where it landed (until the book settles,
        // as the others wait); back where it was, it lies there again
        const landed = view.landing;
        flatten(view);
        if (waiting) {
          if (!landed) {
            shown(true);
            return;
          }
          place = { open: landed.open, side: landed.side };
        }
      } else if (waiting && view.el.dataset.placed) {
        // While pages turn, the others wait where they are (the spread on show changes as the
        // sheets of a riffle land). A sheet torn out changes the book at once: they follow
        return;
      }
      view.el.dataset.placed = place.open ? 'open' : 'stack';
      const box = boxOf(place.side, lane, place.open);
      const color = mark.color ?? tabColor(mark.page);
      // Mirrored back in an 'rtl' book, like the pages
      setStyle(view.text, { font, transform: rtl() ? 'scaleX(-1)' : undefined });
      setStyle(view.cross, place.side === 'left' ? { left: '-6px', right: '' } : { left: '', right: '-6px' });
      paint(view.el, color, place.side, box, place.open);
      view.box = { ...box, side: place.side };
      view.color = color;
      view.film = place.open ? overlap : 0;
      setStyle(view.el, {
        display: 'flex',
        left: `${box.x}px`,
        top: `${box.y}px`,
        // Stuck on an open page: over it (under a sheet turning over it). In the stack: under it
        zIndex: place.open ? '35' : '-1',
      });
      shown(true);
    });

    // Editing off (or zoomed in): no × left showing, no name being typed. A turn closes the name
    // being typed too, keeping it: its tab is on the move
    if (!editing) for (const view of tabs.values()) setStyle(view.cross, { opacity: '0', pointerEvents: 'none' });
    if (renaming && (!editing || !settled)) finishRename(true);
    placeRename();

    // The tab to come, beside each open page without one, in the next free lane (while there is
    // room). Pointing anywhere along the fore-edge below the tabs shows it
    const lane = list.length;
    for (const side of ['left', 'right'] as const) {
      const number = side === 'left' && !layout.double ? null : sides[side];
      const box = boxOf(side, lane, true);
      const free =
        editing &&
        settled &&
        number !== null &&
        !marked.has(number) &&
        box.y + tall <= height * 0.95 + 1;
      const slot = tabSlots.get(side) ?? (free ? createTabSlot(side) : null);
      if (!slot) continue;
      tabSlots.set(side, slot);
      if (!free) {
        slot.band.style.display = 'none';
        continue;
      }
      slot.band.dataset.page = String(number);
      slot.ghost.setAttribute('aria-label', bookmarkLabel('add', number!));
      slot.ghost.title = slot.ghost.getAttribute('aria-label')!;
      // The band lies past the stack; the tab to come reaches in from it over the page
      const outside = side === 'left' ? box.x : box.x + box.inner;
      setStyle(slot.band, {
        display: '',
        height: `${height - box.y}px`,
        left: `${outside}px`,
        top: `${box.y}px`,
        width: `${reach}px`,
      });
      paint(slot.ghost, tabColor(number!), side, box, true);
      setStyle(slot.ghost, {
        display: 'flex',
        left: side === 'left' ? '0' : `${-box.inner}px`,
        top: '0',
      });
    }
  }

  // ── Built-in buttons ─────────────────────────────────────────

  /** The buttons each side (navButtons), made when first wanted */
  type NavButton = {
    el: HTMLButtonElement;
    /** Holds what the button shows: mirrored in an 'rtl' book, hidden from screen readers */
    icon: HTMLElement;
    /** What `icon` holds: a navIcons entry, or null for the chevron */
    shown: Node | null | string | undefined;
  };
  let nav: null | { next: NavButton; prev: NavButton } = null;

  function navButton(direction: 'next' | 'prev'): NavButton {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.bookturnNav = direction;
    const icon = document.createElement('span');
    icon.dataset.bookturnNavIcon = '';
    icon.setAttribute('aria-hidden', 'true');
    el.append(icon);
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      if (direction === 'next') next();
      else prev();
    });
    // A button, not the page: pressing it does not start a turn by hand, a double click doesn't zoom
    el.addEventListener('pointerdown', (event) => event.stopPropagation());
    el.addEventListener('dblclick', (event) => event.stopPropagation());
    surface.append(el);
    return { el, icon, shown: undefined };
  }

  /** Put the navIcons entry (or the chevron) in a button, if it doesn't hold it already */
  function showNavIcon(button: NavButton, direction: 'next' | 'prev') {
    const wanted = options.navIcons?.[direction] ?? null;
    if (button.shown === wanted) return;
    button.shown = wanted;
    // A node shown before is taken out, so it is the owner's to use again
    if (wanted === null) button.icon.innerHTML = chevron(NAV_CHEVRONS[direction]);
    else showContent(button.icon, wanted);
  }

  /** Content given as an option: HTML, or a node, which is moved in (a fragment is copied) */
  function showContent(el: HTMLElement, content: Node | string) {
    if (typeof content === 'string') el.innerHTML = content;
    else el.replaceChildren(content.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? content.cloneNode(true) : content);
  }

  function removeNav() {
    if (!nav) return;
    for (const button of [nav.prev, nav.next]) {
      // Custom content goes back to its owner, out of the detached button
      button.icon.replaceChildren();
      button.el.remove();
    }
    nav = null;
  }

  function updateNav(zoomed: boolean) {
    if (!get('navButtons')) {
      removeNav();
      return;
    }
    addStyle(surface, 'nav', NAV_CSS);
    nav ??= { next: navButton('next'), prev: navButton('prev') };
    const { canNext, canPrev } = state();
    const labels = { ...NAV_LABELS, ...options.navLabels };
    for (const direction of ['prev', 'next'] as const) {
      const button = nav[direction];
      const { el } = button;
      const can = direction === 'next' ? canNext : canPrev;
      // A button that goes dead under the keyboard hands focus back to the book
      if (!can && activeIn(el) === el) surface.focus({ preventScroll: true });
      el.disabled = !can;
      el.setAttribute('aria-label', labels[direction]);
      el.title = labels[direction];
      // On goes the way the book reads: right, or left in an 'rtl' book
      el.dataset.side = (direction === 'next') !== rtl() ? 'right' : 'left';
      el.toggleAttribute('data-zoomed', zoomed);
      el.tabIndex = zoomed ? -1 : 0;
      showNavIcon(button, direction);
      // Drawn for left to right: turned round with the book, so they still point outwards
      button.icon.toggleAttribute('data-mirrored', rtl());
    }
  }

  // ── Slider ───────────────────────────────────────────────────

  /** The slider under the book (see `slider`), made when first wanted */
  let slider: null | Record<'el' | 'fill' | 'thumb' | 'tip', HTMLElement> = null;
  /** What the thumb holds: the sliderThumb given, or null for the dot */
  let thumbShown: Node | null | string = null;
  /** What the tip was last drawn for (the spread and its text), so sliderTip is asked once per spread */
  let tipShown: null | { at: string; by: FlipbookOptions['sliderTip'] } = null;
  /** The tip's content can change size by itself (an image loads): keep it centred */
  const tipObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => scheduleRender()) : null;
  /**
   * The pointer dragging it, how far along it is (0 to 1, the way the book reads), the spread that
   * comes to and the page the drag began on. The thumb stays under the pointer all the way and goes
   * to its spread's place once let go. The book follows once it is `live`: a finger may only be
   * about to scroll the page, so it has to move along first
   */
  let sliding: null | { from: number; index: number; live: boolean; pointer: number; share: number; x: number } = null;

  // Its steps are the spreads, counted from 0
  function spreadIndex(number: number) {
    const start = layout.spreadOf(number)[0];
    if (!layout.double) return start - 1;
    return layout.cover ? Math.floor(start / 2) : (start - 1) / 2;
  }
  function spreadAt(index: number) {
    if (!layout.double) return index + 1;
    return layout.cover ? Math.max(index * 2, 1) : index * 2 + 1;
  }

  function createSlider() {
    const el = div();
    el.dataset.bookturnSlider = '';
    el.tabIndex = 0;
    el.setAttribute('role', 'slider');
    const part = (name: string) => {
      const child = div();
      child.setAttribute(`data-bookturn-slider-${name}`, '');
      el.append(child);
      return child;
    };
    part('track');
    const parts = { el, fill: part('fill'), thumb: part('thumb'), tip: part('tip') };

    const shareUnder = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const along = clamp((event.clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
      return rtl() ? 1 - along : along;
    };
    /** Take the book to where the pointer is */
    const slide = (event: PointerEvent) => {
      const share = shareUnder(event);
      const index = Math.round(share * spreadIndex(total()));
      Object.assign(sliding!, { index, share });
      // Not when it is one of the pages already open
      if (sliding!.live && spreadIndex(page) !== index) setPage(spreadAt(index));
      scheduleRender();
    };
    const mine = (event: PointerEvent) => sliding?.pointer === event.pointerId;
    el.addEventListener('pointerdown', (event) => {
      if (event.button > 0 || !event.isPrimary) return;
      sliding = { from: page, index: 0, live: event.pointerType !== 'touch', pointer: event.pointerId, share: 0, x: event.clientX };
      el.setPointerCapture?.(event.pointerId);
      slide(event);
    });
    el.addEventListener('pointermove', (event) => {
      if (!mine(event)) return;
      // The button was let go without a pointerup reaching us (a context menu took it)
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) return stopSliding();
      sliding!.live ||= Math.abs(event.clientX - sliding!.x) > 4;
      slide(event);
    });
    el.addEventListener('pointerup', (event) => {
      if (!mine(event)) return;
      sliding!.live = true;
      slide(event);
      stopSliding();
    });
    // The page scrolled instead (touch): back to where the drag began
    el.addEventListener('pointercancel', (event) => {
      if (!mine(event)) return;
      setPage(sliding!.from);
      stopSliding();
    });
    // The pointer was lost: stay here. Another finger on the slider comes and goes unheeded
    el.addEventListener('lostpointercapture', (event) => {
      if (mine(event)) stopSliding();
    });
    el.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const last = spreadIndex(total());
      const at = spreadIndex(page);
      const on = rtl() ? -1 : 1;
      const leap = Math.max(1, Math.round(last / 10));
      const to = {
        ArrowDown: at - 1,
        ArrowLeft: at - on,
        ArrowRight: at + on,
        ArrowUp: at + 1,
        End: last,
        Home: 0,
        PageDown: at - leap,
        PageUp: at + leap,
      }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const index = clamp(to, 0, last);
      if (index !== at) setPage(spreadAt(index));
    });
    root.append(el);
    tipObserver?.observe(parts.tip);
    return parts;
  }

  /** Put sliderThumb (or the dot) in the thumb, if it doesn't hold it already */
  function showThumb() {
    const wanted = options.sliderThumb ?? null;
    if (!slider || thumbShown === wanted) return;
    thumbShown = wanted;
    slider.thumb.toggleAttribute('data-custom', wanted !== null);
    if (wanted === null) slider.thumb.replaceChildren();
    else showContent(slider.thumb, wanted);
  }

  function removeSlider() {
    sliding = null;
    if (!slider) return;
    tipObserver?.disconnect();
    // Custom content goes back to its owner, out of the detached slider
    slider.thumb.replaceChildren();
    slider.tip.replaceChildren();
    slider.el.remove();
    slider = null;
    thumbShown = null;
    tipShown = null;
  }

  function stopSliding() {
    if (!sliding) return;
    sliding = null;
    scheduleRender();
  }

  /** Make room for the slider under the book, or give it back */
  function placeSlider() {
    surface.style.bottom = `${sliderRoom()}px`;
    // Its content changes at once, as the buttons' does (see setOptions)
    if (get('slider')) showThumb();
    else removeSlider();
  }

  function updateSlider(size: Size) {
    if (!get('slider')) return;
    addStyle(root, 'slider', SLIDER_CSS);
    slider ??= createSlider();
    showThumb();
    const { el, fill, thumb, tip } = slider;
    const last = spreadIndex(total());
    // As wide as the open book at actual size
    const open = (size.width * (layout.double ? 2 : 1)) / zoom;
    const width = Math.min(Math.max(Math.round(open), 160), view.width - 32);
    // Nowhere to go in a book of one spread
    setStyle(el, { display: last > 0 ? '' : 'none', width: `${width}px` });
    if (last <= 0) return;
    const index = Math.min(sliding?.index ?? spreadIndex(page), last);
    const text = get('spreadLabel')(layout.spreadOf(spreadAt(index)), total());
    el.setAttribute('aria-label', get('sliderLabel'));
    el.setAttribute('aria-valuemin', '1');
    el.setAttribute('aria-valuemax', String(last + 1));
    el.setAttribute('aria-valuenow', String(index + 1));
    el.setAttribute('aria-valuetext', text);
    const share = sliding?.share ?? index / last;
    const along = rtl() ? 1 - share : share;
    const x = along * width;
    el.toggleAttribute('data-sliding', !!sliding);
    // In percent: the glide to a new place (SLIDER_CSS) then leaves a resize alone
    setStyle(fill, { left: rtl() ? `${along * 100}%` : '0%', width: `${share * 100}%` });
    setStyle(thumb, { left: `${along * 100}%` });
    setStyle(tip, { display: sliding ? '' : 'none' });
    if (!sliding) return;
    const by = options.sliderTip;
    const spread = layout.spreadOf(spreadAt(index));
    // Not by the text alone: two spreads can have the same (a chapter's name)
    const at = `${spread.join()}/${total()}/${text}`;
    if (tipShown?.at !== at || tipShown.by !== by) {
      tipShown = { at, by };
      showContent(tip, by?.(spread, total()) ?? document.createTextNode(text));
    }
    // Kept inside the book's box at either end
    const half = tip.offsetWidth / 2;
    const beside = (view.width - width) / 2;
    setStyle(tip, { left: `${clamp(x, half - beside, Math.max(half - beside, width + beside - half))}px` });
  }

  function render() {
    queued = false;
    if (destroyed) return;
    // A page change reaches the URL once the book has settled: one entry for a whole riffle or a drag
    // of the slider, and none for a turn the reader takes back
    if (urlPending && !engine.busy && !sliding) {
      const kind = urlPending;
      urlPending = null;
      writeUrl(kind);
    }
    const size = pageSize();
    const zoomed = zoom > 1;
    setStyle(surface, {
      cursor: zoomed ? 'move' : get('swipe') ? 'grab' : undefined,
      touchAction: zoomed ? 'none' : 'pan-y',
    });
    surface.setAttribute('aria-label', get('label'));
    if (!size) {
      setStyle(zoomLayer, { height: '100%', transform: undefined, width: '100%' });
      book.style.display = 'none';
      return;
    }
    setStyle(zoomLayer, {
      height: `${view.height * zoom}px`,
      transform: `translate(${pan.x}px, ${pan.y}px)`,
      width: `${view.width * zoom}px`,
    });
    setStyle(book, {
      // Single mode hides the left half (sheets turning away); the stack on the right stays visible
      clipPath: layout.double
        ? undefined
        : `inset(-100vh -${Math.ceil(size.width * (EDGE_MAX + TAB_REACH)) + 24}px -100vh 0px)`,
      display: '',
      height: `${size.height}px`,
      transform: rtl() ? 'scaleX(-1)' : undefined,
      width: `${size.width * (layout.double ? 2 : 1)}px`,
    });
    const scene = engine.scene(preload);
    setStyle(sheet, {
      height: `${size.height}px`,
      transform: `translate3d(${scene.shift}px, 0, 0)`,
      width: `${size.width * 2}px`,
    });

    updateEdges(size);
    updateBookmarks(size, zoomed, scene.turning);
    updateNav(zoomed);
    updateSlider(size);

    // Pages: each keeps its element for as long as it is in the scene
    const seen = new Set<string>();
    for (const layer of scene.layers) {
      seen.add(layer.key);
      let view = layers.get(layer.key);
      if (view && view.number !== layer.number) {
        removeLayerView(view);
        view = undefined;
      }
      if (!view) {
        view = createLayerView(layer.number);
        layers.set(layer.key, view);
        sheet.prepend(view.el);
      }
      updateLayer(view, layer, size, engine.busy);
    }
    for (const [key, view] of layers) {
      if (seen.has(key)) continue;
      removeLayerView(view);
      layers.delete(key);
    }

    while (shades.length < scene.shades.length) shades.push(createShadeView());
    shades.forEach((view, index) => updateShade(view, scene.shades[index], size));
    while (marks.length < scene.marks.length) {
      const el = div({ ...OVERLAY, transformOrigin: '0 0' });
      sheet.append(el);
      marks.push(el);
    }
    marks.forEach((el, index) => updateMark(el, scene.marks[index]));
    crumpleView.update(scene.crumpled, size);

    // Corner hot zones: lift on hover, drag, tap to turn
    const list = get('corners') && !zoomed && animated() ? engine.corners() : [];
    for (const corner of list) {
      const existing = corners.get(corner.key);
      const el = existing?.el ?? createCornerView(corner.key);
      corners.set(corner.key, { corner, el });
      setStyle(el, {
        height: `${corner.size}px`,
        left: `${corner.x}px`,
        top: `${corner.y}px`,
        width: `${corner.size}px`,
      });
    }
    for (const [key, { el }] of corners) {
      if (list.some((corner) => corner.key === key)) continue;
      el.remove();
      corners.delete(key);
    }
    firstRender = false;
  }

  /** Drop every page element so the next render recreates them (pages or renderPage changed) */
  function resetLayers() {
    crumpleView.remove();
    for (const view of layers.values()) removeLayerView(view);
    layers.clear();
  }

  // ── Gestures ─────────────────────────────────────────────────

  const listening = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ) =>
    // Not passive: wheel, touch and key handlers call preventDefault
    surface.addEventListener(type, handler, { passive: false, signal: listening.signal });

  function input(event: PointerEvent): PointerInput {
    const x = rtl() ? mirrorX(event.clientX) : event.clientX;
    return { mouse: event.pointerType === 'mouse', x, y: event.clientY };
  }
  /** A mouse with its button down: whatever it does is a drag, never a hover */
  function buttonHeld(event: PointerEvent) {
    return event.pointerType === 'mouse' && event.buttons !== 0;
  }
  function isInteractive(event: Event) {
    const found = (event.target as Element | null)?.closest?.(INTERACTIVE);
    return !!found && found !== surface && surface.contains(found);
  }
  function isEditable(event: Event) {
    const target = event.target as HTMLElement | null;
    if (!target || target === surface) return false;
    return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
  }

  /** A trackpad swipe fires a burst of wheel events: one page per 600 ms */
  let lastWheelFlip = -Infinity;
  /**
   * - Ctrl + wheel (what browsers send for a trackpad pinch on Mac and Windows): zoom at the cursor
   * - Zoomed in: pan (a trackpad can go in any direction)
   * - Actual size: turn pages
   */
  on(
    'wheel',
    (event) => {
      if (event.ctrlKey) {
        if (!get('pinch')) return;
        event.preventDefault();
        const point = toView(event.clientX, event.clientY);
        zoomTo(zoom * Math.exp(-event.deltaY * 0.01), point.x, point.y);
        return;
      }
      if (zoom > 1) {
        event.preventDefault();
        pan = clampPan(pan.x - event.deltaX, pan.y - event.deltaY);
        scheduleRender();
        return;
      }
      if (!get('wheel')) return;
      event.preventDefault();
      if (Math.abs(event.deltaY) < 4) return;
      const now = performance.now();
      if (now - lastWheelFlip < 600) return;
      lastWheelFlip = now;
      if (event.deltaY > 0) next();
      else prev();
    },
  );

  /**
   * Pinch zoom uses touch events rather than pointer events: only calling preventDefault in a
   * touch event, and only once there are two fingers, blocks the browser's own page zoom while
   * leaving one-finger scrolling alone.
   */
  let pinching: null | { cx: number; cy: number; distance: number; zoom: number } = null;
  function measureTouches(touches: TouchList) {
    const [a, b] = [touches[0]!, touches[1]!];
    return {
      distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      middle: toView((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2),
    };
  }
  on(
    'touchstart',
    (event) => {
      // One of the two may be dragging the slider: that is no pinch
      if (!get('pinch') || event.touches.length !== 2 || sliding) return;
      event.preventDefault();
      // Second finger down: cancel one-finger panning, swiping and double-tap detection, and put
      // back a half-dragged sheet
      engine.cancelInteraction();
      panning = null;
      pageDragging = false;
      lastTap = null;
      const { distance, middle } = measureTouches(event.touches);
      pinching = { cx: (middle.x - pan.x) / zoom, cy: (middle.y - pan.y) / zoom, distance, zoom };
    },
  );
  on(
    'touchmove',
    (event) => {
      if (!pinching || event.touches.length !== 2) return;
      event.preventDefault();
      const { distance, middle } = measureTouches(event.touches);
      const target = clamp(pinching.zoom * (distance / pinching.distance), 1, Math.max(get('maxZoom'), 1));
      // The pinch centre moves too: keep what started under it under the fingers
      if (target !== zoom) options.onZoomChange?.(target);
      zoom = target;
      pan = clampPan(middle.x - pinching.cx * target, middle.y - pinching.cy * target);
      applySize();
      scheduleRender();
      notify();
    },
  );
  const onTouchEnd = (event: TouchEvent) => {
    if (!pinching || event.touches.length >= 2) return;
    pinching = null;
    if (zoom < 1.05) zoomTo(1);
  };
  on('touchend', onTouchEnd);
  on('touchcancel', onTouchEnd);

  /** Double-click: at actual size, zoom 2× at that point; zoomed in, back to actual size */
  function toggleZoomAt(clientX: number, clientY: number) {
    if (!get('doubleTap')) return;
    const point = toView(clientX, clientY);
    zoomTo(zoom > 1 ? 1 : 2, point.x, point.y);
  }
  /** Type of the last pointer pressed, so a dblclick can be told mouse from touch */
  let lastPointerType = '';
  /**
   * Mouse double-click. Touch double-taps are detected by hand: some browsers (Chrome on Android
   * when the page can't zoom) also send dblclick for touch, and handling both zooms in and
   * straight back out.
   */
  on('dblclick', (event) => {
    if (lastPointerType === 'touch' || isInteractive(event)) return;
    toggleZoomAt(event.clientX, event.clientY);
  });
  /** Touch double-tap: two taps within 300 ms and 30 px */
  let lastTap: null | { time: number; x: number; y: number } = null;
  function detectDoubleTap(event: PointerEvent, moved: number) {
    if (event.pointerType !== 'touch' || moved > 10 || isInteractive(event)) return;
    const now = Date.now();
    if (lastTap && now - lastTap.time < 300 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30) {
      lastTap = null;
      toggleZoomAt(event.clientX, event.clientY);
      return;
    }
    lastTap = { time: now, x: event.clientX, y: event.clientY };
  }

  on('keydown', (event) => {
    if (!get('keyboard') || event.ctrlKey || event.metaKey || event.altKey) return;
    // Typing in a field inside a page: the keys are the field's (caret moves, "-", "0")
    if (isEditable(event)) return;
    const actions: Record<string, () => void> = {
      '0': () => zoomTo(1),
      '+': zoomIn,
      '-': zoomOut,
      '=': zoomIn,
      ArrowLeft: rtl() ? next : prev,
      ArrowRight: rtl() ? prev : next,
      End: () => setPage(total()),
      Home: () => setPage(1),
      PageDown: next,
      PageUp: prev,
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  /** Zoomed in, one finger (or the mouse) pans */
  let panning: null | { panX: number; panY: number; x: number; y: number } = null;
  let pointerStart = { x: 0, y: 0 };
  let pageDragging = false;
  /**
   * Pointer the surface has captured. Taken only once a drag is certain: capturing on press would
   * retarget clicks inside custom pages to the surface.
   */
  let captured: null | number = null;
  function capture(event: PointerEvent) {
    if (captured === event.pointerId) return;
    captured = event.pointerId;
    surface.setPointerCapture?.(event.pointerId);
  }

  on('pointerdown', (event) => {
    lastPointerType = event.pointerType;
    if (event.button > 0) return;
    pointerStart = { x: event.clientX, y: event.clientY };
    captured = null;
    if (pinching || isInteractive(event)) return;
    if (zoom > 1) {
      panning = { panX: pan.x, panY: pan.y, x: event.clientX, y: event.clientY };
      return;
    }
    if (!get('swipe')) return;
    // Room to drag towards the binding: the distance to the edge the pages turn towards
    const rect = surface.getBoundingClientRect();
    engine.pressPage(input(event), rtl() ? event.clientX - rect.left : rect.right - event.clientX);
    pageDragging = true;
  });
  on('pointermove', (event) => {
    if (pinching) return;
    if (panning) {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 3) capture(event);
      pan = clampPan(panning.panX + event.clientX - panning.x, panning.panY + event.clientY - panning.y);
      scheduleRender();
      return;
    }
    const released = event.pointerType === 'mouse' && !(event.buttons & 1);
    // A corner drag that lost its capture, its button already let go: that was the release
    if (engine.draggingCorner && released) return onPointerUp(event);
    if (!pageDragging) return;
    // The button was let go without a pointerup reaching us: that was the release
    if (released) return onPointerUp(event);
    engine.movePage(input(event));
    if (engine.draggingPage) capture(event);
  });
  const onPointerUp = (event: PointerEvent) => {
    if (pinching) return;
    // Losing capture mid-drag counts as cancelled: the pointerup may never come
    const cancelled = event.type === 'pointercancel' || event.type === 'lostpointercapture';
    // A corner drag whose release reached the surface instead of the corner (the corner lost its
    // capture, e.g. it was removed mid-drag): end it here
    if (engine.draggingCorner) {
      if (cancelled) engine.cancelCorner();
      else {
        const target = engine.releaseCorner(input(event));
        if (target !== null) setPage(target);
      }
      return;
    }
    const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    if (!cancelled) detectDoubleTap(event, moved);
    if (panning) {
      panning = null;
      return;
    }
    if (!pageDragging) return;
    pageDragging = false;
    const target = engine.releasePage(input(event), cancelled);
    if (target !== null) setPage(target);
  };
  on('pointerup', onPointerUp);
  on('pointercancel', onPointerUp);
  on('lostpointercapture', (event) => {
    // Only the surface's own capture. On touch the element pressed holds the pointer implicitly,
    // and loses it to the surface when the drag takes it: that loss bubbles up here and is no
    // cancel (it used to put the sheet back, so on a phone only the corners turned pages)
    if (event.target !== surface) return;
    if (pageDragging && event.pointerId === captured) onPointerUp(event);
  });
  // The window lost focus mid-drag (Cmd+Tab, a dialog): the release won't reach us. Put down
  // whatever is held; a torn-out sheet falls.
  window.addEventListener(
    'blur',
    () => {
      stopSliding();
      if (!engine.draggingCorner && !pageDragging) return;
      pageDragging = false;
      panning = null;
      engine.cancelInteraction();
    },
    { signal: listening.signal },
  );

  // ── Turning ──────────────────────────────────────────────────

  // One turn either way; with a page torn out of that side, past the page showing in its place
  function next() {
    const target = engine.neighbour('next', layout.spreadOf(page)[0]);
    if (target !== null) setPage(target);
  }
  function prev() {
    const target = engine.neighbour('prev', layout.spreadOf(page)[0]);
    if (target !== null) setPage(target);
  }
  function zoomIn() {
    zoomTo(zoom + get('zoomStep'));
  }
  function zoomOut() {
    zoomTo(zoom - get('zoomStep'));
  }

  // ── URL ──────────────────────────────────────────────────────

  /** The fragment key the page is kept under (see syncUrl), or null when it isn't */
  function urlKey() {
    const value = options.syncUrl;
    if (value === true || value === '') return 'page';
    return typeof value === 'string' ? value : null;
  }

  /** The page the URL asks for under `key`: the start page when it names none */
  const urlPage = (key: string) => clampPage(readHashPage(location.hash, key) ?? startPage);

  /** Put the page in the URL, unless it already says so */
  function writeUrl(kind: 'push' | 'replace') {
    const key = urlKey();
    if (!key) return;
    const written = readHashPage(location.hash, key);
    const asked = urlPage(key);
    // Already there, as written (or as a page out of range that comes to this one: tidied in place)
    if (asked === page && (written === null || written === page)) return;
    const hash = writeHashPage(location.hash, key, page);
    if (hash === null) return;
    const url = new URL(location.href);
    url.hash = hash;
    // history.state belongs to the app (a router keeps its own there): carried over as it is
    if (kind === 'push' && asked !== page) history.pushState(history.state, '', url);
    else history.replaceState(history.state, '', url);
  }

  /** Back, forward, or a link to another page of the book: go there */
  function followUrl() {
    const key = urlKey();
    if (key && urlPage(key) !== page) setPage(urlPage(key));
  }

  let urlListening: AbortController | null = null;
  let urlKeyWas: null | string = null;
  /** Listen under the key now given, if it changed; true when it did */
  function listenToUrl() {
    const key = urlKey();
    if (key === urlKeyWas) return false;
    urlKeyWas = key;
    urlListening?.abort();
    urlListening = null;
    if (key) {
      urlListening = new AbortController();
      window.addEventListener('hashchange', followUrl, { signal: urlListening.signal });
      window.addEventListener('popstate', followUrl, { signal: urlListening.signal });
    }
    return true;
  }

  // ── Autoplay ─────────────────────────────────────────────────

  function setPlaying(value: boolean) {
    if (value === playing) return;
    playing = value;
    options.onPlayingChange?.(playing);
    notify();
  }

  /** Time the next turn (a full interval from now), unless autoplay is off or held back */
  function scheduleTurn(delay?: number) {
    clearTimeout(autoTimer);
    autoTimer = 0;
    if (!playing || destroyed || hovered || focused || document.hidden) return;
    const pace = options.autoplay;
    autoTimer = window.setTimeout(autoTurn, delay ?? (typeof pace === 'number' && pace > 0 ? pace : AUTOPLAY_INTERVAL));
  }

  function autoTurn() {
    autoTimer = 0;
    // Never fight the reader: wait while a sheet moves or is held, or the book is zoomed in
    if (engine.busy || engine.draggingCorner || pageDragging || panning || pinching || sliding || zoom > 1) {
      scheduleTurn(300);
      return;
    }
    const target = engine.neighbour('next', layout.spreadOf(page)[0]);
    if (target !== null) {
      autoTurning = true;
      setPage(target);
      autoTurning = false;
    }
    if (engine.neighbour('next', layout.spreadOf(page)[0]) === null) pause();
    else scheduleTurn();
  }

  /**
   * A mouse already resting over the book: it never enters, so pointerenter never says so. Only a
   * device that hovers counts: after a tap, a touch screen keeps :hover on what was tapped
   */
  function restingOver() {
    return root.matches(':hover') && window.matchMedia('(hover: hover)').matches;
  }

  function play() {
    if (destroyed) return;
    hovered = restingOver();
    // At the end, a slideshow starts over
    if (engine.neighbour('next', layout.spreadOf(page)[0]) === null) {
      autoTurning = true;
      setPage(1);
      autoTurning = false;
    }
    setPlaying(true);
    scheduleTurn();
  }

  function pause() {
    clearTimeout(autoTimer);
    autoTimer = 0;
    setPlaying(false);
  }

  // Held back while the reader looks closely: a mouse over the book (a touch is a turn, which
  // stops it anyway), or focus inside it. Each time it lets go, a full interval starts over
  root.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType === 'touch') return;
      hovered = true;
      scheduleTurn();
    },
    { signal: listening.signal },
  );
  root.addEventListener(
    'pointerleave',
    () => {
      if (!hovered) return;
      hovered = false;
      scheduleTurn();
    },
    { signal: listening.signal },
  );
  root.addEventListener(
    'focusin',
    () => {
      focused = true;
      scheduleTurn();
    },
    { signal: listening.signal },
  );
  root.addEventListener(
    'focusout',
    (event) => {
      if (root.contains(event.relatedTarget as Node | null)) return;
      focused = false;
      scheduleTurn();
    },
    { signal: listening.signal },
  );
  // Nobody is watching a hidden tab
  document.addEventListener('visibilitychange', () => scheduleTurn(), { signal: listening.signal });
  let autoplayWas = options.autoplay;

  // ── Environment ──────────────────────────────────────────────

  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const onMotionQuery = () => {
    reducedMotion = !!motionQuery?.matches;
    engine.configure({ animated: animated() });
  };
  motionQuery?.addEventListener?.('change', onMotionQuery, { signal: listening.signal });

  const measure = () => {
    const next = { height: Math.floor(surface.clientHeight), width: Math.floor(surface.clientWidth) };
    if (next.width === view.width && next.height === view.height) return;
    view = next;
    refresh();
  };
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  resizeObserver?.observe(surface);

  // Preload neighbouring spreads only once the page has loaded and the browser is idle: a page
  // image can be hundreds of KB and would compete with the above-the-fold images
  const allowPreload = () => {
    const enable = () => {
      preload = true;
      scheduleRender();
    };
    if ('requestIdleCallback' in window) requestIdleCallback(enable, { timeout: 2000 });
    else setTimeout(enable, 200);
  };
  if (document.readyState === 'complete') allowPreload();
  else window.addEventListener('load', allowPreload, { once: true, signal: listening.signal });

  // ── Start ────────────────────────────────────────────────────

  startPage = clampPage(options.page ?? 1);
  // A page in the URL is where a shared link was meant to open the book
  const startKey = urlKey();
  page = startKey ? urlPage(startKey) : startPage;
  zoom = clamp(options.zoom ?? 1, 1, Math.max(get('maxZoom'), 1));
  reducedMotion = !!motionQuery?.matches;
  engine.configure({ animated: animated() });
  placeSlider();
  view = { height: Math.floor(surface.clientHeight), width: Math.floor(surface.clientWidth) };
  layout = createLayout({ cover: get('cover'), double: isDouble(), total: total() });
  engine.configure({ layout, size: pageSize() });
  engine.jump(page);
  render();
  options.onSpreadChange?.(layout.spreadOf(page));
  // A page out of range in the URL is tidied in place, not added to the history
  writeUrl('replace');
  listenToUrl();
  playing = !!options.autoplay;
  hovered = restingOver();
  scheduleTurn();
  notify();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      listeners.clear();
      clearTimeout(tabHeld);
      clearTimeout(autoTimer);
      urlListening?.abort();
      // Without reporting: the field goes with the book, and nothing is told after destroy
      if (renaming) {
        const { field } = renaming;
        renaming = null;
        field.remove();
      }
      engine.destroy();
      fullscreen.destroy();
      resizeObserver?.disconnect();
      listening.abort();
      resetLayers();
      removeNav();
      removeSlider();
      root.remove();
    },
    element: root,
    enterFullscreen: () => fullscreen.enter(),
    exitFullscreen: () => fullscreen.exit(),
    get bookmarks() {
      return bookmarks.map((mark) => ({ ...mark }));
    },
    goTo: setPage,
    next,
    get options() {
      // Unset options, and those passed as undefined (wrappers do), take the default
      const resolved: Record<string, unknown> = { ...DEFAULTS };
      for (const [key, value] of Object.entries(options)) if (value !== undefined) resolved[key] = value;
      return resolved as unknown as ResolvedFlipbookOptions;
    },
    pause,
    play,
    prev,
    resetZoom: () => zoomTo(1),
    setOptions(changes) {
      const pagesChanged =
        ('pages' in changes && !samePages(changes.pages, options.pages)) ||
        ('renderPage' in changes && changes.renderPage !== options.renderPage);
      const wasRtl = rtl();
      Object.assign(options, changes);
      if (pagesChanged) {
        resetLayers();
        tipShown = null;
      }
      // The buttons and their content change at once, not on the next frame: a node taken out of
      // a button is its owner's again as soon as setOptions returns
      if (!get('navButtons')) removeNav();
      else if (nav) for (const direction of ['prev', 'next'] as const) showNavIcon(nav[direction], direction);
      // Wrappers pass every option on every update: only different marks replace the current ones
      if ('bookmarks' in changes) {
        const next = cleanBookmarks(changes.bookmarks);
        if (!sameJson(next, bookmarks)) bookmarks = next;
      }
      if (pagesChanged) {
        // Other pages, maybe on other paper
        swatches.clear();
        swatched.clear();
      }
      if ('paper' in changes || 'paperColor' in changes || pagesChanged) {
        const before = paper;
        const next = paperFrom();
        // Wrappers pass every option on every update: only a different paper counts
        if (JSON.stringify(next) !== JSON.stringify(before)) repaper();
      }
      if ('duration' in changes) engine.configure({ animated: animated(), duration: get('duration') });
      if ('crumple' in changes || 'renderPage' in changes) engine.configure({ crumple: crumpleDetail() });
      if ('tearable' in changes) engine.configure({ tearable: get('tearable') });
      // Wrappers pass every option on every update: only an actual change counts
      const hardKey = `${get('hardCover')}:${total()}`;
      if (hardKey !== hardWas) {
        hardWas = hardKey;
        engine.configure({ hard: hardPages() });
      }
      // Mirroring the book under a held sheet would move it away from the pointer: put it down
      // (Wrappers pass every option on every update: only an actual change counts)
      if (rtl() !== wasRtl) {
        pageDragging = false;
        engine.cancelInteraction();
      }
      // The slider takes some of the height: measured now, not when the resize observer gets to it
      placeSlider();
      view = { height: Math.floor(surface.clientHeight), width: Math.floor(surface.clientWidth) };
      // Layout first: turning with the old layout would animate a turn nobody asked for
      refresh();
      if (page > Math.max(total(), 1)) {
        // The book is shorter: not a turn by the reader, so a slideshow carries on
        autoTurning = true;
        setPage(total());
        autoTurning = false;
      }
      if ('maxZoom' in changes && zoom > get('maxZoom')) zoomTo(zoom);
      // Turned on (or to another key): a page the URL already names is where to be. Turned off:
      // the URL stays as it is
      if (listenToUrl()) {
        const key = urlKey();
        if (key && readHashPage(location.hash, key) !== null) followUrl();
      }
      // Wrappers pass every option on every update: only a new value starts or stops autoplay,
      // so autoplay stopped by the reader stays stopped
      if ('autoplay' in changes && changes.autoplay !== autoplayWas) {
        const was = autoplayWas;
        autoplayWas = changes.autoplay;
        if (!changes.autoplay) pause();
        else if (!was) play();
        // A new pace
        else scheduleTurn();
      }
    },
    get state() {
      return state();
    },
    subscribe(listener) {
      if (destroyed) return () => {};
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    toggleBookmark,
    toggleFullscreen: () => fullscreen.toggle(),
    zoomIn,
    zoomOut,
    zoomTo,
  };
}
