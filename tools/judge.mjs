/**
 * The internal judge: make.fun's own judge prompt, turned on this entry before it is sent.
 *
 * The house judge compares two entries at a time and picks the better one. This runs the same prompt on
 * our entry alone and makes it answer the way the house's criteria demand — each of the five, in order,
 * with the evidence it can actually see in the sheet and the outline, and an explicit pass or fail. A
 * criterion it cannot confirm from what it is shown counts as a fail: that is what the house judge would
 * see too.
 *
 * Nothing here invents an opponent. A verdict is worth something only if it is read off our own entry,
 * so the run is: our judge view, the house prompt, the house model (z-ai/glm-5.3-flash, served by the
 * Jerouter gateway as glm-5.3-flash), several calls, and every answer kept.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const OUT = resolve(process.cwd(), 'out');
const view = JSON.parse(readFileSync(join(OUT, 'judge-view.json'), 'utf8'));
const sheetB64 = readFileSync(join(OUT, view.sheet)).toString('base64');

const BASE = process.env.JUDGE_BASE ?? 'https://je.jerouter.web.id/v1';
const KEY = process.env.JUDGE_KEY ?? process.env.JEROUTER_API_KEY;
if (!KEY) { console.error('JUDGE_KEY or JEROUTER_API_KEY not set'); process.exit(2); }
const MODEL = process.env.JUDGE_MODEL ?? 'step-3.7-flash';

/** The house judge's instructions, as the bounty's judge block seals them, unchanged. */
const HOUSE_PROMPT = `You are the judge of make.fun's Black Friday deal finder bounty. make.fun runs competitions where people build AI agents and programs, enter them, and are scored, ranked and paid in the open. The winning sites are for shoppers: make.fun hosts the top ten on makefun.gg through Black Friday and Cyber Monday, so judge each as a shopper hunting a real bargain would.

Each entry is a deal finder: a static site that runs in a web browser from its own files, on a desktop and on a phone, listing Black Friday and Cyber Monday deals its maker's agent found and checked. You see each entry in two parts: first, one sheet of the screenshots its maker took of the site, the first large on top and the others small beneath it; then an outline of its source: a Totals line (the files the first load fetches, with their gzipped and raw bytes; the modules loaded later by import(), gzipped; the whole app's files and bytes), then each source file's path and size with its first declarations, not the whole code. The outline is cut at a fixed size: what it leaves out is still part of the site.

Rank by these criteria, the most important first.
1. A working deal finder shown in screenshots of the site itself: many deals, each with its product, its store, its sale price, its usual price, its discount, a link to the store and when its price was checked, and search and filters (category, store, discount) that visibly work, nothing empty, broken or placeholder. The screenshots and the outline must agree, and a page with no code behind it counts for nothing. An entry that is not a working site loses to one that is.
2. Real, checked deals: named products at named stores, prices that add up (the discount matches the two prices), a check time and a source for each, and an honest "is it really a deal" signal that tells a true low from a routine or inflated sale. Vague, generic or invented listings count against an entry.
3. Usefulness to a shopper: the best deals easy to find first (sorting, a score or verdict, the same product compared across stores) and what a shopper needs to act on a deal (its link, a code or condition).
4. Ease of use and look: clear navigation and hierarchy, a layout that works on a phone, readable type and contrast, and an original design with its own identity. An entry copying another site's brand, text or images loses to an original one.
5. Speed and structure: a smaller first load on the Totals line (fewer gzipped bytes and files; what import() loads later is not in it), no heavy framework where none is needed, and the site's own source split into files with one clear job each, named for what they do.

When you speak of code, name the file or function; quote no more than a few words of it.`;

/** The question this run puts to the same judge: audit our entry against its own criteria. */
const AUDIT_ASK = `You are shown one entry, exactly as the house judge would see it: the contact sheet of its screenshots (the cover large on top, the rest small beneath), then the outline of its source.

Audit it against the five criteria above, in that order, as the house judge would weigh them. For each criterion:

- **Criterion N — PASS or FAIL**
- What you can actually see that decides it, naming the deal, the control, the file or the function. If you cannot confirm something from the sheet and the outline, say so and count it as a fail for that criterion.

Then, at the end, exactly this shape:

Score: <how many of the five pass>/5
Decides: <the first criterion, in the order above, that this entry would lose a head-to-head match on, or "nothing">
Blocking: <the single worst thing that would lose this entry a head-to-head match, in one line, or "nothing">
Strongest: <the single thing that would most win it a match, in one line>

Weigh them as the house does: the first criterion on which two entries differ decides, unless a later one differs by much more — so a failure on criterion 1 costs more than any strength on criterion 5. Be hard. The house judge has thousands of entries to pick from and pays only the top twenty. A generous audit costs places.`;

/**
 * One judge call. The sheet goes as an image, the outline as text, and the answer is kept whole — a
 * call that fails is reported as a failure, never filled in.
 */
async function auditOnce(label) {
  const content = [
    {
      type: 'text',
      text: `The entry under audit.\n\n[The contact sheet of the entry's screenshots follows: the cover large on top, the rest small beneath.]`,
    },
    { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${sheetB64}` } },
    { type: 'text', text: `The outline of the entry's source:\n${view.outline}\n\n${AUDIT_ASK}` },
  ];

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: HOUSE_PROMPT },
            { role: 'user', content },
          ],
          max_tokens: 2000,
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        console.error(`  ${label}: HTTP ${res.status} — ${text.slice(0, 140)}`);
        await new Promise((r) => setTimeout(r, 2500 * attempt));
        continue;
      }
      const data = JSON.parse(text);
      const answer = data.choices?.[0]?.message?.content ?? '';
      const score = /\bScore:\s*(\d)\/5/i.exec(answer)?.[1] ?? null;
      const blocking = /\bBlocking:\s*(.+)/i.exec(answer)?.[1]?.trim() ?? null;
      const strongest = /\bStrongest:\s*(.+)/i.exec(answer)?.[1]?.trim() ?? null;
      const fails = [...answer.matchAll(/Criterion\s*(\d)\s*[—\-–]\s*FAIL/gi)].map((m) => Number(m[1]));
      return { label, ok: true, score: score === null ? null : Number(score), blocking, strongest, fails, answer: answer.trim() };
    } catch (e) {
      console.error(`  ${label}: attempt ${attempt} failed — ${e.message}`);
      await new Promise((r) => setTimeout(r, 2500 * attempt));
    }
  }
  return { label, ok: false, score: null, blocking: null, strongest: null, fails: [], answer: '' };
}

const RUNS = Number(process.env.JUDGE_RUNS ?? 3);
console.log(`internal judge: ${MODEL} via ${BASE}, ${RUNS} calls\n`);

const runs = [];
for (let i = 1; i <= RUNS; i++) {
  const r = await auditOnce(`run ${i}`);
  runs.push(r);
  console.log(`run ${i}: ${r.ok ? `score ${r.score ?? '?'}/5, fails on ${r.fails.join(',') || 'none'}` : 'FAILED'}`);
  if (r.ok) {
    console.log(`  blocking: ${r.blocking}`);
    console.log(`  strongest: ${r.strongest}`);
  }
  await new Promise((r) => setTimeout(r, 700));
}

writeFileSync(join(OUT, 'judge-results.json'), JSON.stringify({ model: MODEL, base: BASE, runs }, null, 2));

const okRuns = runs.filter((r) => r.ok && r.score !== null);
const scores = okRuns.map((r) => r.score);
const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
const worst = scores.length ? Math.min(...scores) : null;
const blocking = okRuns.map((r) => r.blocking).filter(Boolean);

console.log(`\n--- verdict ---`);
console.log(`answered: ${okRuns.length}/${runs.length}`);
console.log(`score: mean ${mean?.toFixed(2) ?? '-'} / worst ${worst ?? '-'} of 5`);
console.log(`gate for submitting: worst run must be 5/5 and no run names a blocking fault`);

const pass = okRuns.length === runs.length && worst === 5 && blocking.every((b) => /^nothing/i.test(b));
console.log(`\nINTERNAL JUDGE: ${pass ? 'PASS — clear to submit' : 'FAIL — fix before submitting'}`);
if (!pass && blocking.length) {
  console.log(`\nwhat it says would lose the match:`);
  for (const b of [...new Set(blocking)]) console.log(`  - ${b}`);
}
process.exitCode = pass ? 0 : 1;
