/**
 * Writes the Library as Markdown files into the folder the person chose in Settings (rules in
 * core/libraryMarkdown.ts). Only this computer is involved: nothing is sent.
 *
 * - All file work is asynchronous, one pass at a time, so a slow or dropped network folder never
 *   freezes the app's windows. Changes that arrive during a pass get one more pass after it.
 * - The folder is never created or re-created: one the person deleted or unplugged is skipped, and
 *   the app's own Library is unaffected either way.
 * - Each file is written whole to a temporary name and renamed over the old one, so a crash leaves
 *   the previous version, never half a file. A file whose text hasn't changed and is still there
 *   isn't rewritten.
 * - The only files ever removed are this app's own lesson files for lessons the person forgot.
 */
import { lstat, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { LocalEvent } from '../core/learning';
import { hasLessonFile, LESSON_FILE_NAME, lessonFileId, lessonFileName, lessonMarkdown } from '../core/libraryMarkdown';

export interface LibraryFolderResult {
  /** False when the folder is gone (deleted, renamed or on an unplugged drive). */
  found: boolean;
  written: number;
  removed: number;
  failed: number;
}

/** What this run of the app last wrote into `cacheFolder`, per file name, so unchanged lessons aren't rewritten. */
let cacheFolder = '';
const written = new Map<string, string>();
/** The forgotten ids the last pass already cleaned up, so the folder is listed only when that changes. */
let cleanedForgotten = '';

/** Choosing a folder (even the same one again) writes every lesson afresh. */
export function forgetWritten(): void {
  cacheFolder = '';
  written.clear();
  cleanedForgotten = '';
}

async function exists(file: string): Promise<boolean> {
  try {
    await lstat(file);
    return true;
  } catch {
    return false;
  }
}

async function writeWhole(file: string, text: string): Promise<void> {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`);
  try {
    // `wx`: a fresh file, never through a link someone left at that name.
    await writeFile(temporary, text, { mode: 0o600, flag: 'wx' });
    await rename(temporary, file);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}

async function syncOnce({ folder, events, forgottenIds, stillChosen }: ReturnType<LibraryRead>): Promise<LibraryFolderResult> {
  const result: LibraryFolderResult = { found: false, written: 0, removed: 0, failed: 0 };
  result.found = await stat(folder).then((info) => info.isDirectory(), () => false);
  if (!result.found || cacheFolder !== folder) forgetWritten();
  if (!result.found) return result;
  cacheFolder = folder;
  const kept = new Set<string>();
  for (const event of events) {
    if (!hasLessonFile(event)) continue;
    kept.add(lessonFileId(event.id));
    // Off, Erase everything or another folder while a slow pass runs: stop writing at once.
    if (!stillChosen()) return result;
    const name = lessonFileName(event);
    const file = path.join(folder, name);
    const text = lessonMarkdown(event);
    if (written.get(name) === text && await exists(file)) continue;
    try {
      await writeWhole(file, text);
      written.set(name, text);
      result.written += 1;
    } catch {
      written.delete(name);
      result.failed += 1;
    }
  }
  const forgotten = new Set(forgottenIds.map(lessonFileId).filter((id) => !kept.has(id)));
  const forgottenKey = [...forgotten].sort().join(',');
  if (forgotten.size === 0 || forgottenKey === cleanedForgotten) return result;
  let names: string[];
  try {
    names = await readdir(folder);
  } catch {
    return result;
  }
  let clean = true;
  for (const name of names) {
    if (!stillChosen()) return result;
    const id = LESSON_FILE_NAME.exec(name)?.[1];
    if (!id || !forgotten.has(id)) continue;
    const file = path.join(folder, name);
    try {
      if (!(await lstat(file)).isFile()) continue;
      await unlink(file);
      written.delete(name);
      result.removed += 1;
    } catch {
      result.failed += 1;
      clean = false;
    }
  }
  if (clean) cleanedForgotten = forgottenKey;
  return result;
}

type LibraryRead = () => { folder: string; events: readonly LocalEvent[]; forgottenIds: readonly string[]; stillChosen: () => boolean };

let running: Promise<LibraryFolderResult> | null = null;
/** At most one pass waits behind the running one; every caller that arrives meanwhile shares it. */
let queued: { promise: Promise<LibraryFolderResult>; resolve: (result: LibraryFolderResult) => void; read: LibraryRead } | null = null;

function start(read: LibraryRead): Promise<LibraryFolderResult> {
  running = syncOnce(read())
    .catch(() => ({ found: false, written: 0, removed: 0, failed: 0 }))
    .finally(() => {
      running = null;
      const next = queued;
      queued = null;
      if (next) void start(next.read).then(next.resolve);
    });
  return running;
}

/**
 * Brings the folder up to date with the Library: writes new and changed lessons and removes the files
 * of lessons in `forgottenIds`. Never rejects; a file that can't be written is counted in `failed`.
 * `read` is called when the pass starts, so a pass queued behind another sees the latest lessons.
 */
export function syncLibraryFolder(read: LibraryRead): Promise<LibraryFolderResult> {
  if (!running) return start(read);
  if (queued) {
    queued.read = read;
    return queued.promise;
  }
  // ES2022 lib has no Promise.withResolvers, so the executor hands its resolver out.
  let resolve!: (result: LibraryFolderResult) => void;
  const promise = new Promise<LibraryFolderResult>((done) => { resolve = done; });
  queued = { promise, resolve, read };
  return promise;
}
