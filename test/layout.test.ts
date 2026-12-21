import { describe, expect, it } from 'vitest';

import { createLayout } from '../src/core/layout';

describe('createLayout with a cover', () => {
  const book = createLayout({ double: true, total: 9 });

  it('shows the cover alone, then pairs even pages on the left', () => {
    expect(book.spreadOf(1)).toEqual([1, 1]);
    expect(book.spreadOf(2)).toEqual([2, 3]);
    expect(book.spreadOf(3)).toEqual([2, 3]);
    expect(book.spreadOf(8)).toEqual([8, 9]);
    expect(book.sidesOf(1)).toEqual({ left: null, right: 1 });
    expect(book.sidesOf(4)).toEqual({ left: 4, right: 5 });
  });

  it('steps between spreads', () => {
    expect(book.next(1)).toBe(2);
    expect(book.next(3)).toBe(4);
    expect(book.next(9)).toBeNull();
    expect(book.prev(2)).toBe(1);
    expect(book.prev(5)).toBe(2);
    expect(book.prev(1)).toBeNull();
    expect(book.stepsBetween(1, 8)).toEqual([2, 4, 6, 8]);
    expect(book.stepsBetween(8, 1)).toEqual([6, 4, 2, 1]);
  });

  it('leaves a lone last page on the left and centres lone pages', () => {
    const even = createLayout({ double: true, total: 8 });
    expect(even.spreadOf(8)).toEqual([8, 8]);
    expect(even.sidesOf(8)).toEqual({ left: 8, right: null });
    expect(even.shiftOf(8)).toBe(0.5);
    expect(even.shiftOf(1)).toBe(-0.5);
    expect(even.shiftOf(2)).toBe(0);
  });

  it('clamps out-of-range pages', () => {
    expect(book.spreadOf(0)).toEqual([1, 1]);
    expect(book.spreadOf(99)).toEqual([8, 9]);
    expect(book.spreadOf(Number.NaN)).toEqual([1, 1]);
  });
});

describe('createLayout without a cover', () => {
  const deck = createLayout({ cover: false, double: true, total: 5 });

  it('pairs 1–2, 3–4 with odd pages on the left', () => {
    expect(deck.spreadOf(1)).toEqual([1, 2]);
    expect(deck.spreadOf(2)).toEqual([1, 2]);
    expect(deck.spreadOf(5)).toEqual([5, 5]);
    expect(deck.isLeft(3)).toBe(true);
    expect(deck.sidesOf(5)).toEqual({ left: 5, right: null });
    expect(deck.stepsBetween(1, 5)).toEqual([3, 5]);
    expect(deck.prev(1)).toBeNull();
  });
});

describe('createLayout in single-page mode', () => {
  const single = createLayout({ double: false, total: 3 });

  it('shows every page on the right, one at a time', () => {
    expect(single.spreadOf(2)).toEqual([2, 2]);
    expect(single.sidesOf(2)).toEqual({ left: null, right: 2 });
    expect(single.isLeft(2)).toBe(false);
    expect(single.shiftOf(2)).toBe(-1);
    expect(single.stepsBetween(3, 1)).toEqual([2, 1]);
  });
});
