import { describe, expect, it } from 'vitest';

import { clipPolygon, constrain } from '../src/core/geometry';

const size = { height: 140, width: 100 };

describe('constrain', () => {
  it('leaves reachable points alone', () => {
    expect(constrain({ x: 150, y: 100 }, { x: 200, y: 140 }, size)).toEqual({ x: 150, y: 100 });
  });

  it('pulls a corner back so the sheet never stretches off the spine', () => {
    const rest = { x: 200, y: 140 };
    const point = constrain({ x: 400, y: 400 }, rest, size);
    for (const spineY of [0, 140]) {
      const limit = Math.hypot(rest.x - 100, rest.y - spineY);
      expect(Math.hypot(point.x - 100, point.y - spineY)).toBeLessThanOrEqual(limit + 1e-9);
    }
  });
});

describe('clipPolygon', () => {
  it('cuts a square along a line', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(clipPolygon(square, (p) => 5 - p.x)).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 10 },
      { x: 0, y: 10 },
    ]);
  });
});
