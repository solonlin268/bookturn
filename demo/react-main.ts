import { createElement as h, StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';

import type { Bookmark } from '../src/dom/flipbook';
import type { FlipbookControls } from '../src/react';

import { Flipbook, FlipbookThumbnails } from '../src/react';
import type { PaperName } from '../src/core/paper';

const PAPERS: [PaperName, string][] = [['newspaper', 'Newspaper'], ['book', 'Book'], ['magazine', 'Magazine'], ['cardstock', 'Cardstock'], ['bible', 'Bible paper']];
import { PAGE_RATIO, samplePage } from './pages';

const TOTAL = 12;

type Change = { target: { checked: boolean } };

function toggle(name: string, label: string, checked: boolean, set: (value: boolean) => void) {
  return h(
    'label',
    { key: name },
    h('input', { checked, name, onChange: (event: Change) => set(event.target.checked), type: 'checkbox' }),
    ` ${label}`,
  );
}

/** An arrow for the book's own buttons, drawn for left to right (the book mirrors it in rtl) */
function arrow(path: string) {
  return h(
    'svg',
    {
      fill: 'none',
      height: 20,
      stroke: 'currentColor',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      strokeWidth: 1.75,
      viewBox: '0 0 24 24',
      width: 20,
    },
    h('path', { d: path }),
  );
}

function App() {
  const [page, setPage] = useState(1);
  const controls = useRef<FlipbookControls>(null);
  const [html, setHtml] = useState(false);
  const [paper, setPaper] = useState<PaperName>('newspaper');
  const [locked, setLocked] = useState(false);
  const [chinese, setChinese] = useState(false);
  const [tearable, setTearable] = useState(true);
  const [crumple, setCrumple] = useState(true);
  const [rtl, setRtl] = useState(false);
  const [hardCover, setHardCover] = useState(true);
  const [pageEdges, setPageEdges] = useState(true);
  const [navButtons, setNavButtons] = useState(true);
  const [slider, setSlider] = useState(false);
  const [ownSlider, setOwnSlider] = useState(false);
  const [thumbnails, setThumbnails] = useState(true);
  const [editBookmarks, setEditBookmarks] = useState(true);
  const [arrows, setArrows] = useState(false);
  // Unticked again by the book once the reader turns a page or it reaches the end
  const [autoplay, setAutoplay] = useState(false);
  // Controlled: the toolbar edits them, and so does the reader in the book
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([{ label: 'Folding', page: 4 }, { page: 9 }]);
  const toggleBookmark = () =>
    setBookmarks((list) =>
      list.some((mark) => mark.page === page) ? list.filter((mark) => mark.page !== page) : [...list, { page }],
    );
  const [clicks, setClicks] = useState(0);
  const [renders, setRenders] = useState(0);
  // Inline array on purpose: a new array on every render must not redraw the pages
  const pages = Array.from({ length: TOTAL }, (_, index) => samplePage(index + 1, TOTAL));

  const nav = h(
    'nav',
    { 'aria-label': 'Demos', className: 'tabs' },
    h('a', { href: './index.html' }, 'Vue'),
    h('a', { 'aria-current': 'page', href: './react.html' }, 'React'),
    h('a', { href: './angular.html' }, 'Angular'),
    h('a', { href: './vanilla.html' }, 'JavaScript'),
    h('a', { href: './element.html' }, 'Web Component'),
  );

  const book = h(Flipbook, {
    aspectRatio: PAGE_RATIO,
    autoplay: autoplay && 3000,
    children: (controls: FlipbookControls) =>
      h(
        'div',
        null,
        h('button', { className: 'float-button', onClick: controls.toggleFullscreen, type: 'button' }, controls.isFullscreen ? 'Exit' : 'Fullscreen'),
      ),
    bookmarks,
    editBookmarks,
    navButtons,
    slider,
    // The slider with React content of our own; the cover keeps the built-in text
    sliderThumb: ownSlider ? h('b', { className: 'own-thumb' }, '◆') : undefined,
    sliderTip: ownSlider
      ? ([first]: [number, number]) => (first > 1 ? h('i', { className: 'own-tip' }, `React ${first}, clicked ${clicks}`) : null)
      : undefined,
    // The built-in buttons with React content of our own instead of their chevrons
    navIcons: arrows
      ? { next: arrow('M5 12h14M13 6l6 6-6 6'), prev: arrow('M19 12H5M11 6l-6 6 6 6') }
      : undefined,
    onBookmarksChange: setBookmarks,
    onPlayingChange: setAutoplay,
    // Locked: the owner refuses every page change, so the book must stay put
    onPageChange: locked ? () => {} : setPage,
    page,
    // A new function on every render, as is common; only alt text depends on it
    pageLabel: chinese ? (number: number) => `第 ${number} 頁` : (number: number) => `Page ${number}`,
    pages: html ? TOTAL : pages,
    paper,
    crumple,
    tearable,
    direction: rtl ? 'rtl' : 'ltr',
    hardCover,
    pageEdges,
    ref: controls,
    renderPage: html
      ? (number: number) =>
          h(
            'article',
            { className: 'html-page' },
            h('span', { className: 'kicker' }, `Rendered by React`),
            h('h2', null, `React page ${number}`),
            h('p', null, 'Rendered by React through a portal, so it shares this app’s state. Lift the corner to see its ink through the back of the sheet.'),
            h(
              'div',
              { className: 'form' },
              h('input', { 'aria-label': `Note ${number}`, name: `note-${number}`, placeholder: 'Type here' }),
              h('button', { onClick: () => setClicks((value) => value + 1), type: 'button' }, `Clicked ${clicks}`),
            ),
            h('span', { className: 'folio' }, `${number}`),
          )
      : undefined,
  });

  return h(
    'div',
    { className: 'shell' },
    h(
      'header',
      { className: 'topbar' },
      h('div', { className: 'brand' }, h('h1', null, 'bookturn'), h('p', null, 'React, with the page controlled by state')),
      nav,
    ),
    h('main', { className: 'stage' }, book),
    thumbnails && h(FlipbookThumbnails, { book: controls, className: 'strip', size: 72 }),
    h(
      'div',
      { className: 'toolbar' },
      h(
        'div',
        { className: 'group' },
        toggle('html', 'HTML pages', html, setHtml),
        h(
          'label',
          null,
          'Paper ',
          h(
            'select',
            { name: 'paper', onChange: (event: { target: HTMLSelectElement }) => setPaper(event.target.value as PaperName), value: paper },
            PAPERS.map(([value, label]) => h('option', { key: value, value }, label)),
          ),
        ),
        toggle('locked', 'Lock page', locked, setLocked),
        toggle('chinese', '中文 labels', chinese, setChinese),
        toggle('tearable', 'Tearable', tearable, setTearable),
        toggle('crumple', 'Crumple (shake a torn page)', crumple, setCrumple),
        toggle('rtl', 'Right to left', rtl, setRtl),
        toggle('hard-cover', 'Hard cover', hardCover, setHardCover),
        toggle('page-edges', 'Page edges', pageEdges, setPageEdges),
        toggle('nav-buttons', 'Turn buttons', navButtons, setNavButtons),
        toggle('slider', 'Slider', slider, setSlider),
        toggle('own-slider', 'Own slider content', ownSlider, setOwnSlider),
        toggle('thumbnails', 'Thumbnails', thumbnails, setThumbnails),
        toggle('edit-bookmarks', 'Edit bookmarks', editBookmarks, setEditBookmarks),
        toggle('autoplay', 'Autoplay', autoplay, setAutoplay),
        toggle('arrows', 'Own arrows', arrows, setArrows),
      ),
      h('span', { className: 'divider' }),
      h(
        'div',
        { className: 'group' },
        h('button', { onClick: () => setRenders((value) => value + 1), type: 'button' }, `Re-render (${renders})`),
        h('button', { onClick: () => setPage(999), type: 'button' }, 'Set page 999'),
        h('button', { onClick: toggleBookmark, type: 'button' }, 'Bookmark'),
      ),
      h(
        'div',
        { className: 'status' },
        h('span', { 'data-testid': 'page' }, `page ${page}`),
        h('span', { 'data-testid': 'marks' }, `${bookmarks.length} bookmarks`),
      ),
    ),
  );
}

createRoot(document.querySelector('#root')!).render(h(StrictMode, null, h(App)));
