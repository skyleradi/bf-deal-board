/**
 * The judge view: exactly what make.fun's judge is shown, built from this entry's dossier.
 *
 * The real view (dossier-view/v1) is two parts packed under 1,536 input tokens: one JPEG contact sheet
 * of every screenshot — the cover large on top, the rest in a row beneath — then an outline of the
 * dossier's text: the Load block's Totals and Source files lines, each source file's path, size and
 * first declarations, and a last line saying what was left out.
 *
 * This reproduces both so the internal judge sees the same thing the house judge would: the same sheet,
 * composed the same way, and an outline built from the same dossier bytes by the same rules.
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const OUT = resolve(process.cwd(), 'out');
const dossier = JSON.parse(readFileSync(join(OUT, 'dossier.json'), 'utf8'));

/* ---------- 1. the contact sheet ---------- */

// A 768 x 480 page holds the cover plus one row of small cells, never enlarged: the cover is fitted
// inside 768x480 on top, the others share the row beneath at a cell height that leaves it room.
const SHEET_W = 768;
const SHEET_H = 480;
const ROW_H = Math.round(SHEET_H * 0.26);   // the strip of smaller cells
const COVER_H = SHEET_H - ROW_H - 8;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(OUT, normalize(p)));
  if (file !== OUT && !file.startsWith(OUT + sep)) { res.writeHead(403).end(); return; }
  try {
    const st = statSync(file);
    if (!st.isFile()) throw 0;
    res.writeHead(200, { 'content-type': extname(file) === '.png' ? 'image/png' : 'application/octet-stream', 'content-length': st.size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end('no'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}/`;

const shots = dossier.images.map((im) => im.name);
const cells = shots.slice(1);
const cellW = Math.floor((SHEET_W - 8 * (cells.length + 1)) / Math.max(1, cells.length));

const sheetHtml = `<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:#0d1014;}
  .sheet{width:${SHEET_W}px;height:${SHEET_H}px;display:flex;flex-direction:column;gap:8px;padding:8px;box-sizing:border-box;}
  .cover{height:${COVER_H}px;display:flex;align-items:center;justify-content:center;overflow:hidden;}
  .cover img{max-width:100%;max-height:100%;object-fit:contain;}
  .row{height:${ROW_H}px;display:flex;gap:8px;}
  .cell{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;}
  .cell img{max-width:100%;max-height:100%;object-fit:contain;}
</style>
<div class="sheet">
  <div class="cover"><img src="${origin}screenshots/${shots[0]}"></div>
  <div class="row">${cells.map((s) => `<div class="cell"><img src="${origin}screenshots/${s}"></div>`).join('')}</div>
</div>`;

const browser = await chromium.launch({
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: SHEET_W, height: SHEET_H }, deviceScaleFactor: 1 });
await page.setContent(sheetHtml, { waitUntil: 'networkidle' });
writeFileSync(join(OUT, 'judge-sheet.html'), sheetHtml);
const jpeg = await page.screenshot({ type: 'jpeg', quality: 82 });
writeFileSync(join(OUT, 'judge-sheet.jpg'), jpeg);
await browser.close();
server.close();

/* ---------- 2. the outline ---------- */

// The dossier's text is the source of the outline: its Totals and Source files lines go in whole, then
// each file's path and size with the declarations a reader would need to see the structure.
const text = dossier.text;
const lines = text.split('\n');
const totals = lines.find((l) => l.startsWith('Totals:')) ?? '';
const sourceLine = lines.find((l) => l.startsWith('Source files:')) ?? '';

// Each file appears under '### app/<path> (<bytes> bytes)'. Its first declarations are the function,
// class, export, top-level assignment, CSS selector and HTML id/script/link lines.
const fileBlocks = [];
const headingRe = /^### (app\/\S+) \((\d+) bytes\)$/;
for (let i = 0; i < lines.length; i++) {
  const m = headingRe.exec(lines[i]);
  if (!m) continue;
  const body = [];
  for (let j = i + 1; j < lines.length && !lines[j].startsWith('### '); j++) body.push(lines[j]);
  fileBlocks.push({ path: m[1], bytes: Number(m[2]), body });
}

const DECL = [
  /^\s*export\s+(async\s+)?(function|class|const|let|var)\s+([A-Za-z0-9_$]+)/,
  /^\s*(async\s+)?function\s+([A-Za-z0-9_$]+)/,
  /^\s*(export\s+)?class\s+([A-Za-z0-9_$]+)/,
  /^\s*(export\s+)?(const|let|var)\s+([A-Za-z0-9_$]+)\s*=/,
  /^[.#@][A-Za-z0-9_.#:\[=\-\s,>+~*"']+\{/,
  /^\s*<[a-z]+[^>]*\bid=/i,
  /^\s*<script\b/i,
  /^\s*<link\b/i,
];

const declarationsOf = (block) => {
  const out = [];
  for (const line of block.body) {
    const t = line.trim();
    if (!t) continue;
    if (DECL.some((re) => re.test(line))) out.push(t.length > 96 ? t.slice(0, 93) + '...' : t);
    if (out.length >= 6) break;
  }
  return out;
};

// The view is held to its token budget, so the outline is a few dozen lines: every file's path and size
// first, then declarations while room is left.
const OUTLINE_MAX_CHARS = 2400;
let outline = [`Judge view of a make.fun Black Friday deal finder entry (dossier-view/v1).`, totals, sourceLine, ''];
for (const b of fileBlocks) outline.push(`${b.path} (${b.bytes} bytes)`);
outline.push('');
for (const b of fileBlocks) {
  const decls = declarationsOf(b);
  if (!decls.length) continue;
  const chunk = [`${b.path}:`, ...decls.map((d) => `  ${d}`)];
  if (outline.join('\n').length + chunk.join('\n').length > OUTLINE_MAX_CHARS) break;
  outline.push(...chunk);
}
outline.push('', `(${fileBlocks.length} source files in the entry; the outline shows its first declarations only.)`);

const view = { sheet: 'judge-sheet.jpg', outline: outline.join('\n') };
writeFileSync(join(OUT, 'judge-view.json'), JSON.stringify(view, null, 2));
console.log(`sheet: ${jpeg.length} bytes, ${shots.length} screenshots`);
console.log(`outline: ${view.outline.length} chars, ${fileBlocks.length} files`);
console.log('--- OUTLINE ---');
console.log(view.outline);
