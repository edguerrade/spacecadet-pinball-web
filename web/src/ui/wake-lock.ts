// Keeps the screen on while a ball is in play (Screen Wake Lock API, where available).
// The browser drops the lock when the page is hidden; it is taken again on return.
import type { Bridge } from '../bridge';

const PLAYING = 1;

interface Sentinel {
  release(): Promise<void>;
}
interface WakeLockApi {
  request(type: 'screen'): Promise<Sentinel>;
}

export function installWakeLock(
  bridge: Pick<Bridge, 'on'>,
  api: WakeLockApi | undefined = (navigator as any).wakeLock,
): void {
  if (!api) return;
  let playing = false;
  let lock: Sentinel | null = null;
  let pending = false;

  const update = async () => {
    const want = playing && document.visibilityState === 'visible';
    if (want && !lock && !pending) {
      pending = true;
      try {
        lock = await api.request('screen');
      } catch {
        // Not allowed right now (e.g. battery saver); try again on the next change.
      } finally {
        pending = false;
      }
      if (lock && !(playing && document.visibilityState === 'visible')) update();
    } else if (!want && lock) {
      const l = lock;
      lock = null;
      l.release().catch(() => {});
    }
  };

  bridge.on('state', (d) => {
    playing = d?.state === PLAYING;
    update();
  });
  document.addEventListener('visibilitychange', () => {
    // The browser already released the lock when the page was hidden.
    if (document.visibilityState === 'hidden') lock = null;
    update();
  });
}
