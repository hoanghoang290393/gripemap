import { webkit, BASE } from "./_pw.mjs";
const b = await webkit.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(BASE, { waitUntil: "networkidle" }); await p.fill("#q", "Spotify"); await p.click("#go");
await p.waitForSelector("#sugg button", { timeout: 20000 }); await p.locator("#sugg button").first().click();
await p.waitForSelector(".theme", { timeout: 90000 }); await p.locator(".theme").first().scrollIntoViewIfNeeded();
await p.screenshot({ path: "kiem/bang-chung/D03.png" });
console.log("D03 webkit 1440 themes", await p.locator(".theme").count(), "quotes", await p.locator(".theme blockquote").count()); await b.close();
