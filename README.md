# UBIK CHESS · Realm preview

A 3D chess game with transforming UBIK and AIXBT pieces. The offline game and the connected Realm share one interface. The server hosts private matches, validates moves, runs computer opponents, and keeps player scores.

## Try it locally

Open **index.html** for practice without a server. Select **Pieces** to rotate the figures and watch their armor open, or **Preview capture** to see a sliding tile. Replay switches armies.

For the full local demo, use Node.js 24 and npm. From this project folder run

```sh
npm ci
npm test
npm run test:http
npm run demo
```

Open [the Realm](http://127.0.0.1:4173/?online). Select **Try a demo account**. To play both sides, create an invitation and paste its link into a private window on the same machine. Choose a second demo account and accept. Two tabs with the same cookies share one account. The localhost invitation works only on this computer.

**Play** starts a practice game against UBIK at Quiet Pavilions. The settings button lets you play as UBIK against AIXBT at Cooling Lakes, or play a friend on one device. Use **Realm** (trophy) for scoring matches and the leaderboard.

## Realm scoring

| Opponent | Win | Draw |
| --- | ---: | ---: |
| Human by invitation | 25 | 5 |
| AI on Easy | 5 | 1 |
| AI on Medium | 10 | 1 |
| AI on Hard | 20 | 1 |

A loss scores zero. Before four half-moves, ending a match cancels it for both sides. Later resignations award the win to the opponent. Checkmate always counts. Each profile may have one active Realm match. Return to Realm to resume a saved game or end it. Takebacks are available in practice only. The leaderboard sums the two balances, which are also shown separately in the profile.

Demo scores and production scores use different databases. Demo sessions are disposable. X and Telegram create separate profiles, each identified in game by an alias. There is no account linking, matchmaking queue, chess clock, external payout or anti-collusion system in this preview. Private links grant the first signed-in recipient the open seat. Share them directly.

## Enable online play

This preview has been tested with local accounts. Live provider sign-in still needs configuration and a staging test. A static copy, including GitHub Pages, supports only practice. For online games, run a single Node.js process with persistent storage behind an HTTPS reverse proxy that preserves the public Host header. Serve the app at the root of its own domain. Expose only the server routes. Keep the project directory and database outside any static web root.

1. Copy .env.example to .env on the server or supply the same environment variables through your host. Set PUBLIC_ORIGIN to your public HTTPS origin without a trailing slash. Use a persistent directory for DATA_DIR. Never commit secrets, session data or database files.
2. In your [X developer app](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code), use a confidential web client with OAuth 2.0 authorization code and PKCE. Register `https://chess.example.com/auth/x/callback` with your own host. Supply X_CLIENT_ID and X_CLIENT_SECRET. The app requests users.read and tweet.read to identify the signed-in user through [users/me](https://docs.x.com/x-api/users/get-my-user). It never posts or messages anyone.
3. Set up [Telegram Login](https://core.telegram.org/bots/telegram-login) via BotFather. Add the website origin and `https://chess.example.com/auth/telegram/callback` with your host to the allowed URLs. Use the default RS256 signing algorithm. Set TELEGRAM_CLIENT_ID and TELEGRAM_CLIENT_SECRET to the login credentials, separate from the bot token. The app requests only the openid scope.
4. Run `npm ci`, `npm test`, and `npm start`. Each provider is enabled only when both credentials are set. Keep demo mode local. Test both sign-ins, invitation acceptance, a full match and reconnect on the staging site before launch.
5. The server uses SQLite under DATA_DIR. Back it up. It stores a hash of the provider identity, an alias, scores, hashed session tokens and match histories. Sessions expire after seven days. Provider tokens are discarded after login. Provider login attempts awaiting callback live in memory. Configure log redaction for callback URLs, edge rate limiting, a data retention policy and abuse controls before a public competition.

## Development

- `src/cast.js` builds the solid figures around the supplied face meshes. `src/scene.js` and `src/gate.js` animate play.
- `src/main.js` runs the game and synchronizes match state. `src/online.js` handles the Realm panel and invitations.
- `server/app.mjs`, `server/login.mjs` and `server/realm.mjs` implement HTTP routes, sign-in, persistence and scoring.
- `npm run build` generates the tracked index.html. Rebuild after client changes. Restart the server after server changes.
- `npm test` rebuilds and runs game and server checks. `npm run test:http` starts a temporary demo server on loopback port 18768 and simulates a two-player match.

The Desktop project is on branch `codex/realm-preview`. To push it to an existing GitHub repository, configure your origin and run `git push -u origin codex/realm-preview --follow-tags`. Review the changes before merging into main. The source ZIP contains the release files only.

## Credits

The face meshes are derived from supplied UBIK and AIXBT GLBs. Quiet Pavilions comes from the [Ubikistan map](https://ubik.gold/studio/map#quietPavilions). The backgrounds were generated for the game. The HTML embeds notices for Three.js, chess.js, Barlow Condensed and Inter. The server uses jose for Telegram ID token verification. Confirm rights for the characters, branding and map before public redistribution.
