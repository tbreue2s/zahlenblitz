let lockCount = 0;
let prevHtmlOverflow = '';
let prevBodyOverflow = '';
let prevBodyOverscroll = '';

export function acquireScrollLock(): () => void {
  if (typeof document === 'undefined') return () => {};

  if (lockCount === 0) {
    prevHtmlOverflow = document.documentElement.style.overflow;
    prevBodyOverflow = document.body.style.overflow;
    prevBodyOverscroll = document.body.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
  }
  lockCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    }
  };
}

/**
 * Svelte action to lock background page scrolling while a modal/popup is mounted.
 */
export function scrollLock(_node: HTMLElement) {
  const release = acquireScrollLock();
  return {
    destroy() {
      release();
    },
  };
}
