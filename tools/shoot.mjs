/**
 * Screenshots: serve app/ over HTTP, drive the real site in Chromium and save 3 or 4 PNGs.
 *
 * Everything shown is the site's own code running — no compositing. The cover is the widest useful view
 * of the board; then a filtered view (proof the controls work), a detail dialog, and the phone layout.
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createReadStream, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const ROOT = resolve(process.cwd(), 'app');
const OUT = resolve(process.cwd(), 'screenshots');
mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(ROOT, normalize(p)));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try {
    const st = statSync(file);
    if (!st.isFile()) throw 0;
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': st.size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});

/** Desktop shots: 1280 wide covers, so the long side sits exactly at the cap. */
const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
const faults = [];
desktop.on('pageerror', (e) => faults.push(`pageerror: ${e.message}`));
desktop.on('console', (m) => { if (m.type() === 'error') faults.push(`console: ${m.text()}`); });

await desktop.goto(base, { waitUntil: 'networkidle' });
await desktop.waitForTimeout(800);

// 1 — the cover: the freshly loaded board, header and first rows of cards with their drawings.
await desktop.screenshot({ path: join(OUT, '1-board.png') });

// 2 — the controls actually applied: cheapest first, 50%+ off only, so the count line proves the filter.
await desktop.selectOption('select[name="min"]', '50');
await desktop.selectOption('select[name="sort"]', 'saving');
await desktop.waitForTimeout(500);
await desktop.screenshot({ path: join(OUT, '2-filtered.png') });

// 3 — a detail dialog on a real row, showing the check time and the source in full.
await desktop.selectOption('select[name="min"]', '0');
await desktop.selectOption('select[name="sort"]', 'discount');
await desktop.waitForTimeout(400);
await desktop.click('.card [data-open]');
await desktop.waitForTimeout(500);
await desktop.screenshot({ path: join(OUT, '3-detail.png') });
await desktop.keyboard.press('Escape');
await desktop.waitForTimeout(200);

// 4 — the phone layout at 390 x 844: scrolled to the board so the cards, their drawings, prices and
// store links are what the shot shows, not just the header.
const phone = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
});
phone.on('pageerror', (e) => faults.push(`phone pageerror: ${e.message}`));
await phone.goto(base, { waitUntil: 'networkidle' });
await phone.waitForTimeout(800);
await phone.evaluate(() => {
  // The header is sticky, so scroll the board to just below its measured height: otherwise the first
  // card's drawing slides under the header and the shot opens on a card with a blank plate.
  const head = document.querySelector('.head');
  const board = document.querySelector('#board');
  const headH = head ? head.getBoundingClientRect().height : 0;
  const y = board.getBoundingClientRect().top + window.scrollY - headH - 10;
  window.scrollTo(0, Math.max(0, y));
});
await phone.waitForTimeout(500);
await phone.screenshot({ path: join(OUT, '4-phone.png'), fullPage: false });

const phoneCheck = await phone.evaluate(() => ({
  scrollY: Math.round(window.scrollY),
  cardsInView: [...document.querySelectorAll('.card')].filter((c) => {
    const r = c.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  }).length,
  hOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
console.log('phone:', JSON.stringify(phoneCheck));

const report = await desktop.evaluate(() => ({
  cards: document.querySelectorAll('.card').length,
  arts: document.querySelectorAll('.card__art svg').length,
  count: document.querySelector('#count')?.textContent,
}));
console.log(JSON.stringify(report));
if (faults.length) { console.log('--- FAULTS ---'); faults.slice(0, 10).forEach((f) => console.log(f)); }
await browser.close();
server.close();
