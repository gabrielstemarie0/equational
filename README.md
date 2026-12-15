# Equational

One equation a day. Solve it as fast as you can, then see what share of players you beat.
Static site (no build step) plus one Cloudflare Pages Function for the leaderboard.

- `public/`: the game (`index.html`, `styles.css`, `game.js`) and `daily.js`, which makes the daily equation and the bots. It is shared by the browser and the API.
- `functions/api/equation.js`: leaderboard API (Cloudflare Pages Function), with a per-IP daily limit on writes.
- `schema.sql`: D1 tables. Already applied to the `equational` database.
- `wrangler.toml`: Pages output folder and the D1 binding (`DB`), so nothing needs setting in the dashboard.

## How the day works
- Each day is **short** (1 unknown), **medium** (2) or **long** (3), picked from the UTC date. The answer bar has one box per unknown and the clock only stops when every box is right. A wrong submission flashes red, shakes, clears the boxes and play continues.
- 20 bots play every day (times generated from the date, scaled to the day's length). They are never stored and never shown on the leaderboard.
- "You beat X%" is measured against the 20 bots plus every real player so far, and the graph uses the same pool. The leaderboard shows real players only.
