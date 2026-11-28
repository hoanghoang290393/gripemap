import { summarize, parseAppRef, expandCountries, COUNTRY_SETS, THEMES } from "./themes.js";
import { searchApps, lookupApp, fetchReviews } from "./apple.js";
import { isPro, activate, deactivate, revalidate, licenseInfo } from "./license.js";
import { CHECKOUT_URL, PRICE } from "./config.js";

const $ = (s) => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "html") el.innerHTML = v; else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
};
export const COUNTRIES = { us: "United States", gb: "United Kingdom", ca: "Canada", au: "Australia", de: "Germany", fr: "France", jp: "Japan", br: "Brazil", in: "India", es: "Spain", it: "Italy", mx: "Mexico", nl: "Netherlands", se: "Sweden", kr: "South Korea", tr: "Türkiye", pl: "Poland", ch: "Switzerland", at: "Austria", be: "Belgium", dk: "Denmark", no: "Norway", fi: "Finland", ie: "Ireland", pt: "Portugal", nz: "New Zealand", sg: "Singapore", hk: "Hong Kong", tw: "Taiwan", th: "Thailand", vn: "Vietnam", id: "Indonesia", my: "Malaysia", ph: "Philippines", za: "South Africa", ar: "Argentina", co: "Colombia", cl: "Chile", pe: "Peru", sa: "Saudi Arabia", ae: "UAE", il: "Israel", ua: "Ukraine", cz: "Czechia", ro: "Romania", gr: "Greece", hu: "Hungary" };
const flag = (cc) => cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);
const pct = (x) => `${Math.round(x * 100)}%`;
const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US"));

// ---------- state
const state = { extra: new Set(), compare: [], last: null };
const ccSel = $("#cc");
for (const [cc, name] of Object.entries(COUNTRIES)) ccSel.append(h("option", { value: cc }, `${flag(cc)} ${name}`));
const guess = (navigator.language || "en-US").split("-")[1]?.toLowerCase();
if (guess && COUNTRIES[guess]) ccSel.value = guess;
$("#buy").href = CHECKOUT_URL;

function renderPresets() {
  const box = $("#presets"); box.replaceChildren();
  box.append(h("span", { class: "mute", style: "font-size:14px;align-self:center" }, "More countries ", h("span", { class: "pro-tag" }, "PRO"), " "));
  for (const k of Object.keys(COUNTRY_SETS)) {
    const on = state.extra.has(k);
    box.append(h("button", { type: "button", class: `chip ${on ? "on" : ""} ${isPro() ? "" : "lock"}`, onclick: () => { if (!isPro()) return upsell("Report up to 40 countries at once"); on ? state.extra.delete(k) : state.extra.add(k); renderPresets(); } },
      { top10: "Top 10", english: "English-speaking", europe: "Europe", latam: "Latin America", asia: "Asia" }[k]));
  }
}
const countries = () => expandCountries([ccSel.value, ...state.extra]).slice(0, 40);

$("#cmp").addEventListener("change", (e) => {
  if (e.target.checked && !isPro()) { e.target.checked = false; return upsell("Compare up to 5 competitors side by side"); }
  $("#cmpBox").classList.toggle("hide", !e.target.checked); renderCompare();
});
function renderCompare() {
  const box = $("#cmpList"); box.replaceChildren();
  for (const a of state.compare) box.append(h("span", { class: "chip on" }, a.name, " ", h("button", { type: "button", class: "chip", style: "padding:0 6px;margin-left:4px", "aria-label": `Remove ${a.name}`, onclick: () => { state.compare = state.compare.filter((x) => x.appId !== a.appId); renderCompare(); } }, "×")));
  if (state.compare.length >= 2) box.append(h("button", { type: "button", class: "btn sm", onclick: () => run(state.compare) }, `Compare ${state.compare.length} apps`));
}
const comparing = () => $("#cmp").checked && isPro();

// ---------- search
$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim();
  if (!q) return $("#q").focus();
  const ref = parseAppRef(q);
  setStatus("Looking up…");
  try {
    if (ref.id) {
      const app = await lookupApp(ref.id, ref.country || ccSel.value) || await lookupApp(ref.id, "us");
      if (!app) return setStatus("No App Store app has that ID. Check the link and try again.", true);
      return pick(app);
    }
    const res = await searchApps(q, ccSel.value);
    if (!res.length) return setStatus(`No apps found for “${q}” in ${COUNTRIES[ccSel.value]}. Try another spelling, or paste the App Store link.`, true);
    setStatus("");
    const box = $("#sugg"); box.replaceChildren();
    for (const a of res) box.append(h("button", { type: "button", onclick: () => pick(a) }, h("img", { src: a.icon, alt: "", loading: "lazy" }),
      h("span", {}, h("b", {}, a.name), h("br"), h("small", {}, `${a.developer} · ${a.genre || ""} · ${a.storeRating ? a.storeRating.toFixed(1) + "★" : "no rating"} (${fmt(a.storeRatingCount)})`)),
      h("span", { style: "margin-left:auto" }, h("span", { class: "btn sm" }, comparing() ? "Add" : "Analyze"))));
  } catch (err) { setStatus(err.message, true); }
});
function pick(app) {
  $("#sugg").replaceChildren();
  if (comparing()) {
    if (!state.compare.some((a) => a.appId === app.appId)) { if (state.compare.length >= 5) return setStatus("You can compare up to 5 apps.", true); state.compare.push(app); }
    $("#q").value = ""; setStatus(""); return renderCompare();
  }
  run([app]);
}
function setStatus(msg, bad) { const s = $("#status"); s.textContent = msg; s.className = bad ? "err" : "mute"; s.classList.toggle("hide", !msg); }

// ---------- run
let running = false;
async function run(apps) {
  if (running) return; running = true;
  const ccs = countries();
  const total = apps.length * ccs.length; let done = 0;
  const prog = $("#prog"), bar = prog.firstElementChild; prog.classList.remove("hide"); bar.style.width = "3%";
  $("#go").disabled = true;
  const results = [];
  try {
    for (const app of apps) {
      const all = []; const seen = new Set();
      for (const cc of ccs) {
        setStatus(`Reading ${app.name} reviews in ${COUNTRIES[cc] || cc.toUpperCase()}…`);
        const rs = await fetchReviews(app.appId, cc, { onPage: (n) => { bar.style.width = `${Math.min(98, ((done + n / 500) / total) * 100)}%`; } });
        for (const r of rs) { const k = r.reviewId || `${cc}${r.author}${r.date}`; if (!seen.has(k)) { seen.add(k); r.appName = app.name; all.push(r); } }
        done++; bar.style.width = `${(done / total) * 100}%`;
      }
      results.push({ app, reviews: all, summary: summarize(app, all) });
    }
    setStatus("");
    state.last = { results, ccs };
    const url = new URL(location.href);
    url.searchParams.set("app", apps.map((a) => a.appId).join(",")); url.searchParams.set("cc", ccs.join(","));
    history.replaceState(null, "", url);
    results.length > 1 ? renderComparison(results, ccs) : renderReport(results[0], ccs);
    $("#report").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) { setStatus(err.message, true); }
  finally { running = false; $("#go").disabled = false; setTimeout(() => prog.classList.add("hide"), 600); }
}

// ---------- report
function renderReport({ app, reviews, summary: s }, ccs) {
  const box = $("#report"); box.replaceChildren();
  if (!reviews.length) { box.append(h("div", { class: "theme" }, h("h3", {}, `${app.name} has no written reviews in ${ccs.map((c) => COUNTRIES[c] || c).join(", ")} yet.`), h("p", { class: "mute" }, "Try the United States store, or another country where the app is popular."))); return; }
  const negShare = s.negativeReviews / s.reviewsAnalyzed;
  box.append(
    h("div", { class: "apphead" }, h("img", { src: app.icon, alt: "" }), h("div", {}, h("h2", { style: "margin:0" }, app.name), h("div", { class: "mute" }, `${app.developer} · ${app.genre || ""} · v${app.version || "?"} · `, h("a", { href: app.url, target: "_blank", rel: "noopener" }, "App Store ↗"))),
      h("span", { style: "flex:1" }), h("button", { class: "btn ghost sm", onclick: share }, "Copy link to this report"), exportButtons(reviews, app)),
    h("div", { class: "stats" },
      stat(app.storeRating ? app.storeRating.toFixed(2) + "★" : "—", `store rating (${fmt(app.storeRatingCount)} ratings)`),
      stat(s.sampleAvgRating + "★", `average of ${fmt(s.reviewsAnalyzed)} newest reviews`),
      stat(pct(negShare), `are 1–2★ (${fmt(s.negativeReviews)})`),
      stat(s.period ? `${daysBetween(s.period.from, s.period.to)} days` : "—", s.period ? `${new Date(s.period.from).toLocaleDateString()} – ${new Date(s.period.to).toLocaleDateString()}` : "period")));
  if (app.storeRating && app.storeRating - s.sampleAvgRating >= 0.5) box.append(h("div", { class: "gap" }, h("b", {}, `Recent reviews are ${(app.storeRating - s.sampleAvgRating).toFixed(1)}★ below the store rating. `), "Something changed lately — look at the top complaints and the rating by version below."));
  box.append(h("h3", { style: "margin-top:18px" }, `What 1–2★ reviewers complain about`));
  if (!s.topComplaints.length) box.append(h("p", { class: "mute" }, "No clear complaint themes — the negative reviews are scattered or there are very few."));
  const list = h("div", {});
  for (const t of s.topComplaints) {
    list.append(h("div", { class: "theme" },
      h("div", { class: "top" }, h("b", { style: "font-size:18px" }, t.theme), h("span", { class: "mute" }, `${t.count} reviews · ${pct(t.shareOfNegative)} of complaints`)),
      h("div", { class: "bar" }, h("i", { style: `width:${Math.max(3, t.shareOfNegative * 100)}%` })),
      t.quotes.map((q) => h("blockquote", {}, `“${q.quote}”`, h("small", {}, `${stars(q.rating)} · ${flag(q.country)} · v${q.version || "?"}`))),
      h("button", { class: "btn ghost sm", onclick: () => showReviews(reviews, { theme: t.theme }) }, `Read all ${t.count}`)));
  }
  box.append(list);
  const versions = h("div", {}, h("h3", {}, "Rating by version"), h("p", { class: "mute", style: "margin-top:0;font-size:14px" }, "Newest first. A dip tells you which release upset people."),
    h("table", {}, h("tr", {}, h("th", {}, "Version"), h("th", {}, "Reviews"), h("th", {}, "Avg")), s.ratingByVersion.map((v) => h("tr", {}, h("td", {}, v.version), h("td", {}, v.reviews), h("td", {}, h("span", { class: "vbar", style: `width:${v.avgRating * 14}px` }), " ", v.avgRating)))));
  const right = ccs.length > 1
    ? h("div", {}, h("h3", {}, "Rating by country"), h("table", {}, h("tr", {}, h("th", {}, "Country"), h("th", {}, "Reviews"), h("th", {}, "Avg")), s.ratingByCountry.map((c) => h("tr", {}, h("td", {}, `${flag(c.country)} ${COUNTRIES[c.country] || c.country}`), h("td", {}, c.reviews), h("td", {}, h("span", { class: "vbar", style: `width:${c.avgRating * 14}px` }), " ", c.avgRating)))))
    : h("div", {}, h("h3", {}, "Star distribution"), h("table", {}, [5, 4, 3, 2, 1].map((n) => h("tr", {}, h("td", { class: "stars" }, stars(n)), h("td", {}, h("span", { class: "vbar", style: `width:${(s.ratingDistribution[n] / s.reviewsAnalyzed) * 220}px;background:${n <= 2 ? "var(--red)" : "var(--ochre)"}` }), " ", s.ratingDistribution[n])))),
      isPro() ? null : h("p", { class: "mute", style: "font-size:14px" }, "Want this across 40 countries? ", h("a", { href: "#", onclick: (e) => { e.preventDefault(); upsell("Report up to 40 countries at once"); } }, "Pro"), " adds country breakdowns."));
  box.append(h("div", { class: "cols", style: "margin-top:18px" }, versions, right));
  box.append(h("div", { id: "revBox", style: "margin-top:22px" }));
  showReviews(reviews, { maxStars: 2 }, true);
}
const stat = (b, span) => h("div", { class: "stat" }, h("b", {}, b), h("span", {}, span));
const daysBetween = (a, b) => Math.max(1, Math.round((new Date(b) - new Date(a)) / 864e5));

function showReviews(reviews, { theme, maxStars = 5 } = {}, quiet) {
  const box = $("#revBox"); if (!box) return;
  const filtered = reviews.filter((r) => (!theme || r.themes.includes(theme)) && r.rating <= maxStars);
  const limit = isPro() ? Infinity : 25;
  box.replaceChildren(h("div", {}, h("h3", {}, theme ? `Reviews about “${theme}”` : maxStars <= 2 ? "Newest 1–2★ reviews" : "All reviews", h("span", { class: "mute", style: "font-weight:400" }, ` · ${filtered.length}`)),
    h("div", { class: "row", style: "margin:6px 0" },
      h("button", { class: "btn ghost sm", onclick: () => showReviews(reviews, { maxStars: 2 }) }, "1–2★ only"),
      h("button", { class: "btn ghost sm", onclick: () => showReviews(reviews, { maxStars: 5 }) }, "All stars"),
      h("select", { "aria-label": "Filter by theme", onchange: (e) => showReviews(reviews, { theme: e.target.value || null, maxStars: 5 }) }, h("option", { value: "" }, "Any theme"), Object.keys(THEMES).map((t) => h("option", { value: t, selected: t === theme }, t)))),
    ...filtered.slice(0, limit).map((r) => h("div", { class: "rev" }, h("div", { class: "meta" }, h("span", { class: "stars" }, stars(r.rating)), ` · ${flag(r.country)} · v${r.version || "?"} · ${r.date ? new Date(r.date).toLocaleDateString() : ""}`),
      h("b", {}, r.title), h("div", {}, r.text), r.themes.map((t) => h("span", { class: "tag" }, t)))),
    filtered.length > limit ? h("p", {}, h("b", {}, `${filtered.length - limit} more reviews. `), h("a", { href: "#", onclick: (e) => { e.preventDefault(); upsell("Browse and export every review"); } }, `Unlock the full review browser + CSV export with Pro (${PRICE} once)`)) : null));
  if (!quiet) box.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- compare
function renderComparison(results, ccs) {
  const box = $("#report"); box.replaceChildren();
  const themes = [...new Set(results.flatMap((r) => r.summary.topComplaints.slice(0, 6).map((t) => t.theme)))];
  box.append(h("div", { class: "apphead" }, h("h2", { style: "margin:0" }, `${results.length} apps compared`), h("span", { class: "mute" }, ` · ${ccs.map(flag).join(" ")}`), h("span", { style: "flex:1" }), h("button", { class: "btn ghost sm", onclick: share }, "Copy link"), exportButtons(results.flatMap((r) => r.reviews), { name: "comparison" })));
  box.append(h("div", { style: "overflow-x:auto" }, h("table", { class: "compare" },
    h("tr", {}, h("th", {}, "App"), h("th", {}, "Store ★"), h("th", {}, "Recent ★"), h("th", {}, "1–2★ share"), themes.map((t) => h("th", {}, t))),
    results.map(({ app, summary: s }) => h("tr", {}, h("td", { class: "n" }, app.name), h("td", {}, app.storeRating?.toFixed(2) ?? "—"), h("td", {}, s.sampleAvgRating ?? "—"), h("td", {}, s.reviewsAnalyzed ? pct(s.negativeReviews / s.reviewsAnalyzed) : "—"),
      themes.map((t) => { const x = s.topComplaints.find((c) => c.theme === t); return h("td", { style: x ? `background:color-mix(in srgb,var(--red) ${Math.round(x.shareOfNegative * 60)}%,transparent)` : "" }, x ? pct(x.shareOfNegative) : "·"); }))))));
  box.append(h("p", { class: "mute", style: "font-size:14px" }, "Cells show each theme's share of that app's 1–2★ reviews. Open any app on its own for quotes and versions."));
  for (const r of results) box.append(h("button", { class: "btn ghost sm", style: "margin:4px", onclick: () => renderReport(r, ccs) }, `Open ${r.app.name}`));
}

// ---------- export / share
function exportButtons(reviews, app) {
  const go = (kind) => {
    if (!isPro()) return upsell("Export every review to CSV or JSON");
    const name = `${(app.name || "reviews").replace(/[^\w]+/g, "-").toLowerCase()}-reviews.${kind}`;
    let data;
    if (kind === "json") data = JSON.stringify(reviews, null, 2);
    else {
      const cols = ["appName", "country", "rating", "title", "text", "version", "date", "themes", "votes", "author", "reviewId"];
      const esc = (v) => `"${String(Array.isArray(v) ? v.join("; ") : v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`; // block spreadsheet formula injection
      data = "﻿" + [cols.join(","), ...reviews.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    }
    const a = h("a", { href: URL.createObjectURL(new Blob([data], { type: kind === "json" ? "application/json" : "text/csv" })), download: name });
    document.body.append(a); a.click(); a.remove();
  };
  return h("span", { class: "row" }, h("button", { class: "btn ghost sm", onclick: () => go("csv") }, "CSV"), h("button", { class: "btn ghost sm", onclick: () => go("json") }, "JSON"));
}
async function share() { try { await navigator.clipboard.writeText(location.href); setStatus("Link copied."); } catch { prompt("Copy this link:", location.href); } }

// ---------- license dialog
const dlg = $("#licDlg");
$("#licClose").addEventListener("click", () => dlg.close());
$("#licBtn").addEventListener("click", () => openLicense());
function upsell(why) { openLicense(why); }
function openLicense(why) {
  const body = $("#licBody"); body.replaceChildren();
  if (isPro()) {
    const l = licenseInfo();
    body.append(h("p", { class: "ok" }, "Pro is active in this browser."), h("p", { class: "mute" }, `Key …${l?.tail || ""}`), h("button", { class: "btn ghost sm", onclick: async () => { await deactivate(); refreshPro(); openLicense(); } }, "Deactivate this browser"));
  } else {
    const inp = h("input", { type: "text", placeholder: "GRIPE-XXXX-…", style: "width:100%", "aria-label": "License key" });
    const msg = h("p", { class: "mute" });
    body.append(...[why ? h("p", {}, h("b", {}, why), " is part of Pro.") : null,
      h("p", {}, `One payment of ${PRICE}, yours forever: 40 countries per report, compare 5 apps, full review browser, CSV/JSON export.`),
      h("a", { class: "btn", href: CHECKOUT_URL, target: "_blank", rel: "noopener" }, `Get Pro — ${PRICE}`),
      h("p", { class: "mute", style: "margin-top:16px" }, "Already bought? Paste the key from your receipt email:"), inp,
      h("div", { class: "row", style: "margin-top:8px" }, h("button", { class: "btn sm", onclick: async () => { msg.className = "mute"; msg.textContent = "Checking…"; const r = await activate(inp.value); if (r.ok) { msg.className = "ok"; msg.textContent = "Pro is on. Enjoy!"; refreshPro(); } else { msg.className = "err"; msg.textContent = r.error; } } }, "Activate")), msg].filter(Boolean));
  }
  if (!dlg.open) dlg.showModal();
}
function refreshPro() {
  $("#licBtn").textContent = isPro() ? "Pro ✓" : "Enter key";
  if (!isPro()) { state.extra.clear(); $("#cmp").checked = false; $("#cmpBox").classList.add("hide"); }
  renderPresets();
}

// ---------- boot
refreshPro();
revalidate().then(refreshPro);
const params = new URLSearchParams(location.search);
if (params.get("cc")) { const list = params.get("cc").split(",").filter((c) => COUNTRIES[c]); if (list[0]) ccSel.value = list[0]; }
if (params.get("app")) {
  const ids = params.get("app").split(",").filter((x) => /^\d{5,12}$/.test(x)).slice(0, isPro() ? 5 : 1);
  if (ids.length) Promise.all(ids.map((id) => lookupApp(id, ccSel.value).then((a) => a || lookupApp(id, "us")))).then((apps) => { apps = apps.filter(Boolean); if (apps.length) { $("#q").value = apps[0].name; run(apps); } });
}
