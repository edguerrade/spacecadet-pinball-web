// Loads the WebAssembly engine, mounts persistent storage and starts the game.
import type { CreatePinball, EmscriptenFS, PinballModule } from './emscripten';
import { createBridge, type Bridge } from './bridge';

export const DATA_DIR = '/data';
export const PREFS_DIR = '/libsdl'; // SDL_GetPrefPath() lives under /libsdl in Emscripten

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

export async function loadEngine(canvas: HTMLCanvasElement): Promise<Engine> {
  const url = new URL('engine/SpaceCadetPinball.js', document.baseURI).href;
  const { default: createPinball } = (await import(/* @vite-ignore */ url)) as { default: CreatePinball };

  const module = await createPinball({
    canvas,
    print: (t: string) => console.log(t),
    printErr: (t: string) => console.warn(t),
    preRun: [
      (m: PinballModule) => {
        for (const dir of [DATA_DIR, PREFS_DIR]) {
          if (!m.FS.analyzePath(dir).exists) m.FS.mkdir(dir);
          m.FS.mount(m.IDBFS, {}, dir);
        }
        m.addRunDependency('idbfs-load');
        m.FS.syncfs(true, (err) => {
          if (err) console.warn('IDBFS load failed', err);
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
      module.callMain(args);
    },
    syncFs: () => syncfs(module.FS, false),
  };
}
