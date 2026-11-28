import { POLAR_API, POLAR_ORG_ID, POLAR_BENEFIT_ID } from "./config.js";
const KEY = "gripemap.license";
const GRACE = 14 * 864e5, RECHECK = 7 * 864e5;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const write = (v) => (v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY));

async function post(path, body) {
  const r = await fetch(`${POLAR_API}/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, j };
}

export function isPro() {
  const l = read();
  return !!(l && l.ok && l.key && (l.checkedAt || 0) <= Date.now() + 60e3 && Date.now() - (l.checkedAt || 0) < RECHECK + GRACE);
}
export const licenseInfo = () => read();

export async function activate(rawKey) {
  const key = String(rawKey || "").trim();
  if (!key) return { ok: false, error: "Paste the license key from your Polar receipt email." };
  let res;
  try { res = await post("activate", { key, organization_id: POLAR_ORG_ID, label: `browser ${navigator.platform || ""}`.trim() }); }
  catch { return { ok: false, error: "Couldn't reach the license server. Check your connection and try again." }; }
  if (res.status === 404) return { ok: false, error: "That key wasn't recognised. Copy it again from your receipt email (it starts with GRIPE-)." };
  if (res.status === 403) return { ok: false, error: "This key is already active on 3 browsers. Deactivate one from the Polar customer portal, then try again." };
  if (res.status >= 300 || !res.j) return { ok: false, error: `The license server said no (${res.status}). Try again in a minute.` };
  const lk = res.j.license_key || {};
  if (lk.benefit_id && lk.benefit_id !== POLAR_BENEFIT_ID) return { ok: false, error: "That key belongs to a different product." };
  if (lk.status && lk.status !== "granted") return { ok: false, error: "This key has been revoked or disabled." };
  write({ ok: true, key, activationId: res.j.id, checkedAt: Date.now(), tail: key.slice(-6) });
  return { ok: true };
}

export async function revalidate() {
  const l = read();
  if (!l?.ok) return;
  if ((l.checkedAt || 0) > Date.now() + 60e3) { write(null); return; }
  if (Date.now() - (l.checkedAt || 0) < RECHECK) return;
  try {
    const res = await post("validate", { key: l.key, organization_id: POLAR_ORG_ID, activation_id: l.activationId });
    if (res.status === 404 || res.status === 403 || res.status === 422 || (res.j && res.j.status && res.j.status !== "granted")) { write(null); return; }
    if (res.status < 300 && (!res.j?.benefit_id || res.j.benefit_id === POLAR_BENEFIT_ID) && (!res.j?.status || res.j.status === "granted")) write({ ...l, checkedAt: Date.now() });
  } catch { /* offline: grace period applies */ }
}

export async function deactivate() {
  const l = read();
  if (l?.activationId) { try { await post("deactivate", { key: l.key, organization_id: POLAR_ORG_ID, activation_id: l.activationId }); } catch {} }
  write(null);
}
