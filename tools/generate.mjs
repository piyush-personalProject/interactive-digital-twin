#!/usr/bin/env node
/* Auto-build data/profile.json + data/kb.json from twin.config.json.
 *
 *   node tools/generate.mjs [--config twin.config.json] [--out data]
 *                           [--dry-run] [--force] [--no-github]
 *
 * Sources: GitHub public API (urls.github), CV PDF (cv.path/url),
 * LinkedIn official data export zip / profile PDF (linkedinExport.path).
 * LinkedIn URL is stored/displayed only — never scraped.
 * Safe default: refuses to overwrite existing data/*.json without
 * --force; with --force, previous files are backed up to <out>/.backup/.
 * Editorial fragments (howBuilt/walkthrough) are preserved from the
 * existing profile.json; config.overrides are deep-merged last. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./lib/config.mjs";
import { fetchGithub } from "./lib/github.mjs";
import { extractPdfText, parseCvText, parseLinkedInExport } from "./lib/documents.mjs";
import { buildProfile, buildKb, validateGenerated } from "./lib/build.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const dryRun = args.includes("--dry-run");
const force = args.includes("--force");
const configPath = path.resolve(root, opt("--config", "twin.config.json"));
const outDir = path.resolve(root, opt("--out", "data"));

async function main() {
  const { cfg, warnings } = loadConfig(configPath);
  const notes = [...warnings];
  const sources = {};

  if (cfg.urls?.github && !args.includes("--no-github")) {
    sources.github = await fetchGithub(cfg.urls.github, { featured: cfg.projects?.featured || [] });
    notes.push(`GitHub: @${sources.github.profile.login}, ${sources.github.repos.length} repos, ` +
      `${Object.keys(sources.github.readmes).length} featured README(s)`);
  }
  const cvRef = cfg.cv?.path || cfg.cv?.url;
  if (cvRef) {
    try {
      let text;
      if (cfg.cv.url) {
        const res = await fetch(cfg.cv.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        text = extractPdfText(Buffer.from(await res.arrayBuffer()));
      } else {
        text = extractPdfText(path.resolve(path.dirname(configPath), cfg.cv.path));
      }
      sources.cv = parseCvText(text);
      notes.push(`CV: ${sources.cv.roles.length} role(s), summary ${sources.cv.summary ? "found" : "not found"}, ${sources.cv.skills.length} skill(s)`);
    } catch (e) { notes.push(`CV: SKIPPED (${e.message})`); }
  }
  if (cfg.linkedinExport?.path) {
    try {
      const p = path.resolve(path.dirname(configPath), cfg.linkedinExport.path);
      sources.linkedin = /\.pdf$/i.test(p)
        ? parseCvText(extractPdfText(p))
        : parseLinkedInExport(fs.readFileSync(p));
      notes.push(`LinkedIn export: ${sources.linkedin.roles.length} role(s), ${sources.linkedin.skills.length} skill(s)`);
    } catch (e) { notes.push(`LinkedIn export: SKIPPED (${e.message})`); }
  }

  const existingPath = path.join(outDir, "profile.json");
  const existing = fs.existsSync(existingPath) ? JSON.parse(fs.readFileSync(existingPath, "utf8")) : null;
  if (existing?.howBuilt?.html || existing?.walkthrough?.html)
    notes.push("Editorial fragments preserved from existing profile.json (howBuilt/walkthrough)");

  const profile = buildProfile(cfg, sources, existing);
  const kb = buildKb(cfg, sources, profile);
  const { errors, warnings: genWarnings } = validateGenerated(profile, kb);
  if (errors.length) throw new Error("Generated output failed validation:\n - " + errors.join("\n - "));

  const files = { "profile.json": JSON.stringify(profile, null, 2) + "\n", "kb.json": JSON.stringify(kb, null, 2) + "\n" };
  console.log("Sources:\n - " + notes.join("\n - "));
  console.log(`\nGenerated: profile (${profile.experience.roles.length} roles, ${profile.projects.articlesHtml.length} projects, ` +
    `${profile.hero.stats.length} stats) + kb (${kb.length} chunks: ${kb.map((c) => c.id).join(", ")})`);
  if (genWarnings.length) console.log("Warnings:\n - " + genWarnings.join("\n - "));

  console.log("\nReview checklist before publishing:");
  console.log(` [ ] Privacy: email ${cfg.contact?.showEmail === true ? "WILL publish (" + cfg.contact.email + ")" : "hidden (placeholder)"}; ` +
    `WhatsApp ${cfg.contact?.showWhatsapp === true ? "WILL publish (" + cfg.contact.whatsapp + ")" : "hidden (placeholder)"}`);
  console.log(" [ ] Read every kb.json answer — the twin quotes them verbatim");
  console.log(" [ ] Check hero stats, experience bullets and skills rows; curate via config.overrides");
  console.log(" [ ] Run npm test, then npm run serve and ask the twin a few questions");

  if (dryRun) { console.log(`\nDry run — nothing written. Would write: ${Object.keys(files).map((f) => path.join(outDir, f)).join(", ")}`); return; }
  const targets = Object.keys(files).map((f) => path.join(outDir, f));
  const existingTargets = targets.filter((t) => fs.existsSync(t));
  if (existingTargets.length && !force)
    throw new Error(`Refusing to overwrite ${existingTargets.join(", ")} without --force (use --dry-run to preview, --out <dir> for a side-by-side copy)`);
  fs.mkdirSync(outDir, { recursive: true });
  if (existingTargets.length) {
    const backup = path.join(outDir, ".backup", new Date().toISOString().replace(/[:.]/g, "-"));
    fs.mkdirSync(backup, { recursive: true });
    for (const t of existingTargets) fs.copyFileSync(t, path.join(backup, path.basename(t)));
    console.log(`Backed up previous data to ${backup}`);
  }
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(outDir, name), content);
  console.log(`Wrote ${targets.join(", ")}`);
}

main().catch((e) => { console.error("generate failed:", e.message); process.exit(1); });
