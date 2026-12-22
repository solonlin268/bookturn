import { t, type Text, type TextFn } from '../i18n';

/**
 * The page's own words: everything that is not a feature, a book or a control. `page` fills
 * {{key}} in index.html at build time; `runtime` is what the scripts say once the page is open.
 * Traditional Chinese quotes with 「」, Simplified with “”.
 */
export const page = {
  skip: t('Skip to content', '跳到主要內容', '跳到正文'),
  homeLabel: t('bookturn home', 'bookturn 首頁', 'bookturn 首页'),
  navMain: t('Main', '主選單', '主导航'),
  navFeatures: t('Features', '功能', '功能'),
  navShowcase: t('Showcase', '範例', '案例'),
  navPlayground: t('Playground', '試用', '试用'),
  navDocs: t('Docs', '文件', '文档'),
  navGuide: t('Moving from page-flip', '從 page-flip 換過來', '从 page-flip 迁移'),
  switchAsk: t('Using page-flip or react-pageflip?', '正在用 page-flip 或 react-pageflip？', '正在用 page-flip 或 react-pageflip？'),
  switchLink: t('See how to move over', '看怎麼換過來', '看怎么迁移'),
  onThisPage: t('On this page', '本頁內容', '本页内容'),
  guideTry: t('Try it in the playground', '到試用區動手試', '去试用区动手试'),
  guideAsk: t('Something missing? Tell us on GitHub', '少了什麼？到 GitHub 告訴我們', '缺了什么？到 GitHub 告诉我们'),
  getStarted: t('Get started', '開始使用', '开始使用'),
  menu: t('Menu', '選單', '菜单'),
  language: t('Language', '語言', '语言'),
  openSource: t('Open source', '開源', '开源'),
  copy: t('Copy', '複製', '复制'),
  stageHint: t('Grab any point on a page and pull', '在書頁上隨便抓一處，拉拉看', '在书页上随便按住一处，拖拖看'),
  featuresTitle: t('Everything readers do with a book in their hands', '拿著紙本書會做的事，在網頁上都做得到', '拿着纸质书会做的事，在网页上都能做'),
  featuresLede: t(
    'Every card below is live, not a recording. Turn, fold and tear the pages.',
    '下面每張卡片都是實際在跑的書，不是錄影。直接動手翻、折、撕。',
    '下面每张卡片都是实际运行的书，不是录屏。直接上手翻、折、撕。',
  ),
  showcaseTitle: t('Works with the pages you already have', '手上的書稿，直接就能用', '手头的书稿，直接就能用'),
  showcaseLede: t(
    'Most books arrive as scans or exported page images. Put them in and they become a book; zoom in and sharper versions load.',
    '多數書稿本來就是掃描檔或匯出的頁面圖。把圖片放進來就是一本書；放大時會自動換上更清楚的版本。',
    '多数书稿本来就是扫描件或导出的页面图。把图片放进来就是一本书；放大时会自动换上更清晰的版本。',
  ),
  showcaseTabs: t('Kind of book', '書的類型', '书的类型'),
  zoomHint: t('Double-click or double-tap a page to zoom', '在頁面上點兩下就能放大', '双击页面即可放大'),
  playgroundTitle: t('Set it up, copy the code', '調好選項，複製程式碼', '调好选项，复制代码'),
  playgroundLede: t(
    'Every change updates the book, and the code below for your framework.',
    '每改一項，書就跟著變，下方的程式碼也會改成你用的框架寫法。',
    '每改一项，书就跟着变，下方代码也会同步成你所用框架的写法。',
  ),
  ownFiles: t('Try your own images or PDF', '用你的圖片或 PDF 試試', '用你的图片或 PDF 试试'),
  backToSample: t('Back to the sample', '換回範例', '换回示例'),
  dropHint: t(
    'Or drop them on the book. Nothing is uploaded',
    '也可以直接拖到書上。檔案不會上傳',
    '也可以直接拖到书上。文件不会上传',
  ),
  zoom: t('Zoom in', '放大', '放大'),
  fullscreen: t('Fullscreen', '全螢幕', '全屏'),
  options: t('Options', '選項', '选项'),
  framework: t('Framework', '框架', '框架'),
  footer: t('Footer', '頁尾', '页脚'),
  mitLicense: t('MIT License', 'MIT 授權', 'MIT 协议'),
  offersTitle: t('Licence', '授權方式', '授权方式'),
  // The 404 page, which says it in every language at once
  notFoundTitle: t('This page doesn’t exist', '找不到這一頁', '找不到这一页'),
  notFoundBody: t(
    'The address may be mistyped, or the page has moved.',
    '網址可能打錯了，或是這一頁已經搬走。',
    '网址可能输错了，或者这一页已经移走。',
  ),
  notFoundHome: t('Back to the home page', '回到首頁', '回到首页'),
} satisfies Record<string, Text>;

export const runtime = {
  copied: t('Copied', '已複製', '已复制'),
  notAFile: t('That isn’t an image or a PDF', '這不是圖片，也不是 PDF', '这既不是图片，也不是 PDF'),
  cantOpen: t('That file couldn’t be opened', '這個檔案打不開', '这个文件打不开'),
  openingPdf: t('Opening the PDF…', '正在開啟 PDF…', '正在打开 PDF…'),
  drawingPage: {
    en: (number: number, count: number) => `Drawing page ${number} of ${count}…`,
    'zh-hant': (number: number, count: number) => `正在產生頁面 ${number} / ${count}…`,
    'zh-hans': (number: number, count: number) => `正在渲染页面 ${number} / ${count}…`,
  } satisfies TextFn<[number, number]>,
  images: {
    en: (count: number) => `${count} images`,
    'zh-hant': (count: number) => `${count} 張圖片`,
    'zh-hans': (count: number) => `${count} 张图片`,
  } satisfies TextFn<[number]>,
  loaded: {
    en: (count: number, source: string) => `${count} pages from ${source}. Nothing was uploaded`,
    'zh-hant': (count: number, source: string) => `已載入 ${count} 頁（${source}），檔案沒有上傳`,
    'zh-hans': (count: number, source: string) => `已载入 ${count} 页（${source}），文件没有上传`,
  } satisfies TextFn<[number, string]>,
  /** A showcase page's alt text */
  pageOf: {
    en: (book: string, number: number) => `${book}, page ${number}`,
    'zh-hant': (book: string, number: number) => `${book}，第 ${number} 頁`,
    'zh-hans': (book: string, number: number) => `${book}，第 ${number} 页`,
  } satisfies TextFn<[string, number]>,
  /** The words on the hero book's pages that are not chapters */
  heroCoverFoot: t('Turn the cover →', '翻開封面 →', '翻开封面 →'),
  heroInstallTitle: t('Put it on your site', '放進你的網站', '放进你的网站'),
  heroInstallBody: t(
    'Plain JavaScript, a web component, React, Vue or Angular.',
    '原生 JavaScript、Web Component、React、Vue、Angular 都能用。',
    '原生 JavaScript、Web Component、React、Vue、Angular 都能用。',
  ),
  heroTab: t('Here', '這頁', '这页'),
  /** The buttons under the playground's book, by what a press does next */
  zoomIn: t('Zoom in', '放大', '放大'),
  zoomOut: t('Actual size', '回到原尺寸', '回到原尺寸'),
  enterFullscreen: t('Fullscreen', '全螢幕', '全屏'),
  exitFullscreen: t('Exit fullscreen', '離開全螢幕', '退出全屏'),
  /** The playground's thumbnail strip, for screen readers */
  thumbnails: t('Pages', '頁面縮圖', '页面缩略图'),
  /** The playground's sample book */
  anthologyName: t('How this book works', '這本書怎麼用', '这本书怎么用'),
  anthologyLine: t('Six things to try', '六件可以試的事', '六件可以试的事'),
};

/**
 * What screen readers hear from a book: its name and how to use it, the page and spread
 * announcements, the page buttons and the bookmark controls. Passed to every book on the site.
 */
export const bookWords = {
  en: {
    label: (name: string) => `${name}. Use the arrow keys to turn pages.`,
    pageLabel: (page: number) => `Page ${page}`,
    spreadLabel: ([start, end]: [number, number], total: number) =>
      start === end ? `Page ${start} of ${total}` : `Pages ${start}–${end} of ${total}`,
    navLabels: { prev: 'Previous page', next: 'Next page' },
    sliderLabel: 'Page',
    bookmarkLabels: { add: (page: string) => `Add a bookmark: ${page}`, rename: (page: string) => `Name the bookmark: ${page}` },
  },
  'zh-hant': {
    label: (name: string) => `${name}。可以用方向鍵翻頁。`,
    pageLabel: (page: number) => `第 ${page} 頁`,
    spreadLabel: ([start, end]: [number, number], total: number) =>
      start === end ? `第 ${start} 頁，共 ${total} 頁` : `第 ${start}–${end} 頁，共 ${total} 頁`,
    navLabels: { prev: '上一頁', next: '下一頁' },
    sliderLabel: '頁面',
    bookmarkLabels: { add: (page: string) => `在${page}貼上索引貼`, rename: (page: string) => `替${page}的索引貼取名` },
  },
  'zh-hans': {
    label: (name: string) => `${name}。可使用方向键翻页。`,
    pageLabel: (page: number) => `第 ${page} 页`,
    spreadLabel: ([start, end]: [number, number], total: number) =>
      start === end ? `第 ${start} 页，共 ${total} 页` : `第 ${start}–${end} 页，共 ${total} 页`,
    navLabels: { prev: '上一页', next: '下一页' },
    sliderLabel: '页面',
    bookmarkLabels: { add: (page: string) => `在${page}贴上索引贴`, rename: (page: string) => `给${page}的索引贴命名` },
  },
};
