import type { Crumple } from './crumple';
import type { Affine, Point, Size } from './geometry';

import { clamp } from './geometry';

/**
 * Tearing a sheet out of the book (the `tearable` option): the shape of the tear, and how a torn-out
 * sheet moves. No DOM here; the engine calls into this and draws the result like any other sheet.
 */

/** A sheet torn out of the book */
export interface Piece {
  /** Rotation, in radians (positive turns clockwise on screen) */
  angle: number;
  /**
   * The point of the sheet (as it lay when it tore, book coordinates) that the motion is
   * anchored to: where it is held, then, once let go, its centre of mass
   */
  anchor: Point;
  /** Where `anchor` is now */
  at: Point;
  /** Centre of mass of the sheet as it was when it tore */
  centroid: Point;
  /** Being crumpled, or not yet: see crumple.ts. Null when it can't be */
  crumple: Crumple | null;
  /** 0 while held, rising to 1 as it falls away from the book: it shrinks and its shadow spreads */
  depth: number;
  /** How folded it is: 1 as it tore, springing partly open once let go */
  fold: number;
  foldVelocity: number;
  /** Where the grabbed point was when it tore */
  grip: Point;
  opacity: number;
  /** Phase of the side-to-side flutter while falling */
  phase: number;
  /** Stands in for the turn's progress (the book's shift and the shading follow it) */
  progress: number;
  /** When it was let go and started falling; null while still held */
  releasedAt: null | number;
  /** rad per ms */
  spin: number;
  /** The turn's progress at the moment it tore */
  startProgress: number;
  /** Of `at`, px per ms */
  velocity: Point;
}

/** Deterministic noise, 0–1 */
export function hash(seed: number, index: number) {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** Smooth noise: random values at whole numbers, eased in between */
function smoothNoise(seed: number, x: number) {
  const index = Math.floor(x);
  const f = x - index;
  const u = f * f * (3 - 2 * f);
  return hash(seed, index) * (1 - u) + hash(seed, index + 1) * u;
}

export function smoothstep(value: number) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

const STEPS = 120;

/**
 * The ragged line a sheet tears along, top to bottom, just inside its spine edge. Paper does not
 * tear straight: it wanders in long curves, with a fine fibrous edge on top, and veers further into
 * the page where the tear started, since that is where the pull was strongest. The same for a given
 * page every time, so it doesn't shimmer from frame to frame.
 *
 * @param fromBottom the tear starts at the bottom end of the spine
 */
export function tearLine(seed: number, size: Size, side: 'left' | 'right', fromBottom: boolean): Point[] {
  const { height, width } = size;
  const direction = side === 'right' ? 1 : -1;
  const step = height / STEPS;
  const points: Point[] = [];
  for (let index = 0; index <= STEPS; index++) {
    const u = index / STEPS;
    const fromStart = fromBottom ? 1 - u : u;
    const inset =
      width *
      (0.01 +
        0.02 * smoothNoise(seed, u * 3.5) +
        0.008 * smoothNoise(seed + 7, u * 14) +
        0.0035 * hash(seed + 13, index) +
        0.035 * (1 - fromStart) ** 3);
    // Fibres don't line up: nudge each point up or down a little (never past its neighbours)
    const jitter = index === 0 || index === STEPS ? 0 : (hash(seed + 17, index) - 0.5) * 0.6 * step;
    points.push({ x: width + direction * inset, y: index * step + jitter });
  }
  return points;
}

/**
 * The crack so far: the stretch of the tear line from the edge of the page where it started to its
 * tip, partway between two points
 *
 * @param line the tear line, ordered from where the tear starts
 */
export function crackLine(line: Point[], crack: number): Point[] {
  const steps = line.length - 1;
  const reach = crack * steps;
  const whole = Math.min(Math.floor(reach), steps);
  const a = line[whole]!;
  const b = line[Math.min(whole + 1, steps)]!;
  const fraction = reach - whole;
  return [...line.slice(0, whole + 1), { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction }];
}

/**
 * The band along a torn edge, `width` px at most, on the side away from the spine (`inward` 1) or
 * towards it (-1). Uneven in width point to point (`rough` 0–1), the way loose fibres stick out of a
 * torn edge, and shaped along its length by `profile` (0 at the start of the line, 1 at its end).
 */
export function edgeBand(
  line: Point[],
  spineX: number,
  seed: number,
  width: number,
  inward: 1 | -1,
  rough = 0.65,
  profile: (t: number) => number = () => 1,
): Point[] {
  const last = Math.max(line.length - 1, 1);
  const edge = line.map((point, index) => {
    const direction = (Math.sign(point.x - spineX) || 1) * inward;
    const across = width * profile(index / last) * (1 - rough + rough * hash(seed + 29, index));
    return { x: point.x + direction * across, y: point.y };
  });
  return [...line, ...edge.reverse()];
}

/** Centre of the area covered by some polygons, each counted (overlaps are paper folded double) */
export function centroidOf(polygons: Point[][]): Point | null {
  let total = 0;
  let x = 0;
  let y = 0;
  for (const points of polygons) {
    let area = 0;
    let cx = 0;
    let cy = 0;
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length]!;
      const cross = a.x * b.y - b.x * a.y;
      area += cross;
      cx += (a.x + b.x) * cross;
      cy += (a.y + b.y) * cross;
    });
    if (Math.abs(area) < 1e-6) continue;
    // A reflected polygon is wound the other way: its signed area is negative, its centre the same
    const weight = Math.abs(area) / 2;
    x += (cx / (3 * area)) * weight;
    y += (cy / (3 * area)) * weight;
    total += weight;
  }
  return total > 0 ? { x: x / total, y: y / total } : null;
}

export function createPiece(grip: Point, centroid: Point, progress: number): Piece {
  return {
    angle: 0,
    anchor: { ...grip },
    at: { ...grip },
    centroid,
    crumple: null,
    depth: 0,
    fold: 1,
    foldVelocity: 0,
    grip: { ...grip },
    opacity: 1,
    phase: 0,
    progress,
    releasedAt: null,
    spin: 0,
    startProgress: progress,
    velocity: { x: 0, y: 0 },
  };
}

/** Run a step in slices short enough for the springs to stay stable on a slow frame */
function sliced(elapsed: number, step: (dt: number) => void) {
  let left = Math.min(elapsed, 100);
  while (left > 0) {
    const dt = Math.min(left, 8);
    step(dt);
    left -= dt;
  }
}

function rotate(point: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
}

/**
 * Held: the grip springs after the finger (overshooting a little as the tension lets go), and the
 * sheet swings from it: its weight and the finger's movement turn it, while the pinch holding it
 * resists, so it droops and sways rather than flipping round to hang straight down.
 */
export function holdPiece(piece: Piece, target: Point, elapsed: number, size: Size) {
  const stiffness = 0.00045;
  const damping = 2 * 0.55 * Math.sqrt(stiffness);
  const gravity = size.height * 2e-5;
  const inertia = (size.width ** 2 + size.height ** 2) / 12;
  /** Angular acceleration per radian turned, from the pinch */
  const pinch = 6e-5;
  sliced(elapsed, (dt) => {
    const ax = (target.x - piece.at.x) * stiffness - piece.velocity.x * damping;
    const ay = (target.y - piece.at.y) * stiffness - piece.velocity.y * damping;
    piece.velocity = { x: piece.velocity.x + ax * dt, y: piece.velocity.y + ay * dt };
    piece.at = { x: piece.at.x + piece.velocity.x * dt, y: piece.at.y + piece.velocity.y * dt };
    // Torque about the grip: gravity on the centre of mass, and the grip's own acceleration
    const lever = rotate({ x: piece.centroid.x - piece.anchor.x, y: piece.centroid.y - piece.anchor.y }, piece.angle);
    const moment = lever.x ** 2 + lever.y ** 2 + inertia;
    const torque = lever.x * (gravity - ay) + lever.y * ax;
    const natural = Math.sqrt(pinch + (gravity * Math.hypot(lever.x, lever.y)) / moment);
    piece.spin += (torque / moment - pinch * piece.angle - 2 * 0.3 * natural * piece.spin) * dt;
    piece.angle += piece.spin * dt;
  });
}

/** Let go: from now on it moves about its centre of mass, keeping the speed it had */
export function releasePiece(piece: Piece, now: number, size: Size) {
  const lever = rotate({ x: piece.centroid.x - piece.anchor.x, y: piece.centroid.y - piece.anchor.y }, piece.angle);
  const velocity = {
    x: piece.velocity.x - piece.spin * lever.y,
    y: piece.velocity.y + piece.spin * lever.x,
  };
  // A flick throws it, but paper doesn't fly far: air takes the speed out of it at once
  const limit = size.height * 0.0016;
  const speed = Math.hypot(velocity.x, velocity.y);
  const scale = speed > limit ? limit / speed : 1;
  piece.anchor = { ...piece.centroid };
  piece.at = { x: piece.at.x + lever.x, y: piece.at.y + lever.y };
  piece.velocity = { x: velocity.x * scale, y: velocity.y * scale };
  piece.spin = clamp(piece.spin, -0.004, 0.004);
  piece.releasedAt = now;
}

/**
 * Falling: paper doesn't drop like a stone. Air holds it back to a gentle terminal speed, it
 * sways and rocks from side to side, and the fold springs partly open. It drifts away from the
 * book (smaller, shadow further off) and fades out at the end. Returns whether it is gone.
 *
 * @param flight how long it takes, in ms
 */
export function fallPiece(piece: Piece, now: number, elapsed: number, size: Size, flight: number) {
  const gravity = size.height * 5e-6;
  const drag = 0.0028;
  /** Sideways, a sheet catches far more air than it does edge-on as it drops */
  const dragAcross = 0.006;
  const sway = size.height * 3e-6;
  sliced(elapsed, (dt) => {
    piece.phase += dt * 0.0095;
    piece.velocity = {
      x: piece.velocity.x + (Math.cos(piece.phase) * sway - piece.velocity.x * dragAcross) * dt,
      y: piece.velocity.y + (gravity - piece.velocity.y * drag) * dt,
    };
    piece.at = { x: piece.at.x + piece.velocity.x * dt, y: piece.at.y + piece.velocity.y * dt };
    piece.spin += (Math.sin(piece.phase) * 1.6e-6 - piece.spin * 0.003) * dt;
    piece.angle += piece.spin * dt;
    piece.foldVelocity += ((0.3 - piece.fold) * 0.00012 - piece.foldVelocity * 0.012) * dt;
    piece.fold = clamp(piece.fold + piece.foldVelocity * dt, 0.25, 1.1);
  });
  const t = clamp((now - (piece.releasedAt ?? now)) / flight, 0, 1);
  piece.depth = smoothstep(t * 1.2);
  piece.opacity = 1 - smoothstep((t - 0.55) / 0.45);
  piece.progress = piece.startProgress + (1 - piece.startProgress) * (0.5 - Math.cos(Math.PI * t) / 2);
  return t >= 1;
}

/** Where the piece is drawn: the sheet as it tore, moved so `anchor` is at `at`, turned and shrunk */
export function pieceTransform(piece: Piece): Affine {
  const scale = 1 - 0.12 * piece.depth;
  const cos = Math.cos(piece.angle) * scale;
  const sin = Math.sin(piece.angle) * scale;
  const { x, y } = piece.anchor;
  return [cos, sin, -sin, cos, piece.at.x - (cos * x - sin * y), piece.at.y - (sin * x + cos * y)];
}
