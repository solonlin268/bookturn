<script setup lang="ts">
import type { CSSProperties } from 'vue';

import {
  computed,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  useSlots,
  useTemplateRef,
  watch,
} from 'vue';

import type { PaperOption } from '../core/paper';
import type { Bookmark, Flipbook, FlipbookOptions, FlipbookState, PageSource } from '../dom/flipbook';

import { createLayout } from '../core/layout';
import { createFlipbook, SLIDER_ROOM } from '../dom/flipbook';

/**
 * Vue wrapper around `createFlipbook` (bookturn/dom), which does all the work. This component adds
 * two-way binding, slots, and server-side rendering of the first spread.
 *
 * - Give the parent an explicit size; the book fills it.
 * - `v-model:page` (1-based) and `v-model:zoom` (1 is actual size); `v-model:bookmarks` follows
 *   tabs added or taken off in the book.
 * - Actions through a template ref, or the default slot's props: goTo / next / prev,
 *   zoomIn / zoomOut / zoomTo / resetZoom, toggleFullscreen / exitFullscreen, play / pause. The
 *   ref's `book` is the underlying Flipbook (null until mounted), e.g. for `<FlipbookThumbnails :book>`.
 * - Controls laid over the book go in the default slot (carried into fullscreen with it). The slot
 *   wrapper ignores pointer events; give buttons `pointer-events: auto`.
 * - With `nav-buttons`, the `#prev` and `#next` slots draw what the built-in buttons show (their
 *   props: `{ disabled }`); see `navIcons` in bookturn/dom.
 * - With `slider`, `#slider-thumb` draws its thumb and `#slider-tip` what shows beside it while it is
 *   dragged (its props: `{ spread, total, label }`, `label` being the text shown otherwise).
 * - Pages are images (`pages` array) or anything else (`#page` slot, `pages` as a count).
 */
const props = withDefaults(
  defineProps<{
    aspectRatio?: number;
    /** An image of another shape than the page: 'contain' (whole, with margins) or 'cover' (cropped) */
    imageFit?: 'contain' | 'cover';
    /** Turn the pages by themselves, every so many ms (true: 4000); the reader turning stops it */
    autoplay?: boolean | number;
    corners?: boolean;
    cover?: boolean;
    /** 'rtl': the book opens to the left (Japanese, Chinese vertical text, Arabic, Hebrew) */
    direction?: 'ltr' | 'rtl';
    doubleTap?: boolean;
    duration?: number;
    /** The reader adds tabs beside open pages, and takes them off, in the book */
    editBookmarks?: boolean;
    /** Element to take fullscreen; defaults to this component */
    fullscreenTarget?: HTMLElement | null;
    fullscreenZIndex?: number;
    /** The first and last pages are a hardcover's boards: they turn rigid, in 3D */
    hardCover?: boolean;
    keyboard?: boolean;
    label?: string;
    maxZoom?: number;
    mode?: 'auto' | 'double' | 'single';
    /** Built-in buttons each side of the book to turn back and on; `#prev` / `#next` draw their content */
    navButtons?: boolean;
    /** Accessible names of the built-in buttons */
    navLabels?: { next?: string; prev?: string };
    /** Accessible names of the bookmark controls */
    bookmarkLabels?: { add?: (page: string) => string; rename?: (page: string) => string };
    /** Edges of the stacked pages beside the book, thick as the pages on each side */
    pageEdges?: boolean;
    pageLabel?: (page: number) => string;
    /** Image sources, or the number of pages when they are rendered through the `#page` slot */
    pages: number | PageSource[];
    paper?: PaperOption;
    /** The colour of the paper itself (see the vanilla option). Default: read from the pages */
    paperColor?: string;
    pinch?: boolean;
    /** The book is above the fold: server-rendered page images load at high priority */
    priority?: boolean;
    /** A slider under the book, to see how far in you are and go anywhere */
    slider?: boolean;
    /** Accessible name of the slider */
    sliderLabel?: string;
    /** What screen readers announce when the book shows other pages; also shown by the slider */
    spreadLabel?: (spread: [number, number], total: number) => string;
    swipe?: boolean;
    /** Keep the page in the URL fragment (`#page=12`); a string names the key */
    syncUrl?: boolean | string;
    /** With `tearable`: shaking a torn-out sheet crumples it into a ball. On unless false */
    crumple?: boolean;
    /** Pull a half-turned sheet further than paper reaches to tear it out */
    tearable?: boolean;
    wheel?: boolean;
    zoomStep?: number;
  }>(),
  {
    aspectRatio: 1 / Math.SQRT2,
    imageFit: 'contain',
    autoplay: false,
    corners: true,
    cover: true,
    direction: 'ltr',
    doubleTap: true,
    duration: 700,
    editBookmarks: false,
    fullscreenTarget: undefined,
    fullscreenZIndex: 1000,
    hardCover: false,
    keyboard: true,
    label: 'Flipbook. Use the arrow keys to turn pages.',
    maxZoom: 3,
    mode: 'auto',
    navButtons: false,
    navLabels: undefined,
    bookmarkLabels: undefined,
    pageEdges: false,
    pageLabel: (page: number) => `Page ${page}`,
    paper: 'newspaper',
    pinch: true,
    priority: false,
    slider: false,
    sliderLabel: undefined,
    spreadLabel: undefined,
    swipe: true,
    syncUrl: false,
    crumple: true,
    tearable: false,
    wheel: true,
    zoomStep: 0.5,
  },
);

const page = defineModel<number>('page', { default: 1 });
const zoom = defineModel<number>('zoom', { default: 1 });
/** Tabs marking pages; tabs added or taken off in the book come back through it */
const bookmarks = defineModel<Bookmark[]>('bookmarks');

const emit = defineEmits<{
  flipEnd: [spread: [number, number]];
  flipStart: [spread: [number, number]];
  fullscreenChange: [fullscreen: boolean];
  playingChange: [playing: boolean];
  spreadChange: [spread: [number, number]];
  tear: [spread: [number, number]];
}>();

const slots = useSlots();
const rootRef = useTemplateRef<HTMLElement>('root');
const hostRef = useTemplateRef<HTMLElement>('host');

let book: Flipbook | null = null;
/** The book itself, for what lives outside this component (FlipbookThumbnails); null until mounted */
const instance = shallowRef<Flipbook | null>(null);
const mounted = ref(false);

const total = computed(() => (typeof props.pages === 'number' ? props.pages : props.pages.length));
/** Before mounting (and on the server) the book isn't measured yet: auto counts as double */
const initialLayout = computed(() =>
  createLayout({ cover: props.cover, double: props.mode !== 'single', total: total.value }),
);
const state = shallowRef<FlipbookState>({
  canNext: initialLayout.value.next(page.value) !== null,
  canPrev: initialLayout.value.prev(page.value) !== null,
  isDouble: initialLayout.value.double,
  isFullscreen: false,
  maxZoom: props.maxZoom,
  page: page.value,
  playing: !!props.autoplay,
  spread: initialLayout.value.spreadOf(page.value),
  total: total.value,
  zoom: zoom.value,
});

/** Elements created by the book for `#page` content; the slot is teleported into each */
const mounts = shallowRef<{ el: HTMLElement; id: number; page: number }[]>([]);
let nextMountId = 0;
function renderPage(el: HTMLElement, number: number) {
  const id = nextMountId++;
  mounts.value = [...mounts.value, { el, id, page: number }];
  return () => {
    mounts.value = mounts.value.filter((mount) => mount.id !== id);
  };
}

/**
 * Where the `#prev` / `#next` and slider slots render: elements of this component's own, handed to
 * the book, which moves them into place. Kept for the component's life, so the book sees the
 * same node on every update (and none on the server)
 */
const hosts =
  typeof document === 'undefined'
    ? null
    : {
        next: document.createElement('span'),
        prev: document.createElement('span'),
        thumb: document.createElement('span'),
        tip: document.createElement('span'),
      };
for (const host of Object.values(hosts ?? {})) host.style.display = 'contents';
/** The same object while the same slots are given: the book compares each entry by identity */
let navIconsGiven: FlipbookOptions['navIcons'];
function navIcons(): FlipbookOptions['navIcons'] {
  const next = slots.next && hosts ? hosts.next : undefined;
  const prev = slots.prev && hosts ? hosts.prev : undefined;
  if (!next && !prev) return undefined;
  if (navIconsGiven?.next !== next || navIconsGiven?.prev !== prev) navIconsGiven = { next, prev };
  return navIconsGiven;
}

/** The spread the slider's tip is at, once the reader has dragged it */
const tipAt = shallowRef<{ spread: [number, number]; total: number } | null>(null);
function sliderTip(spread: [number, number], count: number) {
  tipAt.value = { spread, total: count };
  return hosts!.tip;
}
const slotted = () => ({
  navIcons: navIcons(),
  sliderThumb: slots['slider-thumb'] && hosts ? hosts.thumb : undefined,
  sliderTip: slots['slider-tip'] ? sliderTip : undefined,
});

function options(): Omit<FlipbookOptions, `on${string}`> {
  return {
    ...slotted(),
    aspectRatio: props.aspectRatio,
    imageFit: props.imageFit,
    autoplay: props.autoplay,
    bookmarks: bookmarks.value,
    corners: props.corners,
    cover: props.cover,
    direction: props.direction,
    doubleTap: props.doubleTap,
    duration: props.duration,
    editBookmarks: props.editBookmarks,
    fullscreenTarget: props.fullscreenTarget ?? rootRef.value,
    hardCover: props.hardCover,
    keyboard: props.keyboard,
    label: props.label,
    maxZoom: props.maxZoom,
    mode: props.mode,
    navButtons: props.navButtons,
    navLabels: props.navLabels,
    bookmarkLabels: props.bookmarkLabels,
    pageEdges: props.pageEdges,
    pageLabel: props.pageLabel,
    pages: props.pages,
    paper: props.paper,
    paperColor: props.paperColor,
    pinch: props.pinch,
    priority: props.priority,
    renderPage: slots.page ? renderPage : undefined,
    slider: props.slider,
    sliderLabel: props.sliderLabel,
    spreadLabel: props.spreadLabel,
    swipe: props.swipe,
    syncUrl: props.syncUrl,
    crumple: props.crumple,
    tearable: props.tearable,
    wheel: props.wheel,
    zoomStep: props.zoomStep,
  };
}

onMounted(() => {
  book = createFlipbook(hostRef.value!, {
    ...options(),
    fullscreenZIndex: props.fullscreenZIndex,
    onBookmarksChange: (value) => (bookmarks.value = value),
    onFlipEnd: (spread) => emit('flipEnd', spread),
    onFlipStart: (spread) => emit('flipStart', spread),
    onFullscreenChange: (value) => emit('fullscreenChange', value),
    onPageChange: (value) => (page.value = value),
    onPlayingChange: (value) => emit('playingChange', value),
    onSpreadChange: (spread) => emit('spreadChange', spread),
    onStateChange: (value) => (state.value = value),
    onTear: (spread) => emit('tear', spread),
    onZoomChange: (value) => (zoom.value = value),
    page: page.value,
    zoom: zoom.value,
  });
  mounted.value = true;
  instance.value = book;
  // The book clamps an out-of-range initial page, or opens where the URL says; keep the binding in step
  if (page.value !== book.state.page) page.value = book.state.page;
});
onBeforeUnmount(() => {
  book?.destroy();
  instance.value = null;
});

watch(
  () => options(),
  (value) => book?.setOptions(value),
);
// Slots that come and go (v-if) are not tracked by the watcher
let slottedWas = slotted();
onUpdated(() => {
  const now = slotted();
  const same = (Object.keys(now) as (keyof typeof now)[]).every((key) => now[key] === slottedWas[key]);
  slottedWas = now;
  if (!same) book?.setOptions(now);
});
watch(page, (value) => {
  if (!book || value === book.state.page) return;
  book.goTo(value);
  // Out of range and clamped to the page already shown: goTo reports no change, so write the
  // page actually shown back to the binding
  if (page.value !== book.state.page) page.value = book.state.page;
});
watch(zoom, (value) => {
  if (book && value !== book.state.zoom) book.zoomTo(value);
});

const goTo = (target: number) => book?.goTo(target);
const next = () => book?.next();
const prev = () => book?.prev();
const zoomIn = () => book?.zoomIn();
const zoomOut = () => book?.zoomOut();
const zoomTo = (value: number, x?: number, y?: number) => book?.zoomTo(value, x, y);
const resetZoom = () => book?.resetZoom();
const toggleFullscreen = () => book?.toggleFullscreen();
const exitFullscreen = () => book?.exitFullscreen();
const play = () => book?.play();
const pause = () => book?.pause();
const toggleBookmark = (target?: number, bookmark?: Omit<Bookmark, 'page'>) => book?.toggleBookmark(target, bookmark);

const spread = computed(() => state.value.spread);
const canPrev = computed(() => state.value.canPrev);
const canNext = computed(() => state.value.canNext);
const isDouble = computed(() => state.value.isDouble);
const isFullscreen = computed(() => state.value.isFullscreen);
const playing = computed(() => state.value.playing);

/** Default slot props; the same set as defineExpose */
const controls = computed(() => ({
  ...state.value,
  exitFullscreen,
  goTo,
  next,
  pause,
  play,
  prev,
  resetZoom,
  toggleBookmark,
  toggleFullscreen,
  zoomIn,
  zoomOut,
  zoomTo,
}));

defineSlots<{
  default?: (props: typeof controls.value) => unknown;
  /** What the built-in "on" button shows (with nav-buttons), instead of its chevron */
  next?: (props: { disabled: boolean }) => unknown;
  /** Custom page content instead of an image */
  page?: (props: { page: number; zoomed: boolean }) => unknown;
  /** What the built-in "back" button shows (with nav-buttons), instead of its chevron */
  prev?: (props: { disabled: boolean }) => unknown;
  /** What the slider's thumb shows (with slider), instead of its dot */
  'slider-thumb'?: () => unknown;
  /** What shows beside the thumb while it is dragged; `label` is the text shown otherwise */
  'slider-tip'?: (props: { label: string; spread: [number, number]; total: number }) => unknown;
}>();

defineExpose({
  book: instance,
  canNext,
  canPrev,
  exitFullscreen,
  goTo,
  isDouble,
  isFullscreen,
  next,
  pause,
  play,
  playing,
  prev,
  resetZoom,
  spread,
  toggleBookmark,
  toggleFullscreen,
  zoomIn,
  zoomOut,
  zoomTo,
});

/** Static first spread for SSR and the moment before mounting */
const fallbackPages = computed(() =>
  Object.values(initialLayout.value.sidesOf(initialLayout.value.spreadOf(page.value)[0])).filter(
    (number) => number !== null,
  ),
);
function sourceOf(number: number) {
  if (typeof props.pages === 'number') return null;
  const source = props.pages[number - 1];
  if (!source) return null;
  return typeof source === 'string'
    ? { alt: props.pageLabel(number), src: source }
    : { alt: source.alt ?? props.pageLabel(number), src: source.src };
}

const tipLabel = computed(() => {
  const at = tipAt.value;
  const label = props.spreadLabel ?? instance.value?.options.spreadLabel;
  return at?.total === total.value && label ? label(at.spread, at.total) : '';
});

const overlay: CSSProperties = { inset: '0', pointerEvents: 'none', position: 'absolute' };
const fallbackPage = computed<CSSProperties>(() => ({
  height: '100%',
  maxWidth: initialLayout.value.double ? '50%' : '100%',
}));
</script>

<template>
  <div ref="root" :style="{ height: '100%', position: 'relative', width: '100%' }">
    <div ref="host" :style="{ inset: '0', position: 'absolute' }" />

    <div
      v-if="!mounted"
      :style="{
        alignItems: 'center',
        display: 'flex',
        flexDirection: direction === 'rtl' ? 'row-reverse' : 'row',
        inset: slider ? `0 0 ${SLIDER_ROOM}px` : '0',
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'absolute',
      }"
    >
      <template v-for="number in fallbackPages" :key="number">
        <div
          v-if="slots.page"
          :style="{ ...fallbackPage, aspectRatio: String(aspectRatio), position: 'relative' }"
        >
          <slot name="page" :page="number" :zoomed="false" />
        </div>
        <img
          v-else-if="sourceOf(number)?.src"
          :src="sourceOf(number)!.src!"
          :alt="sourceOf(number)!.alt"
          :loading="priority ? 'eager' : 'lazy'"
          :fetchpriority="priority ? 'high' : undefined"
          :style="{ ...fallbackPage, aspectRatio: String(aspectRatio), objectFit: imageFit, width: 'auto' }"
        />
      </template>
    </div>

    <Teleport v-for="mount in mounts" :key="mount.id" :to="mount.el">
      <slot name="page" :page="mount.page" :zoomed="state.zoom > 1" />
    </Teleport>

    <!-- The built-in buttons' content, drawn in the nodes the book put in them -->
    <template v-if="mounted && hosts && navButtons">
      <Teleport v-if="slots.prev" :to="hosts.prev">
        <slot name="prev" :disabled="!state.canPrev" />
      </Teleport>
      <Teleport v-if="slots.next" :to="hosts.next">
        <slot name="next" :disabled="!state.canNext" />
      </Teleport>
    </template>

    <!-- The slider's content, likewise -->
    <template v-if="mounted && hosts && slider">
      <Teleport v-if="slots['slider-thumb']" :to="hosts.thumb">
        <slot name="slider-thumb" />
      </Teleport>
      <!-- Not for a spread of the book before, which this one may not have -->
      <Teleport v-if="slots['slider-tip'] && tipAt?.total === total" :to="hosts.tip">
        <slot name="slider-tip" v-bind="tipAt" :label="tipLabel" />
      </Teleport>
    </template>

    <!-- Controls laid over the book; the wrapper lets events through, buttons opt back in -->
    <div v-if="slots.default" :style="overlay">
      <slot v-bind="controls" />
    </div>
  </div>
</template>
