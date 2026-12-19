// Minimal typings for the parts of the Emscripten module the shell uses.
export interface EmscriptenFS {
  mkdir(path: string): void;
  mount(type: unknown, opts: object, mountpoint: string): void;
  syncfs(populate: boolean, cb: (err: unknown) => void): void;
  readdir(path: string): string[];
  writeFile(path: string, data: Uint8Array | string): void;
  readFile(path: string, opts?: { encoding?: 'binary' }): Uint8Array;
  unlink(path: string): void;
  rmdir(path: string): void;
  stat(path: string): { mode: number };
  isDir(mode: number): boolean;
  analyzePath(path: string): { exists: boolean };
}

export interface PinballModule {
  FS: EmscriptenFS;
  IDBFS: unknown;
  callMain(args: string[]): void;
  cwrap(name: string, ret: string | null, args: string[]): (...a: unknown[]) => any;
  addRunDependency(id: string): void;
  removeRunDependency(id: string): void;
  SDL2?: { audioContext?: AudioContext };
}

export interface ModuleOptions {
  onAbort?: (what: unknown) => void;
}

export type CreatePinball = (opts: Record<string, unknown>) => Promise<PinballModule>;
