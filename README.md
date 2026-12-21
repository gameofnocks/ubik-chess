# UBIK CHESS · Machine Chess Open v1.4.2

A 3D chess game with transforming UBIK and AIXBT pieces. The offline game and the connected Realm share one interface. The server hosts private matches, validates moves, runs computer opponents, and keeps player scores.

## Try it locally

Open **index.html** for practice without a server. Select **Pieces** to rotate the figures and watch their armor unfold. Select **Battle gallery** to try all twelve finishers and both checkmate scenes. Switch between UBIK and AIXBT above the gallery.

## Machine Chess Open

- The opening screen is the 3D [Ubikistan map](https://ubik.gold/studio/map). Pick a portrait, or use **The ladder** or the arrow keys to select a challenger. Select the same marker again to switch opponents at a shared stop. Zoom using the wheel or the plus and minus controls, then drag to pan. The middle control recenters the map.
- Choose **Play** to read the match card, then **Begin match** to fly to the board. Skip with Escape or Space. System reduced motion skips flights. A browser without WebGL 2 offers the list and the overhead chessboard.
- Select the large portrait on the map or the image on a match card to see one front-facing portrait. Click **Zoom** for a close-up and **Fit** to see the full portrait. Omar, Stjepan, CryptoHoops and Headroom have an alternate look. The opponent icon beside the turn indicator reopens the match card.
- The [published ladder](https://ubikistan.github.io/archive/prototypes/chess-open/) starts with Nacho. Win by checkmate to unlock the next match. AIXBT is rung 27 and UBIK is rung 28. A hidden challenger follows. Later visible rungs can be tried in Practice without advancing. **New game → Choose on the Ubikistan map** leaves a local game. Returning to the map ends the current board.
- Campaign wins persist by character ID in this browser under `ubik.machine-open.1` when local storage is available. Progress belongs to the current site or local file. It is separate from the server leaderboard. Realm remains available via the trophy.
- **Free play** puts 16 characters from the same Machine Chess Open roster at the 16 landmarks, from Nacho at the Border gate to rxbt in the Assembly. **Game settings** opens classic computer and same-device games. Play the 3D board as either UBIK (white) or AIXBT (purple). Opponents command one of those armies.
- Arena assignments, camera paths, lighting, synthesized music and weather are game adaptations. The roster fixes the order, roles, lines, looks and engine parameters. Cicada plays at Relay Line. Each of the 29 campaign opponents has its own opening priorities and positional preferences in `src/plans.js`; Free play opponents keep their campaign style, mirrored when they command the other army. For example, Omar seeks exchanges and Jadi avoids giving material back. Select an opponent to see their style on the match card or in the archive file. Classic and Realm computer games use the Free play UBIK or AIXBT style with the selected difficulty.
- The engine weighs legal moves according to the position and the opponent’s plan. Opening preferences fade over eight turns. Strong opponents give less weight to personality when it competes with calculation. Flavor text does not change standard chess rules or add a timer. The search has time limits, so the reached depth varies by device. No Elo ratings have been measured.

## Knockout tournament

Select **Knockout** on the map, then **Start tournament**. **Redraw** changes the field before the first game. Beat four opponents to win. Each game takes place at your opponent’s venue.

- There is one human and 15 distinct AI entrants from the visible campaign roster. Your opening opponent comes from rungs 1–5. The quarterfinal, semifinal and final branches draw from rungs 6–11, 12–19 and 20–28 respectively. Other pairings are simulated from the opponents’ relative ranks. Upsets are possible.
- Both players have five minutes with no increment. The active clock runs through menus and promotion. Camera flights and automatic moves and battles pause both clocks. With 30 seconds remaining, the clock turns red. Running out of time loses the game unless the opponent has only a king.
- Draws replay the same matchup with reversed colors and fresh clocks. Use **Bracket** to see results or resign. Takebacks and manual replays are disabled. The tournament is local to the current session. Reloading ends the run. There is no effect on campaign unlocks or Realm scores.

## Battle controls

- In a match, choose the clapperboard icon for **Battles and replays**. You can also set battle speed in **New game**. The browser remembers your choice when local storage is available.
- **Full** follows the fighters with the camera. **Quick** keeps the board in view. **Off** uses ordinary moves. In the overhead view or with system reduced motion enabled, automatic battle playback is disabled. The gallery and manual replays still work on devices with WebGL 2.
- Choose **Skip** or press Escape to return to your game. Choose **Move history** and press a highlighted capture or mate to watch a replay. During replays, Space pauses or resumes. The rate control cycles through 1×, 0.5× and 2×. Close returns to the same position.
- Replays use the stored before and after positions. They never submit moves, change points, or undo a turn. In Realm games the server keeps running during a replay. Any new move appears after you return.
- The first capture opens a trapdoor. Look for special effects on en passant and when a pawn takes a queen. Tile damage is temporary. Checkmate ends the game under standard rules.

| Piece | UBIK | AIXBT |
| --- | --- | --- |
| Pawn | Sunlance | Arc shock |
| Knight | Skybreaker | Phantom rush |
| Bishop | Pillar of dawn | Event horizon |
| Rook | Fault line | Gravity well |
| Queen | Golden tempest | Violet flurry |
| King | Solar verdict | Time fracture |

## Run the Realm server

The Realm is switched off in v1.4.2: the button is hidden in `src/game.html` and invitation links are ignored. Remove the `hidden` attribute from `#realm` to switch it back on.

For the full local demo, use Node.js 24 and npm. The default port is 4173. Set PORT=4174 or another free port if a previous release is using 4173. From this project folder run

```sh
npm ci
npm test
npm run test:http
npm run demo
```

Open [the Realm](http://127.0.0.1:4173/?online). Select **Try a demo account**. To play both sides, create an invitation and paste its link into a private window on the same machine. Choose a second demo account and accept. Two tabs with the same cookies share one account. The localhost invitation works only on this computer.

The demo server defaults to port 4173. Set `PORT=4175 npm run demo` to run alongside another version, then visit [the local game](http://127.0.0.1:4175/).

## Realm scoring

| Opponent | Win | Draw |
| --- | ---: | ---: |
| Human by invitation | 25 | 5 |
| AI on Easy | 5 | 1 |
| AI on Medium | 10 | 1 |
| AI on Hard | 20 | 1 |

A loss scores zero. Before four half-moves, ending a match cancels it for both sides. Later resignations award the win to the opponent. Checkmate always counts. Each profile may have one active Realm match. Return to Realm to resume a saved game or end it. Takebacks are available in practice only. The leaderboard sums the two balances, which are also shown separately in the profile.

Demo scores and production scores use different databases. Demo sessions are disposable. X and Telegram create separate profiles, each identified in game by an alias. There is no account linking, matchmaking queue, chess clock, external payout or anti-collusion system in this release. Private links grant the first signed-in recipient the open seat. Share them directly.

## Enable online play

Realm has been tested with local accounts. Live provider sign-in still needs configuration and a staging test. A static copy, including GitHub Pages, supports local games, the campaign and replays. For online games, run a single Node.js process with persistent storage behind an HTTPS reverse proxy that preserves the public Host header. Serve the app at the root of its own domain. Expose only the server routes. Keep the project directory and database outside any static web root.

1. Copy .env.example to .env on the server or supply the same environment variables through your host. Set PUBLIC_ORIGIN to your public HTTPS origin without a trailing slash. Use a persistent directory for DATA_DIR. Never commit secrets, session data or database files.
2. In your [X developer app](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code), use a confidential web client with OAuth 2.0 authorization code and PKCE. Register `https://chess.example.com/auth/x/callback` with your own host. Supply X_CLIENT_ID and X_CLIENT_SECRET. The app requests users.read and tweet.read to identify the signed-in user through [users/me](https://docs.x.com/x-api/users/get-my-user). It never posts or messages anyone.
3. Set up [Telegram Login](https://core.telegram.org/bots/telegram-login) via BotFather. Add the website origin and `https://chess.example.com/auth/telegram/callback` with your host to the allowed URLs. Use the default RS256 signing algorithm. Set TELEGRAM_CLIENT_ID and TELEGRAM_CLIENT_SECRET to the login credentials, separate from the bot token. The app requests only the openid scope.
4. Run `npm ci`, `npm test`, and `npm start`. Each provider is enabled only when both credentials are set. Keep demo mode local. Test both sign-ins, invitation acceptance, a full match and reconnect on the staging site before launch.
5. The server uses SQLite under DATA_DIR. Back it up. It stores a hash of the provider identity, an alias, scores, hashed session tokens and match histories. Sessions expire after seven days. Provider tokens are discarded after login. Provider login attempts awaiting callback live in memory. Configure log redaction for callback URLs, edge rate limiting, a data retention policy and abuse controls before a public competition.

## Development

- `src/roster.json` contains the published Machine Chess Open roster. `src/figures.json` identifies free-play sources. `src/opponents.js` assigns both sets to map nodes and contains the ladder rules.
- `src/map-ui.js` handles markers, match cards and the portrait viewer. `src/portrait.js` frames the front pose for each outfit. `src/world.js` loads the textured capital model and plans each flight. `src/atmosphere.js` generates audio and weather.
- The self-contained HTML is about 66 MiB because it includes the original sheets, model and game assets. A first load can take longer on phones. The portrait viewer reads the original artwork on demand.

- `src/battles.js` builds replays from chess positions. `src/fx.js` contains the team-specific effects, tile fragments and checkmate effects.
- `src/cast.js` builds the solid figures around the supplied face meshes. `src/scene.js` and `src/gate.js` animate play.
- `src/main.js` runs the game and synchronizes match state. `src/online.js` handles the Realm panel and invitations.
- `server/app.mjs`, `server/login.mjs` and `server/realm.mjs` implement HTTP routes, sign-in, persistence and scoring.
- `npm run build` generates the tracked index.html. Rebuild after client changes. Restart the server after server changes.
- `npm test` rebuilds and runs game and server checks. `npm run test:http` starts a temporary demo server on loopback port 18768 and simulates a two-player match.

The Desktop project is on branch `codex/ubikistan`. To push it to an existing GitHub repository, configure your origin and run `git push -u origin codex/ubikistan --follow-tags`. Review the changes before merging into main. The source ZIP contains the release files only.

## Credits

The campaign characters, roles, lines, engine profiles and 33 unmodified character sheets come from the [Machine Chess Open](https://ubikistan.github.io/archive/prototypes/chess-open/) by the Archive of the Republic of Ubikistan (CC0). Free play uses the same characters and sheets, identified by their [State Archive](https://ubikistan.org/archive/#/) file numbers. No third-party post snapshots are included.

The game embeds [capital.glb revision 3](https://studio-assets.ubikistan.workers.dev/9fe80b1f19f8dbd41767fd38/map/capital.glb) from the Ubikistan studio. All 16 exterior venues are drawn from this model. The game skips underground rooms and adds a sky, effects, lighting and its own board. Face meshes are derived from supplied UBIK and AIXBT GLBs. Sky artwork was generated for the game. Confirm rights for the map, models and branding before public redistribution.

The HTML embeds notices for Three.js, Meshoptimizer, chess.js, Archivo and Inter. The server uses jose for Telegram ID token verification.
