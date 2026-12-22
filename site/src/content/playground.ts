import { t, type Text } from '../i18n';

/**
 * Playground controls. Each one sets the option named by `key`; `initial` is what the playground
 * starts with and `libraryDefault` is the library's own default, so the generated code only lists
 * what differs from it. Add a control here when an option is worth showing off.
 */
export type Control =
  | {
      type: 'choice';
      key: string;
      label: Text;
      choices: [value: string, label: Text][];
      initial: string;
      libraryDefault: string;
      /** Only for the visitor's own images: the sample's pages are HTML, so it would do nothing there */
      ownImages?: true;
    }
  | {
      type: 'toggle';
      key: string;
      label: Text;
      initial: boolean;
      libraryDefault: boolean;
      /** Not a book option: turns on a part of its own, like the thumbnail strip */
      part?: true;
    }
  | {
      type: 'range';
      key: string;
      label: Text;
      min: number;
      max: number;
      step: number;
      unit: string;
      initial: number;
      libraryDefault: number;
    };

/**
 * The controls in groups: side by side under the book, or behind tabs on a phone. Keep them about
 * the same length
 */
export const controlGroups: { id: string; label: Text; controls: Control[] }[] = [
  {
    id: 'look',
    label: t('Look', '外觀', '外观'),
    controls: [
      {
        type: 'choice',
        key: 'paper',
        label: t('Paper', '紙張', '纸张'),
        choices: [
          ['bible', t('Bible', '聖經紙', '圣经纸')],
          ['newspaper', t('Newspaper', '報紙', '报纸')],
          ['book', t('Book', '書籍紙', '书籍纸')],
          ['magazine', t('Magazine', '雜誌紙', '杂志纸')],
          ['cardstock', t('Card', '卡紙', '卡纸')],
        ],
        initial: 'magazine',
        libraryDefault: 'newspaper',
      },
      { type: 'toggle', key: 'hardCover', label: t('Hard cover', '精裝封面', '精装封面'), initial: true, libraryDefault: false },
      { type: 'toggle', key: 'pageEdges', label: t('Page edges', '顯示書頁邊緣', '显示书页边缘'), initial: true, libraryDefault: false },
    ],
  },
  {
    id: 'layout',
    label: t('Layout', '版面', '版式'),
    controls: [
      {
        type: 'choice',
        key: 'mode',
        label: t('Pages at a time', '一次顯示', '同时显示'),
        choices: [
          ['auto', t('Auto', '自動', '自动')],
          ['double', t('Spread', '雙頁', '双页')],
          ['single', t('Single', '單頁', '单页')],
        ],
        initial: 'auto',
        libraryDefault: 'auto',
      },
      {
        type: 'choice',
        key: 'direction',
        label: t('Binding', '裝訂邊', '装订边'),
        choices: [
          ['ltr', t('Left', '左邊', '左侧')],
          ['rtl', t('Right', '右邊', '右侧')],
        ],
        initial: 'ltr',
        libraryDefault: 'ltr',
      },
      {
        type: 'choice',
        key: 'imageFit',
        label: t('Images of another shape', '比例不同的圖片', '比例不同的图片'),
        choices: [
          ['contain', t('Show whole', '完整顯示', '完整显示')],
          ['cover', t('Fill and crop', '填滿裁切', '填满裁切')],
        ],
        initial: 'contain',
        libraryDefault: 'contain',
        ownImages: true,
      },
      { type: 'toggle', key: 'cover', label: t('Cover on its own', '封面單獨一頁', '封面单独一页'), initial: true, libraryDefault: true },
    ],
  },
  {
    id: 'turning',
    label: t('Turning', '翻頁', '翻页'),
    controls: [
      {
        type: 'range',
        key: 'duration',
        label: t('Turn duration', '翻頁時間', '翻页时长'),
        min: 200,
        max: 1600,
        step: 50,
        unit: 'ms',
        initial: 700,
        libraryDefault: 700,
      },
      { type: 'toggle', key: 'autoplay', label: t('Turn by itself', '自動翻頁', '自动翻页'), initial: false, libraryDefault: false },
      { type: 'toggle', key: 'tearable', label: t('Tearable', '可以撕頁', '允许撕页'), initial: false, libraryDefault: false },
      { type: 'toggle', key: 'crumple', label: t('Shake a torn page into a ball', '撕下後可搖成紙團', '撕下后可摇成纸团'), initial: true, libraryDefault: true },
    ],
  },
  {
    id: 'tools',
    label: t('Tools', '工具', '工具'),
    controls: [
      { type: 'toggle', key: 'navButtons', label: t('Page buttons', '顯示翻頁按鈕', '显示翻页按钮'), initial: false, libraryDefault: false },
      { type: 'toggle', key: 'slider', label: t('Page slider', '顯示進度滑桿', '显示进度滑块'), initial: false, libraryDefault: false },
      { type: 'toggle', key: 'thumbnails', label: t('Thumbnails', '顯示縮圖', '显示缩略图'), initial: false, libraryDefault: false, part: true },
      { type: 'toggle', key: 'editBookmarks', label: t('Readers can add tabs', '讀者可貼索引貼', '读者可贴索引贴'), initial: true, libraryDefault: false },
    ],
  },
];

export const controls: Control[] = controlGroups.flatMap((group) => group.controls);
