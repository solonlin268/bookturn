/** Ratios this close count as one shape: scans of the same book are never cut quite alike */
const ALIKE = 0.03;

/**
 * The page shape (width / height) for images of different shapes: the one most of them share, so
 * that an odd cover doesn't leave margins on every other page. In a tie, the earliest.
 */
export function commonRatio(ratios: number[]): null | number {
  let best: number[] = [];
  for (const ratio of ratios) {
    const alike = ratios.filter((other) => Math.abs(Math.log(other / ratio)) < ALIKE);
    if (alike.length > best.length) best = alike;
  }
  return best.sort((a, b) => a - b)[Math.floor(best.length / 2)] ?? null;
}
