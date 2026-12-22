import { css, median, type Rgb } from './paperColor';

/** How an image fits a page of another shape: whole, with margins, or filling the page, cropped */
export type ImageFit = 'contain' | 'cover';

/** The margins beside an image that is fitted whole into a page of another shape */
export interface Margins {
  /** Of the first (top or left) and the last (bottom or right); null: can't be told */
  colours: [null | string, null | string];
  /** Each one's share of the page's height or width */
  share: number;
  /** The margins are above and below the image, not left and right of it */
  stacked: boolean;
}

/** Edge colours by image, so that each is read once: `stacked` (top and bottom) or not */
const known = new WeakMap<HTMLImageElement, { colours: Margins['colours']; key: string }>();

/**
 * Where an image leaves margins in a page (`ratio`: width / height), and what colour to give them:
 * that of the edge of the image they run along. Null when it fills the page, or hasn't loaded.
 */
export function marginsOf(img: HTMLImageElement, ratio: number): Margins | null {
  const { naturalHeight, naturalWidth } = img;
  if (!naturalWidth || !naturalHeight || !ratio) return null;
  const own = naturalWidth / naturalHeight;
  const stacked = own > ratio;
  const share = (1 - (stacked ? ratio / own : own / ratio)) / 2;
  // Less than a pixel: a page size is rounded, and so is an image's
  if (share < 0.0006) return null;
  const key = `${stacked}:${img.currentSrc || img.src}`;
  let entry = known.get(img);
  if (entry?.key !== key) known.set(img, (entry = { colours: edgeColours(img, stacked), key }));
  return { colours: entry.colours, share, stacked };
}

/** The usual colour along two opposite edges of an image. Null where it is see-through, or can't be read */
function edgeColours(img: HTMLImageElement, stacked: boolean): Margins['colours'] {
  const size = 48;
  const band = 2;
  const canvas = img.ownerDocument.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return [null, null];
  try {
    context.drawImage(img, 0, 0, size, size);
    const read = (at: number) => {
      const { data } = stacked ? context.getImageData(0, at, size, band) : context.getImageData(at, 0, band, size);
      const pixels: Rgb[] = [];
      for (let k = 0; k < data.length; k += 4) {
        if (data[k + 3]! >= 250) pixels.push([data[k]!, data[k + 1]!, data[k + 2]!]);
      }
      const colour = pixels.length * 8 > data.length ? median(pixels) : null;
      return colour && css(colour);
    };
    return [read(0), read(size - band)];
  } catch {
    // From another origin without CORS: it can be shown, not read
    return [null, null];
  }
}

/** The margins as a CSS background of the image element itself; '' for none */
export function marginBackground(margins: Margins | null) {
  if (!margins || (!margins.colours[0] && !margins.colours[1])) return '';
  const [first, last] = margins.colours.map((colour) => colour ?? 'transparent');
  // A pixel in under the image, so that no light line shows between the two
  const end = `calc(${(margins.share * 100).toFixed(3)}% + 1px)`;
  const start = `calc(${(100 - margins.share * 100).toFixed(3)}% - 1px)`;
  return `linear-gradient(to ${margins.stacked ? 'bottom' : 'right'}, ${first} ${end}, transparent ${end} ${start}, ${last} ${start})`;
}
