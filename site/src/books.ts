/**
 * The books on the page: how each kind of page is drawn (HTML through renderPage, styled in
 * styles/pages.css) and the options they share.
 */
import { createFlipbook, type Flipbook, type FlipbookOptions, type PageSource } from '../../src/dom';
import type { Print } from './content/features';
import { heroOptions, heroPages } from './content/hero';
import { site } from './content/site';
import { bookWords, runtime } from './content/ui';
import { pageLocale, t } from './i18n';

const locale = pageLocale();
/** What screen readers hear from a book, in the page's language; `label` names it */
const words = (name: string): Partial<FlipbookOptions> => {
  const { label, ...rest } = bookWords[locale];
  return { ...rest, label: label(name) };
};

/** Page width / height for every book on the site */
export const PAGE_RATIO = 0.72;

const html = (element: HTMLElement, className: string, inner: string) => {
  // The frame is the size container; the page inside can then use cqh / cqw for its own padding
  element.innerHTML = `<div class="pg-frame"><div class="pg ${className}">${inner}</div></div>`;
};

const MARK_LIGHT = '<img class="pg-mark" src="/mark-light.svg" alt="" />';

// ── Hero ────────────────────────────────────────────────

function heroPage(element: HTMLElement, number: number) {
  const page = heroPages[number - 1];
  if (!page) return;
  switch (page.kind) {
    case 'cover':
      return html(
        element,
        'pg-board pg-cover',
        `${MARK_LIGHT}<p class="pg-cover-name">${site.name}</p><p class="pg-cover-line">${site.tagline[locale]}</p><p class="pg-cover-foot">${runtime.heroCoverFoot[locale]}</p>`,
      );
    case 'back':
      return html(element, 'pg-board pg-back', `${MARK_LIGHT}<p class="pg-back-url">${site.url.replace(/^https?:\/\//, '')}</p>`);
    case 'endpaper':
      return html(element, 'pg-endpaper', '');
    case 'install':
      return html(
        element,
        'pg-text pg-install',
        `<p class="pg-run">${site.name}</p><h2>${runtime.heroInstallTitle[locale]}</h2><p>${runtime.heroInstallBody[locale]}</p><code>${site.install}</code><span class="pg-folio">${number}</span>`,
      );
    case 'text': {
      const chapter = heroPages.slice(0, number).filter((item) => item.kind === 'text').length;
      return html(
        element,
        'pg-text',
        `<p class="pg-run">${site.name}</p><p class="pg-chapter">${String(chapter).padStart(2, '0')}</p><h2>${page.title[locale]}</h2><p>${page.body[locale]}</p><span class="pg-folio">${number}</span>`,
      );
    }
  }
}

export function mountHero(container: HTMLElement) {
  return createFlipbook(container, {
    aspectRatio: PAGE_RATIO,
    pages: heroPages.length,
    priority: true,
    renderPage: heroPage,
    // A landing page has to scroll: the wheel scrolls, Ctrl + wheel still zooms
    wheel: false,
    ...heroOptions,
    ...words(site.name),
    bookmarks: heroOptions.bookmarks?.map((bookmark) => ({ ...bookmark, label: runtime.heroTab[locale] })),
  });
}

// ── Small demo books ────────────────────────────────────

/** Spot inks, each with a tint of itself on paper */
const INKS = [
  { ink: '#b3401f', deep: '#3d1810', tint: '#f0d2c4' },
  { ink: '#27466b', deep: '#121f30', tint: '#d0dbe6' },
  { ink: '#3f6b45', deep: '#16271a', tint: '#d6e2d0' },
  { ink: '#8a5d12', deep: '#3a280c', tint: '#eedfbb' },
];

const lines = (count: number) =>
  Array.from({ length: count }, (_, index) => `<i${index === count - 1 ? ' class="short"' : ''}></i>`).join('');

/** A two-ink landscape print, different on every page */
function scene(number: number) {
  const { ink, deep, tint } = INKS[number % INKS.length]!;
  let seed = number * 9301 + 49297;
  const next = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const ridge = (base: number, rise: number) =>
    Array.from({ length: 7 }, (_, index) => `${index * 20},${(base - next() * rise).toFixed(1)}`).join(' ');
  const sun = { x: 20 + next() * 60, y: 28 + next() * 18, r: 9 + next() * 8 };
  return `<svg class="pg-scene" viewBox="0 0 120 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="120" height="160" fill="${tint}"/>
<circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="${ink}" opacity="0.85"/>
<polygon points="0,160 ${ridge(104, 26)} 120,160" fill="${ink}"/>
<polygon points="0,160 ${ridge(132, 20)} 120,160" fill="${deep}"/>
</svg>`;
}

const PRINTS = {
  /** A magazine article: headline bar, a picture on some pages, running text */
  article: (number: number) => {
    const picture = `<div class="pg-mini-picture">${scene(number)}</div>`;
    const body =
      number % 3 === 0
        ? `<b class="pg-mini-title"></b>${lines(4)}${picture}${lines(3)}`
        : number % 3 === 1
          ? `${picture}<b class="pg-mini-title"></b>${lines(7)}`
          : `<b class="pg-mini-title"></b>${lines(10)}`;
    return { className: 'pg-mini', inner: body };
  },
  /** A broadsheet: masthead, rule, three columns */
  newspaper: (number: number) => {
    const columns = [
      `<div>${lines(9)}</div>`,
      `<div><div class="pg-mini-picture">${scene(number)}</div>${lines(4)}</div>`,
      `<div>${lines(9)}</div>`,
    ];
    return {
      className: 'pg-mini pg-news',
      inner: `<b class="pg-news-mast"></b><b class="pg-news-head"></b><div class="pg-news-cols">${columns.join('')}</div>`,
    };
  },
  /** A big page number, so a riffle reads as pages flying past */
  numerals: (number: number) => ({ className: 'pg-mini pg-numeral', inner: `<span>${number}</span>${lines(3)}` }),
  /** A photo book: one picture to the edges */
  photo: (number: number) => ({ className: 'pg-photo', inner: scene(number) }),
  /** Vertical text, read from the right */
  vertical: (number: number) => {
    const heights = [92, 88, 70, 92, 84, 92, 60, 92];
    const columns = heights.map((height, index) => `<i style="height: ${(height - ((number + index) % 3) * 6).toFixed(0)}%"></i>`);
    return { className: 'pg-mini pg-vertical', inner: `<b></b>${columns.join('')}` };
  },
} satisfies Record<Print, (number: number) => { className: string; inner: string }>;

export function mountMini(
  container: HTMLElement,
  {
    options = {},
    print = 'article',
    pages = 10,
    name = site.name,
  }: { options?: Partial<FlipbookOptions>; print?: Print; pages?: number; name?: string },
) {
  return createFlipbook(container, {
    aspectRatio: PAGE_RATIO,
    pages,
    page: 2,
    paper: 'magazine',
    renderPage: (element, number) => {
      if (number === 1 || number === pages) {
        return html(element, 'pg-board pg-mini-board', number === 1 ? MARK_LIGHT : '');
      }
      const { className, inner } = PRINTS[print](number);
      html(element, className, `${inner}<span class="pg-folio">${number}</span>`);
    },
    wheel: false,
    ...words(name),
    ...options,
  });
}

// ── Playground book ─────────────────────────────────────

/**
 * The sample book's text: a short guide, a spread for each thing to try. Everything it says
 * the book does, the library does: check it against the options before changing a word.
 */
const ARTICLES = [
  [
    t('Paper', '紙張', '纸张'),
    t(
      'This book is printed on magazine paper. It is stiff, keeps its shape as it turns, and catches the light along the fold.',
      '這本書用的是雜誌紙：比較硬挺，翻動時能維持形狀，折起來會反光。',
      '这本书用的是杂志纸：比较挺括，翻动时能保持形状，折起来会反光。',
    ),
    t(
      'Change Paper to try the others: bible paper is nearly see-through and sinks slowly, newsprint shows the text on the back, and card barely bends.',
      '換一下「紙張」試試其他紙：聖經紙幾乎透明、會慢慢落下；報紙看得到背面的字；卡紙幾乎不彎。',
      '换一下“纸张”试试其他纸：圣经纸几乎透明、会慢慢落下；报纸能看到背面的字；卡纸几乎不弯。',
    ),
  ],
  [
    t('Hard covers', '精裝封面', '精装封面'),
    t(
      'With Hard cover on, the first and last pages are boards. They swing open whole, without bending.',
      '打開「精裝封面」，第一頁和最後一頁就是硬板，翻開時整片轉動，不會彎。',
      '打开“精装封面”，第一页和最后一页就是硬纸板，翻开时整块转动，不会弯。',
    ),
    t(
      'Close the book and open it again to feel the difference from the paper pages inside.',
      '把書闔上再打開，就能感覺到它和內頁紙張的不同。',
      '把书合上再打开，就能感觉到它和内页纸张的不同。',
    ),
  ],
  [
    t('Page edges', '書頁邊緣', '书页边缘'),
    t(
      'The stacked edges beside the book show how far in you are: the stack on the left grows as you read.',
      '書旁疊起的書頁邊緣，告訴你讀到哪裡：越往後讀，左邊疊得越厚。',
      '书旁叠起的书页边缘，告诉你读到哪里：越往后读，左边叠得越厚。',
    ),
    t(
      'The stack on the right thins out to match. A thicker book has thicker stacks, up to a limit.',
      '右邊則會跟著變薄。書的頁數越多，邊緣就越厚，但有上限，不會佔掉太多版面。',
      '右边则会跟着变薄。书的页数越多，边缘就越厚，但有上限，不会占掉太多版面。',
    ),
  ],
  [
    t('Sticky tabs', '索引貼', '索引贴'),
    t(
      'Point at the edge beside an open page (or tap it) and press the tab that appears to stick it on. Double-click a tab to name it, or use its × to take it off. On a phone, tap to name, hold to take off.',
      '滑鼠移到書頁邊緣（手機點一下邊緣），再點冒出來的索引貼就貼上了。點兩下取名，按 × 撕掉；手機則是點一下取名，長按撕掉。',
      '鼠标移到书页边缘（手机点一下边缘），再点冒出来的索引贴就贴上了。双击命名，点 × 撕掉；手机则是点一下命名，长按撕掉。',
    ),
    t(
      'Every change is reported to your code, so you can save each reader’s tabs and put them back next time.',
      '每次變動都會通知你的程式，方便把每位讀者的索引貼存起來，下次再放回去。',
      '每次变化都会通知你的代码，方便把每位读者的索引贴保存下来，下次再放回去。',
    ),
  ],
  [
    t('Tearing out', '撕頁', '撕页'),
    t(
      'Turn on Tearable, then pull a page well past the spine: it comes away from the book.',
      '打開「可以撕頁」，再把一頁用力拉過書背，它就會從書上被撕下來。',
      '打开“允许撕页”，再把一页使劲拉过书脊，它就会从书上被撕下来。',
    ),
    t(
      'Nothing is lost. Turn the book again and the page is back in its place.',
      '不會真的弄丟。再翻一次，那一頁就回到原位。',
      '不会真的弄丢。再翻一次，那一页就回到原位。',
    ),
  ],
  [
    t('Ways around', '翻頁與跳頁', '翻页与跳页'),
    t(
      'Page buttons put previous and next arrows beside the book, for readers who would rather click than drag.',
      '「顯示翻頁按鈕」會在書的兩側放上前後頁按鈕，給習慣點按、不想拖曳的讀者。',
      '“显示翻页按钮”会在书的两侧放上前后页按钮，给习惯点击、不想拖动的读者。',
    ),
    t(
      'Thumbnails add a strip of every spread under the book. Click one to turn straight to it. The page slider does the same in a single bar: drag it and the book turns with you.',
      '「顯示縮圖」會在書下方排出每一組跨頁，點一下就直接翻過去。「顯示進度滑桿」則更省空間：一邊拖曳，書就一邊跟著翻。',
      '“显示缩略图”会在书下方排出每一组跨页，点一下就直接翻过去。“显示进度滑块”则更省空间：一边拖动，书就一边跟着翻。',
    ),
  ],
] as const;

function articlePage(element: HTMLElement, number: number, total: number) {
  if (number === 1) {
    return html(element, 'pg-board pg-cloth pg-cover pg-cover-small', `${MARK_LIGHT}<p class="pg-cover-name">${runtime.anthologyName[locale]}</p><p class="pg-cover-line">${runtime.anthologyLine[locale]}</p>`);
  }
  if (number === total) return html(element, 'pg-board pg-cloth', '');
  // One article a spread: its title and first paragraph on the left, the second on the right
  const [title, first, second] = ARTICLES[Math.floor((number - 2) / 2) % ARTICLES.length]!;
  const opening = number % 2 === 0;
  const text = opening ? `<h2>${title[locale]}</h2><p class="drop">${first[locale]}</p>` : `<p>${second[locale]}</p>`;
  return html(
    element,
    'pg-text pg-article',
    `<p class="pg-run">${runtime.anthologyName[locale]}</p>${text}<span class="pg-folio">${number}</span>`,
  );
}

/** The sample book's pages in miniature, for the thumbnail strip: boards, or a page's shape in lines */
export function playgroundThumbnail(number: number, total = PLAYGROUND_PAGES) {
  const element = document.createElement('div');
  if (number === 1 || number === total) {
    element.className = 'pg-thumb pg-thumb-board pg-cloth';
    return element;
  }
  const opening = number % 2 === 0;
  element.className = 'pg-thumb';
  element.innerHTML = `${opening ? '<i class="pg-thumb-title"></i>' : ''}${'<i></i>'.repeat(opening ? 4 : 3)}`;
  return element;
}

const PLAYGROUND_PAGES = 14;

export function mountPlayground(container: HTMLElement, options: Partial<FlipbookOptions>) {
  const total = PLAYGROUND_PAGES;
  return createFlipbook(container, {
    aspectRatio: PAGE_RATIO,
    pages: total,
    page: 2,
    renderPage: (element, number) => articlePage(element, number, total),
    wheel: false,
    ...words(runtime.anthologyName[locale]),
    ...options,
  });
}

/** A book of image pages: the showcase, and the visitor's own files in the playground */
export function mountImages(
  container: HTMLElement,
  pages: PageSource[],
  aspectRatio: number,
  options: Partial<FlipbookOptions>,
) {
  return createFlipbook(container, { aspectRatio, pages, wheel: false, ...words(site.name), ...options });
}

export type { Flipbook, FlipbookOptions };
