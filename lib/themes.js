// Pure helpers: theme tagging + summaries. No network.
export const THEMES = {
  "Crashes & freezes": /\b(crash\w*|freez\w*|black screen|white screen|won'?t (open|load|start)|keeps closing|force clos\w*|stuck on|frozen|hangs?)\b|se cierra|stürzt|plante|trava|fecha sozinho/i,
  "Bugs & glitches": /\b(bug\w*|glitch\w*|broken|doesn'?t work|does not work|not working|stopped working|error|fix (this|it)|issue)\b|no funciona|funktioniert nicht|ne fonctionne|não funciona/i,
  "Ads": /\b(ads?|advert\w*|commercials?|pop-?ups?)\b|anuncios|werbung|publicit|propaganda/i,
  "Price & subscription": /\b(subscri\w*|pay ?wall|paywall|price\w*|pricing|expensive|overpriced|charg\w*|refund\w*|money|trial|premium|per (month|week|year)|\$\d+)\b|suscripci|abo\b|abonnement|assinatura|caro\b|teuer|cher\b/i,
  "Login & account": /\b(log ?in|logged out|sign ?in|password|account|verification|verify|2fa|otp|banned|suspend\w*|locked out)\b|cuenta|konto|compte|conta\b/i,
  "Data loss & sync": /\b(lost (all|my)|data loss|deleted my|disappear\w*|gone|sync\w*|backup|restore|missing (my|all))\b|perdí|verloren|perdu|perdi\b/i,
  "Slow & performance": /\b(slow\w*|lag\w*|laggy|loading|takes forever|performance|sluggish|battery|drain\w*|overheat\w*|heats? up)\b|lento|langsam|lent\b/i,
  "Update made it worse": /\b(latest update|new update|recent update|after (the )?update|since (the )?update|last update|new version|old version|bring back|went back|redesign\w*)\b|actualizaci|nach dem update|mise à jour|atualiza/i,
  "Design & usability": /\b(confusing|clunky|hard to (use|find|navigate)|ui\b|ux\b|interface|layout|design|font|dark mode|cluttered|navigation)\b|diseño|bedienung|interface/i,
  "Customer support": /\b(support|customer service|no response|never (replied|responded|heard back)|contact(ed)?|help desk|ignored)\b|soporte|kundenservice|atendimento/i,
  "Notifications": /\b(notification\w*|push|spam\w*|alerts?)\b|notificaci|benachrichtigung/i,
  "Privacy & permissions": /\b(privacy|tracking|track(s|ed)? (me|you)|permission\w*|location|personal data|sells? (my|your) data|scam\w*)\b|privacidad|datenschutz|confidentialit/i,
  "AI features": /\b(ai\b|a\.i\.|chatbot|gpt|llm|artificial intelligence|ai-generated|copilot)\b/i,
  "Missing feature": /\b(wish|please add|would be (nice|great)|feature request|missing feature|no option|can'?t (even )?(change|choose|turn off)|should (have|let|allow))\b|ojalá|wünsche|j'aimerais/i,
};

export function themesOf(text) {
  const t = String(text || "");
  return Object.entries(THEMES).filter(([, re]) => re.test(t)).map(([k]) => k);
}

const sentenceFor = (text, re) => {
  const parts = String(text).split(/(?<=[.!?])\s+/);
  const hit = parts.find((p) => re.test(p)) || parts[0] || "";
  return hit.length > 220 ? hit.slice(0, 217) + "…" : hit;
};

// reviews: [{rating, title, text, version, date, country, themes}]
export function summarize(app, reviews) {
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of reviews) dist[r.rating] = (dist[r.rating] || 0) + 1;
  const n = reviews.length;
  const avg = n ? +(reviews.reduce((s, r) => s + r.rating, 0) / n).toFixed(2) : null;
  const neg = reviews.filter((r) => r.rating <= 2);
  const themeCount = {};
  for (const r of neg) for (const th of r.themes) themeCount[th] = (themeCount[th] || 0) + 1;
  const complaintThemes = Object.entries(themeCount).sort((a, b) => b[1] - a[1]).map(([theme, count]) => {
    const re = THEMES[theme];
    const quotes = neg.filter((r) => r.themes.includes(theme)).sort((a, b) => (b.votes || 0) - (a.votes || 0) || b.text.length - a.text.length)
      .slice(0, 3).map((r) => ({ rating: r.rating, country: r.country, version: r.version, quote: sentenceFor(`${r.title}. ${r.text}`, re) }));
    return { theme, count, shareOfNegative: neg.length ? +(count / neg.length).toFixed(3) : 0, quotes };
  });
  const byVersion = {};
  for (const r of reviews) { if (!r.version) continue; (byVersion[r.version] ||= []).push(r.rating); }
  const versions = Object.entries(byVersion).map(([version, rs]) => ({ version, reviews: rs.length, avgRating: +(rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) }))
    .sort((a, b) => cmpVer(b.version, a.version)).slice(0, 8);
  const byCountry = {};
  for (const r of reviews) { (byCountry[r.country] ||= []).push(r.rating); }
  const countries = Object.entries(byCountry).map(([country, rs]) => ({ country, reviews: rs.length, avgRating: +(rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) })).sort((a, b) => b.reviews - a.reviews);
  const dates = reviews.map((r) => r.date).filter(Boolean).sort();
  return {
    type: "app-summary", appId: app.appId, appName: app.name, developer: app.developer, storeUrl: app.url,
    storeRating: app.storeRating, storeRatingCount: app.storeRatingCount, price: app.price, genre: app.genre, currentVersion: app.version,
    reviewsAnalyzed: n, sampleAvgRating: avg, ratingDistribution: dist, negativeReviews: neg.length,
    topComplaints: complaintThemes, ratingByVersion: versions, ratingByCountry: countries,
    period: dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null,
  };
}

export function cmpVer(a, b) {
  const pa = String(a).split(/[.\-]/).map((x) => parseInt(x, 10) || 0), pb = String(b).split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}

// "https://apps.apple.com/us/app/name/id389801252" | "389801252" | "id389801252" | anything else → search term
export function parseAppRef(s) {
  const str = String(s || "").trim();
  if (!str) return null;
  const m = str.match(/(?:^|\/|\bid)(\d{6,12})(?:\b|$)/);
  if (m && (/^\d+$/.test(str) || /^id\d+$/i.test(str) || /apple\.com/.test(str))) {
    const cc = str.match(/apple\.com\/([a-z]{2})\//i);
    return { id: m[1], country: cc ? cc[1].toLowerCase() : null };
  }
  return { term: str };
}

export const COUNTRY_SETS = {
  top10: ["us", "gb", "ca", "au", "de", "fr", "jp", "br", "in", "es"],
  english: ["us", "gb", "ca", "au", "nz", "ie", "in", "sg", "za", "ph"],
  europe: ["gb", "de", "fr", "it", "es", "nl", "se", "pl", "pt", "ie", "at", "be", "ch", "dk", "no", "fi"],
  latam: ["br", "mx", "ar", "co", "cl", "pe"],
  asia: ["jp", "kr", "in", "id", "th", "vn", "ph", "sg", "my", "tw", "hk"],
};

export function expandCountries(list) {
  const out = [];
  for (const c of [].concat(list || ["us"])) {
    const k = String(c).trim().toLowerCase();
    if (COUNTRY_SETS[k]) out.push(...COUNTRY_SETS[k]);
    else if (/^[a-z]{2}$/.test(k)) out.push(k);
  }
  return [...new Set(out.length ? out : ["us"])];
}

export function normalizeEntry(e, country, appId) {
  const rating = parseInt(e?.["im:rating"]?.label, 10);
  if (!rating) return null;
  return {
    type: "review", appId, country,
    reviewId: e.id?.label || null,
    rating,
    title: e.title?.label || "",
    text: e.content?.label || "",
    version: e["im:version"]?.label || null,
    date: e.updated?.label ? new Date(e.updated.label).toISOString() : null,
    author: e.author?.name?.label || null,
    votes: parseInt(e["im:voteCount"]?.label || "0", 10),
    helpful: parseInt(e["im:voteSum"]?.label || "0", 10),
  };
}
