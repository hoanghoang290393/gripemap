// Apple's public endpoints (CORS-enabled): iTunes Search/Lookup + customer reviews RSS.
import { normalizeEntry, themesOf } from "./themes.js";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 4) {
  let wait = 800;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return null;
      if (r.ok) { const t = await r.text(); try { return JSON.parse(t); } catch { /* throttled: HTML instead of JSON → retry */ } }
    } catch { /* network */ }
    await sleep(wait); wait *= 2;
  }
  throw new Error("Apple's servers didn't answer. Check your connection and try again.");
}

export const appFromLookup = (a) => a && ({
  appId: String(a.trackId), name: a.trackName, developer: a.artistName, url: (a.trackViewUrl || "").split("?")[0],
  icon: a.artworkUrl100 || a.artworkUrl60, storeRating: a.averageUserRating ?? null, storeRatingCount: a.userRatingCount ?? null,
  price: a.formattedPrice ?? null, genre: a.primaryGenreName ?? null, version: a.version ?? null, released: a.currentVersionReleaseDate || null,
});

export async function searchApps(term, country = "us", limit = 6) {
  const j = await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&limit=${limit}&country=${country}`);
  return (j?.results || []).map(appFromLookup);
}

export async function lookupApp(id, country = "us") {
  const j = await getJson(`https://itunes.apple.com/lookup?id=${id}&country=${country}`);
  return appFromLookup(j?.results?.[0]) || null;
}

// onPage(count) lets the UI show progress.
export async function fetchReviews(appId, country, { max = 500, sort = "mostrecent", onPage } = {}) {
  const out = [];
  for (let page = 1; page <= 10 && out.length < max; page++) {
    const j = await getJson(`https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=${sort}/json`);
    if (!j && page === 1) throw new Error("Apple's review feed isn't answering right now (it limits rapid requests). Wait a minute and try again.");
    const entries = [].concat(j?.feed?.entry || []);
    for (const e of entries) {
      const r = normalizeEntry(e, country, appId);
      if (!r) continue;
      r.themes = themesOf(`${r.title}. ${r.text}`);
      out.push(r);
      if (out.length >= max) break;
    }
    onPage?.(out.length);
    if (entries.length < 50) break;
  }
  return out;
}
