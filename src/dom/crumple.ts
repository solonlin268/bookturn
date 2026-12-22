import type { Crumpled, Facet } from '../core/engine';
import type { Size } from '../core/geometry';

import { matrix } from '../core/geometry';
import { type ImageFit, marginsOf } from './imageFit';

/**
 * A sheet being crumpled (see core/crumple.ts). Pages that are images are drawn once and painted from
 * there, all facets on one canvas. Custom pages can't be painted on a canvas: each facet is then an
 * element with a copy of the page in it.
 */
export interface CrumpleView {
  remove(): void;
  update(crumpled: Crumpled | null, size: Size): void;
}

interface FacetView {
  el: HTMLElement;
  /** The page's two sides, each drawn once that side has been towards the viewer */
  faces: { back?: HTMLElement; front?: HTMLElement };
  shade: HTMLElement;
  /** What was last set, so that only what changed is set again */
  z: number;
}

type Side = 'back' | 'front';

/** What a side of the sheet shows: an image, a copy of a custom page, or nothing (blank paper) */
export type CrumplePage = HTMLElement | HTMLImageElement | null;

/** CSS clip-path of a facet, within its box */
const clipOf = ({ box, outline }: Facet) =>
  `polygon(${outline.map((p) => `${(p.x - box.x).toFixed(2)}px ${(p.y - box.y).toFixed(2)}px`).join(', ')})`;

/** CSS gradient of a facet's shade, within its box */
function shadeOf({ box, shade: { colours, from, places, to } }: Facet) {
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const [x, y] = [(to.x - from.x) / long, (to.y - from.y) / long];
  // CSS runs a gradient through the box's middle, over the length that just covers its corners
  const length = Math.abs(box.width * x) + Math.abs(box.height * y);
  const start = length / 2 + (from.x - box.x - box.width / 2) * x + (from.y - box.y - box.height / 2) * y;
  const stops = colours.map((colour, index) => `${colour} ${(start + places[index]! * long).toFixed(1)}px`);
  return `linear-gradient(${Math.atan2(x, -y).toFixed(3)}rad, ${stops.join(', ')})`;
}

const layer = () => {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;
  Object.assign(el.style, { inset: '0', pointerEvents: 'none', position: 'absolute', transformOrigin: '0 0' });
  return el;
};

interface Mesh {
  el: HTMLElement;
  update(crumpled: Crumpled, size: Size): void;
}

/**
 * @param pageOf what a page shows, for this sheet alone to use; null for blank paper. Given a
 *   `part`, only that part of it will show
 * @param custom the page is a custom one, not an image
 * @param mirrored the book is mirrored ('rtl'), so each page's content is mirrored back
 * @param paperColor the colour of the blank paper
 * @param imageFit how an image of another shape fits the page
 */
export function createCrumpleView(
  parent: HTMLElement,
  pageOf: (page: number, part?: Facet['box']) => CrumplePage,
  custom: (page: number) => boolean,
  mirrored: () => boolean,
  paperColor: () => string,
  imageFit: () => ImageFit,
): CrumpleView {
  let drawn: null | { key: string; mesh: Mesh; shadows: HTMLElement[] } = null;

  const flipped = (side: Side) => (side === 'back') !== mirrored();

  /** All facets on one canvas, just large enough for the sheet however it is turned, which goes along with it */
  function paint(): Mesh {
    const el = layer();
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    el.append(canvas);
    const context = canvas.getContext('2d')!;
    const pages: { [side in Side]?: { image: HTMLImageElement | null; ready: boolean; sheet: HTMLCanvasElement | null } } = {};

    /** A side of the sheet at the size it shows, drawn once: decoding or drawing it anew is what costs */
    function sheetOf(crumpled: Crumpled, side: Side, size: Size, ratio: number) {
      const number = crumpled[side];
      const page = (pages[side] ??= { image: number === null ? null : (pageOf(number) as HTMLImageElement | null), ready: false, sheet: null });
      const loaded = !page.image || (page.image.complete && page.image.naturalWidth > 0);
      // Blank while it loads (or for good, if it can't), then drawn once more
      if (page.sheet && (page.ready || !loaded)) return page.sheet;
      const sheet = document.createElement('canvas');
      sheet.width = Math.ceil(size.width * ratio);
      sheet.height = Math.ceil(size.height * ratio);
      const to = sheet.getContext('2d')!;
      to.fillStyle = number === null ? paperColor() : '#fff';
      to.fillRect(0, 0, sheet.width, sheet.height);
      if (page.image && loaded) {
        if (flipped(side)) to.setTransform(-1, 0, 0, 1, sheet.width, 0);
        to.imageSmoothingQuality = 'high';
        // In the middle of the page, whole or cropped, as the page itself shows it
        const { naturalHeight, naturalWidth } = page.image;
        const whole = imageFit() === 'contain';
        const margins = whole ? marginsOf(page.image, size.width / size.height) : null;
        margins?.colours.forEach((colour, last) => {
          if (!colour) return;
          to.fillStyle = colour;
          const { height, width } = sheet;
          // A pixel in under the image
          const deep = Math.ceil(margins.share * (margins.stacked ? height : width)) + 1;
          if (margins.stacked) to.fillRect(0, last ? height - deep : 0, width, deep);
          else to.fillRect(last ? width - deep : 0, 0, deep, height);
        });
        const fit = Math[whole ? 'min' : 'max'](sheet.width / naturalWidth, sheet.height / naturalHeight);
        const [width, height] = [naturalWidth * fit, naturalHeight * fit];
        to.drawImage(page.image, (sheet.width - width) / 2, (sheet.height - height) / 2, width, height);
      }
      page.sheet = sheet;
      page.ready = loaded;
      return sheet;
    }

    return {
      el,
      update({ facets, ...crumpled }, size) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const side = Math.ceil(Math.hypot(size.width, size.height) * 1.15);
        const pixels = Math.ceil(side * ratio);
        if (canvas.width !== pixels) {
          canvas.width = canvas.height = pixels;
          canvas.style.width = canvas.style.height = `${side}px`;
        } else {
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.clearRect(0, 0, pixels, pixels);
        }
        let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
        for (const { matrix: m, outline } of facets) {
          for (const p of outline) {
            const x = m[0] * p.x + m[2] * p.y + m[4];
            const y = m[1] * p.x + m[3] * p.y + m[5];
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        }
        const x = (left + right - side) / 2;
        const y = (top + bottom - side) / 2;
        canvas.style.transform = `translate(${x}px, ${y}px)`;
        const k = pixels / side;
        for (const { box, face, matrix: m, outline, shade } of [...facets].sort((a, b) => a.z - b.z)) {
          context.setTransform(k * m[0], k * m[1], k * m[2], k * m[3], k * (m[4] - x), k * (m[5] - y));
          context.beginPath();
          for (const p of outline) context.lineTo(p.x, p.y);
          context.closePath();
          const sheet = sheetOf({ facets, ...crumpled }, face, size, ratio);
          // Only the part of the page behind the facet, kept within the page. (A pattern would do
          // without clipping, but is several times slower in Safari)
          const from = { x: Math.max(0, box.x), y: Math.max(0, box.y) };
          const width = Math.min(size.width, box.x + box.width) - from.x;
          const height = Math.min(size.height, box.y + box.height) - from.y;
          context.save();
          context.clip();
          context.drawImage(sheet, from.x * ratio, from.y * ratio, width * ratio, height * ratio, from.x, from.y, width, height);
          context.restore();
          const gradient = context.createLinearGradient(shade.from.x, shade.from.y, shade.to.x, shade.to.y);
          shade.colours.forEach((colour, index) => gradient.addColorStop(shade.places[index]!, colour));
          context.fillStyle = gradient;
          context.fill();
        }
      },
    };
  }

  /** An element for each facet, with a copy of the page behind its own piece of it */
  function copies(crumpled: Crumpled): Mesh {
    const el = layer();
    const views = crumpled.facets.map((facet): FacetView => {
      const { box } = facet;
      const piece = document.createElement('div');
      const clip = clipOf(facet);
      Object.assign(piece.style, {
        clipPath: clip,
        contain: 'strict',
        height: `${box.height}px`,
        left: '0',
        // Page and shade are put together before they are clipped. Clipped one by one, the soft edge of
        // the shade lets a light line of the page through along every crease
        opacity: '0.999',
        overflow: 'hidden',
        position: 'absolute',
        top: '0',
        transformOrigin: '0 0',
        webkitClipPath: clip,
        width: `${box.width}px`,
      });
      const shade = document.createElement('div');
      Object.assign(shade.style, { inset: '0', position: 'absolute' });
      piece.append(shade);
      el.append(piece);
      return { el: piece, faces: {}, shade, z: NaN };
    });

    function side(current: Crumpled, face: Side, { box }: Facet, size: Size) {
      const number = current[face];
      const page = document.createElement('div');
      Object.assign(page.style, {
        background: number === null ? paperColor() : '#fff',
        height: `${size.height}px`,
        left: `${-box.x}px`,
        position: 'absolute',
        top: `${-box.y}px`,
        transform: flipped(face) ? 'scaleX(-1)' : '',
        width: `${size.width}px`,
      });
      // Its place on the page itself, which is mirrored here on the back
      const part = flipped(face) ? { ...box, x: size.width - box.x - box.width } : box;
      const content = number === null ? null : pageOf(number, part);
      if (content) page.append(content);
      return page;
    }

    return {
      el,
      update(current, size) {
        current.facets.forEach((facet, index) => {
          const view = views[index]!;
          const { box, face, matrix: m } = facet;
          const other = face === 'front' ? 'back' : 'front';
          if (!view.faces[face]) view.el.prepend((view.faces[face] = side(current, face, facet, size)));
          view.faces[face]!.style.display = '';
          if (view.faces[other]) view.faces[other]!.style.display = 'none';
          view.el.style.transform = matrix(m[0], m[1], m[2], m[3], m[0] * box.x + m[2] * box.y + m[4], m[1] * box.x + m[3] * box.y + m[5]);
          view.shade.style.backgroundImage = shadeOf(facet);
          if (view.z !== facet.z) view.el.style.zIndex = String((view.z = facet.z));
        });
      },
    };
  }

  function remove() {
    if (!drawn) return;
    for (const el of [drawn.mesh.el, ...drawn.shadows]) el.remove();
    drawn = null;
  }

  function create(crumpled: Crumpled) {
    const isCustom = [crumpled.front, crumpled.back].some((page) => page !== null && custom(page));
    const mesh = isCustom ? copies(crumpled) : paint();
    mesh.el.dataset.bookturnCrumple = '';
    const shadows = crumpled.shadows.map(() => {
      const el = layer();
      const shape = document.createElement('div');
      Object.assign(shape.style, { background: 'rgb(30, 22, 14)', position: 'absolute' });
      el.append(shape);
      return el;
    });
    parent.append(...shadows, mesh.el);
    return { key: `${crumpled.key}-${crumpled.facets.length}`, mesh, shadows };
  }

  return {
    remove,
    update(crumpled, size) {
      if (!crumpled) return remove();
      if (drawn && drawn.key !== `${crumpled.key}-${crumpled.facets.length}`) remove();
      drawn ??= create(crumpled);
      drawn.mesh.el.style.zIndex = String(crumpled.z + 1);
      drawn.mesh.el.style.opacity = String(crumpled.opacity);
      drawn.mesh.update(crumpled, size);
      crumpled.shadows.forEach((shadow, index) => {
        const el = drawn!.shadows[index]!;
        Object.assign(el.style, {
          filter: `blur(${shadow.blur.toFixed(1)}px)`,
          opacity: String(shadow.opacity),
          transform: shadow.transform,
          zIndex: String(crumpled.z),
        });
        // As large as the outline, wherever it is: the sheet may well be held beside the book
        const { box, clip } = shadow;
        Object.assign((el.firstElementChild as HTMLElement).style, {
          clipPath: clip,
          height: `${box.height}px`,
          left: `${box.x}px`,
          top: `${box.y}px`,
          width: `${box.width}px`,
        });
      });
    },
  };
}
