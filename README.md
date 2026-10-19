# ChessEnhancer

A private Chrome extension for locally customizing how two players appear on chess.com. In the **Players** section, you can change both players' display names, titles, ratings, country flags, and flairs. You can also use **ZEN mode**, replace ratings with **tiers**, set a daily **game limit**, and display the **Lifetime score**. All changes are visible only in your browser. Everything is controlled through a **menu on chess.com**: the **Enhancer** item in the left sidebar opens a panel on the right with **Overview**, **Players**, **ZEN**, **Comfort**, and **Limit** sections. From **Overview**, you can toggle ZEN, tiers/ranks, the game limit, and Lifetime score directly. No data is written back to chess.com.

## Install locally

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this project folder.
4. Open chess.com and click **Enhancer** in the sidebar (or the ChessEnhancer icon in the browser toolbar). If the sidebar is not visible, for example in a narrow window, a button appears at the right edge of the window instead. Press `Esc` or click the close button to close the menu. Clicking the toolbar icon on another page opens chess.com.
5. When the menu opens, players in the current game are detected automatically. If a detected username differs from the saved one, its previous display customizations are discarded. Click **Detect players in this game** to run detection again.
6. In **Players**, set each player's **display name**, title, rating, and/or country flag, then click **Save changes**. Titles can be selected from a preset list (GM, IM, FM, CM, WGM, WIM, WFM, WCM, NM, and WNM) or entered as custom text. Hovering over a title shows its full name (for example, Grandmaster); for the top player, the tooltip appears below the title. **Reset** removes and immediately saves all customizations for that player. An empty display name or rating leaves the value shown on the page unchanged. Use the **Flair editor** to select individual flairs; selections are saved locally for that player and shown in games and on their profile.
7. The flair catalog is collected from the images Chess.com provides in the flair picker under **Settings > Profile**. Open that page once while the extension is enabled to make the catalog available. No flair catalog is downloaded from a server.

After changing extension files, reload the extension at `chrome://extensions`. Any open chess.com tabs must also be reloaded.

## ZEN mode

In **ZEN**, you can anonymize and declutter a game. “Me” is the player at the bottom of the board; “Opponent” is at the top. Each option can apply to no one (**Off**), the **Opponent**, **Me**, or **Both**. Changes are saved and applied immediately.

- **Replace names**: for example, replace the opponent with `Player1` and yourself with `Player2` (both names can be changed). ZEN names take precedence over display names in the **Players** tab.
- **Rating as `?`**: replaces the rating number, for example `(1500)` → `(?)`.
- **Hide**: profile picture, country flag, title (GM, IM, etc.), flair/badges, and captured pieces.
- **Hide clocks**: hides the clocks while time continues to run.
- **Hide everything for opponent**: applies all options to the opponent with one click.
- Use **ZEN mode enabled** to turn all ZEN options on or off at once.

## Tier display

In **Overview**, the **Tier / Rank** switch is off by default. When enabled, the rating is replaced by a tier, for example a Rapid rating of `(1500)` → `(💎 Diamond II)`. This applies to:

- player rows in games (including games against bots),
- finished-game ratings on `/game/live/…`,
- profiles (`/member/…`): ratings for each time control and ratings in the profile's game archive,
- stats pages (`/stats/…`): current rating, “Highest Rating”, and “Best Win”,
- the game archive (`/games/archive/…`),
- Chess.com rating tables (`/ratings`), leaderboards (`/leaderboard/…`), member listings (`/members`), and the rating sections in Friends (`/friends`), plus player cards that expose a rating.

Tiers range from 🔔 Bronze through 🥄 Silver, ⚜ Gold, ⚔️ Platinum, 💎 Diamond, 👑 Champion, and 🔮 Legendary (each I–IV), followed by Legendary 🏆 Champion, Mythical 🏆 Champion, and ✨ Supreme Champion ✨. The thresholds have been updated from the original (ChessTier, around 2021) and are based on the July 2026 rating distribution of active Chess.com players (percentiles from [chessratinghq.com](https://chessratinghq.com/methodology), CC BY 4.0): Bronze is the bottom quartile; Silver reaches 50%, Gold 75%, Platinum 90%, Diamond 97%, Champion 99%, and Legendary 99.9%. There are separate tables for Bullet, Blitz, and Rapid. Daily and Classical ratings use the Rapid table because separate thresholds are unavailable. The time control comes from the page, rating row, or game archive row (for example, “1 min”, “10 min”, or “3 days”).

Post-game and profile/archive rating-change deltas, plus rating-history charts on stats pages, are hidden. Standard player cards elsewhere are converted when Chess.com exposes both a username and rating. **ZEN** (“Rating as `?`”) and a custom rating take precedence over tier display. Pages only change where Chess.com exposes a numeric rating; for example, the Top Players directory currently has no rating value to replace. The idea comes from the ChessTier extension.

## Daily game limit

In **Limit**, you can see how many games have been started today and set a limit of **0** or more (default: **3**, with no maximum). Use **Game limit enabled** to turn blocking on or off at any time; when disabled, ChessEnhancer continues counting but does not block games. ChessEnhancer counts clicks on detected start options for new games, rematches, and quick games; games started automatically by **Session mode** are also counted. The counter is shared across all chess.com tabs in this browser. Once the active limit is reached, detected start buttons are disabled and quick-game links are hidden. The counter resets daily based on the browser's local date. The counter and limit are stored only in this browser's `chrome.storage.local`. A click on a start option is counted; ChessEnhancer does not verify that chess.com actually loaded the game.

## Extra features (Overview, Comfort, ZEN, and Limit)

All switches are off by default and are stored in `chrome.storage.local` under `extras`.

- **Overview:** Lifetime score against your opponent.
- **Comfort:** Quick buttons (menu, Session mode, Picture-in-Picture), Lichess review, and your rating on the Friends page.
- **ZEN → Distractions:** Hide distracting elements.
- **Limit → Session mode:** Set a goal in games or minutes and view a summary.

Note: **Lichess review** sends the game's PGN to `lichess.org` only when you click the button (host permission: `https://lichess.org/api/import`). Lifetime score and Friends score use Chess.com endpoints. `main.js` runs in the page world and reads only the game state and PGN.

## Player display detection

On chess.com game pages (including games against bots), the extension matches players in `.player-row-component` and `.player-component` rows using `data-test-element="user-tagline-username"` (with `.cc-user-username-component` as a fallback). Placeholder names such as “Opponent” and “You” are ignored. Players are detected automatically and cannot be edited in the menu. Display names, titles, ratings, flags, and flairs are shown locally in games and on detected profiles. The flair catalog is built only from the flair picker opened in your account; flairs not provided there are not added. Player search and pages that do not expose a numeric rating are not modified.

## Permissions and limitations

- `storage`: stores your profile settings locally with `chrome.storage.local`.
- `scripting` and chess.com host access: let the toolbar button start the scripts in an already-open chess.com tab when needed.

The extension does not send your settings to a server. If a chess.com tab was opened before the extension, the toolbar button injects the scripts automatically (or reload the tab). chess.com may change its page elements, which can prevent names from being detected on some pages. Other websites, including lichess.org and taketaketake, are not currently supported.
