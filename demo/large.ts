/**
 * Large book benchmark (large.html): builds the book from the query string and exposes what a
 * measuring script needs on `window.bench`.
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, ref } from 'vue';

import type { Bookmark, Flipbook } from '../src/dom/flipbook';
import type { FlipbookControls } from '../src/react';

import { createFlipbook } from '../src/dom/flipbook';
import { Flipbook as ReactFlipbook } from '../src/react';
import VueFlipbook from '../src/vue/Flipbook.vue';
import { PAGE_RATIO } from './pages';

const query = new URLSearchParams(location.search);
const n = Math.max(1, Number(query.get('n') ?? 1000));
const ui = query.get('ui') ?? 'dom';
const html = query.get('html') === '1';
const edges = query.get('edges') === '1';
const markCount = Number(query.get('marks') ?? 0);

const form = document.querySelector<HTMLFormElement>('#controls')!;
(form.elements.namedItem('n') as HTMLInputElement).value = String(n);
(form.elements.namedItem('ui') as HTMLSelectElement).value = ui;
(form.elements.namedItem('html') as HTMLInputElement).checked = html;
(form.elements.namedItem('edges') as HTMLInputElement).checked = edges;
(form.elements.namedItem('marks') as HTMLInputElement).value = String(markCount);

const pages = html
  ? n
  : Array.from({ length: n }, (_, index) => ({ alt: `Page ${index + 1}`, src: `./large-page.svg?p=${index + 1}` }));
const bookmarks: Bookmark[] = Array.from({ length: markCount }, (_, index) => ({
  page: Math.max(1, Math.round(((index + 1) * n) / (markCount + 1))),
}));

const spreadText = document.querySelector('#spread')!;
const bench = {
  /** createFlipbook (or the wrapper's mount) to the first frame painted */
  ready: 0,
  flips: 0,
  goTo: (page: number) => controls?.goTo(page),
};
let controls: null | Pick<Flipbook, 'goTo'> = null;
(window as unknown as { bench: typeof bench }).bench = bench;

const onSpreadChange = ([start, end]: [number, number]) => {
  spreadText.textContent = `Page ${start === end ? start : `${start}–${end}`} / ${n}`;
};
const onFlipEnd = () => bench.flips++;
const host = document.querySelector<HTMLElement>('#book')!;
const started = performance.now();
const painted = () => requestAnimationFrame(() => (bench.ready = performance.now() - started));

/** A custom page: a little markup, as a real one would have */
const pageBody = (page: number) => [`Page ${page}`, 'A custom HTML page, drawn by the framework.'];

if (ui === 'vue') {
  const book = ref<null | Pick<Flipbook, 'goTo'>>(null);
  createApp({
    setup: () => () =>
      h(
        VueFlipbook,
        { aspectRatio: PAGE_RATIO, bookmarks, onFlipEnd, onSpreadChange, pageEdges: edges, pages, ref: book },
        html
          ? {
              page: ({ page }: { page: number }) =>
                h('div', { class: 'html-page' }, [h('h2', pageBody(page)[0]), h('p', pageBody(page)[1])]),
            }
          : undefined,
      ),
  }).mount(host);
  controls = { goTo: (page) => book.value?.goTo(page) };
  painted();
} else if (ui === 'react') {
  let api: FlipbookControls | null = null;
  createRoot(host).render(
    createElement(ReactFlipbook, {
      aspectRatio: PAGE_RATIO,
      bookmarks,
      onFlipEnd,
      onSpreadChange,
      pageEdges: edges,
      pages,
      ref: (value: FlipbookControls | null) => {
        api = value;
      },
      renderPage: html
        ? (page: number) =>
            createElement('div', { className: 'html-page' }, createElement('h2', null, pageBody(page)[0]), createElement('p', null, pageBody(page)[1]))
        : undefined,
    }),
  );
  controls = { goTo: (page) => api?.goTo(page) };
  // React mounts the book in a layout effect after its first render
  setTimeout(painted);
} else {
  const book = createFlipbook(host, {
    aspectRatio: PAGE_RATIO,
    bookmarks,
    onFlipEnd,
    onSpreadChange,
    pageEdges: edges,
    pages,
    renderPage: html
      ? (element, page) => {
          element.className = 'html-page';
          element.innerHTML = `<h2>${pageBody(page)[0]}</h2><p>${pageBody(page)[1]}</p>`;
        }
      : undefined,
  });
  controls = book;
  painted();
}

document.querySelector('#first')!.addEventListener('click', () => controls?.goTo(1));
document.querySelector('#last')!.addEventListener('click', () => controls?.goTo(n));
