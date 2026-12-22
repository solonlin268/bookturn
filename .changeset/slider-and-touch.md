---
'bookturn': minor
---

A page slider, and turning by touch from anywhere on the page.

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
