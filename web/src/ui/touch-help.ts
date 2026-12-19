// "How to play" card for touch screens: shown on the first visit, and from the menu.
import { el } from './dom';
import { t } from '../i18n';

const SEEN_KEY = 'scp.touchHelpSeen';

export function showTouchHelp(
  root: HTMLElement,
  touch: { setEnabled(on: boolean): void } | null,
  onClose: () => void = () => touch?.setEnabled(true),
): HTMLElement {
  touch?.setEnabled(false);
  const close = el('button', { type: 'button', className: 'primary', textContent: t('help.close') });
  const help = el(
    'div',
    { className: 'touch-help', role: 'dialog' },
    el('div', { className: 'touch-help-zone left', textContent: t('help.zoneLeft') }),
    el('div', { className: 'touch-help-zone right', textContent: t('help.zoneRight') }),
    el(
      'div',
      { className: 'touch-help-card card' },
      el('div', { className: 'panel-screen' }, el('h2', { textContent: t('help.title') }),
        el('ul', {},
          el('li', { textContent: t('help.flippers') }),
          el('li', { textContent: t('help.plunger') }),
          el('li', { textContent: t('help.nudge') }),
          el('li', { textContent: t('help.menu') }),
        ),
      ),
      close,
    ),
  );
  help.setAttribute('aria-label', t('help.title'));
  close.onclick = () => {
    help.remove();
    localStorage.setItem(SEEN_KEY, '1');
    onClose();
  };
  root.append(help);
  close.focus();
  return help;
}

/** Shows the card unless it was already seen on this device. */
export function maybeShowTouchHelp(root: HTMLElement, touch: { setEnabled(on: boolean): void } | null): boolean {
  if (localStorage.getItem(SEEN_KEY)) return false;
  showTouchHelp(root, touch);
  return true;
}
