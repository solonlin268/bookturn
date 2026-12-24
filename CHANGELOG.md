# Changelog

## 0.3.1

### Patch Changes

- c23825e: The website has moved to https://bookturn.loons-studio.com; the package's homepage and README links point there

## 0.3.0

### Minor Changes

- 74f615e: Components for Angular.
  
  **New**
  
  - `bookturn/angular`: `<bookturn-flipbook>` and `<bookturn-thumbnails>` for Angular 21 and later, with or without zone.js. Two-way `[(page)]`, `[(zoom)]` and `[(bookmarks)]`, every option as an input, templates for pages, turn buttons, the slider and controls laid over the book, and the first spread in server-rendered HTML.
- 74f615e: With `tearable` on, shake a torn-out page and it crumples into a ball, a little more with each stroke. Let go and it is thrown the way the hand was going. On by default for books with `tearable`; `crumple: false` turns it off.
- 74f615e: `imageFit`: `'cover'` lets images of another shape than the page fill it, cropped. The default, `'contain'`, still shows them whole, and the margins it leaves now take the colour of the image's own edges instead of white. Thumbnails of image pages fit the same way.

## 0.2.0

### Minor Changes

- a2afb78: A page slider, and turning by touch from anywhere on the page.
  
  **Breaking**
  
  - The page edges (`pageEdges`) are now only to look at: pressing or dragging along them no longer jumps through the book. On a phone they were too easy to hit by accident. Use the new `slider`, `createThumbnails` or bookmarks instead.
  
  **New**
  
  - `slider`: a slider under the book that shows how far in the reader is. Drag it and the book turns along; it works from the keyboard and in right-to-left books. Name it with `sliderLabel`, style it with CSS.
  - `sliderThumb` and `sliderTip`: your own thumb, and your own content beside it while it is dragged (a chapter's name, a picture of the page). Slots in Vue, nodes in React, `slot="slider-thumb"` in `<book-turn>`.
  - With one page showing, a drag that starts anywhere on the page turns it, either way.
  
  **Fixed**
  
  - A touch drag that started on a page's image or text was cancelled halfway.
  - The text of a bookmark tab shifted while its page was turning.
  - Vue: slots that come and go with `v-if` now reach the book at once.

## 0.1.1

### Patch Changes

- 8076c05: The package's homepage is now the website, https://bookturn.pages.dev, with live demos of every feature

## 0.1.0

First release.

### Turning
- Fold from any point: a corner, or anywhere on a page. Let go and it turns or falls back by where the finger is and which way it was moving (a quick flick either way decides by itself), carrying on at the speed it was let go.
- Riffle through several spreads at once; a jump through a long book is capped in sheets and time.
- Paper presets (`newspaper`, `book`, `magazine`, `cardstock`, `bible`) that differ in how fast a sheet turns and follows the finger, how far it arcs, how much shows through and how easily it tears, or your own values, with ink showing through a lifted sheet. The page edges and torn edges take the colour of the pages, read from them or set with `paperColor`.
- Hard covers that swing about the spine as boards.
- Right-to-left books.
- Single-page and two-page layouts, chosen by the container's shape.

### Reading
- Zoom with pinch, Ctrl + wheel, double-tap and panning; high-resolution images when zoomed.
- Fullscreen, with a top-layer fallback where native fullscreen is missing (iPhone, in-app WebViews).
- Page edges beside the book, as thick as the pages on each side; click or drag along them to go there.
- Bookmark tabs, set by the app or added, named and taken off by the reader (`editBookmarks`). They turn over with their sheet and go with a torn-out page.
- A thumbnail strip, with bookmarks shown on it.
- Built-in turn buttons (`navButtons`), with icons of your own.
- The page in the URL fragment (`syncUrl`) and autoplay.
- Tearing pages out (`tearable`); a torn page comes back on the next turn.

### Platforms
- Plain DOM (`bookturn/dom`), a web component (`<book-turn>`, `bookturn/element`), React and Vue wrappers, and the engine on its own (`bookturn`).
- Images or any HTML as pages; SSR-friendly.
- Keyboard and screen reader support; every label can be translated; `prefers-reduced-motion` honoured.
- Works inside shadow roots.
- No dependencies.
