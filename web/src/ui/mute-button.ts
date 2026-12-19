// Quick music mute next to the menu button: silences the music without opening
// the menu or pausing. The music keeps playing at volume 0, so unmuting resumes
// it where it was; the music volume option itself is not changed.
import { Command, type Bridge } from '../bridge';
import { t } from '../i18n';
import { el } from './dom';

const STORAGE_KEY = 'scp.musicMuted';

export function installMuteButton(
  bridge: Pick<Bridge, 'command'>,
  root: HTMLElement = document.getElementById('ui') ?? document.body,
): void {
  const button = el('button', { type: 'button', className: 'menu-button mute-button' });
  button.dataset.role = 'mute-button';
  let muted = localStorage.getItem(STORAGE_KEY) === '1';
  const show = () => {
    button.textContent = muted ? '🔇' : '🔊';
    button.setAttribute('aria-pressed', String(muted));
    button.setAttribute('aria-label', t(muted ? 'mute.off' : 'mute.on'));
  };
  button.onclick = () => {
    muted = !muted;
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    bridge.command(Command.SetMusicMuted, muted ? 1 : 0);
    show();
  };
  show();
  root.append(button);
  if (muted) bridge.command(Command.SetMusicMuted, 1);
}
