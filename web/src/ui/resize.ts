// Tells the engine the viewport size: now, and at most once per frame after
// resizes or rotations.
type Win = Pick<Window, 'innerWidth' | 'innerHeight' | 'devicePixelRatio' | 'requestAnimationFrame' | 'addEventListener'>;

// safeTop: the safe area at the top in CSS pixels (the notch, with viewport-fit=cover).
export function installResize(
  resize: (cssW: number, cssH: number, dpr: number, safeTop: number) => void,
  win: Win = window,
  safeTop: () => number = () => 0,
): void {
  const report = () => resize(win.innerWidth, win.innerHeight, win.devicePixelRatio || 1, safeTop());
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    win.requestAnimationFrame(() => {
      pending = false;
      report();
    });
  };
  win.addEventListener('resize', schedule);
  win.addEventListener('orientationchange', schedule);
  report();
}

/** Reads env(safe-area-inset-top) through a hidden probe element. */
export function safeAreaTop(doc: Document = document): () => number {
  const probe = doc.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top, 0px);visibility:hidden;pointer-events:none';
  doc.body.appendChild(probe);
  return () => probe.getBoundingClientRect().height;
}
