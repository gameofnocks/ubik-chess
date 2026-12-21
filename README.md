# UBIK CHESS

UBIK plays white. AIXBT plays purple. Start at Quiet Pavilions, fly down to the board, and play against the computer or someone sharing your screen.

## Play

Open **index.html** in a modern browser. All models, backgrounds, fonts, game code and the computer opponent are included in that single file. You can play offline. The animated board needs WebGL 2. A flat board is also available.

- Select **Play** to begin or **Game settings** to choose a side, opponent and difficulty. The current version appears in that menu.
- Click a piece and its destination or drag it to a legal square.
- Use **Pieces** to inspect both armies. Drag a figure to rotate it.
- Select the location name to change venues. Use the grid button to switch to the flat board.

## Develop

Use Node.js 20 or newer with npm. From the project folder run

```sh
npm ci
npm test
npm start
```

Open [the local preview](http://127.0.0.1:4173). The preview serves only the built game on the loopback interface. After an edit, run `npm run build` and refresh the browser. The test command rebuilds first.

| Path | Contents |
| --- | --- |
| `src/game.html` and `src/game.css` | Layout, controls, typography and responsive styles |
| `src/main.js` | Game state, controls, move history, sound and the flat board |
| `src/ai.js` | Computer opponent running in a Web Worker |
| `src/scene.js` and `src/district.js` | 3D board, camera, environment and capture sequences |
| `src/cast.js` and `src/showroom.js` | Animated characters, equipment and the piece viewer |
| `assets/` | Game-sized GLB models and PNG artwork |
| `scripts/` and `tests/` | Bundler, preview server and tests |
| `index.html` | Generated release file tracked in Git |

## Push to GitHub

Create an empty GitHub repository named `ubik-chess`. Leave the README, license and gitignore options unselected. Replace YOUR-USERNAME below with the account or organization that owns the repository.

```sh
cd ~/Desktop/ubik-chess
git remote add origin https://github.com/YOUR-USERNAME/ubik-chess.git
git push -u origin main --follow-tags
```

The Desktop project already has an initial commit and an annotated release tag. For a live game on GitHub Pages, publish from the root of `main`. The built file and .nojekyll are included. No server-side runtime is needed.

## Release another version

Update CHANGELOG.md, then run these commands from a clean working tree with the release changes ready. This example increments the patch version.

```sh
npm version patch --no-git-tag-version
npm test
git add package.json package-lock.json index.html CHANGELOG.md
git commit -m "Release v1.0.1"
git tag -a v1.0.1 -m "UBIK CHESS v1.0.1"
git push origin main --follow-tags
```

## Credits

The two armies use optimized copies of the supplied UBIK and AIXBT models. The pavilion comes from the [Ubikistan map](https://ubik.gold/studio/map#quietPavilions). The two background illustrations were generated for this game.

The release embeds the license notices for Three.js, chess.js, Barlow Condensed and Inter at the end of index.html. This project does not grant a separate license for the characters, branding or map assets. Confirm the rights to redistribute those assets before making the repository or game public.
