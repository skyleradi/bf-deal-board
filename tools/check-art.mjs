import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
const ROOT = resolve(process.cwd(), 'app');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.css':'text/css; charset=utf-8' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let p = decodeURIComponent(url.pathname); if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(ROOT, normalize(p)));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try { const st = statSync(file); if (!st.isFile()) throw 0;
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': st.size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end('nope'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
const info = await page.evaluate(() => ({
  cards: document.querySelectorAll('.card').length,
  arts: document.querySelectorAll('.card__art svg').length,
  kinds: [...new Set([...document.querySelectorAll('.card__art')].map(a => a.querySelector('svg')?.innerHTML.slice(0,30)))].length,
  firstArtLen: document.querySelector('.card__art svg')?.innerHTML.length,
  visible: (() => { const a = document.querySelector('.card__art svg'); const r = a?.getBoundingClientRect(); return r ? [Math.round(r.width), Math.round(r.height)] : null; })(),
}));
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: '/tmp/art-check.png', clip: { x: 0, y: 0, width: 1280, height: 1000 } });
if (errs.length) { console.log('--- ERRORS ---'); errs.slice(0,10).forEach(e => console.log(e)); }
await browser.close(); server.close();
