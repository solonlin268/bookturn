<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/wordmark-dark.png">
    <img src=".github/assets/wordmark-light.png" alt="bookturn" width="300">
  </picture>
</p>

<p align="center">
  Put catalogues, magazines and picture books on the web as books readers can really turn:<br>
  pages that bend, flick by and even tear. For plain JavaScript, React, Vue and Angular.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/bookturn"><img src="https://img.shields.io/npm/v/bookturn?color=b3401f&label=npm" alt="npm version"></a>
  <a href="https://github.com/solonlin268/bookturn/actions/workflows/ci.yml"><img src="https://github.com/solonlin268/bookturn/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1d1a16" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="https://bookturn.loons-studio.com"><b>Website &amp; live demos</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <img src=".github/assets/hero.gif" alt="The bookturn website: a book whose pages are lifted from the middle and turned" width="100%">
</p>

## What it does

<table>
  <tr>
    <td width="58%"><img src=".github/assets/anywhere.gif" alt="A page picked up from its middle and turned"></td>
    <td>
      <h3>Pick up a page anywhere</h3>
      Readers don’t have to aim for a corner. They press anywhere on a page and pull, and the fold
      follows their finger. Let go and it carries on, or falls back, the way paper would.
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="25%" valign="top">
      <img src=".github/assets/flick.gif" alt="Riffling through a book">
      <h4>Flick through</h4>
      Jump ahead and the sheets in between turn one after another, like thumbing through a book.
    </td>
    <td width="25%" valign="top">
      <img src=".github/assets/papers.gif" alt="The same page turned on bible paper, magazine paper and card">
      <h4>From onionskin to card</h4>
      Five papers: bible paper drifts and shows through, magazine paper has a sheen, card snaps over.
    </td>
    <td width="25%" valign="top">
      <img src=".github/assets/tear.gif" alt="A page torn out of the book">
      <h4>Tear a page out</h4>
      Pull a page too far and it comes away from the spine. Turn back and it’s whole again.
    </td>
    <td width="25%" valign="top">
      <img src=".github/assets/cover.gif" alt="A hard cover swinging shut">
      <h4>Hard covers</h4>
      The covers swing as stiff boards, while the pages inside bend like paper.
    </td>
  </tr>
</table>

<table>
  <tr>
    <td>
      <h3>Mark your place</h3>
      Tabs stick out of the edge at the pages they mark and turn over with them. Readers add,
      name and peel off their own, and you get every change to save. The page edges grow thicker
      as they read, so they can see how far in they are.
    </td>
    <td width="52%"><img src=".github/assets/tabs.gif" alt="Bookmark tabs turning over with their pages"></td>
  </tr>
</table>

And more: zoom that redraws pages sharp (pinch, Ctrl + scroll, double-tap), fullscreen with a
fallback on iPhone, right-to-left books, a page slider the book turns along with, a thumbnail
strip, URL sync and autoplay, built-in or your own turn buttons.

## Works with the pages you already have

Most books arrive as scans or exported page images. Put them in and they become a book; pages
can also be your own HTML.

<table>
  <tr>
    <td width="50%"><img src=".github/assets/showcase-picture-book.jpg" alt="A picture book: The Story of the Three Little Pigs"><br><b>Picture books</b></td>
    <td width="50%"><img src=".github/assets/showcase-magazine.jpg" alt="A 1929 magazine spread"><br><b>Magazines</b></td>
  </tr>
  <tr>
    <td><img src=".github/assets/showcase-catalogue.jpg" alt="A 1916 fruit catalogue"><br><b>Catalogues</b></td>
    <td><img src=".github/assets/showcase-album.jpg" alt="A photo album"><br><b>Photo albums</b></td>
  </tr>
</table>

<sub>Pictures: <i>The Story of the Three Little Pigs</i> by L. Leslie Brooke (Library of Congress);
<i>Liberty</i>, 31 August 1929 (Internet Archive, public domain); Stark Bro’s <i>Centennial Fruit
Book</i>, 1916 (National Agricultural Library via Internet Archive); photos from Unsplash by
Karsten Winegeart, Lance Pearce, Sergei Gussev, Ricardo Jimenez, Daniel Gregoire, Joseph Vary,
Eric Prouzet and Arlind Photography.</sub>

## Built to fit in

<table>
  <tr>
    <td width="33%" valign="top"><b>Just the DOM</b><br>Pages are images or your own HTML, turned with <code>clip-path</code> and 2D transforms, no WebGL: sharp at any zoom.</td>
    <td width="33%" valign="top"><b>Any framework</b><br>One engine, thin wrappers for React, Vue and Angular, and a custom element for everything else.</td>
    <td width="33%" valign="top"><b>Accessible</b><br>Keyboard turning, page numbers read out to screen readers, reduced motion respected.</td>
  </tr>
  <tr>
    <td valign="top"><b>SSR-friendly</b><br>Pages are in the HTML before hydration, so the first paint is already a book.</td>
    <td valign="top"><b>Zero dependencies</b><br>Import only the part you use; your bundler drops the rest.</td>
    <td valign="top"><b>Your own controls</b><br>Turning, zoom and fullscreen are plain methods and state, so buttons can match your site.</td>
  </tr>
</table>

## Quick start

```sh
npm install bookturn
```

```js
import { createFlipbook } from 'bookturn/dom';

createFlipbook(document.querySelector('#book'), {
  pages: ['/p1.jpg', '/p2.jpg', '/p3.jpg'],
  paper: 'magazine',
  hardCover: true,
});
```

Give `#book` a size (say `height: 600px`); the book fills it. Using React, Vue, Angular or plain HTML? See [React](#react), [Vue](#vue), [Angular](#angular) and [Web component](#web-component).
The main options can be tried, with the code to copy, in the
[playground](https://bookturn.loons-studio.com/#playground).

Using page-flip (StPageFlip) or react-pageflip today? See
[Moving from page-flip](https://bookturn.loons-studio.com/migrate-from-page-flip/).

## Documentation

[Browsers](#browsers) ·
[Install](#install) · [Entry points](#entry-points) · [Plain JavaScript](#plain-javascript) ·
[Web component](#web-component) · [React](#react) · [Vue](#vue) · [Angular](#angular) ·
[Turning and zooming](#turning-and-zooming) · [Thumbnails](#thumbnails) ·
[Turn buttons](#turn-buttons) · [Page slider](#page-slider) · [Page edges](#page-edges) · [Bookmarks](#bookmarks) ·
[URL and autoplay](#url-and-autoplay) · [Hard covers](#hard-covers) ·
[Right-to-left books](#right-to-left-books) · [Keyboard and screen readers](#keyboard-and-screen-readers) ·
[Tearing pages out](#tearing-pages-out) · [HTML pages](#html-pages-and-the-back-of-a-sheet) ·
[Long books](#long-books) · [Fullscreen](#fullscreen) · [Engine](#engine) ·
[Development](#development) · [License](#license)

## Browsers

Tested on every change in Chromium, WebKit (Safari) and Firefox, on desktop and with touch.
Current versions of Chrome, Edge, Safari (including iOS) and Firefox are supported; it uses
`clip-path`, pointer events and, for hard covers, CSS 3D transforms.

## Install

```sh
npm install bookturn
```

## Entry points

One package with a separate import path for each use. Your bundler only includes what you import. React, Vue and Angular are optional peer dependencies. `bookturn/angular` needs Angular 21 or later; the
other entry points install and work beside any version.

| Import | For |
|---|---|
| `bookturn/dom` | Plain JavaScript, or any framework: `createFlipbook(element, options)` |
| `bookturn/element` | Plain HTML: the `<book-turn>` custom element |
| `bookturn/react` | React 18+ component, controlled or uncontrolled (SSR-friendly) |
| `bookturn/vue` | Vue 3 component with `v-model` and slots (SSR-friendly) |
| `bookturn/angular` | Angular 21+ component with two-way binding and templates (SSR-friendly) |
| `bookturn` | The framework-free engine underneath, for writing your own renderer |

## Plain JavaScript

```js
import { createFlipbook } from 'bookturn/dom';

const book = createFlipbook(document.querySelector('#book'), {
  pages: ['/p1.jpg', '/p2.jpg', '/p3.jpg'],
  paper: 'magazine',
  onStateChange: (state) => {
    prevButton.disabled = !state.canPrev;
    nextButton.disabled = !state.canNext;
  },
});
nextButton.onclick = () => book.next();
```

The container must have a size; the book fills it. The container is also what goes fullscreen, so controls placed inside it come along. For HTML pages, pass the page count and `renderPage: (element, page) => { element.innerHTML = … }`.

Methods: `goTo`, `next`, `prev`, `zoomIn`, `zoomOut`, `zoomTo`, `resetZoom`, `toggleFullscreen`, `enterFullscreen`, `exitFullscreen`, `toggleBookmark`, `play`, `pause`, `setOptions`, `subscribe`, `destroy`, plus the `state`, `bookmarks` and `options` (defaults filled in) getters.
Callbacks: `onPageChange`, `onSpreadChange`, `onFlipStart`, `onFlipEnd`, `onTear`, `onZoomChange`, `onFullscreenChange`, `onBookmarksChange`, `onPlayingChange`, `onStateChange`.

`book.subscribe(listener)` follows the book from outside without taking over its callbacks: the
listener is called (with no arguments) after anything in `state`, `bookmarks` or `options` may have
changed, and reads what it needs from the book. It returns a function that stops it. The
[thumbnail strip](#thumbnails) is built on it.

## Web component

```html
<book-turn pages="p1.jpg p2.jpg p3.jpg" paper="magazine" style="height: 600px">
  <button onclick="this.parentElement.next()">Next</button>
</book-turn>

<script type="module">
  import { defineBookTurn } from 'https://esm.sh/bookturn/element';
  defineBookTurn();
</script>
```

Attributes: `pages` (URLs separated by spaces, optionally with commas as in `a.jpg, b.jpg` — like `srcset`, a comma alone does not separate, so URLs that contain commas stay intact; or a JSON array; or a page count), `page`, `mode`, `cover="false"`, `paper`, `paper-color`, `aspect-ratio` (e.g. `3/4`), `image-fit="cover"`, `duration`, `max-zoom`, `label`, `tearable`, `crumple="false"`, `direction="rtl"`, `hard-cover`, `page-edges`, `nav-buttons` (children with `slot="prev"` / `slot="next"` become their icons; see [Turn buttons](#turn-buttons)), `slider` (a child with `slot="slider-thumb"` becomes its thumb; see [Page slider](#page-slider)), `edit-bookmarks`, `bookmarks` (a JSON array, e.g. `bookmarks='[{"page": 6, "label": "Letters"}]'`), `sync-url` (its value names the key, e.g. `sync-url="issue"`; empty: `page`), `autoplay` (its value is the ms per spread; empty: 4000), and `no-corners`, `no-swipe`, `no-wheel`, `no-keyboard`, `no-pinch`, `no-double-tap`. Set any other option through the `options` property, once `defineBookTurn()` has run.
Events: `pagechange`, `spreadchange`, `flipstart`, `flipend`, `tear`, `zoomchange`, `fullscreenchange`, `bookmarkschange`, `playingchange`, `bookchange` (the value is in `event.detail`). The element has the same methods as `createFlipbook`, and `book`: the underlying Flipbook while connected (`bookchange` tells when it is made or destroyed).

## React

```tsx
import { useState } from 'react';
import { Flipbook } from 'bookturn/react';

export function Reader({ pages }: { pages: string[] }) {
  const [page, setPage] = useState(1);
  return (
    <div style={{ height: 600 }}>
      <Flipbook pages={pages} page={page} onPageChange={setPage} paper="magazine">
        {({ prev, next, canPrev, canNext }) => (
          <>
            <button style={{ pointerEvents: 'auto' }} disabled={!canPrev} onClick={prev}>‹</button>
            <button style={{ pointerEvents: 'auto' }} disabled={!canNext} onClick={next}>›</button>
          </>
        )}
      </Flipbook>
    </div>
  );
}
```

- `page` / `onPageChange` and `zoom` / `onZoomChange` work controlled, or leave them out (`defaultPage`) for an uncontrolled book. When controlled, the book follows the prop: a gesture turns the page and asks through `onPageChange`, and if you keep the old value the book turns back. A controlled value out of range is reported back clamped.
- HTML pages: `pages={12}` with `renderPage={(page, { zoomed }) => <MyPage number={page} />}`. They are rendered through portals, so they share your app's state and context.
- `navIcons={{ prev: <ArrowLeft />, next: <ArrowRight /> }}` draws the built-in buttons' content (with `navButtons`), through portals like pages. See [Turn buttons](#turn-buttons). `sliderThumb` and `sliderTip` do the same for the [page slider](#page-slider).
- `ref` gives the same methods as `createFlipbook` plus the current state, and `book`, the underlying Flipbook (for `<FlipbookThumbnails>`). All other options are props.
- Passing a new but identical `pages` array on every render is fine; pages are compared by content. So is `bookmarks`: pass it with `onBookmarksChange` to keep what the reader marks (see [Bookmarks](#bookmarks) for how the two stay in step).

## Vue

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Flipbook } from 'bookturn/vue';

const page = ref(1);
const pages = ['/p1.jpg', '/p2.jpg', { src: '/p3.jpg', srcLarge: '/p3@2x.jpg', alt: 'Contents' }];
</script>

<template>
  <!-- The book fills its parent: give the parent a size -->
  <div style="height: 600px">
    <Flipbook v-model:page="page" :pages="pages" paper="magazine">
      <template #default="{ prev, next, canPrev, canNext }">
        <button style="pointer-events: auto" :disabled="!canPrev" @click="prev">‹</button>
        <button style="pointer-events: auto" :disabled="!canNext" @click="next">›</button>
      </template>
    </Flipbook>
  </div>
</template>
```

HTML pages: pass the page count and render each page through the `#page` slot.

```vue
<Flipbook :pages="12">
  <template #page="{ page }"><MyPage :number="page" /></template>
</Flipbook>
```

The other slots: the default one for controls laid over the book, `#prev` / `#next` for the
[turn buttons](#turn-buttons), and `#slider-thumb` / `#slider-tip` for the [page slider](#page-slider).

### Props

| Prop | Default | |
|---|---|---|
| `pages` | — | Image sources (`string` or `{ src, srcLarge?, thumb?, alt? }`, `null` for a blank page), or a page count when using `#page` |
| `mode` | `'auto'` | `'auto'` (two pages when the container is landscape), `'double'`, `'single'` |
| `cover` | `true` | Double mode: page 1 alone, then 2–3, 4–5… `false` pairs 1–2, 3–4… |
| `navButtons` | `false` | Buttons each side of the book to turn back and on. See [Turn buttons](#turn-buttons) |
| `navLabels` | — | Their accessible names, `{ prev, next }`. Default `'Previous page'`, `'Next page'` |
| `bookmarkLabels` | — | Names of the bookmark controls, from the page's label: `{ add, rename }`, e.g. ``{ add: (page) => `Bookmark ${page}` }``. Default `'Add a bookmark: Page 3'`, `'Name the bookmark: Page 3'` |
| `navIcons` | — | Vanilla: what they show instead of the chevrons, `{ prev?, next? }`, each a Node or an HTML string. In Vue the `#prev` / `#next` slots, in React `ReactNode`s, in Angular [templates](#angular). See [Turn buttons](#turn-buttons) |
| `slider` | `false` | A slider under the book: shows how far in the reader is and goes anywhere. See [Page slider](#page-slider) |
| `sliderLabel` | `'Page'` | Its accessible name |
| `sliderThumb` | — | Vanilla: what its thumb shows instead of the dot, a Node or an HTML string. In Vue the `#slider-thumb` slot, in React a `ReactNode`, in Angular a [template](#angular), in `<book-turn>` a child with `slot="slider-thumb"`. See [Page slider](#page-slider) |
| `sliderTip` | — | `(spread, total) => Node \| string \| null`: what shows beside the thumb while it is dragged; `null` for the text of `spreadLabel`. In Vue the `#slider-tip` slot, in Angular a [template](#angular), in React it returns a `ReactNode` |
| `pageEdges` | `false` | Page edges beside the book, thick as the pages on each side. See [Page edges](#page-edges) |
| `hardCover` | `false` | The first and last pages are boards: they turn rigid, in 3D. See [Hard covers](#hard-covers) |
| `direction` | `'ltr'` | `'rtl'`: the book opens to the left. See [Right-to-left books](#right-to-left-books) |
| `paper` | `'newspaper'` | How the paper moves and looks: `'newspaper'` (thin, slow, ink shows through), `'book'` (uncoated, the middle), `'magazine'` (coated, quicker, glossy fold), `'cardstock'` (stiff, snaps over, hard to tear), `'bible'` (onionskin: see-through, drifts, tears easily), or `{ base?, ...overrides }` (see `Paper`) |
| `paperColor` | read from the pages | The colour of the paper itself, for the page edges, what a torn-out page leaves behind and its torn rim. By default it is read from the margins of image pages (same origin, a data URL or CORS) or the background of custom pages, leaving out the covers |
| `aspectRatio` | `1 / √2` | Page width / height; every page is the same size |
| `imageFit` | `'contain'` | How an image of another shape fits the page: `'contain'` shows all of it, `'cover'` fills the page and crops the rest. The margins `'contain'` leaves take the colour of the image's own edges (white if it can't be read: another origin without CORS) |
| `duration` | `700` | Turn duration in ms; `0` disables animation |
| `corners` / `swipe` / `wheel` / `keyboard` / `pinch` / `doubleTap` | `true` | Turn individual interactions off. See [Turning and zooming](#turning-and-zooming) |
| `tearable` | `false` | Tear pages out: see [Tearing pages out](#tearing-pages-out) |
| `crumple` | `true` | With `tearable`: shake a torn-out page and it crumples into a ball; `false` turns that off. See [Crumpling](#crumpling) |
| `v-model:bookmarks` | — | Tabs marking pages: `{ page, color?, label? }`. See [Bookmarks](#bookmarks) |
| `editBookmarks` | `false` | The reader adds and takes off tabs in the book |
| `syncUrl` | `false` | Keep the page in the URL fragment (`#page=12`); a string names the key. See [URL and autoplay](#url-and-autoplay) |
| `autoplay` | `false` | Turn the pages by themselves: `true` (every 4 s) or the ms per spread. See [URL and autoplay](#url-and-autoplay) |
| `maxZoom` / `zoomStep` | `3` / `0.5` | |
| `fullscreenTarget` | the component | Element to take fullscreen (e.g. a wrapper that includes your own controls) |
| `fullscreenZIndex` | `1000` | Only for browsers without popover (iOS 16 and earlier); see [Fullscreen](#fullscreen) |
| `priority` | `false` | Load the first visible pages at high priority (when the book is the LCP element) |
| `label` / `pageLabel` | English | Accessible names |
| `spreadLabel` | `Pages 2–3 of 12` | What screen readers announce when other pages show, and what the slider names as it is dragged: `(spread, total) => string` |

`v-model:page`, `v-model:zoom`, `v-model:bookmarks`. Events: `flipStart`, `flipEnd`, `tear`, `spreadChange`, `fullscreenChange`, `playingChange`.
Exposed methods, also passed as default-slot props: `goTo`, `next`, `prev`, `zoomIn`, `zoomOut`, `zoomTo`, `resetZoom`, `toggleFullscreen`, `exitFullscreen`, `toggleBookmark`, `play`, `pause`, plus `spread`, `canPrev`, `canNext`, `isDouble`, `isFullscreen`, `playing`. The template ref also has `book`, the underlying Flipbook (null until mounted), which `<FlipbookThumbnails>` takes.

## Angular

```ts
import { Component, signal } from '@angular/core';
import { Flipbook, FlipbookControlsTemplate } from 'bookturn/angular';

@Component({
  selector: 'app-reader',
  imports: [Flipbook, FlipbookControlsTemplate],
  template: `
    <!-- The book fills its parent: give the parent a size -->
    <div style="height: 600px">
      <bookturn-flipbook [pages]="pages" [(page)]="page" paper="magazine">
        <ng-template bookturnControls let-book>
          <button style="pointer-events: auto" [disabled]="!book.canPrev" (click)="book.prev()">‹</button>
          <button style="pointer-events: auto" [disabled]="!book.canNext" (click)="book.next()">›</button>
        </ng-template>
      </bookturn-flipbook>
    </div>
  `,
})
export class Reader {
  readonly page = signal(1);
  readonly pages = ['/p1.jpg', '/p2.jpg', { src: '/p3.jpg', srcLarge: '/p3@2x.jpg', alt: 'Contents' }];
}
```

For Angular 21 and later, with or without zone.js. Standalone components: import what a template uses,
or all of it with `FLIPBOOK_IMPORTS`.

HTML pages: pass the page count and draw each page in a `bookturnPage` template.

```html
<bookturn-flipbook [pages]="12">
  <ng-template bookturnPage let-page let-zoomed="zoomed"><my-page [number]="page" /></ng-template>
</bookturn-flipbook>
```

| Template | Class to import | Draws |
|---|---|---|
| `bookturnPage` | `FlipbookPageTemplate` | A page: `let-page`, `let-zoomed="zoomed"` |
| `bookturnControls` | `FlipbookControlsTemplate` | Controls laid over the book: `let-book` has its state and actions. Other content of the element is laid over it too |
| `bookturnPrev` / `bookturnNext` | `FlipbookPrevTemplate` / `FlipbookNextTemplate` | The [turn buttons](#turn-buttons)’ content: `let-disabled="disabled"` |
| `bookturnSliderThumb` | `FlipbookSliderThumbTemplate` | The [slider](#page-slider)’s thumb |
| `bookturnSliderTip` | `FlipbookSliderTipTemplate` | What shows beside the thumb: `let-spread`, `let-total="total"`, `let-label="label"` |

- `[(page)]`, `[(zoom)]` and `[(bookmarks)]` are two-way. A `page` or `zoom` out of range comes back clamped. With a one-way `[page]` the reader still turns the pages: to keep a book where it is, turn it back with `goTo`.
- The other [options](#props) are inputs; on/off ones work as bare attributes (`navButtons`, `[wheel]="false"`). Outputs: `flipStart`, `flipEnd`, `tear`, `spreadChange`, `stateChange`, `fullscreenChange`, `playingChange`.
- Through a template reference (`#book`) or `viewChild(Flipbook)`: the same methods as `createFlipbook`, `state()`, and `book()`, the underlying Flipbook (null until rendered in a browser).
- The first spread is in the server’s HTML, and hydration keeps it until the book takes over.

## Turning and zooming

What readers can do in the book itself, and the option that turns it off:

| | | Option |
|---|---|---|
| **Drag** | Press anywhere on a page and pull; let go and it turns or falls back. With two pages showing, the right one turns on and the left one back; with a single page, a drag anywhere on it turns either way. Swiping up or down scrolls the page around the book | `swipe` |
| **Corners** | Point at a corner and it lifts; click or drag it to turn | `corners` |
| **Wheel** | A page per scroll. While the pointer is on the book the page around it doesn't scroll: on a page that has to, set `wheel: false` | `wheel` |
| **Keys** | Once the book has focus. See [Keyboard and screen readers](#keyboard-and-screen-readers) | `keyboard` |
| **Pinch** | Two fingers, or Ctrl + wheel (a trackpad pinch), zoom at that point | `pinch` |
| **Double-tap** | Or a double-click: twice the size at that point, and back | `doubleTap` |

Zoomed in, a drag or the wheel moves around the page, up to `maxZoom`. An image page with a
`srcLarge` loads it then.

The [turn buttons](#turn-buttons), [page slider](#page-slider), [thumbnails](#thumbnails) and reader's
[bookmarks](#bookmarks) are off until you ask for them.

## Thumbnails

A strip of page thumbnails that shows where the reader is and takes them anywhere: click a
thumbnail and the book riffles there. It is a separate piece linked to a book, so the book keeps
its size and the strip can go anywhere on the page: under the book, beside it, in a drawer.

```js
import { createFlipbook, createThumbnails } from 'bookturn/dom';

const book = createFlipbook(document.querySelector('#book'), { pages });
const strip = createThumbnails(document.querySelector('#strip'), book, { size: 72 });
// strip.setOptions({ orientation: 'vertical' }); strip.destroy();
```

```vue
<Flipbook ref="book" :pages="pages" />
<FlipbookThumbnails :book="book" :size="72" />
```

```tsx
const book = useRef<FlipbookControls>(null);
<Flipbook ref={book} pages={pages} />
<FlipbookThumbnails book={book} size={72} />
```

```html
<book-turn id="book" pages="…"></book-turn>
<book-turn-thumbnails for="book" size="72"></book-turn-thumbnails>
```

`<book-turn-thumbnails>` is registered by `defineBookTurn()`; `orientation`, `size` and `label` are
attributes, `renderThumbnail` goes through its `options` property. Vue and React take the options
as props, Angular (`<bookturn-thumbnails [book]="book">`) as inputs. Their `book` can also be a Flipbook from `createFlipbook`.

| Option | Default | |
|---|---|---|
| `size` | `96` | Height of a thumbnail in CSS pixels; the width follows the book's `aspectRatio` |
| `orientation` | `'horizontal'` | `'vertical'` stacks the spreads and fills the container's height |
| `renderThumbnail` | — | `(page) => string \| HTMLElement \| null`: an image URL, an element, or `null` for the page number. Use it for HTML pages |
| `label` | `'Pages'` | Accessible name of the strip |

What each thumbnail shows: an image page its `thumb` (a smaller image, if you have one:
`{ src, thumb }`) or else its `src`; a blank page (`null`) blank paper; an HTML page its number,
unless `renderThumbnail` draws it. Images load only once they come near the visible part of the
strip.

The strip follows the book: grouped by spread in double mode (the cover alone), one page at a time
in single mode, read right to left for an `'rtl'` book, and built again whenever the layout or the
pages change. The spread showing is marked, and kept scrolled into view; after the reader scrolls
the strip themselves it is left alone for a moment. Bookmarked pages carry a small ribbon in their
tab's colour.

It is one tab stop (a `listbox`): the arrow keys move between spreads, Enter or Space goes there,
Home and End go to the first and last. Each spread is named by the book's `spreadLabel`, followed
by the names of its bookmarks. Its look is plain CSS at zero specificity, easy to override; colours
come from `--bookturn-thumbnails-accent` (the mark under the spread showing; default
`currentColor`) and `--bookturn-thumbnails-paper` (default white). Elements: the strip
`[data-bookturn-thumbnails]`, a spread `[role="option"]` (`aria-selected="true"` when showing), a
page `[data-page]`, a ribbon `[data-mark]`.

Destroying the book first is fine; destroy the strip too to remove it. The wrappers do both for
you.

## Turn buttons

`navButtons: true` puts a round button at each side of the book: back on the left, on to the
right, the other way round in a right-to-left book. A button is disabled when the book can't go that
way, and fades out (and leaves the tab order) while zoomed in. The book shrinks a little to keep
clear of them; on a narrow screen they sit over its edges.

They are plain buttons styled by a zero-specificity stylesheet, so any CSS of yours wins. Size and
colours come from custom properties on the book's container:

```css
.my-book {
  --bookturn-nav-size: 44px;
  --bookturn-nav-background: #fff;
  --bookturn-nav-color: #222;
}
.my-book [data-bookturn-nav]:disabled { opacity: 0.2; }
/* [data-bookturn-nav="prev" | "next"], [data-side="left" | "right"] */
```

### Icons of your own

The library keeps the buttons (placement, side, disabled, hiding while zoomed, names, tab order);
you can give what they show:

```js
createFlipbook(el, {
  navButtons: true,
  navIcons: { prev: '<svg …>…</svg>', next: document.querySelector('#my-next-icon') },
});
```

```vue
<Flipbook :pages nav-buttons>
  <template #prev><ArrowLeft /></template>
  <template #next="{ disabled }"><ArrowRight :class="{ dim: disabled }" /></template>
</Flipbook>
```

```tsx
<Flipbook pages={pages} navButtons navIcons={{ prev: <ArrowLeft />, next: <ArrowRight /> }} />
```

```html
<book-turn pages="…" nav-buttons>
  <svg slot="prev" …>…</svg>
  <svg slot="next" …>…</svg>
</book-turn>
```

- **Draw them for a left-to-right book**: `prev` pointing back (left), `next` pointing on (right).
  In a `direction: 'rtl'` book the buttons swap sides and their content is mirrored with them, like
  the book itself, so the arrows still point outwards. The default chevrons work the same way. To
  draw something that must not be mirrored (text), turn it off and style by side yourself:
  `[data-bookturn-nav-icon] { transform: none }`, then `[data-side="left" | "right"]`.
- A string is HTML (`innerHTML`): pass trusted markup only. A Node is moved into the button, not
  copied (a `DocumentFragment` is copied), and taken out again when `setOptions` replaces it, when
  `navButtons` goes off, or on `destroy()`. Leave an entry out for the chevron.
- The content sits in a `[data-bookturn-nav-icon]` element that is hidden from screen readers: the
  buttons keep their names from `navLabels`.
- In Vue, React and Angular the content is rendered into the buttons (Teleport, portals, templates), so it shares your
  app's state and context. The Vue slots get `{ disabled }`.
- `<book-turn>` children with `slot="prev"` / `slot="next"` (added any time) are moved into the
  buttons, back into the element when it is disconnected or `nav-buttons` is removed, and never
  shown in the element itself.

For buttons of your own, skip `navButtons` and call `prev()` / `next()`, reading `canPrev` /
`canNext` from the state (in Vue, React and Angular, the default slot, children or `bookturnControls` template get both).

## Page slider

`slider: true` puts a slider under the book, as wide as the open book. It shows how far in the reader
is, and takes them anywhere: drag along it and the book turns with it, or press anywhere on it to go
there. In a right-to-left book it runs from right to left.

The page changes as it is dragged: `onPageChange` and `onSpreadChange` report each spread it comes to,
while the sheets turning on the way count as one turn (`onFlipStart` as they set off, `onFlipEnd` where
the book comes to rest). Dragged fast, only some of the sheets in between turn, so the book keeps up.
With `syncUrl` a whole drag is one history entry.

It takes 44px of the book's height, all of which can be pressed, so it is easy to hit with a finger;
swiping up or down on it scrolls the page. From the keyboard it is a tab stop of its own: the arrow
keys move a spread, Page Up / Page Down a tenth of the book, Home / End to either end. The pages it
names while dragged (and to screen readers) come from `spreadLabel`.

Like the buttons it is styled at zero specificity, with custom properties for the colours:

```css
.my-book {
  --bookturn-slider-color: #b3401f; /* the part read and the thumb; default: the text colour */
  --bookturn-slider-track: #888;    /* the whole track, drawn at a quarter strength */
}
/* [data-bookturn-slider], and in it [data-bookturn-slider-track | -fill | -thumb | -tip];
   [data-sliding] on the slider while it is dragged */
```

The thumb stays under the finger and settles on the nearest spread when let go. The slider can be
used together with [thumbnails](#thumbnails).

### Your own thumb and tip

The thumb can be an icon, and the tip beside it while it is dragged can name the chapter or show the
page. Both are to look at: the book still does the dragging, the keyboard and the names for screen
readers.

```js
createFlipbook(container, {
  pages,
  slider: true,
  sliderThumb: '<svg …>…</svg>',
  sliderTip: ([first]) => {
    const img = document.createElement('img');
    img.src = `/thumbs/${first}.jpg`;
    img.alt = '';
    return img;
  },
});
```

```vue
<Flipbook :pages="pages" slider>
  <template #slider-thumb><BookmarkIcon /></template>
  <template #slider-tip="{ spread, total, label }">{{ chapterOf(spread[0]) }} · {{ label }}</template>
</Flipbook>
```

```tsx
<Flipbook pages={pages} slider sliderThumb={<BookmarkIcon />} sliderTip={([first]) => <Chapter page={first} />} />
```

```html
<book-turn pages="…" slider><svg slot="slider-thumb" …>…</svg></book-turn>

<script type="module">
  import { defineBookTurn } from 'https://esm.sh/bookturn/element';
  defineBookTurn();
  // After defineBookTurn(): before it, the element does not know the property yet
  document.querySelector('book-turn').options = { sliderTip: ([first]) => `Chapter ${chapterOf(first)}` };
</script>
```

- `spread` is the two page numbers (the same number twice for a page on its own). The function is
  called once for each spread the thumb comes to, not on every move.
- A string is HTML: pass trusted markup only. For plain text from elsewhere return
  `document.createTextNode(text)`. A Node is moved in, and taken out again when it is replaced, when
  `slider` goes off, or on `destroy()`.
- The tip keeps its dark box; style it away with `[data-bookturn-slider-tip]`. Return `null` (in
  Vue, print `label`) to show the usual text.
- Keep the thumb within the slider's 44px. It is centred on its place and, unlike the buttons'
  icons, not mirrored in an `rtl` book.

## Page edges

`pageEdges: true` draws the edges of the stacked pages on either side of the open book, as you
would see them on a real one: the pages already read on the left, those still to come on the right.
The book's thickness (a hair per sheet, up to a limit, so a long book doesn't take over the page) is
shared out between the two sides, so the left grows and the right shrinks as you read. In single-page
mode only the pages to come are shown.

They are only to look at: a drag that starts on them turns a page like any other. To jump through the
book, give readers the [slider](#page-slider), [thumbnails](#thumbnails) or [bookmarks](#bookmarks),
or call `goTo`. The stacks take a little room beside the book, which is made a little smaller to fit.

## Bookmarks

`bookmarks` marks pages with tabs, like sticky notes standing out of the fore-edge. Each stands out
on the side of the book its page is on (beyond the page edges, if shown), so as you read past one
it moves across. Its `label` is printed on it; click it to go to its page.

```js
createFlipbook(el, {
  pages,
  bookmarks: [{ page: 6, label: 'Letters' }, { page: 12, color: '#9fd0cf' }],
  editBookmarks: true,
  onBookmarksChange: (bookmarks) => save(bookmarks),
});
book.toggleBookmark();                  // the page shown (the first of two)
book.toggleBookmark(12, { label: 'Ch. 3' });
```

With `editBookmarks: true` the reader marks pages in the book:

- **Add:** point at the fore-edge beside an open page and a tab to come shows there; click it to
  stick it on (on touch: tap the fore-edge, then the tab). It is named after its page.
- **Rename:** double-click a tab, or press F2 on it (on touch: tap the tab of a page that is
  open), and type on it, the tab growing as the name does. Enter keeps the name, Escape leaves it
  as it was, and an empty name goes back to the page label.
- **Take off:** point at a tab and click its × (from the keyboard: Delete or Backspace on it; on
  touch: press and hold it).

A tab is stuck on its page: while the page lies open, part of it lies over the page's edge; in the
stack, it comes out from between the pages. As its sheet turns, the tab goes over with it, folding
along with the paper (a hard cover swings it round). When its page is torn out, the tab flies off
with the sheet and stays gone until the book turns again and the page is back (the bookmark itself
stays in the list). Without a
`color`, a tab takes one by its page number, so it keeps it as others come and go.

The book takes a new `bookmarks` list when you pass one that differs (by content) from the last one
you passed, and otherwise keeps what the reader did, reporting every change through
`onBookmarksChange`. Unlike `page`, it does not snap back when you keep the old value: store the
reported list (or pass a new one) to stay in step. In Vue, replace the array rather than changing it
in place. Tabs take a little room beside the book, which is made a little smaller to fit.

## URL and autoplay

`syncUrl: true` keeps the page in the URL fragment, `#page=12`, so a shared link opens the book
there, and the browser's back and forward buttons go through the spreads the reader has been to.

- A page in the URL wins over the `page` option. One out of range is clamped like `goTo`, and the
  URL tidied in place (`#page=99` becomes `#page=12` without a new history entry).
- The URL is written once the book has settled on new pages: one history entry per change, however
  many sheets a riffle turns, and none for a turn the reader takes back. A URL without the key
  means the page the book opened at.
- The fragment is read as `key=value&key=value`, and only the book's own part is ever rewritten, so
  it can share the fragment with other state. Give a string to use another key: two books on one
  page need two keys (`syncUrl: 'left'`, `syncUrl: 'right'`). A fragment in another form, such as
  an anchor (`#chapter-2`) or a hash router's path, is never written to.
- Changing the URL yourself (a link, `location.hash = 'page=5'`) moves the book.
- `syncUrl: false` stops it; the URL is left as it is.

`autoplay: true` turns the pages by themselves, a spread every 4 seconds (or give the ms), and
stops at the last spread. `play()` and `pause()` start and stop it (`play()` from the last spread
starts over), `state.playing` says whether it is on and `onPlayingChange` reports every change.

- A mouse over the book, or focus inside it, holds the next turn back (the interval starts over
  once it leaves); so does a hidden tab.
- Anything else that moves the book stops autoplay for good: a drag, a corner, a key, the wheel, a
  tab, the slider, `goTo` / `next` / `prev`. It never turns while a sheet is held or moving, or
  while the book is zoomed in.
- Only a new `autoplay` value starts or stops it: passing the same value again (as frameworks do on
  every render) leaves autoplay stopped by the reader stopped. In Vue, React and Angular, bind it to state
  and set that state from `playingChange` / `onPlayingChange`, as the demos do.
- With `syncUrl`, autoplay's turns update the URL in place rather than adding a history entry each.
- Turns follow the usual animation rules: with `prefers-reduced-motion`, pages change without the
  turning animation.

## Hard covers

`hardCover: true` binds the book in boards. The sheet that carries page 1 (and page 2 on its back)
and the one that carries the last page turn as rigid boards: they rotate about the spine in 3D
instead of bending, the face darkening as it turns edge-on, the board's thickness showing along its
free edge, and its shadow falling on the page beside it. Dragging keeps the edge under the pointer;
everything else (corners, swipes, riffling through many pages) works as for paper. Boards never tear.
The pages inside stay paper.

With `cover: false` in double mode, page 1 and the last page never turn, so there is no board to
turn. The 3D rotation needs CSS 3D transforms, which every current browser has.

## Right-to-left books

`direction: 'rtl'` makes a book that opens to the left, the way Japanese manga, books in Chinese
vertical text, Arabic and Hebrew are read: the binding is on the right, page 2 sits right of the
spine and page 3 left of it, and pages turn from left to right. Only the book is mirrored, never the
pages: images and HTML read the normal way round. Page numbers, `next` and `prev`, and every event
keep their meaning (`next` is still the following page). The ← key turns forward, → back.

## Keyboard and screen readers

Once the book has focus: ← → turn (reversed in a right-to-left book), Page Up / Page Down turn back
and forward, Home / End go to the first and last page, + − 0 zoom. `keyboard: false` turns them
off. The [turn buttons](#turn-buttons), [slider](#page-slider), [thumbnails](#thumbnails) and
[bookmark tabs](#bookmarks) are tab stops with keys of their own. The book is a labelled region (`label`); whenever it shows other pages, screen readers hear
the new ones (`spreadLabel`, through a polite live region). With `prefers-reduced-motion`, pages
change without the turning animation.

Every word the book puts on screen or reads out is an option, so a book in another language says
nothing in English:

```ts
createFlipbook(el, {
  label: '翻頁書，用方向鍵翻頁',
  pageLabel: (page) => `第 ${page} 頁`,
  spreadLabel: ([start, end], total) => `第 ${start}–${end} 頁，共 ${total} 頁`,
  navLabels: { prev: '上一頁', next: '下一頁' },
  sliderLabel: '頁面',
  bookmarkLabels: { add: (page) => `在${page}加書籤`, rename: (page) => `為${page}的書籤命名` },
});
```

The thumbnail strip takes `label` (default `'Pages'`) and uses the book's `pageLabel` and `spreadLabel`.

## Tearing pages out

With `tearable` on, hold a sheet partway through a turn (by a corner or anywhere on the page) and keep
pulling it further than the paper can reach: it tears away from the spine as far as you pull, in
small jerks, and once you pull far enough it comes out with a ragged edge. The torn sheet hangs from
the pointer and swings as you move it. When you let go, it drifts down like paper, springing partly
open as it falls.

- It counts as a turn. `onFlipStart`, `onPageChange` and `onTear` (with the new spread) fire as it
  tears, and `onFlipEnd` fires once it has fallen away.
- The page that was on the back of the torn sheet is gone. In its place the page underneath shows,
  until the book turns again; then every page is back.
- Pulling past the book's edge at the very start or end of a turn doesn't tear, because that is
  how people normally turn pages. A hovering mouse never tears either.
- The tear goes as far as you pull: hold still and it stops; ease off and it stays torn that far
  (letting go before it is through puts the sheet back whole).
- How hard it is to tear depends on the paper: `tearSlack` (how far beyond reach you can pull before
  it starts) and `tearReach` (how much further it takes to tear right through), both as a fraction
  of page width. Bible paper tears at a touch, cardstock takes a real pull.

### Crumpling

Readers can crumple a page they have torn out (`crumple: false` turns this off). Still holding it, they shake it back
and forth: it wrinkles, and each stroke presses it further together until it is a ball. Let go and it
is thrown the way the hand was going, bounces and rolls off. A page that wasn't shaken drifts down as
usual, and one only wrinkled a little does too.

- It is part of the same tear: no event of its own, `onFlipEnd` comes once the ball is gone, and the
  page is back when the book turns again.
- Every facet of the ball is a copy of its part of the page (HTML pages: a snapshot, like the one on
  the [back of a sheet](#html-pages-and-the-back-of-a-sheet), cut into fewer facets).

## HTML pages and the back of a sheet

On thin paper the ink of a page shows faintly through the back of a turning sheet. Image pages draw their own image there; HTML pages get a copy of the page taken when the sheet lifts, mirrored and faint. The copy can't be used: it is `inert`, hidden from assistive technology, and has no `id`, `name`, `for` or `form`, so it is never clicked, read twice or submitted. Your page is not rendered a second time, so components don't mount twice.

It is a snapshot: what changes on the page during the turn (a second or so) isn't reflected. Typed form values and 2D canvases are copied; video, iframes and WebGL canvases come out blank. With `paper` set to a custom paper whose `ghost` and `showThrough` are `0`, no copy is made.

## Long books

A book of thousands of pages costs what a short one does. Only the pages showing are in the document, with the spreads either side of them once the browser is idle, so far pages are never requested or drawn (and with HTML pages, never mounted by your framework).

A jump riffles through every sheet in between as long as that fits in about 1.6 seconds: up to 26 sheets in double-page mode, 19 in single-page mode. A longer jump, say from page 1 to page 3000, still riffles for that long, but turns only that many sheets, spread evenly along the way, each carrying a bundle of pages over with it. The page edges and bookmark tabs follow the pages it lands on.

`demo/large.html` is a benchmark: `?n=3000&ui=react&html=1&edges=1&marks=200` (`ui` is `dom`, `vue` or `react`).

## Fullscreen

`toggleFullscreen()` uses the browser's native fullscreen when it can. When it can't, it covers the viewport instead and locks page scrolling. That happens on iPhone, where only video can go fullscreen, and in in-app browsers that reject or ignore the request. Esc leaves in both cases.

The cover goes in the browser's **top layer** (the same mechanism as `<dialog>`). It sits above everything on the page whatever the surrounding CSS is, including ancestors with `isolation`, `transform`, `filter` or `z-index`, which would otherwise trap a `position: fixed` element below headers and tab bars.

**Limitation:** browsers without the Popover API (iOS 16 and earlier) cannot use the top layer and fall back to `position: fixed` with `fullscreenZIndex` (default 1000). There, no ancestor of the fullscreen element may create a stacking context (`isolation: isolate`, `transform`, `filter`, `will-change`, a positioned element with `z-index`…), or the page can cover the book.

## Engine

`bookturn` is the layer underneath, with no DOM or framework code. `FlipEngine` keeps the state, runs the animation and interprets drags. `scene()` describes each frame as positioned, clipped layers. `bookturn/dom` renders those layers. Use the engine directly only if you want to draw the book some other way, such as on canvas or WebGL.

## Development

```sh
pnpm install
pnpm dev        # demos at http://localhost:5173 (index, vanilla.html, element.html, react.html, angular.html, large.html)
pnpm test       # unit tests (core)
pnpm test:e2e   # Playwright against the demo
pnpm build
pnpm test:angular 22   # the built package in a real Angular 22 app
```

A pull request that changes what users get carries a changeset: run `pnpm changeset`, pick patch,
minor or major (before 1.0, minor for a breaking change) and write one line for the changelog.
Merging the "Version Packages" pull request sends the release to npm's stage queue; it goes live
once a maintainer approves it there with two-factor authentication, and gets its GitHub release
within about an hour.

## License

MIT
