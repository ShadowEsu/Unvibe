/**
 * Writes the Library as Markdown files into the folder the person chose in Settings (rules in
 * core/libraryMarkdown.ts). Only this computer is involved: nothing is sent.
 *
 * - The folder is never created or re-created: one the person deleted or unplugged is skipped, and
 *   the app's own Library is unaffected either way.
 * - Each file is written whole to a temporary name and renamed over the old one, so a crash leaves
 *   the previous version, never half a file. A file whose text hasn't changed isn't rewritten.
 * - The only files ever removed are this app's own lesson files for lessons the person forgot.
 */
import { lstatSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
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

/** What this run of the app last wrote, per folder and file, so unchanged lessons aren't rewritten. */
let writtenFolder = '';
const written = new Map<string, string>();

function isFolder(folder: string): boolean {
  try {
    return statSync(folder).isDirectory();
  } catch {
    return false;
  }
}

function writeWhole(file: string, text: string): void {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`);
  // `wx`: a fresh file, never through a link someone left at that name.
  writeFileSync(temporary, text, { mode: 0o600, flag: 'wx' });
  try {
    renameSync(temporary, file);
  } catch (error) {
    try { unlinkSync(temporary); } catch { /* already gone */ }
    throw error;
  }
}

/**
 * Brings the folder up to date with the Library: writes new and changed lessons and removes the files
 * of lessons in `forgottenIds`. Never throws; a file that can't be written is counted in `failed`.
 */
export function syncLibraryFolder(folder: string, events: readonly LocalEvent[], forgottenIds: readonly string[]): LibraryFolderResult {
  const result: LibraryFolderResult = { found: isFolder(folder), written: 0, removed: 0, failed: 0 };
  if (!result.found) return result;
  if (writtenFolder !== folder) {
    writtenFolder = folder;
    written.clear();
  }
  const kept = new Set<string>();
  for (const event of events) {
    if (!hasLessonFile(event)) continue;
    kept.add(lessonFileId(event.id));
    const name = lessonFileName(event);
    const text = lessonMarkdown(event);
    if (written.get(name) === text) continue;
    try {
      writeWhole(path.join(folder, name), text);
      written.set(name, text);
      result.written += 1;
    } catch {
      result.failed += 1;
    }
  }
  const forgotten = new Set(forgottenIds.map(lessonFileId).filter((id) => !kept.has(id)));
  if (forgotten.size === 0) return result;
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return result;
  }
  for (const name of names) {
    const id = LESSON_FILE_NAME.exec(name)?.[1];
    if (!id || !forgotten.has(id)) continue;
    const file = path.join(folder, name);
    try {
      if (!lstatSync(file).isFile()) continue;
      unlinkSync(file);
      written.delete(name);
      result.removed += 1;
    } catch {
      result.failed += 1;
    }
  }
  return result;
}
