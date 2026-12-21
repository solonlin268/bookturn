type LegacyDocument = Document & {
  webkitExitFullscreen?: () => Promise<void> | undefined;
  webkitFullscreenElement?: Element | null;
};
type LegacyElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | undefined;
};

/** How long to wait for native fullscreen before treating it as failed: very old browsers neither return a promise nor fire fullscreenerror */
const NATIVE_TIMEOUT = 1000;

export interface FullscreenOptions {
  onChange?: (fullscreen: boolean) => void;
  /**
   * Only for browsers without popover (iOS 16 and earlier): there the cover is `position: fixed`
   * with this z-index, which an ancestor forming a stacking context can still trap. Everywhere else
   * the cover is in the top layer and z-index plays no part.
   */
  zIndex?: number;
}

export interface FullscreenController {
  destroy(): void;
  enter(): Promise<void>;
  exit(): Promise<void> | void;
  readonly isFullscreen: boolean;
  toggle(): Promise<void> | void;
}

/**
 * Make an element fullscreen, or cover the viewport and lock page scrolling when that is not
 * possible, which looks nearly the same.
 *
 * Two cases fall back to covering the viewport:
 * - The browser cannot make ordinary elements fullscreen (every browser on iPhone; only video can).
 * - It looks supported but fails: Android in-app browsers (WebViews inside chat and social apps)
 *   must implement fullscreen themselves, and when they don't the request is rejected and the
 *   button seems dead. Detected by a rejected promise, fullscreenerror, or nothing happening within
 *   NATIVE_TIMEOUT.
 *
 * Covering puts the element in the top layer with a popover rather than relying on
 * `position: fixed` plus z-index: once any ancestor forms a stacking context (`isolation`,
 * a transform, a positioned element with z-index) z-index only competes inside it, and headers,
 * tab bars and later sections end up on top, the exit button included. Only browsers without
 * popover (iOS 16 and earlier) fall back to fixed plus z-index. The element's inline style is
 * rewritten while covering and restored on exit.
 *
 * @param target the element, or a function returning it (it may not exist yet)
 */
export function createFullscreen(
  target: (() => HTMLElement | null | undefined) | HTMLElement,
  { onChange, zIndex = 1000 }: FullscreenOptions = {},
): FullscreenController {
  const resolve = () => (typeof target === 'function' ? target() : target);
  /** Target is natively fullscreen */
  let native = false;
  /** The fallback (covering the viewport) is on */
  let covering = false;
  let restore: (() => void) | null = null;
  /** A native request is in flight; further presses are ignored */
  let pending = false;
  let unlockScroll: (() => void) | null = null;
  const listening = new AbortController();

  const isFullscreen = () => native || covering;
  let reported = false;
  const report = () => {
    if (isFullscreen() === reported) return;
    reported = isFullscreen();
    onChange?.(reported);
  };

  if (typeof document !== 'undefined') {
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(
        type,
        () => {
          const element = resolve();
          native = !!element && fullscreenElement() === element;
          // Native fullscreen arrived after we gave up waiting and started covering: drop the
          // cover, or leaving native fullscreen would leave the page covered and scroll-locked
          if (native && covering) setCover(false);
          report();
        },
        { signal: listening.signal },
      );
    }
    // The fallback has no built-in Esc to leave; add one
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && covering) setCover(false);
      },
      { signal: listening.signal },
    );
  }

  function setCover(on: boolean) {
    const element = resolve();
    if (!element || on === covering) return;
    if (on) {
      const previous = element.style.cssText;
      const topLayer = 'showPopover' in element;
      Object.assign(element.style, {
        // Undo popover's default UA styles: border, centring, fit-content size, system text colour
        border: '0',
        bottom: '0',
        color: 'inherit',
        height: 'auto',
        left: '0',
        margin: '0',
        maxHeight: 'none',
        maxWidth: 'none',
        position: 'fixed',
        right: '0',
        top: '0',
        width: 'auto',
        zIndex: String(zIndex),
      });
      if (topLayer) {
        element.popover = 'manual';
        element.showPopover();
      }
      restore = () => {
        if (topLayer) {
          element.hidePopover();
          element.removeAttribute('popover');
        }
        element.style.cssText = previous;
      };
      unlockScroll = lockScroll();
    } else {
      restore?.();
      restore = null;
      unlockScroll?.();
      unlockScroll = null;
    }
    covering = on;
    report();
  }

  /** Request native fullscreen; resolves to whether it worked */
  function enterNative(element: HTMLElement) {
    return new Promise<boolean>((resolvePromise) => {
      const waiting = new AbortController();
      const timer = setTimeout(() => finish(fullscreenElement() === element), NATIVE_TIMEOUT);
      function finish(entered: boolean) {
        clearTimeout(timer);
        waiting.abort();
        resolvePromise(entered);
      }
      for (const type of ['fullscreenchange', 'webkitfullscreenchange']) {
        document.addEventListener(type, () => fullscreenElement() === element && finish(true), {
          signal: waiting.signal,
        });
      }
      for (const type of ['fullscreenerror', 'webkitfullscreenerror']) {
        document.addEventListener(type, () => finish(false), { signal: waiting.signal });
      }
      try {
        const legacy = element as LegacyElement;
        const request =
          'requestFullscreen' in element
            ? element.requestFullscreen()
            : legacy.webkitRequestFullscreen?.();
        Promise.resolve(request).then(
          () => fullscreenElement() === element && finish(true),
          () => finish(false),
        );
      } catch {
        finish(false);
      }
    });
  }

  async function enter() {
    const element = resolve();
    if (!element || isFullscreen() || pending) return;
    if (!supportsNative(element)) return setCover(true);
    pending = true;
    const entered = await enterNative(element);
    pending = false;
    if (!entered) setCover(true);
  }

  function exit() {
    if (covering) return setCover(false);
    if (!native) return;
    const legacy = document as LegacyDocument;
    if ('exitFullscreen' in document) return document.exitFullscreen();
    return legacy.webkitExitFullscreen?.();
  }

  return {
    destroy() {
      setCover(false);
      listening.abort();
    },
    enter,
    exit,
    get isFullscreen() {
      return isFullscreen();
    },
    toggle: () => (isFullscreen() ? exit() : enter()),
  };
}

function fullscreenElement() {
  return document.fullscreenElement ?? (document as LegacyDocument).webkitFullscreenElement ?? null;
}

/** Stop the page behind from scrolling; returns the undo */
function lockScroll() {
  const root = document.documentElement;
  const body = document.body;
  const previous = [root.style.overflow, body.style.overflow];
  root.style.overflow = 'hidden';
  body.style.overflow = 'hidden';
  return () => {
    [root.style.overflow, body.style.overflow] = previous as [string, string];
  };
}

function supportsNative(element: HTMLElement) {
  return 'requestFullscreen' in element || 'webkitRequestFullscreen' in element;
}
