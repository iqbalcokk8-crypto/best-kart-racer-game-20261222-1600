// BRINEWAKE GRAND PRIX — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output folder and
// writes dossier.json with the kit's buildDossier, exactly as the gate
// rebuilds it. Locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

function treeStats(dir: string): { entries: number; bytes: number } {
  let entries = 0, bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    entries += 1;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = treeStats(path);
      entries += sub.entries; bytes += sub.bytes;
    } else if (entry.isFile()) bytes += statSync(path).size;
    else throw new Error('not a plain file or directory: ' + path);
  }
  return { entries, bytes };
}

const problems: string[] = [];
if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
else {
  const tree = treeStats(gameDir);
  if (tree.entries > 993) problems.push(`game/ has ${tree.entries} entries (max 993)`);
  if (tree.bytes > 48 * 1024 * 1024) problems.push(`game/ is ${tree.bytes} bytes (max 48 MiB)`);
}
const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter(n => !n.startsWith('.')) : [];
if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
for (const name of shots) {
  const size = statSync(join(shotsDir, name)).size;
  if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
}
if (problems.length) {
  console.error('main.ts: entry is not hand-in ready:\n  ' + problems.join('\n  '));
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`BRINEWAKE GRAND PRIX handed in: dossier.json ${dossier.length} bytes, ${shots.length} screenshots.`);
} catch (err) {
  if (err instanceof DossierError) console.error('main.ts: buildDossier refused: ' + err.message);
  else throw err;
  process.exit(1);
}
