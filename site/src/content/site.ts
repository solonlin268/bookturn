import { t, type Text } from '../i18n';

/**
 * Everything about the brand in one place. The page reads these at build time ({{key}} in
 * index.html) and at run time, so renaming, moving the repo or changing a link happens only here.
 */
export const site = {
  name: 'bookturn',
  /** The part of the headline set in vermilion: the promise */
  emphasis: t('like paper', '就像真的紙', '就像真的纸'),
  /** In Chinese, a zero-width space marks where the headline may break: nowhere else in a phrase */
  tagline: t('Pages that turn like paper', '翻起來，\u200b就像真的紙', '翻起来，\u200b就像真的纸'),
  description: t(
    'Put catalogues, magazines and picture books on the web as books readers can really turn: pages that bend, flick by and even tear like paper. One small library for plain JavaScript, React, Vue and Angular.',
    '把型錄、雜誌、繪本放上網頁，讀者翻起來就像手上拿著一本書：書頁會彎、能一口氣連翻，還撕得下來。一套小巧的元件，原生 JavaScript、React、Vue、Angular 都能用。',
    '把产品目录、杂志、绘本放到网页上，读者翻起来就像手里拿着一本书：书页会弯、能一口气连翻，还撕得下来。一个轻巧的组件库，原生 JavaScript、React、Vue、Angular 都能用。',
  ),
  /** The search result snippet and share card text: short enough to show whole (about 155 characters in English) */
  summary: t(
    'A flipbook library for the web: pages that bend, flick by and tear like paper. For catalogues, magazines and picture books, in JavaScript, React, Vue and Angular.',
    '網頁翻書元件：書頁會彎、能連翻、撕得下來，就像真的紙。適合型錄、雜誌與繪本，支援 JavaScript、React、Vue、Angular。',
    '网页翻书组件：书页会弯、能连翻、撕得下来，就像真的纸。适合产品目录、杂志与绘本，支持 JavaScript、React、Vue、Angular。',
  ),
  install: 'npm install bookturn',
  /** Next to each install command: what people need to know before they install */
  licence: t(
    'MIT licensed · Free for personal and commercial use',
    'MIT 授權 · 個人、商業專案都能免費使用',
    'MIT 协议 · 个人和商业项目均可免费使用',
  ),
  url: 'https://bookturn.loons-studio.com',
  author: 'Solon',
  links: {
    github: 'https://github.com/solonlin268/bookturn',
    npm: 'https://www.npmjs.com/package/bookturn',
    docs: 'https://github.com/solonlin268/bookturn#readme',
  },
};

/**
 * The offers section, not on the page for now: with only the free licence it said no more than
 * `licence` beside the install commands. To bring it back (say, once custom work has a contact
 * address), put `<!--@offers-->` in a section of index.html. Each offer is a card; `draft` keeps it out of the built page until it is
 * real, and an offer without `href` shows no button.
 */
export interface Offer {
  title: Text;
  price: Text;
  body: Text;
  points: Text[];
  cta?: { label: Text; href: string };
  draft?: boolean;
}

export const offers: Offer[] = [
  {
    title: t('Open source', '開源', '开源'),
    price: t('Free', '免費', '免费'),
    body: t(
      'The whole book, MIT licensed. Use it in personal and commercial projects.',
      '功能完整，採 MIT 授權，個人和商業專案都能用。',
      '功能完整，采用 MIT 协议，个人和商业项目都能用。',
    ),
    points: [
      t('Every feature on this page', '這一頁看到的功能全都有', '本页展示的功能全都有'),
      t(
        'Vanilla JS, Web Component, React, Vue, Angular',
        '原生 JS、Web Component、React、Vue、Angular',
        '原生 JS、Web Component、React、Vue、Angular',
      ),
      t('Issues and discussions on GitHub', '在 GitHub 回報問題、參與討論', '在 GitHub 提 Issue、参与讨论'),
    ],
    cta: { label: t('Star on GitHub', '到 GitHub 按顆星', '去 GitHub 点个 Star'), href: site.links.github },
  },
  {
    title: t('Custom work', '客製開發', '定制开发'),
    price: t('Let’s talk', '歡迎來信洽談', '欢迎联系洽谈'),
    body: t(
      'A reader built around your catalogue, magazine or archive, by the people who wrote the engine.',
      '想為自家的型錄、雜誌或館藏做一套專屬閱讀器？由寫出這個引擎的人親自操刀。',
      '想给自家的产品目录、杂志或馆藏做一套专属阅读器？由开发这个引擎的人亲自来做。',
    ),
    points: [
      t('Integration and theming', '系統串接與外觀客製', '系统对接与界面定制'),
      t('Features made for your content', '依你的內容量身開發功能', '按你的内容量身开发功能'),
      t('Priority fixes', '問題優先處理', '问题优先处理'),
    ],
    // Add a contact address (mailto: or a form) to show the button
    draft: true,
  },
  {
    title: t('Pro', 'Pro', 'Pro'),
    price: t('Coming later', '即將推出', '即将推出'),
    body: t(
      'Extras for publishers: PDF pages, a table of contents, search, reading statistics.',
      '給出版方的進階功能：PDF 頁面、目錄、全文搜尋、閱讀數據。',
      '面向出版方的进阶功能：PDF 页面、目录、全文搜索、阅读数据。',
    ),
    points: [],
    draft: true,
  },
];
