// Every internal link + asset on the home page and the apps index answers 200.
import { BASE } from "./_pw.mjs";
const seen = new Set(), bad = [];
async function page(u) {
  const html = await (await fetch(u)).text();
  for (const m of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    const abs = new URL(m[1], u).href.replace("https://gripemap.macappkit.com/", BASE);
    if (abs.startsWith("mailto:")) continue;
    seen.add(abs);
  }
}
await page(BASE); await page(BASE + "apps/");
for (const u of seen) {
  const r = await fetch(u, { method: "GET", redirect: "follow" }).catch((e) => ({ status: String(e) }));
  if (r.status !== 200) bad.push(`${r.status} ${u}`);
}
console.log(`checked ${seen.size} links, broken ${bad.length}`); bad.forEach((b) => console.log(" ", b));
process.exit(bad.length ? 1 : 0);
