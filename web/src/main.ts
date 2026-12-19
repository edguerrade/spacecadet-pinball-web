import { regressionArgs } from './regression';
// Fonts (SIL OFL 1.1), Latin subset only, served from this site.
import '@fontsource/doto/latin-900.css';
import '@fontsource/archivo-black/latin-400.css';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import './styles.css';
import { loadEngine } from './engine';
import { renderImportScreen } from './ui/import-screen';
import { unlockAudio } from './audio/unlock';
import { writeDataSet, clearDataSet, requestPersistentStorage, persistAll, createSyncer } from './data/store';
import { installLifecycle } from './ui/lifecycle';
import type { TouchController } from './ui/touch';
import { renderMenu } from './ui/menu';
import { Command } from './bridge';
import { getLocale, setLocale, t } from './i18n';
import { prepareMusic } from './audio/music';
import { showNotice } from './ui/notice';
import { setupTouch } from './ui/touch-setup';
import { installTextInput } from './ui/text-input';
import { installMuteButton } from './ui/mute-button';
import { installResize, safeAreaTop } from './ui/resize';
import { installWakeLock } from './ui/wake-lock';
import { maybeShowTouchHelp } from './ui/touch-help';
import { setupServiceWorker } from './ui/update-toast';
import { buildAboutSection, buildFullscreenToggle, shouldShowIosInstallHint } from './ui/about';
import { el } from './ui/dom';
import { createBackup, downloadBackup, parseBackup, stageRestore } from './data/backup';

setLocale(getLocale());
setupServiceWorker();

async function boot() {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const engine = await loadEngine(canvas);
  // Every sync (option changes, game over, page hide, restart) goes through one queue.
  engine.syncFs = createSyncer(engine.syncFs);
  engine.bridge.on('error', (d) => console.error('Engine error:', d.title, d.message));
  engine.bridge.on('ready', () => ((window as any).__pinballReady = true));
  // Test/debug handle: lets end-to-end tests drive the engine.
  (window as any).__pinballEngine = engine;
  unlockAudio(engine.module);
  engine.bridge.on('sync', () => engine.syncFs());
  engine.bridge.on('restart', async () => {
    await engine.syncFs();
    location.reload();
  });

  const startGame = async () => {
    const music = await prepareMusic(engine.fs);
    if (music !== null && music !== 'ok') showNotice(t('music.unavailable'));
    const menu = renderMenu(ui, engine.bridge, null, {
      clear: async () => {
        clearDataSet(engine.fs);
        await engine.syncFs();
        location.reload();
      },
      exportBackup: async () => {
        // Write the latest scores and options to the settings file first.
        await persistAll(engine);
        downloadBackup(createBackup(engine.fs));
      },
      importBackup: async (text) => {
        stageRestore(parseBackup(text));
        await engine.syncFs();
        location.reload();
      },
    });
    const fullscreen = buildFullscreenToggle();
    if (fullscreen) menu.addSection(() => el('section', { className: 'menu-section panel-screen' }, el('h2', { textContent: t('menu.display') }), buildFullscreenToggle()!));
    menu.addSection(() => buildAboutSection(__APP_COMMIT__));
    if (shouldShowIosInstallHint()) showNotice(t('ios.hint'), 10000);
    let touchController: TouchController | null = null;
    installLifecycle(engine.bridge, () => persistAll(engine), () => touchController, () => menu.open());
    setupTouch(engine.bridge, (touch) => {
      touchController = touch;
      menu.setTouch(touch);
      engine.bridge.command(Command.SetHideImGuiMenu, 1);
      // First time on a touch screen: explain the controls.
      maybeShowTouchHelp(ui, touch);
    });
    // Name field for high scores: opens the phone keyboard, and on desktop gives a normal text box.
    installTextInput(engine.bridge);
    // Screen stays on while a ball is in play.
    installWakeLock(engine.bridge);
    engine.bridge.on('error', (d) => d?.fatal && menu.showError(t('engine.failed')));
    engine.start(regressionArgs(location.search));
    // After start: the engine's audio exists now, so a saved mute applies at once.
    installMuteButton(engine.bridge);
    installResize((w, h, dpr, top) => engine.bridge.resize(w, h, dpr, top), window, safeAreaTop());
  };

  if (engine.hasGameData()) {
    await startGame();
    return;
  }
  renderImportScreen(ui, async (result) => {
    writeDataSet(engine.fs, result);
    await engine.syncFs();
    requestPersistentStorage();
    ui.replaceChildren();
    await startGame();
  });
}

boot();
