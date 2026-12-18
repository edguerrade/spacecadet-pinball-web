// Browsers only start audio after a user gesture. SDL creates its AudioContext
// inside the engine (Module.SDL2.audioContext), possibly after we register, so
// we keep listening until a context exists and has been resumed once.
import type { PinballModule } from '../emscripten';

const EVENTS = ['pointerdown', 'keydown', 'touchend'] as const;

export function unlockAudio(module: Pick<PinballModule, 'SDL2'>, target: EventTarget = window): void {
  const handler = () => {
    const ctx = module.SDL2?.audioContext;
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    for (const e of EVENTS) target.removeEventListener(e, handler, true);
  };
  for (const e of EVENTS) target.addEventListener(e, handler, true);
}
