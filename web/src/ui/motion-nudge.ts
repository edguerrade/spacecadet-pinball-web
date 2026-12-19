// Nudge the table by jolting the phone (DeviceMotion). Optional: off by default, and on
// iPhone the browser asks for permission the first time it is turned on.
import type { Action } from '../bridge';

type NudgeAction = Extract<Action, 'nudgeLeft' | 'nudgeRight' | 'nudgeUp'>;

/** Device acceleration (x right, y up in portrait) as seen on the rotated screen. */
export function toScreen(x: number, y: number, angle: number): { right: number; up: number } {
  const a = (angle * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return { right: x * c - y * s, up: x * s + y * c };
}

/** m/s² (gravity removed) a jolt must reach; normal handling stays well below. */
const THRESHOLD = 13;
/** After a nudge the phone swings back; ignore that for this long (ms). */
const COOLDOWN = 450;

export class NudgeDetector {
  private last = -Infinity;

  sample(acc: { right: number; up: number }, now: number): NudgeAction | null {
    if (now - this.last < COOLDOWN) return null;
    const side = Math.abs(acc.right), fwd = acc.up;
    let action: NudgeAction | null = null;
    if (side >= THRESHOLD && side >= fwd) action = acc.right > 0 ? 'nudgeRight' : 'nudgeLeft';
    else if (fwd >= THRESHOLD) action = 'nudgeUp';
    if (action) this.last = now;
    return action;
  }
}

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Asks for motion access where the browser requires it (iOS). Call from a tap. */
export async function requestMotionPermission(api: PermissionApi | undefined = (globalThis as any).DeviceMotionEvent): Promise<boolean> {
  if (!api) return false;
  if (typeof api.requestPermission !== 'function') return true;
  try {
    return (await api.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Listens to the motion sensor and turns jolts into short nudge presses. */
export class MotionNudge {
  private detector = new NudgeDetector();
  private gravity = { x: 0, y: 0 };
  private listening = false;
  private readonly onMotion = (e: DeviceMotionEvent) => this.handle(e);

  constructor(private press: (a: NudgeAction) => void, private target: Window = window) {}

  start(): void {
    if (this.listening) return;
    this.listening = true;
    this.target.addEventListener('devicemotion', this.onMotion as EventListener);
  }

  stop(): void {
    if (!this.listening) return;
    this.listening = false;
    this.target.removeEventListener('devicemotion', this.onMotion as EventListener);
  }

  private handle(e: DeviceMotionEvent) {
    let x: number, y: number;
    if (e.acceleration && e.acceleration.x !== null && e.acceleration.y !== null) {
      x = e.acceleration.x;
      y = e.acceleration.y!;
    } else if (e.accelerationIncludingGravity?.x != null) {
      // No gravity-free reading: remove gravity with a slow average.
      const g = e.accelerationIncludingGravity;
      this.gravity.x = 0.9 * this.gravity.x + 0.1 * (g.x ?? 0);
      this.gravity.y = 0.9 * this.gravity.y + 0.1 * (g.y ?? 0);
      x = (g.x ?? 0) - this.gravity.x;
      y = (g.y ?? 0) - this.gravity.y;
    } else return;
    const angle = (screen.orientation?.angle ?? (window as any).orientation ?? 0) as number;
    const a = this.detector.sample(toScreen(x, y, angle), e.timeStamp || performance.now());
    if (a) this.press(a);
  }
}
