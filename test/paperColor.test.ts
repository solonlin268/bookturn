import { describe, expect, it } from 'vitest';
import { median } from '../src/dom/paperColor';

describe('median', () => {
  it('takes the middle of each channel, so a stray dark pixel does not tint the paper', () => {
    expect(
      median([
        [248, 244, 236],
        [250, 245, 238],
        [20, 20, 20],
        [247, 243, 235],
        [249, 244, 237],
      ]),
    ).toEqual([248, 244, 236]);
  });

  it('has nothing to say about no pixels', () => {
    expect(median([])).toBeNull();
  });
});
