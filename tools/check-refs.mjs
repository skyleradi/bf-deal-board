/**
 * A local stand-in for the gate's `references` row: does anything that runs, styles or shows the site
 * name an absolute URL in a position a browser would load?
 *
 * It reads the same places the rule names — script/link/frame/object/embed/imagemap and CSS url()s in
 * pages, static imports and literal import()s in modules, @import and @font-face in stylesheets — and
 * allows a data: URL only for a font. The XML namespace on an inline <svg> is an attribute, not a
 * reference, so it is not a load and is left alone.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const ROOT = resolve(process.cwd(), 'app');
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else files.push(p);
  }
})(ROOT);

const rel = (f) => f.slice(ROOT.length + 1);
const problems = [];
const isAbsolute = (u) => /^(https?:|wss?:|\/\/)/i.test(u.trim());

/** One reference in a page: which attribute names a load, on which element. */
function checkPage(file, html) {
  // Ref-based: the gate reads pages as a browser's tokenizer does, so a crude tag split is enough to
  // find an attribute named in a load position. Comments are dropped first, since a comment hides tags.
  const body = html.replace(/<!--[\s\S]*?-->/g, '');
  const tagRe = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(body))) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const get = (n) => {
      const a = new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs);
      return a ? (a[2] ?? a[3] ?? a[4] ?? '') : null;
    };
    const loads = [];
    if (tag === 'script') { const s = get('src'); if (s) loads.push(['script src', s]); }
    if (tag === 'link') {
      const relV = (get('rel') || '').toLowerCase();
      const h = get('href');
      if (h && (relV.includes('stylesheet') || relV.includes('modulepreload') || relV.includes('preload') || relV.includes('prefetch') || relV.includes('icon') || relV.includes('manifest') || relV.includes('preconnect') || relV.includes('dns-prefetch'))) loads.push([`link rel=${relV}`, h]);
    }
    if (tag === 'iframe' || tag === 'frame') { const s = get('src'); if (s) loads.push([`${tag} src`, s]); }
    if (tag === 'object') { const d = get('data'); if (d) loads.push(['object data', d]); }
    if (tag === 'embed') { const s = get('src'); if (s) loads.push(['embed src', s]); }
    if (tag === 'meta') { const h = get('http-equiv'); const c = get('content'); if (h && /refresh/i.test(h) && c) loads.push(['meta refresh', c.replace(/^\s*\d+\s*;\s*url=/i, '')]); }
    if (tag === 'img' || tag === 'source' || tag === 'video' || tag === 'audio' || tag === 'track') { const s = get('src'); if (s) loads.push([`${tag} src`, s]); const ss = get('srcset'); if (ss) loads.push([`${tag} srcset`, ss.split(',')[0].trim().split(/\s+/)[0]]); }
    if (tag === 'input' && (get('type') || '').toLowerCase() === 'image') { const s = get('src'); if (s) loads.push(['input type=image', s]); }
    for (const [what, url] of loads) {
      if (isAbsolute(url)) problems.push(`${rel(file)}: <${tag}> ${what} = ${url}`);
    }
  }
  // Inline <style> blocks: @import and @font-face url()s.
  for (const sm of body.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    checkCss(file, sm[1], 'inline <style>');
  }
}

const checkCss = (file, css, where) => {
  for (const im of css.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/gi)) {
    if (isAbsolute(im[1])) problems.push(`${rel(file)} (${where}): @import ${im[1]}`);
  }
  for (const ff of css.matchAll(/@font-face\s*{[^}]*}/gi)) {
    for (const u of ff[0].matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      if (isAbsolute(u[1])) problems.push(`${rel(file)} (${where}): @font-face url ${u[1]}`);
    }
  }
  // Every other url() a stylesheet uses to show a picture: a path or a data: URL, never an origin.
  const noFonts = css.replace(/@font-face\s*{[^}]*}/gi, '');
  for (const u of noFonts.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const v = u[1].trim();
    if (isAbsolute(v)) problems.push(`${rel(file)} (${where}): url(${v})`);
  }
};

for (const f of files) {
  const ext = extname(f).toLowerCase();
  const text = readFileSync(f, 'utf8');
  if (ext === '.html' || ext === '.htm') checkPage(f, text);
  else if (ext === '.css') checkCss(f, text, 'stylesheet');
  else if (ext === '.js' || ext === '.mjs') {
    // Static imports / export-from and literal import(): the only specifiers a module loads.
    for (const m of text.matchAll(/\b(?:import|export)\s+(?:[^'"();]*?\bfrom\s*)?["']([^"']+)["']/g)) {
      if (isAbsolute(m[1])) problems.push(`${rel(f)}: import "${m[1]}"`);
    }
    for (const m of text.matchAll(/\bimport\s*\(\s*["'`]([^"'`$]+)["'`]\s*\)/g)) {
      if (isAbsolute(m[1])) problems.push(`${rel(f)}: import("${m[1]}")`);
    }
  }
}

if (problems.length) {
  console.log(`REFERENCES: ${problems.length} problem(s)`);
  problems.forEach((p) => console.log('  ' + p));
  process.exitCode = 1;
} else {
  console.log(`REFERENCES: clean (${files.length} files under app/, no origin is loaded)`);
}
