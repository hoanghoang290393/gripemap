// Home page load (load event) <= 2.5 s, median of 3 cold loads.
import { chromium, BASE } from "./_pw.mjs";
const b = await chromium.launch(); const t = [];
for (let i = 0; i < 3; i++) {
  const c = await b.newContext(); const p = await c.newPage();
  const t0 = Date.now(); await p.goto(BASE + "?nocache=" + Date.now(), { waitUntil: "load" }); t.push(Date.now() - t0); await c.close();
}
await b.close(); t.sort((a, b) => a - b);
console.log("loads ms", t.join(", "), "median", t[1]); process.exit(t[1] <= 2500 ? 0 : 1);
