// Typed wrapper around the engine's web_* exports and `pinball:*` events.
import type { PinballModule } from './emscripten';

export type BridgeEvent = 'error' | 'ready' | 'state' | 'layout' | 'sync' | 'restart' | 'dialog' | 'textinput' | 'tilt' | 'keys';

export type Action = 'left' | 'right' | 'plunger' | 'nudgeLeft' | 'nudgeRight' | 'nudgeUp';
// Same order as GameBindings in SpaceCadetPinball/options.h.
const ACTION_BINDING: Record<Action, number> = { left: 0, right: 1, plunger: 2, nudgeLeft: 3, nudgeRight: 4, nudgeUp: 5 };

// Same order as web_command() in Platform/Web/web_bridge.cpp.
export enum Command {
  Pause = 0,
  NewGame = 1,
  SetPlayers = 2,
  SetSounds = 3,
  SetMusic = 4,
  SetSoundVolume = 5,
  SetMusicVolume = 6,
  SetLanguage = 7,
  SetResolution = 8,
  SetPrefer3DPB = 9,
  SetHideImGuiMenu = 10,
  SetMusicMuted = 11,
  SetTopDownView = 12,
}

export interface GameState {
  paused: boolean;
  gameMode: number;
  players: number;
  sounds: boolean;
  music: boolean;
  soundVolume: number; // 0..100
  musicVolume: number; // 0..100
  language: number;
  languages: { index: number; short: string; name: string }[];
  resolution: number; // -1 = auto
  maxResolution: number;
  prefer3dpb: boolean;
  /** The table is drawn seen from above (perspective undone). */
  topDown?: boolean;
  fullTilt: boolean;
  highScores: { name: string; score: number }[];
  /** Key names for the gameplay actions, in KEY_ACTIONS order. */
  keys?: string[];
}

/** Gameplay actions whose keys can be changed, in the engine's binding order. */
export const KEY_ACTIONS = ['left', 'right', 'plunger', 'nudgeLeft', 'nudgeRight', 'nudgeUp'] as const;

export interface Bridge {
  command(cmd: Command, arg?: number): void;
  getState(): GameState;
  /** Presses or releases a table action (flipper, plunger, nudge). */
  input(action: Action, down: boolean): void;
  on(evt: BridgeEvent, cb: (detail: any) => void): () => void;
  /** Window size in CSS pixels plus devicePixelRatio and the safe area at the top (CSS pixels). */
  resize(cssW: number, cssH: number, dpr: number, safeTop?: number): void;
  /** Forgets elapsed time (after the page was in the background). */
  resetTiming(): void;
  /** Writes options and high scores to the (in-memory) file system. */
  save(): void;
  /** Types text into the engine's focused text field (high-score name). */
  typeText(text: string): void;
  pressKey(key: TextKey): void;
  /** The next key pressed becomes the key of KEY_ACTIONS[index] (Esc cancels); `keys` follows. */
  captureKey(index: number): void;
  cancelKeyCapture(): void;
  resetKeys(): void;
}

export type TextKey = 'backspace' | 'enter';
// Same order as `WebTextKey` in Platform/Web/web_bridge.cpp.
const TEXT_KEY: Record<TextKey, number> = { backspace: 0, enter: 1 };

export function createBridge(module: PinballModule | null, target: EventTarget = window): Bridge {
  const call = (name: string, ret: string | null = null, args: string[] = []) =>
    module ? module.cwrap(name, ret, args) : () => undefined;
  const save = call('web_save');
  const input = call('web_input', null, ['number', 'number']);
  const resize = call('web_resize', null, ['number', 'number', 'number', 'number']);
  const command = call('web_command', null, ['number', 'number']);
  const resetTiming = call('web_reset_timing');
  const getState = call('web_get_state', 'string', []);
  const textInput = call('web_text_input', null, ['string']);
  const textKey = call('web_text_key', null, ['number']);
  const captureKey = call('web_capture_key', null, ['number']);
  const cancelKeyCapture = call('web_cancel_key_capture');
  const resetKeys = call('web_reset_keys');
  return {
    typeText: (text) => textInput(text),
    captureKey: (i) => captureKey(i),
    cancelKeyCapture: () => cancelKeyCapture(),
    resetKeys: () => resetKeys(),
    pressKey: (key) => textKey(TEXT_KEY[key]),
    input: (action, down) => input(ACTION_BINDING[action], down ? 1 : 0),
    save: () => save(),
    resetTiming: () => resetTiming(),
    command: (cmd, arg = 0) => command(cmd, arg),
    getState: () => JSON.parse(getState() ?? '{}'),
    resize: (w, h, dpr, safeTop = 0) => resize(Math.round(w), Math.round(h), dpr, safeTop),
    on(evt, cb) {
      const handler = (e: Event) => cb((e as CustomEvent).detail);
      target.addEventListener(`pinball:${evt}`, handler);
      return () => target.removeEventListener(`pinball:${evt}`, handler);
    },
  };
}
