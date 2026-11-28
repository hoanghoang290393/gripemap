// No horizontal overflow, side margin >= 16px for text blocks, at 320/390/768/1280, light + dark.
import { chromium, BASE } from "./_pw.mjs";
import fs from "node:fs";
const out = process.env.SHOTS || "/tmp/gm-kiem"; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(); let fail = 0;
for (const scheme of ["light", "dark"]) for (const w of [320, 390, 768, 1280]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme });
  for (const path of ["", "apps/"]) {
    await p.goto(BASE + path, { waitUntil: "networkidle" });
    const r = await p.evaluate(() => {
      const W = document.documentElement.clientWidth, issues = [];
      if (document.documentElement.scrollWidth > W + 1) issues.push("overflow " + document.documentElement.scrollWidth);
      for (const el of document.querySelectorAll("h1,h2,h3,p,li,button,a.btn")) {
        const rc = el.getBoundingClientRect(); if (!rc.width || getComputedStyle(el).visibility === "hidden") continue;
        if (rc.left < 15.5 || W - rc.right < 15.5) { if (!el.closest("nav,header")) issues.push(`${el.tagName} "${el.textContent.trim().slice(0, 30)}" L${Math.round(rc.left)} R${Math.round(W - rc.right)}`); }
      }
      return issues.slice(0, 5);
    });
    await p.screenshot({ path: `${out}/${scheme}-${w}-${path ? "apps" : "home"}.png` });
    console.log(`${scheme} ${w} /${path}: ${r.length ? "FAIL " + r.join("; ") : "ok"}`); if (r.length) fail++;
  }
  await p.close();
}
await b.close(); process.exit(fail ? 1 : 0);
