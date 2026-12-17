// One Cloudflare Worker: /api/equation is the leaderboard, everything else is the static game in public/ (env.ASSETS).
// Equational is a Daily Station Original: it is only playable at thedailystation.com/equational/, which proxies to this
// Worker and adds the x-daily-station header. Anyone opening this address directly is sent to the Station.
import { onRequest } from "./equation.js";

const STATION_URL = "https://thedailystation.com/equational/";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (!local && request.headers.get("x-daily-station") !== "1") return Response.redirect(STATION_URL, 302);
    if (url.pathname === "/api/equation") return onRequest({ request, env });
    return env.ASSETS.fetch(request);
  },
};
