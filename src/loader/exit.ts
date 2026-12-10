export interface LoaderExitHooks {
  onDollyReveal?: () => void;
  onCleanup?: () => void;
}

/**
 * Triggers the ~1.4s Sudarshana Chakra exit choreography (peak spin hold, eased deceleration,
 * zoom/fade dissolve, camera dolly start, palace light fade-in) and cleans up nodes & listeners.
 */
export function triggerLoaderExit(hooks: LoaderExitHooks = {}): void {
  const loader = typeof window !== 'undefined' ? window.__dwarkaLoader : undefined;
  if (!loader || loader.isHeld()) {
    return;
  }
  hooks.onDollyReveal?.();
  loader.beginExit(() => {
    hooks.onCleanup?.();
  });
}
