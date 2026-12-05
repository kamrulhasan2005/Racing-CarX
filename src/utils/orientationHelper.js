/**
 * Helpers for detecting mobile/touch devices and locking landscape orientation.
 */
export function isMobileOrTouchDevice() {
  if (typeof window === 'undefined') return false;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches;
  return Boolean(hasTouch || coarsePointer || window.innerWidth <= 900);
}

export function isPortraitViewport() {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

/**
 * Attempts fullscreen + native landscape orientation lock inside a user gesture.
 * Safe no-op on desktop or browsers without orientation lock support.
 */
export async function tryEnterLandscapeMode() {
  try {
    const docEl = document.documentElement;
    if (docEl.requestFullscreen && !document.fullscreenElement) {
      await docEl.requestFullscreen().catch(() => {});
    } else if (docEl.webkitRequestFullscreen && !document.webkitFullscreenElement) {
      docEl.webkitRequestFullscreen();
    }
  } catch {
    // Fullscreen optional
  }

  try {
    if (window.screen?.orientation?.lock) {
      await window.screen.orientation.lock('landscape');
      return true;
    }
  } catch {
    // Orientation lock may require PWA/fullscreen or unsupported on iOS
  }
  return false;
}
