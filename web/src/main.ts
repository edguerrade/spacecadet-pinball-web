import './styles.css';
import { loadEngine } from './engine';
import { renderImportScreen } from './ui/import-screen';
import { unlockAudio } from './audio/unlock';
import { writeDataSet, requestPersistentStorage } from './data/store';
import { getLocale, setLocale } from './i18n';

setLocale(getLocale());

async function boot() {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const engine = await loadEngine(canvas);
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

  if (engine.hasGameData()) {
    engine.start();
    return;
  }
  renderImportScreen(ui, async (result) => {
    writeDataSet(engine.fs, result);
    await engine.syncFs();
    requestPersistentStorage();
    ui.replaceChildren();
    engine.start();
  });
}

boot();
