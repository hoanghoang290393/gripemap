// End-to-end in a real browser against Apple's live endpoints; Polar is faked. node tests/e2e.mjs [shotsDir]
import { createRequire } from "node:module";
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const { chromium } = require("/Users/hoangtrinh/Desktop/APP/CHROME/Rowpilot/node_modules/playwright");
const ROOT = path.resolve("docs"); const SHOTS = process.argv[2];
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".xml": "application/xml" };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end("nf"); } s.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(s); });
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ channel: "chromium" });
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); };
for (const scheme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: scheme, deviceScaleFactor: SHOTS ? 2 : 1 });
  const errors = []; const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); p.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("itunes.apple.com") && !r.url().includes("api.polar.sh")) errors.push(`${r.status()} ${r.url()}`); });
  await ctx.route("https://api.polar.sh/**", async (route) => {
    const u = route.request().url(); const body = JSON.parse(route.request().postData() || "{}");
    if (u.endsWith("/activate")) {
      if (body.key === "GRIPE-GOOD") return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "act1", license_key: { status: "granted", benefit_id: "75596850-8576-4241-be70-3edf76539b47" } }) });
      if (body.key === "GRIPE-OTHER") return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "x", license_key: { status: "granted", benefit_id: "nope" } }) });
      return route.fulfill({ status: 404, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" });
    }
    return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*" }, body: "" });
  });
  await p.goto(base);
  await p.fill("#q", "Notion");
  await p.click("#go");
  await p.waitForSelector("#sugg button", { timeout: 20000 });
  ok(`${scheme}: search suggestions`, (await p.locator("#sugg button").count()) >= 1);
  await p.locator("#sugg button").first().click();
  await p.waitForSelector(".theme", { timeout: 60000 });
  const themes = await p.locator(".theme").count();
  ok(`${scheme}: report themes`, themes >= 3, `${themes} themes`);
  ok(`${scheme}: url updated`, /app=\d+/.test(p.url()));
  const free = await p.locator("#revBox .rev").count();
  ok(`${scheme}: free review cap 25`, free <= 25 && free > 0, `${free}`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/report-${scheme}.png`, fullPage: false });
  // overflow check
  const over = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length);
  ok(`${scheme}: no horizontal overflow 1280`, over === 0, `${over}`);
  // locked features
  await p.locator("#presets .chip").first().click();
  ok(`${scheme}: preset locked → upsell`, await p.locator("#licDlg[open]").count() === 1);
  await p.fill("#licDlg input", "GRIPE-NOPE"); await p.getByRole("button", { name: "Activate" }).click();
  await p.locator("#licDlg .err").waitFor(); ok(`${scheme}: bad key message`, /wasn't recognised/.test(await p.locator("#licDlg .err").innerText()));
  await p.fill("#licDlg input", "GRIPE-OTHER"); await p.getByRole("button", { name: "Activate" }).click();
  await p.waitForFunction(() => /different product/.test(document.querySelector("#licDlg .err")?.innerText || ""));
  ok(`${scheme}: wrong product rejected`, true);
  await p.fill("#licDlg input", "GRIPE-GOOD"); await p.getByRole("button", { name: "Activate" }).click();
  await p.locator("#licDlg .ok").waitFor(); ok(`${scheme}: good key activates`, true);
  await p.click("#licClose");
  ok(`${scheme}: header shows Pro`, (await p.locator("#licBtn").innerText()).includes("Pro"));
  // Pro: compare 2 apps across 2 countries
  await p.locator("#presets .chip", { hasText: "English" }).click();
  await p.check("#cmp");
  for (const name of ["Notion", "Evernote"]) { await p.fill("#q", name); await p.click("#go"); await p.waitForSelector("#sugg button"); await p.locator("#sugg button").first().click(); }
  // trim countries to keep the test quick: remove preset again
  await p.locator("#presets .chip", { hasText: "English" }).click();
  await p.getByRole("button", { name: /Compare 2 apps/ }).click();
  await p.waitForSelector("table.compare", { timeout: 90000 });
  ok(`${scheme}: compare table`, (await p.locator("table.compare tr").count()) === 3);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/compare-${scheme}.png` });
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "CSV" }).click()]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  ok(`${scheme}: CSV export`, csv.split("\n").length > 100 && csv.includes("appName"), `${csv.split("\n").length} lines`);
  // shared link reload (free path, new context without license)
  ok(`${scheme}: no page errors`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
// mobile
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: SHOTS ? 3 : 1 });
const mp = await m.newPage();
await mp.goto(base + "?app=1232780281&cc=us");
await mp.waitForSelector(".theme", { timeout: 60000 });
const overM = await mp.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((e) => e.tagName + "." + e.className + ":" + (e.innerText||"").slice(0,30) + "@" + Math.round(e.getBoundingClientRect().right)).slice(0, 5));
ok("mobile: shared link auto-runs", true);
ok("mobile: no horizontal overflow 390", overM.length === 0, overM.join(","));
if (SHOTS) await mp.screenshot({ path: `${SHOTS}/mobile.png` });
await m.close(); await b.close(); srv.close();
for (const r of results) console.log(r.join("  "));
const fails = results.filter((r) => r[0] === "FAIL").length; console.log(`\n${results.length - fails}/${results.length} passed`); process.exit(fails ? 1 : 0);
