import { describe, expect, it } from 'vitest';

import { commonRatio } from '../site/src/ratio';

describe('commonRatio', () => {
  it('takes the shape most images share, not that of the first', () => {
    expect(commonRatio([1.5, 0.7, 0.7, 0.7, 1])).toBe(0.7);
  });
  it('counts scans that differ a little as one shape', () => {
    expect(commonRatio([1.5, 1.5, 0.7, 0.705, 0.71])).toBe(0.705);
  });
  it('takes the earliest in a tie', () => {
    expect(commonRatio([1.5, 0.7])).toBe(1.5);
    expect(commonRatio([])).toBeNull();
  });
});
