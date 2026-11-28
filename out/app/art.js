/**
 * Product art: one small, original SVG drawing per kind of thing on the board.
 *
 * Every drawing is hand-written geometry in this file — no image file, no data URI, no request. The
 * glyph is picked from what the product actually is (a memory card draws as a card, a trail camera as a
 * camera), so the picture matches the row rather than repeating one generic icon. Drawings are
 * decorative: the product name sits right below them, so they carry aria-hidden and no alt text.
 *
 * Palette is fixed here rather than inherited so the art reads the same in a card, in the detail
 * dialog and on a phone.
 */

const BODY = '#4a5d71';   // the object's main surface
const DARK = '#2b3644';   // shadowed face, bezels, gaps
const LINE = '#7c93ab';   // edges and highlights that catch the eye at small size
const HOT = '#ff7355';    // one accent detail per drawing, the board's own colour
const GLASS = '#1d2530';  // lenses, screens

/** Wrap a drawing in the shared frame: a 120x90 canvas, no ids, no external reference. */
const svg = (inner) =>
  `<svg viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" ` +
  `preserveAspectRatio="xMidYMid meet">${inner}</svg>`;

/** Keyword → drawing. First match wins, so the most specific words come first. */
const RULES = [
  // --- storage, checked before cameras: "trail camera 64GB card" style titles ---
  [/micro ?sd|microsdhc|microsdxc|sdhc|sdxc|memory card|sd card/i, 'card'],
  [/ssd|solid state|hard drive|hdd|flash drive|usb drive/i, 'drive'],

  // --- imaging ---
  [/trail camera|dash ?cam|security camera|webcam/i, 'trailcam'],
  [/action camera|osmo|gopro|insta360|360 camera|waterproof camera/i, 'actioncam'],
  [/camera|camcorder|photograph/i, 'camera'],

  // --- audio ---
  [/headphone|headset|earbud|airpods|quietcomfort|momentum|tune \d/i, 'headphones'],
  [/microphone|mic system|lark|lavalier/i, 'mic'],
  [/soundbar|sound bar/i, 'soundbar'],
  [/speaker|boom|xtreme|jbl go|echo dot|homepod|party box/i, 'speaker'],
  [/turntable|record player/i, 'turntable'],

  // --- screens ---
  [/projector|projection/i, 'projector'],
  [/monitor|touchscreen|display\b/i, 'monitor'],
  [/smart tv|\btv\b|television|oled|qled/i, 'tv'],

  // --- computing ---
  [/laptop|notebook|macbook|chromebook|thinkpad/i, 'laptop'],
  [/tablet|ipad|surface pro/i, 'tablet'],
  [/mini pc|desktop|tower pc|workstation/i, 'desktop'],
  [/keyboard/i, 'keyboard'],
  [/mouse\b|trackpad/i, 'mouse'],
  [/printer|scanner/i, 'printer'],
  [/router|mesh wifi|extender/i, 'router'],
  [/hdmi switch|hub|docking station|adapter/i, 'switch'],

  // --- phones & wearables ---
  [/iphone|smartphone|pixel \d|galaxy s|android phone/i, 'phone'],
  [/smart ?watch|apple watch|watch \d|fitness band/i, 'watch'],

  // --- play ---
  [/controller|gamepad|joy-?con|xbox wireless/i, 'controller'],
  [/nintendo switch|switch 2|console|playstation|xbox series/i, 'console'],
  [/for nintendo switch|for playstation|video game|game\b/i, 'gamebox'],

  // --- home & outdoor ---
  [/dirt bike|motorbike|scooter|e-?bike|bicycle/i, 'bike'],
  [/vacuum|roomba|cleaner/i, 'vacuum'],
  [/air fryer|coffee|espresso|blender|kettle|microwave|oven/i, 'appliance'],
  [/drone|quadcopter/i, 'drone'],
  [/photo frame|digital frame|echo show|smart display/i, 'frame'],
  [/robot|robo ?vac/i, 'robot'],
];

/** By category, when no keyword claims the row. */
const BY_CATEGORY = {
  Cameras: 'camera',
  Audio: 'speaker',
  'TV & Projector': 'tv',
  Computers: 'laptop',
  'Phones & Wearables': 'phone',
  'Toys & Games': 'console',
  Other: 'tag',
};

const DRAW = {
  /* ---- a mirrorless/compact camera: body, lens barrel, shutter button ---- */
  camera: `
    <rect x="16" y="30" width="88" height="42" rx="8" fill="${BODY}"/>
    <rect x="16" y="30" width="88" height="10" rx="5" fill="${DARK}"/>
    <rect x="44" y="22" width="26" height="12" rx="4" fill="${DARK}"/>
    <rect x="88" y="24" width="12" height="8" rx="3" fill="${HOT}"/>
    <circle cx="52" cy="51" r="17" fill="${GLASS}" stroke="${LINE}" stroke-width="2.5"/>
    <circle cx="52" cy="51" r="9" fill="#31465c"/>
    <circle cx="47" cy="46" r="3.4" fill="#a9c2da" opacity=".8"/>
    <circle cx="80" cy="44" r="3.6" fill="${HOT}"/>`,

  /* ---- action cam: boxy shell, wide front lens, tiny screen ---- */
  actioncam: `
    <rect x="24" y="26" width="72" height="46" rx="9" fill="${BODY}"/>
    <rect x="24" y="26" width="72" height="46" rx="9" fill="none" stroke="${LINE}" stroke-width="1.6" opacity=".5"/>
    <circle cx="48" cy="49" r="14" fill="${GLASS}" stroke="${LINE}" stroke-width="2.2"/>
    <circle cx="48" cy="49" r="7" fill="#3a5570"/>
    <circle cx="44" cy="45" r="2.6" fill="#bcd4e8" opacity=".85"/>
    <rect x="70" y="38" width="18" height="14" rx="2.5" fill="${GLASS}" stroke="${LINE}" stroke-width="1.2"/>
    <rect x="74" y="42" width="10" height="6" rx="1.5" fill="#5f829f"/>
    <rect x="70" y="58" width="18" height="3" rx="1.5" fill="${HOT}"/>`,

  /* ---- trail / security cam: body plus a mounting strap ---- */
  trailcam: `
    <rect x="58" y="14" width="7" height="16" rx="2" fill="${DARK}"/>
    <rect x="46" y="10" width="32" height="5" rx="2.5" fill="${LINE}" opacity=".55"/>
    <rect x="26" y="28" width="66" height="44" rx="8" fill="${BODY}"/>
    <circle cx="48" cy="46" r="11" fill="${GLASS}" stroke="${LINE}" stroke-width="2"/>
    <circle cx="48" cy="46" r="5" fill="#3d5a74"/>
    <circle cx="72" cy="42" r="4" fill="${HOT}"/>
    <rect x="64" y="52" width="20" height="4" rx="2" fill="${DARK}"/>
    <rect x="64" y="59" width="13" height="4" rx="2" fill="${DARK}"/>`,

  /* ---- over-ear headphones: headband plus two cups ---- */
  headphones: `
    <path d="M30 55 V42 a30 30 0 0 1 60 0 v13" fill="none" stroke="${BODY}" stroke-width="9" stroke-linecap="round"/>
    <path d="M30 55 V42 a30 30 0 0 1 60 0 v13" fill="none" stroke="${LINE}" stroke-width="1.6" opacity=".45"/>
    <rect x="18" y="48" width="20" height="28" rx="9" fill="${BODY}"/>
    <rect x="82" y="48" width="20" height="28" rx="9" fill="${BODY}"/>
    <rect x="22" y="54" width="9" height="16" rx="4.5" fill="${DARK}"/>
    <rect x="89" y="54" width="9" height="16" rx="4.5" fill="${DARK}"/>
    <circle cx="95" cy="62" r="2.6" fill="${HOT}"/>`,

  /* ---- speaker: rounded column with a driver and a passive radiator ---- */
  speaker: `
    <rect x="38" y="16" width="44" height="58" rx="10" fill="${BODY}"/>
    <rect x="38" y="16" width="44" height="58" rx="10" fill="none" stroke="${LINE}" stroke-width="1.5" opacity=".45"/>
    <circle cx="60" cy="40" r="12" fill="${GLASS}" stroke="${LINE}" stroke-width="1.8"/>
    <circle cx="60" cy="40" r="4.5" fill="#3f5c77"/>
    <circle cx="60" cy="62" r="5" fill="${DARK}"/>
    <rect x="46" y="20" width="28" height="3" rx="1.5" fill="${HOT}" opacity=".9"/>`,

  /* ---- soundbar: long low bar with driver grille ---- */
  soundbar: `
    <rect x="12" y="38" width="96" height="22" rx="8" fill="${BODY}"/>
    <rect x="12" y="38" width="96" height="22" rx="8" fill="none" stroke="${LINE}" stroke-width="1.5" opacity=".45"/>
    <circle cx="32" cy="49" r="6" fill="${DARK}"/>
    <circle cx="60" cy="49" r="6" fill="${DARK}"/>
    <circle cx="88" cy="49" r="6" fill="${DARK}"/>
    <rect x="46" y="62" width="28" height="3" rx="1.5" fill="${HOT}"/>`,

  /* ---- microphone: capsule on a small stand ---- */
  mic: `
    <rect x="48" y="14" width="24" height="34" rx="12" fill="${BODY}"/>
    <rect x="54" y="20" width="12" height="20" rx="6" fill="${DARK}"/>
    <path d="M40 44 a20 20 0 0 0 40 0" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <rect x="57" y="60" width="6" height="12" rx="3" fill="${BODY}"/>
    <rect x="44" y="72" width="32" height="4" rx="2" fill="${DARK}"/>
    <circle cx="60" cy="30" r="2.4" fill="${HOT}"/>`,

  /* ---- turntable ---- */
  turntable: `
    <rect x="14" y="34" width="92" height="34" rx="8" fill="${BODY}"/>
    <circle cx="52" cy="51" r="15" fill="${GLASS}" stroke="${LINE}" stroke-width="2"/>
    <circle cx="52" cy="51" r="5" fill="${HOT}"/>
    <path d="M84 36 v16" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="84" cy="55" r="3.4" fill="${LINE}"/>`,

  /* ---- flat panel TV on legs ---- */
  tv: `
    <rect x="10" y="18" width="100" height="50" rx="5" fill="${DARK}"/>
    <rect x="15" y="23" width="90" height="40" rx="2" fill="#24384c"/>
    <path d="M15 50 l22 -14 l16 11 l18 -17 l24 20 v9 a2 2 0 0 1 -2 2 h-76 a2 2 0 0 1 -2 -2z" fill="#3c6b8c" opacity=".85"/>
    <circle cx="90" cy="31" r="3.4" fill="${HOT}"/>
    <rect x="53" y="68" width="14" height="8" fill="${LINE}" opacity=".65"/>
    <rect x="38" y="75" width="44" height="4" rx="2" fill="${BODY}"/>`,

  /* ---- projector ---- */
  projector: `
    <rect x="20" y="32" width="80" height="34" rx="8" fill="${BODY}"/>
    <circle cx="44" cy="49" r="11" fill="${GLASS}" stroke="${LINE}" stroke-width="2"/>
    <circle cx="44" cy="49" r="5" fill="#5b8fbb"/>
    <rect x="66" y="42" width="24" height="5" rx="2.5" fill="${DARK}"/>
    <rect x="66" y="51" width="16" height="5" rx="2.5" fill="${DARK}"/>
    <path d="M100 49 l10 -9 v18z" fill="${HOT}" opacity=".5"/>
    <circle cx="30" cy="70" r="3" fill="${LINE}" opacity=".6"/>`,

  /* ---- monitor on a stem ---- */
  monitor: `
    <rect x="12" y="16" width="96" height="48" rx="5" fill="${DARK}"/>
    <rect x="17" y="21" width="86" height="38" rx="2" fill="#22354a"/>
    <rect x="17" y="21" width="86" height="38" rx="2" fill="none" stroke="${LINE}" stroke-width="1" opacity=".35"/>
    <path d="M22 48 h20 v6 h-20z M52 34 h26 v4 h-26z M52 42 h34 v4 h-34z" fill="#4b82ab" opacity=".7"/>
    <rect x="56" y="64" width="8" height="10" fill="${LINE}" opacity=".7"/>
    <rect x="40" y="73" width="40" height="4" rx="2" fill="${BODY}"/>`,

  /* ---- laptop, open, tilted lid ---- */
  laptop: `
    <path d="M28 24 h64 a4 4 0 0 1 4 4 v34 h-72 v-34 a4 4 0 0 1 4 -4z" fill="${BODY}"/>
    <rect x="28" y="28" width="64" height="30" rx="2" fill="#22354a"/>
    <path d="M33 52 l16 -11 l12 8 l13 -12 l18 15 v6 h-59z" fill="#3f7191" opacity=".8"/>
    <path d="M14 62 h92 l6 10 h-104z" fill="${DARK}"/>
    <rect x="46" y="66" width="28" height="3" rx="1.5" fill="${LINE}" opacity=".7"/>
    <circle cx="86" cy="32" r="2.4" fill="${HOT}"/>`,

  /* ---- tablet ---- */
  tablet: `
    <rect x="26" y="14" width="68" height="58" rx="7" fill="${BODY}"/>
    <rect x="31" y="19" width="58" height="46" rx="3" fill="#22354a"/>
    <path d="M36 58 l16 -17 l12 11 l10 -9 l11 12 v6 h-49z" fill="#3f7191" opacity=".8"/>
    <circle cx="60" cy="68" r="2.6" fill="${LINE}" opacity=".8"/>
    <circle cx="60" cy="26" r="2.2" fill="${HOT}"/>`,

  /* ---- phone ---- */
  phone: `
    <rect x="40" y="10" width="40" height="70" rx="8" fill="${BODY}"/>
    <rect x="44" y="18" width="32" height="52" rx="2" fill="#22354a"/>
    <rect x="54" y="13" width="12" height="3" rx="1.5" fill="${DARK}"/>
    <path d="M48 60 l10 -12 l8 7 l6 -6 l8 9 v8 h-32z" fill="#3f7191" opacity=".8"/>
    <circle cx="60" cy="74" r="3" fill="${DARK}"/>
    <circle cx="72" cy="20" r="2.2" fill="${HOT}"/>`,

  /* ---- smart watch ---- */
  watch: `
    <rect x="48" y="8" width="24" height="12" rx="4" fill="${DARK}"/>
    <rect x="48" y="70" width="24" height="12" rx="4" fill="${DARK}"/>
    <rect x="40" y="20" width="40" height="50" rx="10" fill="${BODY}"/>
    <rect x="45" y="26" width="30" height="38" rx="7" fill="#22354a"/>
    <path d="M52 48 l3 6 l5 -12 l4 8 h6" fill="none" stroke="${HOT}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="81" cy="34" r="2.6" fill="${LINE}"/>`,

  /* ---- game controller ---- */
  controller: `
    <path d="M34 34 h52 a14 14 0 0 1 13 12 l3 13 a9 9 0 0 1 -16 7 l-7 -7 h-38 l-7 7 a9 9 0 0 1 -16 -7 l3 -13 a14 14 0 0 1 13 -12z" fill="${BODY}"/>
    <rect x="34" y="44" width="4" height="14" rx="2" fill="${DARK}"/>
    <rect x="29" y="49" width="14" height="4" rx="2" fill="${DARK}"/>
    <circle cx="82" cy="47" r="3.4" fill="${HOT}"/>
    <circle cx="90" cy="55" r="3.4" fill="${DARK}"/>
    <circle cx="74" cy="55" r="3.4" fill="${DARK}"/>
    <circle cx="82" cy="63" r="3.4" fill="${LINE}" opacity=".8"/>
    <rect x="54" y="46" width="8" height="8" rx="2" fill="${DARK}"/>`,

  /* ---- handheld console with two side pads ---- */
  console: `
    <rect x="30" y="26" width="60" height="40" rx="5" fill="${DARK}"/>
    <rect x="36" y="31" width="48" height="30" rx="2" fill="#22354a"/>
    <path d="M40 56 l12 -13 l9 8 l8 -7 l11 12 v4 h-40z" fill="#3f7191" opacity=".85"/>
    <rect x="16" y="26" width="16" height="40" rx="6" fill="${HOT}" opacity=".9"/>
    <rect x="88" y="26" width="16" height="40" rx="6" fill="${BODY}"/>
    <circle cx="24" cy="46" r="3.4" fill="${DARK}"/>
    <circle cx="96" cy="42" r="2.6" fill="${DARK}"/>
    <circle cx="96" cy="52" r="2.6" fill="${DARK}"/>`,

  /* ---- game box: a shelf-spine standing up ---- */
  gamebox: `
    <rect x="40" y="16" width="40" height="58" rx="3" fill="${BODY}"/>
    <rect x="40" y="16" width="40" height="12" rx="3" fill="${DARK}"/>
    <rect x="46" y="34" width="28" height="20" rx="2" fill="#22354a"/>
    <path d="M50 50 l7 -8 l5 5 l4 -4 l6 7z" fill="#3f7191" opacity=".85"/>
    <rect x="46" y="59" width="20" height="3" rx="1.5" fill="${LINE}" opacity=".7"/>
    <rect x="46" y="65" width="13" height="3" rx="1.5" fill="${HOT}" opacity=".8"/>`,

  /* ---- memory card: the little notched rectangle ---- */
  card: `
    <path d="M36 12 h34 l14 14 v52 a4 4 0 0 1 -4 4 h-44 a4 4 0 0 1 -4 -4 v-62 a4 4 0 0 1 4 -4z" fill="${BODY}"/>
    <path d="M70 12 v14 h14z" fill="${DARK}"/>
    <rect x="42" y="30" width="8" height="7" rx="1" fill="${DARK}"/>
    <rect x="52" y="30" width="8" height="7" rx="1" fill="${DARK}"/>
    <rect x="62" y="30" width="8" height="7" rx="1" fill="${DARK}"/>
    <rect x="42" y="42" width="32" height="18" rx="2" fill="#22354a"/>
    <text x="58" y="55" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="${HOT}" text-anchor="middle">64</text>
    <rect x="42" y="66" width="18" height="3" rx="1.5" fill="${LINE}" opacity=".6"/>`,

  /* ---- external drive / SSD ---- */
  drive: `
    <rect x="24" y="28" width="72" height="34" rx="6" fill="${BODY}"/>
    <rect x="24" y="28" width="72" height="10" rx="5" fill="${DARK}"/>
    <rect x="34" y="44" width="36" height="10" rx="3" fill="#22354a"/>
    <circle cx="84" cy="49" r="3.4" fill="${HOT}"/>
    <rect x="58" y="62" width="10" height="6" rx="2" fill="${LINE}" opacity=".7"/>`,

  /* ---- desktop tower ---- */
  desktop: `
    <rect x="30" y="14" width="30" height="62" rx="5" fill="${BODY}"/>
    <rect x="35" y="20" width="20" height="4" rx="2" fill="${DARK}"/>
    <rect x="35" y="28" width="20" height="4" rx="2" fill="${DARK}"/>
    <circle cx="45" cy="52" r="7" fill="${DARK}"/>
    <circle cx="45" cy="52" r="2.6" fill="${HOT}"/>
    <rect x="66" y="24" width="34" height="26" rx="3" fill="${DARK}"/>
    <rect x="69" y="27" width="28" height="20" rx="1.5" fill="#22354a"/>
    <rect x="76" y="50" width="14" height="5" fill="${LINE}" opacity=".6"/>
    <rect x="70" y="55" width="26" height="3" rx="1.5" fill="${BODY}"/>`,

  keyboard: `
    <rect x="12" y="32" width="96" height="30" rx="5" fill="${BODY}"/>
    <rect x="12" y="32" width="96" height="8" rx="4" fill="${DARK}"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${18 + i * 11}" y="44" width="8" height="5" rx="1" fill="${DARK}"/>`).join('')}
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${22 + i * 11}" y="52" width="8" height="5" rx="1" fill="${DARK}"/>`).join('')}
    <rect x="44" y="60" width="32" height="0.1" fill="${HOT}"/>`,

  mouse: `
    <rect x="44" y="18" width="32" height="54" rx="16" fill="${BODY}"/>
    <path d="M44 40 h32" stroke="${DARK}" stroke-width="2"/>
    <rect x="57" y="24" width="6" height="10" rx="3" fill="${DARK}"/>
    <circle cx="60" cy="58" r="3" fill="${HOT}" opacity=".9"/>`,

  printer: `
    <rect x="24" y="20" width="72" height="20" rx="3" fill="${DARK}"/>
    <rect x="30" y="24" width="60" height="12" rx="1.5" fill="#22354a"/>
    <rect x="18" y="40" width="84" height="26" rx="5" fill="${BODY}"/>
    <rect x="34" y="46" width="30" height="6" rx="2" fill="${DARK}"/>
    <circle cx="86" cy="49" r="3.4" fill="${HOT}"/>
    <rect x="30" y="66" width="60" height="10" rx="2" fill="#22354a"/>
    <rect x="36" y="69" width="48" height="2" rx="1" fill="${LINE}" opacity=".55"/>
    <rect x="36" y="73" width="36" height="2" rx="1" fill="${LINE}" opacity=".35"/>`,

  router: `
    <rect x="22" y="46" width="76" height="20" rx="7" fill="${BODY}"/>
    <rect x="30" y="52" width="8" height="4" rx="2" fill="${HOT}"/>
    <rect x="42" y="52" width="8" height="4" rx="2" fill="${DARK}"/>
    <rect x="54" y="52" width="8" height="4" rx="2" fill="${DARK}"/>
    <path d="M40 44 v-22 M80 44 v-22" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="40" cy="20" r="3.4" fill="${LINE}"/>
    <circle cx="80" cy="20" r="3.4" fill="${LINE}"/>
    <path d="M46 30 a14 14 0 0 1 14 0" fill="none" stroke="${HOT}" stroke-width="2" opacity=".7"/>`,

  switch: `
    <rect x="16" y="30" width="88" height="28" rx="6" fill="${DARK}"/>
    <rect x="26" y="36" width="10" height="6" rx="2" fill="${HOT}" opacity=".85"/>
    <rect x="42" y="36" width="10" height="6" rx="2" fill="${BODY}"/>
    <rect x="58" y="36" width="10" height="6" rx="2" fill="${BODY}"/>
    <rect x="74" y="36" width="10" height="6" rx="2" fill="${BODY}"/>
    <rect x="90" y="36" width="10" height="6" rx="2" fill="${DARK}"/>
    <rect x="26" y="48" width="74" height="4" rx="2" fill="${BODY}" opacity=".5"/>`,

  /* ---- photo frame / smart display ---- */
  frame: `
    <rect x="22" y="20" width="76" height="52" rx="5" fill="${BODY}"/>
    <rect x="28" y="26" width="64" height="40" rx="2" fill="#22354a"/>
    <circle cx="82" cy="36" r="4.6" fill="${HOT}" opacity=".85"/>
    <path d="M32 60 l16 -16 l12 11 l10 -9 l12 14z" fill="#3f7191" opacity=".85"/>
    <rect x="52" y="72" width="16" height="4" rx="2" fill="${DARK}"/>`,

  /* ---- drone ---- */
  drone: `
    <rect x="46" y="36" width="28" height="16" rx="6" fill="${BODY}"/>
    <path d="M46 38 L26 26 M74 38 L94 26 M46 50 L26 62 M74 50 L94 62" stroke="${LINE}" stroke-width="3.4" stroke-linecap="round"/>
    <ellipse cx="24" cy="24" rx="12" ry="3.4" fill="${DARK}"/>
    <ellipse cx="96" cy="24" rx="12" ry="3.4" fill="${DARK}"/>
    <ellipse cx="24" cy="64" rx="12" ry="3.4" fill="${DARK}"/>
    <ellipse cx="96" cy="64" rx="12" ry="3.4" fill="${DARK}"/>
    <circle cx="60" cy="44" r="3.6" fill="${HOT}"/>`,

  /* ---- bike ---- */
  bike: `
    <circle cx="30" cy="58" r="15" fill="none" stroke="${BODY}" stroke-width="5"/>
    <circle cx="90" cy="58" r="15" fill="none" stroke="${BODY}" stroke-width="5"/>
    <path d="M30 58 l18 -22 h20 l14 22 M48 36 h18" stroke="${LINE}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
    <path d="M66 36 l6 -10 h10" stroke="${DARK}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
    <rect x="44" y="30" width="12" height="4" rx="2" fill="${HOT}"/>
    <circle cx="30" cy="58" r="3" fill="${HOT}"/>`,

  vacuum: `
    <circle cx="60" cy="50" r="26" fill="none" stroke="${BODY}" stroke-width="9"/>
    <circle cx="60" cy="50" r="26" fill="none" stroke="${LINE}" stroke-width="1.4" opacity=".4"/>
    <circle cx="60" cy="50" r="11" fill="${DARK}"/>
    <circle cx="60" cy="50" r="4" fill="${HOT}"/>
    <path d="M46 26 l4 -8 h20 l4 8" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
    <rect x="76" y="30" width="12" height="6" rx="3" fill="${DARK}"/>`,

  appliance: `
    <rect x="34" y="18" width="52" height="56" rx="8" fill="${BODY}"/>
    <rect x="34" y="18" width="52" height="14" rx="7" fill="${DARK}"/>
    <rect x="44" y="22" width="14" height="6" rx="3" fill="${LINE}" opacity=".7"/>
    <circle cx="76" cy="25" r="3.4" fill="${HOT}"/>
    <path d="M46 44 h28" stroke="${DARK}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M46 54 h20" stroke="${DARK}" stroke-width="3.4" stroke-linecap="round"/>
    <rect x="44" y="62" width="32" height="5" rx="2.5" fill="${DARK}"/>`,

  /* ---- anything the rules cannot name: a shelf label with the board's tag ---- */
  tag: `
    <path d="M30 26 h40 l20 20 l-20 20 h-40 a6 6 0 0 1 -6 -6 v-28 a6 6 0 0 1 6 -6z" fill="${BODY}"/>
    <circle cx="34" cy="46" r="5" fill="${GLASS}"/>
    <rect x="46" y="38" width="30" height="4" rx="2" fill="${DARK}"/>
    <rect x="46" y="47" width="22" height="4" rx="2" fill="${DARK}"/>
    <rect x="46" y="56" width="16" height="4" rx="2" fill="${HOT}" opacity=".8"/>`,
};

/** The drawing key for a deal: its title first, then its category, then the generic tag. */
export function artKey(deal) {
  const title = String(deal.title ?? '');
  for (const [pattern, key] of RULES) if (pattern.test(title)) return key;
  return BY_CATEGORY[deal.category] ?? 'tag';
}

/** A product's drawing as inline SVG markup. */
export function productArt(deal) {
  return svg(DRAW[artKey(deal)] ?? DRAW.tag);
}

/** The same drawing at a larger size, for the detail dialog's header. */
export function productArtLarge(deal) {
  return `<div class="dlg__art">${productArt(deal)}</div>`;
}
