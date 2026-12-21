import { describe, expect, it } from 'vitest';

import { createLayout } from '../src/core/layout';
import { thumbnailSpreads } from '../src/dom/thumbnails';

describe('thumbnailSpreads', () => {
  it('groups pages by spread, the cover alone', () => {
    expect(thumbnailSpreads(createLayout({ double: true, total: 6 }))).toEqual([
      [1, 1],
      [2, 3],
      [4, 5],
      [6, 6],
    ]);
    expect(thumbnailSpreads(createLayout({ double: true, total: 5 }))).toEqual([
      [1, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('pairs 1–2 without a cover, a last page alone', () => {
    expect(thumbnailSpreads(createLayout({ cover: false, double: true, total: 5 }))).toEqual([
      [1, 2],
      [3, 4],
      [5, 5],
    ]);
  });

  it('one page at a time in single mode, nothing for no pages', () => {
    expect(thumbnailSpreads(createLayout({ double: false, total: 3 }))).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
    expect(thumbnailSpreads(createLayout({ double: true, total: 0 }))).toEqual([]);
  });
});
