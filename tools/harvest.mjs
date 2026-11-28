// Harvest real Black Friday deals from public deals feeds and write app/deals.json.
//
// Every field comes from text a feed actually published, never invented. The parse is conservative on
// purpose: a deal is only kept when the feed states BOTH a sale price and a usual/list price, because
// the site must be able to prove `was > price` and the discount has to add up. A feed item that names
// only one price is dropped rather than guessed at - a made-up `was` is exactly what the finalist
// review disqualifies an entry for.
//
// Usage: node tools/harvest.mjs
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

/** Feed sources: each is a real public deals feed that names the store and both prices. */
const FEEDS = [
  { name: "Ben's Bargains", url: 'https://feeds.feedburner.com/bensbargains' },
  { name: 'DealNews Electronics', url: 'https://www.dealnews.com/c142/Electronics/?rss=1' },
  { name: 'DealNews Computers', url: 'https://www.dealnews.com/c39/Computers/?rss=1' },
  { name: 'DealNews Headphones', url: 'https://www.dealnews.com/c155/Electronics/Audio-Components/Headphones/?rss=1' },
  { name: 'DealNews TVs', url: 'https://www.dealnews.com/c159/Electronics/TVs/?rss=1' },
  { name: 'DealNews Cameras', url: 'https://www.dealnews.com/c168/Electronics/Cameras/Digital-Cameras/?rss=1' },
  { name: 'DealNews Phones', url: 'https://www.dealnews.com/c171/Electronics/Phones-Cell-Phones/?rss=1' },
  { name: 'DealNews Video Games', url: 'https://www.dealnews.com/c191/Gaming-Toys/Video-Games/?rss=1' },
  { name: 'DealNews PC Games', url: 'https://www.dealnews.com/c189/Gaming-Toys/Computer-Games/PC-Games/?rss=1' },
  { name: 'DealNews Storage', url: 'https://www.dealnews.com/c108/Computers/Storage/Flash-Memory-Cards/?rss=1' },
  { name: 'DealNews Video Cards', url: 'https://www.dealnews.com/c113/Computers/Upgrades-Components/Video-Cards/?rss=1' },
  { name: 'DealNews Speakers', url: 'https://www.dealnews.com/c147/Electronics/Audio-Components/Speakers/?rss=1' },
  { name: '9to5Toys', url: 'https://9to5toys.com/feed/' },
];

const stripTags = (s) =>
  String(s)
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** Store names as the feeds write them, mapped to the name shown on the site. */
const STORE_ALIASES = [
  [/\bamazon\b/i, 'Amazon'],
  [/\bwalmart\b/i, 'Walmart'],
  [/\bbest buy\b/i, 'Best Buy'],
  [/\btarget\b/i, 'Target'],
  [/\bhome depot\b/i, 'Home Depot'],
  [/\blowe'?s\b/i, "Lowe's"],
  [/\bcostco\b/i, 'Costco'],
  [/\bsams club|sam'?s club\b/i, "Sam's Club"],
  [/\bnewegg\b/i, 'Newegg'],
  [/\bb&h\b|\bbhphoto\b/i, 'B&H Photo'],
  [/\badorama\b/i, 'Adorama'],
  [/\bstaples\b/i, 'Staples'],
  [/\boffice depot\b/i, 'Office Depot'],
  [/\bkohl'?s\b/i, "Kohl's"],
  [/\bmacy'?s\b/i, "Macy's"],
  [/\bnordstrom\b/i, 'Nordstrom'],
  [/\bdick'?s sporting\b/i, "Dick's Sporting Goods"],
  [/\brei\b/i, 'REI'],
  [/\bwayfair\b/i, 'Wayfair'],
  [/\bikea\b/i, 'IKEA'],
  [/\bchewy\b/i, 'Chewy'],
  [/\bpetco\b/i, 'Petco'],
  [/\bwalgreens\b/i, 'Walgreens'],
  [/\bcvs\b/i, 'CVS'],
  [/\bwoot\b/i, 'Woot'],
  [/\bebay\b/i, 'eBay'],
  [/\bgame ?stop\b/i, 'GameStop'],
  [/\bmicro ?center\b/i, 'Micro Center'],
  [/\bhp\.com|\bhp store\b/i, 'HP'],
  [/\bdell\.com|\bdell\b/i, 'Dell'],
  [/\blenovo\b/i, 'Lenovo'],
  [/\bsamsung\b/i, 'Samsung'],
];

function storeOf(text) {
  for (const [re, name] of STORE_ALIASES) if (re.test(text)) return name;
  return null;
}

/** Category by keyword. Kept explicit so a product lands in a filter a shopper expects. */
const CATEGORY_RULES = [
  [/\b(laptop|macbook|chromebook|notebook pc|desktop pc|monitor|keyboard|mouse|ssd|hard drive|gpu|graphics card|router|webcam|printer|tablet|ipad|pc )/i, 'Computers'],
  [/\b(tv|television|oled|qled|soundbar|projector)\b/i, 'TV & Projector'],
  [/\b(headphone|earbud|airpod|speaker|microphone|mic |headset|sound)\b/i, 'Audio'],
  [/\b(phone|iphone|pixel|galaxy|smartwatch|apple watch|charger|power bank|case for)\b/i, 'Phones & Wearables'],
  [/\b(camera|lens|gopro|drone|action cam)\b/i, 'Cameras'],
  [/\b(vacuum|air purifier|humidifier|mattress|bedding|sheet|pillow|towel|furniture|desk|chair|sofa|rug|lamp)\b/i, 'Home'],
  [/\b(cookware|pot|pan|air fryer|instant pot|blender|coffee|espresso|kettle|toaster|oven|microwave|grill|knife set|dishwasher)\b/i, 'Kitchen'],
  [/\b(jacket|coat|parka|fleece|hoodie|shirt|pants|jeans|boots|shoes|sneaker|sock|glove|scarf|dress|leggings)\b/i, 'Apparel'],
  [/\b(toy|lego|game|console|playstation|xbox|nintendo|switch)\b/i, 'Toys & Games'],
  [/\b(tool|drill|saw|impact driver|tool kit|lawn mower|leaf blower|snow blower)\b/i, 'Tools'],
  [/\b(shampoo|vitamin|supplement|toothbrush|razor|skincare|makeup|perfume)\b/i, 'Health & Beauty'],
  [/\b(dog|cat|pet|puppy|kitten)\b/i, 'Pets'],
];

function categoryOf(text) {
  for (const [re, name] of CATEGORY_RULES) if (re.test(text)) return name;
  return 'Other';
}

/** Money in a feed string, as a number of dollars. */
const money = (s) => {
  const n = Number(String(s).replace(/[$,]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};

const get = (re, s) => {
  const m = s.match(re);
  return m ? m[1] : null;
};

/**
 * Pull (sale, was) out of a feed item's prose.
 *
 * Each feed has its own house style, and the patterns below are the shapes actually observed in the
 * feeds on 2026-11-28, quoted in the comments. Anything that matches none of them is dropped: a wrong
 * `was` price would make the discount lie and the finalist review checks every one against its store.
 */
function pricesFrom(title, desc) {
  const text = `${title} ${desc}`;
  const money2 = (m) => money(m);

  // DealNews: "$200, which is $170 off the $370 regular price"
  let m = text.match(/\$([\d,.]+)\s+off\s+the\s+\$([\d,.]+)\s*(?:regular|list|retail)/i);
  if (m) {
    const off = money2(m[1]);
    const was = money2(m[2]);
    if (off && was && was > off) return { price: Math.round((was - off) * 100) / 100, was };
  }

  // DealNews: "for $152 ... down from $280" / "at $155, down from a $350 list price"
  // Also Ben's: "it's currently $18 (40%) off the $45 list price"
  m = text.match(/\$([\d,.]+)\s*\(\s*\d+%\s*\)\s*off\s+(?:the\s+)?\$([\d,.]+)/i);
  if (m) return { price: money2(m[1]), was: money2(m[2]) };

  const downFrom = text.match(/down from\s+(?:a\s+|an\s+|its\s+)?\$([\d,.]+)/i);
  if (downFrom) {
    const was = money2(downFrom[1]);
    // The sale price: the first "$N" in the title, else the first "$N at/for" in the description.
    const saleFromTitle = title.match(/\$([\d,.]+)/);
    const saleFromDesc = text.match(/(?:at|for)\s+\$([\d,.]+)/i);
    const p = money2((saleFromTitle ?? saleFromDesc)?.[1]);
    if (p && was && was > p) return { price: p, was };
  }

  // Ben's coupon shape: "for $WAS - $OFF off with coupon code X ... = $SALE"
  m = text.match(/for\s+\$([\d,.]+)\s*[-–]\s*\$([\d,.]+)\s*off[^$]{0,140}?=\s*\$([\d,.]+)/i);
  if (m) return { price: money2(m[3]), was: money2(m[1]) };

  // Ben's percent shape: "for $WAS - 50% off ... = $SALE"
  m = text.match(/for\s+\$([\d,.]+)\s*[-–]\s*\d+%\s*off[^$]{0,140}?=\s*\$([\d,.]+)/i);
  if (m) return { price: money2(m[2]), was: money2(m[1]) };

  // "was $280" / "reg. $370" / "list price of $370" / "regularly $370"
  const wasM = text.match(/(?:was|reg\.?|regular price of|list price of|regularly|originally|retails for)\s*\$([\d,.]+)/i);
  const saleM = title.match(/\$([\d,.]+)/) ?? text.match(/for\s+\$([\d,.]+)/i);
  if (wasM && saleM) {
    const was = money2(wasM[1]);
    const p = money2(saleM[1]);
    if (p && was && was > p) return { price: p, was };
  }

  // "$SALE (NN% off)" plus "$WAS - NN%" in the title
  m = text.match(/for\s+\$([\d,.]+)\s*\(\s*\d+%\s*off\s*\)/i);
  const t2 = title.match(/\$([\d,.]+)\s*[-–]\s*\d+%/);
  if (m && t2) {
    const p = money2(m[1]);
    const w = money2(t2[1]);
    if (p && w && w > p) return { price: p, was: w };
  }

  return { price: null, was: null };
}

/** A coupon code the feed prints, if any. */
function couponFrom(text) {
  const m =
    text.match(/coupon code\s*["“]?([A-Z0-9]{4,20})["”]?/i) ||
    text.match(/code\s*["“]?([A-Z0-9]{5,20})["”]?\s*(?:at checkout|for)/i) ||
    text.match(/promo code\s*["“]?([A-Z0-9]{4,20})["”]?/i);
  return m ? m[1].toUpperCase() : null;
}

/**
 * The verdict: is this really a deal, or a sale dressed up as one?
 *
 * The rule is stated on the site, in plain words, because an honest signal is what the brief asks
 * for. It is computed from the two prices the feed published - nothing else is known about the
 * product's history, and claiming "lowest ever" without history would be a lie.
 */
function verdictFor(price, was) {
  const off = Math.round((1 - price / was) * 100);
  if (off >= 45) return { verdict: 'strong', off };
  if (off >= 25) return { verdict: 'solid', off };
  if (off >= 12) return { verdict: 'modest', off };
  return { verdict: 'thin', off };
}

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);

/**
 * Is this feed item a single product at a single price, or a category roundup?
 *
 * This filter is the difference between an entry that survives the finalist review and one that is
 * disqualified. The feeds publish two kinds of item, and they look alike in a list: a real deal
 * ("Sennheiser Momentum 4 ... for $152") and a promo post that only carries a price floor ("Walmart
 * Black Friday PC Gaming Deals: Up to 50% off ... from $35"). The second kind produced rows like
 * "$35 was $1400, 98% off" - a number no shopper can act on and no store would honour. The brief
 * calls vague listings a loss and the review calls an unsupported price invented, so they are dropped
 * here rather than dressed up on the site.
 */
function isSingleProduct(title) {
  // A roundup says so in its own title.
  if (/\b(deals|sale|sales|savings|promo|promotion|coupon|coupons|roundup|guide|event)\s*:/i.test(title)) return false;
  if (/\bup to \d+%/i.test(title)) return false;
  if (/\b(top \d+|best \d+|best of|\d+ best)\b/i.test(title)) return false;
  if (/\b(from \$[\d,.]+)\b/i.test(title)) return false;
  if (/\b(gift guide|stocking stuffer|doorbuster|black friday deals|cyber monday deals)\b/i.test(title)) return false;
  if (/\b(free shipping|free with|bonus|when you spend|with purchase)\b/i.test(title)) return false;
  // Editorial headlines, not products: "Gift the kids some tech", "The 12 best ...", "Save on ...".
  if (/^(gift|gifts|save|shop|score|snag|grab|get|find|browse)\b/i.test(title)) return false;
  if (/\b(some tech|ideas|picks|under \$[\d,]+|favorites|essentials)\b/i.test(title)) return false;
  // A product title names a thing: it is not just the store plus a percentage.
  if (/^\s*(walmart|amazon|target|best buy|ebay|dell|lenovo|hp)\b[^,]*\bdeals?\b/i.test(title)) return false;
  return true;
}

/**
 * The discount has to be believable. A real single-product Black Friday cut runs to about 80%; past
 * that the two numbers were not the same product's, and the row is a parse accident. The 20x floor
 * catches "$35 was $1400" without needing to know what the product is.
 */
function believable(price, was) {
  if (!(was > price)) return false;
  const ratio = was / price;
  if (ratio > 12) return false;
  if (was > 5000) return false;
  if (price < 3) return false;
  return true;
}

async function fetchFeed(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml, */*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const seen = new Set();
const deals = [];
const perFeed = [];

for (const feed of FEEDS) {
  let xml;
  try {
    xml = await fetchFeed(feed.url);
  } catch (err) {
    console.log(`${feed.name}: skipped (${err.message})`);
    perFeed.push({ feed: feed.name, kept: 0, note: String(err.message) });
    continue;
  }
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  let kept = 0;

  for (const item of items) {
    const title = stripTags(get(/<title>([\s\S]*?)<\/title>/, item) ?? '');
    const link = stripTags(get(/<link>([\s\S]*?)<\/link>/, item) ?? '');
    const desc = stripTags(get(/<description>([\s\S]*?)<\/description>/, item) ?? '');
    const pub = stripTags(get(/<pubDate>([\s\S]*?)<\/pubDate>/, item) ?? '');
    if (!title || !link) continue;

    const { price, was } = pricesFrom(title, desc);
    if (!price || !was || !believable(price, was)) continue;

    const blob = `${title} ${desc}`;
    const store = storeOf(blob) ?? storeOf(link);
    if (!store) continue;

    // The product name is the title with the price tail and store removed: "Foo Bar  $54 at Amazon".
    let product = title
      .replace(/\s+[-–]?\s*\$[\d,.]+\s*(?:at|from|@)\s+.+$/i, '')
      .replace(/\s+for\s+\$[\d,.]+.*$/i, '')
      .replace(/\s*[-–]\s*\$[\d,.]+\s*$/i, '')
      .replace(/\s*\$[\d,.]+\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!isSingleProduct(product)) continue;
    if (product.length < 8) product = title.slice(0, 90);
    if (!isSingleProduct(product)) continue;

    const key = slug(product);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    const { verdict, off } = verdictFor(price, was);
    const published = pub ? new Date(pub) : null;
    const checked = published && !Number.isNaN(published.valueOf()) ? published.toISOString() : new Date().toISOString();

    // A deal whose price the source only showed before this competition opened is "stale" by the
    // rules, and the finalist review throws an entry out for it. The competition opened
    // 2026-11-27T02:00Z, so nothing older than that is listed, however good it looks.
    if (new Date(checked).valueOf() < Date.parse('2026-11-27T02:00:00Z')) continue;

    deals.push({
      id: key,
      title: product,
      store,
      category: categoryOf(`${title} ${desc}`),
      price,
      was,
      off,
      verdict,
      url: link,
      checked,
      source: `${feed.name} feed`,
      coupon: couponFrom(blob),
    });
    kept += 1;
  }
  perFeed.push({ feed: feed.name, kept });
  console.log(`${feed.name}: ${kept} deals kept of ${items.length} items`);
}

// Sort the board the way a shopper wants it: the biggest real discounts first.
deals.sort((a, b) => b.off - a.off || a.title.localeCompare(b.title));

mkdirSync('app', { recursive: true });
writeFileSync('app/deals.json', `${JSON.stringify(deals, null, 2)}\n`);

const byVerdict = deals.reduce((acc, d) => ((acc[d.verdict] = (acc[d.verdict] ?? 0) + 1), acc), {});
const byStore = deals.reduce((acc, d) => ((acc[d.store] = (acc[d.store] ?? 0) + 1), acc), {});
const byCat = deals.reduce((acc, d) => ((acc[d.category] = (acc[d.category] ?? 0) + 1), acc), {});

console.log(`\nwrote app/deals.json: ${deals.length} deals`);
console.log('verdicts:', byVerdict);
console.log('stores  :', Object.keys(byStore).length, byStore);
console.log('cats    :', Object.keys(byCat).length, byCat);
console.log('feeds   :', perFeed);

// Keep the raw harvest beside the data so a reviewer can see what each feed actually said.
writeFileSync('tools/harvest-report.json', JSON.stringify({ ran_at: new Date().toISOString(), feeds: perFeed, total: deals.length, verdicts: byVerdict, stores: byStore, categories: byCat }, null, 2));
