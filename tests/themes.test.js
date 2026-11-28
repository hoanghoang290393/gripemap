import test from "node:test";
import assert from "node:assert/strict";
import { themesOf, summarize, parseAppRef, expandCountries, normalizeEntry, cmpVer } from "../lib/themes.js";

test("themes", () => {
  assert.deepEqual(themesOf("Keeps crashing since the latest update"), ["Crashes & freezes", "Update made it worse"]);
  assert.ok(themesOf("Way too many ads, every 10 seconds").includes("Ads"));
  assert.ok(themesOf("$9.99 per week subscription is a scam").includes("Price & subscription"));
  assert.ok(themesOf("Lost all my notes after sync").includes("Data loss & sync"));
  assert.ok(themesOf("La app se cierra sola").includes("Crashes & freezes"));
  assert.deepEqual(themesOf("Love it, five stars"), []);
});
test("parseAppRef", () => {
  assert.deepEqual(parseAppRef("https://apps.apple.com/gb/app/instagram/id389801252"), { id: "389801252", country: "gb" });
  assert.deepEqual(parseAppRef("389801252"), { id: "389801252", country: null });
  assert.deepEqual(parseAppRef("id389801252"), { id: "389801252", country: null });
  assert.deepEqual(parseAppRef("Duolingo"), { term: "Duolingo" });
  assert.deepEqual(parseAppRef("Top 100 app 2026"), { term: "Top 100 app 2026" });
  assert.equal(parseAppRef("  "), null);
});
test("countries", () => {
  assert.deepEqual(expandCountries(["US", "gb", "us"]), ["us", "gb"]);
  assert.equal(expandCountries(["top10"]).length, 10);
  assert.deepEqual(expandCountries([]), ["us"]);
  assert.deepEqual(expandCountries(["xx1", "zz"]), ["zz"]);
});
test("normalize + summarize", () => {
  const e = (rating, text, version, d) => ({ "im:rating": { label: String(rating) }, id: { label: text }, title: { label: "t" }, content: { label: text }, "im:version": { label: version }, updated: { label: d }, author: { name: { label: "a" } }, "im:voteCount": { label: "2" }, "im:voteSum": { label: "1" } });
  const rs = [e(1, "Crashes on launch. Useless.", "2.1", "2026-11-01T00:00:00Z"), e(2, "Too many ads and it crashes", "2.1", "2026-11-02T00:00:00Z"), e(5, "Great", "2.0", "2026-10-01T00:00:00Z"), { bad: 1 }]
    .map((x) => normalizeEntry(x, "us", "1")).filter(Boolean);
  assert.equal(rs.length, 3);
  for (const r of rs) r.themes = themesOf(r.text);
  const s = summarize({ appId: "1", name: "X" }, rs);
  assert.equal(s.reviewsAnalyzed, 3); assert.equal(s.negativeReviews, 2);
  assert.equal(s.topComplaints[0].theme, "Crashes & freezes"); assert.equal(s.topComplaints[0].count, 2);
  assert.equal(s.ratingByVersion[0].version, "2.1"); assert.equal(s.ratingByVersion[0].avgRating, 1.5);
  assert.deepEqual(s.period, { from: "2026-10-01T00:00:00.000Z", to: "2026-11-02T00:00:00.000Z" });
  assert.ok(cmpVer("10.0", "9.9") > 0);
});
test("AI theme", () => { assert.ok(themesOf("Wish it didn't have AI").includes("AI features")); assert.ok(!themesOf("I said hi to my friend").includes("AI features")); });
