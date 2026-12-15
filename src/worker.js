// One Cloudflare Worker: /api/equation is the leaderboard, everything else is the static game in public/ (env.ASSETS).
import { onRequest } from "./equation.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/equation") return onRequest({ request, env });
    return env.ASSETS.fetch(request);
  },
};
