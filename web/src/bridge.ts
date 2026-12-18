// Typed wrapper around the engine's web_* exports and `pinball:*` events.
import type { PinballModule } from './emscripten';

export type BridgeEvent = 'error' | 'ready' | 'state' | 'layout' | 'sync';

export interface Bridge {
  on(evt: BridgeEvent, cb: (detail: any) => void): () => void;
}

export function createBridge(_module: PinballModule | null, target: EventTarget = window): Bridge {
  return {
    on(evt, cb) {
      const handler = (e: Event) => cb((e as CustomEvent).detail);
      target.addEventListener(`pinball:${evt}`, handler);
      return () => target.removeEventListener(`pinball:${evt}`, handler);
    },
  };
}
