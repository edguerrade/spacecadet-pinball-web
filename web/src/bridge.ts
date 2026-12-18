// Typed wrapper around the engine's web_* exports and `pinball:*` events.
import type { PinballModule } from './emscripten';

export type BridgeEvent = 'error' | 'ready' | 'state' | 'layout' | 'sync' | 'restart';

export type Action = 'left' | 'right' | 'plunger' | 'nudgeLeft' | 'nudgeRight' | 'nudgeUp';
// Same order as GameBindings in SpaceCadetPinball/options.h.
const ACTION_BINDING: Record<Action, number> = { left: 0, right: 1, plunger: 2, nudgeLeft: 3, nudgeRight: 4, nudgeUp: 5 };

export interface Bridge {
  /** Presses or releases a table action (flipper, plunger, nudge). */
  input(action: Action, down: boolean): void;
  on(evt: BridgeEvent, cb: (detail: any) => void): () => void;
  /** Window size in CSS pixels plus devicePixelRatio. */
  resize(cssW: number, cssH: number, dpr: number): void;
  /** Writes options and high scores to the (in-memory) file system. */
  save(): void;
}

export function createBridge(module: PinballModule | null, target: EventTarget = window): Bridge {
  const call = (name: string, ret: string | null = null, args: string[] = []) =>
    module ? module.cwrap(name, ret, args) : () => undefined;
  const save = call('web_save');
  const input = call('web_input', null, ['number', 'number']);
  const resize = call('web_resize', null, ['number', 'number', 'number']);
  return {
    input: (action, down) => input(ACTION_BINDING[action], down ? 1 : 0),
    save: () => save(),
    resize: (w, h, dpr) => resize(Math.round(w), Math.round(h), dpr),
    on(evt, cb) {
      const handler = (e: Event) => cb((e as CustomEvent).detail);
      target.addEventListener(`pinball:${evt}`, handler);
      return () => target.removeEventListener(`pinball:${evt}`, handler);
    },
  };
}
