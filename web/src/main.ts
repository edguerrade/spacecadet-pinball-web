import './styles.css';
import { loadEngine } from './engine';

async function boot() {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const engine = await loadEngine(canvas);
  engine.bridge.on('error', (d) => console.error('Engine error:', d.title, d.message));
  engine.bridge.on('ready', () => ((window as any).__pinballReady = true));
  // Test/debug handle: lets end-to-end tests drive the engine.
  (window as any).__pinballEngine = engine;

  if (engine.hasGameData()) {
    engine.start();
    return;
  }
  const screen = document.createElement('section');
  screen.className = 'screen';
  screen.dataset.screen = 'import';
  ui.replaceChildren(screen);
}

boot();
