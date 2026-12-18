// Short, non-blocking message at the bottom of the screen.
import { el } from './dom';

export function showNotice(text: string, ms = 5000, root: HTMLElement = document.getElementById('ui') ?? document.body): HTMLElement {
  const n = el('div', { className: 'notice', textContent: text, role: 'status' });
  root.append(n);
  if (ms > 0) setTimeout(() => n.remove(), ms);
  return n;
}
