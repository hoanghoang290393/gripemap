// Destination checks on the public site; screenshots in kiem/bang-chung/.
import { chromium, webkit, BASE } from "./_pw.mjs";
const OUT = "kiem/bang-chung", row = process.argv[2], R = {};
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: false });
async function runReport(p, term) {
  await p.fill("#q", term);
  await p.click("#go");
  await p.waitForSelector("#sugg button", { timeout: 20000 });
  await p.locator("#sugg button").first().click();
  await p.waitForSelector(".theme", { timeout: 90000 });
}
const b = await chromium.launch();
if (!row || row === "D01" || row === "D03") {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(row === "D03" ? "https://gripemap.macappkit.com/" : BASE, { waitUntil: "networkidle" });
  await runReport(p, row === "D03" ? "Spotify" : "Duolingo");
  const n = await p.locator(".theme").count(), q = await p.locator(".theme blockquote, .theme q, .theme .quote").count();
  await p.locator(".theme").first().scrollIntoViewIfNeeded(); await shot(p, row || "D01");
  console.log(row || "D01", "themes", n, "quotes", q); R.D01 = n > 0 && q > 0;
}
if (!row || row === "D04") {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(BASE + "apps/", { waitUntil: "networkidle" });
  const links = await p.locator("a[href$='.html']").count();
  await p.locator("a[href$='.html']:not([href*=privacy]):not([href*=thanks])").first().click(); await p.waitForLoadState("networkidle");
  const h1 = await p.locator("h1").textContent(); const quotes = await p.locator("blockquote").count();
  await shot(p, "D04"); console.log("D04 index links", links, "page", h1, "quotes", quotes);
}
if (!row || row === "D05") {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto("https://buy.polar.sh/polar_cl_3VGiMUybPFHaQdVybIRZjdWTqXgnf3X1hLXeP2hpJuR", { waitUntil: "domcontentloaded", timeout: 60000 }); await p.waitForTimeout(6000);
  await p.waitForTimeout(2500); const t = await p.locator("body").innerText();
  await shot(p, "D05"); console.log("D05 Gripemap:", /Gripemap Pro/.test(t), "$19:", /\$19/.test(t));
}
if (!row || row === "D06") {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  await p.goto(BASE, { waitUntil: "networkidle" });
  await p.click("#licBtn"); await p.fill("#licDlg input", "GRIPE-NOT-A-REAL-KEY-0000");
  await p.locator("#licDlg button:has-text('Activate')").first().click();
  await p.waitForTimeout(5000); const t = await p.locator("#licDlg").innerText().catch(() => "");
  await shot(p, "D06"); console.log("D06 dialog:", t.replace(/\s+/g, " ").slice(-200));
}
await b.close();
if (!row || row === "D02") {
  const w = await webkit.launch(); const p = await w.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await p.goto(BASE + "?app=479516143&cc=gb", { waitUntil: "networkidle" });
  await p.waitForSelector(".theme", { timeout: 90000 });
  const of = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await p.locator(".theme").first().scrollIntoViewIfNeeded(); await shot(p, "D02");
  console.log("D02 webkit 390 themes", await p.locator(".theme").count(), "overflow px", of); await w.close();
}
