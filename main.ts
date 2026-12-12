// LANTERNFALL hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ — index.html plus its ES
// modules, playable offline in desktop Chrome with no network request.
// This program copies game/ and screenshots/ beside it into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there with the vendored make.fun library, so the judge reads
// exactly the screenshots and source that were handed in.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps: 160 KiB of dossier text, at most 4 screenshots of
// 256 KiB each, and game/ within 993 entries / 48 MiB / 1000-byte paths.
const lanternfallCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyHandInTree(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyHandInTree("game");
copyHandInTree("screenshots");
writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, lanternfallCaps));
console.log("LANTERNFALL dossier written to", join(outputDir, "dossier.json"));
