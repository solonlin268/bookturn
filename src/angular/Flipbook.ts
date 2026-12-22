import type { Signal } from '@angular/core';

import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  model,
  NgZone,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import type { Spread } from '../core/layout';
import type { PaperOption } from '../core/paper';
import type { Bookmark, Flipbook as Book, FlipbookOptions, FlipbookState, PageSource } from '../dom/flipbook';
import type { ImageFit } from '../dom/imageFit';

import { createLayout } from '../core/layout';
import { createFlipbook, SLIDER_ROOM } from '../dom/flipbook';
import {
  FlipbookControlsTemplate,
  FlipbookNextTemplate,
  FlipbookPageTemplate,
  FlipbookPrevTemplate,
  FlipbookSliderThumbTemplate,
  FlipbookSliderTipTemplate,
  Portal,
} from './templates';

/** State and actions, given to the `bookturnControls` template */
export interface FlipbookControls extends FlipbookState {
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
  /** Mark a page with a tab, or take it away; reported through `bookmarksChange` */
  toggleBookmark(page?: number, bookmark?: Omit<Bookmark, 'page'>): void;
  toggleFullscreen(): void;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(value: number, x?: number, y?: number): void;
}

/** On as a bare attribute (`navButtons`), off as "false"; unset stays unset, which is the book's default */
export function flag(value: unknown): boolean | undefined {
  return value === undefined || value === null ? undefined : value !== false && value !== 'false';
}

/** The same for options that also take a value: `autoplay` or `[autoplay]="3000"` */
export function flagOr<T extends number | string>(value: '' | boolean | null | T | undefined): boolean | T | undefined {
  if (value === '' || value === 'true') return true;
  if (value === 'false') return false;
  return value ?? undefined;
}

type Place = 'next' | 'prev' | 'thumb' | 'tip';

/**
 * Angular wrapper around `createFlipbook` (bookturn/dom), which does all the work. This component
 * adds inputs and outputs, two-way binding, templates, and server rendering of the first spread.
 *
 * - Give the parent an explicit size; the book fills it.
 * - `[(page)]` (1-based), `[(zoom)]` (1 is actual size) and `[(bookmarks)]`.
 * - Actions through a template reference (`#book`) or `viewChild(Flipbook)`: goTo / next / prev,
 *   zoomIn / zoomOut / zoomTo / resetZoom, toggleFullscreen, play / pause. `state()` is what the book
 *   shows, `book()` the underlying Flipbook (null until rendered in a browser).
 * - Pages are images (`pages` as an array) or a `bookturnPage` template (`pages` as a count).
 * - Content, and the `bookturnControls` template, is laid over the book and carried into fullscreen
 *   with it. It ignores pointer events; give buttons `pointer-events: auto`.
 *
 * ```html
 * <bookturn-flipbook [pages]="pages" [(page)]="page" paper="magazine" navButtons />
 * ```
 */
@Component({
  selector: 'bookturn-flipbook',
  imports: [Portal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: block; height: 100%; position: relative; width: 100%' },
  template: `
    <div #surface style="inset: 0; position: absolute"></div>

    <!-- Static first spread for server rendering and the moment before the book is made -->
    @if (!book()) {
      <div
        style="align-items: center; display: flex; justify-content: center; overflow: hidden; position: absolute"
        [style.flex-direction]="direction() === 'rtl' ? 'row-reverse' : 'row'"
        [style.inset]="slider() ? '0 0 ' + sliderRoom + 'px' : '0'"
      >
        @for (item of firstPages(); track item.page) {
          @if (pageTemplate(); as custom) {
            <div
              style="height: 100%; position: relative"
              [style.aspect-ratio]="aspectRatio() ?? defaultRatio"
              [style.max-width]="firstLayout().double ? '50%' : '100%'"
            >
              <ng-container [bookturnPortal]="custom.template" [context]="{ $implicit: item.page, zoomed: false }" />
            </div>
          } @else if (item.src) {
            <img
              style="height: 100%; width: auto"
              [style.aspect-ratio]="aspectRatio() ?? defaultRatio"
              [style.object-fit]="imageFit() ?? 'contain'"
              [attr.loading]="priority() ? 'eager' : 'lazy'"
              [attr.fetchpriority]="priority() ? 'high' : null"
              [alt]="item.alt"
              [style.max-width]="firstLayout().double ? '50%' : '100%'"
              [src]="item.src"
            />
          }
        }
      </div>
    }

    <!-- Drawn in the elements the book made for them -->
    @if (pageTemplate(); as custom) {
      @for (mount of mounts(); track mount.id) {
        <ng-container
          [bookturnPortal]="custom.template"
          [context]="{ $implicit: mount.page, zoomed: state().zoom > 1 }"
          [to]="mount.el"
        />
      }
    }
    @if (book()) {
      @if (navButtons()) {
        @if (prevTemplate(); as custom) {
          <ng-container [bookturnPortal]="custom.template" [context]="{ disabled: !state().canPrev }" [to]="host('prev')" />
        }
        @if (nextTemplate(); as custom) {
          <ng-container [bookturnPortal]="custom.template" [context]="{ disabled: !state().canNext }" [to]="host('next')" />
        }
      }
      @if (slider()) {
        @if (thumbTemplate(); as custom) {
          <ng-container [bookturnPortal]="custom.template" [to]="host('thumb')" />
        }
        @if (tipTemplate(); as custom) {
          @if (tip(); as context) {
            <ng-container [bookturnPortal]="custom.template" [context]="context" [to]="host('tip')" />
          }
        }
      }
    }

    <!-- Controls laid over the book; the wrapper lets events through, buttons opt back in -->
    <div style="inset: 0; pointer-events: none; position: absolute">
      <ng-content />
      @if (controlsTemplate(); as custom) {
        <ng-container [bookturnPortal]="custom.template" [context]="{ $implicit: controls() }" />
      }
    </div>
  `,
})
export class Flipbook {
  /** Image sources, or the number of pages when they are drawn by the `bookturnPage` template */
  readonly pages = input.required<number | PageSource[]>();
  /** The page shown, 1-based; one out of range comes back clamped */
  readonly page = model(1);
  /** 1 is actual size */
  readonly zoom = model(1);
  /** Tabs marking pages; tabs added or taken off in the book come back through it */
  readonly bookmarks = model<Bookmark[]>();

  // The rest are the options of bookturn/dom, explained there (FlipbookOptions); unset, its defaults apply
  readonly aspectRatio = input<number>();
  /** An image of another shape than the page: 'contain' (whole, with margins) or 'cover' (cropped) */
  readonly imageFit = input<ImageFit>();
  /** Turn the pages by themselves, every so many ms (true: 4000); the reader turning stops it */
  readonly autoplay = input(undefined, { transform: flagOr<number> });
  /** Accessible names of the bookmark controls */
  readonly bookmarkLabels = input<FlipbookOptions['bookmarkLabels']>();
  readonly corners = input(undefined, { transform: flag });
  readonly cover = input(undefined, { transform: flag });
  /** 'rtl': the book opens to the left (Japanese, Chinese vertical text, Arabic, Hebrew) */
  readonly direction = input<'ltr' | 'rtl'>();
  readonly doubleTap = input(undefined, { transform: flag });
  readonly duration = input<number>();
  /** The reader adds tabs beside open pages, and takes them off, in the book */
  readonly editBookmarks = input(undefined, { transform: flag });
  /** Element to take fullscreen; defaults to this component */
  readonly fullscreenTarget = input<HTMLElement | null>();
  readonly fullscreenZIndex = input<number>();
  /** The first and last pages are a hardcover's boards: they turn rigid, in 3D */
  readonly hardCover = input(undefined, { transform: flag });
  readonly keyboard = input(undefined, { transform: flag });
  readonly label = input<string>();
  readonly maxZoom = input<number>();
  readonly mode = input<'auto' | 'double' | 'single'>();
  /** Built-in buttons each side of the book; the `bookturnPrev` / `bookturnNext` templates draw their content */
  readonly navButtons = input(undefined, { transform: flag });
  /** Accessible names of the built-in buttons */
  readonly navLabels = input<FlipbookOptions['navLabels']>();
  /** Edges of the stacked pages beside the book, thick as the pages on each side */
  readonly pageEdges = input(undefined, { transform: flag });
  readonly pageLabel = input<(page: number) => string>();
  readonly paper = input<PaperOption>();
  /** The colour of the paper itself. Default: read from the pages */
  readonly paperColor = input<string>();
  readonly pinch = input(undefined, { transform: flag });
  /** The book is above the fold: server-rendered page images load at high priority */
  readonly priority = input(undefined, { transform: flag });
  /** A slider under the book, to see how far in you are and go anywhere */
  readonly slider = input(undefined, { transform: flag });
  /** Accessible name of the slider */
  readonly sliderLabel = input<string>();
  /** What screen readers announce when the book shows other pages; also shown by the slider */
  readonly spreadLabel = input<(spread: Spread, total: number) => string>();
  readonly swipe = input(undefined, { transform: flag });
  /** Keep the page in the URL fragment (`#page=12`); a string names the key */
  readonly syncUrl = input(undefined, { transform: flagOr<string> });
  /** Pull a half-turned sheet further than paper reaches to tear it out */
  readonly tearable = input(undefined, { transform: flag });
  /** With `tearable`: shaking a torn-out sheet crumples it into a ball. On unless false */
  readonly crumple = input(undefined, { transform: flag });
  readonly wheel = input(undefined, { transform: flag });
  readonly zoomStep = input<number>();

  readonly flipEnd = output<Spread>();
  readonly flipStart = output<Spread>();
  readonly fullscreenChange = output<boolean>();
  readonly playingChange = output<boolean>();
  readonly spreadChange = output<Spread>();
  readonly stateChange = output<FlipbookState>();
  readonly tear = output<Spread>();

  protected readonly pageTemplate = contentChild(FlipbookPageTemplate);
  protected readonly prevTemplate = contentChild(FlipbookPrevTemplate);
  protected readonly nextTemplate = contentChild(FlipbookNextTemplate);
  protected readonly thumbTemplate = contentChild(FlipbookSliderThumbTemplate);
  protected readonly tipTemplate = contentChild(FlipbookSliderTipTemplate);
  protected readonly controlsTemplate = contentChild(FlipbookControlsTemplate);
  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');

  private readonly document = inject(DOCUMENT);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);

  protected readonly sliderRoom = SLIDER_ROOM;
  protected readonly defaultRatio = 1 / Math.SQRT2;

  private readonly instance = signal<Book | null>(null);
  /** The underlying Flipbook, e.g. for `<bookturn-thumbnails [book]>`; null until rendered in a browser */
  readonly book: Signal<Book | null> = this.instance.asReadonly();

  private readonly total = computed(() => {
    const pages = this.pages();
    return typeof pages === 'number' ? pages : pages.length;
  });
  /** Before the book is made (and on the server) nothing is measured yet: auto counts as double */
  protected readonly firstLayout = computed(() =>
    createLayout({ cover: this.cover() ?? true, double: this.mode() !== 'single', total: this.total() }),
  );
  protected readonly firstPages = computed(() => {
    const layout = this.firstLayout();
    const { left, right } = layout.sidesOf(layout.spreadOf(this.page())[0]);
    const pages = this.pages();
    return [left, right]
      .filter((page) => page !== null)
      .map((page) => {
        const source = typeof pages === 'number' ? null : pages[page - 1];
        const { alt, src } = typeof source === 'object' && source ? source : { alt: undefined, src: source };
        return { alt: alt ?? this.pageLabel()?.(page) ?? `Page ${page}`, page, src };
      });
  });

  private readonly bookState = signal<FlipbookState | null>(null);
  /** What the book shows: page, spread, canNext, canPrev, zoom, isFullscreen, playing… */
  readonly state: Signal<FlipbookState> = computed(() => {
    const state = this.bookState();
    if (state) return state;
    const layout = this.firstLayout();
    const spread = layout.spreadOf(this.page());
    return {
      canNext: layout.next(spread[0]) !== null,
      canPrev: layout.prev(spread[0]) !== null,
      isDouble: layout.double,
      isFullscreen: false,
      maxZoom: this.maxZoom() ?? 3,
      page: this.page(),
      playing: !!this.autoplay(),
      spread,
      total: this.total(),
      zoom: this.zoom(),
    };
  });

  readonly enterFullscreen = () => void this.instance()?.enterFullscreen();
  readonly exitFullscreen = () => void this.instance()?.exitFullscreen();
  readonly goTo = (page: number) => this.instance()?.goTo(page);
  readonly next = () => this.instance()?.next();
  /** Stop autoplay */
  readonly pause = () => this.instance()?.pause();
  /** Start autoplay; from the last spread it starts over */
  readonly play = () => this.instance()?.play();
  readonly prev = () => this.instance()?.prev();
  readonly resetZoom = () => this.instance()?.resetZoom();
  /** Mark a page with a tab, or take it away; reported through `bookmarksChange` */
  readonly toggleBookmark = (page?: number, bookmark?: Omit<Bookmark, 'page'>) =>
    this.instance()?.toggleBookmark(page, bookmark);
  readonly toggleFullscreen = () => void this.instance()?.toggleFullscreen();
  readonly zoomIn = () => this.instance()?.zoomIn();
  readonly zoomOut = () => this.instance()?.zoomOut();
  readonly zoomTo = (value: number, x?: number, y?: number) => this.instance()?.zoomTo(value, x, y);

  protected readonly controls = computed<FlipbookControls>(() => ({
    ...this.state(),
    enterFullscreen: this.enterFullscreen,
    exitFullscreen: this.exitFullscreen,
    goTo: this.goTo,
    next: this.next,
    pause: this.pause,
    play: this.play,
    prev: this.prev,
    resetZoom: this.resetZoom,
    toggleBookmark: this.toggleBookmark,
    toggleFullscreen: this.toggleFullscreen,
    zoomIn: this.zoomIn,
    zoomOut: this.zoomOut,
    zoomTo: this.zoomTo,
  }));

  /** Elements the book created for `bookturnPage` content; each gets a portal */
  protected readonly mounts = signal<{ el: HTMLElement; id: number; page: number }[]>([]);
  private nextMountId = 0;
  private readonly renderPage = (el: HTMLElement, page: number) => {
    const id = this.nextMountId++;
    this.run(() => this.mounts.update((list) => [...list, { el, id, page }]));
    return () => this.run(() => this.mounts.update((list) => list.filter((mount) => mount.id !== id)));
  };

  /**
   * Where the button and slider templates render: elements of this component's own, handed to the
   * book, which moves them into place. Made on first use (never on the server) and kept, so the book
   * sees the same nodes on every update
   */
  private readonly hosts: Partial<Record<Place, HTMLElement>> = {};
  protected host(place: Place) {
    let el = this.hosts[place];
    if (!el) {
      el = this.document.createElement('span');
      el.style.display = 'contents';
      this.hosts[place] = el;
    }
    return el;
  }
  /** Compared by the book entry by entry; computed, so it is the same object while the templates are */
  private readonly navIcons = computed<FlipbookOptions['navIcons']>(() => {
    const next = this.nextTemplate() ? this.host('next') : undefined;
    const prev = this.prevTemplate() ? this.host('prev') : undefined;
    return next || prev ? { next, prev } : undefined;
  });

  /** The spread the slider's tip is at, once the reader has dragged it */
  private readonly tipAt = signal<{ spread: Spread; total: number } | null>(null);
  private readonly sliderTip = (spread: Spread, total: number) => {
    this.run(() => this.tipAt.set({ spread, total }));
    return this.host('tip');
  };
  protected readonly tip = computed(() => {
    const at = this.tipAt();
    // Not for a spread of the book before, which this one may not have
    if (!at || at.total !== this.total()) return null;
    const label = this.spreadLabel() ?? this.book()?.options.spreadLabel;
    return { $implicit: at.spread, label: label?.(at.spread, at.total) ?? '', total: at.total };
  });

  private readonly options = computed<Omit<FlipbookOptions, `on${string}`>>(() => ({
    aspectRatio: this.aspectRatio(),
    imageFit: this.imageFit(),
    autoplay: this.autoplay(),
    bookmarkLabels: this.bookmarkLabels(),
    bookmarks: this.bookmarks(),
    corners: this.corners(),
    cover: this.cover(),
    direction: this.direction(),
    doubleTap: this.doubleTap(),
    duration: this.duration(),
    editBookmarks: this.editBookmarks(),
    fullscreenTarget: this.fullscreenTarget() ?? this.root,
    fullscreenZIndex: this.fullscreenZIndex(),
    hardCover: this.hardCover(),
    keyboard: this.keyboard(),
    label: this.label(),
    maxZoom: this.maxZoom(),
    mode: this.mode(),
    navButtons: this.navButtons(),
    navIcons: this.navIcons(),
    navLabels: this.navLabels(),
    pageEdges: this.pageEdges(),
    pageLabel: this.pageLabel(),
    pages: this.pages(),
    paper: this.paper(),
    paperColor: this.paperColor(),
    pinch: this.pinch(),
    priority: this.priority(),
    renderPage: this.pageTemplate() ? this.renderPage : undefined,
    slider: this.slider(),
    sliderLabel: this.sliderLabel(),
    sliderThumb: this.thumbTemplate() ? this.host('thumb') : undefined,
    sliderTip: this.tipTemplate() ? this.sliderTip : undefined,
    spreadLabel: this.spreadLabel(),
    swipe: this.swipe(),
    syncUrl: this.syncUrl(),
    crumple: this.crumple(),
    tearable: this.tearable(),
    wheel: this.wheel(),
    zoomStep: this.zoomStep(),
  }));

  private destroyed = false;
  /**
   * Set while options are passed on: the page or zoom was changed along with them, and its own effect
   * comes next. What the book makes of the old one in the meantime must not take its place
   */
  private readonly pending = { page: false, zoom: false };
  /**
   * Back into Angular's zone, where there is one: the book is made outside it, so that its pointer
   * and frame handlers don't check the whole app each time. Nothing is told once destroyed
   */
  private run(tell: () => void) {
    if (!this.destroyed) this.zone.run(() => untracked(tell));
  }

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.instance()?.destroy();
      this.instance.set(null);
    });

    // Neither of these runs on the server
    afterNextRender(() => this.zone.runOutsideAngular(() => this.create()));

    afterRenderEffect(() => {
      const book = this.book();
      const options = this.options();
      if (!book) return;
      this.quietly(() => {
        this.pending.page = this.page() !== book.state.page;
        this.pending.zoom = this.zoom() !== book.state.zoom;
        try {
          book.setOptions(options);
        } finally {
          this.pending.page = this.pending.zoom = false;
        }
      });
    });
    afterRenderEffect(() => {
      const book = this.book();
      const page = this.page();
      if (!book) return;
      this.quietly(() => {
        if (page !== book.state.page) book.goTo(page);
        // Out of range: clamped, which goTo doesn't report when that page is already shown
        if (page !== book.state.page) this.run(() => this.page.set(book.state.page));
      });
    });
    afterRenderEffect(() => {
      const book = this.book();
      const zoom = this.zoom();
      if (!book) return;
      this.quietly(() => {
        if (zoom !== book.state.zoom) book.zoomTo(zoom);
        if (zoom !== book.state.zoom) this.run(() => this.zoom.set(book.state.zoom));
      });
    });
  }

  /** Calls into the book from an effect: what it reads and starts is not the effect's, nor the zone's */
  private quietly(call: () => void) {
    untracked(() => this.zone.runOutsideAngular(call));
  }

  private create() {
    const book = createFlipbook(this.surface().nativeElement, {
      ...this.options(),
      onBookmarksChange: (value) => this.run(() => this.bookmarks.set(value)),
      onFlipEnd: (spread) => this.run(() => this.flipEnd.emit(spread)),
      onFlipStart: (spread) => this.run(() => this.flipStart.emit(spread)),
      onFullscreenChange: (value) => this.run(() => this.fullscreenChange.emit(value)),
      onPageChange: (value) => this.run(() => this.pending.page || this.page.set(value)),
      onPlayingChange: (value) => this.run(() => this.playingChange.emit(value)),
      onSpreadChange: (spread) => this.run(() => this.spreadChange.emit(spread)),
      onStateChange: (value) =>
        this.run(() => {
          this.bookState.set(value);
          this.stateChange.emit(value);
        }),
      onTear: (spread) => this.run(() => this.tear.emit(spread)),
      onZoomChange: (value) => this.run(() => this.pending.zoom || this.zoom.set(value)),
      page: this.page(),
      zoom: this.zoom(),
    });
    this.run(() => {
      this.bookState.set(book.state);
      // The book clamps an out-of-range first page, or opens where the URL says; keep the binding in step
      this.page.set(book.state.page);
      this.instance.set(book);
    });
  }
}
