// STARSHARD — main.ts
// The hand-in program for the best-arcade-game bounty.
// Copies game/ and screenshots/ from this repository into the output
// directory, then writes dossier.json with buildDossier from
// vendor/makefun-game.ts (the kit's library, copied unchanged).
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts     # local check
//   node main.ts                            # grader: writes /output
//
// Node standard library only. Deterministic: entries are copied in
// sorted path order, so two runs write byte-identical output.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one directory tree, entries in sorted order, files only. */
function copyTreeSorted(fromDir: string, toDir: string): void {
  mkdirSync(toDir, { recursive: true });
  const entries = readdirSync(fromDir).sort();
  for (const name of entries) {
    const from = join(fromDir, name);
    const to = join(toDir, name);
    const st = statSync(from);
    if (st.isDirectory()) {
      copyTreeSorted(from, to);
    } else if (st.isFile()) {
      cpSync(from, to);
    }
    // Symlinks and anything else are skipped: the gate wants plain files.
  }
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('main.ts: no game/ directory in the repository');
  if (!existsSync(shotsDir)) throw new Error('main.ts: no screenshots/ directory in the repository');

  mkdirSync(OUTPUT_DIR, { recursive: true });

  // Clear any stale hand-in from an earlier run in this directory.
  rmSync(join(OUTPUT_DIR, 'game'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'dossier.json'), { force: true });

  copyTreeSorted(gameDir, join(OUTPUT_DIR, 'game'));
  copyTreeSorted(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  console.log(`STARSHARD hand-in written to ${OUTPUT_DIR} (${dossier.length} byte dossier)`);
}

main();
