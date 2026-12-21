/* Config loading/validation + small shared helpers for the generator.
   Zero dependencies. */
import fs from "node:fs";

export function parseGithubUsername(value) {
  if (!value || typeof value !== "string") return null;
  const v = value.trim().replace(/\/+$/, "");
  const m = v.match(/github\.com\/([^/?#]+)/i);
  const name = m ? m[1] : v.replace(/^@/, "");
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(name) ? name : null;
}

export function validateConfig(cfg) {
  const errors = [];
  const warnings = [];
  if (!cfg || typeof cfg !== "object") return { errors: ["config must be a JSON object"], warnings };
  const id = cfg.identity || {};
  if (!id.name || !String(id.name).trim()) errors.push("identity.name is required");
  const urls = cfg.urls || {};
  if (urls.github && !parseGithubUsername(urls.github)) errors.push(`urls.github is not a valid GitHub URL/username: ${urls.github}`);
  if (!urls.github && !cfg.cv?.path && !cfg.cv?.url && !cfg.linkedinExport?.path)
    warnings.push("no data source configured (urls.github, cv, linkedinExport all empty) — output will be mostly placeholders");
  if (urls.linkedin && !/^https:\/\/(www\.)?linkedin\.com\//.test(urls.linkedin))
    warnings.push("urls.linkedin does not look like a LinkedIn URL (stored/displayed only; never scraped)");
  const c = cfg.contact || {};
  if (c.showEmail === true && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email || ""))
    errors.push("contact.showEmail is true but contact.email is missing/invalid");
  if (c.showWhatsapp === true && !/^\+\d{8,15}$/.test(String(c.whatsapp || "").replace(/[\s-]/g, "")))
    errors.push("contact.showWhatsapp is true but contact.whatsapp must be +<country><number>, 8-15 digits");
  if (c.email && c.showEmail !== true) warnings.push("contact.email set but showEmail is not true — email will NOT be published (privacy gate)");
  if (c.whatsapp && c.showWhatsapp !== true) warnings.push("contact.whatsapp set but showWhatsapp is not true — number will NOT be published (privacy gate)");
  const p = cfg.projects || {};
  if (p.featured !== undefined && !Array.isArray(p.featured)) errors.push("projects.featured must be an array");
  if (p.exclude !== undefined && !Array.isArray(p.exclude)) errors.push("projects.exclude must be an array");
  return { errors, warnings };
}

export function loadConfig(path) {
  const cfg = JSON.parse(fs.readFileSync(path, "utf8"));
  const { errors, warnings } = validateConfig(cfg);
  if (errors.length) throw new Error("Invalid twin.config.json:\n - " + errors.join("\n - "));
  return { cfg, warnings };
}

/** Deep-merge `over` onto `base` (plain objects merge, arrays/scalars replace). Returns new object. */
export function deepMerge(base, over) {
  if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
  const out = { ...(base && typeof base === "object" && !Array.isArray(base) ? base : {}) };
  for (const [k, v] of Object.entries(over)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])
      ? deepMerge(out[k], v) : v;
  }
  return out;
}

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item";
export const initials = (name) => String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";
export const firstName = (name) => String(name).trim().split(/\s+/)[0] || name;
export function truncate(s, n) {
  s = String(s || "").replace(/\s+/g, " ").trim();
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
}
