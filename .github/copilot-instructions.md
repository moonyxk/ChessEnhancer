# ChessEnhancer – Copilot instructions

Private Chrome extension (Manifest V3, plain JavaScript, no build step or package-manager dependencies; PixiJS is vendored locally for rank-up effects) that changes player names on chess.com **only in the local view**. UI text, comments, and the README are in English; write all new text in English as well.

## Build, test, lint

There is no build, test suite, or linter. Useful checks:
- Syntax-check all JavaScript files:
  ```sh
  node --check background.js
  node --check content.js
  node --check extras.js
  node --check main.js
  node --check menu.js
  node --check rank-icons.js
  node --check rank-up.js
  node --check rank-up-preview.js
  node --check pixi.min.js
  node --check pixi.unsafe-eval.min.js
  ```
  To check a single changed file, run `node --check <file.js>` (for example, `node --check content.js`).
- Manual test: load the extension from `chrome://extensions` (Developer mode → **Load unpacked**). After each file change, **reload the extension**, then reload the chess.com tab with `F5`.
- Test `content.js` logic without a browser using `jsdom` (install it temporarily outside the repo; mock `chrome.storage`/`chrome.runtime` and run `content.js` with `window.eval`). `menu.js` can also be tested with `jsdom`: use test HTML with a sidebar stub (`nav#sidebar-main-menu > #favorited-tabs`), mocked `chrome.storage`, and `window.__chessEnhancerApi` outside the repo; take screenshots with, for example, `puppeteer-core` and an installed Chrome browser. Do not add `node_modules` or `package.json` to the repo.

## Architecture

The extension's components communicate through `chrome.storage.local` and messages:

- `menu.js`: menu directly on chess.com (Shadow DOM, host `#chess-enhancer-menu`, styles stored as a string in the file). It is opened from the native **Enhancer** item in the Chess.com sidebar (`#favorited-tabs`, selector `SIDEBAR_MOUNT_SELECTOR`); if the sidebar is not visible, a floating button (`#fab`) appears. The panel has **Overview**, **Players**, **ZEN**, **Comfort**, and **Limit** sections. **Overview** directly toggles ZEN, tiers/ranks, the game limit, and Lifetime score; these switches reflect the settings in the detail sections. **Players** writes `{ playerOne, playerTwo }` (each `{ username, name, showTitle, title, rating, country, flairs? }`); titles can come from the preset list or custom text. Usernames are detected automatically from the page and cannot be edited manually. Flags and individual flairs are customized locally on player rows and detected profiles. `flairCatalog` is collected from images in the flair picker in Chess.com account settings and stored locally. **ZEN** automatically saves `zen` (`enabled`, scopes `off|opponent|own|both` for `name`, `rating`, `avatar`, `flag`, `title`, `flair`, `captured`, plus `nameOpponent`, `nameOwn`, `clock`); tiers save `tier` (`{ enabled }`, controlled only from Overview); **Limit** saves `dailyGameLimit`, `dailyGameLimitEnabled`, `dailyGameDate`, and `dailyGamesToday` in `chrome.storage.local`. The game limit is enabled by default, accepts values of 1 or more with no maximum, and can be disabled; stored values of 0 are treated as disabled. Tiers replace ratings with ranks in player rows, profiles, stats pages, and the game archive; profile overview cards show the rank and emblem when the rank and its rating change fit, with the change in parentheses in its positive/negative color and a minus sign for losses, otherwise they keep Elo and expose the rank through the native title tooltip, while Supreme Champion keeps its rating inline on other surfaces (`TIER_LIMITS` in `content.js`, percentile data from chessratinghq.com as of July 2026; update the source in the README and comment when the data changes). ZEN's `?` rating and a custom rating take precedence (`setRatingMask`/`applyTierPages`). Add new rating locations as selector constants and include them in `TIER_WATCH_SELECTOR`.
- `content.js`: injected on `chess.com` by the manifest (`document_idle`). Reads settings, replaces text in player rows, and reapplies them using `MutationObserver` and `storage.onChanged` when chess.com rerenders or settings change. The daily game limit counts clicks on recognized game-start options and disables or hides them when the limit is reached. Exposes `window.__chessEnhancerApi` (same isolated world): `getPageData` for `menu.js`, plus `isGameStartElement`/`countGameStart` so `extras.js` (Session mode) can count programmatic game starts toward the limit.
- `rank-icons.js`: generates one original SVG per rank (`window.__chessEnhancerRankIcons`: `parse`, `markup`, `dataUri`, `element`, `cssRules`). Keep it before `rank-up.js` in the manifest, reinjection list, and `rank-up-preview.html`. `content.js` shows icons via the `data-ce-rank-icon="<rank>"` attribute (CSS `::before`, so Vue-managed text is untouched); `rank-up.js` uses an inline SVG for the crest and the `--rank-icon` variable for labels. Rank labels are plain text (no emojis); new ranks need an entry in `rank-icons.js`.
- `rank-up.js`: shared Shadow DOM animation UI used by `content.js` and `rank-up-preview.html`. Keep it before `content.js` in the manifest and reinjection list; rank changes compare the local player's bottom-board rating with `.game-over-stat-card-rating .game-over-stat-card-value` in the game-over modal. Major and minor rank-ups use a decorative PixiJS layer; `background.js` injects `pixi.min.js` followed by the CSP polyfill `pixi.unsafe-eval.min.js` only when an animation appears on chess.com, while `rank-up-preview.html` loads both in that order before `rank-up.js`. Keep rank labels in the DOM and honor reduced-motion preferences. The full-screen (major) animation is timed from `MAJOR_IMPACT` (CSS delays use the same 900 ms) and has an optional WebAudio sound controlled by `extras.rankUpSound` (off by default; switch in the Tier / Rank card on Overview).
- `extras.js`: extra features (Lifetime score, Lichess review, Friends score, Session mode, Hide Page Clutter), controlled through `chrome.storage.local` `extras` (booleans) and `sessionConfig` (game, win, minute, or loss goals); menu sections **Overview**, **Comfort**, **ZEN**, and **Limit** (`data-extra` switches in `menu.js`). Style IDs `ce-x-<name>…` must not collide with element IDs.
- `main.js`: content script in `world: "MAIN"` (`document_start`); reads `wc-chess-board.game` and sends game state/PGN to `extras.js` using `postMessage`. It must be listed in `manifest.json` and in the reinjection logic in `background.js`.
- `background.js`: service worker; handles `LOAD_RANK_UP_PIXI` by injecting the local PixiJS bundle and CSP polyfill in order into the requesting chess.com frame, handles `IMPORT_LICHESS` (sends PGN to `lichess.org/api/import` only on click, with host permission), and opens `rank-up-preview.html`. The toolbar icon sends `TOGGLE_MENU` to the tab; if the scripts are missing (“Receiving end does not exist”), it injects `rank-up.js`, `content.js`, `extras.js`, `menu.js`, and `main.js` (in `world: "MAIN"`) using `chrome.scripting.executeScript`. On non-chess.com tabs, it opens chess.com.
- Communication: the menu and content script share `chrome.storage.local` and `storage.onChanged`; there is no popup.

## Conventions

- **Match by username:** `content.js` only replaces rows whose *original name* on the page matches the stored `username` (compared with `normalizeUsername`). The username is read from the page and cannot be edited in the menu; `name` is the local display name. When opened, the menu reads usernames from the page and discards old display customizations if a username changes.
- **Preserve original values:** Original text is stored in `data-ce-*` attributes (`ceOriginalName`, `ceDisplayedName`). Use `getOriginalUsername` rather than reading `textContent` directly, or the replaced name may be mistaken for the original.
- **Selectors:** Player rows use `.player-row-component`; usernames use `[data-test-element="user-tagline-username"]` or `.cc-user-username-component` (also applies to bot games under `/play/computer`). Keep new selectors centralized as constants near the start of `content.js`.
- **Idempotence:** `applySettings` runs frequently (observer, debounced by 100 ms) and must only change the DOM when the value differs, or observer loops may occur.
- `content.js` is wrapped in an IIFE with the `window.__chessEnhancerLoaded` guard because it may be injected more than once.
- **New menu sections:** Add a tab button with `data-tab="x"` inside `.tabs` and a panel with `data-panel="x"` in the `menu.js` template; `selectTab` handles switching. Add styles to the `STYLES` string (Shadow DOM; colors are CSS variables in `.root`).
- `content.js` still contains flair logic that is not accessible from the menu. Update the README and menu if that feature is removed or re-enabled.
- Keep permissions minimal (`storage`, `scripting`, chess.com host access); never send data to a server.
- **Versioning:** `version` in `manifest.json` always uses `major.semi-major.small` (Chrome-compatible: digits and periods only). Increment it appropriately in the same change as each extension change: new feature/tab/major expansion → increment `semi-major` and reset `small` to 0; bug fix/minor adjustment → increment `small`. Change `major` only after the user explicitly confirms; never change it independently, including for an incompatible storage format (ask first).
