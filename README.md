# ChessEnhancer

A private Chrome extension for locally customizing how two players appear on chess.com. In the **Players** section, you can temporarily change both players' display names, titles, ratings, country flags, and flairs on a game or analysis board. These per-player changes are not saved and do not affect profiles or overview pages. You can also use **ZEN mode**, replace ratings with **tiers**, see animated rank-ups, set a daily **game limit**, and display the **Lifetime score**. All changes are visible only in your browser. Everything is controlled through a **menu on chess.com**: the **Enhancer** item in the left sidebar opens a panel on the right with **Overview**, **Players**, **ZEN**, **Comfort**, and **Limit** sections. From **Overview**, you can toggle ZEN, tiers/ranks, the game limit, and Lifetime score directly. No data is written back to chess.com.

The **Settings backup** at the bottom of **Overview** exports and imports saved preferences, presets, and the flair catalog as a local JSON file. Daily counts, rank history, Lifetime-score records, caches, and temporary player settings are excluded.

The Brilliant icon beside **Export settings** and **Import settings** toggles a local override that replaces your own displayed flair with `assets/brilliant.png` across chess.com. It stays active until turned off and is included in settings backups; it does not change your Chess.com profile.

## Install locally

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this project folder.
4. Open chess.com and click **Enhancer** in the sidebar (or the ChessEnhancer icon in the browser toolbar). If the sidebar is not visible, for example in a narrow window, a button appears at the right edge of the window instead. Press `Esc` or click the close button to close the menu. Clicking the toolbar icon on another page opens chess.com.
5. Open the **Players** section on a game or analysis board and click **Detect players on this page**. Usernames are read from the current page and cannot be edited manually.
6. Set each player's **display name**, title, rating, and/or country flag, then click **Apply temporarily**. Titles can be selected from a preset list (GM, IM, FM, CM, WGM, WIM, WFM, WCM, NM, and WNM) or entered as custom text. Hovering over a title shows its full name (for example, Grandmaster); for the top player, the tooltip appears below the title. **Reset** clears that player's customizations for the current page. An empty display name or rating leaves the value shown on the page unchanged. Use the **Flair editor** to select individual flairs; selections apply only to the current game or analysis. Names, titles, and other per-player choices are kept in memory only and cleared when you leave the game/analysis page or reload the page.
7. The flair catalog is collected from the images Chess.com provides in the flair picker under **Settings > Profile** and stored locally; individual flair selections are not saved. Open that page once while the extension is enabled to make the catalog available. No flair catalog is downloaded from a server.

After changing extension files, reload the extension at `chrome://extensions`. Any open chess.com tabs must also be reloaded.

PixiJS rank-up effects use a local PixiJS 8.22.0 bundle (`pixi.min.js`) and its CSP-safe polyfill (`pixi.unsafe-eval.min.js`). Chess.com pages load both on demand, in order, when a rank-up animation appears; the preview page loads the same files before `rank-up.js`. The extension keeps its strict CSP and loads no remote assets; PixiJS's MIT license is included in `pixi.LICENSE`.

## ZEN mode

In **ZEN**, you can anonymize and declutter a game. “Me” is the player at the bottom of the board; “Opponent” is at the top. Each option can apply to no one (**Off**), the **Opponent**, **Me**, or **Both**. Changes are saved and applied immediately.

- **Replace names**: for example, replace the opponent with `Player1` and yourself with `Player2` (both names can be changed). ZEN names take precedence over display names in the **Players** tab.
- **Rating as `?`**: replaces the rating number, for example `(1500)` → `(?)`.
- **Hide or replace**: profile pictures are replaced with a bundled local avatar; country flags, titles (GM, IM, etc.), flair/badges, and captured pieces are hidden.
- **Hide clocks**: hides the clocks while time continues to run.
- **Presets**: apply **Hide opponent**, **Anonymous**, or **No pressure** with one click (this also turns ZEN on), or save the current setup under your own name (up to 8, stored locally).
- Use **ZEN mode enabled** to turn all ZEN options on or off at once.
- **Shortcuts**: `Alt+Shift+E` opens or closes the menu and `Alt+Shift+Z` toggles ZEN. Change them at `chrome://extensions/shortcuts`.

## Comfort options

The **Comfort** tab offers local page cleanup and convenience switches (all stored locally):

- **Look**: choose between the **Chess.com** and **Lichess.org** designs independently for board arrows (straight round-capped arrows) and right-click square markings (hollow square rings; on analysis and game-review pages, the native Chess.com design and colors are kept) as well as for move and premove square highlights (olive last-move, dark-green selected-square, and dark-blue premove highlights), select a **Sound pack** (**Chess.com default** or 8 bundled **Lichess.org** sound packs: Standard, Futuristic, Lisp, NES, Piano, Robot, SFX, and Woodland), customize the colors of default right-click arrows and square highlights (with built-in **Chess.com** / **Lichess.org** presets and up to 8 saved custom color presets), preview arrows and square markings live while holding right-click, snap right-click arrows to valid moves (with selectable **Snap mode**: *Queen lines & knight jumps (Lichess)* or *Piece legal moves only* for the specific piece on the origin square), or show the drawing order (`1, 2, 3…`) on board arrows. The live-game connection indicator is always green for excellent, yellow for OK/good, and red for poor/offline; it has no toggle. These changes affect only your local view.
- **Coordinates**: larger labels, a coordinate on every square, and a faded variant.
- **Resign confirmation**: the Resign button turns red and asks “Really?” instead of the native popup; a second click resigns.
- **Page cleanup**: hide streams on the home page, suppress the “About me” hover card, hide the game chat or only its “Do not start a game unless …” warning, keep the normal cursor over pieces, and stretch the board to the full window height (collapsing the left navigation).
- **Connection**: add a “Click to Reload” button to the “refresh the page” alert, or reload automatically (at most once every 30 seconds).

## Tier display

In **Overview**, the **Tier / Rank** switch is off by default. When enabled, ratings are replaced by tiers, for example a Rapid rating of `(1500)` → `(Diamond II)`. On profile overview cards, the rank and its emblem replace the Elo when the rank and its rating change fit; the same-sized change follows in parentheses using Chess.com's positive/negative color, with a minus sign for losses. If the full display does not fit, the Elo stays visible and the rank is available in a tooltip. Elsewhere, the top rank also shows its rating beside it, for example `Supreme Champion · 2,950`. This applies to:

- player rows in games (including games against bots),
- finished-game ratings on `/game/live/…`,
- profiles (`/member/…`): overview cards show the rank and its colored rating change when they fit (otherwise the Elo remains visible); ratings in the profile's game archive show tiers,
- stats pages (`/stats/…`): current rating, “Highest Rating”, and “Best Win”,
- the game archive (`/games/archive/…`),
- Chess.com rating tables (`/ratings`), leaderboards (`/leaderboard/…`), member listings (`/members`), and the rating sections in Friends (`/friends`), plus player cards that expose a rating.

Tiers range from Bronze through Silver, Gold, Platinum, Diamond, Champion, and Legendary (each I–IV), followed by Legendary Champion, Mythical Champion, and Supreme Champion. Every rank has its own original SVG emblem (`rank-icons.js`): each tier family has a distinct emblem (hexagon, shield, winged shield, crossed swords, gemstone, crown medal, star), levels I–IV add progressively richer ornaments (ring, side gems, rays, crest gem), and the three champion titles have unique artwork. The icon is shown beside the rank name wherever ranks replace ratings and in the rank-up animations. The thresholds have been updated from the original (ChessTier, around 2021) and are based on the July 2026 rating distribution of active Chess.com players (percentiles from [chessratinghq.com](https://chessratinghq.com/methodology), CC BY 4.0): Bronze is the bottom quartile; Silver reaches 50%, Gold 75%, Platinum 90%, Diamond 97%, Champion 99%, and Legendary 99.9%. There are separate tables for Bullet, Blitz, and Rapid. Daily and Classical ratings use the Rapid table because separate thresholds are unavailable. The time control comes from the page, rating row, or game archive row (for example, “1 min”, “10 min”, or “3 days”).

At game over, an upward change in your own rating that crosses a tier threshold triggers a local animation, even when **Tier / Rank** display is off. Rank steps within one tier (for example, Diamond II → Diamond III) use a compact effect inside the game-over modal beside its rating; promotion into another tier (for example, Bronze IV → Silver I) uses a full-screen celebration. On `/game/live/…`, enabling **Tier / Rank** also replaces the modal's rating with the rank and hides its rating delta. Open **Preview** on the Tier / Rank card in **Overview** to try both animations. Rating data stays in the browser.

The full-screen promotion is a short cinematic sequence (about 6 seconds): a darkening heartbeat build-up while energy streams into the crest, a flash with screen shake and slow-motion burst at the impact, a chromatic shockwave, rotating god rays, a checkerboard light wave, shattering shards of the old rank, a crest slam with a rotating ornament ring, a letter-by-letter rank reveal, and drifting embers, confetti, and chess pieces. Smaller rank steps animate the rating field itself (about 2.7 seconds): the old rank slowly fills with white while shaking harder and harder, then pops into the new rank with a white ring and confetti. Rank labels remain HTML for accessibility, while the PixiJS canvas is decorative and respects reduced-motion settings. A rank drop (a lower rating that lands in a lower rank) plays a subtle effect of about 1.5 seconds in the same place: the old rank sinks and the new one settles in while the pill sighs, a tiny rain cloud drops rain onto it and a tear slips off, then a 😢 stays at the rating until the game-over modal closes (no particles or sound; reduced-motion shows only the 😢). An optional synthesized **Rank-up sound** (Web Audio, no audio files; off by default) can be enabled on the Tier / Rank card in **Overview**.

The ranges below show which rank each Chess.com rating (Elo) displays. Both ends of each shown range are included; the next rank starts at the next integer rating.

| Rank | Bullet | Blitz | Rapid |
|---|---:|---:|---:|
| Bronze I | Below 180 | Below 200 | Below 220 |
| Bronze II | 180–244 | 200–279 | 220–304 |
| Bronze III | 245–309 | 280–349 | 305–379 |
| Bronze IV | 310–369 | 350–414 | 380–439 |
| Silver I | 370–424 | 415–479 | 440–509 |
| Silver II | 425–484 | 480–544 | 510–569 |
| Silver III | 485–544 | 545–619 | 570–639 |
| Silver IV | 545–614 | 620–694 | 640–714 |
| Gold I | 615–694 | 695–769 | 715–784 |
| Gold II | 695–784 | 770–859 | 785–864 |
| Gold III | 785–899 | 860–954 | 865–949 |
| Gold IV | 900–1014 | 955–1069 | 950–1054 |
| Platinum I | 1015–1089 | 1070–1144 | 1055–1119 |
| Platinum II | 1090–1194 | 1145–1229 | 1120–1199 |
| Platinum III | 1195–1309 | 1230–1339 | 1200–1299 |
| Platinum IV | 1310–1444 | 1340–1474 | 1300–1429 |
| Diamond I | 1445–1509 | 1475–1539 | 1430–1494 |
| Diamond II | 1510–1594 | 1540–1629 | 1495–1569 |
| Diamond III | 1595–1709 | 1630–1724 | 1570–1664 |
| Diamond IV | 1710–1859 | 1725–1849 | 1665–1809 |
| Champion I | 1860–1919 | 1850–1899 | 1810–1859 |
| Champion II | 1920–1984 | 1900–1974 | 1860–1914 |
| Champion III | 1985–2074 | 1975–2054 | 1915–1994 |
| Champion IV | 2075–2174 | 2055–2184 | 1995–2064 |
| Legendary I | 2175–2274 | 2185–2299 | 2065–2114 |
| Legendary II | 2275–2434 | 2300–2399 | 2115–2189 |
| Legendary III | 2435–2549 | 2400–2574 | 2190–2284 |
| Legendary IV | 2550–2729 | 2575–2734 | 2285–2364 |
| Legendary Champion | 2730–2799 | 2735–2799 | 2365–2499 |
| Mythical Champion | 2800–2949 | 2800–2949 | 2500–2699 |
| Supreme Champion | 2,950+ | 2,950+ | 2,700+ |

Post-game and profile/archive rating-change deltas, plus rating-history charts on stats pages, are hidden. Standard player cards elsewhere are converted when Chess.com exposes both a username and rating. **ZEN** (“Rating as `?`”) and a custom rating take precedence over tier display. Pages only change where Chess.com exposes a numeric rating; for example, the Top Players directory currently has no rating value to replace. The idea comes from the ChessTier extension.

The **Rank history** list in the Tier / Rank card on **Overview** shows your last 30 rank changes (including drops) with time control and date. It is stored locally and can be cleared there.

## Daily game limit

In **Limit**, you can see how many games have been started today and set a limit of **1** or more (default: **3**, with no maximum). Use **Game limit enabled** to turn blocking on or off; once today's limit is reached, disabling or raising it (also via backup import) requires confirmation. When disabled, ChessEnhancer continues counting but does not block games. ChessEnhancer counts clicks on detected start options for new games, rematches, and quick games; games started automatically by **Session mode** are also counted, and Session mode stops when the limit is reached. Repeated clicks on the same option within 2 seconds count once. The counter is shared across all chess.com tabs in this browser. Once the active limit is reached, detected start buttons and quick-game links are greyed out and clicking them shows a notice instead of starting a game. The counter resets daily based on the browser's local date. The counter and limit are stored only in this browser's `chrome.storage.local`. A click on a start option is counted; ChessEnhancer does not verify that chess.com actually loaded the game. The toolbar icon shows a badge with the games left today (hidden while the limit is disabled; it refreshes whenever the counter changes and at local midnight), a short notice appears when one game is left and when the limit is reached, and the counter is also re-read right after local midnight on open pages.

## Extra features (Overview, Comfort, and Limit)

All switches are off by default and are stored in `chrome.storage.local` under `extras`.

- **Overview:** Lifetime score against your opponent, including Chess.com bots and Coach. Bot and Coach scores are saved locally per account; Coach is keyed by `/play/coach` or `/game/coach/...`, not the displayed character name.
- **Overview → Risk factor:** Reads your opponent's last 15 public games (Chess.com public API, host permission `https://api.chess.com/pub/player/*`) and shows a 0–100% risk badge after their flag and flair: 0–15% green, 16–70% yellow, 71–100% red. The heuristic uses very high accuracy (reviewed games), unusually even move times, wins against much higher-rated players, win rate, rating gain, and fair-play account closures. It is an estimate, not proof; with fewer than 5 games it shows `?`. Results are cached locally for 2 hours and not shown against bots or Coach.
- **Comfort:** Lichess review and your rating on the Friends page.
- **Limit → Session mode:** Set a goal in games, wins, minutes, or losses and view a summary.

Note: **Lichess review** sends the game's PGN to `lichess.org` only when you click the button (host permission: `https://lichess.org/api/import`). Lifetime score for human opponents and Friends score use Chess.com endpoints. Bot and Coach results are counted when a game ends while Lifetime Score is enabled and stored in this browser's `chrome.storage.local`; Coach is identified by `/play/coach` or `/game/coach/...` and never requires a user lookup. Earlier bot and Coach games are not imported. `main.js` runs in the page world and reads only the game state and PGN.

## Player display detection

On game and analysis boards (including games against bots), the extension matches players in `.player-row-component` and `.player-component` rows using `data-test-element="user-tagline-username"` (with `.cc-user-username-component` as a fallback). Placeholder names such as “Opponent” and “You” are ignored. Player display settings apply only to these game rows, never to profiles, profile overviews, or other pages. The selected player names, titles, ratings, flags, and flairs are never written to extension storage; they exist only in the current page's memory. The flair catalog is stored locally, but it is not associated with a player. Player search is not modified; tier display applies only where Chess.com exposes a numeric rating.

## Permissions and limitations

- `storage`: stores extension settings locally with `chrome.storage.local`; per-player display choices are not stored.
- `scripting` and chess.com host access: let the toolbar button start the scripts in an already-open chess.com tab when needed.
- `alarms`: refreshes the toolbar badge (games left today) at local midnight.

The extension does not send your settings to a server. If a chess.com tab was opened before the extension, the toolbar button injects the scripts automatically (or reload the tab). chess.com may change its page elements, which can prevent names from being detected on some pages. Other websites, including lichess.org and taketaketake, are not currently supported.
