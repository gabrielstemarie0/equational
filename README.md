# Equational

One equation a day. Solve it as fast as you can, then see what share of players you beat.
Static site (no build step) plus one Cloudflare Pages Function for the leaderboard.

- `index.html`, `styles.css`, `game.js`: the game. The daily equation is generated from the UTC date.
- `functions/api/equation.js`: leaderboard API. Needs a Cloudflare D1 database bound as `DB`.
- `schema.sql`: run once against that database.

## Cloudflare Pages settings
- Framework preset: None, build command: empty, build output directory: `/`
- Bindings: D1 database, variable name `DB`, then redeploy.
Without the binding the game still works but shows only your own time.
