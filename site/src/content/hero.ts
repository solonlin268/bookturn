import type { FlipbookOptions } from '../../../src/dom';
import { t, type Text } from '../i18n';

/**
 * The book in the hero, page by page. It is the first thing a visitor touches, so it introduces
 * the library from inside the library. Pages 1 and the last are the hard boards; the pages just
 * inside them are endpapers.
 */
export type HeroPage =
  | { kind: 'cover' }
  | { kind: 'endpaper' }
  | { kind: 'text'; title: Text; body: Text }
  | { kind: 'install' }
  | { kind: 'back' };

export const heroPages: HeroPage[] = [
  { kind: 'cover' },
  { kind: 'endpaper' },
  {
    kind: 'text',
    title: t('Hold it anywhere', '隨手一抓', '随手一抓'),
    body: t(
      'Press anywhere on this page and pull. The fold follows your hand, not a fixed corner.',
      '在這一頁任何地方按住往外拉，折痕會跟著你的手走，不必對準書角。',
      '在这一页任意位置按住往外拖，折痕会跟着你的手走，不用对准书角。',
    ),
  },
  {
    kind: 'text',
    title: t('Feel the paper', '紙的手感', '纸的手感'),
    body: t(
      'This book is printed on magazine paper: stiff, with a sheen as it folds. Newsprint is thinner and lets the ink through.',
      '這本書用的是雜誌紙：硬挺，折起來帶點光澤。報紙薄得多，背面的字會透過來。',
      '这本书用的是杂志纸：挺括，折起来带点光泽。报纸薄得多，背面的字会透过来。',
    ),
  },
  {
    kind: 'text',
    title: t('Check the edges', '看書頁邊緣', '看书页边缘'),
    body: t(
      'The edges on the left get thicker as you read. One look tells you how far in you are.',
      '讀得越多，左邊的書頁邊緣就疊得越厚。看一眼就知道讀到哪裡。',
      '读得越多，左边的书页边缘就叠得越厚。看一眼就知道读到哪里。',
    ),
  },
  {
    kind: 'text',
    title: t('Mark your place', '記下讀到哪', '记下读到哪'),
    body: t(
      'This page has a tab. Point at the edge of the book, or tap it, to stick on your own.',
      '這一頁貼了一張索引貼。滑鼠移到書頁邊緣，或用手指點一下，就能貼上你自己的。',
      '这一页贴了一张索引贴。鼠标移到书页边缘，或用手指点一下，就能贴上你自己的。',
    ),
  },
  {
    kind: 'text',
    title: t('Tear it out', '撕下來', '撕下来'),
    body: t(
      'Pull a page far past the spine and it comes out. Turn again and it’s back.',
      '把書頁拉過書背很遠，它就會被撕下來。再翻一次，又回來了。',
      '把书页拉过书脊很远，它就会被撕下来。再翻一次，又回来了。',
    ),
  },
  {
    kind: 'text',
    title: t('Flick through', '連翻', '连翻'),
    body: t(
      'Jump to any page and the sheets in between turn on the way.',
      '跳到任何一頁，中間的紙會一張接一張翻過去。',
      '跳到任意一页，中间的纸会一张接一张翻过去。',
    ),
  },
  {
    kind: 'text',
    title: t('Sharp at any size', '放多大都清楚', '放多大都清晰'),
    body: t(
      'Pages are images or plain HTML, not a canvas, so they stay crisp however far you zoom in.',
      '頁面是圖片或 HTML，不是畫在 canvas 上，所以放多大都清楚。',
      '页面是图片或 HTML，不是画在 canvas 上，所以放多大都清晰。',
    ),
  },
  { kind: 'install' },
  { kind: 'endpaper' },
  { kind: 'back' },
];

/** Options that are the same in every language; the tab's label and the book's name come from ui.ts */
export const heroOptions: Partial<FlipbookOptions> = {
  bookmarks: [{ page: 6, color: '#e8c9a8' }],
  editBookmarks: true,
  hardCover: true,
  pageEdges: true,
  // Open at the first spread: a visitor sees real pages at once, and the cover is one turn back
  page: 3,
  paper: 'magazine',
  tearable: true,
};
