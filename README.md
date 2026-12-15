# Equational

One equation a day. Solve it as fast as you can, then see what share of players you beat.
Static site (no build step) plus one Cloudflare Pages Function for the leaderboard.

- `public/`: the game (`index.html`, `styles.css`, `game.js`). The daily equation is generated from the UTC date.
- `functions/api/equation.js`: leaderboard API (Cloudflare Pages Function), with a per-IP daily limit on writes.
- `schema.sql`: D1 tables. Already applied to the `equational` database.
- `wrangler.toml`: Pages output folder and the D1 binding (`DB`), so nothing needs setting in the dashboard.
