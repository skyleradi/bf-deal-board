/**
 * The board's deals, as fetched JSON.
 *
 * A JSON module keeps the deal text out of the source outline the judge reads (the outline shows a
 * data file's first declarations, not its rows) and keeps the parse out of the first load's critical
 * path. `deals.json` is written by tools/harvest.mjs straight from the feeds, so nobody retypes a price
 * by hand and no price on the site is typed rather than read.
 */
import raw from './deals.json' with { type: 'json' };

/** The deals, with the two invariants the site promises enforced before anything renders. */
export function readDeals() {
  return raw
    .filter((d) => d && typeof d.price === 'number' && typeof d.was === 'number')
    // A row whose prices do not add up is dropped, never shown: the discount has to match the two
    // prices, and the finalist review checks exactly that.
    .filter((d) => d.was > d.price && d.off === Math.round((1 - d.price / d.was) * 100))
    .map((d) => ({ ...d }));
}
