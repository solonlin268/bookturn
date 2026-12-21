/** A colour as red, green and blue, 0–255 */
export type Rgb = [number, number, number];

/** Pages lighter than this (relative luminance, 0–1) count as paper; darker ones are full-bleed art */
const LIGHT = 0.55;

const luminance = ([r, g, b]: Rgb) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Per channel, the middle value: one odd pixel (a folio, a rule) doesn't tint the result */
export function median(colours: Rgb[]): Rgb | null {
  if (!colours.length) return null;
  const middle = (channel: number) => {
    const values = colours.map((colour) => colour[channel]!).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)]!;
  };
  return [middle(0), middle(1), middle(2)];
}

/**
 * The colour of a page image's margins: the paper it is printed on. Read from a thin band all
 * round, where there is least ink. Null when the image can't be read (cross-origin without CORS
 * taints the canvas) or its margins are dark (full-bleed art, a cover): then it says nothing about
 * the paper.
 */
export function marginColour(img: HTMLImageElement): Rgb | null {
  if (!img.naturalWidth || !img.naturalHeight) return null;
  const width = 48;
  const height = Math.max(8, Math.round((width * img.naturalHeight) / img.naturalWidth));
  const canvas = img.ownerDocument.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  let data: Uint8ClampedArray;
  try {
    context.drawImage(img, 0, 0, width, height);
    data = context.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }
  const band = 2;
  const pixels: Rgb[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= band && x < width - band && y >= band && y < height - band) continue;
      const at = (y * width + x) * 4;
      // Transparent margins are no paper at all
      if (data[at + 3]! < 250) continue;
      pixels.push([data[at]!, data[at + 1]!, data[at + 2]!]);
    }
  }
  const colour = median(pixels);
  return colour && luminance(colour) >= LIGHT ? colour : null;
}

/** The background a custom page's content paints, when it is solid and light */
export function backgroundColour(element: Element): Rgb | null {
  const view = element.ownerDocument.defaultView;
  if (!view) return null;
  const match = view.getComputedStyle(element).backgroundColor.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a = 1] = match[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
  if (r === undefined || g === undefined || b === undefined || a < 0.99) return null;
  const colour: Rgb = [r, g, b];
  return luminance(colour) >= LIGHT ? colour : null;
}

export const css = ([r, g, b]: Rgb) => `rgb(${r}, ${g}, ${b})`;
