import type { CSSProperties, RefObject } from 'react';

import { createElement, useEffect, useRef } from 'react';

import type { Flipbook as Book } from '../dom/flipbook';
import type { Thumbnails, ThumbnailsOptions } from '../dom/thumbnails';
import type { FlipbookControls } from './Flipbook';

import { createThumbnails } from '../dom/thumbnails';

export interface FlipbookThumbnailsProps extends ThumbnailsOptions {
  /**
   * The book: the ref given to `<Flipbook ref>` (or what it holds), or a Flipbook from
   * createFlipbook
   */
  book: Book | FlipbookControls | null | RefObject<FlipbookControls | null> | undefined;
  className?: string;
  style?: CSSProperties;
}

function resolve(book: FlipbookThumbnailsProps['book']): Book | null {
  if (!book) return null;
  if ('subscribe' in book) return book;
  if ('current' in book) return book.current?.book ?? null;
  return book.book;
}

/**
 * React wrapper around `createThumbnails` (bookturn/dom): a strip of page thumbnails linked to a
 * `<Flipbook>`, placed anywhere.
 *
 * ```ts
 * const book = useRef<FlipbookControls>(null);
 * <Flipbook ref={book} pages={pages} />
 * <FlipbookThumbnails book={book} />
 * ```
 */
export function FlipbookThumbnails(props: FlipbookThumbnailsProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const strip = useRef<{ book: Book; thumbnails: Thumbnails } | null>(null);
  const latest = useRef(props);
  latest.current = props;
  // Stable: a new renderThumbnail draws every thumbnail again, and an inline one is new on every
  // render. Thumbnails already drawn stay as they are
  const renderThumbnail = useRef((page: number) => latest.current.renderThumbnail?.(page) ?? null).current;

  const options = (): ThumbnailsOptions => ({
    label: props.label,
    orientation: props.orientation,
    renderThumbnail: props.renderThumbnail ? renderThumbnail : undefined,
    size: props.size,
  });

  // After every render: a ref's book can only be read once the book has mounted (its layout
  // effect runs before this), and it may be a different book later
  useEffect(() => {
    const book = resolve(props.book);
    if (strip.current && strip.current.book === book) {
      strip.current.thumbnails.setOptions(options());
      return;
    }
    strip.current?.thumbnails.destroy();
    strip.current = book && hostRef.current ? { book, thumbnails: createThumbnails(hostRef.current, book, options()) } : null;
  });
  useEffect(
    () => () => {
      strip.current?.thumbnails.destroy();
      strip.current = null;
    },
    [],
  );

  return createElement('div', {
    className: props.className,
    ref: hostRef,
    style: props.orientation === 'vertical' ? { height: '100%', ...props.style } : props.style,
  });
}
