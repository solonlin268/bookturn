import type { OnChanges, SimpleChanges } from '@angular/core';

import { Directive, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';

import type { Spread } from '../core/layout';
import type { FlipbookControls } from './Flipbook';

export interface FlipbookPageContext {
  /** The page number, 1-based */
  $implicit: number;
  /** The book is zoomed in */
  zoomed: boolean;
}

/** `<ng-template bookturnPage let-page let-zoomed="zoomed">`: draws a page instead of an image */
@Directive({ selector: 'ng-template[bookturnPage]' })
export class FlipbookPageTemplate {
  readonly template = inject<TemplateRef<FlipbookPageContext>>(TemplateRef);
  static ngTemplateContextGuard(_: FlipbookPageTemplate, context: unknown): context is FlipbookPageContext {
    return true;
  }
}

export interface FlipbookButtonContext {
  /** The book can't go further that way */
  disabled: boolean;
}

/** `<ng-template bookturnPrev>`: what the built-in "back" button shows (with `navButtons`), instead of its chevron */
@Directive({ selector: 'ng-template[bookturnPrev]' })
export class FlipbookPrevTemplate {
  readonly template = inject<TemplateRef<FlipbookButtonContext>>(TemplateRef);
  static ngTemplateContextGuard(_: FlipbookPrevTemplate, context: unknown): context is FlipbookButtonContext {
    return true;
  }
}

/** `<ng-template bookturnNext>`: what the built-in "on" button shows (with `navButtons`), instead of its chevron */
@Directive({ selector: 'ng-template[bookturnNext]' })
export class FlipbookNextTemplate {
  readonly template = inject<TemplateRef<FlipbookButtonContext>>(TemplateRef);
  static ngTemplateContextGuard(_: FlipbookNextTemplate, context: unknown): context is FlipbookButtonContext {
    return true;
  }
}

/** `<ng-template bookturnSliderThumb>`: what the slider's thumb shows (with `slider`), instead of its dot */
@Directive({ selector: 'ng-template[bookturnSliderThumb]' })
export class FlipbookSliderThumbTemplate {
  readonly template = inject<TemplateRef<object>>(TemplateRef);
}

export interface FlipbookSliderTipContext {
  /** The spread the thumb is at */
  $implicit: Spread;
  /** The text shown otherwise (`spreadLabel`) */
  label: string;
  total: number;
}

/** `<ng-template bookturnSliderTip let-spread let-label="label">`: what shows beside the slider's thumb while it is dragged */
@Directive({ selector: 'ng-template[bookturnSliderTip]' })
export class FlipbookSliderTipTemplate {
  readonly template = inject<TemplateRef<FlipbookSliderTipContext>>(TemplateRef);
  static ngTemplateContextGuard(_: FlipbookSliderTipTemplate, context: unknown): context is FlipbookSliderTipContext {
    return true;
  }
}

export interface FlipbookControlsContext {
  /** The book's state and actions */
  $implicit: FlipbookControls;
}

/** `<ng-template bookturnControls let-book>`: controls laid over the book, given its state and actions */
@Directive({ selector: 'ng-template[bookturnControls]' })
export class FlipbookControlsTemplate {
  readonly template = inject<TemplateRef<FlipbookControlsContext>>(TemplateRef);
  static ngTemplateContextGuard(_: FlipbookControlsTemplate, context: unknown): context is FlipbookControlsContext {
    return true;
  }
}

/**
 * Renders a template here, or into an element elsewhere (`to`), such as a page the book made. The
 * view belongs to this place for change detection and cleanup; only its nodes are moved. Not exported.
 */
@Directive({ selector: 'ng-container[bookturnPortal]' })
export class Portal implements OnChanges {
  readonly bookturnPortal = input.required<TemplateRef<any>>();
  readonly context = input<object>({});
  /** Fixed for the portal's life */
  readonly to = input<HTMLElement>();
  private readonly container = inject(ViewContainerRef);
  /** One object for the view's life: its properties change, so bindings see the new values */
  private readonly given: Record<string, unknown> = {};

  ngOnChanges(changes: SimpleChanges) {
    Object.assign(this.given, this.context());
    if (!changes['bookturnPortal']) return;
    this.container.clear();
    const view = this.container.createEmbeddedView(this.bookturnPortal(), this.given);
    this.to()?.append(...(view.rootNodes as Node[]));
  }
}
