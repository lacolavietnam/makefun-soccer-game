// Make.fun entry builder: copies the static game and screenshots into the
// output directory and writes the judging dossier via the bundled kit helper.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });

for (const folder of ["game", "screenshots"]) {
  const source = join(repoRoot, folder);
  if (!existsSync(source)) {
    throw new Error(`Missing required folder: ${folder}`);
  }
  cpSync(source, join(outputDir, folder), { recursive: true });
}

writeFileSync(
  join(outputDir, "dossier.json"),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
  }),
);

console.log(`Lantern League dossier written to ${outputDir}`);
