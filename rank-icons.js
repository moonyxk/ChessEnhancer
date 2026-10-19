(() => {
if (window.__chessEnhancerRankIcons) return;

// Original vector emblems, one unique icon per rank (28 tiered ranks + 3 champion titles).
// Tiered ranks share a family emblem; levels I-IV add progressively richer ornaments (ring, side gems, rays, crest gem); champion titles have their own emblem.
const LEVELS = ["I", "II", "III", "IV"];
const LEVEL_PATTERN = /^(.+) (I|II|III|IV)$/;
const FAMILIES = ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Champion", "Legendary"];
const COLORS = {
  Bronze: { l: "#f6c08e", m: "#cd7f32", d: "#6e3b14", a: "#ffe2bd" },
  Silver: { l: "#ffffff", m: "#c0c7d1", d: "#5d6877", a: "#e8f0ff" },
  Gold: { l: "#fff3b0", m: "#f5c518", d: "#9a6200", a: "#fffbe0" },
  Platinum: { l: "#eafcff", m: "#7fd6e6", d: "#2a7488", a: "#ffffff" },
  Diamond: { l: "#dcf4ff", m: "#4cc3ff", d: "#1250a8", a: "#ffffff" },
  Champion: { l: "#ffd0d0", m: "#e5484d", d: "#80182a", a: "#ffe08a" },
  Legendary: { l: "#ecd2ff", m: "#a855f7", d: "#44198a", a: "#ffd166" },
  "Legendary Champion": { l: "#fff3b0", m: "#f5c518", d: "#9a6200", a: "#b36cff" },
  "Mythical Champion": { l: "#b4f7ff", m: "#ff4fd8", d: "#4f1fa8", a: "#5ff2ff" },
  "Supreme Champion": { l: "#ffffff", m: "#ffd54a", d: "#e07a00", a: "#ffffff" }
};
const SPECIAL = ["Legendary Champion", "Mythical Champion", "Supreme Champion"];
const LABELS = FAMILIES.flatMap((name) => LEVELS.map((level) => `${name} ${level}`)).concat(SPECIAL);

const GOLD = "#f5c518";
const SHIELD_OUTER = "M0 -27 L22 -20 V2 C22 15 11 24 0 29 C-11 24 -22 15 -22 2 V-20 Z";
const SHIELD_INNER = "M0 -21.5 L16.5 -16 V2 C16.5 12 8.5 18.5 0 22.5 C-8.5 18.5 -16.5 12 -16.5 2 V-16 Z";
const SHIELD_HALF = "M0 -21.5 L-16.5 -16 V2 C-16.5 12 -8.5 18.5 0 22.5 Z";
const WING = "M-14 -2 C-19 -11 -26 -15 -34 -14 C-31 -10 -30 -8 -29 -5 C-27 -5 -26 -4 -25 -3 C-26 -1 -26 1 -25 3 C-23 3 -22 4 -21 5 C-21 7 -20 9 -18 10 C-15 9 -14 7 -14 5 Z";

const round = (value) => Number(value.toFixed(2));
const points = (list) => list.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");
const polar = (radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
};
const regular = (sides, radius, offset = -90) =>
  points(Array.from({ length: sides }, (_, index) => polar(radius, offset + (360 / sides) * index)));
const star = (spikes, outer, inner, offset = -90) =>
  points(Array.from({ length: spikes * 2 }, (_, index) => polar(index % 2 ? inner : outer, offset + (180 / spikes) * index)));

function shield(p, c, scale = 1) {
  return `<g transform="scale(${scale})">
    <path d="${SHIELD_OUTER}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="${SHIELD_INNER}" fill="url(#${p}h)" stroke="${c.l}" stroke-opacity=".55"/>
    <path d="${SHIELD_HALF}" fill="#fff" fill-opacity=".2"/>
    <polygon points="${star(5, 8, 3.4)}" fill="${c.a}" stroke="${c.d}" stroke-width=".8" stroke-linejoin="round"/>
  </g>`;
}

function sword(p, c, rotation) {
  return `<g transform="rotate(${rotation})">
    <polygon points="0,-30 3.4,-23 3.4,11 -3.4,11 -3.4,-23" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.2" stroke-linejoin="round"/>
    <line x1="0" y1="-24" x2="0" y2="9" stroke="#fff" stroke-opacity=".75" stroke-width="1.2"/>
    <rect x="-9.5" y="11" width="19" height="3.8" rx="1.6" fill="${GOLD}" stroke="${c.d}" stroke-width="1"/>
    <rect x="-2" y="14.8" width="4" height="8" fill="${c.d}"/>
    <circle cy="25" r="3" fill="${GOLD}" stroke="${c.d}" stroke-width="1"/>
  </g>`;
}

function trophy(p, c, cupFill) {
  return `<g stroke-linejoin="round">
    <path d="M-13 -18 H-19 C-23 -18 -23 -5 -12 -3" fill="none" stroke="${c.d}" stroke-width="5" stroke-linecap="round"/>
    <path d="M13 -18 H19 C23 -18 23 -5 12 -3" fill="none" stroke="${c.d}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-13 -18 H-19 C-23 -18 -23 -5 -12 -3" fill="none" stroke="${cupFill}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M13 -18 H19 C23 -18 23 -5 12 -3" fill="none" stroke="${cupFill}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-13 -23 H13 V-9 C13 2 7 9 0 9 C-7 9 -13 2 -13 -9 Z" fill="${cupFill}" stroke="${c.d}" stroke-width="1.5"/>
    <path d="M-13 -23 H-5 V-6 C-5 2 -8 6 -9 5 C-12 2 -13 -2 -13 -9 Z" fill="#fff" fill-opacity=".28"/>
    <path d="M-3.4 9 H3.4 L4.6 17 H-4.6 Z" fill="url(#${p}h)" stroke="${c.d}" stroke-width="1.2"/>
    <path d="M-11 25 H11 L9 17 H-9 Z" fill="${cupFill}" stroke="${c.d}" stroke-width="1.5"/>
    <rect x="-14" y="25" width="28" height="3.6" rx="1.4" fill="${c.d}"/>
    <polygon points="${star(5, 6.5, 2.8)}" transform="translate(0 -11)" fill="${c.a}" stroke="${c.d}" stroke-width=".9"/>
  </g>`;
}

function crown(fill, stroke) {
  return `<path d="M-14 9 L-16 -9 L-8 -2 L0 -13 L8 -2 L16 -9 L14 9 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M-14 9 H14 V14 H-14 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="-16" cy="-9" r="2.3" fill="#fff" stroke="${stroke}" stroke-width=".8"/>
    <circle cx="0" cy="-13" r="2.5" fill="#fff" stroke="${stroke}" stroke-width=".8"/>
    <circle cx="16" cy="-9" r="2.3" fill="#fff" stroke="${stroke}" stroke-width=".8"/>`;
}

// Each emblem is drawn around (0, 0) within roughly +-28 units.
const EMBLEMS = {
  Bronze: (p, c) => `
    <polygon points="${regular(6, 27)}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="${regular(6, 20)}" fill="url(#${p}h)" stroke="${c.l}" stroke-opacity=".6"/>
    <polygon points="${regular(6, 12)}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1"/>
    <polygon points="${regular(6, 27)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8" transform="scale(.93)"/>
    ${Array.from({ length: 6 }, (_, i) => { const [x, y] = polar(23.5, -90 + i * 60); return `<circle cx="${round(x)}" cy="${round(y)}" r="1.6" fill="${c.a}" stroke="${c.d}" stroke-width=".6"/>`; }).join("")}
    <polygon points="${star(6, 9, 5.5)}" fill="${c.l}" fill-opacity=".55" stroke="${c.d}" stroke-width=".6"/>
    <circle r="4" fill="${c.a}" stroke="${c.d}" stroke-width=".8"/><circle r="1.5" fill="${c.d}"/>`,
  Silver: (p, c) => shield(p, c),
  Gold: (p, c) => `
    <path d="${WING}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="${WING}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.2" stroke-linejoin="round" transform="scale(-1 1)"/>
    <path d="M-17 -6 C-23 -9 -27 -10 -31 -10 M-17 -1 C-22 -3 -25 -3 -27 -2" fill="none" stroke="${c.d}" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>
    <path d="M17 -6 C23 -9 27 -10 31 -10 M17 -1 C22 -3 25 -3 27 -2" fill="none" stroke="${c.d}" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>
    <path d="M-20 3 C-24 3 -27 2 -30 -1 M-19 7 C-22 8 -25 8 -28 6 M20 3 C24 3 27 2 30 -1 M19 7 C22 8 25 8 28 6" fill="none" stroke="${c.d}" stroke-opacity=".5" stroke-width=".8" stroke-linecap="round"/>
    ${shield(p, c, 0.84)}`,
  Platinum: (p, c) => `${sword(p, c, -38)}${sword(p, c, 38)}<g transform="translate(0 1)">${shield(p, c, 0.56)}</g><polygon points="-6,-27 6,-27 3,-31 -3,-31" fill="${c.a}" stroke="${c.d}" stroke-width=".6"/>`,
  Diamond: (p, c) => `
    <g stroke="${c.d}" stroke-width="1.1" stroke-linejoin="round">
      <polygon points="-26,-6 -12,-20 -8,-6" fill="${c.m}"/>
      <polygon points="26,-6 12,-20 8,-6" fill="${c.d}" fill-opacity=".9"/>
      <polygon points="-12,-20 12,-20 8,-6 -8,-6" fill="${c.l}"/>
      <polygon points="-26,-6 -8,-6 0,28" fill="${c.m}" fill-opacity=".85"/>
      <polygon points="-8,-6 8,-6 0,28" fill="${c.l}" fill-opacity=".9"/>
      <polygon points="8,-6 26,-6 0,28" fill="${c.d}" fill-opacity=".75"/>
    </g>
    <polygon points="${star(4, 5.5, 1.2)}" transform="translate(-9 -13)" fill="#fff"/>
    <polygon points="${star(4, 3.5, .8)}" transform="translate(17 -2)" fill="#fff" fill-opacity=".85"/>`,
  Champion: (p, c) => `
    <circle r="27" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.5"/>
    <circle r="21.5" fill="url(#${p}h)" stroke="${c.l}" stroke-opacity=".6"/>
    <circle r="24.5" fill="none" stroke="${c.a}" stroke-opacity=".7" stroke-width=".8" stroke-dasharray="1.6 2.2"/>
    <path d="M-17 14 C-24 6 -24 -6 -17 -14 M17 14 C24 6 24 -6 17 -14" fill="none" stroke="${c.l}" stroke-width="2" stroke-linecap="round" stroke-opacity=".8"/>
    <g transform="translate(0 -1) scale(.9)">${crown(`url(#${p}k)`, c.d)}</g>
    <polygon points="${star(5, 3.4, 1.4)}" transform="translate(0 17)" fill="${c.a}" stroke="${c.d}" stroke-width=".5"/>`,
  Legendary: (p, c) => `
    <polygon points="${star(8, 29, 15)}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.4" stroke-linejoin="round"/>
    <polygon points="${star(8, 22, 11, -67.5)}" fill="url(#${p}h)" stroke="${c.l}" stroke-opacity=".55"/>
    <path d="${Array.from({ length: 8 }, (_, i) => { const [x, y] = polar(22, -90 + i * 45); return `M0 0 L${round(x)} ${round(y)}`; }).join(" ")}" stroke="${c.d}" stroke-opacity=".4" stroke-width=".8"/>
    <circle r="12" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1.2"/><circle r="9.5" fill="none" stroke="${c.a}" stroke-opacity=".7" stroke-width=".7"/>
    <polygon points="0,-8 6,0 0,8 -6,0" fill="${c.a}" stroke="${c.d}" stroke-width=".9" stroke-linejoin="round"/>
    <polygon points="0,-8 6,0 0,0" fill="#fff" fill-opacity=".5"/>`,
  "Legendary Champion": (p, c) => `
    <polygon points="${star(10, 29, 22)}" fill="${c.m}" fill-opacity=".3"/>
    ${trophy(p, c, `url(#${p}k)`)}`,
  "Mythical Champion": (p, c) => `
    <polygon points="${star(12, 30, 18)}" fill="url(#${p}g)" fill-opacity=".85" stroke="${c.a}" stroke-width="1" stroke-linejoin="round"/>
    <circle r="19" fill="${c.d}" fill-opacity=".8" stroke="${c.a}" stroke-opacity=".8"/>
    <g transform="scale(.74)">${trophy(p, c, `url(#${p}w)`)}</g>`,
  "Supreme Champion": (p, c) => `
    <polygon points="${star(24, 30, 21)}" fill="url(#${p}g)" stroke="${c.d}" stroke-width="1" stroke-linejoin="round"/>
    <circle r="19" fill="url(#${p}r)" stroke="url(#${p}w)" stroke-width="3"/>
    <g transform="translate(0 1) scale(.62)">${crown(c.d, "#7a3d00")}</g>
    <polygon points="${star(4, 6, 1.3)}" transform="translate(-21 -22)" fill="#fff"/>
    <polygon points="${star(4, 4.5, 1)}" transform="translate(23 -18)" fill="#fff"/>
    <polygon points="${star(4, 4, .9)}" transform="translate(21 23)" fill="#fff"/>`
};

function parse(label) {
  const match = LEVEL_PATTERN.exec(label || "");
  if (match && FAMILIES.includes(match[1])) return { key: match[1], level: LEVELS.indexOf(match[2]) + 1 };
  if (SPECIAL.includes(label)) return { key: label, level: 0 };
  return null;
}

// Level I-IV: the same emblem gains progressively richer ornaments instead of separate level marks.
function ornaments(c, level, p) {
  const gem = (x, y, r) => `<g transform="translate(${x} ${y})"><polygon points="0,${-r} ${r * .8},0 0,${r} ${-r * .8},0" fill="url(#${p}w)" stroke="${c.d}" stroke-width=".8" stroke-linejoin="round"/><polygon points="0,${-r} ${r * .8},0 0,0" fill="#fff" fill-opacity=".55"/></g>`;
  let back = "";
  let front = "";
  if (level >= 2) {
    const ticks = Array.from({ length: 24 }, (_, index) => {
      const [x1, y1] = polar(29.5, index * 15);
      const [x2, y2] = polar(index % 2 ? 31 : 32, index * 15);
      return `M${round(x1)} ${round(y1)} L${round(x2)} ${round(y2)}`;
    }).join(" ");
    back += `<circle r="29" fill="none" stroke="${c.m}" stroke-opacity=".8" stroke-width="1.2"/><path d="${ticks}" stroke="${c.l}" stroke-opacity=".9" stroke-width="1.1" stroke-linecap="round"/>`;
  }
  if (level >= 3) {
    back += `<path d="M-31 0 L-26 -3 L-26 3 Z M31 0 L26 -3 L26 3 Z" fill="${c.l}" stroke="${c.d}" stroke-width=".7" stroke-linejoin="round"/>`;
    front += gem(-27, 24, 3.6) + gem(27, 24, 3.6);
  }
  if (level >= 4) {
    const rays = Array.from({ length: 8 }, (_, index) => {
      const [x1, y1] = polar(26, index * 45 + 22.5);
      const [x2, y2] = polar(33, index * 45 + 22.5);
      return `M${round(x1)} ${round(y1)} L${round(x2)} ${round(y2)}`;
    }).join(" ");
    back += `<path d="${rays}" stroke="${c.a}" stroke-width="2" stroke-linecap="round" stroke-opacity=".9"/>`;
    front += gem(0, -29, 4.6) + `<polygon points="${star(4, 4, .9)}" transform="translate(25 -25)" fill="#fff"/><polygon points="${star(4, 3, .7)}" transform="translate(-26 -22)" fill="#fff"/>`;
  }
  return { back, front };
}
function markup(label, idPrefix = "ri") {
  const info = parse(label);
  if (!info) return "";
  const c = COLORS[info.key];
  const p = `${idPrefix}-`;
  const tiered = info.level > 0;
  const deco = tiered ? ornaments(c, info.level, p) : { back: "", front: "" };
  const body = tiered
    ? `<g transform="translate(32 32)">${deco.back}<g transform="scale(.95)">${EMBLEMS[info.key](p, c)}</g>${deco.front}</g>`
    : `<g transform="translate(32 32) scale(1.02)">${EMBLEMS[info.key](p, c)}</g>`;  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="${label}">
<defs>
<linearGradient id="${p}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.l}"/><stop offset=".5" stop-color="${c.m}"/><stop offset="1" stop-color="${c.d}"/></linearGradient>
<linearGradient id="${p}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.d}"/><stop offset=".55" stop-color="${c.m}"/><stop offset="1" stop-color="${c.l}"/></linearGradient>
<linearGradient id="${p}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f5c518"/><stop offset="1" stop-color="#a86d00"/></linearGradient>
<linearGradient id="${p}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ff2ff"/><stop offset=".5" stop-color="#ff4fd8"/><stop offset="1" stop-color="#ffd54a"/></linearGradient>
<radialGradient id="${p}r" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#ffe27a"/><stop offset="1" stop-color="#ffb100"/></radialGradient>
</defs>${body}</svg>`;
}

const uriCache = new Map();
function dataUri(label) {
  if (!uriCache.has(label)) uriCache.set(label, `data:image/svg+xml;utf8,${encodeURIComponent(markup(label))}`);
  return uriCache.get(label);
}

let elementCounter = 0;
function element(label) {
  elementCounter += 1;
  const markupText = markup(label, `ri${elementCounter}`);
  if (!markupText) return null;
  const doc = new DOMParser().parseFromString(markupText, "image/svg+xml");
  return document.importNode(doc.documentElement, true);
}

// One rule per rank; elements opt in with the data-ce-rank-icon="<rank>" attribute.
function cssRules() {
  const base = '[data-ce-rank-icon]::before { content: ""; display: inline-block; width: 1.5em; height: 1.5em; margin-inline-end: .3em; vertical-align: -.4em; background: center / contain no-repeat; }';
  return base + LABELS.map((label) => `[data-ce-rank-icon="${label}"]::before { background-image: url("${dataUri(label)}"); }`).join("\n");
}

window.__chessEnhancerRankIcons = { labels: LABELS, parse, markup, dataUri, element, cssRules };
})();
