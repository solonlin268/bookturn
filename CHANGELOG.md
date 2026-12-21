# Changelog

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
