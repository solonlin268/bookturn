/**
 * How the paper looks and feels. Every value that depends on "what kind of paper this is" lives
 * here, so a new stock is just another set of numbers.
 */
export interface Paper {
  /** Colour of the back of a sheet that has nothing printed on it */
  backColor: string;
  /** Shadow cast by the folded flap: blur radius (fraction of page width) and opacity */
  dropBlur: number;
  dropOpacity: number;
  /** Shading across the folded flap, from the fold line outwards */
  flapShade: string;
  /** Time constant (ms) for following the pointer: higher feels softer and lazier */
  followLag: number;
  /** Opacity of the mirrored front showing through a blank back (single-page mode) */
  ghost: number;
  /** How long the landing tail is (1 = symmetric ease-in-out): thin paper floats down */
  landing: number;
  /** How high the corner arcs on a full turn (fraction of page width): softer paper folds at a steeper angle */
  lift: number;
  /** How long a turn takes, as a multiple of `duration`: thin paper drifts over, card snaps */
  pace: number;
  /** Shadow on the page being revealed, along the fold: gradient, width (fraction of fold depth) and cap (fraction of page width) */
  revealShade: string;
  revealWidth: number;
  revealWidthMax: number;
  /** Opacity of the other side's ink showing through a printed back (double-page mode) */
  showThrough: number;
  /**
   * Tearing (the `tearable` option): how far the finger can pull beyond where the paper reaches
   * before the sheet starts to tear at the spine (fraction of page width)
   */
  tearSlack: number;
  /** Tearing: how much further past the slack the pull has to go to tear right through (fraction of page width) */
  tearReach: number;
}

/** Thin, soft, matte newsprint: ink shows through, the sheet lags behind the finger and floats down */
export const newspaper: Paper = {
  backColor: '#efede6',
  dropBlur: 0.045,
  dropOpacity: 0.22,
  flapShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.16), rgba(0, 0, 0, 0.06) 18%, rgba(0, 0, 0, 0.02) 50%, rgba(0, 0, 0, 0.06) 100%)',
  followLag: 120,
  ghost: 0.28,
  landing: 1.8,
  lift: 0.5,
  pace: 1.2,
  revealShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.08) 40%, rgba(0, 0, 0, 0))',
  revealWidth: 0.8,
  revealWidthMax: 0.34,
  showThrough: 0.12,
  tearReach: 0.45,
  tearSlack: 0.04,
};

/** Uncoated book paper, a little cream: the middle of everything */
export const book: Paper = {
  backColor: '#f7f3e8',
  dropBlur: 0.032,
  dropOpacity: 0.3,
  flapShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.22), rgba(0, 0, 0, 0.07) 15%, rgba(255, 255, 255, 0.1) 34%, rgba(255, 255, 255, 0) 58%, rgba(0, 0, 0, 0.05) 100%)',
  followLag: 85,
  ghost: 0.12,
  landing: 1.4,
  lift: 0.38,
  pace: 1,
  revealShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.26), rgba(0, 0, 0, 0.09) 34%, rgba(0, 0, 0, 0))',
  revealWidth: 0.65,
  revealWidthMax: 0.28,
  showThrough: 0.045,
  tearReach: 0.6,
  tearSlack: 0.06,
};

/** Coated magazine stock: stiffer and quicker, a glossy highlight along the fold, no show-through */
export const magazine: Paper = {
  backColor: '#fafafa',
  dropBlur: 0.024,
  dropOpacity: 0.4,
  flapShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.28), rgba(0, 0, 0, 0.04) 10%, rgba(255, 255, 255, 0.5) 22%, rgba(255, 255, 255, 0.12) 36%, rgba(255, 255, 255, 0) 55%, rgba(0, 0, 0, 0.08) 100%)',
  followLag: 60,
  ghost: 0.05,
  landing: 1.15,
  lift: 0.28,
  pace: 0.9,
  revealShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.34), rgba(0, 0, 0, 0.12) 28%, rgba(0, 0, 0, 0))',
  revealWidth: 0.55,
  revealWidthMax: 0.24,
  showThrough: 0.015,
  tearReach: 0.7,
  tearSlack: 0.08,
};

/** Thick card (postcards, children's books, menus): barely bends, snaps over, hard to tear */
export const cardstock: Paper = {
  backColor: '#fbfaf6',
  dropBlur: 0.018,
  dropOpacity: 0.48,
  flapShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.12) 8%, rgba(0, 0, 0, 0.05) 30%, rgba(0, 0, 0, 0.1) 100%)',
  followLag: 35,
  ghost: 0,
  landing: 0.85,
  lift: 0.1,
  pace: 0.7,
  revealShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.38), rgba(0, 0, 0, 0.14) 22%, rgba(0, 0, 0, 0))',
  revealWidth: 0.45,
  revealWidthMax: 0.2,
  showThrough: 0,
  tearReach: 0.75,
  tearSlack: 0.1,
};

/** Bible paper (onionskin): almost see-through, drifts behind the finger, sinks slowly, tears at a touch */
export const bible: Paper = {
  backColor: '#f3efe2',
  dropBlur: 0.05,
  dropOpacity: 0.15,
  flapShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.12), rgba(0, 0, 0, 0.04) 20%, rgba(0, 0, 0, 0) 60%, rgba(0, 0, 0, 0.04) 100%)',
  followLag: 170,
  ghost: 0.42,
  landing: 2.4,
  lift: 0.62,
  pace: 1.45,
  revealShade:
    'linear-gradient(to right, rgba(0, 0, 0, 0.14), rgba(0, 0, 0, 0.06) 45%, rgba(0, 0, 0, 0))',
  revealWidth: 0.9,
  revealWidthMax: 0.38,
  showThrough: 0.22,
  tearReach: 0.35,
  tearSlack: 0.02,
};

export const papers = { bible, book, cardstock, magazine, newspaper } as const;
export type PaperName = keyof typeof papers;

/** A preset name, a full custom paper, or a preset with some values overridden */
export type PaperOption = (Partial<Paper> & { base?: PaperName }) | PaperName;

/** Unknown preset names (from untyped sources such as HTML attributes) fall back to newspaper */
export function resolvePaper(option: PaperOption = 'newspaper'): Paper {
  const preset = (name: unknown) => (Object.hasOwn(papers, name as string) ? papers[name as PaperName] : newspaper);
  if (typeof option === 'string') return preset(option);
  const { base, ...overrides } = option;
  // A value left undefined (`{ pace: fast ? 0.7 : undefined }`) keeps the preset's, rather than
  // wiping it out and turning every turn into NaN
  const defined = Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined));
  return { ...preset(base ?? 'newspaper'), ...defined };
}
