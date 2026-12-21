import type { MaybeRefOrGetter } from 'vue';

import { onBeforeUnmount, readonly, ref, toValue } from 'vue';

import type { FullscreenOptions } from '../core/fullscreen';

import { createFullscreen } from '../core/fullscreen';

/** Vue wrapper around `createFullscreen`: native fullscreen with a cover-the-viewport fallback */
export function useFullscreen(
  target: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: Omit<FullscreenOptions, 'onChange'> = {},
) {
  const isFullscreen = ref(false);
  const controller = createFullscreen(() => toValue(target), {
    ...options,
    onChange: (value) => (isFullscreen.value = value),
  });
  onBeforeUnmount(() => controller.destroy());
  return {
    enter: () => controller.enter(),
    exit: () => controller.exit(),
    isFullscreen: readonly(isFullscreen),
    toggle: () => controller.toggle(),
  };
}
