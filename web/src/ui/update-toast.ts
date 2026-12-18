// Registers the service worker and offers a reload when a new version is ready.
import { registerSW } from 'virtual:pwa-register';
import { t } from '../i18n';
import { el } from './dom';

export function showUpdateToast(onReload: () => void, root: HTMLElement = document.getElementById('ui') ?? document.body): HTMLElement {
  const reload = el('button', { type: 'button', className: 'primary', textContent: t('update.reload') });
  reload.onclick = onReload;
  const toast = el('div', { className: 'notice update-toast', role: 'status' }, el('span', { textContent: t('update.available') }), reload);
  root.append(toast);
  return toast;
}

export function setupServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  const update = registerSW({
    onNeedRefresh: () => showUpdateToast(() => update(true)),
  });
}
