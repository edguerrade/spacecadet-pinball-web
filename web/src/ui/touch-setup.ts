// Creates the touch controls on touch devices (or after the first touch).
import type { Bridge } from '../bridge';
import { TouchController, loadTouchOptions } from './touch';

export function setupTouch(bridge: Bridge, onCreate: (c: TouchController) => void = () => {}): void {
  let controller: TouchController | null = null;
  const create = () => {
    if (controller) return;
    const root = document.createElement('div');
    root.id = 'touch-root';
    document.body.insertBefore(root, document.getElementById('ui'));
    controller = new TouchController(root, (a, d) => bridge.input(a, d), loadTouchOptions());
    bridge.on('layout', (d) => d?.board && controller!.setBoard(d.board));
    bridge.on('tilt', () => controller!.tilt());
    bridge.on('dialog', (d) => controller!.setPassThrough(Boolean(d?.open)));
    onCreate(controller);
  };
  if (matchMedia('(pointer: coarse)').matches) create();
  else window.addEventListener('touchstart', create, { once: true, passive: true });
}
