import { describe, expect, it } from 'vitest';

import type { Scheduler } from '../src/core/engine';

import { FlipEngine, riffleSteps } from '../src/core/engine';
import { createLayout } from '../src/core/layout';
import { bible } from '../src/core/paper';

/** Frames are driven by hand so tests run instantly and deterministically */
function manualScheduler() {
  let time = 0;
  let queued: ((now: number) => void) | null = null;
  const scheduler: Scheduler = {
    cancel: () => (queued = null),
    now: () => time,
    request: (callback) => {
      queued = callback;
      return 1;
    },
  };
  return {
    scheduler,
    /** Advance time, running a frame every 16 ms */
    tick(ms: number) {
      const end = time + ms;
      while (time < end) {
        time = Math.min(time + 16, end);
        const callback = queued;
        queued = null;
        callback?.(time);
      }
    },
  };
}

function setup(double = true, total = 12, tearable = false) {
  const clock = manualScheduler();
  const events: string[] = [];
  const engine = new FlipEngine({
    layout: createLayout({ double, total }),
    locate: (x, y) => ({ x, y }),
    onFlipEnd: (start) => events.push(`end ${start}`),
    onFlipStart: (start) => events.push(`start ${start}`),
    onTear: (start) => events.push(`tear ${start}`),
    scheduler: clock.scheduler,
    size: { height: 140, width: 100 },
    tearable,
  });
  return { clock, engine, events };
}

describe('FlipEngine', () => {
  it('turns one spread with animation', () => {
    const { clock, engine, events } = setup();
    engine.turnTo(2);
    expect(engine.busy).toBe(true);
    clock.tick(100);
    const scene = engine.scene();
    // The cover is folding: its front is clipped and its back (page 2) is on the flap
    expect(scene.layers.find((layer) => layer.number === 1)?.clip).toMatch(/^polygon/);
    expect(scene.layers.find((layer) => layer.number === 2)?.transform).toMatch(/^matrix/);
    expect(scene.shades).toHaveLength(1);
    clock.tick(1000);
    expect(engine.busy).toBe(false);
    expect(engine.shown).toBe(2);
    expect(events).toEqual(['start 2', 'end 2']);
  });

  it('riffles through several spreads and lands on the target', () => {
    const { clock, engine, events } = setup();
    engine.turnTo(10);
    // Five sheets, 175 ms apart: by 400 ms several are in the air together
    clock.tick(400);
    expect(engine.riffle?.sheets.length).toBeGreaterThan(1);
    clock.tick(3000);
    expect(engine.shown).toBe(10);
    expect(events).toEqual(['start 10', 'end 10']);
  });

  it('follows a target that moves on: sheets in the air carry on, and the book ends there', () => {
    const { clock, engine, events } = setup(true, 60);
    engine.riffleTo(4);
    clock.tick(100);
    const first = engine.riffle!.sheets[0];
    engine.riffleTo(40);
    // Not cut short, and never far behind
    expect(engine.riffle!.sheets[0]).toBe(first);
    expect(engine.riffle!.pending.length).toBeLessThanOrEqual(4);
    clock.tick(1000);
    expect(engine.shown).toBe(40);
    expect(engine.busy).toBe(false);
    expect(events).toEqual(['start 4', 'end 40']);
  });

  it('follows a target that turns back: the sheets land, then the book turns the other way', () => {
    for (const double of [true, false]) {
      const { clock, engine, events } = setup(double, 60);
      engine.jump(20);
      engine.riffleTo(30);
      clock.tick(120);
      engine.riffleTo(10);
      let most = engine.shown;
      let shown = engine.shown;
      let turnedBack = false;
      while (engine.busy) {
        clock.tick(16);
        if (engine.shown < shown) turnedBack = true;
        // Once back, never on again
        else if (turnedBack) expect(engine.shown).toBe(shown);
        shown = engine.shown;
        most = Math.max(most, shown);
      }
      expect(most).toBeGreaterThan(20);
      expect(engine.shown).toBe(10);
      expect(events).toEqual(['start 30', 'end 10']);
    }
  });

  it('ends a followed riffle at its latest target when something else interrupts', () => {
    const { clock, engine } = setup(true, 60);
    engine.riffleTo(20);
    clock.tick(100);
    engine.riffleTo(2);
    engine.settle();
    expect(engine.shown).toBe(2);
  });

  it('riffles a long jump in a bounded number of sheets and time', () => {
    for (const double of [true, false]) {
      const { clock, engine, events } = setup(double, 3000);
      engine.turnTo(3000);
      const planned = engine.riffle!.pending.length;
      // As many sheets as fit in 1.6 s at 220 ms each, not one per spread
      expect(planned).toBe(double ? 26 : 19);
      // Every page of a sheet still to launch is mounted hidden: bounded too
      expect(engine.scene(true).layers.length).toBeLessThanOrEqual(4 * planned);
      let most = 0;
      // About 1.6 s, plus a little as launches wait for whole frames; not the minute and a half
      // that one sheet per spread would take
      for (let time = 0; time < 2000 && engine.busy; time += 16) {
        clock.tick(16);
        most = Math.max(most, engine.riffle?.sheets.length ?? 0);
      }
      expect(engine.busy).toBe(false);
      expect(most).toBeLessThanOrEqual(double ? 4 : 3);
      expect(engine.shown).toBe(3000);
      expect(events).toEqual(['start 3000', 'end 3000']);
    }
  });

  it('picks the sheets of a long riffle evenly, ending on the target', () => {
    const steps = Array.from({ length: 100 }, (_, index) => index + 2);
    const picked = riffleSteps(steps, 10);
    expect(picked).toHaveLength(10);
    expect(picked.at(-1)).toBe(101);
    expect(picked).toEqual([...picked].sort((a, b) => a - b));
    expect(new Set(picked).size).toBe(10);
    expect(riffleSteps([4, 6, 8], 10)).toEqual([4, 6, 8]);
  });

  it('keeps every sheet of a riffle that fits in its time', () => {
    const { engine } = setup(true, 60);
    engine.turnTo(52);
    // 26 spreads on the way: each one turns, as in a short book
    expect(engine.riffle!.pending).toEqual(createLayout({ double: true, total: 60 }).stepsBetween(1, 52));
  });

  it('turns without animation when animation is off, still reporting the turn', () => {
    const { engine, events } = setup();
    engine.configure({ animated: false });
    engine.turnTo(4);
    expect(engine.shown).toBe(4);
    expect(engine.busy).toBe(false);
    expect(events).toEqual(['start 4', 'end 4']);
  });

  it('reads a page drag against where the pages land when it starts mid-turn', () => {
    const { clock, engine } = setup();
    // The cover (book shifted half a page left) is turning to 2–3 (no shift)
    engine.turnTo(2);
    clock.tick(300);
    // Press on the right page just right of the spine, in final screen coordinates, and drag left
    engine.pressPage({ mouse: false, x: 115, y: 70 }, 85);
    engine.movePage({ mouse: false, x: 95, y: 70 });
    expect(engine.shown).toBe(2);
    expect(engine.draggingPage).toBe(true);
    expect(engine.motion?.to).toBe(4);
  });

  it('turns when a corner is tapped', () => {
    const { clock, engine } = setup();
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    // The cover sits alone on the right, so the book is shifted half a page left
    const point = { mouse: false, x: 195 - 50, y: 135 };
    expect(engine.pressCorner(corner, point)).toBe(true);
    expect(engine.releaseCorner(point)).toBe(2);
    clock.tick(1000);
    expect(engine.shown).toBe(2);
  });

  it('puts a corner back when released without moving far', () => {
    const { clock, engine } = setup();
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 145, y: 135 });
    clock.tick(20);
    engine.moveCorner(corner, { mouse: false, x: 120, y: 130 });
    clock.tick(500);
    expect(engine.releaseCorner({ mouse: false, x: 120, y: 130 })).toBeNull();
    clock.tick(1000);
    expect(engine.shown).toBe(1);
    expect(engine.busy).toBe(false);
  });

  it('turns from a drag on the page past the spine', () => {
    const { clock, engine } = setup();
    engine.jump(2);
    engine.pressPage({ mouse: false, x: 170, y: 70 }, 30);
    for (let x = 160; x >= 20; x -= 20) {
      clock.tick(20);
      engine.movePage({ mouse: false, x, y: 70 });
    }
    clock.tick(800);
    expect(engine.releasePage({ mouse: false, x: 20, y: 70 })).toBe(4);
    clock.tick(1000);
    expect(engine.shown).toBe(4);
  });

  it('ignores a drag in the direction the held side cannot turn', () => {
    const { engine } = setup();
    engine.jump(2);
    // Holding the right page and dragging right
    engine.pressPage({ mouse: false, x: 150, y: 70 }, 50);
    engine.movePage({ mouse: false, x: 190, y: 70 });
    expect(engine.busy).toBe(false);
    expect(engine.releasePage({ mouse: false, x: 190, y: 70 })).toBeNull();
  });

  it('single-page mode turns either way from a drag anywhere on the page', () => {
    const drag = (from: number, to: number) => {
      const { clock, engine } = setup(false);
      engine.jump(4);
      // The one page on show lies from x 100 to 200
      engine.pressPage({ mouse: false, x: from, y: 70 }, 200 - from);
      for (let step = 1; step <= 8; step += 1) {
        clock.tick(20);
        engine.movePage({ mouse: false, x: from + ((to - from) * step) / 8, y: 70 });
      }
      const target = engine.releasePage({ mouse: false, x: to, y: 70 });
      clock.tick(1500);
      return { shown: engine.shown, target };
    };
    // Forward from the half by the spine, back from the half by the fore-edge
    expect(drag(120, 20)).toEqual({ shown: 5, target: 5 });
    expect(drag(180, 280)).toEqual({ shown: 3, target: 3 });
  });

  it('single-page mode: pulling back past the start takes the turn back, either way', () => {
    for (const way of [-1, 1]) {
      const { clock, engine, events } = setup(false);
      engine.jump(4);
      engine.pressPage({ mouse: false, x: 150, y: 70 }, 50);
      for (const dx of [20, 50, 80, 50, 20, 0, -20, -50, -80]) {
        clock.tick(40);
        engine.movePage({ mouse: false, x: 150 + dx * way, y: 70 });
      }
      clock.tick(200);
      expect(engine.releasePage({ mouse: false, x: 150 - 80 * way, y: 70 })).toBeNull();
      clock.tick(1500);
      expect(engine.shown).toBe(4);
      expect(events).toEqual([]);
    }
  });

  it('does not offer corners past either end', () => {
    const { engine } = setup();
    expect(engine.corners().map((corner) => corner.direction)).not.toContain('prev');
    engine.jump(12);
    expect(engine.corners().map((corner) => corner.direction)).not.toContain('next');
  });

  it('single-page mode turns back by unfolding from the left', () => {
    const { clock, engine } = setup(false, 3);
    engine.jump(2);
    engine.turnTo(1);
    clock.tick(100);
    const front = engine.motion!;
    expect(front.start).not.toBe(front.rest);
    clock.tick(1000);
    expect(engine.shown).toBe(1);
  });
});

describe('show-through', () => {
  it('fades in as the sheet lifts and out as it lands, strongest in mid-air', () => {
    const { clock, engine } = setup();
    engine.jump(2);
    engine.turnTo(4);
    const shares: number[] = [];
    while (engine.busy) {
      clock.tick(16);
      const back = engine.scene().layers.find((layer) => layer.number === 4 && layer.ghost === 3);
      if (back && !back.hidden) shares.push(back.ghostShare!);
    }
    expect(shares.length).toBeGreaterThan(10);
    // Never a jump: from next to nothing, up to full, back down to next to nothing
    expect(shares[0]).toBeLessThan(0.3);
    expect(Math.max(...shares)).toBe(1);
    expect(shares.at(-1)).toBeLessThan(0.3);
    for (let index = 1; index < shares.length; index++) {
      expect(Math.abs(shares[index]! - shares[index - 1]!)).toBeLessThan(0.3);
    }
  });
});

describe('letting go of a dragged sheet', () => {
  /**
   * Spread 2–3, pages 100 wide: the bottom-right corner turns from x = 200 to x = 0, so x = 100
   * (the spine) is half the turn. Drags at `speed` px/ms in 16 ms steps to each x in turn.
   */
  function drag(path: number[], speed: number) {
    const { clock, engine } = setup();
    engine.jump(2);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    let x = 195;
    engine.pressCorner(corner, { mouse: false, x, y: 135 });
    for (const to of path) {
      while (Math.abs(to - x) > 0.01) {
        clock.tick(16);
        x += Math.sign(to - x) * Math.min(speed * 16, Math.abs(to - x));
        engine.moveCorner(corner, { mouse: false, x, y: 135 });
      }
    }
    return { clock, engine, x };
  }
  const slow = 0.125;

  it('turns when let go still pushing on, a third of the way over', () => {
    const { engine, x } = drag([115], slow);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBe(4);
  });

  it('judges by the finger, not the sheet lagging behind it', () => {
    // Past the spine as it lets go, still moving; the sheet hasn't caught up yet
    const { engine, x } = drag([90], 0.2);
    expect(engine.motion!.p.x).toBeGreaterThan(100);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBe(4);
  });

  it('falls back when let go held still short of the spine', () => {
    const { clock, engine, x } = drag([115], slow);
    clock.tick(200);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBeNull();
  });

  it('falls back when let go coming back, even past the spine', () => {
    const { engine, x } = drag([60, 80], slow);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBeNull();
  });

  it('judges a pull far off the page by where the paper can go', () => {
    // Pulled far down and off the left of the book, then coming back: the finger is all the way
    // over, but the sheet, held to the spine, is not most of the way, so it falls back
    const { clock, engine, x } = drag([150], slow);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    for (let step = 1; step <= 60; step++) {
      clock.tick(16);
      engine.moveCorner(corner, { mouse: false, x: x + (-50 - x) * (step / 60), y: 135 + (600 - 135) * (step / 60) });
    }
    for (let to = -50; to <= -40; to += 2) {
      clock.tick(16);
      engine.moveCorner(corner, { mouse: false, x: to, y: 600 });
    }
    expect(engine.releaseCorner({ mouse: false, x: -40, y: 600 })).toBeNull();
  });

  it('turns on a quick flick from anywhere', () => {
    const { engine, x } = drag([170], 0.8);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBe(4);
  });

  it('puts the sheet back on a quick flick back, however far over it was', () => {
    // Most of the way over (x = 40 of 200 → 0), then thrown back
    const { engine, x } = drag([40, 60], 0.8);
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBeNull();
  });

  it('takes a flick by page widths: what flicks a small book only nudges a big one', () => {
    // 0.18 px/ms, a short way in: a flick for pages 100 wide, not for pages 400 wide
    const small = drag([170], 0.18);
    expect(small.engine.releaseCorner({ mouse: false, x: small.x, y: 135 })).toBe(4);
    const { clock, engine } = setup();
    engine.configure({ size: { height: 560, width: 400 } });
    engine.jump(2);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    let x = 790;
    engine.pressCorner(corner, { mouse: false, x, y: 540 });
    while (x > 720) {
      clock.tick(16);
      x -= 0.18 * 16;
      engine.moveCorner(corner, { mouse: false, x, y: 540 });
    }
    expect(engine.releaseCorner({ mouse: false, x, y: 540 })).toBeNull();
  });

  it('carries on at the speed it was let go, rather than stopping to start again', () => {
    const { clock, engine, x } = drag([90], 0.6);
    const before = engine.motion!.p.x;
    clock.tick(16);
    const moving = before - engine.motion!.p.x;
    expect(engine.releaseCorner({ mouse: false, x, y: 135 })).toBe(4);
    const at = engine.motion!.p.x;
    clock.tick(16);
    // The first frame after letting go moves on about as far as the last one before it
    expect(at - engine.motion!.p.x).toBeGreaterThan(moving * 0.6);
  });
});

describe('dragging the page back past where it started', () => {
  it('lets the lifted sheet down instead of snapping it flat', () => {
    const { clock, engine } = setup();
    engine.jump(2);
    engine.pressPage({ mouse: false, x: 170, y: 70 }, 30);
    let x = 170;
    for (; x > 110; x -= 6) {
      clock.tick(16);
      engine.movePage({ mouse: false, x, y: 70 });
    }
    for (; x < 185; x += 12) {
      clock.tick(16);
      engine.movePage({ mouse: false, x, y: 70 });
    }
    // Still lifted, on its way down
    expect(engine.motion?.tween?.commit).toBe(false);
    expect(engine.motion!.p.x).toBeLessThan(engine.motion!.start.x);
    clock.tick(1000);
    expect(engine.motion).toBeNull();
    expect(engine.shown).toBe(2);
  });
});

describe('tearing', () => {
  /**
   * Spread 2–3 (no shift; pages 100 × 140, spine at x = 100). Hold the bottom-right corner, bring it
   * to the spine (half turned), then pull straight down, far past where the paper reaches.
   */
  function pull(tearable: boolean, options: { mouse?: boolean; press?: boolean; to?: { x: number; y: number } } = {}) {
    const context = setup(true, 12, tearable);
    const { clock, engine } = context;
    engine.jump(2);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    const mouse = options.mouse ?? false;
    if (options.press === false) engine.hoverCorner(corner, { mouse: true, x: 195, y: 135 });
    else engine.pressCorner(corner, { mouse, x: 195, y: 135 });
    clock.tick(20);
    engine.moveCorner(corner, { mouse, x: 100, y: 140 });
    clock.tick(500);
    const to = options.to ?? { x: 100, y: 400 };
    engine.moveCorner(corner, { mouse, ...to });
    clock.tick(1500);
    return { ...context, corner };
  }

  it('does nothing unless turned on', () => {
    const { engine, events } = pull(false);
    expect(engine.motion?.piece).toBeNull();
    expect(events).toEqual([]);
  });

  /** Hold the bottom-right corner of 2–3 and bring it to the spine (half turned) */
  function hold() {
    const context = setup(true, 12, true);
    const { clock, engine } = context;
    engine.jump(2);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 195, y: 135 });
    engine.moveCorner(corner, { mouse: false, x: 100, y: 140 });
    clock.tick(500);
    return { ...context, corner };
  }

  it('tears as far as it is pulled, then out, and counts it as a turn', () => {
    const { clock, corner, engine, events } = hold();
    // Pulled down past where the paper reaches: torn partway along the spine
    engine.moveCorner(corner, { mouse: false, x: 100, y: 195 });
    clock.tick(300);
    const partway = engine.motion!.crack;
    expect(partway).toBeGreaterThan(0.2);
    expect(partway).toBeLessThan(1);
    expect(engine.scene().marks.some((mark) => mark.key.startsWith('crack'))).toBe(true);
    // Holding still doesn't tear it any further, and easing off doesn't mend it
    clock.tick(3000);
    expect(engine.motion!.crack).toBe(partway);
    engine.moveCorner(corner, { mouse: false, x: 100, y: 175 });
    clock.tick(300);
    expect(engine.motion!.crack).toBe(partway);
    expect(engine.motion!.piece).toBeNull();
    expect(events).toEqual([]);

    // Further: out it comes
    engine.moveCorner(corner, { mouse: false, x: 100, y: 260 });
    clock.tick(100);
    expect(engine.motion!.piece).not.toBeNull();
    expect(events).toEqual(['start 4', 'tear 4']);
    // The piece follows the finger and carries its pages along
    const pages = engine.scene().layers.filter((layer) => layer.number === 3 || layer.number === 4);
    expect(pages.every((layer) => layer.transform?.startsWith('matrix'))).toBe(true);

    // Let go: it falls away and the turn ends
    expect(engine.releaseCorner({ mouse: false, x: 100, y: 260 })).toBeNull();
    clock.tick(2500);
    expect(engine.busy).toBe(false);
    expect(engine.shown).toBe(4);
    expect(events).toEqual(['start 4', 'tear 4', 'end 4']);
    // Page 4 went with the sheet: page 2, which was under it, shows on the left
    expect(engine.torn).toMatchObject({ page: 2, side: 'left', spread: 4 });
    expect(engine.scene().layers.map((layer) => layer.number)).toEqual([2, 5]);
  });

  it('closes a crack that did not go all the way', () => {
    const { clock, corner, engine } = hold();
    engine.moveCorner(corner, { mouse: false, x: 100, y: 195 });
    clock.tick(300);
    engine.moveCorner(corner, { mouse: false, x: 160, y: 140 });
    engine.releaseCorner({ mouse: false, x: 160, y: 140 });
    clock.tick(1000);
    expect(engine.shown).toBe(2);
    expect(engine.torn).toBeNull();
    expect(engine.scene().marks).toEqual([]);
  });

  it('does not crack from a pull within the slack', () => {
    const { clock, corner, engine, events } = hold();
    // Just past where the corner reaches, by less than the paper gives
    engine.moveCorner(corner, { mouse: false, x: 100, y: 145 });
    clock.tick(3000);
    expect(engine.motion!.crack).toBe(0);
    expect(events).toEqual([]);
  });

  it('a torn-out sheet springs partly open and drifts off as it falls', () => {
    const { clock, engine } = pull(true);
    const piece = engine.motion!.piece!;
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(400);
    expect(piece.fold).toBeLessThan(1);
    expect(piece.depth).toBeGreaterThan(0);
    expect(piece.opacity).toBeGreaterThan(0.5);
  });

  describe('crumpling', () => {
    /** Tear the sheet out, then swing it from side to side: `strokes` times, `gap` ms each */
    function shake(strokes: number, { crumple = true, gap = 100 } = {}) {
      const context = setup(true, 12, true);
      const { clock, engine } = context;
      engine.configure({ crumple: crumple && 'fine' });
      engine.jump(2);
      const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
      engine.pressCorner(corner, { mouse: false, x: 195, y: 135 });
      engine.moveCorner(corner, { mouse: false, x: 100, y: 140 });
      clock.tick(500);
      engine.moveCorner(corner, { mouse: false, x: 100, y: 260 });
      clock.tick(1000);
      let x = 100;
      for (let stroke = 0; stroke < strokes; stroke++) {
        const from = x;
        x = stroke % 2 ? 100 : 140;
        for (let step = 1; step <= 5; step++) {
          engine.moveCorner(corner, { mouse: false, x: from + ((x - from) * step) / 5, y: 260 });
          clock.tick(gap / 5);
        }
      }
      return { ...context, corner, x };
    }

    it('crumples a torn-out sheet a little more with each stroke', () => {
      const some = shake(4).engine.motion!.piece!.crumple!;
      const more = shake(7).engine.motion!.piece!.crumple!;
      expect(some.target).toBeGreaterThan(0);
      expect(more.target).toBeGreaterThan(some.target);
      const { engine } = shake(7);
      const scene = engine.scene();
      expect(scene.crumpled).toMatchObject({ back: 4, front: 3 });
      expect(scene.crumpled!.facets.length).toBeGreaterThan(90);
      expect(JSON.stringify(scene.crumpled)).not.toMatch(/NaN|Infinity|null/);
      // Its facets stand in for the two pages, which stay in the book's layers but out of sight
      for (const page of [3, 4]) expect(scene.layers.find((layer) => layer.number === page)?.hidden).toBe(true);
    });

    it('does not crumple from being carried about slowly, or when turned off', () => {
      expect(shake(8, { gap: 700 }).engine.scene().crumpled).toBeNull();
      expect(shake(8, { crumple: false }).engine.scene().crumpled).toBeNull();
    });

    it('starts from the shape the sheet was torn in, without a jump', () => {
      const { engine } = shake(0);
      const piece = engine.motion!.piece!;
      const before = engine.scene().layers.find((layer) => layer.number === 4)!.transform!;
      piece.crumple!.amount = piece.crumple!.target = 0.005;
      const numbers = (transform: string) => transform.match(/-?[\d.]+/g)!.map(Number);
      const [a, b, c, d] = numbers(before);
      // The facets of the flap lie as the flap did: same scale and direction
      const flap = engine.scene().crumpled!.facets.filter((facet) => facet.face === 'back');
      expect(flap.length).toBeGreaterThan(0);
      const near = flap.filter((facet) => {
        const m = facet.matrix;
        // The back is drawn mirrored within its facet
        return Math.hypot(m[0]! + a!, m[1]! + b!, m[2]! - c!, m[3]! - d!) < 0.12;
      });
      expect(near.length / flap.length).toBeGreaterThan(0.9);
    });

    it('is thrown when let go, and the turn ends once it is gone', () => {
      const { clock, engine, events, x } = shake(7);
      const piece = engine.motion!.piece!;
      engine.releaseCorner({ mouse: false, x, y: 260 });
      const from = piece.at;
      clock.tick(600);
      expect(piece.crumple!.amount).toBeGreaterThan(0.95);
      expect(Math.hypot(piece.at.x - from.x, piece.at.y - from.y)).toBeGreaterThan(10);
      clock.tick(1500);
      expect(engine.scene().crumpled).toBeNull();
      expect(engine.shown).toBe(4);
      expect(events).toEqual(['start 4', 'tear 4', 'end 4']);
      expect(engine.torn).toMatchObject({ page: 2, side: 'left', spread: 4 });
    });

    it('drifts down as a wrinkled sheet when shaken only a little', () => {
      const { clock, engine, x } = shake(4);
      const crumple = engine.motion!.piece!.crumple!;
      expect(crumple.target).toBeLessThan(0.45);
      engine.releaseCorner({ mouse: false, x, y: 260 });
      clock.tick(300);
      expect(crumple.amount).toBeLessThan(0.45);
      expect(engine.scene().crumpled).not.toBeNull();
      clock.tick(3000);
      expect(engine.shown).toBe(4);
      expect(engine.scene().crumpled).toBeNull();
    });
  });

  it('does not tear from a hovering mouse', () => {
    const { engine, events } = pull(true, { press: false });
    expect(engine.motion?.piece ?? null).toBeNull();
    expect(events).toEqual([]);
  });

  it('does not tear when pulled past the edge at the end of a turn', () => {
    const { engine, events } = pull(true, { to: { x: -300, y: 140 } });
    expect(engine.motion?.piece).toBeNull();
    expect(events).toEqual([]);
  });

  it('brings the torn page back on the next turn forward', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(1500);
    engine.turnTo(6);
    clock.tick(100);
    // Still missing while the next sheet turns over it
    expect(engine.motion!.under.left).toBe(2);
    clock.tick(1000);
    expect(engine.shown).toBe(6);
    expect(engine.torn).toBeNull();
    expect(engine.scene().layers.map((layer) => layer.number)).toEqual([6, 7]);
  });

  it('turns from the book as it is once torn, while the torn-out sheet is still falling', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(50);
    expect(engine.motion?.piece).toBeTruthy();
    // 2 | 5 showing: back turns page 2, onto the cover, not on to 2–3 with 3 and 4 back again
    expect(engine.neighbour('prev', 4)).toBe(1);
    expect(engine.neighbour('next', 4)).toBe(6);
    engine.turnTo(1);
    clock.tick(1500);
    expect(engine.shown).toBe(1);
  });

  it('keeps the torn page missing when its side is only lifted and put back', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(2500);
    const corner = engine.corners().find((item) => item.key === 'prev-bottom')!;
    engine.hoverCorner(corner, { mouse: true, x: 5, y: 135 });
    clock.tick(300);
    engine.leaveCorner();
    clock.tick(1000);
    expect(engine.shown).toBe(4);
    expect(engine.torn).toMatchObject({ page: 2, side: 'left', spread: 4 });
    expect(engine.scene().layers.map((layer) => layer.number)).toEqual([2, 5]);
  });

  it('turns the next page with a new drag while a sheet torn out by a page drag is still falling', () => {
    const { clock, engine } = setup(true, 12, true);
    engine.jump(2);
    engine.pressPage({ mouse: false, x: 195, y: 135 }, 5);
    for (let x = 185; x >= 100; x -= 15) {
      engine.movePage({ mouse: false, x, y: 135 });
      clock.tick(30);
    }
    clock.tick(500);
    engine.movePage({ mouse: false, x: 100, y: 400 });
    clock.tick(200);
    expect(engine.motion!.piece).not.toBeNull();
    engine.releasePage({ mouse: false, x: 100, y: 400 });
    clock.tick(100);
    // Still falling: swipe again on the right page
    engine.pressPage({ mouse: false, x: 190, y: 70 }, 10);
    engine.movePage({ mouse: false, x: 170, y: 70 });
    expect(engine.shown).toBe(4);
    expect(engine.draggingPage).toBe(true);
    expect(engine.motion!.to).toBe(6);
  });

  it('turns the torn side back past the page showing in its place', () => {
    // 4 torn out on the way to 4–5: page 2 shows on the left, so turning back takes the sheet
    // 1|2 over, and lands on the cover, not on 2–3
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    // Long enough for the torn-out sheet to land, however slowly the paper falls
    clock.tick(2500);
    expect(engine.neighbour('prev')).toBe(1);
    expect(engine.neighbour('next')).toBe(6);
    engine.turnTo(1);
    expect(engine.motion!.front).toBe(2);
    expect(engine.motion!.back).toBe(1);
    expect(engine.motion!.under).toEqual({ left: null, right: 5 });
    clock.tick(300);
    expect(engine.scene().layers.map((layer) => layer.number)).not.toContain(4);
    clock.tick(1000);
    // Turned: the book is whole again
    expect(engine.shown).toBe(1);
    expect(engine.torn).toBeNull();
    expect(engine.scene().layers.map((layer) => layer.number)).toEqual([1]);
  });

  it('makes the book whole before turning anywhere else', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(1500);
    // Asked for 2–3 itself (by the app, say): the torn page comes back, then the book turns there
    engine.turnTo(2);
    expect(engine.torn).toBeNull();
    expect(engine.motion!.front).toBe(4);
    clock.tick(1500);
    expect(engine.shown).toBe(2);
    expect(engine.scene().layers.map((layer) => layer.number)).toEqual([2, 3]);
  });

  it('leaves the ragged strip in the spine until the book has turned again', () => {
    const stubs = (engine: FlipEngine) => engine.scene().marks.filter((mark) => /^stub-\d+$/.test(mark.key)).length;
    for (const target of [6, 1]) {
      const { clock, engine } = pull(true);
      engine.releaseCorner({ mouse: false, x: 100, y: 400 });
      clock.tick(3000);
      // The sheet has fallen away; what tore stays in the spine
      expect(engine.busy).toBe(false);
      expect(stubs(engine)).toBe(1);
      clock.tick(5000);
      expect(stubs(engine)).toBe(1);
      // Through the next turn, either way
      engine.turnTo(target);
      clock.tick(250);
      expect(stubs(engine)).toBeGreaterThan(0);
      // Turned: whole again
      clock.tick(1500);
      expect(engine.shown).toBe(target);
      expect(stubs(engine)).toBe(0);
    }
  });

  it('keeps every strip when sheets are torn out one after another, the earlier on top', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(3000);
    expect(engine.shown).toBe(4);
    // Tear out the next sheet too, the same way
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 195, y: 135 });
    clock.tick(20);
    engine.moveCorner(corner, { mouse: false, x: 100, y: 140 });
    clock.tick(500);
    engine.moveCorner(corner, { mouse: false, x: 100, y: 400 });
    clock.tick(1500);
    expect(engine.motion!.piece).not.toBeNull();
    // While the second sheet is torn and flies: the first strip stays, over the new one
    const marks = engine.scene().marks;
    const first = marks.find((mark) => mark.key === 'stub-0')!;
    const fresh = marks.find((mark) => mark.key === 'stub-new')!;
    expect(first).toBeDefined();
    expect(first.z).toBeGreaterThan(fresh.z);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(3000);
    // Both strips stay until the book turns again; the first (from the higher sheet) on top
    expect(engine.shown).toBe(6);
    expect(engine.torn!.stubs).toHaveLength(2);
    const lying = engine.scene().marks.filter((mark) => /^stub-\d+$/.test(mark.key)).map((mark) => mark.key);
    expect(lying).toEqual(['stub-1', 'stub-0']);
  });

  it('keeps the strip in the spine when the book is resized', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(3000);
    engine.configure({ size: { height: 280, width: 200 } });
    const clip = engine.scene().marks.find((mark) => mark.key === 'stub-0')!.clip;
    const xs = [...clip.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((match) => Number(match[1]));
    const ys = [...clip.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((match) => Number(match[2]));
    // A narrow strip along the new spine, the new page's height
    for (const x of xs) expect(Math.abs(x - 200)).toBeLessThan(30);
    expect(Math.max(...ys)).toBe(280);
  });

  it('turns paper at the pace of the paper, and a board at its own', () => {
    const { engine } = setup(true, 12);
    engine.configure({ hard: (page) => page === 1 || page === 12, paper: bible });
    engine.turnTo(2);
    expect(engine.motion!.tween!.duration).toBe(700);
    engine.jump(2);
    engine.turnTo(4);
    expect(engine.motion!.tween!.duration).toBeCloseTo(700 * bible.pace);
  });

  it('lets the back board carry the strip, never leaving it over the empty side', () => {
    // 12 pages: tear out 9–10 on the way to 10–11, then turn the hard back cover (11–12)
    const context = setup(true, 12, true);
    const { clock, engine } = context;
    engine.configure({ hard: (page) => page === 1 || page === 12 });
    engine.jump(8);
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 195, y: 135 });
    clock.tick(20);
    engine.moveCorner(corner, { mouse: false, x: 100, y: 140 });
    clock.tick(500);
    engine.moveCorner(corner, { mouse: false, x: 100, y: 400 });
    clock.tick(1500);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(3000);
    expect(engine.shown).toBe(10);
    expect(engine.torn!.stubs).toHaveLength(1);
    engine.turnTo(12);
    clock.tick(150);
    // Board still upright: the strip turns with it, on its face
    let stub = engine.scene().marks.filter((mark) => mark.key === 'stub-0');
    expect(stub).toHaveLength(1);
    expect(stub[0]!.transform).toMatch(/rotateY/);
    clock.tick(400);
    // Board past upright: its face is away, and nothing is left on the empty right
    stub = engine.scene().marks.filter((mark) => mark.key === 'stub-0');
    expect(stub).toHaveLength(0);
    clock.tick(2000);
    expect(engine.shown).toBe(12);
  });

  it('keeps the torn page missing if turning back is let go before it lands', () => {
    const { clock, engine } = pull(true);
    engine.releaseCorner({ mouse: false, x: 100, y: 400 });
    clock.tick(2500);
    const corner = engine.corners().find((item) => item.key === 'prev-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 5, y: 135 });
    engine.moveCorner(corner, { mouse: false, x: 40, y: 120 });
    clock.tick(300);
    expect(engine.scene().layers.map((layer) => layer.number)).not.toContain(4);
    engine.releaseCorner({ mouse: false, x: 40, y: 120 });
    clock.tick(1500);
    expect(engine.shown).toBe(4);
    expect(engine.torn).toMatchObject({ page: 2, side: 'left', spread: 4 });
  });
});

describe('hard covers', () => {
  const hard = (page: number) => page === 1 || page === 12;
  const rotation = (transform: string | undefined) => Number(/rotateY\((-?[\d.e-]+)deg\)/.exec(transform ?? '')?.[1]);

  it('turns a cover as a rigid board: rotated, never clipped or folded, front then back', () => {
    const { clock, engine, events } = setup();
    engine.configure({ hard });
    engine.turnTo(2);
    clock.tick(150);
    let scene = engine.scene();
    const front = scene.layers.find((layer) => layer.number === 1)!;
    const back = scene.layers.find((layer) => layer.number === 2)!;
    expect(front.clip).toBeUndefined();
    expect(front.transform).toMatch(/perspective\(.+rotateY/);
    // Lifting towards the viewer off the right of the spine: a negative rotation, under 90°
    expect(rotation(front.transform)).toBeLessThan(0);
    expect(rotation(front.transform)).toBeGreaterThan(-90);
    expect(front.hidden).toBe(false);
    expect(back.hidden).toBe(true);
    // No paper fold: no fold shading, but the board's own shading, edge and shadow
    expect(scene.shades).toHaveLength(0);
    expect(scene.marks.map((mark) => mark.key.replace(/-\d+$/, ''))).toEqual(['board-shade', 'board-edge', 'board-shadow']);

    clock.tick(450);
    scene = engine.scene();
    const over = scene.layers.find((layer) => layer.number === 2)!;
    expect(scene.layers.find((layer) => layer.number === 1)!.hidden).toBe(true);
    expect(over.hidden).toBe(false);
    // Coming down on the left: the back rotates the other way, by what is left to turn
    expect(rotation(over.transform)).toBeGreaterThan(0);
    expect(over.ghost).toBeUndefined();
    // Left of the spine there is no page yet (the cover was alone): no shadow over nothing
    expect(scene.marks.map((mark) => mark.key.replace(/-\d+$/, ''))).toEqual(['board-shade', 'board-edge']);

    clock.tick(1000);
    expect(engine.shown).toBe(2);
    expect(events).toEqual(['start 2', 'end 2']);
    expect(engine.scene().marks).toHaveLength(0);
  });

  it('keeps the inner pages paper', () => {
    const { clock, engine } = setup();
    engine.configure({ hard });
    engine.jump(2);
    engine.turnTo(4);
    clock.tick(150);
    expect(engine.scene().layers.find((layer) => layer.number === 3)?.clip).toMatch(/^polygon/);
  });

  it('turns the back cover too', () => {
    const { clock, engine } = setup();
    engine.configure({ hard });
    engine.jump(10);
    engine.turnTo(12);
    clock.tick(150);
    expect(engine.scene().layers.find((layer) => layer.number === 11)?.transform).toMatch(/rotateY/);
  });

  it('follows the finger: the board edge stays under it', () => {
    const { clock, engine } = setup();
    engine.configure({ hard });
    engine.pressPage({ mouse: false, x: 195, y: 70 }, 5);
    for (const x of [185, 175, 160, 150]) {
      engine.movePage({ mouse: false, x, y: 70 });
      clock.tick(30);
    }
    clock.tick(500);
    const angle = rotation(engine.scene().layers.find((layer) => layer.number === 1)!.transform);
    // Grabbed 95 from the spine, now 50: cos θ = 50 / 95, θ ≈ 58° (a little less: paper can't
    // quite reach where the finger is, see `constrain`)
    expect(Math.abs(Math.abs(angle) - (Math.acos(50 / 95) * 180) / Math.PI)).toBeLessThan(3);
  });

  it('does not tear', () => {
    const { clock, engine, events } = setup(true, 12, true);
    engine.configure({ hard });
    const corner = engine.corners().find((item) => item.key === 'next-bottom')!;
    engine.pressCorner(corner, { mouse: false, x: 195, y: 135 });
    for (let x = 180; x >= 100; x -= 10) {
      engine.moveCorner(corner, { mouse: false, x, y: 135 });
      clock.tick(30);
    }
    engine.moveCorner(corner, { mouse: false, x: 100, y: 400 });
    clock.tick(1500);
    expect(engine.motion?.crack ?? 0).toBe(0);
    expect(engine.motion?.piece ?? null).toBeNull();
    expect(events).not.toContain('tear 2');
  });

  it('keeps the shading and edge of a board under the sheets above it in a riffle', () => {
    const { clock, engine } = setup();
    engine.configure({ hard });
    engine.jump(2);
    engine.turnTo(12);
    for (let t = 0; t < 30; t++) {
      clock.tick(40);
      const scene = engine.scene();
      const taken = new Set(scene.layers.filter((layer) => !layer.hidden).map((layer) => layer.z));
      for (const mark of scene.marks.filter((item) => item.key.startsWith('board-'))) {
        expect(taken.has(mark.z)).toBe(false);
      }
    }
  });

  it('lets a sheet in the air finish before paper becomes board', () => {
    const { clock, engine } = setup();
    engine.turnTo(2);
    clock.tick(150);
    expect(engine.busy).toBe(true);
    engine.configure({ hard });
    expect(engine.busy).toBe(false);
    expect(engine.shown).toBe(2);
  });
});
