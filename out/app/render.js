/**
 * Rendering: the deal cards, the filter bar's controls, the detail dialog and the empty state.
 *
 * Every string that reaches the page goes through `esc()` or `text()`. The deal data is harvested from
 * third-party feeds, so it is untrusted input: a product title containing markup must print as text,
 * never run.
 */
import { VERDICT_COPY, timeAgo, stamp, usd } from './board.js';
import { productArt } from './art.js';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** A whole element built from a template string, so callers can append it. */
function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** The verdict badge: the site's answer to "is this really a deal?". */
export function verdictBadge(verdict) {
  const copy = VERDICT_COPY[verdict] ?? VERDICT_COPY.thin;
  return `<span class="badge badge--${esc(verdict)}" title="${esc(copy.blurb)}">${esc(copy.label)}</span>`;
}

/**
 * One deal card. It carries everything the brief asks a shopper to see without opening anything:
 * product, store, both prices, the discount, the store link, the check time and the source, plus the
 * verdict, a drawing of the thing itself and any coupon code.
 */
export function dealCard(deal, now = Date.now()) {
  const saving = Math.round(deal.was - deal.price);
  return `
  <article class="card" data-id="${esc(deal.id)}">
    <div class="card__art" data-kind="${esc(deal.category)}">${productArt(deal)}</div>
    <div class="card__top">
      <span class="card__store">${esc(deal.store)}</span>
      <span class="card__cat">${esc(deal.category)}</span>
      ${verdictBadge(deal.verdict)}
    </div>
    <h3 class="card__title">${esc(deal.title)}</h3>
    <div class="card__prices">
      <span class="card__price">${esc(usd(deal.price))}</span>
      <s class="card__was">${esc(usd(deal.was))}</s>
      <span class="card__off">-${deal.off}%</span>
      <span class="card__save">save ${esc(usd(saving))}</span>
    </div>
    ${deal.coupon ? `<p class="card__coupon">Code <code>${esc(deal.coupon)}</code> at checkout</p>` : ''}
    <p class="card__meta">
      <span title="${esc(stamp(deal.checked))}">checked ${esc(timeAgo(deal.checked, now))}</span>
      <span class="card__src">via ${esc(deal.source)}</span>
    </p>
    <div class="card__actions">
      <a class="btn btn--go" href="${esc(deal.url)}" target="_blank" rel="noopener noreferrer nofollow">Open at ${esc(deal.store)}</a>
      <button class="btn btn--ghost" type="button" data-open="${esc(deal.id)}">Details</button>
    </div>
  </article>`;
}

/** The whole grid, or the empty state that says which controls produced nothing. */
export function renderGrid(container, deals, state, now = Date.now()) {
  if (!deals.length) {
    container.innerHTML = `
      <div class="empty">
        <h2>No deals match that</h2>
        <p>Nothing on the board fits <strong>${esc(describeState(state))}</strong>.</p>
        <button class="btn btn--go" type="button" data-reset>Clear the filters</button>
      </div>`;
    return;
  }
  container.innerHTML = deals.map((d) => dealCard(d, now)).join('');
}

/** The active controls, in words, for the empty state and the result count. */
export function describeState(state) {
  const bits = [];
  if (state.q) bits.push(`"${state.q}"`);
  if (state.category !== 'all') bits.push(state.category);
  if (state.store !== 'all') bits.push(state.store);
  if (state.verdict !== 'all') bits.push(`${VERDICT_COPY[state.verdict]?.label ?? state.verdict} deals`);
  if (state.min) bits.push(`${state.min}%+ off`);
  if (state.max) bits.push(`under ${usd(state.max)}`);
  return bits.length ? bits.join(' · ') : 'everything';
}

/** A `<select>` for one facet, with counts so the control visibly means something. */
export function facetSelect(name, label, allLabel, options, current) {
  const opts = [`<option value="all">${esc(allLabel)}</option>`]
    .concat(options.map((o) => `<option value="${esc(o.value)}"${o.value === current ? ' selected' : ''}>${esc(o.value)} (${o.n})</option>`))
    .join('');
  return `<label class="field"><span>${esc(label)}</span><select name="${esc(name)}">${opts}</select></label>`;
}

/**
 * The detail dialog. It repeats the card's facts and adds the two things a shopper needs to trust the
 * row: the exact read time and the source the price came from, named in full.
 */
export function fillDialog(dialog, deal) {
  const saving = Math.round(deal.was - deal.price);
  const copy = VERDICT_COPY[deal.verdict] ?? VERDICT_COPY.thin;
  dialog.innerHTML = `
    <div class="dlg__art">${productArt(deal)}</div>
    <div class="dlg__head">
      <span class="card__store">${esc(deal.store)}</span>
      ${verdictBadge(deal.verdict)}
      <button class="dlg__x" type="button" data-close aria-label="Close">×</button>
    </div>
    <h2 class="dlg__title">${esc(deal.title)}</h2>
    <div class="dlg__prices">
      <span class="dlg__price">${esc(usd(deal.price))}</span>
      <s>${esc(usd(deal.was))}</s>
      <strong>-${deal.off}%</strong>
      <span>save ${esc(usd(saving))}</span>
    </div>
    <p class="dlg__verdict"><strong>${esc(copy.label)}.</strong> ${esc(copy.blurb)}</p>
    <dl class="dlg__facts">
      <dt>Price read</dt><dd>${esc(stamp(deal.checked))} <span class="muted">(${esc(timeAgo(deal.checked))})</span></dd>
      <dt>Read from</dt><dd>${esc(deal.source)}</dd>
      <dt>Category</dt><dd>${esc(deal.category)}</dd>
      ${deal.coupon ? `<dt>Coupon</dt><dd><code>${esc(deal.coupon)}</code> at checkout</dd>` : ''}
    </dl>
    <a class="btn btn--go btn--wide" href="${esc(deal.url)}" target="_blank" rel="noopener noreferrer nofollow">Open at ${esc(deal.store)}</a>
    <p class="dlg__note">The price is the one ${esc(deal.source)} printed when it was read. A store's price can
    change at any time, and a coupon can expire, so check the price on the store's page before you buy.</p>`;
  return dialog;
}
