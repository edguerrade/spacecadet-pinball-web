import { describe, it, expect, vi } from 'vitest';
import { renderImportScreen } from '../../src/ui/import-screen';
import { syntheticMsi } from './msi/fixture';

const pick = (root: HTMLElement, file: File) => {
  const input = root.querySelector('input[data-input="files"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
};

describe('import screen with an .msi', () => {
  it('accepts .msi files in the picker', () => {
    const root = document.createElement('div');
    renderImportScreen(root, () => {});
    expect((root.querySelector('input[data-input="files"]') as HTMLInputElement).accept).toContain('.msi');
  });

  it('detects the game in an installer and offers to play', async () => {
    const root = document.createElement('div');
    const done = vi.fn();
    renderImportScreen(root, done);
    pick(root, new File([syntheticMsi() as BlobPart], 'pinball.msi'));
    await vi.waitFor(() => expect(root.querySelector('.ok')).not.toBeNull());
  });

  it('explains when the installer uses an unsupported compression', async () => {
    const root = document.createElement('div');
    renderImportScreen(root, () => {});
    pick(root, new File([syntheticMsi({ compression: 3 }) as BlobPart], 'pinball.msi'));
    await vi.waitFor(() => expect(root.querySelector('[data-role="error"]')?.textContent).toMatch(/compresi|compression/i));
  });

  it('explains when the installer cannot be read', async () => {
    const root = document.createElement('div');
    renderImportScreen(root, () => {});
    pick(root, new File([new Uint8Array(1024)], 'broken.msi'));
    await vi.waitFor(() => expect(root.querySelector('[data-role="error"]')?.textContent).toMatch(/\.msi/));
  });
});

describe('import screen layout', () => {
  it('groups the card into three panel screens: title, files, help', () => {
    const root = document.createElement('div');
    renderImportScreen(root, () => {});
    const screens = [...root.querySelectorAll('.card > *')].filter((e) => !(e instanceof HTMLInputElement));
    expect(screens.length).toBe(3);
    for (const s of screens) expect(s.classList.contains('panel-screen')).toBe(true);
    expect(screens[0].querySelector('h1')).not.toBeNull();
    expect(screens[1].querySelector('.dropzone')).not.toBeNull();
    expect(screens[1].querySelector('.status')).not.toBeNull();
    expect(screens[2].querySelector('details')).not.toBeNull();
  });
});
