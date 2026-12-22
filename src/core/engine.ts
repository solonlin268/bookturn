import type { Affine, Point, Size } from './geometry';
import type { Layout, Sides } from './layout';
import type { Paper } from './paper';

import {
  clamp,
  clipPolygon,
  constrain,
  farthestFrom,
  matrix,
  compose,
  placeAt,
  polygon,
  translate,
  unionPath,
} from './geometry';
import { newspaper } from './paper';
import type { Crumpled, CrumpleDetail } from './crumple';
import type { Piece } from './tear';
import {
  centroidOf,
  createPiece,
  crackLine,
  edgeBand,
  fallPiece,
  hash,
  holdPiece,
  pieceTransform,
  releasePiece,
  smoothstep,
  tearLine,
} from './tear';

import {
  createCrumple,
  cutSheet,
  drawCrumpled,
  flyBall,
  isBall,
  pressCrumple,
  shakeSheet,
  throwPiece,
} from './crumple';

export type { Crumpled, Facet } from './crumple';
export type { Piece } from './tear';

/**
 * The page-turning engine: everything that is not DOM, framework or styling. It keeps track of
 * which spread is shown and of every sheet in the air, runs the animation loop, interprets drags,
 * and describes each frame as a `Scene` that an adapter renders.
 *
 * How a fold is drawn: the grabbed point (a corner, or wherever the finger is on the page) lies at
 * `rest` when flat and is now at `p`; the fold line is the perpendicular bisector of those two
 * points. The part of the sheet on the `rest` side is folded over (reflected across the fold), so
 * a frame is made of three pieces:
 * - the front, unmoved, clipped to what has not been folded away;
 * - the back (the folded flap). The back page normally lies on the other side of the spine;
 *   reflecting it across the spine and then across the fold is a rotation, so the image is not
 *   mirrored. It is then clipped to the shape of the flap;
 * - the page underneath, revealed, lying flat at the bottom.
 * `p` is kept where paper can reach without tearing off the spine (see `constrain`). Clipping uses
 * `clip-path: polygon` and placement a 2D `matrix`, which every browser renders the same way.
 *
 * A page keeps the same layer key (and so the same DOM element) through the whole turn; only its
 * transform and clip change. When a turn ends the folded back is exactly in its resting place, so
 * nothing is swapped and nothing flickers.
 *
 * Coordinates are relative to the top-left corner of the two-page-wide book. The spine is at
 * x = width; in single-page mode only the right half is visible.
 */

export interface Motion {
  back: null | number;
  /**
   * How far the sheet has torn along the spine while being pulled, 0–1 (tearable books only). It
   * advances in jerks, as paper does: strain builds up in `stress` and the crack catches up in steps.
   */
  crack: number;
  /** A jerk as the crack advanced, fading out: the sheet jumps towards the finger */
  jolt: number;
  /** Where the grabbed point ends up when the turn completes */
  end: Point;
  /** Target while following the pointer */
  follow: null | Point;
  from: number;
  front: null | number;
  /** Arc height multiplier: sheets in a riffle differ slightly so they don't look copy-pasted */
  lift: number;
  /** Where the grabbed point is now */
  p: Point;
  /** Torn off the spine: the sheet moves freely, keeping the fold it had when it tore */
  piece: null | Piece;
  /** Where the grabbed point lies when the sheet is flat */
  rest: Point;
  /** Which side of the spine the sheet's front is on */
  side: 'left' | 'right';
  /** Usually `rest`; when turning back in single-page mode the sheet unfolds from the turned-over state */
  start: Point;
  /** Strain built up at the spine, 0–1: the crack catches up with it in steps */
  stress: number;
  /** How hard the sheet is being pulled beyond where it reaches, 0–1 */
  tension: number;
  to: number;
  tween: null | {
    arc: boolean;
    /** Counts as a completed turn when it ends; false means falling back into place */
    commit: boolean;
    duration: number;
    from: Point;
    /**
     * How fast the sheet was already going towards `to` when let go, as a share of the way per
     * duration (0 = from rest): the tween carries on at that speed instead of starting again from
     * a standstill
     */
    launch: number;
    startedAt: number;
    to: Point;
  };
  under: Sides;
  /** What is holding the sheet: a corner key, PAGE_DRAG, or null for a programmatic turn */
  zone: null | string;
}

/**
 * After a sheet is torn out, the spread it turned to is shown, but the page that was on the back
 * of the torn sheet is gone: the page that was under it shows instead, until the book turns again.
 */
export interface Torn {
  /** The page showing in place of the torn one; null for nothing */
  page: null | number;
  side: 'left' | 'right';
  /** First page of the spread this applies to */
  spread: number;
  /**
   * What is left of each torn sheet in the spine: a ragged strip along `edge` (the tear, in book
   * coordinates) on the side the sheet turned from. They stay until the book turns again; tearing
   * out one sheet after another keeps them all, the earliest (from the sheet that lay higher) on top.
   */
  stubs: Stub[];
}

export interface Stub {
  /** The tear, as a share of the page's width and height: the book may be resized while it shows */
  edge: Point[];
  seed: number;
  side: 'left' | 'right';
}

/** Several sheets in the air at once, like riffling through a stack with a thumb */
export interface Riffle {
  /** Spread the last launched sheet turns to; the next one starts from here */
  at: number;
  duration: number;
  /** Delay between launches */
  gap: number;
  launched: number;
  nextAt: number;
  /** Spreads (first page) still to launch */
  pending: number[];
  /** Sheets in the air, earliest first */
  sheets: Motion[];
  target: number;
}

export interface Corner {
  corner: 'bottom' | 'top';
  direction: 'next' | 'prev';
  key: string;
  size: number;
  /** Top-left of the hot zone, in book coordinates */
  x: number;
  y: number;
}

export interface Layer {
  /** CSS clip-path, relative to the layer itself */
  clip?: string;
  /** Back of a sheet with nothing printed on it: show this page mirrored and faint through it */
  ghost?: null | number;
  /**
   * How much of the show-through `ghost` gives (0–1): ink shows through a sheet held up against
   * the light, not through one lying on the others. Fades in as the sheet lifts and out as it lands.
   */
  ghostShare?: number;
  hidden: boolean;
  key: string;
  /** Page number; null is the blank back of a sheet */
  number: null | number;
  /** Below 1 only while a torn-out sheet fades away */
  opacity?: number;
  transform?: string;
  /** Resting left edge, in px */
  x: number;
  z: number;
}

export interface Shade {
  /** Shadow on the revealed page next to the fold */
  cast: null | { clip: string; transform: string; width: number };
  castZ: number;
  /** Whether to draw the blurred drop shadow under the flap (expensive; topmost sheet only) */
  drop: boolean;
  /** Shape of the drop shadow when it is not the flap's (a torn-out sheet casts its whole outline) */
  dropClip?: string;
  /** Opacity of the drop shadow, before the paper's own */
  dropOpacity: number;
  /** Blur of the drop shadow relative to the paper's own: a sheet further off casts a softer shadow */
  dropSpread: number;
  /** Transform of the drop shadow (book coordinates) */
  dropTransform?: string;
  dropZ: number;
  /** Shading across the flap */
  flap: { clip: string; transform: string; width: number };
  flapZ: number;
  key: number;
  /** Length of the gradient strips, long enough to cover the page at any angle */
  length: number;
  opacity: number;
  /** Transform of the flap shading (book coordinates): a torn-out sheet carries it along */
  transform?: string;
}

/** A flat patch of colour: the crack opening along the spine, or the strip left at the spine once torn */
export interface Mark {
  /** A CSS background image instead of the flat colour (a shadow fading out, say) */
  background?: string;
  /** CSS clip-path in book coordinates */
  clip: string;
  color: string;
  key: string;
  opacity: number;
  /**
   * Book coordinates: marks on a torn-out sheet move with it. May be a 3D transform (the shading
   * and edge of a hard sheet)
   */
  transform?: string;
  z: number;
}

/**
 * A sheet on the move, for things stuck to its pages that reach past them (bookmark tabs): they
 * fold over or swing round with it. Book coordinates.
 */
export interface Turning {
  back: null | number;
  /** A sheet torn out: it moves as one by this, after folding (see `fold`), and fades by `opacity` */
  carry?: Affine;
  /** Soft paper: the fold runs through `mid` across `n`, the normal pointing to the side folded over */
  fold?: { mid: Point; n: Point };
  front: null | number;
  /** z of the sheet's unfolded front, and of its flap (a flap's own things go just above it) */
  frontZ: number;
  flapZ: number;
  /** A board: turned `angle` (0 to π) about the spine; `toward` is the sign of the rotation of its front */
  hinge?: { angle: number; perspective: number; toward: number };
  opacity?: number;
  /** A sheet torn out: the page it leaves showing on its side (null for none) */
  reveals?: null | number;
  /** The side it starts from */
  side: 'left' | 'right';
}

export interface Scene {
  /** A torn-out sheet being crumpled: drawn instead of its pages, which are in `layers`, hidden */
  crumpled: Crumpled | null;
  layers: Layer[];
  marks: Mark[];
  shades: Shade[];
  /** Horizontal offset of the two-page-wide book, in px */
  shift: number;
  /** Sheets lifted off the book (not lying flat), in no particular order */
  turning: Turning[];
}

/** A pointer position in screen (client) coordinates */
export interface PointerInput {
  /** Hover effects only follow a mouse; touch and pen go straight to dragging */
  mouse: boolean;
  x: number;
  y: number;
}

export interface Scheduler {
  cancel(id: number): void;
  now(): number;
  request(callback: (now: number) => void): number;
}

export interface EngineOptions {
  /** Shaking a torn-out sheet (see `tearable`) crumples it into a ball, thrown when let go. How finely it is cut up */
  crumple?: CrumpleDetail | false;
  /** Play animations. Turn off for reduced motion or when clip-path is unsupported */
  animated?: boolean;
  /** Full-turn duration in ms */
  duration?: number;
  /**
   * Pages printed on board rather than paper (a hardcover's covers): a sheet with either side hard
   * turns as a rigid board, rotating about the spine in 3D instead of bending, and never tears
   */
  hard?: (page: number) => boolean;
  layout: Layout;
  /**
   * Convert screen coordinates to coordinates relative to the top-left of the book element
   * (the visible one or two pages), before the engine's own shift is applied.
   */
  locate?: (x: number, y: number) => Point;
  /** Called on every change; adapters re-render from `scene()` */
  onChange?: () => void;
  onFlipEnd?: (start: number) => void;
  onFlipStart?: (start: number) => void;
  /**
   * A sheet was torn out (see `tearable`). It counts as a turn to `start`: `onFlipStart` comes
   * just before this, `onFlipEnd` once the torn sheet has fallen away.
   */
  onTear?: (start: number) => void;
  paper?: Paper;
  scheduler?: Scheduler;
  /** Page size in px; null until measured */
  size?: null | Size;
  /** Spread (any page in it) shown initially */
  start?: number;
  /**
   * Holding a sheet half turned and pulling it further than paper reaches tears it off the spine.
   * Default false
   */
  tearable?: boolean;
}

/** Motion.zone for a drag that started on the page rather than a corner */
export const PAGE_DRAG = 'page';

/**
 * Letting go of a dragged sheet: whether it turns depends on how far the finger has taken it (as a
 * share of the whole turn) and on what the finger was doing at that moment. Still pushing on, a
 * third of the way is enough; held still, past the spine; pulling it back, it has to be most of
 * the way over. A quick flick turns it from anywhere.
 */
export const RELEASE = {
  /** Share of the turn needed while the finger still moves on towards it */
  pushing: 0.3,
  /** … while the finger has stopped */
  resting: 0.5,
  /** … while the finger is coming back */
  pulling: 0.7,
  /**
   * Speed that turns it whatever the distance (towards the turn), or puts it back (away from it):
   * in page widths per second, so a big book and a phone feel the same; never under `flickFloor`
   * px/ms, where a small book would take a twitch for a flick
   */
  flick: 0.55,
  flickFloor: 0.15,
  /** Below this speed (page widths per second, at least `stillFloor` px/ms) the finger counts as still */
  still: 0.11,
  stillFloor: 0.03,
  /** The finger counts as still once it hasn't moved for this long (ms) */
  window: 100,
  /** Time constant (ms) of the smoothing of the finger's speed: one jittery sample doesn't decide */
  smoothing: 40,
};

/** A riffle takes this long at most (ms), however many sheets it turns */
const RIFFLE_TIME = 1600;
/** Each sheet of a riffle turns in at least this long (ms), or it stops reading as turning */
const RIFFLE_SHEET_TIME = 220;
/** … and in this long, at most, while it follows a slider (see `riffleTo`) */
const SCRUB_SHEET_TIME = 320;

/**
 * The spreads a riffle lands on, at most `max` of them, ending on the target. A long jump does not
 * turn every sheet in between: past the point where each sheet would turn in its shortest time,
 * more sheets only make the riffle longer (half a minute through a 3000-page book) and mount the
 * pages of every one of them up front. Spread evenly through the way, the sheets that do turn still
 * read as riffling through the whole thickness: each one carries a bundle of pages over with it.
 */
export function riffleSteps(steps: number[], max: number): number[] {
  const count = Math.max(1, Math.floor(max));
  if (steps.length <= count) return steps;
  return Array.from({ length: count }, (_, index) => steps[Math.round(((index + 1) * steps.length) / count) - 1]!);
}

/** Track a drag's speed along x, smoothed over the last few samples */
function trackSpeed(drag: { lastAt: number; lastX: number; velocity: number }, x: number, now: number) {
  const elapsed = now - drag.lastAt;
  if (elapsed <= 0) return;
  const instant = (x - drag.lastX) / elapsed;
  drag.velocity += (instant - drag.velocity) * (1 - Math.exp(-elapsed / RELEASE.smoothing));
  drag.lastAt = now;
  drag.lastX = x;
}

const defaultScheduler: Scheduler = {
  cancel: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
};

export class FlipEngine {
  animated: boolean;
  duration: number;
  layout: Layout;
  motion: Motion | null = null;
  paper: Paper;
  riffle: null | Riffle = null;
  /** First page of the spread that is lying flat on screen */
  shown: number;
  size: null | Size;
  tearable: boolean;
  crumple: CrumpleDetail | false;
  /** See EngineOptions.hard */
  hard: ((page: number) => boolean) | null;
  /** A page torn out of the spread on show; cleared when the book turns again */
  torn: null | Torn = null;

  private cornerDrag: null | {
    lastAt: number;
    lastX: number;
    startedAt: number;
    startX: number;
    startY: number;
    velocity: number;
  } = null;
  private frame = 0;
  private lastFrameAt = 0;
  private readonly options: EngineOptions;
  private pageDrag: null | {
    direction: 'next' | 'prev' | null;
    lastAt: number;
    lastX: number;
    /** The way the first sheet this drag lifted was going */
    lifted: 'next' | 'prev' | null;
    /** Distance from the press to the right edge of the view; bounds how far single-page backward turns travel */
    room: number;
    startedAt: number;
    startX: number;
    startY: number;
    /** Distance the finger travels for a full backward turn in single-page mode */
    travel: number;
    velocity: number;
  } = null;
  private readonly scheduler: Scheduler;

  constructor(options: EngineOptions) {
    this.options = options;
    this.layout = options.layout;
    this.size = options.size ?? null;
    this.animated = options.animated ?? true;
    this.duration = options.duration ?? 700;
    this.paper = options.paper ?? newspaper;
    this.scheduler = options.scheduler ?? defaultScheduler;
    this.shown = this.layout.spreadOf(options.start ?? 1)[0];
    this.tearable = options.tearable ?? false;
    this.crumple = options.crumple ?? false;
    this.hard = options.hard ?? null;
  }

  /** Whether anything is moving (a sheet is lifted, following, or in the air) */
  get busy() {
    return !!(this.motion || this.riffle);
  }

  /** Whether a drag on the page has picked a direction (it is a turn, not a tap or a scroll) */
  get draggingPage() {
    return !!this.pageDrag?.direction;
  }

  /** Whether a corner is being held down (as opposed to hovered) */
  get draggingCorner() {
    return !!this.cornerDrag;
  }

  /** Put back a half-dragged sheet, e.g. when a second finger lands and a pinch takes over */
  cancelInteraction() {
    this.pageDrag = null;
    if (this.motion && !this.motion.tween) this.release(false);
  }

  /**
   * Update settings. A new layout or page size changes every coordinate, so anything in progress
   * jumps to its end; a new layout also needs `jump()` to the current page afterwards.
   */
  configure(
    changes: Partial<Pick<EngineOptions, 'animated' | 'crumple' | 'duration' | 'hard' | 'layout' | 'paper' | 'size' | 'tearable'>>,
  ) {
    if (changes.layout !== undefined || changes.size !== undefined) this.settle();
    if (changes.layout !== undefined) this.layout = changes.layout;
    if (changes.size !== undefined) this.size = changes.size;
    if (changes.animated !== undefined) this.animated = changes.animated;
    if (changes.duration !== undefined) this.duration = changes.duration;
    if (changes.paper !== undefined) this.paper = changes.paper;
    if (changes.tearable !== undefined) this.tearable = changes.tearable;
    if (changes.crumple !== undefined) this.crumple = changes.crumple;
    if ('hard' in changes) {
      // A sheet in the air can't change from paper to board mid-turn (a crack or a torn-off piece
      // has no board equivalent): let it finish first
      this.settle();
      this.hard = changes.hard ?? null;
    }
    this.changed();
  }

  /** Hot zones on the page corners for the current spread (empty while nothing can be measured) */
  corners(): Corner[] {
    if (!this.size) return [];
    const { height, width } = this.size;
    const size = Math.min(Math.max(width * 0.22, 44), width / 2);
    const list: Corner[] = [];
    const add = (direction: 'next' | 'prev', x: number) => {
      list.push(
        { corner: 'top', direction, key: `${direction}-top`, size, x, y: 0 },
        { corner: 'bottom', direction, key: `${direction}-bottom`, size, x, y: height - size },
      );
    };
    if (this.neighbour('next') !== null) add('next', width * 2 - size);
    if (this.neighbour('prev') !== null) add('prev', this.layout.double ? 0 : width);
    return list;
  }

  destroy() {
    this.scheduler.cancel(this.frame);
  }

  /** Mouse entered a corner: lift it and follow the pointer */
  hoverCorner(corner: Corner, input: PointerInput) {
    if (!input.mouse || this.cornerDrag || this.busy) return;
    this.startFollow(corner, input);
  }

  /** Show a spread immediately, without animation */
  jump(page: number) {
    this.settle();
    this.torn = null;
    this.shown = this.layout.spreadOf(page)[0];
    this.changed();
  }

  leaveCorner() {
    if (!this.cornerDrag && this.motion?.follow) this.release(false);
  }

  moveCorner(corner: Corner, input: PointerInput) {
    const current = this.motion;
    if (this.cornerDrag) {
      trackSpeed(this.cornerDrag, input.x, this.scheduler.now());
    } else if (input.mouse && !current && !this.riffle) {
      // The mouse is still resting on a corner after a turn
      this.startFollow(corner, input);
      return;
    }
    if (current?.follow && current.zone === corner.key) current.follow = this.pointerTarget(input, current);
  }

  /** Drag on the page (not a corner) moved; see `pressPage` */
  movePage(input: PointerInput) {
    const state = this.pageDrag;
    if (!state) return;
    const dx = input.x - state.startX;
    const dy = input.y - state.startY;
    trackSpeed(state, input.x, this.scheduler.now());

    // A torn-out sheet still in hand just follows the finger. One that is already falling doesn't
    // take a new drag: that turns the next page (and first lets the falling sheet finish)
    const held = this.motion;
    if (held?.piece && held.zone === PAGE_DRAG && held.follow) {
      held.follow = { x: held.rest.x + dx, y: held.rest.y + dy };
      return;
    }

    // Dragged back past the starting point: lay the sheet flat and turn the other way instead
    if (state.direction && (state.direction === 'next' ? dx > 8 : dx < -8)) {
      // Let the sheet down rather than snap it flat: it trails the finger, so it is still lifted
      if (this.motion?.zone === PAGE_DRAG && !this.motion.tween) this.release(false);
      state.direction = null;
    }

    if (!state.direction) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      state.direction = dx < 0 ? 'next' : 'prev';
      const width = this.size?.width ?? 0;
      if (!width) return;
      // Only the side being held can turn, in its own direction (same as the corners): the right
      // page turns forward, the left page back. In single-page mode there is one page and no
      // other side: a drag anywhere on it turns either way. Once it has lifted a sheet it keeps to
      // that way, so pulling back past the start takes the turn back rather than turning the other.
      const wrongWay = () =>
        this.layout.double
          ? (state.direction === 'next') !== this.toBook(state.startX, state.startY).x >= width
          : state.lifted !== null && state.lifted !== state.direction;
      // Checked first as things stand, so dragging back past the start leaves the sheet that was
      // let down to land, rather than settling it flat at once
      if (wrongWay()) {
        state.direction = null;
        return;
      }
      // Finish any turn still in the air first: the book's shift moves while it turns, and the
      // press point has to be read against where the pages will actually be
      this.settle();
      if (wrongWay()) {
        state.direction = null;
        return;
      }
      const grab = this.toBook(state.startX, state.startY);
      if (!this.animated) return;
      const target = this.neighbour(state.direction);
      const created = target === null ? null : this.createMotion(target, grab);
      if (!created) return;
      // Single-page backward turns only: a page width of finger travel unfolds the whole sheet,
      // less when the press starts close to the edge
      state.travel = clamp(state.room * 0.9, width * 0.4, width);
      state.lifted = state.direction;
      created.zone = PAGE_DRAG;
      created.follow = { ...created.start };
      this.motion = created;
      this.run();
    }

    const current = this.motion;
    if (!current?.follow || current.zone !== PAGE_DRAG || !this.size) return;
    if (current.start === current.rest) {
      // The point held on the sheet follows the finger: a horizontal drag folds along a vertical
      // line (the sheet turns over from where it is held); moving up or down tilts the fold
      current.follow = { x: current.rest.x + dx, y: current.rest.y + dy };
      return;
    }
    // Single-page backward turn: that sheet starts off screen, so there is no held point.
    // Unfold it from the left in proportion to the finger's travel.
    const progress = clamp(dx / state.travel, 0, 1);
    current.follow = {
      x: current.start.x + (current.end.x - current.start.x) * progress,
      y: current.rest.y + dy,
    };
  }

  /** Corner pressed. Returns false when there is nothing to turn to (the event is not ours) */
  pressCorner(corner: Corner, input: PointerInput) {
    if (!this.startFollow(corner, input)) return false;
    const now = this.scheduler.now();
    this.cornerDrag = {
      lastAt: now,
      lastX: input.x,
      startedAt: now,
      startX: input.x,
      startY: input.y,
      velocity: 0,
    };
    return true;
  }

  /**
   * Pressed on the page (outside the corners). Dragging left or right lifts the sheet at that
   * point; releasing past the spine or with a flick turns it. The direction is only decided after
   * a short horizontal move, leaving vertical moves to page scrolling.
   *
   * @param room distance from the press to the right edge of the visible area, in px
   */
  pressPage(input: PointerInput, room: number) {
    const now = this.scheduler.now();
    this.pageDrag = {
      direction: null,
      lastAt: now,
      lastX: input.x,
      lifted: null,
      room,
      startedAt: now,
      startX: input.x,
      startY: input.y,
      travel: 1,
      velocity: 0,
    };
  }

  /** Corner released. Returns the spread that is now being turned to, if the turn was committed */
  releaseCorner(input: PointerInput): null | number {
    const current = this.motion;
    const drag = this.cornerDrag;
    if (!drag || !current) return null;
    const now = this.scheduler.now();
    const moved = Math.hypot(input.x - drag.startX, input.y - drag.startY);
    // A tap on a corner turns the page
    const tapped = moved < 6 && now - drag.startedAt < 400;
    const span = current.end.x - current.start.x;
    return this.release(tapped || this.releasedToTurn(current, this.towards(drag, Math.sign(span), now)));
  }

  /** Corner drag interrupted by the browser (pointercancel) */
  cancelCorner() {
    if (this.cornerDrag) this.release(false);
  }

  /**
   * Drag on the page ended. Returns the spread to show if it should turn: either the sheet being
   * dragged was committed, or (without animation) a plain swipe was long enough.
   */
  releasePage(input: PointerInput, cancelled = false): null | number {
    const state = this.pageDrag;
    this.pageDrag = null;
    if (!state?.direction || cancelled) {
      if (this.motion?.zone === PAGE_DRAG) this.release(false);
      return null;
    }
    const dx = input.x - state.startX;
    const forward = state.direction === 'next' ? -dx : dx;
    const now = this.scheduler.now();
    // A short quick swipe turns too
    const swiped = now - state.startedAt < 300 && forward >= 40;
    const current = this.motion;
    if (current?.follow && current.zone === PAGE_DRAG) {
      const towards = this.towards(state, state.direction === 'next' ? -1 : 1, now);
      return this.release(swiped || this.releasedToTurn(current, towards));
    }
    // Without animation (reduced motion etc.) it is a plain swipe
    if (!this.animated && forward >= 40) {
      return this.neighbour(state.direction);
    }
    return null;
  }

  /** Whatever is in progress ends now: committed turns complete, the rest falls back */
  settle() {
    const flight = this.riffle;
    if (flight) {
      this.scheduler.cancel(this.frame);
      this.riffle = null;
      this.shown = flight.target;
      this.options.onFlipEnd?.(flight.target);
    }
    if (this.motion) this.finish();
    this.changed();
  }

  /**
   * Describe the current frame.
   *
   * @param preload also include the neighbouring spreads as hidden layers so their images load early
   */
  scene(preload = false): Scene {
    const width = this.size?.width ?? 0;
    const height = this.size?.height ?? 0;
    const layout = this.layout;
    const paper = this.paper;
    const layers: Layer[] = [];
    const add = (number: null | number, z: number, extra: Partial<Layer> = {}) => {
      layers.push({
        hidden: false,
        number,
        x: number !== null && layout.isLeft(number) ? 0 : width,
        z,
        ...extra,
        key: extra.key ?? (number === null ? 'blank' : `page-${number}`),
      });
    };

    const flight = this.riffle;
    const sheets = flight ? flight.sheets : this.motion ? [this.motion] : [];
    const shades: Shade[] = [];
    let crumpled: Crumpled | null = null;

    const first = sheets[0];
    const last = sheets.at(-1);
    if (!first || !last) {
      const sides = { ...layout.sidesOf(this.shown) };
      if (this.torn?.spread === this.shown) sides[this.torn.side] = this.torn.page;
      if (sides.left !== null) add(sides.left, 0);
      if (sides.right !== null) add(sides.right, 0);
    } else {
      // Two pages at the very bottom: on the side the sheets leave from, the page under the last
      // sheet; on the other side, where the first sheet lands. A single-page backward turn plays
      // in reverse, so the original page stays underneath.
      const reversed = first.start !== first.rest;
      for (const side of ['left', 'right'] as const) {
        const number = (reversed || side !== first.side ? first : last).under[side];
        if (number !== null) add(number, 0);
      }
    }

    const marks: Mark[] = [];
    // What a torn-out sheet left in the spine stays until the book has turned again. The next
    // sheet to turn on its side lies right under it and takes it along (it disappears with the
    // sheet's face as that folds over); otherwise it stays put above the pages lying open.
    const stubs = this.torn && (first ? first.from : this.shown) === this.torn.spread ? this.torn.stubs : [];
    const carrierOf = (stub: Stub) =>
      sheets.find((sheet) => sheet.side === stub.side && sheet.start === sheet.rest && !sheet.piece);
    // Only on a page: once nothing lies on its side (the last sheet there is turning) it has no
    // place to be other than on that sheet
    const lyingOn = (side: 'left' | 'right') => layers.some((layer) => layer.z === 0 && (layer.x === 0) === (side === 'left'));
    // Left lying: over the pages, and over the strip a sheet being torn out now leaves, but under
    // that sheet as it flies off. The earliest on top (drawn last).
    const tearing = sheets.findIndex((sheet) => sheet.piece);
    const lyingZ = tearing < 0 ? 1 : 10 + 2 * (sheets.length - 1 - tearing) - 1;
    const layered = stubs.map((stub, index) => ({ carrier: carrierOf(stub), index, stub })).reverse();
    for (const { carrier, index, stub } of layered) {
      if (!carrier && lyingOn(stub.side)) marks.push(...this.stubMarks(stub, lyingZ, index));
    }

    const turning: Turning[] = [];
    sheets.forEach((current, index) => {
      // Stacking: of the unfolded parts the earliest sheet is on top; of the folded flaps the
      // latest is on top (it lands over the previous one). Reversed turns stack the other way.
      const order = current.start === current.rest ? index : sheets.length - 1 - index;
      const frontZ = 10 + 2 * (sheets.length - 1 - order);
      const flapZ = 40 + 3 * order;

      const frontX = current.side === 'right' ? width : 0;
      const backX = width - frontX;
      const dx = current.rest.x - current.p.x;
      const dy = current.rest.y - current.p.y;
      const distance = Math.hypot(dx, dy);
      const progress = this.progressOf(current);
      const piece = current.piece;
      const ball = piece?.crumple && piece.crumple.amount > 0.004 ? piece.crumple : null;

      if (distance < 0.5) {
        // Not folded yet: the whole front, the back hidden
        if (current.front !== null) add(current.front, frontZ);
        for (const { carrier, index, stub } of layered) {
          if (carrier === current) marks.push(...this.stubMarks(stub, frontZ + 1, index));
        }
        add(current.back, flapZ + 1, {
          ghost: current.front,
          hidden: true,
          key: current.back === null ? `blank-${current.to}` : undefined,
          x: backX,
        });
        return;
      }
      {
        const base = {
          back: current.back,
          carry: piece ? pieceTransform(piece) : undefined,
          front: current.front,
          frontZ,
          flapZ,
          // What is stuck to the sheet goes out of sight as it is crumpled
          opacity: piece ? piece.opacity * (ball ? 1 - smoothstep(ball.amount * 4) : 1) : undefined,
          reveals: piece ? current.under[current.side] : undefined,
          side: current.side,
        };
        turning.push(
          this.isHard(current)
            ? { ...base, hinge: this.boardOf(current) }
            : {
                ...base,
                fold: {
                  mid: { x: (current.rest.x + current.p.x) / 2, y: (current.rest.y + current.p.y) / 2 },
                  n: { x: dx / distance, y: dy / distance },
                },
              },
        );
      }
      if (this.isHard(current)) {
        // A board carries the strips on its face, through its 3D turn
        const riders = layered.filter(({ carrier }) => carrier === current).flatMap(({ index, stub }) => this.stubMarks(stub, frontZ + 1, index));
        this.hardSheet(current, add, marks, frontZ, flapZ, riders);
        return;
      }
      // The fold: through `mid`, normal `n` pointing to the rest side (the side being folded over)
      const n = { x: dx / distance, y: dy / distance };
      const mid = { x: (current.rest.x + current.p.x) / 2, y: (current.rest.y + current.p.y) / 2 };
      const sideOf = (q: Point) => (q.x - mid.x) * n.x + (q.y - mid.y) * n.y;
      const reflect = (q: Point) => {
        const s = sideOf(q);
        return { x: q.x - 2 * s * n.x, y: q.y - 2 * s * n.y };
      };
      for (const { carrier, index, stub } of layered) {
        if (carrier === current) marks.push(...this.stubMarks(stub, frontZ + 1, index, (q) => -sideOf(q)));
      }
      const tear = current.crack > 0 ? this.tearLine(current) : null;
      const remaining = clipPolygon(this.outline(current), (q) => -sideOf(q));
      const folded = clipPolygon(this.outline(current), sideOf);
      const flap = folded.map(reflect);

      // A torn-out sheet moves as one (see pieceTransform)
      const carry: Affine | null = piece ? pieceTransform(piece) : null;
      const opacity = piece ? piece.opacity : undefined;

      if (current.front !== null) {
        add(current.front, frontZ, {
          clip: polygon(remaining, frontX),
          hidden: remaining.length < 3 || !!ball,
          opacity,
          transform: carry ? placeAt(carry, frontX) : undefined,
        });
      }

      // The back: reflect across the spine (x → 2W − x), then across the fold
      const l11 = 1 - 2 * n.x * n.x;
      const l12 = -2 * n.x * n.y;
      const l22 = 1 - 2 * n.y * n.y;
      const k = mid.x * n.x + mid.y * n.y;
      const tx = 2 * width * l11 + 2 * k * n.x;
      const ty = 2 * width * l12 + 2 * k * n.y;
      const back: Affine = [-l11, -l12, l12, l22, -l11 * backX + tx - backX, -l12 * backX + ty];
      add(current.back, flapZ + 1, {
        clip: polygon(
          folded.map((q) => ({ x: 2 * width - q.x, y: q.y })),
          backX,
        ),
        ghost: current.front,
        ghostShare: clamp(Math.sin(Math.PI * progress) * 1.5, 0, 1),
        hidden: !!ball,
        key: current.back === null ? `blank-${current.to}` : undefined,
        opacity,
        transform: carry ? placeAt(carry, backX, back) : matrix(...back),
        x: backX,
      });

      if (tear) {
        const seed = current.front ?? current.to;
        // Draw a band along the tear on whichever part of the sheet it is on: the flat front, or
        // (pulled hard, the spine edge can be on the folded part) carried over onto the flap
        const onSheet = (key: string, band: Point[], color: string, alpha: number) => {
          const flat = clipPolygon(band, (q) => -sideOf(q));
          const over = clipPolygon(band, sideOf).map(reflect);
          const transform = carry ? matrix(...carry) : undefined;
          if (flat.length >= 3) marks.push({ clip: polygon(flat), color, key, opacity: alpha, transform, z: frontZ + 1 });
          if (over.length >= 3) {
            marks.push({ clip: polygon(over), color, key: `${key}-flap`, opacity: alpha, transform, z: flapZ + 3 });
          }
        };
        if (piece) {
          // What stays bound in the spine: a ragged strip of bare paper, shaded along its torn
          // edge. It stays once the sheet has fallen away, until the book turns again (see Torn)
          marks.push(...this.stubMarks({ edge: this.share(tear), seed, side: current.side }, frontZ - 2, 'new'));
          // The torn edge of the sheet itself: a pale rim of loose fibres
          if (!ball) onSheet(`rim-${current.to}`, edgeBand(tear, width, seed, width * 0.006, 1), this.rim(), 0.9 * piece.opacity);
        } else {
          // Paper tears out of its plane: the side being pulled rides up over the strip still in
          // the spine rather than parting from it, so no gap opens. What shows from above is the
          // torn edge of the lifted side, a rim of pale fibres from the unprinted core of the
          // paper, and the shadow it casts on the strip. Both are widest where the tear started,
          // where it has lifted most, and fade out at the tip.
          const fromStart = current.rest.y > height / 2 ? [...tear].reverse() : tear;
          const line = crackLine(fromStart, current.crack);
          const grown = Math.min(1, current.crack * 3);
          const lifted = (t: number) => grown * (1 - t) ** 0.8;
          const shadow = width * 0.014;
          onSheet(`crack-shade-${current.to}`, edgeBand(line, width, seed + 5, shadow, -1, 0.25, lifted), 'rgba(0, 0, 0, 0.1)', 1);
          onSheet(
            `crack-shade-near-${current.to}`,
            edgeBand(line, width, seed + 9, shadow * 0.45, -1, 0.3, lifted),
            'rgba(0, 0, 0, 0.14)',
            1,
          );
          onSheet(
            `crack-rim-${current.to}`,
            edgeBand(line, width, seed, width * 0.006, 1, 0.8, (t) => grown * (0.35 + 0.65 * (1 - t))),
            this.rim(),
            0.95,
          );
        }
      }

      if (piece && ball) {
        ball.mesh ??= cutSheet(current.front ?? current.to, this.size!, current.side, this.tearLine(current), sideOf, reflect, this.crumple || 'fine');
        crumpled = {
          ...drawCrumpled(piece, ball, this.size!),
          back: current.back,
          front: current.front,
          key: `${current.from}-${current.to}`,
          opacity: piece.opacity,
          z: flapZ,
        };
        return;
      }

      // Shading: two gradient strips along the fold, one on the flap and one on the revealed page.
      // Use the fold's two endpoints inside the page rather than "the edges that were cut": with a
      // corner dragged to its limit the fold passes exactly through an end of the spine, and
      // rounding would make that point count as cut on some frames only, flickering the shading.
      const onFold = folded.filter((q) => Math.abs(sideOf(q)) < 0.01);
      const a = onFold[0];
      const b = a && farthestFrom(a, onFold);
      if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) <= 1) return;
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const length = (width + height) * 2;
      const strip = (direction: Point) =>
        matrix(
          direction.x,
          direction.y,
          -direction.y,
          direction.x,
          center.x + (direction.y * length) / 2,
          center.y - (direction.x * length) / 2,
        );
      const depth = distance / 2;
      const revealed = current.side === 'right' ? current.under.right : current.under.left;
      // Fade in as the corner lifts, out as it lands
      const fade = Math.min(1, depth / (width * 0.08)) * Math.min(1, 6 * (1 - progress));
      shades.push({
        cast:
          revealed === null || piece
            ? null
            : {
                clip: polygon(folded),
                transform: strip(n),
                width:
                  Math.min(depth * paper.revealWidth, width * paper.revealWidthMax) *
                  Math.min(1, 3 * (1 - progress)),
              },
        castZ: frontZ - 1,
        drop: order === sheets.length - 1,
        // A torn-out sheet is lifted off the book: its whole outline casts a shadow, a little
        // offset, under it rather than on it
        dropClip: piece ? unionPath([remaining, flap]) : undefined,
        // Further from the book as it falls: the shadow drifts off, spreads and pales
        dropOpacity: piece ? piece.opacity * (1 - 0.45 * piece.depth) : fade,
        dropSpread: piece ? 1 + 1.5 * piece.depth : 1,
        dropTransform:
          carry && piece
            ? matrix(...compose(translate(width * (0.015 + 0.06 * piece.depth), width * (0.03 + 0.1 * piece.depth)), carry))
            : undefined,
        dropZ: piece ? frontZ - 1 : flapZ,
        flap: {
          clip: polygon(flap),
          transform: strip({ x: -n.x, y: -n.y }),
          width: Math.max(depth, 1),
        },
        flapZ,
        key: current.to,
        length,
        opacity: piece ? Math.min(1, depth / (width * 0.08)) * piece.opacity : fade,
        transform: carry ? matrix(...carry) : undefined,
      });
    });

    const addHidden = (start: null | number) => {
      if (start === null) return;
      for (const number of Object.values(layout.sidesOf(start))) {
        if (number === null || layers.some((layer) => layer.number === number)) continue;
        add(number, 0, { hidden: true });
      }
    };
    // Sheets waiting to launch are mounted hidden so their images are ready in time
    for (const start of flight?.pending ?? []) addHidden(start);
    if (preload) {
      const current = flight ? null : this.motion;
      const settled = flight ? flight.target : current?.tween?.commit ? current.to : this.shown;
      addHidden(this.neighbour('next', settled));
      addHidden(this.neighbour('prev', settled));
    }

    return { crumpled, layers, marks, shades, shift: this.shift(), turning };
  }

  /** Current horizontal offset of the book in px, interpolated while turning */
  shift() {
    const width = this.size?.width ?? 0;
    let shift = this.layout.shiftOf(this.shown);
    const sheets = this.riffle ? this.riffle.sheets : this.motion ? [this.motion] : [];
    for (const current of sheets) {
      shift += (this.layout.shiftOf(current.to) - this.layout.shiftOf(current.from)) * this.progressOf(current);
    }
    return shift * width;
  }

  /**
   * Turn to a spread with animation. Several spreads away, every sheet in between turns, each
   * taking off before the previous one lands. Any interaction during that jumps to the end.
   */
  turnTo(page: number) {
    const target = this.layout.spreadOf(page)[0];
    const current = this.motion;
    // A released drag already set off this exact turn
    if ((current?.tween?.commit || current?.piece) && current.to === target) return;
    if (this.riffle?.target === target) return;
    this.settle();
    if (target === this.shown) return;
    const direction = target > this.shown ? 'next' : 'prev';
    // With a page torn out of the side turning, one sheet takes the book to the spread past the
    // page showing in its place. Anywhere else, the book is whole again before it turns.
    const neighbour = this.neighbour(direction);
    if (target !== neighbour) this.torn = null;
    const steps = !this.animated || target === neighbour ? [target] : this.layout.stepsBetween(this.shown, target);
    const next = this.animated ? this.createMotion(steps[0]!, 'bottom') : null;
    if (!next) {
      // No animation, but still a turn: listeners get the same events
      this.options.onFlipStart?.(target);
      this.torn = null;
      this.shown = target;
      this.options.onFlipEnd?.(target);
      this.changed();
      return;
    }
    this.options.onFlipStart?.(target);
    if (steps.length > 1) {
      // Sheets in a riffle are built from the plain layout: the torn page comes back first
      this.torn = null;
      return this.startRiffle(riffleSteps(steps, this.riffleMax));
    }
    this.motion = next;
    this.tweenTo(next, true, true);
  }

  /**
   * Turn towards a spread that keeps changing, as a slider is dragged. Where `turnTo` ends what is
   * in the air and starts again, this carries on from it: more sheets take off after the ones
   * turning, and when the target falls behind them they land first and the book turns back. However
   * far ahead the target is, only a few sheets go, so the book keeps up. One onFlipStart as it sets
   * off, one onFlipEnd where it comes to rest.
   */
  riffleTo(page: number) {
    if (!this.animated || !this.size) return this.turnTo(page);
    const target = this.layout.spreadOf(page)[0];
    const flight = this.riffle;
    if (!flight) {
      if (this.motion?.tween?.commit && this.motion.to === target) return;
      this.settle();
      if (target === this.shown) return;
      this.torn = null;
      this.options.onFlipStart?.(target);
      return this.startScrub(target);
    }
    flight.target = target;
    // The sheets in the air all go one way: any more have to go on from the last of them
    const last = flight.sheets.at(-1);
    const forward = last ? last.to > last.from : target > flight.at;
    const ahead = target !== flight.at && target > flight.at === forward;
    flight.pending = ahead ? riffleSteps(this.layout.stepsBetween(flight.at, target), this.riffleLimit) : [];
    flight.nextAt = Math.max(flight.nextAt, this.scheduler.now());
  }

  /** Move a tween forward in time; returns whether it has finished */
  private advanceTween(current: Motion, now: number) {
    const tween = current.tween;
    if (!tween || !this.size) return true;
    const linear = clamp((now - tween.startedAt) / tween.duration, 0, 1);
    // Ease in-out, with the landing stretched according to the paper
    const settled = 1 - (0.5 + Math.cos(Math.PI * linear) / 2) ** this.paper.landing;
    // Let go while moving: set off at the speed it had and slow down into place (a cubic that
    // starts at that slope and lands at rest), blended in as the speed grows
    const k = tween.launch;
    const carried = k * linear + (3 - 2 * k) * linear ** 2 + (k - 2) * linear ** 3;
    const blend = Math.min(k, 1);
    const eased = settled + (carried - settled) * blend;
    let y = tween.from.y + (tween.to.y - tween.from.y) * eased;
    // On a full turn the corner travels along an arc (lifting towards the inside of the page),
    // so the fold is slanted
    if (tween.arc) {
      const lift = this.size.width * this.paper.lift * current.lift * Math.sin(Math.PI * eased);
      // The nearer the grabbed point is to mid-height, the less it lifts: turning from the
      // middle keeps the fold close to vertical
      const half = this.size.height / 2;
      y += (lift * (half - current.rest.y)) / half;
    }
    current.p = constrain(
      { x: tween.from.x + (tween.to.x - tween.from.x) * eased, y },
      current.rest,
      this.size,
    );
    return linear >= 1;
  }

  /** A torn-out sheet is let go: a sheet drifts down, a ball is thrown */
  private letGo(current: Motion, piece: Piece, now: number) {
    const crumple = piece.crumple;
    const ball = !!crumple?.mesh && isBall(crumple);
    if (crumple?.mesh) piece.centroid = { ...crumple.centre };
    const { velocity } = piece;
    releasePiece(piece, now, this.size!);
    if (!ball) return;
    // Heavier for its size than a sheet: the air doesn't take the speed out of it
    piece.velocity = { ...velocity };
    throwPiece(piece, crumple, this.size!, current.side);
  }

  /** Move a torn-out sheet: after the finger while held, then falling. Returns whether it is gone */
  private advancePiece(current: Motion, piece: Piece, now: number, elapsed: number) {
    const size = this.size!;
    if (current.follow) {
      holdPiece(piece, current.follow, elapsed, size);
      if (this.crumple) {
        const crumple = (piece.crumple ??= createCrumple());
        shakeSheet(crumple, current.follow, now, size);
        pressCrumple(crumple, elapsed);
        // It gathers into the hand
        const gathered = smoothstep(crumple.amount);
        crumple.centre = {
          x: piece.centroid.x + (piece.anchor.x - piece.centroid.x) * gathered,
          y: piece.centroid.y + (piece.anchor.y - piece.centroid.y) * gathered,
        };
      }
      return false;
    }
    const crumple = piece.crumple;
    if (crumple && isBall(crumple)) {
      pressCrumple(crumple, elapsed, 90);
      return flyBall(piece, crumple, now, elapsed);
    }
    // Thin paper floats down for longer
    const flight = Math.max(this.duration * 1.4 * this.paper.landing, 700);
    const gone = fallPiece(piece, now, elapsed, size, flight);
    // Wrinkled but not a ball: it keeps the shape it was left in
    if (crumple?.mesh) return gone;
    // The fold springs partly open: the held point moves back towards where it lies flat
    current.p = {
      x: current.rest.x + (piece.grip.x - current.rest.x) * piece.fold,
      y: current.rest.y + (piece.grip.y - current.rest.y) * piece.fold,
    };
    return gone;
  }

  /**
   * Pulling a held sheet further than paper reaches tears it at the spine. Only when tearing is on,
   * while a finger (not a hovering mouse) holds the sheet, and only with the sheet well into its
   * turn: right at the start or the end, pulling past the edge of the book is just how people turn
   * pages.
   *
   * The tear goes as far as the pull does, and no further: holding still holds it there, and
   * easing off doesn't mend it. It gives way in small jerks rather than smoothly, each one letting
   * the sheet jump a little towards the finger, and starting the tear is the hardest part.
   */
  private strain(current: Motion) {
    const size = this.size;
    current.tension = 0;
    const held = this.holding(current);
    if (!this.tearable || !size || !current.follow || !held || current.start !== current.rest) return;
    // Board doesn't tear
    if (this.isHard(current)) return;
    // Judge "into its turn" by where the finger has the sheet heading, not where the sheet has got
    // to: it lags behind, and a quick drag off the edge would otherwise count as mid-turn
    const reach = constrain(current.follow, current.rest, size);
    const heading = clamp((reach.x - current.start.x) / (current.end.x - current.start.x), 0, 1);
    if (heading < 0.08 || heading > 0.92) return;
    const progress = this.progressOf(current);
    const beyond = Math.hypot(current.follow.x - reach.x, current.follow.y - reach.y) / size.width;
    // How far the pull goes past the slack, as a share of what it takes to tear right through
    const pull = (beyond - this.paper.tearSlack) / Math.max(this.paper.tearReach, 0.01);
    current.tension = smoothstep(pull * 2);
    current.stress = Math.max(current.stress, clamp(pull, 0, 1));
    const seed = current.front ?? current.to;
    const chunk = current.crack === 0 ? 0.1 : 0.03 + 0.05 * hash(seed + 41, Math.round(current.crack * 100));
    if (current.stress < 1 && current.stress - current.crack < chunk) return;
    current.crack = current.stress;
    current.jolt = 1;
    if (current.crack < 1) return;

    // Torn through. Its centre of mass, for how it hangs and falls
    current.piece = createPiece(current.p, { x: 0, y: 0 }, progress);
    const dx = current.rest.x - current.p.x;
    const dy = current.rest.y - current.p.y;
    const distance = Math.hypot(dx, dy) || 1;
    const n = { x: dx / distance, y: dy / distance };
    const mid = { x: (current.rest.x + current.p.x) / 2, y: (current.rest.y + current.p.y) / 2 };
    const sideOf = (q: Point) => (q.x - mid.x) * n.x + (q.y - mid.y) * n.y;
    const outline = this.outline(current);
    const flap = clipPolygon(outline, sideOf).map((q) => {
      const s = sideOf(q);
      return { x: q.x - 2 * s * n.x, y: q.y - 2 * s * n.y };
    });
    current.piece.centroid = centroidOf([clipPolygon(outline, (q) => -sideOf(q)), flap]) ?? { ...current.p };
    this.options.onFlipStart?.(current.to);
    this.options.onTear?.(current.to);
  }

  /**
   * A hard sheet: a rigid board hinged at the spine, turned in 3D. Its angle (0 flat where it
   * started, π flat on the other side) keeps the grabbed point under the finger as seen from above:
   * cos θ is how far the point is from the spine now, relative to where it lies flat. Past upright
   * the front faces away and the back shows. Each face darkens as it turns away from the viewer;
   * the board casts a soft shadow on the page beside it, and shows its thickness along the free edge.
   */
  /**
   * The torn edge of a sheet: loose fibres from the unprinted core of the paper, a little paler
   * than its surface
   */
  private rim() {
    return `color-mix(in srgb, ${this.paper.backColor} 45%, #fff)`;
  }

  /** How far a board has turned about the spine, and how it is seen */
  private boardOf(current: Motion) {
    const width = this.size!.width;
    const reach = current.rest.x - width;
    return {
      angle: Math.acos(clamp((current.p.x - width) / (reach || 1), -1, 1)),
      // Far enough that the board, coming towards the viewer, grows little: the view clips it
      perspective: width * 10,
      /** Turning towards the viewer: the right side of the spine rotates by −θ, the left by +θ */
      toward: current.side === 'right' ? -1 : 1,
    };
  }

  private hardSheet(
    current: Motion,
    add: (number: null | number, z: number, extra?: Partial<Layer>) => void,
    marks: Mark[],
    frontZ: number,
    flapZ: number,
    riders: Mark[] = [],
  ) {
    const { height, width } = this.size!;
    const { angle, perspective, toward } = this.boardOf(current);
    const frontX = current.side === 'right' ? width : 0;
    const backX = width - frontX;
    const deg = (radians: number) => `${(radians * 180) / Math.PI}deg`;
    /** The board's rotation, as a CSS transform for an element whose left edge is at `x` */
    const hinge = (x: number, rotation: number) =>
      `translate(${width - x}px, ${height / 2}px) perspective(${perspective}px) rotateY(${deg(rotation)}) ` +
      `translate(${x - width}px, ${-height / 2}px)`;
    const upright = angle < Math.PI / 2;
    const page = (x: number) =>
      polygon([
        { x, y: 0 },
        { x: x + width, y: 0 },
        { x: x + width, y: height },
        { x, y: height },
      ]);

    if (current.front !== null) {
      add(current.front, frontZ, { hidden: !upright, transform: hinge(frontX, toward * angle) });
    }
    // The back lies on the other side of the spine, rotated the other way by what is left to turn
    // (Board is opaque: nothing of the front shows through)
    add(current.back, flapZ + 1, {
      hidden: upright,
      key: current.back === null ? `blank-${current.to}` : undefined,
      transform: hinge(backX, -toward * (Math.PI - angle)),
      x: backX,
    });

    // Marks lying on the front face turn with it, under its shading, and go once it faces away
    if (upright) for (const rider of riders) marks.push({ ...rider, transform: hinge(0, toward * angle) });

    // Light from the viewer: a face gets darker as it turns edge-on
    const facing = upright ? 1 - Math.cos(angle) : 1 + Math.cos(angle);
    marks.push({
      clip: upright ? page(frontX) : page(backX),
      color: '#000',
      key: `board-shade-${current.to}`,
      opacity: 0.3 * facing,
      transform: upright ? hinge(0, toward * angle) : hinge(0, -toward * (Math.PI - angle)),
      // Within this sheet's own slots (fronts are 2 apart, flaps 3), so it never covers the next sheet
      z: upright ? frontZ + 1 : flapZ + 2,
    });

    // Its thickness: a strip along the free edge, hinged on it and turned a right angle back,
    // behind the board's face. Edge-on while the board lies flat; seen once it stands up
    const thick = Math.max(2, width * 0.008);
    const outer = current.side === 'right' ? 2 * width : 0;
    const inner = outer + toward * thick;
    marks.push({
      background: 'linear-gradient(rgba(0, 0, 0, 0.18), rgba(0, 0, 0, 0.3))',
      clip: polygon([
        { x: Math.min(outer, inner), y: 0 },
        { x: Math.max(outer, inner), y: 0 },
        { x: Math.max(outer, inner), y: height },
        { x: Math.min(outer, inner), y: height },
      ]),
      color: this.paper.backColor,
      key: `board-edge-${current.to}`,
      opacity: 1,
      transform: `${hinge(0, toward * angle)} translate(${outer}px, 0) rotateY(${deg((toward * Math.PI) / 2)}) translate(${-outer}px, 0)`,
      // Same slot as the shading, drawn after it: the strip lies outside the face anyway
      z: upright ? frontZ + 1 : flapZ + 2,
    });

    // Its shadow on the page it uncovers (or is about to cover): next to where its edge appears,
    // longest when the board stands at an angle, gone when it lies flat
    const lean = Math.sin(angle);
    if (lean > 0.01) {
      const edge = width + Math.cos(angle) * (current.side === 'right' ? width : -width);
      const away = edge >= width ? 1 : -1;
      // Only onto a page: past the cover there is nothing on that side to fall on
      if (current.under[away > 0 ? 'right' : 'left'] === null) return;
      const length = width * 0.35 * lean;
      const far = clamp(edge + away * length, 0, 2 * width);
      // A mark spans the whole book: the gradient's stops are placed in book px
      const dark = 'rgba(0, 0, 0, 0.28)';
      const clear = 'rgba(0, 0, 0, 0)';
      marks.push({
        background:
          away > 0
            ? `linear-gradient(to right, ${dark} ${edge}px, ${clear} ${far}px)`
            : `linear-gradient(to right, ${clear} ${far}px, ${dark} ${edge}px)`,
        clip: polygon([
          { x: Math.min(edge, far), y: 0 },
          { x: Math.max(edge, far), y: 0 },
          { x: Math.max(edge, far), y: height },
          { x: Math.min(edge, far), y: height },
        ]),
        color: 'transparent',
        key: `board-shadow-${current.to}`,
        opacity: lean,
        z: 1,
      });
    }
  }

  /**
   * The ragged strip a torn-out sheet leaves in the spine, and the shading along its torn edge.
   * `keep` clips them to part of the book (the part of a turning sheet still lying flat).
   */
  private stubMarks(stub: Stub, z: number, id: number | string, keep?: (q: Point) => number): Mark[] {
    const { height, width } = this.size!;
    const edge = stub.edge.map((q) => ({ x: q.x * width, y: q.y * height }));
    const shapes = [
      { color: this.paper.backColor, key: `stub-${id}`, shape: [{ x: width, y: 0 }, ...edge, { x: width, y: height }] },
      { color: 'rgba(0, 0, 0, 0.12)', key: `stub-edge-${id}`, shape: edgeBand(edge, width, stub.seed, width * 0.004, -1) },
    ];
    return shapes
      .map(({ color, key, shape }) => ({ clip: keep ? clipPolygon(shape, keep) : shape, color, key }))
      .filter(({ clip }) => clip.length >= 3)
      .map(({ clip, color, key }) => ({ clip: polygon(clip), color, key, opacity: 1, z }));
  }

  /** Book coordinates as a share of the page size (see Stub.edge) */
  private share(points: Point[]) {
    const { height, width } = this.size!;
    return points.map((q) => ({ x: q.x / width, y: q.y / height }));
  }

  /**
   * The spread one turn from `from` lands on. With a page torn out of the side that turns, what
   * turns is the page showing in its place, so the turn lands past that page; with nothing
   * showing there (the cover torn off, say), that side has nothing to turn.
   */
  neighbour(direction: 'next' | 'prev', from = this.shown): null | number {
    const layout = this.layout;
    // A sheet torn out and still falling: the book is already as it will be once it has gone
    const falling = this.motion?.piece ? this.motion : null;
    const torn = falling ? this.tornBy(falling) : this.torn;
    if (layout.double && torn?.spread === from && torn.side === (direction === 'next' ? 'right' : 'left')) {
      return torn.page === null ? null : layout[direction](torn.page);
    }
    return layout[direction](from);
  }

  /** Whether this sheet is board (see EngineOptions.hard) */
  isHard(current: Pick<Motion, 'back' | 'front'>) {
    const hard = this.hard;
    if (!hard) return false;
    return (current.front !== null && hard(current.front)) || (current.back !== null && hard(current.back));
  }

  /** Whether a finger (or a pressed mouse) is holding this sheet, as opposed to a hovering mouse */
  private holding(current: Motion) {
    return current.zone === PAGE_DRAG ? !!this.pageDrag?.direction : !!this.cornerDrag;
  }

  private changed() {
    this.options.onChange?.();
  }

  /**
   * @param grab what is held: a corner, or a point on the page (book coordinates, kept within this sheet)
   */
  private createMotion(to: number, grab: 'bottom' | 'top' | Point, from = this.shown): Motion | null {
    if (!this.size) return null;
    const { height, width } = this.size;
    const layout = this.layout;
    const forward = to > from;
    const fromSides = layout.sidesOf(from);
    const toSides = layout.sidesOf(to);
    let side: 'left' | 'right' = 'right';
    let front: null | number;
    let back: null | number = null;
    let under: Sides;
    let reversed = false;

    if (!layout.double) {
      // Single-page backward turn: the previous sheet unfolds back from the left
      reversed = !forward;
      front = forward ? from : to;
      under = { left: null, right: forward ? to : from };
    } else if (forward) {
      front = fromSides.right;
      back = toSides.left;
      under = { left: fromSides.left, right: toSides.right };
    } else {
      side = 'left';
      front = fromSides.left;
      back = toSides.right;
      under = { left: toSides.left, right: fromSides.right };
    }

    // Turning from a spread with a page torn out. The torn page only comes back once a turn has
    // completed (see `finish`), never during one:
    // - turning the other side, the torn page stays missing under the turning sheet;
    // - turning the torn side itself, what lifts is the page showing in its place, on to the
    //   spread past it (`to` is that spread, see `neighbour`), so what lies under it is that
    //   spread's page.
    // Lifting a corner and putting it back down changes nothing.
    const torn = this.torn;
    if (torn && torn.spread === from && layout.double) {
      if (side !== torn.side) under[torn.side] = torn.page;
      else front = torn.page;
    }

    const edge = side === 'right' ? width * 2 : 0;
    // Held too close to the spine, a tiny finger movement would flip the whole sheet, so treat it
    // as at least 0.35 page widths away
    const reach = width * 0.35;
    const rest =
      typeof grab === 'string'
        ? { x: edge, y: grab === 'bottom' ? height : 0 }
        : {
            x:
              side === 'right'
                ? clamp(grab.x, width + reach, edge)
                : clamp(grab.x, edge, width - reach),
            y: clamp(grab.y, 0, height),
          };
    const flipped = { x: width * 2 - rest.x, y: rest.y };
    const start = reversed ? flipped : rest;
    return {
      back,
      crack: 0,
      end: reversed ? rest : flipped,
      jolt: 0,
      follow: null,
      from,
      front,
      lift: 1,
      p: { ...start },
      piece: null,
      rest,
      side,
      start,
      stress: 0,
      tension: 0,
      to,
      tween: null,
      under,
      zone: null,
    };
  }

  /**
   * The sheet's outline in book coordinates: the page rectangle, or once torn out, with the ragged
   * tear in place of its spine edge
   */
  private outline(current: Motion): Point[] {
    const { height, width } = this.size!;
    const frontX = current.side === 'right' ? width : 0;
    if (current.piece) {
      const tear = this.tearLine(current);
      return current.side === 'right'
        ? [{ x: frontX + width, y: 0 }, { x: frontX + width, y: height }, ...[...tear].reverse()]
        : [{ x: frontX, y: 0 }, ...tear, { x: frontX, y: height }];
    }
    // Corners going round from the top end of the spine
    const outerX = current.side === 'right' ? frontX + width : frontX;
    const spineTop = { x: width, y: 0 };
    const outerTop = { x: outerX, y: 0 };
    const outerBottom = { x: outerX, y: height };
    const spineBottom = { x: width, y: height };
    return [spineTop, outerTop, outerBottom, spineBottom];
  }

  private readonly tearLines = new WeakMap<Motion, Point[]>();

  /** The line this sheet tears along (see `tearLine`); worked out once per sheet */
  private tearLine(current: Motion): Point[] {
    let line = this.tearLines.get(current);
    if (!line) {
      line = tearLine(current.front ?? current.to, this.size!, current.side, current.rest.y > this.size!.height / 2);
      this.tearLines.set(current, line);
    }
    return line;
  }

  /** The finger's speed towards the turn as it lets go (px/ms; negative coming back, 0 if it had stopped) */
  private towards(drag: { lastAt: number; velocity: number }, sign: number, now: number) {
    return now - drag.lastAt > RELEASE.window ? 0 : drag.velocity * sign;
  }

  /**
   * Whether a sheet let go turns (see RELEASE). Judged by where the finger has taken it, not where
   * the sheet has got to: that follows with a lag, and is furthest behind on a quick drag.
   */
  private releasedToTurn(current: Motion, towards: number) {
    const width = this.size?.width ?? 0;
    const flick = Math.max((RELEASE.flick * width) / 1000, RELEASE.flickFloor);
    const still = Math.max((RELEASE.still * width) / 1000, RELEASE.stillFloor);
    // A quick flick decides by itself, either way
    if (towards > flick) return true;
    if (towards < -flick) return false;
    // Where the finger has the sheet heading, as far as paper reaches: pulled far off the page (as
    // to tear it), the finger is well past where the sheet can go
    const at = current.follow && this.size ? constrain(current.follow, current.rest, this.size) : current.p;
    const progress = clamp((at.x - current.start.x) / (current.end.x - current.start.x), 0, 1);
    const share = towards > still ? RELEASE.pushing : towards < -still ? RELEASE.pulling : RELEASE.resting;
    // Single-page forward turns can only be dragged to the left edge of the view, half the way
    const reach = !this.layout.double && current.start === current.rest ? 0.5 : 1;
    return progress > share * reach;
  }

  /**
   * The book once a sheet torn out has gone: the page on its back went with it, and what lay under
   * the sheet shows there instead. In single-page mode that side is out of view.
   */
  private tornBy(current: Motion): Torn {
    const other = current.side === 'right' ? 'left' : 'right';
    return {
      page: current.under[other],
      side: other,
      spread: current.to,
      stubs: [
        // Torn out one after another: the strips left before stay
        ...(this.torn?.spread === current.from ? this.torn.stubs : []),
        { edge: this.share(this.tearLine(current)), seed: current.front ?? current.to, side: current.side },
      ],
    };
  }

  private finish() {
    const current = this.motion;
    if (!current) return;
    this.scheduler.cancel(this.frame);
    this.motion = null;
    this.cornerDrag = null;
    if (current.tween?.commit || current.piece) {
      this.shown = current.to;
      // A torn-out sheet took the page on its back away with it: what lay under the sheet shows
      // there instead. In single-page mode that side is out of view.
      this.torn = current.piece ? this.tornBy(current) : null;
      this.options.onFlipEnd?.(current.to);
    }
    this.changed();
  }

  /** Pointer position mapped to where the grabbed point should go */
  private pointerTarget(input: PointerInput, current: Motion): Point {
    const width = this.size?.width ?? 0;
    const point = this.toBook(input.x, input.y);
    // Single-page backward turn: the fold, not the corner, follows the finger, so the sheet
    // unrolls from the left edge all the way
    if (current.start !== current.rest) point.x = 2 * point.x - 2 * width;
    return point;
  }

  private progressOf(current: Motion) {
    if (current.piece) return current.piece.progress;
    return clamp((current.p.x - current.start.x) / (current.end.x - current.start.x), 0, 1);
  }

  private release(commit: boolean): null | number {
    const current = this.motion;
    this.cornerDrag = null;
    if (current?.piece) {
      // Let go of a torn-out sheet: it falls away. The turn was already reported when it tore.
      if (current.follow && this.size) this.letGo(current, current.piece, this.scheduler.now());
      current.follow = null;
      return null;
    }
    if (!current || current.tween) return null;
    const travelled = Math.abs(current.p.x - current.start.x);
    this.tweenTo(current, commit, commit && travelled < (this.size?.width ?? 0) * 0.5);
    if (!commit) return null;
    this.options.onFlipStart?.(current.to);
    return current.to;
  }

  private run() {
    this.scheduler.cancel(this.frame);
    this.lastFrameAt = this.scheduler.now();
    this.frame = this.scheduler.request((now) => this.step(now));
    this.changed();
  }

  /** Riffle rate: each extra sheet has to redraw two clipped images; phones drop frames sooner */
  private get riffleLimit() {
    return this.layout.double ? 4 : 3;
  }

  private startFollow(corner: Corner, input: PointerInput) {
    if (this.motion?.follow && this.motion.zone === corner.key) return true;
    this.settle();
    const target = this.neighbour(corner.direction);
    const created = target === null ? null : this.createMotion(target, corner.corner);
    if (!created) return false;
    created.zone = corner.key;
    this.motion = created;
    created.follow = this.pointerTarget(input, created);
    this.run();
    return true;
  }

  /**
   * Most sheets a riffle turns: as many as fit in RIFFLE_TIME with each at its shortest. Shorter
   * jumps turn every sheet in between, as before; longer ones skip some (see riffleSteps)
   */
  private get riffleMax() {
    return Math.floor(1 + this.riffleLimit * (RIFFLE_TIME / RIFFLE_SHEET_TIME - 1));
  }

  private startRiffle(steps: number[]) {
    const limit = this.riffleLimit;
    // 1.6 s at most in total: more sheets turn faster each, but not under 220 ms or it stops
    // reading as turning
    const duration = clamp(RIFFLE_TIME / (1 + (steps.length - 1) / limit), RIFFLE_SHEET_TIME, this.duration);
    this.riffle = {
      at: this.shown,
      duration,
      gap: duration / limit,
      launched: 0,
      nextAt: this.scheduler.now(),
      pending: steps,
      sheets: [],
      target: steps.at(-1)!,
    };
    this.run();
  }

  private startScrub(target: number) {
    const duration = Math.min(this.duration, SCRUB_SHEET_TIME);
    this.riffle = {
      at: this.shown,
      duration,
      gap: duration / this.riffleLimit,
      launched: 0,
      nextAt: this.scheduler.now(),
      pending: riffleSteps(this.layout.stepsBetween(this.shown, target), this.riffleLimit),
      sheets: [],
      target,
    };
    this.run();
  }

  private step(now: number) {
    if (this.riffle) return this.stepRiffle(now);
    const current = this.motion;
    if (!current || !this.size) return;
    const elapsed = Math.max(now - this.lastFrameAt, 0);
    if (current.piece) {
      // Held by nothing (the release was lost, or the drag was cut short): let it fall
      if (current.follow && !this.holding(current)) {
        current.follow = null;
        this.letGo(current, current.piece, now);
      }
      if (this.advancePiece(current, current.piece, now, elapsed)) return this.finish();
    } else if (current.tween) {
      // A crack that did not go all the way closes up as the sheet falls back
      current.crack = Math.max(0, current.crack - elapsed / 150);
      current.stress = current.crack;
      current.tension = 0;
      if (this.advanceTween(current, now)) return this.finish();
    } else if (current.follow) {
      // Follow the pointer with a little lag; it reads as paper
      const ratio = 1 - Math.exp(-elapsed / this.paper.followLag);
      const target = {
        x: current.p.x + (current.follow.x - current.p.x) * ratio,
        y: current.p.y + (current.follow.y - current.p.y) * ratio,
      };
      const bound = constrain(target, current.rest, this.size);
      // The binding flexes under the pull, and as it tears the sheet comes loose towards the finger,
      // jumping a little each time the crack advances. The crack itself is often hidden under the
      // flap, so this is what shows the pull is doing something.
      current.jolt *= Math.exp(-elapsed / 60);
      const give = this.size.width * (0.012 * current.tension + 0.07 * current.crack + 0.015 * current.jolt);
      const over = Math.hypot(target.x - bound.x, target.y - bound.y);
      const share = over > 0 ? Math.min(1, give / over) : 0;
      current.p = { x: bound.x + (target.x - bound.x) * share, y: bound.y + (target.y - bound.y) * share };
      this.strain(current);
    }
    this.lastFrameAt = now;
    this.frame = this.scheduler.request((time) => this.step(time));
    this.changed();
  }

  private stepRiffle(now: number) {
    const flight = this.riffle;
    if (!flight) return;
    while (flight.pending.length > 0 && flight.sheets.length < this.riffleLimit && now >= flight.nextAt) {
      const to = flight.pending.shift()!;
      const sheet = this.createMotion(to, 'bottom', flight.at);
      flight.at = to;
      flight.nextAt += flight.gap;
      if (!sheet) continue;
      sheet.lift = 1 - 0.14 * (flight.launched++ % 3);
      sheet.tween = {
        arc: true,
        commit: true,
        duration: flight.duration,
        from: { ...sheet.p },
        launch: 0,
        startedAt: now,
        to: sheet.end,
      };
      flight.sheets.push(sheet);
    }
    for (const sheet of flight.sheets) this.advanceTween(sheet, now);
    // First up, first down: a landed sheet becomes the flat spread
    while (flight.sheets[0] && now - flight.sheets[0].tween!.startedAt >= flight.duration) {
      this.shown = flight.sheets.shift()!.to;
    }
    if (flight.sheets.length === 0 && flight.pending.length === 0) {
      this.riffle = null;
      // The target fell behind the sheets while they were turning (see riffleTo): now turn back
      if (flight.at !== flight.target) {
        this.shown = flight.at;
        this.startScrub(flight.target);
        this.changed();
        return;
      }
      this.shown = flight.target;
      this.options.onFlipEnd?.(flight.target);
      this.changed();
      return;
    }
    this.lastFrameAt = now;
    this.frame = this.scheduler.request((time) => this.step(time));
    this.changed();
  }

  /** Screen coordinates to book coordinates (two-page-wide book, shift removed) */
  private toBook(x: number, y: number): Point {
    const point = this.options.locate?.(x, y) ?? { x, y };
    return { x: point.x - this.shift(), y: point.y };
  }

  private tweenTo(current: Motion, commit: boolean, arc: boolean) {
    const target = commit ? current.end : current.start;
    const distance = Math.hypot(target.x - current.p.x, target.y - current.p.y);
    const full = (this.size?.width ?? 1) * 2;
    // A board swings over at its own speed, whatever the paper inside
    let duration = Math.max(this.duration * (this.isHard(current) ? 1 : this.paper.pace) * Math.min(distance / full, 1), 180);
    // The sheet's own speed towards where it is going (px/ms), as it is let go: it closes in on the
    // finger at (finger - sheet) / lag (see step)
    let speed = 0;
    if (current.follow && distance > 1) {
      const pull = { x: current.follow.x - current.p.x, y: current.follow.y - current.p.y };
      speed = Math.max(0, (pull.x * (target.x - current.p.x) + pull.y * (target.y - current.p.y)) / distance / this.paper.followLag);
      // Thrown faster than it would go: get there sooner, without stopping to start again
      if (speed > 0) duration = clamp((1.5 * distance) / speed, 180, duration);
    }
    current.follow = null;
    current.tween = {
      arc,
      commit,
      duration,
      from: { ...current.p },
      // At most 3: beyond that the cubic would overshoot and come back
      launch: distance > 1 ? Math.min((speed * duration) / distance, 3) : 0,
      startedAt: this.scheduler.now(),
      to: target,
    };
    this.run();
  }
}
