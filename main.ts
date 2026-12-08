// Riverside Cup — the entrypoint for the make.fun best-soccer-game bounty.
//
// What this program does, in three steps:
//   1. works out where the repository lives (the folder holding this file)
//      and where the entry goes (MAKEFUN_OUTPUT_DIR, or /output when unset);
//   2. copies the playable game and its screenshots into the output folder;
//   3. writes the dossier the bounty scores, built from those copied files
//      with the kit's own library, so the dossier always matches the game
//      that is actually handed in.
//
// Node 22 only, standard library only, no build step: `node main.ts`.

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The folder this file lives in is the repository root: the game, the
// screenshots and the vendor library are all addressed from here, so the
// program works no matter which directory it is started from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// The grader reads /output; anywhere else, MAKEFUN_OUTPUT_DIR stands in.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The caps the bounty scores by: the dossier text cap, at most four
// screenshots of at most 256 KiB each, and the game tree caps from the gate.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

// The two trees that make up the entry. Both must be present: the game
// without its screenshots, or screenshots without the game, is not an entry.
const entryTrees = ["game", "screenshots"];

function handIn(): void {
  // Start from a clean output folder so a stale file from an earlier run
  // can never ride along with this entry.
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });

  for (const tree of entryTrees) {
    cpSync(join(repoRoot, tree), join(outputDir, tree), { recursive: true });
  }

  // Build the dossier from the copies just written, not from the
  // repository: what the scorer reads is exactly what was handed in.
  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);

  console.log(`Riverside Cup handed in to ${outputDir}`);
  console.log(`dossier.json: ${dossier.length} bytes`);
}

handIn();
