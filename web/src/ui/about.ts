// "About" section of the menu, fullscreen toggle and the one-time iOS install hint.
import { t } from '../i18n';
import { el } from './dom';

export function buildAboutSection(commit: string): HTMLElement {
  const link = (href: string, text: string) => el('a', { href, textContent: text, target: '_blank', rel: 'noopener' });
  return el(
    'section',
    { className: 'menu-section panel-screen about' },
    el('h2', { textContent: t('about.title') }),
    el('p', { textContent: t('about.legal') }),
    el('p', {}, t('about.engine') + ' ', link('https://github.com/k4zmu2a/SpaceCadetPinball', 'k4zmu2a/SpaceCadetPinball'), ' (MIT).'),
    el('p', {}, t('about.music') + ' ', link('https://freepats.zenvoid.org/', 'FreePats'), ' (GPL-2.0+).'),
    el('p', { className: 'muted', textContent: `${t('about.privacy')} · ${t('about.version')} ${commit}` }),
  );
}

export function buildFullscreenToggle(): HTMLElement | null {
  if (!document.fullscreenEnabled) return null;
  const b = el('button', { type: 'button', textContent: t('menu.fullscreen') });
  b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return b;
}

const IOS_HINT_KEY = 'scp.iosHint';

export function shouldShowIosInstallHint(userAgent = navigator.userAgent, standalone = isStandalone()): boolean {
  const isIos = /iPhone|iPad|iPod/.test(userAgent);
  if (!isIos || standalone || localStorage.getItem(IOS_HINT_KEY)) return false;
  localStorage.setItem(IOS_HINT_KEY, '1');
  return true;
}

function isStandalone(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;
}
