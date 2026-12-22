import { t, type Text } from '../i18n';

/**
 * The guide for people moving from page-flip (StPageFlip) and react-pageflip. Checked against the
 * source of page-flip 2.0.7 and react-pageflip 2.0.3; check the bookturn side whenever its public
 * API changes. In text, `backticks` make code.
 */

/** page-flip's name, bookturn's, and what to know */
export type Row = [before: string, after: string | Text, note?: Text];

interface Section {
  id: string;
  title: Text;
  body?: Text[];
  list?: { name?: Text; body: Text }[];
  samples?: { label: string | Text; code: string }[];
  rows?: Row[];
  after?: Text[];
}

const none = t('None', '沒有', '没有');
const notNeeded = t('Not needed', '不需要', '不需要');

const sections: Section[] = [
  {
    id: 'differences',
    title: t('What works differently', '哪些地方不一樣', '哪些地方不一样'),
    body: [
      t(
        'Most options only change their name. These six behave differently, so read them first.',
        '大部分選項只是換個名字。下面六點的行為不一樣，請先看過。',
        '大部分选项只是换个名字。下面六点的行为不一样，请先看一遍。',
      ),
    ],
    list: [
      {
        name: t('Pages count from 1.', '頁碼從 1 開始。', '页码从 1 开始。'),
        body: t('page-flip counts from 0, so add 1 to every page number you pass or store.', 'page-flip 從 0 開始，所以傳入或存下來的頁碼都要加 1。', 'page-flip 从 0 开始，所以传入或保存的页码都要加 1。'),
      },
      {
        name: t('The first page is a cover.', '第一頁預設是封面。', '第一页默认是封面。'),
        body: t(
          'It stands alone unless you say otherwise. If you never set `showCover`, pass `cover: false` to keep pages 1 and 2 side by side.',
          '沒有特別設定時，第一頁會單獨顯示。如果你原本沒有開 `showCover`，請加上 `cover: false`，第 1、2 頁才會照舊並排。',
          '没有特别设置时，第一页会单独显示。如果你原来没有开启 `showCover`，请加上 `cover: false`，第 1、2 页才会照旧并排。',
        ),
      },
      {
        name: t('The container sets the size.', '大小由容器決定。', '大小由容器决定。'),
        body: t(
          'The book fills the element you give it and does not stretch it, so that element needs a height.',
          '書會填滿你給的元素，但不會把它撐開，所以那個元素一定要有高度。',
          '书会填满你给的元素，但不会把它撑开，所以那个元素一定要有高度。',
        ),
      },
      {
        name: t('A click turns the page only at a corner.', '點角落才會翻頁。', '点击角落才会翻页。'),
        body: t(
          'Elsewhere on the page, readers drag. Add `navButtons: true` if yours are used to clicking.',
          '頁面其他地方要用拖的。如果你的讀者習慣用點的，可以加上 `navButtons: true`。',
          '页面其他地方要用拖动。如果你的读者习惯点击，可以加上 `navButtons: true`。',
        ),
      },
      {
        name: t('The mouse wheel turns pages.', '滾輪會翻頁。', '滚轮会翻页。'),
        body: t(
          'While the pointer is on the book, the page around it does not scroll. Pass `wheel: false` to scroll as before.',
          '游標在書上時，外面的網頁不會跟著捲動。想維持原本的捲動，請設 `wheel: false`。',
          '光标在书上时，外面的网页不会跟着滚动。想保持原来的滚动，请设 `wheel: false`。',
        ),
      },
      {
        name: t('Images keep their shape.', '圖片不會變形。', '图片不会变形。'),
        body: t(
          'page-flip stretches an image to fill the page; bookturn fits it inside. Set `aspectRatio` to the shape of your images to avoid margins, or `imageFit: \'cover\'` to fill the page and crop the rest.',
          'page-flip 會把圖片拉滿整頁，bookturn 則是完整放進頁面裡。把 `aspectRatio` 設成圖片的比例，就不會留邊；也可以用 `imageFit: \'cover\'` 填滿整頁，多的部分裁掉。',
          'page-flip 会把图片拉满整页，bookturn 则是完整放进页面里。把 `aspectRatio` 设成图片的比例，就不会留边；也可以用 `imageFit: \'cover\'` 填满整页，多的部分裁掉。',
        ),
      },
    ],
  },
  {
    id: 'images',
    title: t('A book of images', '圖片做的書', '图片做的书'),
    samples: [
      {
        label: 'page-flip',
        code: `import { PageFlip } from 'page-flip';

const container = document.querySelector('#book');
const book = new PageFlip(container, {
  width: 400,
  height: 600,
  showCover: true,
});
book.loadFromImages(['/p1.jpg', '/p2.jpg', '/p3.jpg']);
book.on('flip', (event) => {
  console.log('Page', event.data + 1);
});`,
      },
      {
        label: 'bookturn',
        code: `import { createFlipbook } from 'bookturn/dom';

const container = document.querySelector('#book');
const book = createFlipbook(container, {
  pages: ['/p1.jpg', '/p2.jpg', '/p3.jpg'],
  aspectRatio: 400 / 600,
  wheel: false,
  onPageChange: (page) => {
    console.log('Page', page);
  },
});`,
      },
      {
        label: 'CSS',
        code: `#book {
  max-width: 800px;
  aspect-ratio: 800 / 600;
}

/* Taller than wide: one page at a time */
@media (max-width: 640px) {
  #book { aspect-ratio: 400 / 600; }
}`,
      },
    ],
    after: [
      t(
        'The CSS does the work of `width`, `height` and `size: \'stretch\'`: two pages while the container is at least as wide as it is tall, one page when it is taller.',
        '這段 CSS 取代了 `width`、`height` 和 `size: \'stretch\'`：容器的寬度不小於高度時顯示兩頁，比較高時顯示一頁。',
        '这段 CSS 取代了 `width`、`height` 和 `size: \'stretch\'`：容器的宽度不小于高度时显示两页，更高时显示一页。',
      ),
    ],
  },
  {
    id: 'html',
    title: t('A book of HTML pages', 'HTML 頁面做的書', 'HTML 页面做的书'),
    body: [
      t(
        'Pass the number of pages and put each one in place when the book asks for it. Your existing elements can stay as they are.',
        '傳入頁數，書需要哪一頁時，再把那一頁放進去。原本的元素不用改。',
        '传入页数，书需要哪一页时，再把那一页放进去。原来的元素不用改。',
      ),
    ],
    samples: [
      {
        label: 'page-flip',
        code: `const container = document.querySelector('#book');
const book = new PageFlip(container, {
  width: 400,
  height: 600,
  showCover: true,
});
const items = document.querySelectorAll('.my-page');
book.loadFromHTML(items);`,
      },
      {
        label: 'bookturn',
        code: `const items = [...document.querySelectorAll('.my-page')];
// The book puts back the ones it shows
items.forEach((item) => item.remove());

const container = document.querySelector('#book');
const book = createFlipbook(container, {
  pages: items.length,
  aspectRatio: 400 / 600,
  hardCover: true,
  wheel: false,
  renderPage: (element, page) => {
    element.append(items[page - 1]);
  },
});`,
      },
    ],
    after: [
      t(
        'Give `.my-page` a `height: 100%` so its background fills the page.',
        '記得替 `.my-page` 加上 `height: 100%`，背景才會填滿整頁。',
        '记得给 `.my-page` 加上 `height: 100%`，背景才会填满整页。',
      ),
    ],
  },
  {
    id: 'react',
    title: t('From react-pageflip', '從 react-pageflip 換過來', '从 react-pageflip 迁移'),
    body: [
      t(
        'Children become `renderPage`, and page components no longer need `forwardRef`. The methods are on the ref itself, without `pageFlip()`.',
        '原本的子元件改用 `renderPage` 畫，頁面元件不再需要 `forwardRef`。方法直接放在 ref 上，不用再呼叫 `pageFlip()`。',
        '原来的子组件改用 `renderPage` 渲染，页面组件不再需要 `forwardRef`。方法直接放在 ref 上，不用再调用 `pageFlip()`。',
      ),
    ],
    samples: [
      {
        label: 'react-pageflip',
        code: `import { useRef } from 'react';
import HTMLFlipBook from 'react-pageflip';

function Reader({ chapters }) {
  const book = useRef(null);
  return (
    <>
      <HTMLFlipBook
        ref={book}
        width={400}
        height={600}
        onFlip={(event) => console.log(event.data + 1)}
      >
        {chapters.map((chapter) => (
          <Page key={chapter.id} chapter={chapter} />
        ))}
      </HTMLFlipBook>
      <button onClick={() => book.current.pageFlip().flipNext()}>
        Next
      </button>
    </>
  );
}`,
      },
      {
        label: 'bookturn',
        code: `import { useRef } from 'react';
import { Flipbook } from 'bookturn/react';

function Reader({ chapters }) {
  const book = useRef(null);
  return (
    <>
      <div style={{ maxWidth: 800, aspectRatio: '800 / 600' }}>
        <Flipbook
          ref={book}
          pages={chapters.length}
          aspectRatio={400 / 600}
          cover={false}
          wheel={false}
          renderPage={(page) => <Page chapter={chapters[page - 1]} />}
          onPageChange={(page) => console.log(page)}
        />
      </div>
      <button onClick={() => book.current.next()}>Next</button>
    </>
  );
}`,
      },
    ],
    after: [
      t(
        'For images, pass their addresses as `pages` and leave `renderPage` out. To hold the page in your own state, use `page` with `onPageChange`.',
        '如果每頁都是圖片，把網址陣列傳給 `pages` 就好，不用寫 `renderPage`。想自己管理頁碼，就用 `page` 搭配 `onPageChange`。',
        '如果每页都是图片，把地址数组传给 `pages` 就行，不用写 `renderPage`。想自己管理页码，就用 `page` 搭配 `onPageChange`。',
      ),
    ],
  },
  {
    id: 'options',
    title: t('Options', '選項', '选项'),
    rows: [
      ['width, height', 'aspectRatio', t('Width divided by height. The size itself comes from CSS', '寬除以高。實際大小由 CSS 決定', '宽除以高。实际大小由 CSS 决定')],
      ['size, minWidth, maxWidth, minHeight, maxHeight, autoSize', 'CSS', t('Set them on the container', '寫在容器上', '写在容器上')],
      ['startPage', 'page', t('Counts from 1. In React, `defaultPage`', '從 1 開始。React 用 `defaultPage`', '从 1 开始。React 用 `defaultPage`')],
      ['showCover: true', 'cover: true', t('The default. For HTML pages add `hardCover: true`, since page-flip makes covers rigid there', '這是預設值。HTML 頁面請再加 `hardCover: true`，因為 page-flip 會把封面當成硬殼', '这是默认值。HTML 页面请再加 `hardCover: true`，因为 page-flip 会把封面当成硬壳')],
      ['showCover: false', 'cover: false', t('page-flip’s default, but not bookturn’s', '這是 page-flip 的預設值，但不是 bookturn 的', '这是 page-flip 的默认值，但不是 bookturn 的')],
      ['usePortrait: false', "mode: 'double'", t('Always two pages. `\'single\'` is always one', '固定顯示兩頁。`\'single\'` 則固定一頁', '固定显示两页。`\'single\'` 则固定一页')],
      ['flippingTime', 'duration', t('700 ms by default instead of 1000. The kind of `paper` also changes the pace', '預設 700 毫秒，原本是 1000。`paper` 的種類也會影響快慢', '默认 700 毫秒，原来是 1000。`paper` 的种类也会影响快慢')],
      ['useMouseEvents: false', 'swipe, corners, wheel, pinch, doubleTap: false', t('Each can be turned off by itself', '每一項都能分開關閉', '每一项都能单独关闭')],
      ['showPageCorners: false', 'corners: false', t('Also stops corners from being clicked or dragged', '角落也會變成不能點、不能拖', '角落也会变成不能点击、不能拖动')],
      ['disableFlipByClick: true', notNeeded, t('Only corners react to a click', '本來就只有角落點了會翻', '本来就只有角落点击会翻页')],
      ['clickEventForward', notNeeded, t('Links, buttons and form fields in a page always work', '頁面裡的連結、按鈕和表單欄位一律能用', '页面里的链接、按钮和表单字段一律可用')],
      ['mobileScrollSupport', notNeeded, t('Swiping up or down on the book scrolls the page', '在書上往上下滑，網頁會照常捲動', '在书上上下滑动，网页会照常滚动')],
      ['startZIndex', 'CSS', t('Set `z-index` on the container', '在容器上設 `z-index`', '在容器上设 `z-index`')],
      ['drawShadow, maxShadowOpacity', 'paper', t('No switch; each kind of paper has its own shading', '沒有開關，每種紙有自己的陰影', '没有开关，每种纸有自己的阴影')],
      ['swipeDistance', none, t('How far and how fast the page is pulled decides', '由拖曳的距離和速度判斷', '由拖动的距离和速度判断')],
    ],
  },
  {
    id: 'methods',
    title: t('Methods', '方法', '方法'),
    rows: [
      ['flipNext(), flipPrev()', 'next(), prev()', t('There is no corner to choose', '不能指定從哪個角翻', '不能指定从哪个角翻')],
      ['flip(n)', 'goTo(n + 1)', t('Turns the sheets in between too', '中間的頁也會一張張翻過去', '中间的页也会一张张翻过去')],
      ['turnToPage(n)', 'goTo(n + 1)', t('To skip the animation, see below', '不要動畫的寫法見下方', '不要动画的写法见下方')],
      ['getCurrentPageIndex()', 'state.page - 1'],
      ['getPageCount()', 'state.total'],
      ['getOrientation()', 'state.isDouble', t('`true` for landscape', '`true` 就是 landscape', '`true` 就是 landscape')],
      ['updateFromImages(images)', 'setOptions({ pages })'],
      ['updateFromHtml(items)', 'setOptions({ pages, renderPage })', t('Pass a new `renderPage` function to draw the pages again', '傳入新的 `renderPage` 函式，頁面才會重畫', '传入新的 `renderPage` 函数，页面才会重新绘制')],
      ['getBoundsRect()', none],
      ['destroy()', 'destroy()', t('Your container stays; page-flip removes it', '會留下你的容器，page-flip 則會一起移除', '会保留你的容器，page-flip 则会一并移除')],
    ],
    samples: [
      {
        label: t('Jump without the animation', '不要動畫，直接跳頁', '不要动画，直接跳页'),
        code: `const { duration } = book.options;
book.setOptions({ duration: 0 });
book.goTo(5);
book.setOptions({ duration });`,
      },
    ],
  },
  {
    id: 'events',
    title: t('Events', '事件', '事件'),
    body: [
      t(
        'Callbacks are options, and they receive the value itself instead of an event object.',
        '事件改成選項裡的 callback，直接收到值，不再包一層事件物件。',
        '事件改成选项里的回调，直接收到值，不再包一层事件对象。',
      ),
    ],
    rows: [
      ['flip', 'onPageChange(page)', t('Called as the turn starts. For after it lands, use `onFlipEnd`', '一開始翻就會呼叫。想等翻完再處理，用 `onFlipEnd`', '一开始翻就会调用。想等翻完再处理，用 `onFlipEnd`')],
      ['changeOrientation', 'onStateChange(state)', t('Read `state.isDouble`', '看 `state.isDouble`', '看 `state.isDouble`')],
      ['changeState', 'onFlipStart, onFlipEnd', t('Nothing is reported while a corner is only lifted', '角落只是掀起來時不會通知', '角落只是掀起来时不会通知')],
      ['init', notNeeded, t('The book is ready when `createFlipbook` returns', '`createFlipbook` 回傳時就能用了', '`createFlipbook` 返回时就能用了')],
      ['update', notNeeded, t('`setOptions` takes effect at once', '`setOptions` 會立刻生效', '`setOptions` 会立刻生效')],
    ],
  },
  {
    id: 'missing',
    title: t('What bookturn doesn’t have', 'bookturn 沒有的功能', 'bookturn 没有的功能'),
    list: [
      {
        body: t(
          'Rigid pages in the middle of a book (`data-density="hard"`). Only the covers can be boards.',
          '書中間的硬頁（`data-density="hard"`）。只有封面和封底能做成硬殼。',
          '书中间的硬页（`data-density="hard"`）。只有封面和封底能做成硬壳。',
        ),
      },
      {
        body: t(
          'Drawing on a canvas. Pages are always elements in the document.',
          '用 canvas 繪製。頁面一律是網頁上的元素。',
          '用 canvas 绘制。页面一律是网页上的元素。',
        ),
      },
      {
        body: t(
          'Turning shadows off, or choosing which corner `next()` lifts.',
          '關閉陰影，或指定 `next()` 要掀哪個角。',
          '关闭阴影，或指定 `next()` 掀起哪个角。',
        ),
      },
    ],
  },
  {
    id: 'gains',
    title: t('What you get', '換過來多了什麼', '迁移后多了什么'),
    list: [
      { body: t('Zoom by pinch, wheel or double-tap, and fullscreen that also works on iPhone.', '雙指、滾輪或點兩下縮放，還有 iPhone 也能用的全螢幕。', '双指、滚轮或双击缩放，还有 iPhone 也能用的全屏。') },
      { body: t('Right-to-left books, with `direction: \'rtl\'`.', '從右往左翻的書，設 `direction: \'rtl\'` 就行。', '从右往左翻的书，设 `direction: \'rtl\'` 就行。') },
      { body: t('Bookmarks, a page slider, thumbnails, and the page number in the URL.', '書籤、頁面滑桿、縮圖列，還能把頁碼寫進網址。', '书签、页面滑块、缩略图，还能把页码写进网址。') },
      { body: t('Keyboard control, announcements for screen readers, and respect for reduced motion.', '鍵盤操作、螢幕閱讀器報讀，也會配合系統的減少動態設定。', '键盘操作、屏幕阅读器播报，也会配合系统的减少动态效果设置。') },
      { body: t('Components for React, Vue and Angular, a web component, and types included.', 'React、Vue、Angular 元件、Web Component，型別也都內附。', 'React、Vue、Angular 组件、Web Component，类型也都自带。') },
    ],
  },
];

export const guide = {
  title: t(
    'Moving from page-flip (StPageFlip) to bookturn',
    '從 page-flip（StPageFlip）換到 bookturn',
    '从 page-flip（StPageFlip）迁移到 bookturn',
  ),
  heading: t('Moving from page-flip', '從 page-flip 換過來', '从 page-flip 迁移'),
  summary: t(
    'How to replace page-flip (StPageFlip) or react-pageflip with bookturn: code before and after, and every option, method and event side by side.',
    '把 page-flip（StPageFlip）或 react-pageflip 換成 bookturn 的做法：前後程式碼對照，以及選項、方法、事件的對照表。',
    '把 page-flip（StPageFlip）或 react-pageflip 换成 bookturn 的做法：前后代码对照，以及选项、方法、事件的对照表。',
  ),
  lede: t(
    'For projects that use page-flip (StPageFlip) or react-pageflip: the code before and after, and where each option, method and event went.',
    '給正在用 page-flip（StPageFlip）或 react-pageflip 的專案：改寫前後的程式碼，以及每個選項、方法、事件對應到什麼。',
    '给正在用 page-flip（StPageFlip）或 react-pageflip 的项目：改写前后的代码，以及每个选项、方法、事件对应到什么。',
  ),
  note: t(
    'Compared with page-flip 2.0.7 and react-pageflip 2.0.3. bookturn is a separate project, not affiliated with either.',
    '對照版本：page-flip 2.0.7、react-pageflip 2.0.3。bookturn 是獨立的專案，與兩者沒有關係。',
    '对照版本：page-flip 2.0.7、react-pageflip 2.0.3。bookturn 是独立的项目，与两者没有关系。',
  ),
  notes: t('Good to know', '說明', '说明'),
  tableLabel: t('page-flip and bookturn side by side', 'page-flip 與 bookturn 對照表', 'page-flip 与 bookturn 对照表'),
  sections,
};
