// Tells the engine the viewport size: now, and at most once per frame after
// resizes or rotations.
type Win = Pick<Window, 'innerWidth' | 'innerHeight' | 'devicePixelRatio' | 'requestAnimationFrame' | 'addEventListener'>;

export function installResize(resize: (cssW: number, cssH: number, dpr: number) => void, win: Win = window): void {
  const report = () => resize(win.innerWidth, win.innerHeight, win.devicePixelRatio || 1);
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
