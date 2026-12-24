# bookturn site

The brand page at https://bookturn.loons-studio.com. It uses the library straight from `../src`, so it
always shows the code in this repo. (`demo/` is a different thing: the development bench that the
e2e tests run against.)

```sh
pnpm dev:site     # http://localhost:5173
pnpm build:site   # → site/dist
```

## Changing content

v1 is still moving, so the content lives in data files and the page is built from them:

| To change | Edit |
|---|---|
| Name, tagline, description, links, install command | `src/content/site.ts` |
| Feature cards and their live demos | `src/content/features.ts` (`draft: true` hides one) |
| The quieter list under the cards | `extras` in `src/content/features.ts` |
| The book in the hero, page by page | `src/content/hero.ts` |
| Showcase books (magazine, catalogue…) | `src/content/showcase.ts`, and their pages in `scripts/render-assets.mjs` |
| Playground controls | `src/content/playground.ts` |
| Code under the playground, per framework | `src/content/snippets.ts` (check it whenever the public API changes) |
| The guide for page-flip users | `src/content/pageFlip.ts` (check it whenever the public API changes) |
| Header and footer, shared by every page | `src/partials/` |
| Licence line next to the install commands | `licence` in `src/content/site.ts` |
| Offers (free, custom work, Pro): not on the page yet | `offers` in `src/content/site.ts`; add `<!--@offers-->` to `index.html` to show them |

`vite.config.ts` renders these into `index.html` at build time (`<!--@slot-->` and `{{key}}`), so
the sections are plain HTML; `src/main.ts` only mounts the books and wires up the buttons.

The pages are listed in `src/pages.ts`: the home page (`index.html`) and the guide at
`/migrate-from-page-flip/` (`src/pages/page-flip.html`). A page added there gets every language, its
address in the sitemap and `hreflang` links; `src/chrome.ts` runs the header's menus on all of them.

## Languages

The site is built in English (`/`), Traditional Chinese (`/zh-hant/`) and Simplified Chinese
(`/zh-hans/`), all from the same `index.html`. The other pages don't exist on disk: the build and
the dev server fill the template once per language.

- Every piece of text is written as `t(english, traditional, simplified)` (from `src/i18n.ts`), so
  TypeScript refuses a string that is missing a language.
- Words in `index.html` are `{{key}}` placeholders, written in `page` in `src/content/ui.ts`.
  Messages the scripts show, and what screen readers hear from a book, are in `runtime` and
  `bookWords` in the same file.
- Chinese pages load Noto Serif TC or SC for Han characters. They come in slices by character,
  so a page only downloads the ones it uses.
- Traditional Chinese uses 「」 for quotes, Simplified uses “”. In a headline, a zero-width space
  (`\u200b`) marks where it may break; headings never break inside a word otherwise.

To add a language, add it to `LOCALES` and `LOCALE_INFO` in `src/i18n.ts`, then let TypeScript
show every text that now needs it.

## Search and sharing

- Each language has its own title, `summary` (the search snippet, from `site.ts`), canonical
  URL, `hreflang` links to the others, share card and JSON-LD (`SoftwareSourceCode`).
- The build writes `sitemap.xml` and `robots.txt` from `site.url` and the languages.
- `404.html` says it in every language. Cloudflare Pages serves it for any address that isn't
  a page; without it, Pages would answer every address with the home page.
- The share images (`og.png`, `og-zh-hant.png`, `og-zh-hans.png`) and `apple-touch-icon.png` are
  drawn by `scripts/render-assets.mjs`. After changing the headline, redraw only those with
  `pnpm site:assets og`.

## Images

The showcase pages and the social preview (`public/og.png`) are laid out in HTML and rendered to
images by `scripts/render-assets.mjs`. After changing a page there:

```sh
pnpm site:assets
```

The showcase uses real pictures: public-domain scans (Library of Congress, Internet Archive) and
Unsplash photos. The first run downloads them into `scripts/sources/` (git-ignored) from the
addresses in `SOURCES` at the top of the script. Every book that uses them names its source in
`credit` in `src/content/showcase.ts`, which the site shows under the book; keep it when you swap
pictures.

Each showcase page comes in two sizes, `n.jpg` and `n@2x.jpg`; the book swaps in the larger one on
zoom.

## Brand

- **Mark**: an open book with one page turning, in `public/mark.svg` (ink), `public/mark-light.svg`
  (for dark surfaces) and `public/favicon.svg` (follows the browser's colour scheme).
- **Colours and type**: `src/styles/tokens.css`. Warm paper, ink, the blue-black cloth of the
  cover, and one printer's vermilion. Newsreader (self-hosted) for reading, system sans for small
  labels.
- **Pages printed in the books**: `src/styles/pages.css`.

## Deploying (Cloudflare Pages)

Build command `pnpm build:site`, output directory `site/dist`, project name `bookturn`.
