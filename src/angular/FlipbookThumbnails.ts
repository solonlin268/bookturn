import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, NgZone, untracked } from '@angular/core';

import type { Flipbook as Book } from '../dom/flipbook';
import type { Thumbnails, ThumbnailsOptions } from '../dom/thumbnails';
import type { Flipbook } from './Flipbook';

import { createThumbnails } from '../dom/thumbnails';

/**
 * Angular wrapper around `createThumbnails` (bookturn/dom): a strip of page thumbnails linked to a
 * `<bookturn-flipbook>`, placed anywhere. It renders nothing until the book is there.
 *
 * ```html
 * <bookturn-flipbook #book [pages]="pages" />
 * <bookturn-thumbnails [book]="book" />
 * ```
 */
@Component({
  selector: 'bookturn-thumbnails',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.height]': "orientation() === 'vertical' ? '100%' : null", style: 'display: block' },
  template: '',
})
export class FlipbookThumbnails {
  /** The `<bookturn-flipbook>` (its template reference), or a Flipbook from createFlipbook */
  readonly book = input.required<Book | Flipbook | null | undefined>();
  /** Accessible name of the strip. Default 'Pages' */
  readonly label = input<string>();
  /** Default 'horizontal' */
  readonly orientation = input<'horizontal' | 'vertical'>();
  /** A thumbnail of your own: an image URL, an element, or null for the page number */
  readonly renderThumbnail = input<ThumbnailsOptions['renderThumbnail']>();
  /** Height of a thumbnail in CSS pixels. Default 96 */
  readonly size = input<number>();

  private strip: Thumbnails | null = null;

  constructor() {
    const root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const zone = inject(NgZone);
    const linked = computed(() => {
      const book = this.book();
      if (!book) return null;
      return 'subscribe' in book ? book : book.book();
    });
    const options = computed<ThumbnailsOptions>(() => ({
      label: this.label(),
      orientation: this.orientation(),
      renderThumbnail: this.renderThumbnail(),
      size: this.size(),
    }));
    // Not on the server. Options first: a strip just made has them already
    afterRenderEffect(() => {
      const given = options();
      untracked(() => zone.runOutsideAngular(() => this.strip?.setOptions(given)));
    });
    afterRenderEffect((onCleanup) => {
      const book = linked();
      if (!book) return;
      untracked(() => zone.runOutsideAngular(() => (this.strip = createThumbnails(root, book, options()))));
      onCleanup(() => this.unlink());
    });
    inject(DestroyRef).onDestroy(() => this.unlink());
  }

  private unlink() {
    this.strip?.destroy();
    this.strip = null;
  }
}
