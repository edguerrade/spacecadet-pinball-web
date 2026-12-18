// Typed wrapper around the engine's web_* exports and `pinball:*` events.
import type { PinballModule } from './emscripten';

export type BridgeEvent = 'error' | 'ready' | 'state' | 'layout' | 'sync' | 'restart';

export interface Bridge {
  on(evt: BridgeEvent, cb: (detail: any) => void): () => void;
  /** Writes options and high scores to the (in-memory) file system. */
  save(): void;
}

export function createBridge(module: PinballModule | null, target: EventTarget = window): Bridge {
  const call = (name: string, ret: string | null = null, args: string[] = []) =>
    module ? module.cwrap(name, ret, args) : () => undefined;
  const save = call('web_save');
  return {
    save: () => save(),
    on(evt, cb) {
      const handler = (e: Event) => cb((e as CustomEvent).detail);
      target.addEventListener(`pinball:${evt}`, handler);
      return () => target.removeEventListener(`pinball:${evt}`, handler);
    },
  };
}
