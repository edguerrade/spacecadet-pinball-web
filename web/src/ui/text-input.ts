// Text entry for engine dialogs (the high-score name), on every device.
// ImGui draws its text field on the canvas, which cannot open the phone's
// keyboard. While the engine wants text, a real <input> is shown (focused on
// desktop; tapping it opens the keyboard on phones), and every change is replayed in the engine as typed
// text plus backspaces (so autocorrect and predictive text also work).
import type { Bridge } from '../bridge';
import { t } from '../i18n';
import { el } from './dom';

const MAX_NAME = 31; // high-score names are 32 bytes with the terminator

export function installTextInput(
  bridge: Pick<Bridge, 'on' | 'typeText' | 'pressKey'>,
  root: HTMLElement = document.getElementById('ui') ?? document.body,
): void {
  const input = el('input', {
    type: 'text',
    maxLength: MAX_NAME,
    autocomplete: 'off',
    spellcheck: false,
    enterKeyHint: 'done',
  });
  input.dataset.role = 'name-input';
  input.setAttribute('autocapitalize', 'characters');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('aria-label', t('name.label'));
  const ok = el('button', { type: 'submit', className: 'primary', textContent: t('name.ok') });
  const form = el('form', { className: 'name-entry' }, el('label', {}, el('span', { textContent: t('name.label') }), input), ok);
  form.dataset.role = 'name-entry';
  form.hidden = true;
  root.append(form);

  let sent: string[] = [];
  const sync = () => {
    const now = Array.from(input.value);
    let same = 0;
    while (same < sent.length && same < now.length && sent[same] === now[same]) same++;
    for (let i = same; i < sent.length; i++) bridge.pressKey('backspace');
    const added = now.slice(same).join('');
    if (added) bridge.typeText(added);
    sent = now;
  };
  input.addEventListener('input', sync);
  // The engine reads the keyboard from window; keep these keys to the field.
  for (const name of ['keydown', 'keyup', 'keypress']) input.addEventListener(name, (e) => e.stopPropagation());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    sync();
    bridge.pressKey('enter');
  });

  bridge.on('textinput', (d) => {
    const active = Boolean(d?.active);
    if (active === !form.hidden) return;
    form.hidden = !active;
    input.value = '';
    sent = [];
    if (active) input.focus();
    else input.blur();
  });
}
