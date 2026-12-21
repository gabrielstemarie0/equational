# Equational

One equation a day. Solve it as fast as you can, then see what share of players you beat.
Static site (no build step) plus one Cloudflare Worker for the leaderboard.

- `public/`: the game (`index.html`, `styles.css`, `game.js`) and `daily.js`, which makes the daily equation and the bots. It is shared by the browser and the API.
- `src/worker.js` and `src/equation.js`: one Cloudflare Worker. It serves `public/` and the leaderboard API (`/api/equation`), with a per-IP daily limit on writes.
- `public/namefilter.js`: the name filter. One file, used by the browser and by the Worker. `scripts/check-names.mjs` tests it.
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

## Name filter
Leaderboard names are checked in the browser (Save) and again in the Worker (renaming, and every score submission), so skipping the browser check gets nobody anywhere. A bad rename gets a 400 and "That name isn't allowed. Please pick another."; a bad name arriving with a score is saved as "Player"; names stored before the filter existed (or that slip through) are shown as "Player". Equational has no friends room, so the leaderboard name box is the only place a name is typed.

To edit the lists, open `public/namefilter.js`:
- `STRONG`: blocked anywhere inside a name. Only for words that almost never appear inside innocent words.
- `WEAK`: blocked only as the whole word (or a plural like "dicks") or as a spaced-out run of letters ("a s s"). Put short or risky words here so Cassie, Hancock, Dickens, Class and Glass stay fine.
- `ALLOW`: innocent words that contain a STRONG word (Scunthorpe, Shiitake).

Then add cases to `scripts/check-names.mjs` and run `node scripts/check-names.mjs`. It exits with an error if any blocked name gets through or any innocent name is blocked. Changed files the game loads carry a `?v=` number in `index.html` / `game.js`; bump it so phones don't keep an old copy.
