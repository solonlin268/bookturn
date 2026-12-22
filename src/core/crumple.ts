import type { Affine, Point, Size } from './geometry';
import type { Piece } from './tear';

import { clamp, compose, matrix, unionPath } from './geometry';
import { hash, pieceTransform, smoothstep } from './tear';

/**
 * Crumpling a torn-out sheet into a ball (the `crumple` option): shaking it, the shape it takes, the
 * light on it, and how the ball flies once let go. No DOM here.
 *
 * The sheet is cut into small triangles along its creases. Each is a piece of flat paper, so a 2D
 * affine transform places it exactly; the third dimension only decides what is in front, how it is
 * lit and which side of the paper shows.
 */

interface Vertex {
  /** Where it ends up on the ball, relative to its centre */
  ball: Vec;
  /** How late it is drawn in, 0–1 */
  delay: number;
  /** As it lay when it tore, folded (book coordinates) */
  folded: Point;
  /** Above the rest of the sheet when folded: the flap lies over the front */
  over: number;
  /** On the flat sheet, in px from the page's own top left */
  page: Point;
  /** Ridge (up to 1) or valley (down to -1) of the wrinkles */
  ridge: number;
  /** Place along the tear, in points of the tear line; null when not on it */
  tear: null | number;
}

type Vec = [x: number, y: number, z: number];

interface Triangle {
  /** Twice its area on the page, signed */
  area: number;
  box: { height: number; width: number; x: number; y: number };
  corners: [number, number, number];
  outline: Point[];
}

/** Follows the finger to tell a shake from carrying the sheet about: quick strokes back and forth */
interface Shake {
  far: Point;
  from: Point;
  since: number;
  /** Quick strokes in a row */
  streak: number;
}

export interface Crumple {
  /** How crumpled it is, 0 (as it tore) to 1 (a ball); follows `target` */
  amount: number;
  /** Centre the ball gathers round, in the sheet's own coordinates (as it tore) */
  centre: Point;
  /** Height above the book, 1 in the hand and 0 lying on it, once thrown */
  height: number;
  /** Per ms */
  lift: number;
  mesh: null | { radius: number; triangles: Triangle[]; vertices: Vertex[] };
  /** The ball's own rotation as it rolls (row by row) */
  roll: [Vec, Vec, Vec];
  shake: null | Shake;
  target: number;
}

/** One flat piece of a crumpled sheet. Its own coordinates are the page's: px from the top left */
export interface Facet {
  /** Bounds of `outline`, in whole px */
  box: { height: number; width: number; x: number; y: number };
  /** Which side of the sheet is towards the viewer */
  face: 'back' | 'front';
  /** From page to book coordinates */
  matrix: Affine;
  outline: Point[];
  /** Light and shade: a linear gradient, with `places` (0–1) for its colours */
  shade: { colours: string[]; from: Point; places: number[]; to: Point };
  z: number;
}

/** A sheet being crumpled, drawn in place of its two pages */
export interface Crumpled {
  back: null | number;
  facets: Facet[];
  front: null | number;
  /** Same for as long as it is the same sheet, cut the same way */
  key: string;
  opacity: number;
  /** Shadows on what lies below, each a blurred copy of the outline: `clip` within `box`, that in book coordinates */
  shadows: { blur: number; box: { height: number; width: number; x: number; y: number }; clip: string; opacity: number; transform: string }[];
  z: number;
}

/** Columns and rows of creases. Coarse for pages that are costly to draw, each facet being a copy */
const CUTS = { coarse: [4, 5], fine: [6, 8] } as const;
export type CrumpleDetail = keyof typeof CUTS;
/** Towards the light: above and to the left, in front of the book */
const LIGHT: Vec = [-0.42, -0.56, 0.714];

export function createCrumple(): Crumple {
  return {
    amount: 0,
    centre: { x: 0, y: 0 },
    height: 1,
    lift: 0,
    mesh: null,
    roll: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    shake: null,
    target: 0,
  };
}

/**
 * Watch the finger holding the sheet. Two quick strokes back and forth start the crumpling, and each
 * one after that presses the sheet further together. Carrying it about, however fast, does nothing.
 */
export function shakeSheet(crumple: Crumple, finger: Point, now: number, size: Size) {
  const shake = crumple.shake;
  if (!shake) {
    crumple.shake = { far: { ...finger }, from: { ...finger }, since: now, streak: 0 };
    return;
  }
  const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const stroke = between(shake.far, shake.from);
  if (between(finger, shake.from) >= stroke) {
    shake.far = { ...finger };
    // Held still, or a long carry: not part of a shake
    if (now - shake.since > 500) shake.streak = 0;
    return;
  }
  const enough = Math.max(22, size.width * 0.07);
  if (between(finger, shake.far) < enough * 0.4) return;
  // Turned back: one stroke done
  const quick = stroke >= enough && now - shake.since < 380;
  shake.streak = quick ? shake.streak + 1 : 0;
  shake.from = shake.far;
  shake.far = { ...finger };
  shake.since = now;
  if (shake.streak >= 2) crumple.target = Math.min(1, crumple.target + 0.24);
}

/** Press the sheet together towards `target`; it gives way quickly, then packs tighter slowly */
export function pressCrumple(crumple: Crumple, elapsed: number, pace = 130) {
  crumple.amount += (crumple.target - crumple.amount) * (1 - Math.exp(-elapsed / pace));
  if (crumple.target === 1 && crumple.amount > 0.995) crumple.amount = 1;
}

/** Enough of a ball to be thrown rather than drift down as a sheet */
export const isBall = (crumple: Crumple) => crumple.target >= 0.45;

/**
 * Cut the sheet up. Its creases are scattered but the same for a given page, and always include the
 * fold it was torn with, so that before it is pressed together it looks exactly as it did whole.
 *
 * @param tear the tear line, top to bottom (book coordinates)
 * @param sideOf positive on the part of the sheet that is folded over
 */
export function cutSheet(
  seed: number,
  size: Size,
  side: 'left' | 'right',
  tear: Point[],
  sideOf: (point: Point) => number,
  reflect: (point: Point) => Point,
  detail: CrumpleDetail = 'fine',
): NonNullable<Crumple['mesh']> {
  const { height, width } = size;
  const [columns, rows] = CUTS[detail];
  const left = side === 'right' ? width : 0;
  const outer = side === 'right' ? 2 * width : 0;
  const radius = Math.sqrt(width * height) * 0.17;
  const vertices: Vertex[] = [];
  const add = (at: Point, tearAt: null | number) => {
    const index = vertices.length;
    const noise = (salt: number) => hash(seed + salt, index);
    const page = { x: at.x - left, y: at.y };
    // Round the ball: the middle of the page in front, its corners drawn in behind. Uneven, for the
    // angular look of crushed paper
    const u = (page.x / width - 0.5) * 2;
    const v = (page.y / height - 0.5) * 2;
    const out = Math.min(1, Math.hypot(u, v) / 1.25);
    const around = Math.atan2(v, u) + (noise(3) - 0.5) * 0.7;
    const down = out * Math.PI * 0.94 + (noise(5) - 0.5) * 0.34;
    const ridge = (noise(9) - 0.5) * 2;
    const reach = radius * (0.98 + 0.17 * ridge);
    const folded = sideOf(at) > 0 ? reflect(at) : at;
    vertices.push({
      ball: [Math.sin(down) * Math.cos(around) * reach, Math.sin(down) * Math.sin(around) * reach, Math.cos(down) * reach],
      delay: noise(7) * 0.2 + (1 - out) * 0.12,
      folded,
      over: sideOf(at) > 0 ? 1 : 0,
      page,
      ridge,
      tear: tearAt,
    });
    return index;
  };

  const last = tear.length - 1;
  const grid: number[][] = [];
  for (let row = 0; row <= rows; row++) {
    const line: number[] = [];
    const along = Math.round((row / rows) * last);
    for (let column = 0; column <= columns; column++) {
      if (column === 0) {
        line.push(add(tear[along]!, along));
        continue;
      }
      const shift = (salt: number, edge: boolean) => (edge ? 0 : (hash(seed + salt, row * 31 + column) - 0.5) * 0.72);
      const across = (column + shift(11, column === columns)) / columns;
      const y = ((row + shift(13, row === 0 || row === rows)) / rows) * height;
      line.push(add({ x: tear[along]!.x + (outer - tear[along]!.x) * across, y }, null));
    }
    grid.push(line);
  }

  const flat = (index: number): Point => {
    const { page } = vertices[index]!;
    return { x: page.x + left, y: page.y };
  };
  const crossings = new Map<string, number>();
  /** The point where the fold crosses an edge; shared by the triangles on both sides of the edge */
  const crossing = (a: number, b: number, share: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    const known = crossings.get(key);
    if (known !== undefined) return known;
    const p = flat(a);
    const q = flat(b);
    const s = vertices[a]!.tear;
    const t = vertices[b]!.tear;
    const created = add(
      { x: p.x + (q.x - p.x) * share, y: p.y + (q.y - p.y) * share },
      s !== null && t !== null ? s + (t - s) * share : null,
    );
    // On the fold, whichever side rounding puts it
    vertices[created]!.folded = flat(created);
    vertices[created]!.over = 0.5;
    crossings.set(key, created);
    return created;
  };

  const triangles: Triangle[] = [];
  const cut = (corners: [number, number, number]) => {
    const [a, b, c] = corners.map((index) => vertices[index]!.page) as [Point, Point, Point];
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    // A sliver has no direction to be drawn in; its neighbours' overlap covers it
    if (Math.abs(area) < 3) return;
    const outline: Point[] = [];
    corners.forEach((index, at) => {
      const from = vertices[index]!;
      const to = vertices[corners[(at + 1) % 3]!]!;
      outline.push(from.page);
      if (from.tear === null || to.tear === null) return;
      // Along the tear: ragged between its corners too
      const step = Math.sign(to.tear - from.tear);
      for (let k = step > 0 ? Math.floor(from.tear) + 1 : Math.ceil(from.tear) - 1; step * (to.tear - k) > 0.01; k += step) {
        outline.push({ x: tear[k]!.x - left, y: tear[k]!.y });
      }
    });
    // Each reaches a little under its neighbours, or hairlines would show between them
    const centre = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
    const grown = outline.map((p) => {
      const far = Math.hypot(p.x - centre.x, p.y - centre.y) || 1;
      return { x: p.x + ((p.x - centre.x) / far) * 0.9, y: p.y + ((p.y - centre.y) / far) * 0.9 };
    });
    const x = Math.floor(Math.min(...grown.map((p) => p.x)));
    const y = Math.floor(Math.min(...grown.map((p) => p.y)));
    triangles.push({
      area,
      box: {
        height: Math.ceil(Math.max(...grown.map((p) => p.y))) - y,
        width: Math.ceil(Math.max(...grown.map((p) => p.x))) - x,
        x,
        y,
      },
      outline: grown,
      corners,
    });
  };
  const split = (corners: [number, number, number]) => {
    const sides = corners.map((index) => sideOf(flat(index)));
    for (const sign of [1, -1]) {
      const kept: number[] = [];
      corners.forEach((index, at) => {
        const next = (at + 1) % 3;
        const s = sides[at]! * sign;
        const t = sides[next]! * sign;
        if (s >= 0) kept.push(index);
        if ((s > 0 && t < 0) || (s < 0 && t > 0)) kept.push(crossing(index, corners[next]!, s / (s - t)));
      });
      for (let k = 1; k + 1 < kept.length; k++) cut([kept[0]!, kept[k]!, kept[k + 1]!]);
    }
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = grid[row]![column]!;
      const b = grid[row]![column + 1]!;
      const c = grid[row + 1]![column]!;
      const d = grid[row + 1]![column + 1]!;
      if (hash(seed + 19, row * 31 + column) > 0.5) {
        split([a, b, d]);
        split([a, d, c]);
      } else {
        split([a, b, c]);
        split([b, d, c]);
      }
    }
  }
  return { radius, triangles, vertices };
}

/** Let go of a ball: it keeps the hand's speed, more of it than a sheet would, and always leaves */
export function throwPiece(piece: Piece, crumple: Crumple, size: Size, side: 'left' | 'right') {
  const fastest = size.height * 0.0015;
  const slowest = size.height * 0.00045;
  const speed = Math.hypot(piece.velocity.x, piece.velocity.y);
  if (speed < slowest) {
    // Just dropped: it rolls off towards the reader, away from the spine
    piece.velocity = { x: (side === 'right' ? 0.6 : -0.6) * slowest, y: 0.8 * slowest };
  } else if (speed > fastest) {
    piece.velocity = { x: (piece.velocity.x / speed) * fastest, y: (piece.velocity.y / speed) * fastest };
  }
  crumple.target = 1;
  crumple.lift = 0.0009;
}

/** How long a thrown ball takes to be gone, in ms */
export const THROW = 1500;

/** The ball in flight: up a little, down onto the book, a bounce or two, rolling on until it fades */
export function flyBall(piece: Piece, crumple: Crumple, now: number, elapsed: number) {
  const radius = crumple.mesh?.radius ?? 1;
  let left = Math.min(elapsed, 100);
  while (left > 0) {
    const dt = Math.min(left, 8);
    left -= dt;
    crumple.lift -= 0.0000105 * dt;
    crumple.height += crumple.lift * dt;
    if (crumple.height < 0) {
      crumple.height = 0;
      crumple.lift = crumple.lift < -0.0008 ? -crumple.lift * 0.42 : 0;
      piece.velocity = { x: piece.velocity.x * 0.8, y: piece.velocity.y * 0.8 };
    }
    // Rolling on paper slows it more than the air does
    const drag = Math.exp(-dt * (crumple.height > 0 ? 0.0004 : 0.0014));
    piece.velocity = { x: piece.velocity.x * drag, y: piece.velocity.y * drag };
    piece.at = { x: piece.at.x + piece.velocity.x * dt, y: piece.at.y + piece.velocity.y * dt };
    piece.spin *= Math.exp(-dt * 0.004);
    piece.angle += piece.spin * dt;
    turnBall(crumple, piece.velocity.x * dt, piece.velocity.y * dt, radius);
  }
  const t = clamp((now - (piece.releasedAt ?? now)) / THROW, 0, 1);
  piece.opacity = 1 - smoothstep((t - 0.74) / 0.26);
  piece.progress = piece.startProgress + (1 - piece.startProgress) * (0.5 - Math.cos(Math.PI * t) / 2);
  return t >= 1;
}

/** Roll by the distance travelled, about the axis lying across it (Rodrigues' rotation) */
function turnBall(crumple: Crumple, dx: number, dy: number, radius: number) {
  const distance = Math.hypot(dx, dy);
  if (distance < 1e-6) return;
  const angle = distance / radius;
  const [kx, ky] = [-dy / distance, dx / distance];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const step: [Vec, Vec, Vec] = [
    [c + kx * kx * (1 - c), kx * ky * (1 - c), ky * s],
    [kx * ky * (1 - c), c + ky * ky * (1 - c), -kx * s],
    [-ky * s, kx * s, c],
  ];
  const by = crumple.roll;
  crumple.roll = step.map((row) => [0, 1, 2].map((k) => row[0] * by[0][k]! + row[1] * by[1][k]! + row[2] * by[2][k]!)) as [
    Vec,
    Vec,
    Vec,
  ];
}

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** The colour that light of `tone` leaves on the paper: 0 as printed, below darker, above lighter */
const tint = (tone: number) =>
  tone < 0
    ? `rgba(38, 28, 18, ${Math.min(0.78, -tone).toFixed(3)})`
    : `rgba(255, 253, 246, ${Math.min(0.5, tone).toFixed(3)})`;

/** Describe the sheet as crumpled as it is now */
export function drawCrumpled(piece: Piece, crumple: Crumple, size: Size): Pick<Crumpled, 'facets' | 'shadows'> {
  const mesh = crumple.mesh!;
  const { amount, centre, height } = crumple;
  const carry = pieceTransform(piece);
  // Lying on the book it is further from the eye than in the hand
  const scale = 0.84 + 0.16 * Math.min(height, 1.3);
  const wrinkled = smoothstep(amount * 3.2);
  const deep = size.width * 0.12;
  const [cos, sin] = [Math.cos(piece.angle), Math.sin(piece.angle)];

  /** In the sheet's coordinates, about `centre`: x and y as seen, z towards the viewer */
  const at: Vec[] = mesh.vertices.map((vertex) => {
    const k = smoothstep(amount * 1.34 - vertex.delay);
    const [bx, by, bz] = vertex.ball;
    const { roll } = crumple;
    const ball: Vec = [dot(roll[0], [bx, by, bz]), dot(roll[1], [bx, by, bz]), dot(roll[2], [bx, by, bz])];
    // Wrinkles rise as it starts to give, and are pressed into the ball's own bumps by the end
    const crease = vertex.ridge * deep * wrinkled * (1 - k);
    const pull = 1 - 0.1 * wrinkled * (1 - k);
    return [
      (vertex.folded.x - centre.x) * pull * (1 - k) + ball[0] * k,
      (vertex.folded.y - centre.y) * pull * (1 - k) + ball[1] * k,
      (crease + vertex.over * 2) * (1 - k) + ball[2] * k,
    ];
  });

  // Normals: of each triangle, and averaged at each vertex, both on the printed front's side
  const flats: Vec[] = [];
  const rounded: Vec[] = at.map(() => [0, 0, 0]);
  for (const { area, corners } of mesh.triangles) {
    const [a, b, c] = corners.map((index) => at[index]!) as [Vec, Vec, Vec];
    const raw = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const normal = (area < 0 ? raw.map((value) => -value) : raw) as Vec;
    flats.push(unit(normal));
    for (const index of corners) {
      const sum = rounded[index]!;
      sum[0] += normal[0];
      sum[1] += normal[1];
      sum[2] += normal[2];
    }
  }
  const averaged = rounded.map(unit);

  const place: Affine = compose(carry, [scale, 0, 0, scale, centre.x, centre.y]);
  const project = (v: Vec): Point => {
    const near = 1 + v[2] / (size.width * 6);
    const x = v[0] * near;
    const y = v[1] * near;
    return { x: place[0] * x + place[2] * y + place[4], y: place[1] * x + place[3] * y + place[5] };
  };
  const seen = at.map(project);

  const facets = mesh.triangles.map((triangle, order): Facet => {
    const { area, box, corners, outline } = triangle;
    const [pa, pb, pc] = corners.map((index) => mesh.vertices[index]!.page) as [Point, Point, Point];
    const [a, b, c] = corners.map((index) => seen[index]!) as [Point, Point, Point];
    // The affine map taking the triangle on the page to where it is now
    const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y];
    const [e, f, g, h] = [pb.x - pa.x, pb.y - pa.y, pc.x - pa.x, pc.y - pa.y];
    const m11 = (ux * h - vx * f) / area;
    const m21 = (vx * e - ux * g) / area;
    const m12 = (uy * h - vy * f) / area;
    const m22 = (vy * e - uy * g) / area;
    const front = m11 * m22 - m12 * m21 > 0;

    const facing = front ? 1 : -1;
    const flat = flats[order]!.map((value) => value * facing) as Vec;
    const tones = corners.map((index) => {
      const soft = averaged[index]!;
      const towards = Math.sign(dot(soft, flat)) || 1;
      // Between the facet's own light and the light rounded off across its neighbours: creases stay
      // creases, without every triangle showing as one flat tile
      const normal = unit([
        flat[0] * 0.52 + soft[0] * towards * 0.48,
        flat[1] * 0.52 + soft[1] * towards * 0.48,
        flat[2] * 0.52 + soft[2] * towards * 0.48,
      ]);
      const turned: Vec = [normal[0] * cos - normal[1] * sin, normal[0] * sin + normal[1] * cos, normal[2]];
      const light = dot(turned, LIGHT) - LIGHT[2];
      // Hollows see less of the sky, and so does the underside of the ball
      const vertex = mesh.vertices[index]!;
      const hollow = Math.max(0, -vertex.ridge * facing) * 0.24;
      const under = Math.max(0, 0.45 - at[index]![2] / mesh.radius) * 0.2 * smoothstep(amount * 1.6 - 0.6);
      // The ball as a whole, over and above its facets: bright towards the light, dark on the far side
      const [rx, ry, rz] = unit(at[index]!);
      const whole = (rx * cos - ry * sin) * LIGHT[0] + (rx * sin + ry * cos) * LIGHT[1] + rz * LIGHT[2] - LIGHT[2];
      const round = whole * 0.34 * smoothstep(amount * 1.6 - 0.6);
      return ((light < 0 ? light * 0.6 : light * 0.75) + round - hollow - under) * wrinkled;
    });
    return {
      box,
      face: front ? 'front' : 'back',
      outline,
      shade: gradient([pa, pb, pc], tones as Vec, area),
      matrix: [m11, m12, m21, m22, a.x - m11 * pa.x - m21 * pa.y, a.y - m12 * pa.x - m22 * pa.y],
      z: Math.round((at[corners[0]]![2] + at[corners[1]]![2] + at[corners[2]]![2]) * 3) + 5000,
    };
  });

  // Its shadow falls down and to the right, away from the light: further off, softer and paler the
  // higher it is. A second, tight one where it all but touches what it lies on
  const xs = seen.map((p) => p.x);
  const ys = seen.map((p) => p.y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const box = { height: Math.max(...ys) - top, width: Math.max(...xs) - left, x: left, y: top };
  const clip = unionPath(
    mesh.triangles.map(({ corners }) => corners.map((index) => ({ x: seen[index]!.x - left, y: seen[index]!.y - top }))),
  );
  const unitOf = size.width;
  const high = clamp(height, 0, 1.3);
  const ball = smoothstep(amount * 1.2);
  const shadow = (away: number, blur: number, opacity: number) => ({
    blur: unitOf * blur,
    box,
    clip,
    opacity: opacity * piece.opacity,
    transform: matrix(1, 0, 0, 1, unitOf * away * 0.6, unitOf * away),
  });
  return {
    facets,
    shadows: [
      shadow(0.03 + 0.1 * high * (0.4 + 0.6 * ball), 0.028 + 0.035 * high, 0.46 - 0.1 * high),
      shadow(0.012 + 0.045 * high, 0.008 + 0.016 * high, 0.55 - 0.2 * high),
    ],
  };
}

/** Three tones, one at each corner, as the one linear gradient that has them there */
function gradient([a, b, c]: [Point, Point, Point], [ta, tb, tc]: Vec, area: number): Facet['shade'] {
  const gx = ((tb - ta) * (c.y - a.y) - (tc - ta) * (b.y - a.y)) / area;
  const gy = ((tc - ta) * (b.x - a.x) - (tb - ta) * (c.x - a.x)) / area;
  const slope = Math.hypot(gx, gy);
  const low = Math.min(ta, tb, tc);
  const high = Math.max(ta, tb, tc);
  if (slope < 1e-5 || high - low < 0.01) {
    const colour = tint((ta + tb + tc) / 3);
    return { colours: [colour, colour], from: a, places: [0, 1], to: b };
  }
  const place = (tone: number): Point => {
    const along = (tone - ta) / slope;
    return { x: a.x + (gx / slope) * along, y: a.y + (gy / slope) * along };
  };
  // The paper as printed lies between dark and light
  const tones = low < 0 && high > 0 ? [low, 0, high] : [low, high];
  return {
    colours: tones.map(tint),
    from: place(low),
    places: tones.map((tone) => (tone - low) / (high - low)),
    to: place(high),
  };
}
