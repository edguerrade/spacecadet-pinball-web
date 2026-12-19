// Loads the WebAssembly engine, mounts persistent storage and starts the game.
import type { CreatePinball, EmscriptenFS, PinballModule } from './emscripten';
import { createBridge, type Bridge } from './bridge';

import { DATA_DIR, PREFS_DIR } from './engine-paths';
import { applyPendingRestore } from './data/backup';
export { DATA_DIR, PREFS_DIR };

export interface Engine {
  module: PinballModule;
  fs: EmscriptenFS;
  bridge: Bridge;
  hasGameData(): boolean;
  start(args?: string[]): void;
  syncFs(): Promise<void>;
}

function syncfs(fs: EmscriptenFS, populate: boolean): Promise<void> {
  return new Promise((resolve, reject) => fs.syncfs(populate, (err) => (err ? reject(err) : resolve())));
}

// A crash inside the engine (e.g. a damaged .dat) is reported like a fatal engine error.
function reportCrash(what: unknown): void {
  window.dispatchEvent(new CustomEvent('pinball:error', { detail: { fatal: true, title: 'crash', message: String(what) } }));
}

// Traps inside the game loop (requestAnimationFrame) reach the page as uncaught errors.
window.addEventListener('error', (e) => {
  if (e.error instanceof WebAssembly.RuntimeError) reportCrash(e.error);
});

export async function loadEngine(canvas: HTMLCanvasElement): Promise<Engine> {
  const url = new URL('engine/SpaceCadetPinball.js', document.baseURI).href;
  const { default: createPinball } = (await import(/* @vite-ignore */ url)) as { default: CreatePinball };

  const module = await createPinball({
    canvas,
    print: (t: string) => console.log(t),
    printErr: (t: string) => console.warn(t),
    onAbort: (what: unknown) => reportCrash(what),
    preRun: [
      (m: PinballModule) => {
        for (const dir of [DATA_DIR, PREFS_DIR]) {
          if (!m.FS.analyzePath(dir).exists) m.FS.mkdir(dir);
          m.FS.mount(m.IDBFS, {}, dir);
        }
        m.addRunDependency('idbfs-load');
        m.FS.syncfs(true, (err) => {
          if (err) console.warn('IDBFS load failed', err);
          // A backup restored before the reload: write it before the engine reads its settings.
          if (applyPendingRestore(m.FS)) m.FS.syncfs(false, (e) => e && console.warn('IDBFS save failed', e));
          m.removeRunDependency('idbfs-load');
        });
      },
    ],
  });

  let started = false;
  return {
    module,
    fs: module.FS,
    bridge: createBridge(module),
    hasGameData: () => module.FS.readdir(DATA_DIR).some((n) => /\.dat$/i.test(n)),
    start(args: string[] = []) {
      if (started) return;
      started = true;
      try {
        module.callMain(args);
      } catch (e) {
        reportCrash(e);
      }
    },
    syncFs: () => syncfs(module.FS, false),
  };
}
