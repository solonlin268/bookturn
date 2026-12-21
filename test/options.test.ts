import { describe, expect, it } from 'vitest';

import { magazine, newspaper, resolvePaper } from '../src/core/paper';
import { parsePages } from '../src/element/index';

describe('resolvePaper', () => {
  it('keeps the preset value for an override left undefined', () => {
    expect(resolvePaper({ base: 'bible', pace: undefined }).pace).toBe(resolvePaper('bible').pace);
  });

  it('has presets that differ in feel, from stiff card to onionskin', () => {
    const order = (['cardstock', 'magazine', 'book', 'newspaper', 'bible'] as const).map((name) => resolvePaper(name));
    for (const key of ['pace', 'lift', 'followLag', 'showThrough'] as const) {
      const values = order.map((paper) => paper[key]);
      expect(values).toEqual([...values].sort((a, b) => a - b));
    }
  });

  it('resolves presets and overrides', () => {
    expect(resolvePaper('magazine')).toBe(magazine);
    expect(resolvePaper({ base: 'magazine', lift: 0.1 }).lift).toBe(0.1);
  });

  it('falls back to newspaper for unknown names instead of returning nothing', () => {
    expect(resolvePaper('Magazine' as 'magazine')).toBe(newspaper);
    expect(resolvePaper('toString' as 'magazine')).toBe(newspaper);
    expect(resolvePaper({ base: 'glossy' as 'magazine' }).backColor).toBe(newspaper.backColor);
  });
});

describe('parsePages', () => {
  it('separates by whitespace, with or without a comma', () => {
    expect(parsePages('a.jpg b.jpg')).toEqual(['a.jpg', 'b.jpg']);
    expect(parsePages(' a.jpg,\n  b.jpg , c.jpg ')).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });

  it('keeps commas inside URLs', () => {
    const cdn = 'https://cdn.example/upload/w_800,h_1100/p1.jpg';
    const data = 'data:image/svg+xml;charset=utf-8,%3Csvg%3E';
    expect(parsePages(`${cdn}, ${data}`)).toEqual([cdn, data]);
  });

  it('reads counts and JSON', () => {
    expect(parsePages('12')).toBe(12);
    expect(parsePages('[{"src":"a.jpg","alt":"Cover"}]')).toEqual([{ alt: 'Cover', src: 'a.jpg' }]);
    expect(parsePages('[broken')).toEqual([]);
    expect(parsePages(null)).toEqual([]);
  });
});
