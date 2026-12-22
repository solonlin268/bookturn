import { Flipbook } from './Flipbook';
import { FlipbookThumbnails } from './FlipbookThumbnails';
import {
  FlipbookControlsTemplate,
  FlipbookNextTemplate,
  FlipbookPageTemplate,
  FlipbookPrevTemplate,
  FlipbookSliderThumbTemplate,
  FlipbookSliderTipTemplate,
} from './templates';

/** Everything a template can use, for a component's `imports` */
export const FLIPBOOK_IMPORTS = [
  Flipbook,
  FlipbookThumbnails,
  FlipbookPageTemplate,
  FlipbookPrevTemplate,
  FlipbookNextTemplate,
  FlipbookSliderThumbTemplate,
  FlipbookSliderTipTemplate,
  FlipbookControlsTemplate,
] as const;

export { Flipbook, FlipbookThumbnails };
export {
  FlipbookControlsTemplate,
  FlipbookNextTemplate,
  FlipbookPageTemplate,
  FlipbookPrevTemplate,
  FlipbookSliderThumbTemplate,
  FlipbookSliderTipTemplate,
};
export type { FlipbookControls } from './Flipbook';
export type {
  FlipbookButtonContext,
  FlipbookControlsContext,
  FlipbookPageContext,
  FlipbookSliderTipContext,
} from './templates';
export type { Spread } from '../core/layout';
export type { PaperOption } from '../core/paper';
export type { Bookmark, FlipbookState, PageSource } from '../dom/flipbook';
export type { ThumbnailsOptions } from '../dom/thumbnails';
