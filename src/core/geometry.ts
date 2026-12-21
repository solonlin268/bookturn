export interface Point {
  x: number;
  y: number;
}

export interface Size {
  height: number;
  width: number;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** Keep the part of a polygon where `value(point) >= 0` */
export function clipPolygon(points: Point[], value: (point: Point) => number) {
  const kept: Point[] = [];
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length]!;
    const va = value(a);
    const vb = value(b);
    if (va >= 0) kept.push(a);
    if ((va > 0 && vb < 0) || (va < 0 && vb > 0)) {
      const ratio = va / (va - vb);
      kept.push({ x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio });
    }
  });
  return kept;
}

/**
 * Keep a grabbed point where the paper can actually reach. Paper does not stretch: the point can
 * be no farther from either end of the spine than it is when the sheet lies flat.
 *
 * Coordinates are relative to the top-left of the two-page-wide book; the spine is at x = width.
 *
 * @param rest where the grabbed point lies when the sheet is flat
 */
export function constrain(point: Point, rest: Point, size: Size): Point {
  const { height, width } = size;
  let { x, y } = point;
  const pull = (centerY: number) => {
    const radius = Math.hypot(rest.x - width, rest.y - centerY);
    const dx = x - width;
    const dy = y - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance <= radius) return;
    x = width + (dx * radius) / distance;
    y = centerY + (dy * radius) / distance;
  };
  // The nearer end of the spine first
  const near = rest.y > height / 2 ? height : 0;
  pull(near);
  pull(height - near);
  return { x, y };
}

export function farthestFrom(origin: Point, points: Point[]) {
  let found = origin;
  let best = 0;
  for (const point of points) {
    const distance = Math.hypot(point.x - origin.x, point.y - origin.y);
    if (distance > best) [found, best] = [point, distance];
  }
  return found;
}

export function matrix(a: number, b: number, c: number, d: number, e: number, f: number) {
  return `matrix(${[a, b, c, d, e, f].map((value) => value.toFixed(5)).join(', ')})`;
}

/** A 2D transform as CSS `matrix(a, b, c, d, e, f)` takes it: x' = ax + cy + e, y' = bx + dy + f */
export type Affine = [a: number, b: number, c: number, d: number, e: number, f: number];

/** `outer` applied after `inner` */
export function compose(outer: Affine, inner: Affine): Affine {
  const [a, b, c, d, e, f] = outer;
  const [g, h, i, j, k, l] = inner;
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
}

export function translate(x: number, y = 0): Affine {
  return [1, 0, 0, 1, x, y];
}

/**
 * A transform given in book coordinates, for an element whose own origin sits at `x` (its CSS
 * `left`) and that already has the transform `own`
 */
export function placeAt(transform: Affine, x: number, own: Affine = [1, 0, 0, 1, 0, 0]) {
  return matrix(...compose(compose(translate(-x), compose(transform, translate(x))), own));
}

/**
 * Several polygons as one CSS `path()`, filled as their union: each is wound the same way, since a
 * reflected polygon comes out reversed and nonzero filling would cut the overlap out
 */
export function unionPath(polygons: Point[][]) {
  const parts = polygons
    .filter((points) => points.length >= 3)
    .map((points) => {
      const area = points.reduce((sum, a, index) => {
        const b = points[(index + 1) % points.length]!;
        return sum + a.x * b.y - b.x * a.y;
      }, 0);
      const ordered = area < 0 ? [...points].reverse() : points;
      return `M ${ordered.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' L ')} Z`;
    });
  return parts.length ? `path('${parts.join(' ')}')` : 'polygon(0 0, 0 0, 0 0)';
}

export function polygon(points: Point[], offsetX = 0) {
  if (points.length < 3) return 'polygon(0 0, 0 0, 0 0)';
  const list = points.map((p) => `${(p.x - offsetX).toFixed(2)}px ${p.y.toFixed(2)}px`);
  return `polygon(${list.join(', ')})`;
}
