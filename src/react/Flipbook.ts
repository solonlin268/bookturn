import type { CSSProperties, ReactNode } from 'react';

import {
  createElement,
  forwardRef,
  Fragment,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import type { Spread } from '../core/layout';
import type { Bookmark, Flipbook as Book, FlipbookOptions, FlipbookState, PageSource } from '../dom/flipbook';

import { createLayout } from '../core/layout';
import { createFlipbook, samePages } from '../dom/flipbook';

type Options = Omit<FlipbookOptions, `on${string}`>;

/** Arrays of marks compared by content: an inline array is new on every render */
const sameContent = (a: unknown, b: unknown) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);

/** Options that differ; pages and marks compared by content (an inline array is new on every render) */
function changedOptions(previous: Options, next: Options): Partial<Options> | null {
  const changes: Partial<Options> = {};
  let any = false;
  for (const key of new Set([...Object.keys(previous), ...Object.keys(next)]) as Set<keyof Options>) {
    const same =
      key === 'pages'
        ? samePages(previous.pages, next.pages)
        : key === 'bookmarks'
          ? sameContent(previous[key], next[key])
          : Object.is(previous[key], next[key]);
    if (same) continue;
    (changes as Record<string, unknown>)[key] = next[key];
    any = true;
  }
  return any ? changes : null;
}

function sameState(a: FlipbookState, b: FlipbookState) {
  return (Object.keys(a) as (keyof FlipbookState)[]).every((key) =>
    key === 'spread' ? a.spread[0] === b.spread[0] && a.spread[1] === b.spread[1] : a[key] === b[key],
  );
}

/** Methods and state, given to the ref and to `children` when it is a function */
export interface FlipbookControls extends FlipbookState {
  /** The underlying Flipbook (null before mounting), e.g. for `<FlipbookThumbnails book>` */
  readonly book: Book | null;
  enterFullscreen(): void;
  exitFullscreen(): void;
  goTo(page: number): void;
  next(): void;
  /** Stop autoplay */
  pause(): void;
  /** Start autoplay; from the last spread it starts over */
  play(): void;
  prev(): void;
  resetZoom(): void;
  /** Mark a page with a tab, or take it away; reported through onBookmarksChange */
  toggleBookmark(page?: number, bookmark?: Omit<Bookmark, 'page'>): void;
  toggleFullscreen(): void;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(value: number, x?: number, y?: number): void;
}

type Passthrough = Omit<
  FlipbookOptions,
  | 'fullscreenTarget'
  | 'navIcons'
  | 'onPageChange'
  | 'onStateChange'
  | 'onZoomChange'
  | 'page'
  | 'pages'
  | 'renderPage'
  | 'zoom'
>;

export interface FlipbookProps extends Passthrough {
  /**
   * Controls laid over the book, carried into fullscreen with it. A function receives the state and
   * actions. The wrapper ignores pointer events; give buttons `pointer-events: auto`.
   */
  children?: ((controls: FlipbookControls) => ReactNode) | ReactNode;
  className?: string;
  /** Initial page when uncontrolled */
  defaultPage?: number;
  /** Element to take fullscreen; defaults to this component's root */
  fullscreenTarget?: HTMLElement | null;
  /**
   * What the built-in buttons show instead of their chevrons (with `navButtons`), rendered into them
   * through portals. Drawn as for a left-to-right book; mirrored in an 'rtl' one. See `navIcons` in
   * bookturn/dom
   */
  navIcons?: { next?: ReactNode; prev?: ReactNode };
  onPageChange?: (page: number) => void;
  onStateChange?: (state: FlipbookState) => void;
  onZoomChange?: (zoom: number) => void;
  /** Current page (controlled). Leave undefined for an uncontrolled book */
  page?: number;
  /** Image sources, or the number of pages when they are drawn by `renderPage` */
  pages: number | PageSource[];
  /** Draw a page with React instead of an image */
  renderPage?: (page: number, context: { zoomed: boolean }) => ReactNode;
  style?: CSSProperties;
  /** Current zoom (controlled) */
  zoom?: number;
}

/** useLayoutEffect warns during server rendering; the book is only created in the browser anyway */
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const OVERLAY: CSSProperties = { inset: 0, pointerEvents: 'none', position: 'absolute' };

/**
 * React wrapper around `createFlipbook` (bookturn/dom), which does all the work. This component adds
 * controlled / uncontrolled props, React-rendered pages (portals) and server rendering of the first
 * spread. Give the parent a size; the book fills it.
 */
export const Flipbook = forwardRef<FlipbookControls | null, FlipbookProps>(function Flipbook(props, ref) {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<Book | null>(null);
  /** Latest props, for the stable callbacks handed to the book */
  const latest = useRef(props);
  latest.current = props;

  const total = typeof props.pages === 'number' ? props.pages : props.pages.length;
  const [state, setState] = useState<FlipbookState>(() => {
    // Before mounting (and on the server) the book isn't measured: auto counts as double
    const layout = createLayout({ cover: props.cover ?? true, double: props.mode !== 'single', total });
    const page = layout.spreadOf(props.page ?? props.defaultPage ?? 1)[0];
    return {
      canNext: layout.next(page) !== null,
      canPrev: layout.prev(page) !== null,
      isDouble: layout.double,
      isFullscreen: false,
      maxZoom: props.maxZoom ?? 3,
      page,
      playing: !!props.autoplay,
      spread: layout.spreadOf(page),
      total,
      zoom: props.zoom ?? 1,
    };
  });
  const [mounted, setMounted] = useState(false);
  /** Elements the book created for React-rendered pages; each gets a portal */
  const [mounts, setMounts] = useState<{ el: HTMLElement; id: number; page: number }[]>([]);
  const nextMountId = useRef(0);

  // Stable function: the book compares renderPage by identity and redraws every page when it
  // changes, so it must not change on every render. (pageLabel is passed as is: a new one only
  // updates alt text.)
  const stable = useRef({
    pageLabel: (page: number) => latest.current.pageLabel?.(page) ?? `Page ${page}`,
    renderPage: (el: HTMLElement, page: number) => {
      const id = nextMountId.current++;
      setMounts((list) => [...list, { el, id, page }]);
      return () => setMounts((list) => list.filter((mount) => mount.id !== id));
    },
  }).current;

  /**
   * Where navIcons render: an element per button of this component's own, handed to the book,
   * which moves it into the button. Made on first use (never on the server), kept for good, so the
   * book sees the same nodes on every update
   */
  const navHosts = useRef<{
    given?: FlipbookOptions['navIcons'];
    next?: HTMLElement;
    prev?: HTMLElement;
  }>({}).current;
  const navHost = (direction: 'next' | 'prev') => {
    if (!navHosts[direction]) {
      const host = document.createElement('span');
      host.style.display = 'contents';
      navHosts[direction] = host;
    }
    return navHosts[direction];
  };
  const given = (node: ReactNode) => node !== undefined && node !== null && typeof node !== 'boolean';
  /** The same object while the same icons are given: the book compares each entry by identity */
  const navIcons = (icons: FlipbookProps['navIcons']): FlipbookOptions['navIcons'] => {
    const next = given(icons?.next) ? navHost('next') : undefined;
    const prev = given(icons?.prev) ? navHost('prev') : undefined;
    if (!next && !prev) return undefined;
    if (navHosts.given?.next !== next || navHosts.given?.prev !== prev) navHosts.given = { next, prev };
    return navHosts.given;
  };

  const options = (): Options => {
    const {
      children: _children,
      className: _className,
      defaultPage: _defaultPage,
      onBookmarksChange: _onBookmarksChange,
      onFlipEnd: _onFlipEnd,
      onFlipStart: _onFlipStart,
      onFullscreenChange: _onFullscreenChange,
      onPageChange: _onPageChange,
      onPlayingChange: _onPlayingChange,
      onSpreadChange: _onSpreadChange,
      onStateChange: _onStateChange,
      onTear: _onTear,
      onZoomChange: _onZoomChange,
      navIcons: icons,
      page: _page,
      renderPage,
      style: _style,
      zoom: _zoom,
      ...rest
    } = latest.current;
    return {
      ...rest,
      fullscreenTarget: rest.fullscreenTarget ?? rootRef.current,
      navIcons: navIcons(icons),
      renderPage: renderPage ? stable.renderPage : undefined,
    };
  };

  useClientLayoutEffect(() => {
    const call = <K extends keyof FlipbookProps>(key: K, ...args: unknown[]) =>
      (latest.current[key] as ((...values: unknown[]) => void) | undefined)?.(...args);
    const book = createFlipbook(hostRef.current!, {
      ...options(),
      onBookmarksChange: (value) => call('onBookmarksChange', value),
      onFlipEnd: (spread: Spread) => call('onFlipEnd', spread),
      onFlipStart: (spread: Spread) => call('onFlipStart', spread),
      onFullscreenChange: (value) => call('onFullscreenChange', value),
      onPageChange: (page) => call('onPageChange', page),
      onPlayingChange: (playing) => call('onPlayingChange', playing),
      onSpreadChange: (spread: Spread) => call('onSpreadChange', spread),
      onStateChange: (value) => {
        setState((previous) => (sameState(previous, value) ? previous : value));
        call('onStateChange', value);
      },
      onTear: (spread: Spread) => call('onTear', spread),
      onZoomChange: (zoom) => call('onZoomChange', zoom),
      page: latest.current.page ?? latest.current.defaultPage,
      zoom: latest.current.zoom,
    });
    bookRef.current = book;
    applied.current = options();
    setMounted(true);
    // A controlled page out of range was clamped, or the URL named another (syncUrl): tell the
    // owner what is actually shown, and don't turn the book back before the owner has answered
    const wanted = latest.current.page;
    if (wanted !== undefined && wanted !== book.state.page) {
      skipControlled.current = true;
      latest.current.onPageChange?.(book.state.page);
    }
    return () => {
      book.destroy();
      bookRef.current = null;
    };
  }, []);

  // Options: after every render, pass on only what actually changed. setOptions re-lays out and
  // reports state, which renders again: calling it unconditionally would loop forever
  const applied = useRef<Options | null>(null);
  useEffect(() => {
    const book = bookRef.current;
    if (!book || !applied.current) return;
    const next = options();
    const changes = changedOptions(applied.current, next);
    applied.current = next;
    if (changes) book.setOptions(changes);
  });

  /** The page prop is a render behind the book just created (see above): leave it this once */
  const skipControlled = useRef(false);
  // Controlled page and zoom: after every render the book is brought back to the props. Not only
  // when the props change: a gesture moves the book first and asks the owner through onPageChange;
  // an owner that refuses (keeps the old value) must see the book return to it.
  useEffect(() => {
    const book = bookRef.current;
    if (!book) return;
    const { page, zoom } = latest.current;
    const skip = skipControlled.current;
    skipControlled.current = false;
    if (page !== undefined && page !== book.state.page && !skip) {
      book.goTo(page);
      // Out of range: clamped to the page already shown, so goTo reported nothing
      if (book.state.page !== page) latest.current.onPageChange?.(book.state.page);
    }
    if (zoom !== undefined && zoom !== book.state.zoom) {
      book.zoomTo(zoom);
      if (book.state.zoom !== zoom) latest.current.onZoomChange?.(book.state.zoom);
    }
  });

  const controls = useRef<FlipbookControls | null>(null);
  const actions = useRef({
    enterFullscreen: () => void bookRef.current?.enterFullscreen(),
    exitFullscreen: () => void bookRef.current?.exitFullscreen(),
    goTo: (page: number) => bookRef.current?.goTo(page),
    next: () => bookRef.current?.next(),
    pause: () => bookRef.current?.pause(),
    play: () => bookRef.current?.play(),
    prev: () => bookRef.current?.prev(),
    resetZoom: () => bookRef.current?.resetZoom(),
    toggleBookmark: (page?: number, bookmark?: Omit<Bookmark, 'page'>) => bookRef.current?.toggleBookmark(page, bookmark),
    toggleFullscreen: () => void bookRef.current?.toggleFullscreen(),
    zoomIn: () => bookRef.current?.zoomIn(),
    zoomOut: () => bookRef.current?.zoomOut(),
    zoomTo: (value: number, x?: number, y?: number) => bookRef.current?.zoomTo(value, x, y),
  }).current;
  controls.current = { ...state, ...actions, book: bookRef.current };
  useImperativeHandle(ref, () => ({ ...(bookRef.current?.state ?? state), ...actions, book: bookRef.current }), [state]);

  // Static first spread for server rendering and the moment before mounting
  let fallback: ReactNode = null;
  if (!mounted) {
    const layout = createLayout({ cover: props.cover ?? true, double: props.mode !== 'single', total });
    const sides = layout.sidesOf(layout.spreadOf(state.page)[0]);
    const pageStyle: CSSProperties = { height: '100%', maxWidth: layout.double ? '50%' : '100%' };
    const pages = [sides.left, sides.right].filter((number): number is number => number !== null);
    fallback = createElement(
      'div',
      {
        style: {
          alignItems: 'center',
          display: 'flex',
          // An 'rtl' book has its first page on the right of the spread
          flexDirection: props.direction === 'rtl' ? 'row-reverse' : 'row',
          inset: 0,
          justifyContent: 'center',
          overflow: 'hidden',
          position: 'absolute',
        },
      },
      pages.map((number) => {
        if (props.renderPage) {
          return createElement(
            'div',
            { key: number, style: { ...pageStyle, aspectRatio: String(props.aspectRatio ?? 1 / Math.SQRT2), position: 'relative' } },
            props.renderPage(number, { zoomed: false }),
          );
        }
        const source = typeof props.pages === 'number' ? null : props.pages[number - 1];
        const src = typeof source === 'string' ? source : source?.src;
        if (!src) return null;
        const alt = (typeof source === 'object' && source?.alt) || stable.pageLabel(number);
        return createElement('img', {
          alt,
          fetchPriority: props.priority ? 'high' : undefined,
          key: number,
          loading: props.priority ? 'eager' : 'lazy',
          src,
          style: { ...pageStyle, objectFit: 'contain', width: 'auto' },
        });
      }),
    );
  }

  const zoomed = state.zoom > 1;
  return createElement(
    'div',
    {
      className: props.className,
      ref: rootRef,
      style: { height: '100%', position: 'relative', width: '100%', ...props.style },
    },
    createElement('div', { ref: hostRef, style: { inset: 0, position: 'absolute' } }),
    fallback,
    props.renderPage
      ? mounts.map((mount) =>
          createPortal(
            createElement(Fragment, null, props.renderPage!(mount.page, { zoomed })),
            mount.el,
            String(mount.id),
          ),
        )
      : null,
    // The built-in buttons' content, in the nodes the book put in them
    ...(['prev', 'next'] as const).map((direction) => {
      const icon = props.navIcons?.[direction];
      return mounted && props.navButtons && given(icon)
        ? createPortal(createElement(Fragment, null, icon), navHost(direction), `nav-${direction}`)
        : null;
    }),
    props.children === undefined || props.children === null
      ? null
      : createElement(
          'div',
          { style: OVERLAY },
          typeof props.children === 'function' ? props.children(controls.current) : props.children,
        ),
  );
});
