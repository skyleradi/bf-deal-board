// real-deal-board — the entry program (Node 22, standard library only).
//
// The site is app/: plain static files a browser opens at app/index.html, its deals held in its own files,
// nothing it runs, styles or shows loaded over the network. This program hands it in:
//   1. stage app/ and screenshots/ into the output directory;
//   2. write dossier.json from what was staged, with the kit's own buildDossier, so the dossier is byte
//      for byte what the scorer's copy of the library writes;
//   3. when buildDossier refuses the entry, print every reason it found and exit non-zero — the grader
//      keeps its output from us, so a local run is the only place to read a refusal.
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the built site with any static server rooted at app/ (for example `npx serve out/app`).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  APP_PATH_MAX_BYTES,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-frontend.ts';

/** The repository directory this program sits in. */
const HERE = fileURLToPath(new URL('.', import.meta.url));

/** Where the entry is written: /output in the grader, MAKEFUN_OUTPUT_DIR beside it. */
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The scorer's caps, taken from its gate.json: text_max_bytes is the one that shapes the dossier's
 * bytes; the rest let this program refuse locally what the scorer would refuse anyway.
 */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const isJpeg = (head: Buffer): boolean => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
const commas = (v: number): string => v.toLocaleString('en-US');
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Whether a path is a directory, without throwing when it is not there. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** A directory's entries, or none with the reason recorded. */
function entriesOf(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/** Every refusal the library would make of app/: the walks, the counts, the caps and the index page. */
function appRefusals(dir: string, caps: DossierCaps, found: string[]): void {
  const appDir = join(dir, 'app');
  if (!isDir(appDir)) {
    found.push('dossier: app/ is missing or not a directory (the site is a directory of static files, its index.html at its root)');
    return;
  }

  const maxEntries = caps.app_max_files ?? Infinity;
  const maxBytes = caps.app_max_bytes ?? Infinity;
  const maxPathBytes = caps.app_path_max_bytes ?? APP_PATH_MAX_BYTES;
  const files: { path: string; bytes: number }[] = [];
  let count = 0;
  const walk = [''];

  while (walk.length > 0) {
    const rel = walk.pop()!;
    const shown = rel === '' ? 'app/' : `app/${rel}/`;
    for (const entry of entriesOf(rel === '' ? appDir : join(appDir, rel), shown, found)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        found.push(`dossier cap: app/${path} is a path of ${commas(pathBytes)} bytes (max ${commas(maxPathBytes)})`);
      }
      count += 1;
      const st = lstatSync(join(appDir, path));
      if (st.isDirectory()) walk.push(path);
      else if (st.isFile()) files.push({ path, bytes: st.size });
      else found.push(`dossier: app/${path} is a symbolic link or special file (app/ holds plain files and directories only)`);
    }
  }

  if (count > maxEntries) {
    found.push(`dossier cap: app/ has ${commas(count)} files and directories (max ${commas(maxEntries)})`);
  }

  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > maxBytes) {
    const biggest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `app/${f.path} (${commas(f.bytes)} bytes)`);
    found.push(`dossier cap: app/'s files come to ${commas(total)} bytes (max ${commas(maxBytes)}); the largest: ${biggest.join(', ')}`);
  }

  const index = files.find((f) => f.path === 'index.html');
  if (index === undefined) {
    found.push("dossier: app/index.html is missing (the page a browser opens, at app/'s root)");
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: app/index.html is ${commas(index.bytes)} bytes (max ${commas(INDEX_HTML_MAX_BYTES)})`);
  }
}

/** Every refusal the library would make of screenshots/: how many, how big, and whether each is an image. */
function screenshotRefusals(dir: string, caps: DossierCaps, found: string[]): void {
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const shots = entriesOf(shotsDir, 'screenshots/', found)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${commas(shots.length)} files (max ${commas(maxShots)}): ${shots.join(', ')}`);
  }

  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!SHOT_NAME.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${commas(bytes)} bytes (max ${commas(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(PNG_MAGIC) && !isJpeg(head)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
}

/** What this program prints when the library refuses: every reason found, then the library's own words. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    appRefusals(dir, caps, found);
    screenshotRefusals(dir, caps, found);
  } catch {
    // A file that went away mid-walk: the library's own message below still names what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const many = found.length === 1 ? '1 reason' : `${found.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${many}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

/** Stage the site and its screenshots into the output directory. */
function stage(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(join(HERE, 'app'), join(OUTPUT_DIR, 'app'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  if (existsSync(join(HERE, 'screenshots'))) {
    cpSync(join(HERE, 'screenshots'), join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  }
}

/** Write dossier.json from the staged output, or say why it cannot be written. */
function hand(): void {
  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(OUTPUT_DIR, CAPS, err));
    process.exitCode = 1;
  }
}

stage();
hand();
