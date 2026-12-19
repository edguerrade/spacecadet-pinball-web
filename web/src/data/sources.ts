// Turns the different ways a user can hand us files into ImportedFile[].
import { unzipSync } from 'fflate';
import type { ImportedFile } from './detect';

const readFile = async (f: File): Promise<Uint8Array> => new Uint8Array(await f.arrayBuffer());

export async function filesFromFileList(list: FileList | File[]): Promise<ImportedFile[]> {
  const out: ImportedFile[] = [];
  for (const f of Array.from(list)) {
    out.push({ path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name, data: await readFile(f) });
  }
  return out;
}

export async function filesFromZip(file: File | Blob): Promise<ImportedFile[]> {
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  return Object.entries(entries)
    .filter(([path]) => !path.endsWith('/'))
    .map(([path, data]) => ({ path, data }));
}

export const isMsi = (f: ImportedFile) => /\.msi$/i.test(f.path);

// Expands .zip archives and .msi installers into the files they contain. The .msi reader
// is only downloaded when an installer is actually given.
export async function expandArchives(files: ImportedFile[]): Promise<ImportedFile[]> {
  const out: ImportedFile[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.path)) out.push(...(await filesFromZip(new Blob([f.data as BlobPart]))));
    else if (isMsi(f)) {
      const { filesFromMsi } = await import('./msi');
      out.push(...filesFromMsi(f.data));
    } else out.push(f);
  }
  return out;
}

// Drag & drop: walks dropped folders (Chromium, Firefox, Safari support webkitGetAsEntry).
export async function filesFromDataTransfer(dt: DataTransfer): Promise<ImportedFile[]> {
  const entries = Array.from(dt.items)
    .map((i) => i.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e);
  if (entries.length === 0) return filesFromFileList(dt.files);
  const out: ImportedFile[] = [];
  const walk = async (entry: FileSystemEntry, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
      out.push({ path: prefix + entry.name, data: await readFile(file) });
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      let batch: FileSystemEntry[];
      do {
        batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
        for (const child of batch) await walk(child, prefix + entry.name + '/');
      } while (batch.length > 0);
    }
  };
  for (const e of entries) await walk(e, '');
  return out;
}
