import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Test isolation helper (R22.9, design §13).
 *
 * Must be called BEFORE `./store.js` is imported (the data dir is resolved at
 * module load). It points `FAZCH_DATA_DIR` at a fresh temp directory seeded
 * with a copy of the bundled store, so tests never write to the workspace
 * `data/fazch-store.json` nor to `data/uploads/`.
 *
 * Usage:
 *   import { useTempDataDir } from './testDataDir.js';
 *   useTempDataDir();
 *   const { db } = await import('./store.js');
 */
export function useTempDataDir(): string {
  if (process.env.FAZCH_DATA_DIR) return process.env.FAZCH_DATA_DIR;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fazch-test-'));
  process.env.FAZCH_DATA_DIR = dir;
  const source = path.resolve(process.cwd(), 'data', 'fazch-store.json');
  if (fs.existsSync(source)) {
    fs.copyFileSync(source, path.join(dir, 'fazch-store.json'));
  }
  return dir;
}
