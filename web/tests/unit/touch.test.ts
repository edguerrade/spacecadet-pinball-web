import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TouchController, type Action, type TouchOptions } from '../../src/ui/touch';

type Call = [Action, boolean];

function pointer(type: string, target: EventTarget, id: number, x = 0, y = 400) {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch' });
  target.dispatchEvent(e);
}

let root: HTMLElement;
let calls: Call[];
const opts: TouchOptions = { showNudge: true, plungerScale: 1, swapSides: false, haptics: false, motionNudge: false };

function make(o: Partial<TouchOptions> = {}) {
  calls = [];
  return new TouchController(root, (a, d) => calls.push([a, d]), { ...opts, ...o });
}

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  root = document.createElement('div');
  document.body.append(root);
  root.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 800, right: 400, bottom: 800, x: 0, y: 0, toJSON() {} });
});

const button = (a: string) => root.querySelector(`[data-action="${a}"]`)!;

describe('TouchController', () => {
  it('two fingers press both flippers and release them', () => {
    make();
    pointer('pointerdown', root, 1, 50);
    pointer('pointerdown', root, 2, 350);
    expect(calls).toEqual([['left', true], ['right', true]]);
    pointer('pointerup', window, 1);
    pointer('pointerup', window, 2);
    expect(calls.slice(2)).toEqual([['left', false], ['right', false]]);
  });

  it('a finger that slides to the other half keeps its flipper', () => {
    make();
    pointer('pointerdown', root, 1, 50);
    pointer('pointermove', window, 1, 350);
    pointer('pointerup', window, 1, 350);
    expect(calls).toEqual([['left', true], ['left', false]]);
  });

  it('keeps an action pressed while any finger holds it', () => {
    make();
    pointer('pointerdown', root, 1, 50);
    pointer('pointerdown', root, 2, 60);
    pointer('pointerup', window, 1);
    expect(calls).toEqual([['left', true]]);
    pointer('pointerup', window, 2);
    expect(calls).toEqual([['left', true], ['left', false]]);
  });

  it('pointercancel releases', () => {
    make();
    pointer('pointerdown', root, 1, 350);
    pointer('pointercancel', window, 1);
    expect(calls).toEqual([['right', true], ['right', false]]);
  });

  it('swapSides inverts the halves', () => {
    make({ swapSides: true });
    pointer('pointerdown', root, 1, 50);
    expect(calls).toEqual([['right', true]]);
  });

  it('the plunger button presses the plunger, not the right flipper', () => {
    make();
    pointer('pointerdown', button('plunger'), 1, 380, 780);
    expect(calls).toEqual([['plunger', true]]);
  });

  it('nudge buttons send nudges and can be hidden', () => {
    const c = make();
    pointer('pointerdown', button('nudgeUp'), 1, 200, 700);
    expect(calls).toEqual([['nudgeUp', true]]);
    c.setOptions({ showNudge: false });
    expect((button('nudgeUp') as HTMLElement).hidden).toBe(true);
  });

  it('disabling releases everything that is held', () => {
    const c = make();
    pointer('pointerdown', root, 1, 50);
    pointer('pointerdown', root, 2, 350);
    c.setEnabled(false);
    expect(calls.slice(2)).toEqual([['left', false], ['right', false]]);
    pointer('pointerdown', root, 3, 50);
    expect(calls.length).toBe(4);
  });

  it('vibrates on flipper press when haptics are on', () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    make({ haptics: true });
    pointer('pointerdown', root, 1, 50);
    expect(vibrate).toHaveBeenCalledWith(10);
  });

  it('nudges give a firmer buzz than flippers', () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    make({ haptics: true });
    pointer('pointerdown', button('nudgeLeft'), 1, 10, 400);
    expect(vibrate).toHaveBeenCalledWith(25);
  });

  it('a tilt gives a long buzz, only with haptics on', () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    make({ haptics: false }).tilt();
    expect(vibrate).not.toHaveBeenCalled();
    make({ haptics: true }).tilt();
    expect(vibrate).toHaveBeenCalledWith([60, 40, 120]);
  });

  it('with motion nudging on, a jolt of the phone sends a short nudge', () => {
    vi.useFakeTimers();
    const jolt = (x: number, y: number) => {
      const e = new Event('devicemotion');
      Object.assign(e, { acceleration: { x, y, z: 0 } });
      Object.defineProperty(e, 'timeStamp', { value: Date.now() });
      window.dispatchEvent(e);
    };
    const c = make({ motionNudge: false });
    jolt(20, 0);
    expect(calls).toEqual([]);
    c.setOptions({ motionNudge: true });
    jolt(20, 0);
    expect(calls).toEqual([['nudgeRight', true]]);
    vi.advanceTimersByTime(100);
    expect(calls).toEqual([['nudgeRight', true], ['nudgeRight', false]]);
    // Not while the menu is open (controls disabled).
    c.setEnabled(false);
    vi.advanceTimersByTime(1000);
    jolt(-20, 0);
    expect(calls.length).toBe(2);
    c.destroy();
    vi.useRealTimers();
  });

  it('saves options to localStorage', () => {
    const c = make();
    c.setOptions({ swapSides: true });
    expect(JSON.parse(localStorage.getItem('scp.touch')!).swapSides).toBe(true);
  });

  it('while an engine dialog is open, taps reach the canvas and held flippers are released', () => {
    const c = make();
    pointer('pointerdown', root, 1, 50);
    c.setPassThrough(true);
    expect(calls).toEqual([['left', true], ['left', false]]);
    expect(root.style.pointerEvents).toBe('none');
    expect(root.querySelector<HTMLElement>('.touch-layer')!.hidden).toBe(true);
    c.setPassThrough(false);
    expect(root.style.pointerEvents).toBe('');
    expect(root.querySelector<HTMLElement>('.touch-layer')!.hidden).toBe(false);
  });

  it('closing a dialog does not re-enable controls that were disabled for another reason', () => {
    const c = make();
    c.setEnabled(false);
    c.setPassThrough(true);
    c.setPassThrough(false);
    expect(root.querySelector<HTMLElement>('.touch-layer')!.hidden).toBe(true);
    pointer('pointerdown', root, 1, 50);
    expect(calls).toEqual([]);
  });
});
