(() => {
if (window.__chessEnhancerMenuLoaded) return;
window.__chessEnhancerMenuLoaded = true;

const HOST_ID = "chess-enhancer-menu";
const SIDEBAR_ITEM_ID = "ce-sidebar-item";
const SIDEBAR_MOUNT_SELECTOR = "#favorited-tabs, .sidebar-pinned-tabs-wrapper";
const DAILY_LIMIT_KEYS = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
const DAILY_LIMIT_DEFAULT = 3;
const BRILLIANT_FLAIR_KEY = "brilliantFlairEnabled";
const SETTINGS_BACKUP_FORMAT = "chess-enhancer-settings";
const SETTINGS_BACKUP_VERSION = 2;
const SETTINGS_BACKUP_KEYS_V1 = [
  "zen",
  "zenPresets",
  "tier",
  "look",
  "colorPresets",
  "extras",
  "sessionConfig",
  "dailyGameLimit",
  "dailyGameLimitEnabled",
  "flairCatalog"
];
const SETTINGS_BACKUP_KEYS = [...SETTINGS_BACKUP_KEYS_V1, BRILLIANT_FLAIR_KEY];
const SETTINGS_BACKUP_MAX_BYTES = 1024 * 1024;
const SESSION_CONFIG_DEFAULTS = { goal: 3, unit: "games" };
const SESSION_CONFIG_UNITS = ["games", "minutes", "losses", "wins"];
const FLAIR_URL_PATTERN = /^https:\/\/([a-z0-9-]+\.)*(chess\.com|chesscomfiles\.com)\//i;
const FLAIR_FALLBACK_LABEL = "Chess.com flair";
const DEFAULT_NOTE = "Local view only · player changes are temporary";
const EXTRAS_DEFAULTS = {
  lifetimeScore: false,
  lichessReview: false,
  resignConfirm: true,
  hideStreams: false,
  hideAboutMe: false,
  hideChat: false,
  hideChatWarning: false,
  defaultCursor: false,
  reloadButton: false,
  autoReload: false,
  coordsBigger: false,
  coordsEach: false,
  coordsFaded: false,
  fullHeightBoard: false,
  friendsScore: false,
  riskFactor: false,
  sessionMode: false,
  rankUpSound: false,
  liveArrows: false,
  snapArrows: false,
  arrowNumbers: false
};
const ZEN_SCOPE_FIELDS = ["name", "rating", "avatar", "flag", "title", "flair", "captured"];
const ZEN_DEFAULTS = {
  enabled: false,
  name: "opponent",
  nameOpponent: "Player1",
  nameOwn: "Player2",
  rating: "opponent",
  avatar: "off",
  flag: "off",
  title: "off",
  flair: "off",
  captured: "off",
  clock: false
};
const SCOPE_OPTIONS = [["off", "Off"], ["opponent", "Opponent"], ["own", "Me"], ["both", "Both"]];
const HIDE_ROWS = [
  ["rating", "Rating as “?”"],
  ["avatar", "Profile picture (replace)"],
  ["flag", "Country flag"],
  ["title", "Title (GM, IM …)"],
  ["flair", "Flair / badge"],
  ["captured", "Captured pieces"]
];
const COUNTRY_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";
const COUNTRY_LABELS = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRY_OPTIONS = COUNTRY_CODES.split(" ").map((code) => [code.toLowerCase(), COUNTRY_LABELS.of(code) || code]);
const TITLE_PRESETS = ["GM", "IM", "FM", "CM", "WGM", "WIM", "WFM", "WCM", "NM", "WNM"];

const icon = (paths, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
const ICONS = {
  brand: '<circle cx="12" cy="6.5" r="3"/><path d="M9.6 11h4.8l1.6 6.5H8z"/><path d="M6 20.5h12"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  overview: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  names: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17.5 14c2.5 0 4 1.8 4 4.5"/>',
  zen: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4 9.5 6a12 12 0 0 1-2.6 3.4M6.5 7.6A12.6 12.6 0 0 0 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  tier: '<path d="M6 17l6-6 6 6"/><path d="M6 11l6-6 6 6"/>',
  limit: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>',
  game: '<path d="M4 20h16M8 20c0-3 1-5 1-7a3 3 0 1 1 6 0c0 2 1 4 1 7"/><path d="M12 5.5V3M10.5 4h3"/>',
  comfort: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  detect: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="2.5"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M12 6v12M6 12h12"/>'
};

const STYLES = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.root {
  --bg: #262522;
  --surface: #2f2d2a;
  --surface-2: #3a3835;
  --line: #403d39;
  --text: #f1f0ed;
  --muted: #b8b4ac;
  --accent: #81b64c;
  --accent-hover: #93c45d;
  --on-accent: #18200d;
  --danger: #f2958a;
  position: fixed;
  inset: 0;
  pointer-events: none;
  color: var(--text);
  font: 13px/1.45 "Chess Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
h2, h3, p { margin: 0; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.fab {
  position: absolute;
  right: 0;
  bottom: 96px;
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid var(--line);
  border-right: 0;
  border-radius: 12px 0 0 12px;
  color: var(--accent);
  background: var(--bg);
  box-shadow: -4px 4px 16px rgb(0 0 0 / 30%);
  pointer-events: auto;
}
.fab:hover { background: var(--surface); }
.fab[hidden] { display: none; }

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  width: min(440px, 100vw);
  flex-direction: column;
  border-left: 1px solid var(--line);
  background: var(--bg);
  box-shadow: -16px 0 40px rgb(0 0 0 / 40%);
  pointer-events: auto;
  transform: translateX(100%);
  visibility: hidden;
  transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 220ms;
}
.open .drawer {
  transform: none;
  visibility: visible;
  transition-delay: 0s;
}

.head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 12px 14px 16px;
}
.brand {
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  border-radius: 10px;
  color: var(--on-accent);
  background: var(--accent);
}
.head-copy { min-width: 0; flex: 1; }
.head-copy h2 { font-size: 16px; font-weight: 700; letter-spacing: -0.01em; }
.head-copy p { color: var(--muted); font-size: 12px; }
.icon-button {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border: 0;
  border-radius: 8px;
  color: var(--muted);
  background: transparent;
}
.icon-button:hover { color: var(--text); background: var(--surface); }

.tabs {
  display: flex;
  overflow-x: auto;
  padding: 0 10px;
  border-bottom: 1px solid var(--line);
  scrollbar-width: none;
}
.tab {
  display: inline-flex;
  height: 42px;
  flex: 1 0 auto;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: -1px;
  padding: 0 9px;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--muted);
  background: transparent;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.tab:hover { color: var(--text); }
.tab[aria-selected="true"] { border-bottom-color: var(--accent); color: var(--text); }
.tab svg { width: 16px; height: 16px; }

.body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 16px 0;
  scrollbar-color: var(--surface-2) transparent;
  scrollbar-width: thin;
}
.panel[hidden] { display: none; }
.panel { padding-bottom: 16px; }
.panel.has-actions { padding-bottom: 0; }
.lead { margin-bottom: 14px; color: var(--muted); font-size: 13px; line-height: 1.5; }
.stack { display: grid; gap: 12px; }

.card {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}
.card-title { margin-bottom: 12px; font-size: 13px; font-weight: 700; }
.card-title small { margin-left: 6px; color: var(--muted); font-size: 12px; font-weight: 400; }

.feature-head { display: flex; align-items: flex-start; gap: 12px; }
.feature-icon {
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  border-radius: 9px;
  color: var(--accent);
  background: var(--bg);
}
.feature-copy { min-width: 0; flex: 1; }
.feature-copy h3 { font-size: 14px; font-weight: 700; }
.feature-copy p { margin-top: 2px; color: var(--muted); font-size: 12px; line-height: 1.45; }
.feature-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
  font-size: 12px;
}
.summary { color: var(--muted); font-variant-numeric: tabular-nums; }
.summary strong { color: var(--text); font-weight: 600; }
.link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  padding: 4px 4px 4px 8px;
  border: 0;
  border-radius: 6px;
  color: var(--accent);
  background: transparent;
  font-size: 12px;
  font-weight: 600;
}
.link:hover { color: var(--accent-hover); background: var(--bg); }
.link svg { width: 14px; height: 14px; }
details.more { margin-top: 10px; color: var(--muted); font-size: 12px; line-height: 1.5; }
details.more summary { width: max-content; cursor: pointer; color: var(--accent); font-weight: 600; }
details.more p { margin-top: 6px; }

.meter {
  height: 6px;
  margin-top: 12px;
  overflow: hidden;
  border-radius: 99px;
  background: var(--bg);
}
.meter > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 200ms ease;
}
.meter.full > span { background: var(--danger); }
.meter.idle > span { background: var(--surface-2); }

.switch { position: relative; display: inline-block; flex: none; width: 40px; height: 24px; }
.switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.track { position: absolute; inset: 0; border-radius: 99px; background: #55524d; transition: background-color 140ms ease; pointer-events: none; }
.track::after {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgb(0 0 0 / 35%);
  content: "";
  transition: transform 140ms ease;
}
.switch input:checked + .track { background: var(--accent); }
.switch input:checked + .track::after { transform: translateX(16px); }
.switch input:focus-visible + .track { outline: 2px solid var(--accent); outline-offset: 2px; }

.master { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.master strong { display: block; font-size: 14px; }
.master span span { color: var(--muted); font-size: 12px; }

.options[data-enabled="false"] { opacity: 0.5; }

.scope {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 7px 0;
}
.scope + .scope, .scope + .switch-row, .scope + .fields { border-top: 1px solid var(--line); }
.scope-label { min-width: 0; font-weight: 600; }
.seg { display: inline-flex; flex: none; padding: 2px; border: 1px solid var(--line); border-radius: 9px; background: var(--bg); }
.seg label { position: relative; display: block; }
.seg input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.seg span {
  display: block;
  padding: 5px 9px;
  border-radius: 7px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}
.seg label:hover span { color: var(--text); }
.seg input:checked + span { color: var(--on-accent); background: var(--accent); }
.seg input[value="off"]:checked + span { color: var(--text); background: var(--surface-2); }
.seg input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 7px 0 0;
}
.switch-row + .switch-row { border-top: 1px solid var(--line); margin-top: 7px; }
.switch-row.sub { padding-left: 14px; }
.switch-row span span { display: block; color: var(--muted); font-size: 12px; font-weight: 400; }
.switch-row > span { font-weight: 600; }

.fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding-top: 10px; }
.field { display: block; min-width: 0; }
.field > span { display: block; margin-bottom: 5px; color: var(--muted); font-size: 12px; font-weight: 600; }
.field > span em { margin-left: 4px; font-style: normal; font-weight: 400; }
.field input, .stepper input {
  width: 100%;
  height: 38px;
  padding: 0 11px;
  border: 1px solid #55524d;
  border-radius: 8px;
  background: var(--bg);
  font-size: 13px;
}
.field input::placeholder { color: #8c8880; }
.field select {
  width: 100%;
  height: 38px;
  padding: 0 11px;
  border: 1px solid #55524d;
  border-radius: 8px;
  background: var(--bg);
  font-size: 13px;
}
.field input:hover, .field select:hover, .stepper input:hover { border-color: #75716a; }
.field input:focus, .field select:focus, .stepper input:focus { border-color: var(--accent); outline: 2px solid rgb(129 182 76 / 35%); outline-offset: 0; }
.color-control { display: flex; align-items: center; gap: 6px; }
.field input[type="color"] {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 4px 6px;
  cursor: pointer;
}
.field input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
.field input[type="color"]::-webkit-color-swatch { border: 1px solid rgb(255 255 255 / 18%); border-radius: 5px; }
.color-control .btn { min-height: 38px; padding: 0 10px; font-size: 12px; font-weight: 600; }
.color-control .btn:disabled { cursor: default; opacity: 0.45; }
.player .field + .field { margin-top: 12px; }
.flair-editor { margin-top: 10px; }
.flair-list { display: grid; gap: 6px; max-height: 220px; overflow-y: auto; }
.flair-option { display: flex; align-items: center; gap: 8px; padding: 6px; border-radius: 6px; background: var(--bg); }
.flair-option img { width: 24px; height: 24px; object-fit: contain; }
.flair-option input { margin: 0; }

.hint { display: flex; align-items: center; gap: 8px; margin-top: 10px; color: var(--muted); font-size: 12px; }
.hint[data-tone="error"] { color: var(--danger); }

.btn {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 16px;
  border: 1px solid transparent;
  border-radius: 8px;
  font-weight: 700;
}
.btn svg { width: 16px; height: 16px; }
.btn:disabled { cursor: progress; opacity: 0.6; }
.btn.primary { color: var(--on-accent); background: var(--accent); }
.btn.primary:hover:not(:disabled) { background: var(--accent-hover); }
.btn.secondary { border-color: #55524d; background: var(--surface); }
.btn.secondary:hover:not(:disabled) { background: var(--surface-2); }
.btn.block { width: 100%; }
.player-settings { min-width: 0; margin: 0; padding: 0; border: 0; }

.actions {
  position: sticky;
  bottom: 0;
  margin: 14px -16px 0;
  padding: 12px 16px 16px;
  border-top: 1px solid var(--line);
  background: var(--bg);
}

.settings-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) 44px; gap: 8px; margin-top: 12px; }
.settings-actions .btn { min-width: 0; padding: 0 8px; }
#brilliant-flair-toggle { padding: 0; }
#brilliant-flair-toggle img { width: 24px; height: 24px; object-fit: contain; }
#brilliant-flair-toggle[aria-pressed="true"] { border-color: var(--accent); background: var(--surface-2); box-shadow: 0 0 0 2px rgb(129 182 76 / 22%); }
#brilliant-flair-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.counter { display: flex; align-items: baseline; gap: 8px; }
.counter b { font-size: 34px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1; }
.counter span { color: var(--muted); font-size: 13px; }
.note { margin-top: 10px; color: var(--muted); font-size: 12px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: stretch; border: 1px solid #55524d; border-radius: 999px; background: var(--bg); overflow: hidden; }
.chip button { min-height: 32px; padding: 0 12px; color: var(--text); background: none; border: 0; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
.chip button:hover { background: var(--surface-2); }
.chip button[aria-pressed="true"] { color: var(--on-accent); background: var(--accent); }
.chip button[aria-pressed="true"] + .chip-del { border-left-color: rgb(24 32 13 / 28%); color: var(--on-accent); background: var(--accent); }
.chip .chip-del { padding: 0 9px; border-left: 1px solid var(--line); color: var(--muted); }
.preset-save { display: flex; gap: 8px; margin-top: 12px; }
.preset-save input {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid #55524d;
  border-radius: 8px;
  color: var(--text);
  background: var(--bg);
}
.preset-save input:focus { border-color: var(--accent); outline: 2px solid rgb(129 182 76 / 35%); outline-offset: 0; }
.history { margin: 6px 0 0; padding: 0; list-style: none; }
.history li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid var(--line); }
.history li:first-child { border-top: 0; }
.history .up { color: var(--accent); }
.history .down { color: var(--danger); }
.link[hidden] { display: none; }
.history time { flex: none; color: var(--muted); font-variant-numeric: tabular-nums; }
.stepper { display: flex; gap: 8px; }
.stepper input { flex: 1; text-align: center; font-variant-numeric: tabular-nums; -moz-appearance: textfield; appearance: textfield; }
.stepper input::-webkit-inner-spin-button, .stepper input::-webkit-outer-spin-button { margin: 0; appearance: none; }
.stepper .btn { width: 40px; padding: 0; border-color: #55524d; background: var(--bg); }
.stepper .btn:hover { background: var(--surface-2); }

.foot {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 10px 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 12px;
}
.foot::before { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #75716a; content: ""; }
.foot[data-tone="ok"]::before { background: var(--accent); }
.foot[data-tone="ok"] { color: var(--text); }
.foot[data-tone="error"]::before { background: var(--danger); }
.foot[data-tone="error"] { color: var(--danger); }

@media (max-width: 420px) {
  .scope { flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) {
  .drawer, .track, .track::after, .meter > span { transition-duration: 0.01ms !important; transition-delay: 0s !important; }
}
`;

const switchHtml = (attrs, label) => `<span class="switch"><input type="checkbox" role="switch" ${attrs} aria-label="${label}"><span class="track" aria-hidden="true"></span></span>`;
const segHtml = (name, label) => `<div class="seg" role="radiogroup" aria-label="${label}">${SCOPE_OPTIONS.map(([value, text]) => `<label><input type="radio" name="${name}" value="${value}"><span>${text}</span></label>`).join("")}</div>`;
const scopeRow = (name, label) => `<div class="scope"><span class="scope-label">${label}</span>${segHtml(name, label)}</div>`;
const MARKING_STYLE_OPTIONS = [
  ["", "Chess.com"],
  ["lichess", "Lichess.org"]
];
const MOVE_HIGHLIGHT_STYLE_OPTIONS = [
  ["", "Chess.com"],
  ["lichess", "Lichess.org"]
];
const SOUND_PACK_OPTIONS = [
  ["", "Chess.com default"],
  ["standard", "Lichess – Standard"],
  ["futuristic", "Lichess – Futuristic"],
  ["lisp", "Lichess – Lisp"],
  ["nes", "Lichess – NES"],
  ["piano", "Lichess – Piano"],
  ["robot", "Lichess – Robot"],
  ["sfx", "Lichess – SFX"],
  ["woodland", "Lichess – Woodland"]
];
const SNAP_MODE_OPTIONS = [
  ["lichess", "Queen lines & knight jumps (Lichess)"],
  ["legal", "Piece legal moves only"]
];
const LOOK_COLOR_FIELDS = [
  ["arrowColor", "Default arrow color", "#ffaa00", { lichess: "#15781b" }, "arrowStyle"],
  ["highlightColor", "Default square highlight", "#eb6150", { lichess: "#15781b" }, "squareStyle"]
];
const LOOK_COLOR_PRESETS = [
  ["chesscom", "Chess.com", { arrowColor: "#ffaa00", highlightColor: "#eb6150" }],
  ["lichess", "Lichess.org", { arrowColor: "#15781b", highlightColor: "#15781b" }]
];
const COLOR_PRESET_LIMIT = 8;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const arrowStyleSelect = () => `<label class="field"><span>Arrow design</span><select data-look="arrowStyle">${MARKING_STYLE_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>`;
const squareStyleSelect = () => `<label class="field"><span>Square marking design</span><select data-look="squareStyle">${MARKING_STYLE_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>`;
const moveHighlightStyleSelect = () => `<label class="field" style="margin-top: 10px"><span>Move &amp; premove style</span><select data-look="moveHighlightStyle">${MOVE_HIGHLIGHT_STYLE_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>`;
const soundPackSelect = () => `<label class="field" style="margin-top: 10px"><span>Sound pack</span><select data-look="soundPack">${SOUND_PACK_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>`;
const snapModeSelect = () => `<label class="field" id="snap-mode-row" style="margin: 4px 0 8px 14px" hidden><span>Snap mode</span><select data-look="snapMode">${SNAP_MODE_OPTIONS.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>`;
const lookColorField = (key, label, fallback) => `<div class="field"><span>${label}</span><div class="color-control"><input type="color" data-look-color="${key}" data-default-color="${fallback}" value="${fallback}" aria-label="${label}"><button class="btn secondary" type="button" data-look-color-reset="${key}" aria-label="Reset ${label.toLowerCase()} to default" disabled>Reset</button></div></div>`;
const lookColorPresetsField = () => `<div class="field" style="margin-top: 10px"><span>Color presets</span><div class="chips" id="look-color-presets"></div><form class="preset-save" id="look-color-preset-form" novalidate><input name="presetName" maxlength="24" autocomplete="off" placeholder="Name for current colors" aria-label="Color preset name"><button class="btn secondary" type="submit">Save</button></form></div>`;
const extraRow = (key, title, description, sub = false) => `<label class="switch-row${sub ? " sub" : ""}"><span>${title}<span>${description}</span></span>${switchHtml(`data-extra="${key}"`, title)}</label>`;
const playerCard = (prefix, index, placeholder) => `
  <section class="card player" aria-label="Player ${index}">
    <h3 class="card-title">Player ${index}</h3>
    <input type="hidden" name="${prefix}-username">
    <label class="field"><span>Display name<em>only visible to you</em></span><input name="${prefix}-name" autocomplete="off" placeholder="${placeholder}"></label>
    <label class="switch-row"><span>Show title<span>e.g. GM, IM, or WGM</span></span>${switchHtml(`name="${prefix}-showTitle"`, `Show title for player ${index}`)}</label>
    <label class="field"><span>Title preset</span><select name="${prefix}-titlePreset"><option value="custom">Custom title …</option>${TITLE_PRESETS.map((title) => `<option value="${title}">${title}</option>`).join("")}</select></label>
    <label class="field"><span>Custom title</span><input name="${prefix}-title" autocomplete="off" placeholder="e.g. CM or honorary title"></label>
    <label class="field"><span>Override rating</span><input name="${prefix}-rating" autocomplete="off" inputmode="numeric" placeholder="Unchanged"></label>
    <label class="field"><span>Country flag</span><select name="${prefix}-country"><option value="">Unchanged</option>${COUNTRY_OPTIONS.map(([code, label]) => `<option value="${code}">${label}</option>`).join("")}</select></label>
    <button class="btn secondary block" type="button" data-flair-editor="${prefix}">Flair editor</button>
    <div class="flair-editor" data-flair-panel="${prefix}" hidden>
      <p class="note" data-flair-hint="${prefix}"></p>
      <div class="flair-list" data-flair-list="${prefix}"></div>
    </div>
    <button class="btn secondary block" type="button" data-reset-player="${prefix}">Reset</button>
  </section>`;

const TEMPLATE = `
<div class="root">
  <button class="fab" id="fab" type="button" aria-label="Open ChessEnhancer menu" aria-haspopup="dialog" aria-expanded="false" hidden>${icon(ICONS.brand, 22)}</button>
  <aside class="drawer" id="drawer" role="dialog" aria-modal="false" aria-label="ChessEnhancer">
    <header class="head">
      <span class="brand" aria-hidden="true">${icon(ICONS.brand, 22)}</span>
      <div class="head-copy"><h2>ChessEnhancer</h2><p>Your chess.com view</p></div>
      <button class="icon-button" id="close" type="button" aria-label="Close menu">${icon(ICONS.close, 18)}</button>
    </header>
    <nav class="tabs" role="tablist" aria-label="Sections">
      <button class="tab" id="tab-overview" type="button" role="tab" aria-controls="panel-overview" data-tab="overview">${icon(ICONS.overview, 16)}Overview</button>
      <button class="tab" id="tab-names" type="button" role="tab" aria-controls="panel-names" data-tab="names">${icon(ICONS.names, 16)}Players</button>
      <button class="tab" id="tab-zen" type="button" role="tab" aria-controls="panel-zen" data-tab="zen">${icon(ICONS.zen, 16)}ZEN</button>
      <button class="tab" id="tab-comfort" type="button" role="tab" aria-controls="panel-comfort" data-tab="comfort">${icon(ICONS.comfort, 16)}Comfort</button>
      <button class="tab" id="tab-limit" type="button" role="tab" aria-controls="panel-limit" data-tab="limit">${icon(ICONS.limit, 16)}Limit</button>
    </nav>

    <div class="body">
      <section class="panel" id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" data-panel="overview">
        <p class="lead">Turn features on or off here. Changes take effect on this page immediately.</p>
        <div class="stack">
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.zen)}</span>
              <div class="feature-copy"><h3>ZEN mode</h3><p>Anonymizes the game and hides distractions.</p></div>
              ${switchHtml('id="quick-zen"', "ZEN mode")}
            </div>
            <div class="feature-foot">
              <span class="summary" id="zen-summary"></span>
              <button class="link" type="button" data-goto="zen">Customize${icon(ICONS.chevron, 14)}</button>
            </div>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.tier)}</span>
              <div class="feature-copy"><h3>Tier / Rank</h3><p>Shows a tier instead of the rating.</p></div>
              ${switchHtml('id="quick-tier"', "Tier display")}
            </div>
            <div class="feature-foot">
              <span class="summary">Example (Rapid): 1500 → <strong>Diamond II</strong></span>
              <button class="link" id="rank-up-preview" type="button">Preview${icon(ICONS.chevron, 14)}</button>
            </div>
            ${extraRow("rankUpSound", "Rank-up sound", "Plays a short synthesized sound with the full-screen rank-up.")}
            <details class="more">
              <summary>How tiers work</summary>
              <p>Replaces ratings in games, profiles, stats, rating tables, leaderboards, member lists, Friends, and the game archive. Rating changes and history charts are hidden. Tiers use the rating distribution (July 2026) and time control.</p>
              <p>At game over, rank steps within one tier animate only inside the modal beside your rating; crossing into another tier uses a full-screen animation. These effects work even when tier display is off. On /game/live/, Tier / Rank also replaces the modal rating with your rank. Use Preview to see both animations.</p>
            </details>
            <details class="more" id="rank-history-details">
              <summary>Rank history</summary>
              <ul class="history" id="rank-history"></ul>
              <button class="link" id="rank-history-clear" type="button">Clear history</button>
            </details>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.limit)}</span>
              <div class="feature-copy"><h3>Daily game limit</h3><p>Limits the number of games started each day.</p></div>
              ${switchHtml('id="quick-limit"', "Daily game limit")}
            </div>
            <div class="meter" id="quick-meter" role="progressbar" aria-label="Games today" aria-valuemin="0"><span></span></div>
            <div class="feature-foot">
              <span class="summary" id="limit-summary"></span>
              <button class="link" type="button" data-goto="limit">Customize${icon(ICONS.chevron, 14)}</button>
            </div>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.game)}</span>
              <div class="feature-copy"><h3>Lifetime score</h3><p>Shows your overall record against your opponent. Bot and Coach scores are stored locally.</p></div>
              ${switchHtml('data-extra="lifetimeScore"', "Lifetime Score")}
            </div>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.detect)}</span>
              <div class="feature-copy"><h3>Risk factor</h3><p>Checks your opponent's last 15 games for suspicious patterns and shows a 0–100% risk after their flag and flair. A heuristic, not proof.</p></div>
              ${switchHtml('data-extra="riskFactor"', "Risk factor")}
            </div>
            <div class="feature-foot"><span class="summary">0–15% <strong>green</strong> · 16–70% <strong>yellow</strong> · 71–100% <strong>red</strong></span></div>
          </article>
        </div>
        <p class="note">Shortcuts: <strong>Alt+Shift+E</strong> menu · <strong>Alt+Shift+Z</strong> ZEN. Change them at chrome://extensions/shortcuts. The toolbar badge shows games left today.</p>
        <section class="card">
          <h3 class="card-title">Settings backup</h3>
          <p class="note" id="settings-backup-description">Export saved preferences, presets, and the flair catalog as a JSON file. Daily counts, rank history, Lifetime-score records, caches, and temporary player settings are excluded.</p>
          <div class="settings-actions">
            <button class="btn secondary" id="settings-export" type="button" aria-describedby="settings-backup-description">Export settings</button>
            <button class="btn secondary" id="settings-import" type="button" aria-describedby="settings-backup-description">Import settings</button>
            <button class="btn secondary" id="brilliant-flair-toggle" type="button" aria-pressed="false" aria-label="Enable Brilliant flair" title="Enable Brilliant flair">
              <img src="${chrome.runtime.getURL("assets/brilliant.png")}" alt="" width="24" height="24">
            </button>
          </div>
          <input id="settings-file" type="file" accept=".json,application/json" hidden>
        </section>
      </section>

      <section class="panel has-actions" id="panel-names" role="tabpanel" aria-labelledby="tab-names" data-panel="names" hidden>
        <p class="lead">Customize how players appear on the current game or analysis board. Changes are temporary and are not saved.</p>
        <fieldset class="player-settings" id="player-settings-fields">
          <button class="btn secondary block" id="detect" type="button">${icon(ICONS.detect, 16)}Detect players on this page</button>
          <p class="hint" id="names-hint" role="status" aria-live="polite"></p>
          <form id="names-form" class="stack" style="margin-top: 14px" novalidate>
            ${playerCard("one", 1, "e.g. Hikaru")}
            ${playerCard("two", 2, "e.g. MagnusCarlsen")}
            <div class="actions"><button class="btn primary block" type="submit">Apply temporarily</button></div>
          </form>
        </fieldset>
      </section>

      <section class="panel" id="panel-zen" role="tabpanel" aria-labelledby="tab-zen" data-panel="zen" hidden>
        <p class="lead">“Me” refers to the player at the bottom of the board; “Opponent” is at the top. Changes are saved immediately.</p>
        <form id="zen-form" class="stack">
          <div class="card master">
            <span><strong>ZEN mode enabled</strong><span>Turns all options on or off at once.</span></span>
            ${switchHtml('name="enabled"', "ZEN mode enabled")}
          </div>
          <div class="stack options" id="zen-options" data-enabled="true">
            <section class="card">
              <h3 class="card-title">Replace names</h3>
              ${scopeRow("name", "Who should get a replacement name?")}
              <div class="fields">
                <label class="field"><span>For opponent</span><input name="nameOpponent" autocomplete="off" placeholder="Player1"></label>
                <label class="field"><span>For me</span><input name="nameOwn" autocomplete="off" placeholder="Player2"></label>
              </div>
            </section>
            <section class="card">
              <h3 class="card-title">Hide or replace</h3>
              ${HIDE_ROWS.map(([name, label]) => scopeRow(name, label)).join("")}
              <label class="switch-row"><span>Hide clocks<span>The clock keeps running.</span></span>${switchHtml('name="clock"', "Hide clocks")}</label>
            </section>
          </div>
        </form>
        <section class="card" style="margin-top: 12px">
          <h3 class="card-title">Presets<small>Click to apply and turn ZEN on</small></h3>
          <div class="chips" id="zen-presets"></div>
          <form class="preset-save" id="zen-preset-form" novalidate>
            <input name="presetName" maxlength="24" autocomplete="off" placeholder="Name for current setup" aria-label="Preset name">
            <button class="btn secondary" type="submit">Save</button>
          </form>
          <p class="note">Saved presets store the current ZEN options, including replacement names, locally.</p>
        </section>
      </section>

      <section class="panel" id="panel-comfort" role="tabpanel" aria-labelledby="tab-comfort" data-panel="comfort" hidden>
        <p class="lead">Handy features for chess.com games and pages.</p>
        <div class="stack">
          <section class="card">
            <h3 class="card-title">Look</h3>
            <div class="fields">${arrowStyleSelect()}${squareStyleSelect()}</div>
            <div class="fields">${moveHighlightStyleSelect()}${soundPackSelect()}</div>
            <div class="fields">${LOOK_COLOR_FIELDS.map(([key, label, fallback]) => lookColorField(key, label, fallback)).join("")}</div>
            ${lookColorPresetsField()}
            ${extraRow("liveArrows", "Live arrows while drawing", "Previews arrows and square markings live while holding right-click.")}
            ${extraRow("snapArrows", "Snap arrows to valid moves", "Snaps right-click arrows to valid target squares while drawing.")}
            ${snapModeSelect()}
            ${extraRow("arrowNumbers", "Numbered arrows", "Shows the drawing order (1, 2, 3…) on board arrows.")}
            <p class="note">Choose Chess.com or Lichess.org designs for arrows and square highlights, select a Lichess sound pack, and customize default right-click colors. On analysis and game-review pages, arrows and square markings stay on the native Chess.com design.</p>
          </section>
          <section class="card">
            <h3 class="card-title">Coordinates</h3>
            ${extraRow("coordsBigger", "Larger coordinates", "Enlarges the rank and file labels.")}
            ${extraRow("coordsEach", "Coordinates on every square", "Shows a coordinate such as e4 on each square.")}
            ${extraRow("coordsFaded", "Fade square coordinates", "Makes the per-square coordinates less prominent.")}
          </section>
          <section class="card">
            <h3 class="card-title">Page cleanup</h3>
            ${extraRow("hideStreams", "Hide streams on the home page", "Removes the stream player and streamer sections from the home page.")}
            ${extraRow("hideAboutMe", "Suppress “About me” pop-up", "Hides the profile hover card; usernames are no longer clickable.")}
            ${extraRow("hideChat", "Hide chat", "Hides the game chat area.")}
            ${extraRow("hideChatWarning", "Hide chat warning", "Hides the “Do not start a game unless …” chat message.")}
            ${extraRow("defaultCursor", "Normal cursor on pieces", "Disables the hand cursor when hovering over pieces.")}
            ${extraRow("fullHeightBoard", "Full-height board", "Stretches the board to the full window height and collapses the left navigation.")}
          </section>
          <section class="card">
            <h3 class="card-title">Connection</h3>
            ${extraRow("reloadButton", "Reload button after disconnect", "Adds a “Click to Reload” button to the “refresh the page” alert.")}
            ${extraRow("autoReload", "Reload automatically after disconnect", "Reloads the page when the “refresh the page” alert appears (at most once every 30 seconds).")}
          </section>
          <section class="card">
            <h3 class="card-title">Resigning</h3>
            ${extraRow("resignConfirm", "Resign confirmation", "The Resign button turns red and asks “Really?” on the first click; a second click resigns.")}
          </section>
          <section class="card">
            <h3 class="card-title">Analysis</h3>
            ${extraRow("lichessReview", "Lichess review button", "Adds a button below “Game Review” to import and open the game on Lichess. The game's PGN is sent to lichess.org.")}
          </section>
          <section class="card">
            <h3 class="card-title">Friends</h3>
            ${extraRow("friendsScore", "Show your rating in Friends Leaderboard", "Adds your rating to the Friends leaderboard on the Friends page.")}
          </section>
        </div>
      </section>

      <section class="panel has-actions" id="panel-limit" role="tabpanel" aria-labelledby="tab-limit" data-panel="limit" hidden>
        <p class="lead">ChessEnhancer counts clicks on “New Game” and blocks other game starts when the limit is reached.</p>
        <section class="card" style="margin-bottom: 12px">
          <h3 class="card-title">Session mode</h3>
          ${extraRow("sessionMode", "Session mode", "Automatically plays toward a goal for games, wins, minutes, or losses, then shows a summary (panel at the bottom-right of the game page).")}
        </section>
        <form id="limit-form" class="stack" novalidate>
          <section class="card">
            <h3 class="card-title">Games today</h3>
            <div class="counter"><b id="limit-now">0</b><span id="limit-of">of 3 games</span></div>
            <div class="meter" id="limit-meter" role="progressbar" aria-label="Games today" aria-valuemin="0"><span></span></div>
            <p class="note" id="limit-note" aria-live="polite"></p>
          </section>
          <section class="card">
            <div class="master">
              <span><strong>Game limit enabled</strong><span>When disabled, games are counted but not blocked.</span></span>
              ${switchHtml('name="enabled"', "Game limit enabled")}
            </div>
          </section>
          <section class="card">
            <h3 class="card-title">Games per day<small>1 or more; use the switch above to disable</small></h3>
            <div class="stepper">
              <button class="btn" id="limit-minus" type="button" aria-label="Decrease limit">${icon(ICONS.minus, 16)}</button>
              <input name="limit" type="number" min="1" step="1" inputmode="numeric" aria-label="Games per day">
              <button class="btn" id="limit-plus" type="button" aria-label="Increase limit">${icon(ICONS.plus, 16)}</button>
            </div>
          </section>
          <div class="actions"><button class="btn primary block" type="submit">Save limit</button></div>
        </form>
      </section>
    </div>
    <footer class="foot" id="status" role="status" aria-live="polite" data-tone="idle">${DEFAULT_NOTE}</footer>
  </aside>
</div>`;

const host = document.createElement("div");
host.id = HOST_ID;
host.style.cssText = "all: initial; position: fixed; inset: 0; z-index: 2147483000; pointer-events: none;";
const shadow = host.attachShadow({ mode: "open" });
shadow.innerHTML = `<style>${STYLES}</style>${TEMPLATE}`;
document.documentElement.append(host);

const $ = (selector) => shadow.querySelector(selector);
const $$ = (selector) => [...shadow.querySelectorAll(selector)];
const rootEl = $(".root");
const drawer = $("#drawer");
const fab = $("#fab");
const statusEl = $("#status");
const playerSettingsFields = $("#player-settings-fields");
const namesForm = $("#names-form");
const namesHint = $("#names-hint");
const detectButton = $("#detect");
const zenForm = $("#zen-form");
const zenOptions = $("#zen-options");
const quickZen = $("#quick-zen");
const quickTier = $("#quick-tier");
const quickLimit = $("#quick-limit");
const limitForm = $("#limit-form");
const limitField = limitForm.elements.namedItem("limit");
const limitSwitch = limitForm.elements.namedItem("enabled");
const settingsExportButton = $("#settings-export");
const settingsImportButton = $("#settings-import");
const brilliantFlairButton = $("#brilliant-flair-toggle");
const settingsFileInput = $("#settings-file");

let isOpen = false;
let noticeTimer;
let zenTimer;
let zenEnabledDirty = false;
let namesDirty = false;
let playerSettingsAvailable;
let detecting = false;
let limitState = { enabled: true, limit: DAILY_LIMIT_DEFAULT, gamesToday: 0 };

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function notify(message, isError = false) {
  clearTimeout(noticeTimer);
  statusEl.textContent = message;
  statusEl.dataset.tone = isError ? "error" : "ok";
  if (isError) return;
  noticeTimer = setTimeout(() => {
    statusEl.textContent = DEFAULT_NOTE;
    statusEl.dataset.tone = "idle";
  }, 4000);
}

function renderBrilliantFlairButton(enabled) {
  const active = enabled === true;
  const label = active ? "Disable Brilliant flair" : "Enable Brilliant flair";
  brilliantFlairButton.setAttribute("aria-pressed", String(active));
  brilliantFlairButton.setAttribute("aria-label", label);
  brilliantFlairButton.title = label;
}

function selectTab(name, focus = false) {
  if (name === "names") syncPlayerSettingsAvailability();
  for (const tab of $$("[data-tab]")) {
    const selected = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  }
  for (const panel of $$("[data-panel]")) panel.hidden = panel.dataset.panel !== name;
  $(".body").scrollTop = 0;
}

$(".tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) selectTab(tab.dataset.tab);
});
$(".tabs").addEventListener("keydown", (event) => {
  const tabs = $$("[data-tab]");
  const current = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  let next = current;
  if (step) next = (current + step + tabs.length) % tabs.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else return;
  event.preventDefault();
  selectTab(tabs[next].dataset.tab, true);
});
for (const button of $$("[data-goto]")) button.addEventListener("click", () => selectTab(button.dataset.goto, true));

/* ---------- ZEN ---------- */

function readZen() {
  const zen = {
    enabled: zenForm.elements.namedItem("enabled").checked,
    nameOpponent: zenForm.elements.namedItem("nameOpponent").value.trim(),
    nameOwn: zenForm.elements.namedItem("nameOwn").value.trim(),
    clock: zenForm.elements.namedItem("clock").checked
  };
  for (const field of ZEN_SCOPE_FIELDS) zen[field] = zenForm.elements.namedItem(field).value;
  return zen;
}

function renderZenSummary(zen) {
  zenOptions.dataset.enabled = String(zen.enabled);
  const count = ZEN_SCOPE_FIELDS.filter((field) => zen[field] !== "off").length + (zen.clock ? 1 : 0);
  $("#zen-summary").innerHTML = zen.enabled
    ? `<strong>Active</strong> · ${count} of ${ZEN_SCOPE_FIELDS.length + 1} options`
    : "Off";
}

function populateZen(zen) {
  zenForm.elements.namedItem("enabled").checked = Boolean(zen.enabled);
  zenForm.elements.namedItem("nameOpponent").value = zen.nameOpponent ?? "";
  zenForm.elements.namedItem("nameOwn").value = zen.nameOwn ?? "";
  zenForm.elements.namedItem("clock").checked = Boolean(zen.clock);
  for (const field of ZEN_SCOPE_FIELDS) zenForm.elements.namedItem(field).value = zen[field] ?? "off";
  quickZen.checked = Boolean(zen.enabled);
  renderZenSummary(readZen());
}

async function saveZen() {
  clearTimeout(zenTimer);
  zenTimer = undefined;
  const userChangedEnabled = zenEnabledDirty;
  zenEnabledDirty = false;
  const zen = readZen();
  try {
    // Re-read so a ZEN toggle made elsewhere (e.g. the keyboard shortcut) is not undone.
    const saved = await chrome.storage.local.get("zen");
    if (!userChangedEnabled) {
      zen.enabled = Boolean(saved.zen?.enabled);
      zenForm.elements.namedItem("enabled").checked = zen.enabled;
      quickZen.checked = zen.enabled;
    }
    await chrome.storage.local.set({ zen });
    renderZenSummary(zen);
    notify("ZEN settings saved and applied.");
  } catch (error) {
    notify("Could not save ZEN settings. Please try again.", true);
  }
}

zenForm.addEventListener("input", (event) => {
  if (event.target === zenForm.elements.namedItem("enabled")) zenEnabledDirty = true;
  quickZen.checked = zenForm.elements.namedItem("enabled").checked;
  renderZenSummary(readZen());
  clearTimeout(zenTimer);
  zenTimer = setTimeout(saveZen, 250);
});
zenForm.addEventListener("submit", (event) => event.preventDefault());
quickZen.addEventListener("change", () => {
  zenForm.elements.namedItem("enabled").checked = quickZen.checked;
  zenEnabledDirty = true;
  saveZen();
});
const ZEN_BUILTIN_PRESETS = [
  { label: "Hide opponent", zen: { name: "opponent", rating: "opponent", avatar: "opponent", flag: "opponent", title: "opponent", flair: "opponent", captured: "opponent" } },
  { label: "Anonymous", zen: { name: "both", rating: "both", avatar: "both", flag: "both", title: "both", flair: "both", captured: "off", clock: false } },
  { label: "No pressure", zen: { name: "off", rating: "both", avatar: "off", flag: "off", title: "off", flair: "off", captured: "off", clock: true } }
];
const ZEN_PRESET_LIMIT = 8;
const ZEN_SCOPE_VALUES = SCOPE_OPTIONS.map(([value]) => value);
const zenPresetList = $("#zen-presets");
const zenPresetForm = $("#zen-preset-form");
let zenPresets = [];

function sanitizeZenPresets(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((preset) => preset && typeof preset.name === "string" && preset.name.trim() && preset.zen && typeof preset.zen === "object")
    .slice(0, ZEN_PRESET_LIMIT)
    .map((preset) => {
      const zen = {
        nameOpponent: String(preset.zen.nameOpponent ?? ""),
        nameOwn: String(preset.zen.nameOwn ?? ""),
        clock: Boolean(preset.zen.clock)
      };
      for (const field of ZEN_SCOPE_FIELDS) zen[field] = ZEN_SCOPE_VALUES.includes(preset.zen[field]) ? preset.zen[field] : "off";
      return { name: preset.name.trim().slice(0, 24), zen };
    });
}

function renderZenPresets() {
  zenPresetList.replaceChildren();
  const addChip = (label, applyKey, deleteIndex) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    const apply = document.createElement("button");
    apply.type = "button";
    apply.textContent = label;
    apply.dataset.applyPreset = applyKey;
    chip.append(apply);
    if (deleteIndex !== undefined) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "chip-del";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Delete preset ${label}`);
      remove.dataset.deletePreset = String(deleteIndex);
      chip.append(remove);
    }
    zenPresetList.append(chip);
  };
  ZEN_BUILTIN_PRESETS.forEach((preset, index) => addChip(preset.label, `b${index}`));
  zenPresets.forEach((preset, index) => addChip(preset.name, `c${index}`, index));
}

async function saveZenPresets(next, message) {
  try {
    await chrome.storage.local.set({ zenPresets: next });
    zenPresets = next;
    renderZenPresets();
    notify(message);
  } catch (error) {
    notify("Could not save presets.", true);
  }
}

zenPresetList.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-delete-preset]");
  if (remove) {
    saveZenPresets(zenPresets.filter((_, index) => index !== Number(remove.dataset.deletePreset)), "Preset deleted.");
    return;
  }
  const apply = event.target.closest("[data-apply-preset]");
  if (!apply) return;
  const key = apply.dataset.applyPreset;
  const preset = key[0] === "b" ? ZEN_BUILTIN_PRESETS[Number(key.slice(1))]?.zen : zenPresets[Number(key.slice(1))]?.zen;
  if (!preset) return;
  populateZen({ ...readZen(), ...preset, enabled: true });
  zenEnabledDirty = true;
  saveZen();
});

zenPresetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = zenPresetForm.elements.namedItem("presetName");
  const name = input.value.trim().slice(0, 24);
  if (!name) {
    notify("Enter a name for the preset.", true);
    input.focus();
    return;
  }
  const { enabled, ...zen } = readZen();
  const existing = zenPresets.findIndex((preset) => preset.name.toLowerCase() === name.toLowerCase());
  if (existing < 0 && zenPresets.length >= ZEN_PRESET_LIMIT) {
    notify(`You can keep up to ${ZEN_PRESET_LIMIT} presets. Delete one first.`, true);
    return;
  }
  const next = zenPresets.slice();
  if (existing >= 0) next[existing] = { name, zen };
  else next.push({ name, zen });
  input.value = "";
  saveZenPresets(sanitizeZenPresets(next), existing >= 0 ? "Preset updated." : "Preset saved.");
});

/* ---------- Tier ---------- */

quickTier.addEventListener("change", async () => {
  const enabled = quickTier.checked;
  try {
    await chrome.storage.local.set({ tier: { enabled } });
    notify(enabled ? "Tier display enabled." : "Tier display disabled.");
  } catch (error) {
    quickTier.checked = !enabled;
    notify("Could not change tier display.", true);
  }
});

$("#rank-up-preview").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "OPEN_RANK_UP_PREVIEW" }, (response) => {
    if (chrome.runtime.lastError || !response?.ok) {
      notify("Could not open rank-up preview.", true);
    }
  });
});

const rankHistoryList = $("#rank-history");

function renderRankHistory(history) {
  rankHistoryList.replaceChildren();
  const entries = (Array.isArray(history) ? history : []).filter((entry) => entry && typeof entry.from === "string" && typeof entry.to === "string");
  $("#rank-history-clear").hidden = !entries.length;
  if (!entries.length) {
    const empty = document.createElement("li");
    empty.textContent = "No rank changes recorded yet.";
    rankHistoryList.append(empty);
    return;
  }
  for (const entry of entries) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    const down = entry.kind === "derank";
    label.className = down ? "down" : "up";
    const timeControl = typeof entry.timeControl === "string" && entry.timeControl
      ? `${entry.timeControl.charAt(0).toUpperCase()}${entry.timeControl.slice(1)} · `
      : "";
    label.textContent = `${down ? "▼" : "▲"} ${timeControl}${entry.from} → ${entry.to}`;
    const time = document.createElement("time");
    const date = new Date(entry.time);
    time.textContent = Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    item.append(label, time);
    rankHistoryList.append(item);
  }
}

$("#rank-history-clear").addEventListener("click", async () => {
  try {
    await chrome.storage.local.set({ rankHistory: [] });
    renderRankHistory([]);
    notify("Rank history cleared.");
  } catch (error) {
    notify("Could not clear rank history.", true);
  }
});

/* ---------- Game limit ---------- */

function normalizeLimit(saved) {
  const today = localDateKey();
  const disabledByZero = saved.dailyGameLimit === 0;
  return {
    enabled: !disabledByZero && saved.dailyGameLimitEnabled !== false,
    limit: Number.isInteger(saved.dailyGameLimit) && saved.dailyGameLimit >= 1
      ? saved.dailyGameLimit
      : disabledByZero ? 1 : DAILY_LIMIT_DEFAULT,
    gamesToday: saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday) ? Math.max(0, saved.dailyGamesToday) : 0
  };
}

function setMeter(meter, { enabled, limit, gamesToday }) {
  const full = enabled && gamesToday >= limit;
  const ratio = Math.min(1, gamesToday / limit);
  meter.firstElementChild.style.width = `${Math.round(ratio * 100)}%`;
  meter.classList.toggle("full", full);
  meter.classList.toggle("idle", !enabled);
  meter.setAttribute("aria-valuemax", String(Math.max(limit, 1)));
  meter.setAttribute("aria-valuenow", String(Math.min(gamesToday, Math.max(limit, 1))));
}

function renderLimit(state, { syncField = true } = {}) {
  limitState = state;
  const { enabled, limit, gamesToday } = state;
  const remaining = limit - gamesToday;
  $("#limit-now").textContent = String(gamesToday);
  $("#limit-of").textContent = `of ${limit} ${limit === 1 ? "game" : "games"}`;
  $("#limit-note").textContent = !enabled
    ? "The game limit is disabled."
    : remaining <= 0
      ? "Daily limit reached. You can start new games again tomorrow."
      : `You can start ${remaining} more ${remaining === 1 ? "game" : "games"} today.`;
  $("#limit-summary").innerHTML = `<strong>${gamesToday} of ${limit}</strong> games today${enabled ? "" : " · off"}`;
  setMeter($("#limit-meter"), state);
  setMeter($("#quick-meter"), state);
  quickLimit.checked = enabled;
  limitSwitch.checked = enabled;
  if (syncField) limitField.value = String(limit);
}

// Once today's limit is reached, loosening it (disable or raise) needs an explicit confirmation.
async function confirmLimitLoosening(next = {}) {
  const current = normalizeLimit(await chrome.storage.local.get(DAILY_LIMIT_KEYS));
  if (!current.enabled || current.gamesToday < current.limit) return true;
  const enabled = typeof next.enabled === "boolean" ? next.enabled : current.enabled;
  const limit = Number.isInteger(next.limit) ? next.limit : current.limit;
  if (enabled && limit <= current.limit) return true;
  const change = enabled ? `raise it to ${limit} ${limit === 1 ? "game" : "games"}` : "turn it off";
  return window.confirm(`You have reached today's limit of ${current.limit} ${current.limit === 1 ? "game" : "games"}. Do you really want to ${change}?`);
}

async function updateLimitEnabled(enabled, control) {
  try {
    if (!enabled && !(await confirmLimitLoosening({ enabled }))) {
      control.checked = true;
      renderLimit(limitState, { syncField: false });
      notify("The game limit stays enabled.");
      return;
    }
    await chrome.storage.local.set({ dailyGameLimitEnabled: enabled });
    renderLimit({ ...limitState, enabled }, { syncField: false });
    notify(enabled ? "Game limit enabled." : "Game limit disabled.");
  } catch (error) {
    control.checked = !enabled;
    notify("Could not change the game limit.", true);
  }
}

quickLimit.addEventListener("change", () => updateLimitEnabled(quickLimit.checked, quickLimit));
limitSwitch.addEventListener("change", () => updateLimitEnabled(limitSwitch.checked, limitSwitch));

function stepLimit(delta) {
  const current = Number(limitField.value);
  const base = Number.isInteger(current) && current >= 1 ? current : limitState.limit;
  limitField.value = String(Math.max(1, base + delta));
}
$("#limit-minus").addEventListener("click", () => stepLimit(-1));
$("#limit-plus").addEventListener("click", () => stepLimit(1));

limitForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const limit = Number(limitField.value);
  if (!limitField.value.trim() || !Number.isInteger(limit) || limit < 1) {
    notify("Enter a whole number of 1 or more. Use the switch to disable the limit.", true);
    limitField.focus();
    return;
  }

  const enabled = limitSwitch.checked;
  const button = limitForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    if (!(await confirmLimitLoosening({ enabled, limit }))) {
      const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
      renderLimit(normalizeLimit(saved));
      notify("The daily limit was left unchanged.");
      return;
    }
    await chrome.storage.local.set({
      dailyGameLimit: limit,
      dailyGameLimitEnabled: enabled
    });
    const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
    const { gamesToday } = normalizeLimit(saved);
    renderLimit({ enabled, limit, gamesToday });
    notify(enabled ? "Limit saved and applied." : "Limit saved (game limit is disabled).");
  } catch (error) {
    notify("Could not save the limit. Please try again.", true);
  } finally {
    button.disabled = false;
  }
});

/* ---------- Players ---------- */

function setHint(message, isError = false) {
  namesHint.textContent = message;
  namesHint.dataset.tone = isError ? "error" : "idle";
}

function syncPlayerSettingsAvailability() {
  const available = window.__chessEnhancerApi?.isPlayerCustomizationPage?.() === true;
  if (available === playerSettingsAvailable) return available;

  playerSettingsAvailable = available;
  playerSettingsFields.disabled = !available;
  namesDirty = false;
  if (available) {
    const current = window.__chessEnhancerApi?.getPlayerSettings?.() ?? {};
    populatePlayer("one", current.playerOne);
    populatePlayer("two", current.playerTwo);
    setHint("Player changes apply only to this game or analysis and are not saved.");
  } else {
    populatePlayer("one");
    populatePlayer("two");
    setHint("Player settings are available only on game and analysis boards. Changes are temporary and are not saved.");
  }
  return available;
}

function readPlayer(prefix) {
  const titlePreset = namesForm.elements.namedItem(`${prefix}-titlePreset`).value;
  const player = {
    username: namesForm.elements.namedItem(`${prefix}-username`).value.trim(),
    name: namesForm.elements.namedItem(`${prefix}-name`).value.trim(),
    showTitle: namesForm.elements.namedItem(`${prefix}-showTitle`).checked,
    title: titlePreset === "custom" ? namesForm.elements.namedItem(`${prefix}-title`).value.trim() : titlePreset,
    rating: namesForm.elements.namedItem(`${prefix}-rating`).value.trim(),
    country: namesForm.elements.namedItem(`${prefix}-country`).value
  };
  const flairList = namesForm.querySelector(`[data-flair-list="${prefix}"]`);
  if (flairList.dataset.edited === "true") {
    player.flairs = readSelectedFlairs(prefix);
  } else if (flairList.dataset.hasSavedFlairs === "true") {
    player.flairs = JSON.parse(flairList.dataset.savedFlairs || "[]");
  }
  return player;
}

function populatePlayer(prefix, player = {}) {
  namesForm.elements.namedItem(`${prefix}-username`).value = player.username ?? "";
  namesForm.elements.namedItem(`${prefix}-name`).value = player.name ?? "";
  namesForm.elements.namedItem(`${prefix}-showTitle`).checked = player.showTitle !== false;
  const titlePreset = namesForm.elements.namedItem(`${prefix}-titlePreset`);
  const titleInput = namesForm.elements.namedItem(`${prefix}-title`);
  if (TITLE_PRESETS.includes(player.title)) {
    titlePreset.value = player.title;
    titleInput.value = "";
  } else {
    titlePreset.value = "custom";
    titleInput.value = player.title ?? "";
  }
  titleInput.disabled = titlePreset.value !== "custom";
  namesForm.elements.namedItem(`${prefix}-rating`).value = player.rating ?? "";
  namesForm.elements.namedItem(`${prefix}-country`).value = player.country ?? "";
  const flairList = namesForm.querySelector(`[data-flair-list="${prefix}"]`);
  flairList.dataset.edited = "false";
  flairList.dataset.hasSavedFlairs = String(Array.isArray(player.flairs));
  flairList.dataset.savedFlairs = JSON.stringify(Array.isArray(player.flairs) ? player.flairs : []);
  if (!namesForm.querySelector(`[data-flair-panel="${prefix}"]`).hidden) {
    renderFlairEditor(prefix, player.flairs ?? []);
  }
}

for (const prefix of ["one", "two"]) {
  const titlePreset = namesForm.elements.namedItem(`${prefix}-titlePreset`);
  const titleInput = namesForm.elements.namedItem(`${prefix}-title`);
  titlePreset.addEventListener("change", () => {
    titleInput.disabled = titlePreset.value !== "custom";
    if (titlePreset.value !== "custom") titleInput.value = "";
    namesDirty = true;
  });
}

function readSelectedFlairs(prefix) {
  return [...namesForm.querySelectorAll(`[data-flair-list="${prefix}"] input:checked`)].map((input) => input.value);
}

function renderFlairEditor(prefix, selectedFlairs = []) {
  const list = namesForm.querySelector(`[data-flair-list="${prefix}"]`);
  const hint = namesForm.querySelector(`[data-flair-hint="${prefix}"]`);
  const catalog = cachedFlairCatalog;
  const savedFlairs = JSON.parse(list.dataset.savedFlairs || "[]");
  list.replaceChildren();
  if (!catalog.length) {
    list.dataset.savedFlairs = JSON.stringify(savedFlairs);
    hint.textContent = "Open Settings > Profile in your Chess.com account to load the flair catalog.";
    return;
  }
  hint.textContent = `${catalog.length} flairs found in the account picker. Your selection applies only to this game or analysis.`;
  for (const flair of catalog) {
    const label = document.createElement("label");
    label.className = "flair-option";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = flair.src;
    checkbox.checked = selectedFlairs.includes(flair.src);
    const image = document.createElement("img");
    image.src = flair.src;
    image.alt = "";
    const text = document.createElement("span");
    text.textContent = flair.label;
    label.append(checkbox, image, text);
    list.append(label);
  }
  list.dataset.savedFlairs = JSON.stringify(savedFlairs);
}

let cachedFlairCatalog = [];

for (const button of namesForm.querySelectorAll("[data-flair-editor]")) {
  button.addEventListener("click", () => {
    const prefix = button.dataset.flairEditor;
    const panel = namesForm.querySelector(`[data-flair-panel="${prefix}"]`);
    panel.hidden = !panel.hidden;
    if (!panel.hidden) renderFlairEditor(prefix, readSelectedFlairs(prefix));
  });
}

for (const button of namesForm.querySelectorAll("[data-reset-player]")) {
  button.addEventListener("click", () => {
    const prefix = button.dataset.resetPlayer;
    const username = namesForm.elements.namedItem(`${prefix}-username`).value;
    populatePlayer(prefix, { username });
    namesDirty = true;
    namesForm.requestSubmit();
  });
}

namesForm.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLInputElement) || !event.target.closest("[data-flair-list]")) return;
  event.target.closest("[data-flair-list]").dataset.edited = "true";
});

// The page is the source of truth: a changed username clears the previous display name.
function applyDetectedUsername(prefix, detectedUsername) {
  const usernameField = namesForm.elements.namedItem(`${prefix}-username`);
  if (usernameField.value.trim().toLowerCase() === detectedUsername.toLowerCase()) return;
  usernameField.value = detectedUsername;
  namesForm.elements.namedItem(`${prefix}-name`).value = "";
  namesForm.elements.namedItem(`${prefix}-showTitle`).checked = true;
  namesForm.elements.namedItem(`${prefix}-titlePreset`).value = "custom";
  namesForm.elements.namedItem(`${prefix}-title`).value = "";
  namesForm.elements.namedItem(`${prefix}-title`).disabled = false;
  namesForm.elements.namedItem(`${prefix}-rating`).value = "";
  namesForm.elements.namedItem(`${prefix}-country`).value = "";
  const flairList = namesForm.querySelector(`[data-flair-list="${prefix}"]`);
  flairList.dataset.edited = "false";
  flairList.dataset.hasSavedFlairs = "false";
  flairList.dataset.savedFlairs = "[]";
  if (!namesForm.querySelector(`[data-flair-panel="${prefix}"]`).hidden) renderFlairEditor(prefix, []);
  namesDirty = true;
}

async function detectPlayers() {
  if (!syncPlayerSettingsAvailability()) return;
  if (detecting) return;
  detecting = true;
  detectButton.disabled = true;
  setHint("Reading players from chess.com …");
  try {
    const startedAt = Date.now();
    let players = [];
    for (;;) {
      players = window.__chessEnhancerApi?.getPageData?.() ?? [];
      if (players.length || Date.now() - startedAt >= 3000) break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (players[0]) applyDetectedUsername("one", players[0].username);
    if (players[1]) applyDetectedUsername("two", players[1].username);
    // Add detected players' flairs to the catalog so they appear in the editor.
    // Re-read storage first so entries content.js just captured are not dropped.
    const found = players.flatMap((player) => (Array.isArray(player.flairs) ? player.flairs : []));
    if (found.length) {
      const saved = await chrome.storage.local.get("flairCatalog");
      const stored = normalizeFlairCatalogForBackup(saved.flairCatalog);
      const merged = normalizeFlairCatalogForBackup([...stored, ...found]);
      cachedFlairCatalog = merged;
      if (merged.length > stored.length) await chrome.storage.local.set({ flairCatalog: merged });
    }
    setHint(players.length
      ? `${players.length} player${players.length === 1 ? "" : "s"} detected. Customize their display and apply it temporarily.`
      : "No players found. Open a game or analysis board.");
  } catch (error) {
    setHint("Could not read the page. Reload chess.com and try again.", true);
  } finally {
    detecting = false;
    syncPlayerSettingsAvailability();
    detectButton.disabled = !playerSettingsAvailable;
  }
}

detectButton.addEventListener("click", detectPlayers);
namesForm.addEventListener("input", () => { namesDirty = true; });
namesForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!syncPlayerSettingsAvailability()) {
    notify("Player settings are available only on game and analysis boards.", true);
    return;
  }
  const playerOne = readPlayer("one");
  const playerTwo = readPlayer("two");
  if (playerOne.username && playerOne.username.toLowerCase() === playerTwo.username.toLowerCase()) {
    notify("Enter two different usernames.", true);
    return;
  }

  const button = namesForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const applied = window.__chessEnhancerApi?.setPlayerSettings?.([playerOne, playerTwo]);
    if (applied !== true) {
      notify("Could not apply player settings on this page.", true);
      return;
    }
    namesDirty = false;
    notify("Player settings applied for this game or analysis only; nothing was saved.");
  } catch (error) {
    console.error("ChessEnhancer: Could not apply player settings.", error);
    notify("Could not apply player settings. Please try again.", true);
  } finally {
    button.disabled = false;
  }
});

/* ---------- Extra features (extras.js) ---------- */

const extraInputs = $$("[data-extra]");
let extrasState = { ...EXTRAS_DEFAULTS };

function renderExtras(extras) {
  extrasState = { ...EXTRAS_DEFAULTS, ...extras };
  for (const input of extraInputs) input.checked = Boolean(extrasState[input.dataset.extra]);
  const snapModeRow = $("#snap-mode-row");
  if (snapModeRow) snapModeRow.hidden = !extrasState.snapArrows;
}

for (const input of extraInputs) {
  input.addEventListener("change", async () => {
    const key = input.dataset.extra;
    try {
      const saved = await chrome.storage.local.get("extras");
      await chrome.storage.local.set({ extras: { ...EXTRAS_DEFAULTS, ...saved.extras, [key]: input.checked } });
      renderExtras({ ...extrasState, [key]: input.checked });
      notify(input.checked ? "Feature enabled." : "Feature disabled.");
    } catch (error) {
      input.checked = !input.checked;
      notify("Could not save setting.", true);
    }
  });
}

/* ---------- Look controls ---------- */

const lookSelects = $$("[data-look]");
const lookColorInputs = $$("[data-look-color]");
const lookColorResets = $$("[data-look-color-reset]");
const colorPresetList = $("#look-color-presets");
const colorPresetForm = $("#look-color-preset-form");
let colorPresets = [];
let currentLookState = {};
// Color pickers fire `input` continuously while dragging: preview locally, save debounced.
const LOOK_COLOR_SAVE_DELAY = 150;
let pendingLookColors = {};
let lookColorTimer;

function sanitizeColorPresets(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((preset) => preset && typeof preset.name === "string" && preset.name.trim() && preset.colors && typeof preset.colors === "object")
    .slice(0, COLOR_PRESET_LIMIT)
    .map((preset) => {
      const colors = {};
      for (const [key, , fallback] of LOOK_COLOR_FIELDS) {
        const raw = preset.colors[key];
        colors[key] = typeof raw === "string" && HEX_COLOR.test(raw) ? raw.toLowerCase() : fallback.toLowerCase();
      }
      return { name: preset.name.trim().slice(0, 24), colors };
    });
}

function getLookStyleForKey(look, styleKey) {
  if (!look || typeof look !== "object") return "";
  if (typeof look[styleKey] === "string") return look[styleKey];
  return typeof look.markingStyle === "string" ? look.markingStyle : "";
}

function getEffectiveLookColors(look = currentLookState) {
  const effectiveColors = {};
  for (const input of lookColorInputs) {
    const key = input.dataset.lookColor;
    const raw = look?.[key];
    const hasCustom = typeof raw === "string" && HEX_COLOR.test(raw);
    const fieldDef = LOOK_COLOR_FIELDS.find(([fieldKey]) => fieldKey === key);
    const style = getLookStyleForKey(look, fieldDef?.[4]);
    const fallback = (fieldDef?.[3]?.[style] || input.dataset.defaultColor).toLowerCase();
    effectiveColors[key] = hasCustom ? raw.toLowerCase() : fallback;
  }
  return effectiveColors;
}

function renderColorPresets(effectiveColors = getEffectiveLookColors()) {
  colorPresetList.replaceChildren();
  const addChip = (label, applyKey, colors, deleteIndex) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    const apply = document.createElement("button");
    apply.type = "button";
    apply.textContent = label;
    apply.dataset.applyColorPreset = applyKey;
    const active = Object.entries(colors).every(([key, val]) => effectiveColors[key] === val.toLowerCase());
    apply.setAttribute("aria-pressed", String(active));
    chip.append(apply);
    if (deleteIndex !== undefined) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "chip-del";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Delete color preset ${label}`);
      remove.dataset.deleteColorPreset = String(deleteIndex);
      chip.append(remove);
    }
    colorPresetList.append(chip);
  };
  LOOK_COLOR_PRESETS.forEach(([id, label, colors]) => addChip(label, `b:${id}`, colors));
  colorPresets.forEach((preset, index) => addChip(preset.name, `c:${index}`, preset.colors, index));
}

async function saveColorPresets(next, message) {
  try {
    await chrome.storage.local.set({ colorPresets: next });
    colorPresets = next;
    renderColorPresets();
    notify(message);
  } catch (error) {
    notify("Could not save color presets.", true);
  }
}

function renderLook(look) {
  currentLookState = { ...(look && typeof look === "object" ? look : {}), ...pendingLookColors };
  for (const select of lookSelects) {
    const key = select.dataset.look;
    const fallback = key === "snapMode" ? "lichess" : "";
    const value = (key === "arrowStyle" || key === "squareStyle")
      ? getLookStyleForKey(currentLookState, key)
      : currentLookState[key];
    select.value = typeof value === "string" && value ? value : fallback;
    if (select.value !== (value || fallback)) select.value = fallback;
  }
  const effectiveColors = {};
  for (const input of lookColorInputs) {
    const key = input.dataset.lookColor;
    const raw = currentLookState[key];
    const hasCustom = typeof raw === "string" && HEX_COLOR.test(raw);
    const fieldDef = LOOK_COLOR_FIELDS.find(([fieldKey]) => fieldKey === key);
    const style = getLookStyleForKey(currentLookState, fieldDef?.[4]);
    const fallback = (fieldDef?.[3]?.[style] || input.dataset.defaultColor).toLowerCase();
    const effective = hasCustom ? raw.toLowerCase() : fallback;
    effectiveColors[key] = effective;
    input.value = effective;
    const resetBtn = $(`[data-look-color-reset="${key}"]`);
    if (resetBtn) resetBtn.disabled = !hasCustom;
  }
  renderColorPresets(effectiveColors);
}

for (const select of lookSelects) {
  select.addEventListener("change", async () => {
    try {
      const saved = await chrome.storage.local.get("look");
      const nextLook = { ...saved.look, [select.dataset.look]: select.value };
      if (Object.prototype.hasOwnProperty.call(nextLook, "markingStyle")) {
        const legacy = nextLook.markingStyle === "lichess" ? "lichess" : "";
        if (typeof nextLook.arrowStyle !== "string") nextLook.arrowStyle = legacy;
        if (typeof nextLook.squareStyle !== "string") nextLook.squareStyle = legacy;
        delete nextLook.markingStyle;
      }
      await chrome.storage.local.set({ look: nextLook });
      renderLook(nextLook);
      notify("Look updated.");
    } catch (error) {
      notify("Could not save setting.", true);
    }
  });
}

async function flushLookColors() {
  clearTimeout(lookColorTimer);
  lookColorTimer = undefined;
  const pending = pendingLookColors;
  if (!Object.keys(pending).length) return;
  try {
    const saved = await chrome.storage.local.get("look");
    const nextLook = { ...saved.look, ...pending };
    await chrome.storage.local.set({ look: nextLook });
    for (const [key, value] of Object.entries(pending)) {
      if (pendingLookColors[key] === value) delete pendingLookColors[key];
    }
    renderLook(nextLook);
    notify("Look updated.");
  } catch (error) {
    notify("Could not save setting.", true);
  }
}

for (const input of lookColorInputs) {
  input.addEventListener("input", () => {
    const value = HEX_COLOR.test(input.value) ? input.value.toLowerCase() : "";
    if (!value) return;
    pendingLookColors = { ...pendingLookColors, [input.dataset.lookColor]: value };
    renderLook(currentLookState);
    clearTimeout(lookColorTimer);
    lookColorTimer = setTimeout(flushLookColors, LOOK_COLOR_SAVE_DELAY);
  });
  input.addEventListener("change", () => {
    if (lookColorTimer) flushLookColors();
  });
}

for (const button of lookColorResets) {
  button.addEventListener("click", async () => {
    const key = button.dataset.lookColorReset;
    const { [key]: _discarded, ...remainingPending } = pendingLookColors;
    pendingLookColors = remainingPending;
    try {
      const saved = await chrome.storage.local.get("look");
      const nextLook = { ...saved.look };
      delete nextLook[key];
      await chrome.storage.local.set({ look: nextLook });
      renderLook(nextLook);
      notify("Color reset to default.");
    } catch (error) {
      notify("Could not save setting.", true);
    }
  });
}

colorPresetList.addEventListener("click", async (event) => {
  const remove = event.target.closest("[data-delete-color-preset]");
  if (remove) {
    saveColorPresets(colorPresets.filter((_, index) => index !== Number(remove.dataset.deleteColorPreset)), "Color preset deleted.");
    return;
  }
  const apply = event.target.closest("[data-apply-color-preset]");
  if (!apply) return;
  const key = apply.dataset.applyColorPreset || "";
  let id = "";
  let label = "";
  let colors = null;
  if (key.startsWith("b:")) {
    const builtin = LOOK_COLOR_PRESETS.find(([presetId]) => presetId === key.slice(2));
    if (builtin) [id, label, colors] = builtin;
  } else if (key.startsWith("c:")) {
    const custom = colorPresets[Number(key.slice(2))];
    if (custom) {
      label = custom.name;
      colors = custom.colors;
    }
  }
  if (!colors) return;
  try {
    const saved = await chrome.storage.local.get("look");
    const nextLook = { ...saved.look };
    for (const [fieldKey, , , , styleKey] of LOOK_COLOR_FIELDS) {
      const style = getLookStyleForKey(nextLook, styleKey);
      if ((id === "chesscom" && !style) || (id === "lichess" && style === "lichess")) {
        delete nextLook[fieldKey];
      } else {
        nextLook[fieldKey] = colors[fieldKey];
      }
    }
    await chrome.storage.local.set({ look: nextLook });
    renderLook(nextLook);
    notify(`${label} colors applied.`);
  } catch (error) {
    notify("Could not save setting.", true);
  }
});

colorPresetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = colorPresetForm.elements.namedItem("presetName");
  const name = input.value.trim().slice(0, 24);
  if (!name) {
    notify("Enter a name for the color preset.", true);
    input.focus();
    return;
  }
  const colors = getEffectiveLookColors();
  const existing = colorPresets.findIndex((preset) => preset.name.toLowerCase() === name.toLowerCase());
  if (existing < 0 && colorPresets.length >= COLOR_PRESET_LIMIT) {
    notify(`You can keep up to ${COLOR_PRESET_LIMIT} color presets. Delete one first.`, true);
    return;
  }
  const next = colorPresets.slice();
  if (existing >= 0) next[existing] = { name, colors };
  else next.push({ name, colors });
  input.value = "";
  saveColorPresets(sanitizeColorPresets(next), existing >= 0 ? "Color preset updated." : "Color preset saved.");
});

/* ---------- Loading and synchronization ---------- */

async function loadAll({ includeNames = true } = {}) {
  const saved = await chrome.storage.local.get(["zen", "tier", "flairCatalog", "extras", "look", "zenPresets", "colorPresets", "rankHistory", BRILLIANT_FLAIR_KEY, ...DAILY_LIMIT_KEYS]);
  renderExtras(saved.extras);
  colorPresets = sanitizeColorPresets(saved.colorPresets);
  renderLook(saved.look);
  zenPresets = sanitizeZenPresets(saved.zenPresets);
  renderZenPresets();
  renderRankHistory(saved.rankHistory);
  cachedFlairCatalog = normalizeFlairCatalogForBackup(saved.flairCatalog);
  renderBrilliantFlairButton(saved[BRILLIANT_FLAIR_KEY]);
  if (includeNames && !namesDirty) {
    const current = window.__chessEnhancerApi?.getPlayerSettings?.() ?? {};
    populatePlayer("one", current.playerOne);
    populatePlayer("two", current.playerTwo);
  }
  syncPlayerSettingsAvailability();
  const storedZen = { ...ZEN_DEFAULTS, ...saved.zen };
  // Do not overwrite fields while a save is pending or the ZEN form is being edited,
  // but always follow `enabled` from storage unless the user just changed it here.
  if (!zenTimer && !zenForm.contains(shadow.activeElement)) {
    populateZen(storedZen);
  } else if (!zenEnabledDirty) {
    zenForm.elements.namedItem("enabled").checked = Boolean(storedZen.enabled);
    quickZen.checked = Boolean(storedZen.enabled);
    renderZenSummary(readZen());
  }
  quickTier.checked = Boolean(saved.tier?.enabled);
  const focusInLimit = shadow.activeElement === limitField;
  renderLimit(normalizeLimit(saved), { syncField: !focusInLimit });
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value, keys) {
  if (!isRecord(value)) return false;
  const actualKeys = Object.keys(value);
  return actualKeys.length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

function assertValidBackup(condition) {
  if (!condition) throw new Error("The settings file contains invalid or unsupported values.");
}

function normalizeZenForBackup(value) {
  const source = isRecord(value) ? value : {};
  const zen = {
    enabled: Boolean(source.enabled),
    nameOpponent: typeof source.nameOpponent === "string" ? source.nameOpponent : ZEN_DEFAULTS.nameOpponent,
    nameOwn: typeof source.nameOwn === "string" ? source.nameOwn : ZEN_DEFAULTS.nameOwn,
    clock: Boolean(source.clock)
  };
  for (const field of ZEN_SCOPE_FIELDS) zen[field] = ZEN_SCOPE_VALUES.includes(source[field]) ? source[field] : ZEN_DEFAULTS[field];
  return zen;
}

function normalizeLookForBackup(value) {
  const source = isRecord(value) ? value : {};
  const optionValue = (options, candidate, fallback) => options.some(([option]) => option === candidate) ? candidate : fallback;
  const legacyStyle = optionValue(MARKING_STYLE_OPTIONS, source.markingStyle, "");
  const look = {
    arrowStyle: optionValue(MARKING_STYLE_OPTIONS, source.arrowStyle, legacyStyle),
    squareStyle: optionValue(MARKING_STYLE_OPTIONS, source.squareStyle, legacyStyle),
    moveHighlightStyle: optionValue(MOVE_HIGHLIGHT_STYLE_OPTIONS, source.moveHighlightStyle, ""),
    soundPack: optionValue(SOUND_PACK_OPTIONS, source.soundPack, ""),
    snapMode: optionValue(SNAP_MODE_OPTIONS, source.snapMode, "lichess")
  };
  for (const [key] of LOOK_COLOR_FIELDS) {
    const color = source[key];
    look[key] = typeof color === "string" && HEX_COLOR.test(color) ? color.toLowerCase() : null;
  }
  return look;
}

function normalizeExtrasForBackup(value) {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(Object.entries(EXTRAS_DEFAULTS).map(([key, fallback]) => [
    key,
    typeof source[key] === "boolean" ? source[key] : fallback
  ]));
}

function normalizeSessionConfigForBackup(value) {
  const source = isRecord(value) ? value : {};
  return {
    goal: Number.isSafeInteger(source.goal) && source.goal > 0 ? source.goal : SESSION_CONFIG_DEFAULTS.goal,
    unit: SESSION_CONFIG_UNITS.includes(source.unit) ? source.unit : SESSION_CONFIG_DEFAULTS.unit
  };
}

function normalizeFlairCatalogForBackup(value) {
  if (!Array.isArray(value)) return [];
  const items = new Map();
  for (const item of value) {
    if (!isRecord(item) || typeof item.src !== "string" || !FLAIR_URL_PATTERN.test(item.src)) continue;
    const label = (typeof item.label === "string" ? item.label.trim().slice(0, 80) : "") || FLAIR_FALLBACK_LABEL;
    if (!items.has(item.src)) items.set(item.src, { src: item.src, label });
  }
  return [...items.values()].sort((left, right) => left.label.localeCompare(right.label));
}

function createSettingsBackup(saved) {
  const limit = normalizeLimit(saved);
  return {
    format: SETTINGS_BACKUP_FORMAT,
    version: SETTINGS_BACKUP_VERSION,
    settings: {
      zen: normalizeZenForBackup(saved.zen),
      zenPresets: sanitizeZenPresets(saved.zenPresets),
      tier: { enabled: saved.tier?.enabled === true },
      look: normalizeLookForBackup(saved.look),
      colorPresets: sanitizeColorPresets(saved.colorPresets),
      extras: normalizeExtrasForBackup(saved.extras),
      sessionConfig: normalizeSessionConfigForBackup(saved.sessionConfig),
      dailyGameLimit: limit.limit,
      dailyGameLimitEnabled: limit.enabled,
      flairCatalog: normalizeFlairCatalogForBackup(saved.flairCatalog),
      [BRILLIANT_FLAIR_KEY]: saved[BRILLIANT_FLAIR_KEY] === true
    }
  };
}

function validateZenBackup(value, includeEnabled = true) {
  const fields = ["nameOpponent", "nameOwn", "clock", ...ZEN_SCOPE_FIELDS];
  const keys = includeEnabled ? ["enabled", ...fields] : fields;
  assertValidBackup(hasExactKeys(value, keys));
  assertValidBackup((!includeEnabled || typeof value.enabled === "boolean")
    && typeof value.nameOpponent === "string"
    && typeof value.nameOwn === "string"
    && typeof value.clock === "boolean"
    && ZEN_SCOPE_FIELDS.every((field) => ZEN_SCOPE_VALUES.includes(value[field])));
  const zen = {
    ...(includeEnabled ? { enabled: value.enabled } : {}),
    nameOpponent: value.nameOpponent,
    nameOwn: value.nameOwn,
    clock: value.clock
  };
  for (const field of ZEN_SCOPE_FIELDS) zen[field] = value[field];
  return zen;
}

function validateZenPresets(value) {
  assertValidBackup(Array.isArray(value) && value.length <= ZEN_PRESET_LIMIT);
  const names = new Set();
  return value.map((preset) => {
    assertValidBackup(hasExactKeys(preset, ["name", "zen"])
      && typeof preset.name === "string"
      && preset.name.trim() === preset.name
      && preset.name.length > 0
      && preset.name.length <= 24);
    const normalizedName = preset.name.toLowerCase();
    assertValidBackup(!names.has(normalizedName));
    names.add(normalizedName);
    return { name: preset.name, zen: validateZenBackup(preset.zen, false) };
  });
}

function validateColorPresets(value) {
  assertValidBackup(Array.isArray(value) && value.length <= COLOR_PRESET_LIMIT);
  const names = new Set();
  const colorKeys = LOOK_COLOR_FIELDS.map(([key]) => key);
  return value.map((preset) => {
    assertValidBackup(hasExactKeys(preset, ["name", "colors"])
      && typeof preset.name === "string"
      && preset.name.trim() === preset.name
      && preset.name.length > 0
      && preset.name.length <= 24
      && hasExactKeys(preset.colors, colorKeys));
    const normalizedName = preset.name.toLowerCase();
    assertValidBackup(!names.has(normalizedName));
    names.add(normalizedName);
    const colors = {};
    for (const key of colorKeys) {
      assertValidBackup(typeof preset.colors[key] === "string" && HEX_COLOR.test(preset.colors[key]));
      colors[key] = preset.colors[key].toLowerCase();
    }
    return { name: preset.name, colors };
  });
}

function validateLookBackup(value) {
  const colorKeys = LOOK_COLOR_FIELDS.map(([key]) => key);
  const hasSplitStyles = hasExactKeys(value, ["arrowStyle", "squareStyle", "moveHighlightStyle", "soundPack", "snapMode", ...colorKeys])
    && MARKING_STYLE_OPTIONS.some(([option]) => option === value.arrowStyle)
    && MARKING_STYLE_OPTIONS.some(([option]) => option === value.squareStyle);
  const hasLegacyStyle = hasExactKeys(value, ["markingStyle", "moveHighlightStyle", "soundPack", "snapMode", ...colorKeys])
    && MARKING_STYLE_OPTIONS.some(([option]) => option === value.markingStyle);
  assertValidBackup((hasSplitStyles || hasLegacyStyle)
    && MOVE_HIGHLIGHT_STYLE_OPTIONS.some(([option]) => option === value.moveHighlightStyle)
    && SOUND_PACK_OPTIONS.some(([option]) => option === value.soundPack)
    && SNAP_MODE_OPTIONS.some(([option]) => option === value.snapMode));
  const look = {
    arrowStyle: hasSplitStyles ? value.arrowStyle : value.markingStyle,
    squareStyle: hasSplitStyles ? value.squareStyle : value.markingStyle,
    moveHighlightStyle: value.moveHighlightStyle,
    soundPack: value.soundPack,
    snapMode: value.snapMode
  };
  for (const key of colorKeys) {
    assertValidBackup(value[key] === null || (typeof value[key] === "string" && HEX_COLOR.test(value[key])));
    if (value[key] !== null) look[key] = value[key].toLowerCase();
  }
  return look;
}

function validateExtrasBackup(value) {
  const keys = Object.keys(EXTRAS_DEFAULTS);
  assertValidBackup(hasExactKeys(value, keys) && keys.every((key) => typeof value[key] === "boolean"));
  return Object.fromEntries(keys.map((key) => [key, value[key]]));
}

function validateTierBackup(value) {
  assertValidBackup(hasExactKeys(value, ["enabled"]) && typeof value.enabled === "boolean");
  return { enabled: value.enabled };
}

function validateSessionConfigBackup(value) {
  assertValidBackup(hasExactKeys(value, ["goal", "unit"])
    && Number.isSafeInteger(value.goal)
    && value.goal > 0
    && SESSION_CONFIG_UNITS.includes(value.unit));
  return { goal: value.goal, unit: value.unit };
}

function validateFlairCatalogBackup(value) {
  assertValidBackup(Array.isArray(value));
  const sources = new Set();
  return value.map((item) => {
    assertValidBackup(hasExactKeys(item, ["src", "label"])
      && typeof item.src === "string"
      && FLAIR_URL_PATTERN.test(item.src)
      && typeof item.label === "string"
      && item.label.trim() === item.label
      && item.label.length > 0
      && item.label.length <= 80
      && !sources.has(item.src));
    sources.add(item.src);
    return { src: item.src, label: item.label };
  });
}

function parseSettingsBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }
  const isPreviousVersion = isRecord(backup) && backup.version === 1;
  if (!isRecord(backup) || backup.format !== SETTINGS_BACKUP_FORMAT || (!isPreviousVersion && backup.version !== SETTINGS_BACKUP_VERSION)) {
    throw new Error("Choose a compatible ChessEnhancer settings backup.");
  }
  const expectedSettingsKeys = isPreviousVersion ? SETTINGS_BACKUP_KEYS_V1 : SETTINGS_BACKUP_KEYS;
  assertValidBackup(hasExactKeys(backup, ["format", "version", "settings"])
    && hasExactKeys(backup.settings, expectedSettingsKeys));
  const source = backup.settings;
  assertValidBackup(isPreviousVersion || typeof source[BRILLIANT_FLAIR_KEY] === "boolean");
  assertValidBackup(Number.isInteger(source.dailyGameLimit)
    && source.dailyGameLimit >= 1
    && typeof source.dailyGameLimitEnabled === "boolean");
  const look = validateLookBackup(source.look);
  const settings = {
    zen: validateZenBackup(source.zen),
    zenPresets: validateZenPresets(source.zenPresets),
    tier: validateTierBackup(source.tier),
    look,
    colorPresets: validateColorPresets(source.colorPresets),
    extras: validateExtrasBackup(source.extras),
    sessionConfig: validateSessionConfigBackup(source.sessionConfig),
    dailyGameLimit: source.dailyGameLimit,
    dailyGameLimitEnabled: source.dailyGameLimitEnabled,
    flairCatalog: validateFlairCatalogBackup(source.flairCatalog)
  };
  // Version 1 backups predate the Brilliant flair toggle: keep the current value.
  if (!isPreviousVersion) settings[BRILLIANT_FLAIR_KEY] = source[BRILLIANT_FLAIR_KEY];
  return settings;
}

function setBackupButtonsDisabled(disabled) {
  settingsExportButton.disabled = disabled;
  settingsImportButton.disabled = disabled;
}

settingsExportButton.addEventListener("click", async () => {
  setBackupButtonsDisabled(true);
  let objectUrl;
  let link;
  try {
    const saved = await chrome.storage.local.get(SETTINGS_BACKUP_KEYS);
    const backup = createSettingsBackup(saved);
    objectUrl = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    link = document.createElement("a");
    link.href = objectUrl;
    link.download = `chess-enhancer-settings-${localDateKey()}.json`;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    notify("Settings exported.");
  } catch (error) {
    console.error("ChessEnhancer: Could not export settings.", error);
    notify("Could not export settings. Please try again.", true);
  } finally {
    link?.remove();
    if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    setBackupButtonsDisabled(false);
  }
});

settingsImportButton.addEventListener("click", () => settingsFileInput.click());
brilliantFlairButton.addEventListener("click", async () => {
  const enabled = brilliantFlairButton.getAttribute("aria-pressed") !== "true";
  brilliantFlairButton.disabled = true;
  try {
    await chrome.storage.local.set({ [BRILLIANT_FLAIR_KEY]: enabled });
    renderBrilliantFlairButton(enabled);
    notify(enabled ? "Brilliant flair enabled." : "Brilliant flair disabled.");
  } catch (error) {
    console.error("ChessEnhancer: Could not update Brilliant flair.", error);
    notify("Could not update Brilliant flair. Please try again.", true);
  } finally {
    brilliantFlairButton.disabled = false;
  }
});
settingsFileInput.addEventListener("change", async () => {
  const file = settingsFileInput.files?.[0];
  settingsFileInput.value = "";
  if (!file) return;

  setBackupButtonsDisabled(true);
  let imported = false;
  try {
    if (file.size > SETTINGS_BACKUP_MAX_BYTES) throw new Error("Settings files must be 1 MB or smaller.");
    const settings = parseSettingsBackup(await file.text());
    if (!(await confirmLimitLoosening({ enabled: settings.dailyGameLimitEnabled, limit: settings.dailyGameLimit }))) {
      notify("Import cancelled. Your settings and daily limit were left unchanged.");
      return;
    }
    await chrome.storage.local.set(settings);
    imported = true;
    await loadAll({ includeNames: false });
    notify("Settings imported and applied.");
  } catch (error) {
    console.error("ChessEnhancer: Could not import settings.", error);
    notify(imported
      ? "Settings were imported, but the menu could not refresh."
      : error instanceof Error ? error.message : "Could not import settings. Please try again.", true);
  } finally {
    setBackupButtonsDisabled(false);
  }
});

// Several keys often change together (or in quick succession); reload the form once.
// While the menu is closed nothing visible depends on these keys; setOpen(true) reloads everything.
let reloadTimer;
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !isOpen) return;
  const relevant = ["zen", "tier", "flairCatalog", "extras", "look", "zenPresets", "colorPresets", "rankHistory", BRILLIANT_FLAIR_KEY, ...DAILY_LIMIT_KEYS];
  if (!relevant.some((key) => changes[key])) return;
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    if (!isOpen) return;
    loadAll().catch(() => notify("Could not update settings.", true));
  }, 60);
});

/* ---------- Open, close, and launchers ---------- */

function launchers() {
  const sidebarButton = document.querySelector(`#${SIDEBAR_ITEM_ID} button`);
  return [sidebarButton, fab].filter(Boolean);
}

function visibleLauncher() {
  return launchers().find((button) => button.getClientRects().length > 0);
}

function setOpen(open) {
  isOpen = open;
  rootEl.classList.toggle("open", open);
  drawer.inert = !open;
  for (const button of launchers()) button.setAttribute("aria-expanded", String(open));
  if (open) {
    loadAll().catch(() => notify("Could not load settings.", true));
    detectPlayers();
    const selected = $('[data-tab][aria-selected="true"]');
    (selected || $("[data-tab]")).focus({ preventScroll: true });
  } else if (shadow.activeElement && drawer.contains(shadow.activeElement)) {
    visibleLauncher()?.focus({ preventScroll: true });
  }
}

const toggle = () => setOpen(!isOpen);

host.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isOpen) {
    setOpen(false);
    event.stopPropagation();
    return;
  }
  // Prevent chess.com keyboard shortcuts from firing while typing in the menu.
  event.stopPropagation();
});
host.addEventListener("keyup", (event) => event.stopPropagation());
host.addEventListener("keypress", (event) => event.stopPropagation());
$("#close").addEventListener("click", () => setOpen(false));
fab.addEventListener("click", toggle);

function createSidebarItem() {
  const item = document.createElement("div");
  item.id = SIDEBAR_ITEM_ID;
  item.dataset.pin = "enhancer";
  item.innerHTML = `<div class="sidebar-link-desktop-wrapper sidebar-mobile-hidden" data-interaction="enhancer">
    <button type="button" class="cc-button-component cc-button-ghost cc-bg-ghost cc-button-medium sidebar-link" aria-haspopup="dialog" aria-expanded="${isOpen}">
      ${icon(ICONS.brand, 24).replace("<svg ", '<svg class="cc-icon-img cc-icon-size-24 cc-button-icon sidebar-link-icon" ')}
      <span class="sidebar-link-text cc-text-large-bold">Enhancer</span>
    </button>
  </div>`;
  item.querySelector("button").addEventListener("click", toggle);
  return item;
}

function syncLauncher() {
  const mount = document.querySelector(SIDEBAR_MOUNT_SELECTOR);
  let item = document.getElementById(SIDEBAR_ITEM_ID);
  if (mount && (!item || item.parentElement !== mount)) {
    item?.remove();
    item = createSidebarItem();
    mount.append(item);
  }
  const sidebarVisible = Boolean(item && item.querySelector("button").getClientRects().length > 0);
  fab.hidden = sidebarVisible;
}

let syncTimer;
const scheduleSync = () => {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncLauncher, 200);
};
const sidebarItemSelector = `#${SIDEBAR_ITEM_ID}`;
// Only structural changes near the sidebar can move or remove our launcher.
function sidebarMayHaveChanged(records) {
  const touchesSidebar = (node) => node instanceof Element
    && (node.matches(SIDEBAR_MOUNT_SELECTOR) || node.matches(sidebarItemSelector)
      || node.querySelector(SIDEBAR_MOUNT_SELECTOR) !== null || node.querySelector(sidebarItemSelector) !== null);
  return records.some((record) => record.type === "childList"
    && (record.target.closest?.(SIDEBAR_MOUNT_SELECTOR)
      || [...record.addedNodes, ...record.removedNodes].some(touchesSidebar)));
}
// Player-setting availability only depends on structural changes; check at most every 250 ms.
let availabilityTimer;
const onPageChange = (records) => {
  if (sidebarMayHaveChanged(records)) scheduleSync();
  if (availabilityTimer || !records.some((record) => record.type === "childList")) return;
  availabilityTimer = setTimeout(() => {
    availabilityTimer = undefined;
    syncPlayerSettingsAvailability();
  }, 250);
};
if (window.__chessEnhancerApi?.onDomChange) {
  window.__chessEnhancerApi.onDomChange(onPageChange);
} else {
  new MutationObserver(onPageChange).observe(document.body, { childList: true, subtree: true });
}
window.addEventListener("resize", scheduleSync);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "TOGGLE_MENU") return;
  toggle();
  sendResponse({ open: isOpen });
});

selectTab("overview");
drawer.inert = true;
syncLauncher();
syncPlayerSettingsAvailability();
loadAll().catch(() => notify("Could not load settings.", true));
})();
