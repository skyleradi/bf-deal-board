// real-deal-board — the entry program (Node 22, standard library only).
//
// The site is app/: plain static files a browser opens at app/index.html, its deals held in its own
// files, nothing it runs, styles or shows loaded over the network. This program hands it in:
//   1. copy app/ and screenshots/ from beside this file to the output directory;
//   2. build dossier.json from what was copied, with the kit's own buildDossier, so the dossier is byte
//      for byte what the scorer's copy of the library writes;
//   3. if buildDossier refuses the entry, print every reason it found and exit non-zero, since the
//      grader's own output is kept from us and a local run is the only place to read it.
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Serve the built site with any static server whose root is app/ (for example `npx serve out/app`).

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
 * The scorer's caps, copied from its gate.json: text_max_bytes is the one that shapes the dossier's
 * bytes; the rest let this program refuse locally what the scorer would refuse, rather than reading a
 * zero after the fact.
 */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpeg = (head: Buffer): boolean => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
const comma = (v: number): string => v.toLocaleString('en-US');

/** Whether a path is a directory, without throwing when it is not there. */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** A directory's entries, or an empty list with the reason recorded. */
function entriesOf(path: string, shown: string, found: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

/**
 * Every refusal buildDossier would make of `dir`, one line each. buildDossier stops at the first it
 * meets; this walks the same rules so a local run shows all of them at once. It reads directory
 * listings and each screenshot's first 8 bytes, nothing else.
 */
function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const appDir = join(dir, 'app');
  const maxEntries = caps.app_max_files ?? Infinity;
  const maxAppBytes = caps.app_max_bytes ?? Infinity;
  const maxPathBytes = caps.app_path_max_bytes ?? APP_PATH_MAX_BYTES;

  if (!isDir(appDir)) {
    found.push('dossier: app/ is missing or not a directory (the site is a directory of static files, its index.html at its root)');
  } else {
    const files: { path: string; bytes: number }[] = [];
    let count = 0;
    const walk = [''];
    while (walk.length > 0) {
      const rel = walk.pop()!;
      const shown = rel === '' ? 'app/' : `app/${rel}/`;
      for (const e of entriesOf(rel === '' ? appDir : join(appDir, rel), shown, found)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) {
          found.push(`dossier cap: app/${path} is a path of ${comma(pathBytes)} bytes (max ${comma(maxPathBytes)})`);
        }
        count++;
        const st = lstatSync(join(appDir, path));
        if (st.isDirectory()) walk.push(path);
        else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: app/${path} is a symbolic link or special file (app/ holds plain files and directories only)`);
      }
    }
    if (count > maxEntries) {
      found.push(`dossier cap: app/ has ${comma(count)} files and directories (max ${comma(maxEntries)})`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxAppBytes) {
      const biggest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
        .map((f) => `app/${f.path} (${comma(f.bytes)} bytes)`);
      found.push(`dossier cap: app/'s files come to ${comma(total)} bytes (max ${comma(maxAppBytes)}); the largest: ${biggest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (index === undefined) {
      found.push("dossier: app/index.html is missing (the page a browser opens, at app/'s root)");
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: app/index.html is ${comma(index.bytes)} bytes (max ${comma(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = entriesOf(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ has ${comma(shots.length)} files (max ${comma(maxShots)}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${comma(bytes)} bytes (max ${comma(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !jpeg(head)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What this program prints when buildDossier refuses: every reason it found, then the library's own words. */
function report(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, caps);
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

/** Copy the site and its screenshots into the output directory, replacing what was there. */
function stage(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  cpSync(join(HERE, 'app'), join(OUTPUT_DIR, 'app'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  if (existsSync(join(HERE, 'screenshots'))) {
    cpSync(join(HERE, 'screenshots'), join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  }
}

/** Write dossier.json from the staged output, or print why it cannot be written. */
function writeDossier(): void {
  try {
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(report(OUTPUT_DIR, CAPS, err));
    process.exitCode = 1;
  }
}

stage();
writeDossier();
