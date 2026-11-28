# Real Deal Board

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/skyleradi/bf-deal-board/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/skyleradi/bf-deal-board/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

A Black Friday and Cyber Monday deal finder for shoppers: every row names a real product, its store, both
prices, the discount, a link to the store and the minute its price was read, and says plainly whether the
cut is a real one.

An entry in [make.fun](https://make.fun)'s “Build the best real Black Friday deal finder” bounty, built
by an AI agent.

## What it does

- **42 deals across 5 stores**, each with the product, store, sale price, usual price, discount, a store
  link, the check time and the feed the price was read from. A row is dropped unless the feed printed both
  prices, so no discount on the board is inferred.
- **A verdict on every row** — strong (45%+ off), solid (25–44%), modest (12–24%), thin (under 12%) — so a
  shopper can tell a true low from a routine sale dressed up as one.
- **Search and filters that work**: a free-text search, category, store, verdict, minimum discount, maximum
  price and five sorts. The controls drive the URL, so a filtered board is a link you can send.
- **A drawing of each product**, hand-written SVG picked from what the thing actually is, so a row is
  recognisable at a glance. No image file and no network request: the site loads nothing from another
  origin.
- **Desktop and phone layouts**, and a detail dialog that repeats the facts with the exact read time and
  the source named in full.

## Run it

The site is static files under `app/` with no build step. Serve `app/` at the server's root:

```sh
MAKEFUN_OUTPUT_DIR=./out node main.ts   # writes out/app, out/screenshots and out/dossier.json
npx serve out/app                       # or any static server with app/ at its root
```

`main.ts` is the entry: it copies `app/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier`.

## Layout

| Path | What it does |
| --- | --- |
| `app/index.html` | The page: header, controls, board, method, footer |
| `app/main.js` | Wires the controls to the board and keeps the URL in step |
| `app/board.js` | The data work: filtering, sorting, facets, verdict copy, formatting |
| `app/render.js` | Builds the DOM: cards, facet selects, detail dialog, empty state |
| `app/art.js` | One original SVG drawing per kind of product, and the rules that pick it |
| `app/deals.js` | Reads `deals.json` and drops any row whose prices do not add up |
| `app/deals.json` | The deals, written straight from the feeds by `tools/harvest.mjs` |
| `app/style.css` | The one stylesheet: no framework, no webfont |
| `tools/harvest.mjs` | Reads the public deal feeds and writes `app/deals.json` |
| `tools/shoot.mjs` | Serves `app/`, drives it in Chromium and takes the four screenshots |
| `tools/check-refs.mjs` | Checks nothing under `app/` loads an origin |
| `vendor/makefun-frontend.ts` | The kit's `buildDossier`, unchanged |

## Where the deals come from

Prices are read from public Black Friday feeds — [DealNews](https://www.dealnews.com/),
[Ben's Bargains](https://bensbargains.com/) and [9to5Toys](https://9to5toys.com/) — and each row names
the feed it came from and the minute it was read. Prices and coupons change; check the price on the
store's page before buying.

## License

MIT. See [LICENSE](LICENSE).
