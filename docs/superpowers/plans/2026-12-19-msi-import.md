# MSI Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The import screen accepts the original `.msi` installer and extracts the game files from it in the browser.

**Architecture:** Three small pure readers under `web/src/data/msi/` (CFB container → MSI tables → CAB/MSZIP), combined by `filesFromMsi()` into `ImportedFile[]`, which `expandArchives()` in `sources.ts` feeds to the existing `detectDataSet`. The MSI code is loaded with a dynamic `import()` only when a `.msi` is seen.

**Tech Stack:** TypeScript, fflate 0.8.4 (`inflateSync(data, { dictionary })`, `deflateSync(data, { dictionary })` in tests), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-msi-import-design.md`

## Global Constraints

- No new dependencies. No game data (Microsoft files) in the repo, CI or deploy; tests build synthetic MSI/CAB in code.
- The `.msi` is never executed and never leaves the browser.
- Unsupported compression (LZX = type 3, Quantum = type 2) → error `import.error.msi-compression`; unreadable → `import.error.msi-read`. Both in es and en, suggesting the loose files.
- Initial bundle must not grow: MSI code only via dynamic `import('./msi')`.
- All user-facing copy in Spanish and English.

## Review Focus

- A `.msi` among other files (e.g. dropped with a `.zip`) → all are expanded and merged. Test in Task 4.
- MSI `FileName` with `SHORT~1.DAT|LongName.dat` and with no `|` → long part, or whole value. Test in Task 2.
- CAB folder with several data blocks, back-references across block boundaries → byte-exact output (dictionary carry-over). Test in Task 3.
- CAB file spanning two folders/blocks or with offset inside a folder → correct slice. Test in Task 3 (two files in one folder, one in a second folder).
- File table unreadable → fall back to CAB names, not fail. Test in Task 4.

---

### Task 1: CFB (compound file) reader

**Files:**
- Create: `web/src/data/msi/cfb.ts`
- Create: `web/tests/unit/msi/build-cfb.ts` (test-only writer: v3, 512-byte sectors, regular streams only — streams < 4096 bytes are padded to 4096 so no mini-stream is needed, plus one test with a real mini-stream)
- Test: `web/tests/unit/msi/cfb.test.ts`

**Interfaces:**
- Produces: `readCfb(bytes: Uint8Array): Map<string, Uint8Array>` — every stream in the root storage, keyed by its raw UTF-16 name (MSI-encoded, undecoded). Throws `Error('not-cfb')` on bad signature.
- Produces (test): `buildCfb(streams: { name: string; data: Uint8Array }[]): Uint8Array`.

- [ ] Step 1: Tests: `reads every root stream back byte-exact` (3 streams, sizes 10, 5000, 70000 — 70000 needs FAT chains past one DIFAT-free FAT sector and >1 FAT sector); `reads small streams from the mini stream` (one stream of 100 bytes written through the mini-stream path); `rejects a file without the CFB signature` → throws `not-cfb`.
- [ ] Step 2: Run `npx vitest run tests/unit/msi/cfb.test.ts` — FAIL (module missing).
- [ ] Step 3: Implement: header (sector shift, mini cutoff 4096, first dir sector, first mini-FAT sector, DIFAT in header + DIFAT chain), FAT chains, directory red-black tree walked as a flat list filtered to children of root (walk left/right/child from root.child), mini stream via root entry's chain. Guard every chain walk against loops (max steps = sector count).
- [ ] Step 4: Run tests — PASS.
- [ ] Step 5: Commit `feat(web): compound file reader for .msi import`.

### Task 2: MSI tables (names and cabinets)

**Files:**
- Create: `web/src/data/msi/tables.ts`
- Test: `web/tests/unit/msi/tables.test.ts` (extends `build-cfb.ts` helpers with `encodeMsiName`, `buildStringPool`, `buildFileTable`)

**Interfaces:**
- Consumes: `readCfb`.
- Produces: `decodeMsiStreamName(raw: string): string` (chars 0x3800–0x47FF encode two of `0-9A-Za-z._`, 0x4800 encodes one, 0x4840 is the table prefix `!`); `readMsiFileNames(streams: Map<string, Uint8Array>): Map<string, string>` (File key → long file name; empty map if tables missing/unreadable); `findCabinets(streams): Uint8Array[]` (streams whose data starts with `MSCF`).

- [ ] Step 1: Tests: `decodes table and stream names` (`!File`, `!_StringPool`, `Data1.cab`); `maps File keys to long names` with rows `pinball.dat → PINBALL.DAT`, `snd1 → SOUND1~1.WAV|Sound1.wav` → `Sound1.wav`; `string pool with long string refs (3-byte refs)` (pool header flag 0x8000 in codepage word → 3-byte string indices); `finds embedded cabinets by signature`; `missing File table → empty map`.
- [ ] Step 2: Run — FAIL.
- [ ] Step 3: Implement. `_StringPool`: u16 codepage+flags, u16 then pairs (len u16, refcount u16); len 0 with refcount ≠ 0 means next pair holds a 32-bit length. `_StringData`: concatenated bytes, decode as windows-1252 (`TextDecoder('windows-1252')`). `File` table is column-major; columns: File (str), Component_ (str), FileName (str), FileSize (i4), Version (str), Language (str), Attributes (i2), Sequence (i2 — i4 if schema says, use row count from byte length: row size = 6 string refs + 4 + 2 + 2 with 2-byte refs, 3-byte refs when long-ref flag). Row count = length / row size.
- [ ] Step 4: Run — PASS.
- [ ] Step 5: Commit `feat(web): read file names from the .msi tables`.

### Task 3: CAB extractor (MSZIP)

**Files:**
- Create: `web/src/data/msi/cab.ts`
- Create: `web/tests/unit/msi/build-cab.ts` (writer: MSZIP blocks of ≤ 32768 uncompressed bytes, each `CK` + `deflateSync(block, { dictionary: previous 32 KiB of the folder })`; option for compression type 3 to test LZX rejection)
- Test: `web/tests/unit/msi/cab.test.ts`

**Interfaces:**
- Produces: `extractCab(bytes: Uint8Array): { name: string; data: Uint8Array }[]`; throws `Error('unsupported-compression')` for types other than 0 (none) and 1 (MSZIP), `Error('bad-cab')` on bad signature/truncation.

- [ ] Step 1: Tests: `extracts files from several MSZIP blocks byte-exact` (folder 0: files of 50 000 and 20 000 bytes of repetitive pseudo-random data so matches cross block boundaries; folder 1: one 1 000-byte file); `extracts stored (uncompressed) folders`; `rejects LZX` → `unsupported-compression`; `rejects garbage` → `bad-cab`.
- [ ] Step 2: Run — FAIL.
- [ ] Step 3: Implement: CFHEADER (honour reserve fields when flag 4), CFFOLDER list, CFFILE list (name NUL-terminated, UTF-8 if attrib 0x80 else latin1), decompress each folder once: for every CFDATA skip `CK`, `inflateSync(raw, { dictionary: last 32 KiB of folder output so far })`; slice files by `uoffFolderStart`/`cbFile`.
- [ ] Step 4: Run — PASS.
- [ ] Step 5: Commit `feat(web): extract MSZIP cabinets for .msi import`.

### Task 4: `filesFromMsi`, import wiring and copy

**Files:**
- Create: `web/src/data/msi/index.ts`
- Modify: `web/src/data/sources.ts` (`expandZips` → `expandArchives`, handles `.zip` and `.msi`), `web/src/ui/import-screen.ts` (accept `.msi`, status `import.extracting` while expanding, map errors), `web/src/i18n/es.json`, `web/src/i18n/en.json`
- Test: `web/tests/unit/msi/msi.test.ts`, `web/tests/unit/sources.test.ts` (existing or new), `web/tests/unit/import-screen.test.ts` (existing)

**Interfaces:**
- Consumes: `readCfb`, `readMsiFileNames`, `findCabinets`, `extractCab`.
- Produces: `filesFromMsi(bytes: Uint8Array): ImportedFile[]` (paths = long names from the File table, else CAB names; throws `Error('msi-read')` or `Error('unsupported-compression')`); `expandArchives(files: ImportedFile[]): Promise<ImportedFile[]>`.
- Copy: es `import.drop` → «Arrastra aquí la carpeta «Pinball», un .zip o el instalador .msi»; `import.extracting` «Extrayendo el instalador…» / «Extracting the installer…»; `import.error.msi-read` «No se ha podido leer el instalador .msi. Prueba a subir los archivos sueltos.» / «The .msi installer could not be read. Try uploading the loose files instead.»; `import.error.msi-compression` «Este instalador usa una compresión que no se puede abrir aquí. Sube los archivos sueltos del juego.» / «This installer uses a compression that cannot be opened here. Upload the loose game files instead.»; en `import.drop` likewise.

- [ ] Step 1: Tests: `filesFromMsi` on a synthetic MSI (File table + `Data1.cab` with keys `pinball.dat`, `snd1`) → paths `PINBALL.DAT`, `Sound1.wav`; without File table → CAB names; LZX cab → `unsupported-compression`; non-CFB bytes → `msi-read`. `expandArchives` with a `.msi`, a `.zip` and a loose `.wav` → all merged; feeding the synthetic MSI (with a valid fake .dat header) through `detectDataSet` → `ok`. Import screen: input `accept` contains `.msi`; an LZX msi shows `import.error.msi-compression`.
- [ ] Step 2: Run — FAIL.
- [ ] Step 3: Implement; `expandArchives` does `const { filesFromMsi } = await import('./msi')` only when a `.msi` is present.
- [ ] Step 4: Run `npx vitest run` and `npx tsc --noEmit` — all PASS. `npx vite build` → a separate chunk for msi; main chunk size unchanged ±1 KB.
- [ ] Step 5: Commit `feat(web): import the original .msi installer`.

### Task 5: Real-installer e2e and checklist

**Files:**
- Create: `web/tests/e2e/msi-real-data.spec.ts` (skipped unless `TEST_MSI` set)
- Modify: `docs/release-checklist.md` (row «Importar el instalador .msi» in manual tests; result in section 2)

- [ ] Step 1: Test: set `TEST_MSI` file on `input[data-input="files"]`, expect detected message, click Play, wait `__pinballReady`, launch a ball after 8 s, `getState().gameMode === 1`, no `pinball:error`.
- [ ] Step 2: Run with `TEST_MSI=/root/.claude/uploads/.../pinball.msi` — PASS. Full e2e suite PASS.
- [ ] Step 3: Update checklist; commit `test(web): import the real .msi end to end`; push; check CI.
