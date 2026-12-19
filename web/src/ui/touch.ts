// Multi-touch controls: halves of the screen are the flippers; buttons for the
// plunger and nudges. Each finger keeps the action it started with until it lifts.
import type { Action } from '../bridge';
import { el } from './dom';
import { MotionNudge } from './motion-nudge';

export type { Action };
export interface TouchOptions {
  showNudge: boolean;
  plungerScale: number;
  swapSides: boolean;
  haptics: boolean;
  /** Nudge by jolting the phone (needs motion permission on iPhone). */
  motionNudge: boolean;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const STORAGE_KEY = 'scp.touch';
export const DEFAULT_TOUCH_OPTIONS: TouchOptions = { showNudge: true, plungerScale: 1, swapSides: false, haptics: true, motionNudge: false };

export function loadTouchOptions(): TouchOptions {
  try {
    return { ...DEFAULT_TOUCH_OPTIONS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch {
    return { ...DEFAULT_TOUCH_OPTIONS };
  }
}

export class TouchController {
  private pointers = new Map<number, Action>();
  private enabled = true;
  private passThrough = false;
  private layer: HTMLElement;
  private buttons: Record<'plunger' | 'nudgeLeft' | 'nudgeRight' | 'nudgeUp', HTMLButtonElement>;
  private listeners: [EventTarget, string, EventListener][] = [];
  private motion = new MotionNudge((a) => {
    if (!this.active || this.isHeld(a)) return;
    this.send(a, true);
    if (this.opts.haptics) navigator.vibrate?.(25);
    setTimeout(() => {
      if (!this.isHeld(a)) this.send(a, false);
    }, 80);
  });

  constructor(
    private root: HTMLElement,
    private send: (a: Action, down: boolean) => void,
    private opts: TouchOptions,
  ) {
    const mk = (action: Action, label: string) => {
      const b = el('button', { type: 'button', className: `touch-btn touch-${action}`, textContent: label });
      b.dataset.action = action;
      b.setAttribute('aria-label', action);
      return b;
    };
    this.buttons = {
      plunger: mk('plunger', '⏏'),
      nudgeLeft: mk('nudgeLeft', '⇠'),
      nudgeUp: mk('nudgeUp', '⇡'),
      nudgeRight: mk('nudgeRight', '⇢'),
    };
    this.layer = el('div', { className: 'touch-layer' }, ...Object.values(this.buttons));
    root.append(this.layer);
    this.listen(root, 'pointerdown', (e) => this.down(e as PointerEvent));
    this.listen(window, 'pointerup', (e) => this.up(e as PointerEvent));
    this.listen(window, 'pointercancel', (e) => this.up(e as PointerEvent));
    this.listen(root, 'contextmenu', (e) => e.preventDefault());
    this.apply();
  }

  setOptions(o: Partial<TouchOptions>): void {
    this.opts = { ...this.opts, ...o };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.opts));
    this.apply();
  }

  getOptions(): TouchOptions {
    return { ...this.opts };
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.refresh();
  }

  /** While the engine shows a dialog, taps go to the canvas instead of the controls. */
  setPassThrough(on: boolean): void {
    this.passThrough = on;
    this.root.style.pointerEvents = on ? 'none' : '';
    this.refresh();
  }

  private get active() {
    return this.enabled && !this.passThrough;
  }

  private refresh() {
    this.layer.hidden = !this.active;
    if (!this.active) this.releaseAll();
  }

  /** Positions the buttons relative to the table (CSS pixels). */
  setBoard(board: Rect): void {
    this.layer.style.setProperty('--board-x', `${board.x}px`);
    this.layer.style.setProperty('--board-y', `${board.y}px`);
    this.layer.style.setProperty('--board-w', `${board.w}px`);
    this.layer.style.setProperty('--board-h', `${board.h}px`);
  }

  destroy(): void {
    this.motion.stop();
    this.releaseAll();
    for (const [t, n, f] of this.listeners) t.removeEventListener(n, f);
    this.layer.remove();
  }

  private listen(target: EventTarget, name: string, fn: EventListener) {
    target.addEventListener(name, fn);
    this.listeners.push([target, name, fn]);
  }

  private apply() {
    for (const k of ['nudgeLeft', 'nudgeUp', 'nudgeRight'] as const) this.buttons[k].hidden = !this.opts.showNudge;
    this.layer.style.setProperty('--plunger-scale', String(this.opts.plungerScale));
    this.layer.classList.toggle('swapped', this.opts.swapSides);
    if (this.opts.motionNudge) this.motion.start();
    else this.motion.stop();
  }

  private actionFor(e: PointerEvent): Action {
    const btn = (e.target as Element | null)?.closest?.('[data-action]') as HTMLElement | null;
    if (btn && this.layer.contains(btn)) return btn.dataset.action as Action;
    const r = this.root.getBoundingClientRect();
    const leftHalf = e.clientX - r.left < r.width / 2;
    return leftHalf !== this.opts.swapSides ? 'left' : 'right';
  }

  private isHeld(a: Action) {
    for (const v of this.pointers.values()) if (v === a) return true;
    return false;
  }

  private down(e: PointerEvent) {
    if (!this.active || this.pointers.has(e.pointerId)) return;
    e.preventDefault?.();
    const a = this.actionFor(e);
    const already = this.isHeld(a);
    this.pointers.set(e.pointerId, a);
    if (already) return;
    this.send(a, true);
    if (this.opts.haptics && (a === 'left' || a === 'right')) navigator.vibrate?.(10);
    if (this.opts.haptics && a.startsWith('nudge')) navigator.vibrate?.(25);
  }

  /** The table tilted: a long buzz so the player feels it. */
  tilt(): void {
    if (this.opts.haptics) navigator.vibrate?.([60, 40, 120]);
  }

  private up(e: PointerEvent) {
    const a = this.pointers.get(e.pointerId);
    if (a === undefined) return;
    this.pointers.delete(e.pointerId);
    if (!this.isHeld(a)) this.send(a, false);
  }

  private releaseAll() {
    const held = new Set(this.pointers.values());
    this.pointers.clear();
    for (const a of held) this.send(a, false);
  }
}
