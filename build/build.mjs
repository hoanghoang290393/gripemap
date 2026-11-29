// Static complaint-report pages for top App Store apps. node build/build.mjs [--limit N]
// Resumable: each app is cached in build/cache/<id>.json and refreshed after 6 days.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { summarize, themesOf, normalizeEntry } from "../lib/themes.js";
const DIR = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(DIR, "..", "docs"), OUT = path.join(DOCS, "apps"), CACHE = path.join(DIR, "cache");
const SITE = "https://gripemap.macappkit.com/";
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const CC = { us: "US", gb: "UK", ca: "Canadian", au: "Australian", in: "Indian", ie: "Irish", nz: "New Zealand", sg: "Singapore", ph: "Philippine", za: "South African", ng: "Nigerian" };
const COUNTRIES = (process.env.COUNTRIES || "us").split(",").filter((c) => CC[c]);
const LIMIT = +(process.argv[process.argv.indexOf("--limit") + 1] || 0) || Infinity;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, tries = 5) {
  let wait = 2000;
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.status === 404) return null; if (r.ok) { try { return JSON.parse(await r.text()); } catch {} } } catch {}
    await sleep(wait); wait *= 2;
  }
  return null;
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "app";
const fname = (c) => `${slug(c.app.name)}-${c.app.appId}${(c.cc || "us") === "us" ? "" : "-" + c.cc}.html`;
const pct = (x) => `${Math.round(x * 100)}%`;
const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
const MONTH = new Date().toLocaleString("en-US", { month: "long", year: "numeric" });

async function chart(kind, n, cc = "us") {
  const j = await getJson(`https://rss.marketingtools.apple.com/api/v2/${cc}/apps/${kind}/${n}/apps.json`);
  return (j?.feed?.results || []).map((r) => r.id);
}
async function collect(id, cc = "us") {
  const f = path.join(CACHE, cc === "us" ? `${id}.json` : `${cc}-${id}.json`);
  if (fs.existsSync(f)) { const c = JSON.parse(fs.readFileSync(f, "utf8")); if (Date.now() - c.at < 6 * 864e5) return c; }
  const lk = (await getJson(`https://itunes.apple.com/lookup?id=${id}&country=${cc}`))?.results?.[0];
  if (!lk) return null;
  const app = { appId: String(lk.trackId), name: lk.trackName, developer: lk.artistName, url: (lk.trackViewUrl || "").split("?")[0], icon: lk.artworkUrl100, storeRating: lk.averageUserRating ?? null,
    storeRatingCount: lk.userRatingCount ?? null, price: lk.formattedPrice, genre: lk.primaryGenreName, version: lk.version, released: lk.currentVersionReleaseDate };
  const reviews = [];
  for (let p = 1; p <= 10; p++) {
    const j = await getJson(`https://itunes.apple.com/${cc}/rss/customerreviews/page=${p}/id=${id}/sortby=mostrecent/json`);
    const es = [].concat(j?.feed?.entry || []);
    for (const e of es) { const r = normalizeEntry(e, cc, app.appId); if (r) { r.themes = themesOf(`${r.title}. ${r.text}`); reviews.push(r); } }
    if (es.length < 50) break;
    await sleep(350);
  }
  const s = summarize(app, reviews);
  const c = { at: Date.now(), cc, app, summary: s, negSample: reviews.filter((r) => r.rating <= 2).slice(0, 12).map((r) => ({ rating: r.rating, title: r.title, text: r.text.length > 280 ? r.text.slice(0, 277) + "…" : r.text, version: r.version, date: r.date, themes: r.themes })) };
  fs.writeFileSync(f, JSON.stringify(c));
  return c;
}

function intro(app, s, cc = "us") {
  const parts = [];
  if (!s.reviewsAnalyzed) return `${app.name} has no recent written reviews in the ${CC[cc]} App Store.`;
  parts.push(`We read the ${s.reviewsAnalyzed} most recent ${CC[cc]} App Store reviews of ${app.name} by ${app.developer}${s.period ? `, written between ${new Date(s.period.from).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} and ${new Date(s.period.to).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}.`);
  parts.push(`They average ${s.sampleAvgRating}★${app.storeRating ? ` against a lifetime store rating of ${app.storeRating.toFixed(2)}★ from ${Number(app.storeRatingCount).toLocaleString("en-US")} ratings` : ""}, and ${pct(s.negativeReviews / s.reviewsAnalyzed)} are 1–2★.`);
  const top = s.topComplaints.slice(0, 3);
  if (top.length) parts.push(`The most common complaints are ${top.map((t) => `<b>${t.theme.toLowerCase()}</b> (${pct(t.shareOfNegative)} of negative reviews)`).join(", ").replace(/, ([^,]*)$/, " and $1")}.`);
  return parts.join(" ");
}

function page(c, related) {
  const { app, summary: s } = c; const cc = c.cc || "us", ccx = cc === "us" ? "" : ` in the ${CC[cc] === "US" ? "US" : CC[cc].replace(/n$/, "")}`;
  const title = `${app.name.split(/[:\-–|]/)[0].trim()} reviews${cc === "us" ? "" : ` (${cc.toUpperCase()})`}: top complaints & problems (${MONTH})`;
  const desc = `What users complain about in ${app.name}: ${s.topComplaints.slice(0, 3).map((t) => t.theme.toLowerCase()).join(", ") || "recent reviews"} — from ${s.reviewsAnalyzed} recent ${CC[cc]} App Store reviews, with quotes and rating by version.`;
  const file = fname(c);
  const url = `${SITE}apps/${file.replace(/\.html$/, "")}`;
  const faq = s.topComplaints.slice(0, 3).map((t) => ({ "@type": "Question", name: `Why do people complain about ${t.theme.toLowerCase()} in ${app.name}?`, acceptedAnswer: { "@type": "Answer", text: `${t.count} of the ${s.negativeReviews} recent 1–2★ reviews mention ${t.theme.toLowerCase()}. For example: “${t.quotes[0]?.quote || ""}”` } }));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<link rel="icon" href="../favicon.png"><link rel="stylesheet" href="../style.css">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}og.png"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "Article", headline: title, description: desc, url, dateModified: new Date(c.at).toISOString(), publisher: { "@type": "Organization", name: "Gripemap" } }, ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq }] : [])] }).replace(/</g, "\\u003c")}</script>
</head><body><div class="wrap"><nav><a class="brand" href="../"><img src="../icon.png" width="28" height="28" alt="">Gripemap</a><span class="sp"></span><a class="l" href="./">All app reports</a><a class="btn sm" href="../?app=${app.appId}&cc=${cc}">Live report</a></nav>
<div class="apphead" style="margin-top:20px"><img src="${esc(app.icon)}" alt="${esc(app.name)} icon" width="64" height="64" loading="lazy"><div><h1 style="margin:0;font-size:clamp(28px,4.4vw,44px)">${esc(title)}</h1><div class="mute">${esc(app.developer)} · ${esc(app.genre)} · v${esc(app.version)} · <a href="${esc(app.url)}" rel="nofollow noopener" target="_blank">App Store ↗</a></div></div></div>
<p class="lead" style="margin-top:18px">${intro(app, s, cc)}</p>
<div class="stats"><div class="stat"><b>${app.storeRating ? app.storeRating.toFixed(2) + "★" : "—"}</b><span>store rating</span></div><div class="stat"><b>${s.sampleAvgRating ?? "—"}★</b><span>recent ${s.reviewsAnalyzed} reviews</span></div><div class="stat"><b>${s.reviewsAnalyzed ? pct(s.negativeReviews / s.reviewsAnalyzed) : "—"}</b><span>are 1–2★</span></div><div class="stat"><b>${s.topComplaints.length}</b><span>complaint themes</span></div></div>
<h2 style="margin-top:26px">Top complaints in ${esc(app.name.split(/[:\-–|]/)[0].trim())}</h2>
${s.topComplaints.map((t, i) => `<div class="theme"><div class="top"><h3 style="font-size:19px;margin:0">${i + 1}. ${esc(t.theme)}</h3><span class="mute">${t.count} reviews · ${pct(t.shareOfNegative)} of complaints</span></div><div class="bar"><i style="width:${Math.max(3, Math.round(t.shareOfNegative * 100))}%"></i></div>${t.quotes.map((q) => `<blockquote>“${esc(q.quote)}”<small>${stars(q.rating)} · v${esc(q.version || "?")} · App Store reviewer</small></blockquote>`).join("")}</div>`).join("") || `<p class="mute">No clear complaint themes in recent reviews.</p>`}
<div class="cols" style="margin-top:20px"><div><h3>Rating by version</h3><table><tr><th>Version</th><th>Reviews</th><th>Avg</th></tr>${s.ratingByVersion.map((v) => `<tr><td>${esc(v.version)}</td><td>${v.reviews}</td><td><span class="vbar" style="width:${v.avgRating * 14}px"></span> ${v.avgRating}</td></tr>`).join("")}</table></div>
<div><h3>Star distribution</h3><table>${[5, 4, 3, 2, 1].map((n) => `<tr><td class="stars">${stars(n)}</td><td><span class="vbar" style="width:${s.reviewsAnalyzed ? Math.round((s.ratingDistribution[n] / s.reviewsAnalyzed) * 220) : 0}px;${n <= 2 ? "background:var(--red)" : ""}"></span> ${s.ratingDistribution[n]}</td></tr>`).join("")}</table></div></div>
${c.negSample.length ? `<h2 style="margin-top:26px">Recent 1–2★ reviews</h2>${c.negSample.slice(0, 8).map((r) => `<div class="rev"><div class="meta"><span class="stars">${stars(r.rating)}</span> · v${esc(r.version || "?")} · ${r.date ? new Date(r.date).toLocaleDateString("en-US") : ""}</div><b>${esc(r.title)}</b><div>${esc(r.text)}</div>${r.themes.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>`).join("")}` : ""}
<div class="tool" style="margin-top:30px"><h3>Go deeper</h3><p>Run a live report for ${esc(app.name)} in any of 47 countries, compare it with up to 5 competitors and export every review to CSV.</p><a class="btn" href="../?app=${app.appId}&cc=${cc}">Open live report — free</a> <a class="btn ghost" href="../#pricing">See Pro</a></div>
${related.length ? `<h3 style="margin-top:28px">More ${esc(app.genre)} app reports</h3><p>${related.map((r) => `<a href="${r.file.replace(/\.html$/, "")}">${esc(r.name)}</a>`).join(" · ")}</p>` : ""}
<div style="border:1px solid #c8553d;border-radius:8px;padding:12px 16px;margin-top:24px;font-size:15px"><b>Building an app?</b> See where paying users are still angry across 23 App Store categories (575 top-grossing apps) — <a href="https://hoanghoang290393.github.io/app-store-gap-report/">free App Store Gap Report preview</a>.</div>
<p class="mute" style="font-size:13px;margin-top:24px">Based on the ${s.reviewsAnalyzed} most recent written reviews in Apple's public ${CC[cc]} review feed, updated ${new Date(c.at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Themes are detected automatically; a review can count toward several themes. Not affiliated with ${esc(app.developer)} or Apple.</p>
</div><div class="wrap"><footer>Gripemap · <a href="../privacy">Privacy</a> · App names and icons belong to their owners.</footer></div></body></html>`;
  return { file, html, url, cc, name: app.name, genre: app.genre, rating: s.sampleAvgRating, icon: app.icon, top: s.topComplaints[0]?.theme };
}

const jobs = [];
for (const cc of COUNTRIES) {
  const ids = cc === "us" ? [...new Set([...(await chart("top-free", 100)), ...(await chart("top-paid", 50))])] : [...new Set([...(await chart("top-free", 50, cc)), ...(await chart("top-paid", 15, cc))])];
  for (const id of ids.slice(0, LIMIT)) jobs.push([id, cc]);
}
console.log(`apps: ${jobs.length} (${COUNTRIES.join(",")})`);
const data = [];
let n = 0;
for (const [id, cc] of jobs) {
  n++;
  try { const c = await collect(id, cc); if (c) c.cc ||= cc; if (c && c.summary.reviewsAnalyzed >= 20) data.push(c); process.stdout.write(`${n}/${jobs.length} ${cc} ${c?.app?.name || id} (${c?.summary?.reviewsAnalyzed ?? 0})\n`); }
  catch (e) { console.log(`skip ${cc} ${id}: ${e.message}`); }
}
// keep pages from earlier runs for countries not in this run
for (const f of fs.readdirSync(CACHE)) { const m = f.match(/^(?:([a-z]{2})-)?(\d+)\.json$/); const cc = m?.[1] || "us"; if (!m || COUNTRIES.includes(cc)) continue; const c = JSON.parse(fs.readFileSync(path.join(CACHE, f), "utf8")); c.cc ||= cc; if (c.summary.reviewsAnalyzed >= 20) data.push(c); }
const metas = data.map((c) => ({ c, file: fname(c), name: c.app.name, genre: c.app.genre, cc: c.cc }));
const pages = metas.map((m) => page(m.c, metas.filter((x) => x.genre === m.genre && x.cc === m.cc && x !== m).slice(0, 8)));
for (const p of pages) fs.writeFileSync(path.join(OUT, p.file), p.html);
// remove stale pages
const keep = new Set(pages.map((p) => p.file)); if (LIMIT === Infinity) for (const f of fs.readdirSync(OUT)) if (f.endsWith(".html") && f !== "index.html" && !keep.has(f)) fs.unlinkSync(path.join(OUT, f));
const byGenre = {}; for (const p of pages) (byGenre[p.genre] ||= []).push(p);
const genres = Object.keys(byGenre).sort((a, b) => byGenre[b].length - byGenre[a].length);
fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>App Store complaint reports for ${pages.length} popular apps (${MONTH}) — Gripemap</title>
<meta name="description" content="What users complain about in ${pages.length} popular iPhone apps — top complaint themes from recent App Store reviews, with quotes, updated weekly."><link rel="canonical" href="${SITE}apps/"><link rel="icon" href="../favicon.png"><link rel="stylesheet" href="../style.css"></head>
<body><div class="wrap"><nav><a class="brand" href="../"><img src="../icon.png" width="28" height="28" alt="">Gripemap</a><span class="sp"></span><a class="btn sm" href="../">Analyze any app</a></nav>
<h1 style="font-size:clamp(30px,5vw,48px)">What users complain about in ${pages.length} popular apps</h1><p class="lead">Complaint reports built from the newest App Store reviews of today's top iPhone apps in the US, UK, Canada, Australia, India and other English-language storefronts. Updated weekly. Missing an app? <a href="../">Analyze any app live</a>.</p>
${genres.map((g) => `<h2 style="margin-top:28px;font-size:24px">${esc(g)}</h2><div class="sugg">${byGenre[g].map((p) => `<a href="${p.file.replace(/\.html$/, "")}" style="display:flex;gap:10px;align-items:center;text-decoration:none;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 10px"><img src="${esc(p.icon)}" width="40" height="40" alt="" loading="lazy" style="border-radius:10px"><span><b>${esc(p.name)}</b>${p.cc !== "us" ? ` <small class="mute">${p.cc.toUpperCase()}</small>` : ""}<br><small class="mute">recent ${p.rating}★${p.top ? ` · top complaint: ${esc(p.top.toLowerCase())}` : ""}</small></span></a>`).join("")}</div>`).join("")}
</div><div class="wrap"><footer>Gripemap · <a href="../privacy">Privacy</a></footer></div></body></html>`);
const urls = [SITE, `${SITE}apps/`, `${SITE}privacy`, ...pages.map((p) => p.url)];
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(DOCS, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(DOCS, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
fs.writeFileSync(path.join(DIR, "urls.txt"), urls.join("\n"));
console.log(`pages: ${pages.length}`);
