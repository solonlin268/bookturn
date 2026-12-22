import type { Flipbook, FlipbookOptions } from '../../../src/dom';
import { pageLocale, t, type Text } from '../i18n';

/**
 * The feature grid. v1 is still moving: add, reorder or rewrite entries here and the page follows.
 * `draft: true` keeps an entry out of the built page (say, a feature that isn't in the release yet).
 *
 * A feature with `demo` gets a small live book: `options` are passed to createFlipbook on top of
 * the shared defaults (see books.ts), and each action is a button under it. `print` picks what is
 * printed on its pages, so each book looks like the thing it demonstrates.
 *
 * While a demo is on screen and nobody is using it, it shows itself every few seconds: `play`
 * runs (default: turn a page, and start over at the end). It waits while the pointer is on the
 * book or the visitor used it recently, and never runs for visitors who prefer reduced motion.
 *
 * `wide` makes a card span the grid with its demo beside the text. `double` makes it two columns
 * wide and taller, for demos that need room beside the book (tabs, page edges). The grid is
 * 4 / 2 / 1 columns: keep the columns the other cards take a multiple of four so no row is left
 * half empty.
 */
export type Print = 'article' | 'newspaper' | 'numerals' | 'photo' | 'vertical';
/** Put the book on another paper and turn a page, so the paper shows (back to the start at the end) */
function turnOn(book: Flipbook, paper: 'bible' | 'cardstock' | 'magazine') {
  book.setOptions({ paper });
  if (book.state.canNext) book.next();
  else book.goTo(2);
}

/** The slider demo's tip: the chapter (six pages each) over the page numbers */
const chapterTip = {
  en: (chapter: number, pages: string) => `Chapter ${chapter} · p. ${pages}`,
  'zh-hant': (chapter: number, pages: string) => `第 ${chapter} 章 · 第 ${pages} 頁`,
  'zh-hans': (chapter: number, pages: string) => `第 ${chapter} 章 · 第 ${pages} 页`,
};

export interface FeatureAction {
  label: Text;
  run: (book: Flipbook) => void;
}

export interface Feature {
  id: string;
  title: Text;
  body: Text;
  /** One line under the demo telling the visitor what to try */
  hint?: Text;
  demo?: {
    options?: Partial<FlipbookOptions>;
    actions?: FeatureAction[];
    /** The actions are choices, one at a time (like the papers): this one is chosen to start with */
    chosen?: number;
    /** What is printed on the pages. Default 'article' */
    print?: Print;
    /** Number of pages. Default 10 */
    pages?: number;
    /** What the book does by itself, again and again, so make it a cycle. Default: turn a page */
    play?: (book: Flipbook) => void;
  };
  wide?: boolean;
  double?: boolean;
  draft?: boolean;
}

export const features: Feature[] = [
  {
    id: 'fold',
    title: t('Pick up a page anywhere', '隨手一抓就能翻', '随手一抓就能翻'),
    body: t(
      'Readers don’t have to aim for a corner. They press anywhere on a page and pull, and the fold follows their finger.',
      '讀者不必瞄準書角，在頁面任何地方按住往外拉都行，折痕會一路跟著手指走。',
      '读者不用瞄准书角，在页面任意位置按住往外拖都行，折痕会一路跟着手指走。',
    ),
    hint: t('Press the middle of a page and pull', '試試在頁面正中間按住往外拉', '试试在页面正中间按住往外拖'),
    demo: { print: 'photo' },
    wide: true,
  },
  {
    id: 'riffle',
    title: t('Flick through', '一口氣連翻', '一口气连翻'),
    body: t(
      'Jump ahead and the sheets in between turn one after another, like thumbing through a book. However long the jump, it takes about two seconds.',
      '往後跳好幾頁時，中間的紙會一張接一張翻過去，像用拇指撥過整本書。跳得再遠，也只要兩秒左右。',
      '往后跳好几页时，中间的纸会一张接一张翻过去，就像用拇指拨过整本书。跳得再远，也只要两秒左右。',
    ),
    demo: {
      print: 'numerals',
      pages: 24,
      play: (book) => book.goTo(book.state.page > book.state.total / 2 ? 2 : book.state.total - 2),
      actions: [
        {
          label: t('Flick through', '快速翻閱', '快速翻阅'),
          run: (book) => book.goTo(book.state.page > book.state.total / 2 ? 1 : book.state.total),
        },
      ],
    },
  },
  {
    id: 'paper',
    title: t('From onionskin to card', '不同的紙，不同的手感', '不同的纸，不同的手感'),
    body: t(
      'Bible paper is almost see-through and sinks slowly. Magazine paper is stiff with a sheen. Card barely bends before it snaps over. Newsprint and book paper sit in between, or set your own values.',
      '聖經紙薄到幾乎透明，翻過去會慢慢落下；雜誌紙硬挺，折起來會反光；卡紙幾乎不彎，一翻就整張蓋過去。報紙和書籍紙介於兩者之間，也可以自己調數值。',
      '圣经纸薄得几乎透明，翻过去会慢慢落下；杂志纸挺括，折起来会反光；卡纸几乎不弯，一翻就整张盖过去。报纸和书籍纸介于两者之间，也可以自己调参数。',
    ),
    hint: t('All five papers are in the playground below', '五種紙都能在下方試用區切換', '五种纸都能在下方试用区切换'),
    demo: {
      options: { paper: 'bible' },
      print: 'newspaper',
      // Three that differ the most; each turns a page, since paper only shows while it moves
      chosen: 0,
      actions: [
        { label: t('Bible', '聖經紙', '圣经纸'), run: (book) => turnOn(book, 'bible') },
        { label: t('Magazine', '雜誌紙', '杂志纸'), run: (book) => turnOn(book, 'magazine') },
        { label: t('Card', '卡紙', '卡纸'), run: (book) => turnOn(book, 'cardstock') },
      ],
    },
  },
  {
    id: 'tear',
    title: t('Tear a page out', '把一頁撕下來', '把一页撕下来'),
    body: t(
      'Pull a page too far and it comes away from the spine. Shake it and it crumples into a ball. Turn back and it’s whole again.',
      '把書頁拉過頭，它就會從書背上脫落；拿著搖一搖，還會揉成一團。往回翻，又完好如初。',
      '把书页拉过头，它就会从书脊上脱落；拿着摇一摇，还会揉成一团。往回翻，又完好如初。',
    ),
    hint: t('Pull a page well past the spine, then shake it before you let go', '抓住一頁用力拉過書背，先別放手，來回搖一搖', '抓住一页使劲拉过书脊，先别松手，来回摇一摇'),
    demo: { options: { tearable: true } },
  },
  {
    id: 'hard-cover',
    title: t('Hard covers', '精裝封面', '精装封面'),
    body: t(
      'The covers swing open as stiff boards, while the pages inside bend like paper.',
      '封面和封底像硬板一樣整片翻開，內頁則像紙一樣彎曲。',
      '封面和封底像硬纸板一样整块翻开，内页则像纸一样弯曲。',
    ),
    hint: t('Open the cover, then close it again', '翻開封面，再把它闔上', '翻开封面，再把它合上'),
    demo: {
      options: { hardCover: true, page: 1 },
      // Open the cover, then close it again
      play: (book) => (book.state.page === 1 ? book.next() : book.goTo(1)),
    },
  },
  {
    id: 'slider',
    title: t('Drag to any page', '拖到哪，翻到哪', '拖到哪，翻到哪'),
    body: t(
      'A slider under the book shows how far in readers are, and the pages turn as they drag it. Put a chapter name or a picture of the page beside the thumb, and swap the thumb for an icon of your own.',
      '書下方的滑桿會顯示讀到哪裡，一邊拖，書頁就一邊跟著翻。拖曳時可以顯示章節名稱或該頁縮圖，圓點也能換成你的圖示。',
      '书下方的滑块会显示读到哪里，一边拖，书页就一边跟着翻。拖动时可以显示章节名称或该页缩略图，圆点也能换成你的图标。',
    ),
    hint: t(
      'Drag the slider back and forth. There is a thumbnail strip too, in the playground below',
      '來回拖拖看。另外也有縮圖列，在下方試用區',
      '来回拖拖看。另外也有缩略图栏，在下方试用区',
    ),
    wide: true,
    demo: {
      print: 'photo',
      pages: 24,
      options: {
        slider: true,
        sliderTip: ([start, end]) =>
          document.createTextNode(
            chapterTip[pageLocale()](Math.ceil(start / 6), start === end ? `${start}` : `${start}–${end}`),
          ),
      },
      play: (book) => book.goTo(book.state.page > 16 ? 2 : book.state.page + 8),
    },
  },
  {
    id: 'marks',
    title: t('Sticky tabs', '索引貼', '索引贴'),
    body: t(
      'Tabs stick out of the edge at the pages they mark. Readers add and peel off their own, and you get every change to save.',
      '索引貼從書頁邊緣探出來，標出重要的那幾頁。讀者可以自己貼、自己撕，每次變動你都拿得到，方便存起來。',
      '索引贴从书页边缘探出来，标出重要的那几页。读者可以自己贴、自己撕，每次变化你都能拿到，方便保存。',
    ),
    hint: t('Point at (or tap) the edge beside a page', '滑鼠移到書頁外側的邊緣，手機則點一下', '鼠标移到书页外侧的边缘，手机则点一下'),
    double: true,
    demo: {
      options: {
        // Tabs reach 12% of the page width, so a small book only fits a label of a letter or two
        bookmarks: [{ page: 4, label: 'A' }, { page: 7, label: 'B' }],
        editBookmarks: true,
      },
    },
  },
  {
    id: 'edges',
    title: t('See how far in you are', '一看就知道讀到哪', '一眼看出读到哪'),
    body: t(
      'The page edges on the left get thicker as readers go, and those on the right thinner, as on a real book.',
      '越往後讀，左邊的書頁邊緣就疊得越厚，右邊則越來越薄，跟真的書一樣。',
      '越往后读，左边的书页边缘就叠得越厚，右边则越来越薄，跟真的书一样。',
    ),
    hint: t('Turn the pages and watch both sides', '翻幾頁，看看兩邊的厚度', '翻几页，看看两边的厚度'),
    double: true,
    demo: {
      options: { pageEdges: true },
      pages: 40,
      play: (book) => book.goTo(book.state.page > 20 ? 2 : 30),
    },
  },
  {
    id: 'rtl',
    title: t('Right-to-left books', '支援右翻書', '支持右翻书'),
    body: t(
      'Bound on the right for manga, vertical Chinese and Japanese, Arabic and Hebrew. The book turns the other way; your pages stay as they are.',
      '裝訂在右邊，適合漫畫、直排的中日文書，以及阿拉伯文、希伯來文。翻頁方向反過來，頁面內容不受影響。',
      '装订在右侧，适合漫画、竖排的中日文书，以及阿拉伯文、希伯来文。翻页方向反过来，页面内容不受影响。',
    ),
    double: true,
    demo: { options: { direction: 'rtl' }, print: 'vertical' },
  },
  {
    id: 'zoom',
    title: t('Zoom in on the fine print', '放大看小字', '放大看小字'),
    body: t(
      'Pinch, Ctrl + scroll or double-tap. Pages are redrawn at the new size, so small text stays sharp. Fullscreen works too; on iPhone, where browsers can’t make a page fullscreen, the book fills the screen instead.',
      '兩指縮放、Ctrl + 滾輪或點兩下都能放大。頁面會依新尺寸重新繪製，小字也清清楚楚。也能全螢幕；iPhone 的瀏覽器不支援網頁全螢幕，書會改成填滿整個畫面。',
      '双指缩放、Ctrl + 滚轮或双击都能放大。页面会按新尺寸重新绘制，小字也清清楚楚。也能全屏；iPhone 的浏览器不支持网页全屏，书会改为铺满整个屏幕。',
    ),
    hint: t('Double-click or double-tap a page', '在頁面上點兩下', '双击页面'),
    double: true,
    demo: {
      print: 'newspaper',
      actions: [
        { label: t('Zoom', '放大', '放大'), run: (book) => (book.state.zoom > 1 ? book.resetZoom() : book.zoomTo(2)) },
        { label: t('Fullscreen', '全螢幕', '全屏'), run: (book) => void book.toggleFullscreen() },
      ],
    },
  },
];

/** The quieter list under the grid: things that matter, but need no demo */
export const extras: { title: Text; body: Text; draft?: boolean }[] = [
  { title: t('Just the DOM', '純 DOM', '纯 DOM'), body: t(
    'Pages are images or your own HTML, turned with clip-path and 2D transforms. Images of mixed shapes are fitted whole or cropped, as you choose.',
    '頁面可以是圖片，也可以是你自己的 HTML，翻頁只靠 clip-path 和 2D transform。圖片比例不一也沒關係，要完整顯示或填滿裁切都行。',
    '页面可以是图片，也可以是你自己的 HTML，翻页只靠 clip-path 和 2D transform。图片比例不一也没关系，要完整显示或填满裁切都行。',
  ) },
  { title: t('Any framework', '不挑框架', '不挑框架'), body: t(
    'One engine, thin wrappers for React, Vue and Angular, and a custom element for everything else.',
    '同一個引擎，React、Vue、Angular 各有輕量封裝，其他環境用 Custom Element。',
    '同一个引擎，React、Vue、Angular 各有轻量封装，其他环境用 Custom Element。',
  ) },
  { title: t('Accessible', '無障礙', '无障碍'), body: t(
    'Keyboard turning, page numbers read out to screen readers, and reduced motion respected.',
    '可用鍵盤翻頁，螢幕閱讀器會念出頁碼，也會遵守「減少動態效果」設定。',
    '支持键盘翻页，读屏软件会播报页码，也遵循“减弱动态效果”设置。',
  ) },
  { title: t('SSR-friendly', '支援 SSR', '支持 SSR'), body: t(
    'Pages are in the HTML before hydration, so the first paint is already a book.',
    '頁面在 hydration 前就已經在 HTML 裡，第一個畫面就是一本書。',
    '页面在 hydration 前就已在 HTML 中，首屏就是一本书。',
  ) },
  { title: t('Zero dependencies', '零相依', '零依赖'), body: t(
    'Import only the part you use; your bundler drops the rest.',
    '只引入用到的部分，其餘的打包工具會自動略過。',
    '只引入用到的部分，其余会被 tree-shaking 掉。',
  ) },
  { title: t('Your own controls', '控制項隨你改', '控件随你改'), body: t(
    'Use the built-in buttons and slider with your own icons and colours, or build everything from plain methods and state.',
    '內建的按鈕和滑桿可以換上你的圖示和顏色；想全部自己做，也有現成的方法和狀態可用。',
    '内置的按钮和滑块可以换上你的图标和颜色；想全部自己做，也有现成的方法和状态可用。',
  ) },
  { title: t('A link to every page', '每一頁都有網址', '每一页都有网址'), body: t(
    'Keep the page in the URL: a shared link opens the book there, and the browser’s back button works.',
    '可以把頁碼記在網址裡：分享連結就會直接翻到那一頁，瀏覽器的上一頁也能用。',
    '可以把页码记在网址里：分享链接就会直接翻到那一页，浏览器的后退键也能用。',
  ) },
  { title: t('Turns by itself', '自動翻頁', '自动翻页'), body: t(
    'Autoplay for shop windows and exhibitions, at your pace. It stops as soon as a reader turns a page.',
    '適合櫥窗和展場，間隔時間自己訂。讀者一動手翻頁就停下來。',
    '适合橱窗和展厅，间隔时间自己定。读者一动手翻页就停下来。',
  ) },
  { title: t('Thousands of pages', '幾千頁也沒問題', '几千页也没问题'), body: t(
    'Only the pages showing and those next to them are loaded, so a long book costs what a short one does.',
    '只載入眼前和前後相鄰的頁面，書再厚也跟薄的一樣輕快。',
    '只加载眼前和前后相邻的页面，书再厚也和薄的一样轻快。',
  ) },
];
