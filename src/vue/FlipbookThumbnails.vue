<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';

import type { Flipbook } from '../dom/flipbook';
import type { Thumbnails, ThumbnailsOptions } from '../dom/thumbnails';

import { createThumbnails } from '../dom/thumbnails';

/**
 * Vue wrapper around `createThumbnails` (bookturn/dom): a strip of page thumbnails linked to a
 * `<Flipbook>`. Pass the book's template ref: `<Flipbook ref="book" … />` and
 * `<FlipbookThumbnails :book="book" />` (a Flipbook from createFlipbook works too). It can go
 * anywhere; it renders nothing until the book is mounted.
 */
const props = defineProps<{
  /** The `<Flipbook>` component (its template ref), or a Flipbook */
  book: Flipbook | null | { book: Flipbook | null } | undefined;
  /** Accessible name of the strip. Default 'Pages' */
  label?: string;
  /** Default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  /** A thumbnail of your own: an image URL, an element, or null for the page number */
  renderThumbnail?: (page: number) => HTMLElement | null | string;
  /** Height of a thumbnail in CSS pixels. Default 96 */
  size?: number;
}>();

const hostRef = useTemplateRef<HTMLElement>('host');
let strip: Thumbnails | null = null;
let linked: Flipbook | null = null;

/** Exposed refs come unwrapped through a component's template ref */
const resolve = () => {
  const value = props.book;
  if (!value) return null;
  return 'subscribe' in value ? value : value.book;
};
const options = (): ThumbnailsOptions => ({
  label: props.label,
  orientation: props.orientation,
  renderThumbnail: props.renderThumbnail,
  size: props.size,
});

function link(book: Flipbook | null) {
  if (book === linked) return;
  strip?.destroy();
  strip = null;
  linked = book;
  if (book && hostRef.value) strip = createThumbnails(hostRef.value, book, options());
}

onMounted(() => link(resolve()));
onBeforeUnmount(() => link(null));
watch(resolve, (book) => link(book));
watch(options, (value) => strip?.setOptions(value));
</script>

<template>
  <div ref="host" :style="orientation === 'vertical' ? { height: '100%' } : undefined" />
</template>
