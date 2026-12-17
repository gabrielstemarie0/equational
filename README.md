# Equational

One equation a day. Solve it as fast as you can, then see what share of players you beat.
Static site (no build step) plus one Cloudflare Worker for the leaderboard.

- `public/`: the game (`index.html`, `styles.css`, `game.js`) and `daily.js`, which makes the daily equation and the bots. It is shared by the browser and the API.
- `src/worker.js` and `src/equation.js`: one Cloudflare Worker. It serves `public/` and the leaderboard API (`/api/equation`), with a per-IP daily limit on writes.
- `schema.sql`: D1 tables. Already applied to the `equational` database.
- `wrangler.toml`: Worker entry, static assets and the D1 binding (`DB`), so nothing needs setting in the dashboard.

## Cloudflare settings (Workers, connected to this repo)
Build command: leave empty. Deploy command: `npx wrangler deploy`. Root directory: `/`.

## How the day works
- Each day is **short** (1 unknown), **medium** (2) or **long** (3), picked from the UTC date. The answer bar has one box per unknown and the clock only stops when every box is right. A wrong submission flashes red, shakes, clears the boxes and play continues.
- 30 bots play every day (times generated from the date, scaled to the day's length). They are never stored and never shown on the leaderboard.
- "You beat X%" never shows below 5%, and is measured against the 30 bots plus every real player so far, and the graph uses the same pool. The leaderboard shows real players only.

## Where it runs

Equational is a Daily Station Original. Play it at https://thedailystation.com/equational/. This Worker only serves requests the Station forwards; opening its own address redirects to the Station.
