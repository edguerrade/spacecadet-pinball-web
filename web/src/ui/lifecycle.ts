// Background/foreground handling: pause and save when the page is hidden; on return,
// drop the elapsed time and let the player resume explicitly.
import { Command, type Bridge } from '../bridge';

export function installLifecycle(
  bridge: Pick<Bridge, 'command' | 'resetTiming'>,
  persist: () => Promise<void>,
  getTouch: () => { setEnabled(on: boolean): void } | null,
  showResume: () => void,
): () => void {
  let hidden = false;
  const onHide = () => {
    if (!hidden) {
      bridge.command(Command.Pause, 1);
      getTouch()?.setEnabled(false);
    }
    hidden = true;
    persist().catch((e) => console.warn('persist failed', e));
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') onHide();
    else {
      hidden = false;
      bridge.resetTiming();
      showResume();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onHide);
  };
}
