import { clamp } from './geometry';

/** Which page sits on each side of the spine. Single-page mode only uses the right side. */
export interface Sides {
  left: null | number;
  right: null | number;
}

/** First and last page shown on screen; both are the same in single-page mode. */
export type Spread = [start: number, end: number];

export interface LayoutOptions {
  /** Two pages side by side, or one page at a time */
  double: boolean;
  /**
   * Only applies to double mode. true: page 1 is a cover shown alone on the right, then 2–3, 4–5…
   * (books, magazines, newspapers). false: 1–2, 3–4… (slide decks, photo albums).
   */
  cover?: boolean;
  total: number;
}

export interface Layout {
  readonly cover: boolean;
  readonly double: boolean;
  readonly total: number;
  /** Whether a page is printed on the left of the spine (always false in single-page mode) */
  isLeft(page: number): boolean;
  /** First page of the next spread, or null at the end */
  next(page: number): null | number;
  /** First page of the previous spread, or null at the start */
  prev(page: number): null | number;
  /**
   * Horizontal offset of the two-page-wide book, in page widths. A lone cover or last page is
   * moved to the middle; single-page mode always shifts one page left so only the right half shows.
   */
  shiftOf(start: number): number;
  /** Pages on either side of the spine for the spread starting at `start` */
  sidesOf(start: number): Sides;
  /** The spread containing `page` (any page within it works) */
  spreadOf(page: number): Spread;
  /** Spreads passed on the way from `from` to `target`, target included */
  stepsBetween(from: number, target: number): number[];
}

export function createLayout({ cover = true, double, total }: LayoutOptions): Layout {
  const last = Math.max(total, 1);

  function isLeft(page: number) {
    return double && (cover ? page % 2 === 0 : page % 2 === 1);
  }

  function spreadOf(page: number): Spread {
    const current = clamp(Math.trunc(page) || 1, 1, last);
    if (!double) return [current, current];
    const start = isLeft(current) ? current : current - 1;
    if (start < 1) return [current, current];
    return [start, Math.min(start + 1, last)];
  }

  function next(page: number) {
    const end = spreadOf(page)[1];
    return end < total ? end + 1 : null;
  }

  function prev(page: number) {
    const start = spreadOf(page)[0];
    return start <= 1 ? null : spreadOf(start - 1)[0];
  }

  function sidesOf(start: number): Sides {
    if (!isLeft(start)) return { left: null, right: start };
    return { left: start, right: start < total ? start + 1 : null };
  }

  function shiftOf(start: number) {
    if (!double) return -1;
    const sides = sidesOf(start);
    if (sides.left === null) return -0.5;
    return sides.right === null ? 0.5 : 0;
  }

  function stepsBetween(from: number, target: number) {
    const steps: number[] = [];
    const advance = target > from ? next : prev;
    let at: null | number = from;
    while (at !== null && at !== target) {
      at = advance(at);
      if (at !== null) steps.push(at);
    }
    return at === target ? steps : [target];
  }

  return { cover, double, isLeft, next, prev, shiftOf, sidesOf, spreadOf, stepsBetween, total };
}
