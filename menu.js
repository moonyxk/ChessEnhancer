(() => {
if (window.__chessEnhancerMenuLoaded) return;
window.__chessEnhancerMenuLoaded = true;

const HOST_ID = "chess-enhancer-menu";
const SIDEBAR_ITEM_ID = "ce-sidebar-item";
const SIDEBAR_MOUNT_SELECTOR = "#favorited-tabs, .sidebar-pinned-tabs-wrapper";
const DAILY_LIMIT_KEYS = ["dailyGameLimit", "dailyGameLimitEnabled", "dailyGameDate", "dailyGamesToday"];
const DAILY_LIMIT_DEFAULT = 3;
const DEFAULT_NOTE = "Nur in deiner Ansicht · lokal in diesem Browser gespeichert";
const EXTRAS_DEFAULTS = {
  lifetimeScore: false,
  arrows: false,
  timeWarning: false,
  timeWarningFullGame: false,
  timeWarningBeep: false,
  lichessReview: false,
  hideClutter: false,
  friendsScore: false,
  quickButtons: false,
  sessionMode: false
};
const TOGGLE_MENU_EVENT = "chess-enhancer-toggle-menu";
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
const SCOPE_OPTIONS = [["off", "Aus"], ["opponent", "Gegner"], ["own", "Ich"], ["both", "Beide"]];
const HIDE_ROWS = [
  ["rating", "Elo als „?“"],
  ["avatar", "Profilbild"],
  ["flag", "Länderflagge"],
  ["title", "Titel (GM, IM …)"],
  ["flair", "Flair / Abzeichen"],
  ["captured", "Geschlagene Figuren"]
];
const COUNTRY_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";
const COUNTRY_LABELS = new Intl.DisplayNames(["de"], { type: "region" });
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

.actions {
  position: sticky;
  bottom: 0;
  margin: 14px -16px 0;
  padding: 12px 16px 16px;
  border-top: 1px solid var(--line);
  background: var(--bg);
}

.counter { display: flex; align-items: baseline; gap: 8px; }
.counter b { font-size: 34px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1; }
.counter span { color: var(--muted); font-size: 13px; }
.note { margin-top: 10px; color: var(--muted); font-size: 12px; }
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
const extraRow = (key, title, description, sub = false) => `<label class="switch-row${sub ? " sub" : ""}"><span>${title}<span>${description}</span></span>${switchHtml(`data-extra="${key}"`, title)}</label>`;
const playerCard = (prefix, index, placeholder) => `
  <section class="card player" aria-label="Spieler ${index}">
    <h3 class="card-title">Spieler ${index}</h3>
    <input type="hidden" name="${prefix}-username">
    <label class="field"><span>Anzeigename<em>nur für dich</em></span><input name="${prefix}-name" autocomplete="off" placeholder="${placeholder}"></label>
    <label class="switch-row"><span>Titel anzeigen<span>z. B. GM, IM oder WGM</span></span>${switchHtml(`name="${prefix}-showTitle"`, `Titel für Spieler ${index} anzeigen`)}</label>
    <label class="field"><span>Vorgefertigter Titel</span><select name="${prefix}-titlePreset"><option value="custom">Eigener Titel …</option>${TITLE_PRESETS.map((title) => `<option value="${title}">${title}</option>`).join("")}</select></label>
    <label class="field"><span>Eigener Titel</span><input name="${prefix}-title" autocomplete="off" placeholder="z. B. CM oder Ehrentitel"></label>
    <label class="field"><span>Elo überschreiben</span><input name="${prefix}-rating" autocomplete="off" inputmode="numeric" placeholder="Unverändert"></label>
    <label class="field"><span>Länderflagge</span><select name="${prefix}-country"><option value="">Unverändert</option>${COUNTRY_OPTIONS.map(([code, label]) => `<option value="${code}">${label}</option>`).join("")}</select></label>
    <button class="btn secondary block" type="button" data-flair-editor="${prefix}">Flair-Editor</button>
    <div class="flair-editor" data-flair-panel="${prefix}" hidden>
      <p class="note" data-flair-hint="${prefix}"></p>
      <div class="flair-list" data-flair-list="${prefix}"></div>
    </div>
    <button class="btn secondary block" type="button" data-reset-player="${prefix}">Zurücksetzen</button>
  </section>`;

const TEMPLATE = `
<div class="root">
  <button class="fab" id="fab" type="button" aria-label="ChessEnhancer-Menü öffnen" aria-haspopup="dialog" aria-expanded="false" hidden>${icon(ICONS.brand, 22)}</button>
  <aside class="drawer" id="drawer" role="dialog" aria-modal="false" aria-label="ChessEnhancer">
    <header class="head">
      <span class="brand" aria-hidden="true">${icon(ICONS.brand, 22)}</span>
      <div class="head-copy"><h2>ChessEnhancer</h2><p>Deine Ansicht von chess.com</p></div>
      <button class="icon-button" id="close" type="button" aria-label="Menü schließen">${icon(ICONS.close, 18)}</button>
    </header>
    <nav class="tabs" role="tablist" aria-label="Bereiche">
      <button class="tab" id="tab-overview" type="button" role="tab" aria-controls="panel-overview" data-tab="overview">${icon(ICONS.overview, 16)}Übersicht</button>
      <button class="tab" id="tab-names" type="button" role="tab" aria-controls="panel-names" data-tab="names">${icon(ICONS.names, 16)}User</button>
      <button class="tab" id="tab-zen" type="button" role="tab" aria-controls="panel-zen" data-tab="zen">${icon(ICONS.zen, 16)}ZEN</button>
      <button class="tab" id="tab-game" type="button" role="tab" aria-controls="panel-game" data-tab="game">${icon(ICONS.game, 16)}Partie</button>
      <button class="tab" id="tab-comfort" type="button" role="tab" aria-controls="panel-comfort" data-tab="comfort">${icon(ICONS.comfort, 16)}Komfort</button>
      <button class="tab" id="tab-limit" type="button" role="tab" aria-controls="panel-limit" data-tab="limit">${icon(ICONS.limit, 16)}Limit</button>
    </nav>

    <div class="body">
      <section class="panel" id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" data-panel="overview">
        <p class="lead">Schalte Funktionen direkt ein oder aus. Änderungen gelten sofort auf dieser Seite.</p>
        <div class="stack">
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.zen)}</span>
              <div class="feature-copy"><h3>ZEN-Modus</h3><p>Anonymisiert die Partie und blendet Ablenkungen aus.</p></div>
              ${switchHtml('id="quick-zen"', "ZEN-Modus")}
            </div>
            <div class="feature-foot">
              <span class="summary" id="zen-summary"></span>
              <button class="link" type="button" data-goto="zen">Anpassen${icon(ICONS.chevron, 14)}</button>
            </div>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.tier)}</span>
              <div class="feature-copy"><h3>Tier / Rang</h3><p>Zeigt eine Stufe statt der Elo-Zahl.</p></div>
              ${switchHtml('id="quick-tier"', "Tier-Anzeige")}
            </div>
            <div class="feature-foot"><span class="summary">Beispiel: 1500 → <strong>👑 Champion II</strong></span></div>
            <details class="more">
              <summary>So funktioniert Tier</summary>
              <p>Ersetzt Elo-Zahlen in Partien, auf Profilen, Statistik-Seiten und im Spielarchiv. Wertungsänderungen und Verlaufsdiagramme werden ausgeblendet. Die Stufen beruhen auf der Wertungsverteilung (Juli 2026) und dem Zeitmodus.</p>
            </details>
          </article>
          <article class="card">
            <div class="feature-head">
              <span class="feature-icon">${icon(ICONS.limit)}</span>
              <div class="feature-copy"><h3>Tägliches Spiellimit</h3><p>Begrenzt gestartete Partien pro Tag.</p></div>
              ${switchHtml('id="quick-limit"', "Tägliches Spiellimit")}
            </div>
            <div class="meter" id="quick-meter" role="progressbar" aria-label="Partien heute" aria-valuemin="0"><span></span></div>
            <div class="feature-foot">
              <span class="summary" id="limit-summary"></span>
              <button class="link" type="button" data-goto="limit">Anpassen${icon(ICONS.chevron, 14)}</button>
            </div>
          </article>
        </div>
      </section>

      <section class="panel has-actions" id="panel-names" role="tabpanel" aria-labelledby="tab-names" data-panel="names" hidden>
        <p class="lead">User werden automatisch erkannt. Ändere nur die Anzeige in deiner Ansicht: Name, Titel und Elo.</p>
        <button class="btn secondary block" id="detect" type="button">${icon(ICONS.detect, 16)}User dieser Partie erkennen</button>
        <p class="hint" id="names-hint" role="status" aria-live="polite"></p>
        <form id="names-form" class="stack" style="margin-top: 14px" novalidate>
          ${playerCard("one", 1, "z. B. Hikaru")}
          ${playerCard("two", 2, "z. B. MagnusCarlsen")}
          <div class="actions"><button class="btn primary block" type="submit">Änderungen speichern</button></div>
        </form>
      </section>

      <section class="panel" id="panel-zen" role="tabpanel" aria-labelledby="tab-zen" data-panel="zen" hidden>
        <p class="lead">„Ich“ ist der Spieler unten am Brett, „Gegner“ der oben. Änderungen werden sofort gespeichert.</p>
        <form id="zen-form" class="stack">
          <div class="card master">
            <span><strong>ZEN-Modus aktiv</strong><span>Schaltet alle Optionen gleichzeitig ein oder aus.</span></span>
            ${switchHtml('name="enabled"', "ZEN-Modus aktiv")}
          </div>
          <div class="stack options" id="zen-options" data-enabled="true">
            <section class="card">
              <h3 class="card-title">Namen ersetzen</h3>
              ${scopeRow("name", "Wer bekommt einen Ersatznamen?")}
              <div class="fields">
                <label class="field"><span>Für Gegner</span><input name="nameOpponent" autocomplete="off" placeholder="Player1"></label>
                <label class="field"><span>Für mich</span><input name="nameOwn" autocomplete="off" placeholder="Player2"></label>
              </div>
            </section>
            <section class="card">
              <h3 class="card-title">Verbergen</h3>
              ${HIDE_ROWS.map(([name, label]) => scopeRow(name, label)).join("")}
              <label class="switch-row"><span>Uhren ausblenden<span>Die Zeit läuft weiter.</span></span>${switchHtml('name="clock"', "Uhren ausblenden")}</label>
            </section>
            <button class="btn secondary block" id="zen-preset" type="button">Alles beim Gegner verbergen</button>
          </div>
        </form>
        <section class="card" style="margin-top: 12px">
          <h3 class="card-title">Ablenkungen</h3>
          ${extraRow("hideClutter", "Seite aufräumen", "Blendet Werbung, Coach-Sprechblasen und Upgrade-Hinweise nach Partien aus.")}
        </section>
      </section>

      <section class="panel" id="panel-game" role="tabpanel" aria-labelledby="tab-game" data-panel="game" hidden>
        <p class="lead">Zusätze für laufende Partien. Änderungen gelten sofort auf der Partie-Seite.</p>
        <div class="stack">
          <section class="card">
            <h3 class="card-title">Gegner</h3>
            ${extraRow("lifetimeScore", "Lifetime Score", "Zeigt deine Gesamtbilanz gegen den Gegner (Siege / Remis / Niederlagen). Ein Klick öffnet das Archiv.")}
          </section>
          <section class="card">
            <h3 class="card-title">Brett</h3>
            ${extraRow("arrows", "Farbige, nummerierte Pfeile", "Gezeichnete Pfeile wechseln paarweise die Farbe und zeigen ihre Reihenfolge.")}
          </section>
          <section class="card">
            <h3 class="card-title">Zeit</h3>
            ${extraRow("timeWarning", "Visuelle Zeitwarnung", "Unter 10 Sekunden blinkt der Brettrand rot, danach bleibt er rot (Rückstand) oder grün (Vorsprung).")}
            ${extraRow("timeWarningFullGame", "Für die ganze Partie", "Zeigt den Zeitvergleich dauerhaft statt erst unter 10 Sekunden.", true)}
            ${extraRow("timeWarningBeep", "Lauter Low-Time-Alarm", "Ersetzt den 10-Sekunden-Ton durch einen lauteren Alarm.")}
          </section>
        </div>
      </section>

      <section class="panel" id="panel-comfort" role="tabpanel" aria-labelledby="tab-comfort" data-panel="comfort" hidden>
        <p class="lead">Kleine Helfer rund um Partien und Seiten von chess.com.</p>
        <div class="stack">
          <section class="card">
            <h3 class="card-title">Schnellzugriff</h3>
            ${extraRow("quickButtons", "Quick-Buttons", "Dezente Buttons oben rechts für Menü, Session-Modus und Picture-in-Picture (Partie in einem Mini-Fenster).")}
          </section>
          <section class="card">
            <h3 class="card-title">Analyse</h3>
            ${extraRow("lichessReview", "Lichess-Review-Button", "Fügt unter „Game Review“ einen Button hinzu, der die Partie bei Lichess importiert und dort öffnet. Dabei wird das PGN der Partie an lichess.org gesendet.")}
          </section>
          <section class="card">
            <h3 class="card-title">Freunde</h3>
            ${extraRow("friendsScore", "Eigene Wertung in Top Friends", "Fügt deine Wertung in die „Top Friends“-Ranglisten der Freunde-Seite ein.")}
          </section>
        </div>
      </section>

      <section class="panel has-actions" id="panel-limit" role="tabpanel" aria-labelledby="tab-limit" data-panel="limit" hidden>
        <p class="lead">ChessEnhancer zählt Klicks auf „Neue Partie“ und blockiert weitere Startmöglichkeiten, sobald das Limit erreicht ist.</p>
        <section class="card" style="margin-bottom: 12px">
          <h3 class="card-title">Session-Modus</h3>
          ${extraRow("sessionMode", "Session-Modus", "Spielt automatisch eine festgelegte Anzahl Partien, Minuten oder bis zu einer Niederlage und zeigt danach eine Auswertung (Panel unten rechts auf der Partie-Seite).")}
        </section>
        <form id="limit-form" class="stack" novalidate>
          <section class="card">
            <h3 class="card-title">Partien heute</h3>
            <div class="counter"><b id="limit-now">0</b><span id="limit-of">von 3 Partien</span></div>
            <div class="meter" id="limit-meter" role="progressbar" aria-label="Partien heute" aria-valuemin="0"><span></span></div>
            <p class="note" id="limit-note" aria-live="polite"></p>
          </section>
          <section class="card">
            <div class="master">
              <span><strong>Spiellimit aktiv</strong><span>Ausgeschaltet wird nur gezählt.</span></span>
              ${switchHtml('name="enabled"', "Spiellimit aktiv")}
            </div>
          </section>
          <section class="card">
            <h3 class="card-title">Partien pro Tag<small>ab 0, ohne Höchstgrenze</small></h3>
            <div class="stepper">
              <button class="btn" id="limit-minus" type="button" aria-label="Limit verringern">${icon(ICONS.minus, 16)}</button>
              <input name="limit" type="number" min="0" step="1" inputmode="numeric" aria-label="Partien pro Tag">
              <button class="btn" id="limit-plus" type="button" aria-label="Limit erhöhen">${icon(ICONS.plus, 16)}</button>
            </div>
          </section>
          <div class="actions"><button class="btn primary block" type="submit">Limit speichern</button></div>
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

let isOpen = false;
let noticeTimer;
let zenTimer;
let namesDirty = false;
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

function selectTab(name, focus = false) {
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
    ? `<strong>Aktiv</strong> · ${count} von ${ZEN_SCOPE_FIELDS.length + 1} Optionen`
    : "Ausgeschaltet";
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
  try {
    const zen = readZen();
    await chrome.storage.local.set({ zen });
    renderZenSummary(zen);
    notify("ZEN gespeichert und angewendet.");
  } catch (error) {
    notify("ZEN konnte nicht gespeichert werden. Bitte erneut versuchen.", true);
  }
}

zenForm.addEventListener("input", () => {
  quickZen.checked = zenForm.elements.namedItem("enabled").checked;
  renderZenSummary(readZen());
  clearTimeout(zenTimer);
  zenTimer = setTimeout(saveZen, 250);
});
zenForm.addEventListener("submit", (event) => event.preventDefault());
quickZen.addEventListener("change", () => {
  zenForm.elements.namedItem("enabled").checked = quickZen.checked;
  saveZen();
});
$("#zen-preset").addEventListener("click", () => {
  const preset = { ...readZen(), enabled: true };
  for (const field of ZEN_SCOPE_FIELDS) preset[field] = "opponent";
  populateZen(preset);
  saveZen();
});

/* ---------- Tier ---------- */

quickTier.addEventListener("change", async () => {
  const enabled = quickTier.checked;
  try {
    await chrome.storage.local.set({ tier: { enabled } });
    notify(enabled ? "Tier-Anzeige aktiviert." : "Tier-Anzeige ausgeschaltet.");
  } catch (error) {
    quickTier.checked = !enabled;
    notify("Tier-Anzeige konnte nicht geändert werden.", true);
  }
});

/* ---------- Spiellimit ---------- */

function normalizeLimit(saved) {
  const today = localDateKey();
  return {
    enabled: saved.dailyGameLimitEnabled !== false,
    limit: Number.isInteger(saved.dailyGameLimit) && saved.dailyGameLimit >= 0 ? saved.dailyGameLimit : DAILY_LIMIT_DEFAULT,
    gamesToday: saved.dailyGameDate === today && Number.isInteger(saved.dailyGamesToday) ? Math.max(0, saved.dailyGamesToday) : 0
  };
}

function setMeter(meter, { enabled, limit, gamesToday }) {
  const full = enabled && gamesToday >= limit;
  const ratio = limit === 0 ? 1 : Math.min(1, gamesToday / limit);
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
  $("#limit-of").textContent = `von ${limit} ${limit === 1 ? "Partie" : "Partien"}`;
  $("#limit-note").textContent = !enabled
    ? "Das Spiellimit ist ausgeschaltet."
    : remaining <= 0
      ? "Tageslimit erreicht. Morgen kannst du wieder neue Partien starten."
      : `Du kannst heute noch ${remaining} ${remaining === 1 ? "Partie" : "Partien"} starten.`;
  $("#limit-summary").innerHTML = `<strong>${gamesToday} von ${limit}</strong> Partien heute${enabled ? "" : " · aus"}`;
  setMeter($("#limit-meter"), state);
  setMeter($("#quick-meter"), state);
  quickLimit.checked = enabled;
  limitSwitch.checked = enabled;
  if (syncField) limitField.value = String(limit);
}

async function updateLimitEnabled(enabled, control) {
  try {
    await chrome.storage.local.set({ dailyGameLimitEnabled: enabled });
    renderLimit({ ...limitState, enabled }, { syncField: false });
    notify(enabled ? "Spiellimit aktiviert." : "Spiellimit ausgeschaltet.");
  } catch (error) {
    control.checked = !enabled;
    notify("Spiellimit konnte nicht geändert werden.", true);
  }
}

quickLimit.addEventListener("change", () => updateLimitEnabled(quickLimit.checked, quickLimit));
limitSwitch.addEventListener("change", () => updateLimitEnabled(limitSwitch.checked, limitSwitch));

function stepLimit(delta) {
  const current = Number(limitField.value);
  const base = Number.isInteger(current) && current >= 0 ? current : limitState.limit;
  limitField.value = String(Math.max(0, base + delta));
}
$("#limit-minus").addEventListener("click", () => stepLimit(-1));
$("#limit-plus").addEventListener("click", () => stepLimit(1));

limitForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const limit = Number(limitField.value);
  if (!limitField.value.trim() || !Number.isInteger(limit) || limit < 0) {
    notify("Gib eine ganze Zahl ab 0 ein.", true);
    limitField.focus();
    return;
  }

  const button = limitForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const today = localDateKey();
    const saved = await chrome.storage.local.get(DAILY_LIMIT_KEYS);
    const { gamesToday } = normalizeLimit(saved);
    const enabled = limitSwitch.checked;
    await chrome.storage.local.set({
      dailyGameLimit: limit,
      dailyGameLimitEnabled: enabled,
      dailyGameDate: today,
      dailyGamesToday: gamesToday
    });
    renderLimit({ enabled, limit, gamesToday });
    notify(enabled ? "Limit gespeichert und angewendet." : "Limit gespeichert (Spiellimit ist ausgeschaltet).");
  } catch (error) {
    notify("Limit konnte nicht gespeichert werden. Bitte erneut versuchen.", true);
  } finally {
    button.disabled = false;
  }
});

/* ---------- Namen ---------- */

function setHint(message, isError = false) {
  namesHint.textContent = message;
  namesHint.dataset.tone = isError ? "error" : "idle";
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
    hint.textContent = "Öffne im Chess.com-Konto Einstellungen > Profil, damit der Flair-Katalog eingelesen wird.";
    return;
  }
  hint.textContent = `${catalog.length} Flairs im Konto-Picker gefunden. Auswahl wird lokal für diesen User gespeichert.`;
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

// Die Seite ist maßgeblich: ein anderer Benutzername als gespeichert verwirft den alten Anzeigenamen.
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
  if (detecting) return;
  detecting = true;
  detectButton.disabled = true;
  setHint("Lese Spieler von chess.com …");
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
    // Flairs der erkannten Spieler in den Katalog übernehmen, sonst zeigt der Editor sie nicht an.
    const known = new Set(cachedFlairCatalog.map((item) => item.src));
    const found = players
      .flatMap((player) => (Array.isArray(player.flairs) ? player.flairs : []))
      .filter((item) => item && typeof item.src === "string" && !known.has(item.src))
      .map((item) => ({ src: item.src, label: item.label || "Chess.com-Flair" }));
    if (found.length) {
      cachedFlairCatalog = [...cachedFlairCatalog, ...found]
        .sort((a, b) => String(a.label).localeCompare(String(b.label)));
      await chrome.storage.local.set({ flairCatalog: cachedFlairCatalog });
    }
    setHint(players.length
      ? `${players.length} User erkannt. Passe die Anzeige an und speichere.`
      : "Keine Spieler gefunden. Öffne eine laufende oder beendete Partie.");
  } catch (error) {
    setHint("Seite konnte nicht gelesen werden. Lade chess.com neu.", true);
  } finally {
    detecting = false;
    detectButton.disabled = false;
  }
}

detectButton.addEventListener("click", detectPlayers);
namesForm.addEventListener("input", () => { namesDirty = true; });
namesForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const playerOne = readPlayer("one");
  const playerTwo = readPlayer("two");
  if (playerOne.username && playerOne.username.toLowerCase() === playerTwo.username.toLowerCase()) {
    notify("Bitte trage zwei unterschiedliche Benutzernamen ein.", true);
    return;
  }

  const button = namesForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await chrome.storage.local.set({ playerOne, playerTwo });
    namesDirty = false;
    notify("User-Anzeige gespeichert und angewendet.");
  } catch (error) {
    notify("Speichern fehlgeschlagen. Bitte erneut versuchen.", true);
  } finally {
    button.disabled = false;
  }
});

/* ---------- Zusatzfunktionen (extras.js) ---------- */

const extraInputs = $$("[data-extra]");
let extrasState = { ...EXTRAS_DEFAULTS };

function renderExtras(extras) {
  extrasState = { ...EXTRAS_DEFAULTS, ...extras };
  for (const input of extraInputs) input.checked = Boolean(extrasState[input.dataset.extra]);
  const fullGame = shadow.querySelector('[data-extra="timeWarningFullGame"]');
  fullGame.disabled = !extrasState.timeWarning;
}

for (const input of extraInputs) {
  input.addEventListener("change", async () => {
    const key = input.dataset.extra;
    try {
      const saved = await chrome.storage.local.get("extras");
      await chrome.storage.local.set({ extras: { ...EXTRAS_DEFAULTS, ...saved.extras, [key]: input.checked } });
      renderExtras({ ...extrasState, [key]: input.checked });
      notify(input.checked ? "Funktion aktiviert." : "Funktion ausgeschaltet.");
    } catch (error) {
      input.checked = !input.checked;
      notify("Einstellung konnte nicht gespeichert werden.", true);
    }
  });
}

/* ---------- Laden und Synchronisieren ---------- */

async function loadAll({ includeNames = true } = {}) {
  const saved = await chrome.storage.local.get(["playerOne", "playerTwo", "zen", "tier", "flairCatalog", "extras", ...DAILY_LIMIT_KEYS]);
  renderExtras(saved.extras);
  cachedFlairCatalog = Array.isArray(saved.flairCatalog) ? saved.flairCatalog : [];
  if (includeNames && !namesDirty) {
    populatePlayer("one", saved.playerOne);
    populatePlayer("two", saved.playerTwo);
  }
  // Während einer Speicher-Verzögerung oder aktiver Eingabe im ZEN-Formular nicht überschreiben.
  if (!zenTimer && !zenForm.contains(shadow.activeElement)) populateZen({ ...ZEN_DEFAULTS, ...saved.zen });
  quickTier.checked = Boolean(saved.tier?.enabled);
  const focusInLimit = shadow.activeElement === limitField;
  renderLimit(normalizeLimit(saved), { syncField: !focusInLimit });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  const relevant = ["playerOne", "playerTwo", "zen", "tier", "flairCatalog", "extras", ...DAILY_LIMIT_KEYS];
  if (relevant.some((key) => changes[key])) {
    loadAll().catch(() => notify("Einstellungen konnten nicht aktualisiert werden.", true));
  }
});

/* ---------- Öffnen, Schließen, Auslöser ---------- */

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
    loadAll().catch(() => notify("Einstellungen konnten nicht geladen werden.", true));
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
  // Tastenkürzel von chess.com sollen beim Tippen im Menü nicht auslösen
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
new MutationObserver(scheduleSync).observe(document.body, { childList: true, subtree: true });
window.addEventListener("resize", scheduleSync);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "TOGGLE_MENU") return;
  toggle();
  sendResponse({ open: isOpen });
});
document.addEventListener(TOGGLE_MENU_EVENT, toggle);

selectTab("overview");
drawer.inert = true;
syncLauncher();
loadAll().catch(() => notify("Einstellungen konnten nicht geladen werden.", true));
})();
