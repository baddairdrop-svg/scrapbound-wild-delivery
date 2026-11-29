// SCRAPBOUND: WILD DELIVERY — hand-in program (Node 22, standard library only).
// The game itself lives in game/ as plain static files that a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network).
// This program copies game/ and screenshots/ beside this file into /output and
// writes /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. It runs twice in the grader and both runs must write
// the same bytes, so nothing here reads the clock or a random source.
//
// Local run (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Local play:
//   node serve.ts   then open http://localhost:8080
// Screenshots behind ?shot=cover|builder|crash|result live in screenshots/
// (first by name is the cover) and are genuine browser renders of game/.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Scorer caps: only text_max_bytes shapes the dossier bytes; the rest refuse an
// entry the scorer would refuse anyway (over 4 screenshots or one over 256 KiB,
// over 993 entries in game/ or 48 MiB of game files, a game/ path over 1000
// bytes). game/ shares /output's own 1000-entry cap with screenshots/ and
// dossier.json, so the game budget leaves them room.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every refusal with its cap
  // and exit 1. The grader hides a run's output, so this local run is where a
  // refusal is read before submitting.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: shared shape across make.fun game kits ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each,
 * where buildDossier itself stops at the first. `root` names the handed-in
 * directory (game here). Reads only listings and each screenshot's first bytes.
 */
function refusalReport(dir: string, root: string, caps: DossierCaps, first: DossierError): string {
  const lines: string[] = [`dossier refused: ${first.message}`];
  const gameDir = join(dir, root);
  let entries = 0;
  let totalBytes = 0;
  const walk = (at: string, rel: string): void => {
    let names: string[];
    try {
      names = readdirSync(at);
    } catch {
      return;
    }
    for (const name of names.sort()) {
      const full = join(at, name);
      const relPath = rel === '' ? name : `${rel}/${name}`;
      entries += 1;
      const st = lstatSync(full);
      if (Buffer.byteLength(relPath, 'utf8') > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        lines.push(`dossier cap: ${root}/${relPath} path over ${caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES} bytes`);
      }
      if (st.isDirectory()) {
        walk(full, relPath);
      } else if (st.isFile()) {
        totalBytes += st.size;
        if (relPath === 'index.html' && st.size > INDEX_HTML_MAX_BYTES) {
          lines.push(`dossier cap: ${root}/index.html ${st.size} bytes over ${INDEX_HTML_MAX_BYTES}`);
        }
      } else {
        lines.push(`dossier: ${root}/${relPath} is not a plain file or directory`);
      }
    }
  };
  walk(gameDir, '');
  if (entries > (caps.game_max_files ?? 993)) lines.push(`dossier cap: ${root}/ ${entries} entries over ${caps.game_max_files ?? 993}`);
  if (totalBytes > (caps.game_max_bytes ?? 50331648)) lines.push(`dossier cap: ${root}/ ${totalBytes} bytes over ${caps.game_max_bytes ?? 50331648}`);
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    const maxShots = caps.screenshots?.max ?? DOSSIER_MAX_IMAGES;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length > maxShots) lines.push(`dossier cap: screenshots/ ${shots.length} images over ${maxShots}`);
    for (const name of shots) {
      const full = join(shotsDir, name);
      const st = lstatSync(full);
      if (!st.isFile()) continue;
      if (st.size > maxShotBytes) lines.push(`dossier cap: screenshots/${name} ${st.size} bytes over ${maxShotBytes}`);
      const fd = openSync(full, 'r');
      const head = Buffer.alloc(8);
      readSync(fd, head, 0, 8, 0);
      closeSync(fd);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8;
      if (!isPng && !isJpeg) lines.push(`dossier: screenshots/${name} is not a PNG or JPEG`);
    }
  }
  lines.push(`dossier cap: dossier.json at most ${DOSSIER_MAX_BYTES} bytes`);
  return lines.join('\n');
}
