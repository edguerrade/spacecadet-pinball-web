// First-visit screen: lets the user hand over their own game files.
import { detectDataSet, type DetectOk, type ImportedFile } from '../data/detect';
import { expandArchives, filesFromDataTransfer, filesFromFileList, isMsi } from '../data/sources';
import { t } from '../i18n';
import { el } from './dom';

export function renderImportScreen(root: HTMLElement, onDone: (r: DetectOk) => void): void {
  const status = el('div', { className: 'status' });
  status.setAttribute('aria-live', 'polite');

  const filesInput = el('input', { type: 'file', multiple: true, accept: '.dat,.wav,.mid,.mds,.zip,.msi', hidden: true });
  filesInput.dataset.input = 'files';
  const folderInput = el('input', { type: 'file', hidden: true });
  folderInput.dataset.input = 'folder';
  folderInput.setAttribute('webkitdirectory', '');
  const folderSupported = 'webkitdirectory' in folderInput;

  const pickFiles = el('button', { type: 'button', className: 'primary', textContent: t('import.pickFiles') });
  pickFiles.onclick = () => filesInput.click();
  const pickFolder = el('button', { type: 'button', textContent: t('import.pickFolder') });
  pickFolder.onclick = () => folderInput.click();
  pickFolder.hidden = !folderSupported;

  const drop = el('div', { className: 'dropzone' }, el('p', { textContent: t('import.drop') }), el('div', { className: 'row' }, pickFiles, pickFolder));

  const where = el(
    'details',
    {},
    el('summary', { textContent: t('import.whereTitle') }),
    el('p', { textContent: t('import.whereBody') }),
    el('ul', {}, el('li', { textContent: t('import.whereXp') }), el('li', { textContent: t('import.whereOld') }), el('li', { textContent: t('import.whereFt') })),
  );

  const card = el(
    'div',
    { className: 'card' },
    el('div', { className: 'panel-screen' }, el('h1', { textContent: t('app.title') }), el('p', { textContent: t('import.intro') })),
    el('div', { className: 'panel-screen' }, drop, status),
    el('div', { className: 'panel-screen' }, where, el('p', { className: 'muted', textContent: t('import.privacy') })),
    filesInput,
    folderInput,
  );
  const screen = el('section', { className: 'screen' }, card);
  screen.dataset.screen = 'import';
  root.replaceChildren(screen);

  const handle = async (load: () => Promise<ImportedFile[]>) => {
    status.replaceChildren(el('p', { textContent: t('import.reading') }));
    let result;
    try {
      const files = await load();
      if (files.some(isMsi)) status.replaceChildren(el('p', { textContent: t('import.extracting') }));
      result = detectDataSet(await expandArchives(files));
    } catch (e) {
      const reason = e instanceof Error ? e.message : '';
      if (reason === 'unsupported-compression') return showError(t('import.error.msi-compression'));
      if (reason === 'msi-read') return showError(t('import.error.msi-read'));
      return showError(t('import.error.read'));
    }
    if (!result.ok) return showError(t(`import.error.${result.error}`));
    showDetected(result);
  };

  const showError = (msg: string) => {
    const p = el('p', { className: 'error', textContent: msg });
    p.dataset.role = 'error';
    status.replaceChildren(p);
  };

  const showDetected = (r: DetectOk) => {
    const play = el('button', { type: 'button', className: 'primary', textContent: t('import.play') });
    play.onclick = () => onDone(r);
    status.replaceChildren(
      el('p', { className: 'ok', textContent: t('import.detected', { kind: t(`kind.${r.kind}`) }) }),
      ...r.warnings.map((w) => el('p', { className: 'warning', textContent: t(`import.warning.${w}`) })),
      play,
    );
    play.focus();
  };

  filesInput.onchange = () => filesInput.files && handle(() => filesFromFileList(filesInput.files!));
  folderInput.onchange = () => folderInput.files && handle(() => filesFromFileList(folderInput.files!));
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('over');
  };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    if (e.dataTransfer) {
      const dt = e.dataTransfer;
      handle(() => filesFromDataTransfer(dt));
    }
  };
}
