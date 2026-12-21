import type { FlipbookOptions } from '../../../src/dom';
import { t, type Text } from '../i18n';

/**
 * The showcase: books people really make, each as image pages (rendered by
 * scripts/render-assets.mjs into public/showcase/<id>/). Add a book here and to that script.
 * Real pictures need their source credited in `credit`.
 */
export interface ShowcaseBook {
  id: string;
  /** Tab label */
  label: Text;
  title: Text;
  body: Text;
  pages: number;
  /** Page size in px, as rendered: sets the book's shape */
  size: [width: number, height: number];
  options?: Partial<FlipbookOptions>;
  /** Shown under the description: where the pictures come from */
  credit?: Text;
}

export const showcase: ShowcaseBook[] = [
  {
    id: 'picture-book',
    label: t('Picture book', '繪本', '绘本'),
    title: t('Picture books', '童書繪本', '儿童绘本'),
    body: t(
      'Hard covers and page edges make it feel like a book off the shelf, and a double-click brings readers close to the drawings.',
      '精裝封面加上書頁邊緣，看起來就像從書架上拿下來的書；點兩下，就能湊近看插畫。',
      '精装封面加上书页边缘，看起来就像从书架上拿下来的书；双击就能凑近看插画。',
    ),
    pages: 28,
    size: [560, 690],
    options: { hardCover: true, pageEdges: true, paper: 'book' },
    credit: t(
      'The Story of the Three Little Pigs, drawn by L. Leslie Brooke. Library of Congress, Rare Book and Special Collections Division',
      '《三隻小豬》（The Story of the Three Little Pigs），L. Leslie Brooke 繪。美國國會圖書館善本與特藏部館藏',
      '《三只小猪》（The Story of the Three Little Pigs），L. Leslie Brooke 绘。美国国会图书馆善本与特藏部馆藏',
    ),
  },
  {
    id: 'magazine',
    label: t('Magazine', '雜誌', '杂志'),
    title: t('Magazines', '雜誌', '杂志'),
    body: t(
      'Spreads stay together the way they were laid out, and the small print in the ads is a double-click away.',
      '跨頁維持原本排版的樣子，廣告裡的小字點兩下就看得清楚。',
      '跨页保持原本排版的样子，广告里的小字双击就能看清。',
    ),
    pages: 14,
    size: [560, 783],
    options: { paper: 'magazine' },
    credit: t(
      'Liberty, 31 August 1929. Internet Archive, public domain',
      '《Liberty》週刊，1929 年 8 月 31 日。取自網際網路檔案館（Internet Archive），公有領域',
      '《Liberty》周刊，1929 年 8 月 31 日。来自互联网档案馆（Internet Archive），公有领域',
    ),
  },
  {
    id: 'catalogue',
    label: t('Catalogue', '型錄', '商品目录'),
    title: t('Catalogues', '商品型錄', '商品目录'),
    body: t(
      'Customers browse page by page as they would in print, and zoom in for the details and prices.',
      '客人可以像翻紙本一樣一頁頁瀏覽，想看細節和價格就放大。',
      '顾客可以像翻纸质版一样逐页浏览，想看细节和价格就放大。',
    ),
    pages: 16,
    size: [560, 758],
    options: { paper: 'magazine', pageEdges: true },
    credit: t(
      'Stark Bro’s Centennial Fruit Book, 1916. U.S. Department of Agriculture, National Agricultural Library, via Internet Archive',
      'Stark Bro’s《Centennial Fruit Book》，1916 年。美國農業部國家農業圖書館館藏，取自網際網路檔案館（Internet Archive）',
      'Stark Bro’s《Centennial Fruit Book》，1916 年。美国农业部国家农业图书馆馆藏，来自互联网档案馆（Internet Archive）',
    ),
  },
  {
    id: 'album',
    label: t('Photo album', '相簿', '相册'),
    title: t('Photo albums', '相簿', '相册'),
    body: t(
      'Landscape, portrait or square: the book takes the shape of your photos.',
      '橫的、直的、方的都行，書會照著照片的比例成形。',
      '横的、竖的、方的都行，书会按照片的比例成形。',
    ),
    pages: 8,
    size: [780, 600],
    options: { hardCover: true, paper: 'cardstock' },
    credit: t(
      'Photos from Unsplash by Karsten Winegeart, Lance Pearce, Sergei Gussev, Ricardo Jimenez, Daniel Gregoire, Joseph Vary, Eric Prouzet and Arlind Photography',
      '照片來自 Unsplash，攝影師：Karsten Winegeart、Lance Pearce、Sergei Gussev、Ricardo Jimenez、Daniel Gregoire、Joseph Vary、Eric Prouzet、Arlind Photography',
      '照片来自 Unsplash，摄影师：Karsten Winegeart、Lance Pearce、Sergei Gussev、Ricardo Jimenez、Daniel Gregoire、Joseph Vary、Eric Prouzet、Arlind Photography',
    ),
  },
];
