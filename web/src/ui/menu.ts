// The web menu (replaces the engine's small ImGui menu on touch devices).
import { Command, KEY_ACTIONS, type Bridge, type GameState } from '../bridge';
import { getLocale, setLocale, t, type Locale } from '../i18n';
import type { TouchOptions } from './touch';
import { showTouchHelp } from './touch-help';
import { requestMotionPermission } from './motion-nudge';
import { showNotice } from './notice';
import { el } from './dom';

// Game languages that need an external font (non-Latin scripts) are not offered.
const NEEDS_FONT = new Set(['ar', 'el', 'he', 'ja', 'ko', 'ru', 'zh', 'zh-CN', 'zh-TW', 'zh_CN', 'zh_TW']);

export interface MenuTouch {
  setEnabled(on: boolean): void;
  getOptions(): TouchOptions;
  setOptions(o: Partial<TouchOptions>): void;
}
export interface MenuStore {
  clear(): Promise<void>;
  /** Downloads a file with the scores and options. */
  exportBackup(): Promise<void>;
  /** Restores a backup file's text (reloads the page); throws if it is not a backup. */
  importBackup(text: string): Promise<void>;
}
export interface Menu {
  open(): void;
  close(): void;
  setTouch(touch: MenuTouch | null): void;
  /** Extra sections (e.g. About) appended at the end of the panel. */
  addSection(build: () => HTMLElement): void;
  /** The engine stopped (e.g. damaged data): show why and offer to delete the data. */
  showError(message: string): void;
}

const section = (title: string, ...children: Node[]) => el('section', { className: 'menu-section panel-screen' }, el('h2', { textContent: title }), ...children);

// A switch: the real checkbox (focusable, read by screen readers) plus a dot-matrix
// ON/OFF readout drawn over it.
function toggle(name: string, label: string, checked: boolean, onChange: (v: boolean) => void) {
  const input = el('input', { type: 'checkbox', name, checked });
  const readout = el('span', { className: 'onoff', textContent: checked ? 'ON' : 'OFF' });
  readout.setAttribute('aria-hidden', 'true');
  input.onchange = () => {
    readout.textContent = input.checked ? 'ON' : 'OFF';
    onChange(input.checked);
  };
  return el('label', { className: 'toggle' }, el('span', { textContent: label }), input, readout);
}

function slider(name: string, label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void) {
  const input = el('input', { type: 'range', name, min: String(min), max: String(max), step: String(step), value: String(value) });
  input.onchange = () => onChange(Number(input.value));
  return el('label', { className: 'slider' }, el('span', { textContent: label }), input);
}

const percent = (v: number) => new Intl.NumberFormat(getLocale(), { style: 'percent' }).format(v / 100);

// Volume (0..100): applied live while dragging, with the percentage shown.
function volumeSlider(name: string, label: string, value: number, onChange: (v: number) => void) {
  const input = el('input', { type: 'range', name, min: '0', max: '100', step: '5', value: String(value) });
  const shown = el('span', { className: 'slider-value', textContent: percent(value) });
  shown.dataset.valueFor = name;
  // Unlit dots behind the value, as wide as the widest value ("888 %").
  shown.dataset.ghost = percent(100).replace(/\d/g, '8');
  input.oninput = () => {
    shown.textContent = percent(Number(input.value));
    onChange(Number(input.value));
  };
  return el('label', { className: 'slider' }, el('span', { className: 'slider-label' }, el('span', { textContent: label }), shown), input);
}

function select(name: string, label: string, options: [string, string][], value: string, onChange: (v: string) => void) {
  const s = el('select', { name }, ...options.map(([v, txt]) => el('option', { value: v, textContent: txt })));
  s.value = value;
  s.onchange = () => onChange(s.value);
  return el('label', { className: 'select' }, el('span', { textContent: label }), s);
}

type MenuBridge = Pick<Bridge, 'command' | 'getState'> & Partial<Pick<Bridge, 'captureKey' | 'cancelKeyCapture' | 'resetKeys' | 'on'>>;

export function renderMenu(root: HTMLElement, bridge: MenuBridge, touch: MenuTouch | null, store: MenuStore): Menu {
  const button = el('button', { type: 'button', className: 'menu-button', textContent: '☰' });
  button.dataset.role = 'menu-button';
  button.setAttribute('aria-label', t('menu.open'));
  const panel = el('div', { className: 'card menu-card' });
  const screen = el('section', { className: 'screen menu-screen', hidden: true }, panel);
  screen.dataset.screen = 'menu';
  root.append(button, screen);
  const extras: (() => HTMLElement)[] = [];

  let failure: string | null = null;
  const deleteButton = () => {
    const del = el('button', { type: 'button', className: 'danger', textContent: t('menu.deleteData') });
    del.onclick = async () => {
      if (!window.confirm(t('menu.deleteConfirm'))) return;
      await store.clear();
    };
    return del;
  };
  // Keys for the gameplay actions (devices with a keyboard). The engine captures the
  // next key itself, so its own key names and codes are used.
  let capturing = -1;
  let keyRows: { name: HTMLElement; change: HTMLButtonElement }[] = [];
  const showKeys = (names: string[]) => {
    capturing = -1;
    keyRows.forEach((r, i) => {
      r.name.textContent = names[i] ?? '';
      r.change.textContent = t('keys.change');
      r.change.disabled = false;
    });
  };
  bridge.on?.('keys', (d) => d?.keys && showKeys(d.keys));
  const cancelCapture = () => {
    if (capturing >= 0) bridge.cancelKeyCapture?.();
    capturing = -1;
  };
  const keysSection = (keys: string[]) => {
    keyRows = [];
    const rows = KEY_ACTIONS.map((action, i) => {
      const name = el('span', { className: 'key-name', textContent: keys[i] ?? '' });
      name.dataset.role = 'key-name';
      const change = el('button', { type: 'button', textContent: t('keys.change') });
      change.dataset.role = 'key-change';
      change.onclick = () => {
        change.blur(); // so the key pressed next does not click the button again
        cancelCapture();
        capturing = i;
        keyRows.forEach((r) => (r.change.disabled = r.change !== change));
        change.textContent = t('keys.press');
        bridge.captureKey?.(i);
      };
      keyRows.push({ name, change });
      return el('div', { className: 'key-row' }, el('span', { textContent: t(`keys.${action}`) }), name, change);
    });
    const reset = el('button', { type: 'button', textContent: t('keys.reset') });
    reset.onclick = () => {
      cancelCapture();
      bridge.resetKeys?.();
    };
    return section(t('keys.title'), ...rows, reset);
  };
  const hasKeyboard = () => !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

  // Scores and options to a file and back (never the game files).
  const backupButtons = () => {
    const save = el('button', { type: 'button', textContent: t('backup.save') });
    save.onclick = () => store.exportBackup().catch(() => showNotice(t('backup.saveFailed')));
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    file.dataset.role = 'backup-file';
    file.onchange = async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f || !window.confirm(t('backup.restoreConfirm'))) return;
      try {
        await store.importBackup(await f.text());
      } catch {
        showNotice(t('backup.invalid'));
      }
    };
    const restore = el('button', { type: 'button', textContent: t('backup.restore') });
    restore.onclick = () => file.click();
    return [el('p', { className: 'muted', textContent: t('backup.explain') }), save, restore, file];
  };

  const buildFailure = (message: string) => {
    const text = el('p', { textContent: message });
    text.dataset.role = 'engine-error';
    panel.replaceChildren(el('div', { className: 'menu-head panel-screen' }, el('h1', { textContent: t('menu.title') }), text, deleteButton()));
  };

  const build = (s: GameState) => {
    const players = select('players', t('menu.players'), [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], String(s.players || 1), () => {});
    const newGame = el('button', { type: 'button', textContent: t('menu.newGame') });
    newGame.onclick = () => {
      bridge.command(Command.SetPlayers, Number((players.querySelector('select') as HTMLSelectElement).value));
      bridge.command(Command.NewGame);
      close();
    };
    const cont = el('button', { type: 'button', className: 'primary', textContent: t('menu.continue') });
    cont.onclick = () => close();

    const parts: HTMLElement[] = [
      el('div', { className: 'menu-head panel-screen' }, el('h1', { textContent: t('menu.title') }), el('div', { className: 'row' }, cont)),
      section(t('menu.newGame'), players, newGame),
      section(
        t('menu.sound'),
        toggle('sounds', t('menu.sounds'), s.sounds, (v) => bridge.command(Command.SetSounds, v ? 1 : 0)),
        volumeSlider('soundVolume', t('menu.soundVolume'), s.soundVolume, (v) => bridge.command(Command.SetSoundVolume, v)),
        toggle('music', t('menu.music'), s.music, (v) => bridge.command(Command.SetMusic, v ? 1 : 0)),
        volumeSlider('musicVolume', t('menu.musicVolume'), s.musicVolume, (v) => bridge.command(Command.SetMusicVolume, v)),
      ),
    ];

    if (touch) {
      const o = touch.getOptions();
      parts.push(
        section(
          t('menu.touch'),
          toggle('showNudge', t('menu.showNudge'), o.showNudge, (v) => touch!.setOptions({ showNudge: v })),
          toggle('swapSides', t('menu.swapSides'), o.swapSides, (v) => touch!.setOptions({ swapSides: v })),
          toggle('haptics', t('menu.haptics'), o.haptics, (v) => touch!.setOptions({ haptics: v })),
          ...motionToggle(o.motionNudge),
          slider('plungerScale', t('menu.plungerSize'), o.plungerScale, 0.75, 1.5, 0.25, (v) => touch!.setOptions({ plungerScale: v })),
          helpButton(),
        ),
      );
    }

    const langs = (s.languages ?? []).filter((l) => !NEEDS_FONT.has(l.short));
    parts.push(
      section(
        t('menu.language'),
        select('language', t('menu.gameLanguage'), langs.map((l) => [String(l.index), l.name]), String(s.language), (v) =>
          bridge.command(Command.SetLanguage, Number(v)),
        ),
        select('uiLanguage', t('menu.uiLanguage'), [['es', 'Español'], ['en', 'English']], getLocale(), (v) => {
          setLocale(v as Locale);
          location.reload();
        }),
      ),
    );

    const display: HTMLElement[] = [
      toggle('topDown', t('menu.topDown'), !!s.topDown, (v) => bridge.command(Command.SetTopDownView, v ? 1 : 0)),
      el('p', { className: 'muted', textContent: t('menu.topDownNote') }),
    ];
    if (s.fullTilt && s.maxResolution > 0) {
      const res: [string, string][] = [['-1', t('menu.resolutionAuto')], ['0', '640×480'], ['1', '800×600'], ['2', '1024×768']];
      display.push(
        select('resolution', t('menu.resolution'), res.slice(0, s.maxResolution + 2), String(s.resolution), (v) =>
          bridge.command(Command.SetResolution, Number(v)),
        ),
        el('p', { className: 'muted', textContent: t('menu.reloadNote') }),
      );
    }
    parts.push(section(t('menu.display'), ...display));

    const scores = el('ol', {}, ...(s.highScores ?? []).filter((h) => h.score > 0).map((h) => el('li', { textContent: `${h.name} — ${h.score.toLocaleString(getLocale())}` })));
    const scoresBox = el('div', {}, scores.children.length ? scores : el('p', { className: 'muted', textContent: t('menu.noScores') }));
    scoresBox.dataset.role = 'high-scores';
    parts.push(section(t('menu.highScores'), scoresBox));

    if (s.keys && bridge.captureKey && hasKeyboard()) parts.push(keysSection(s.keys));
    parts.push(section(t('menu.data'), ...backupButtons(), deleteButton()));
    for (const x of extras) parts.push(x());
    panel.replaceChildren(...parts);
  };

  // Nudge by jolting the phone; on iPhone the browser asks for the motion sensor first.
  function motionToggle(on: boolean): HTMLElement[] {
    if (!('DeviceMotionEvent' in globalThis)) return [];
    const label = toggle('motionNudge', t('menu.motionNudge'), on, async (v) => {
      if (!v) return touch!.setOptions({ motionNudge: false });
      if (await requestMotionPermission()) return touch!.setOptions({ motionNudge: true });
      const input = label.querySelector('input')!;
      input.checked = false;
      label.querySelector('.onoff')!.textContent = 'OFF';
      showNotice(t('menu.motionDenied'));
    });
    return [label];
  }

  // The help card over the paused game; closing it comes back to the menu.
  function helpButton() {
    const b = el('button', { type: 'button', textContent: t('help.open') });
    b.onclick = () => {
      screen.hidden = true;
      showTouchHelp(root, null, () => (screen.hidden = false));
    };
    return b;
  }

  const open = () => {
    if (failure !== null) {
      // The engine is stopped: do not call into it.
      touch?.setEnabled(false);
      buildFailure(failure);
      screen.hidden = false;
      button.hidden = false;
      return;
    }
    bridge.command(Command.Pause, 1);
    touch?.setEnabled(false);
    build(bridge.getState());
    screen.hidden = false;
    button.hidden = true;
  };
  const close = () => {
    cancelCapture();
    screen.hidden = true;
    button.hidden = false;
    touch?.setEnabled(true);
    bridge.command(Command.Pause, 0);
  };
  button.onclick = open;

  return {
    open,
    close,
    setTouch: (tc) => (touch = tc),
    addSection: (b) => extras.push(b),
    showError: (message) => {
      failure = message;
      open();
    },
  };
}
