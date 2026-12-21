/** Generator unit tests — fixtures only, no live network. Run: npm test */
import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { validateConfig, parseGithubUsername, deepMerge } from "../tools/lib/config.mjs";
import { normalizeGithubUser, normalizeRepo, selectProjects, readmeExcerpt, fetchGithub } from "../tools/lib/github.mjs";
import { parseCvText, parseCsv, parseLinkedInExport, extractPdfTextBuiltin } from "../tools/lib/documents.mjs";
import { buildProfile, buildKb, validateGenerated, extractStats } from "../tools/lib/build.mjs";

const cfg = {
  identity: { name: "Ada Lovelace", headline: "Engineer", location: "London", since: "Building since 1843", summary: "" },
  urls: { github: "https://github.com/ada", linkedin: "https://www.linkedin.com/in/ada" },
  contact: { email: "ada@example.com", showEmail: false, whatsapp: "+441234567890", showWhatsapp: false },
  projects: { featured: ["engine"], exclude: ["secret"], maxFeatured: 2 },
};
const ghUser = { login: "ada", name: "Ada Lovelace", bio: "First programmer", location: "London", public_repos: 3, followers: 10, html_url: "https://github.com/ada" };
const ghRepos = [
  { name: "engine", full_name: "ada/engine", html_url: "https://github.com/ada/engine", description: "Analytical engine notes", language: "Python", stargazers_count: 5, topics: ["computing"], updated_at: "2026-01-01", fork: false },
  { name: "secret", full_name: "ada/secret", html_url: "https://github.com/ada/secret", description: "x", language: "Go", stargazers_count: 99, topics: [], updated_at: "2026-01-02", fork: false },
  { name: "poetry", full_name: "ada/poetry", html_url: "https://github.com/ada/poetry", description: "Poems", language: "Ruby", stargazers_count: 1, topics: ["writing"], updated_at: "2025-01-01", fork: false },
];
const sources = () => ({
  github: { profile: normalizeGithubUser(ghUser), repos: ghRepos.map(normalizeRepo), readmes: { engine: "Engine readme excerpt about computation." } },
  cv: parseCvText(`Ada Lovelace\n\nPROFESSIONAL SUMMARY\nPioneer of computing and algorithms.\n\nPROFESSIONAL EXPERIENCE\nAnalytical Engines Ltd | Lead Engineer | Jan 1840 – Present\n • Designed algorithms saving $2 million in computation.\n • Wrote the first program.\n\nSKILLS\nMathematics, Algorithms, Python`),
});

test("config validation: identity, github parsing, privacy warnings", () => {
  assert.equal(parseGithubUsername("https://github.com/piyush-personalProject"), "piyush-personalProject");
  assert.equal(parseGithubUsername("@ada"), "ada");
  assert.equal(parseGithubUsername("not a user!"), null);
  assert.ok(validateConfig({}).errors.some((e) => e.includes("identity.name")));
  const { errors, warnings } = validateConfig(cfg);
  assert.deepEqual(errors, []);
  assert.ok(warnings.some((w) => w.includes("showEmail")));
  assert.ok(validateConfig({ identity: { name: "X" }, contact: { showEmail: true, email: "bad" } }).errors.length);
});

test("github normalization + featured/exclude selection", () => {
  const repos = ghRepos.map(normalizeRepo);
  const picked = selectProjects(repos, cfg.projects);
  assert.deepEqual(picked.map((r) => r.name), ["engine", "poetry"]); // secret excluded despite stars
  assert.equal(readmeExcerpt("# Title\n\n![badge](x)\nReal **content** here."), "Real content here.");
});

test("fetchGithub uses injected fetch (no network)", async () => {
  const fake = async (url) => ({
    ok: true,
    json: async () => url.endsWith("/users/ada") ? ghUser : ghRepos,
    text: async () => "# Engine\n\nReadme body text.",
  });
  const out = await fetchGithub("ada", { fetchImpl: fake, featured: ["engine"] });
  assert.equal(out.profile.login, "ada");
  assert.equal(out.repos.length, 3);
  assert.match(out.readmes.engine, /Readme body/);
});

test("CV text parsing: summary, roles, bullets, skills", () => {
  const cv = sources().cv;
  assert.match(cv.summary, /Pioneer of computing/);
  assert.equal(cv.roles.length, 1);
  assert.equal(cv.roles[0].company, "Analytical Engines Ltd");
  assert.equal(cv.roles[0].current, true);
  assert.equal(cv.roles[0].bullets.length, 2);
  assert.ok(cv.skills.includes("Algorithms"));
});

test("LinkedIn export zip + CSV parsing", () => {
  const csv = 'Company Name,Title,Started On,Finished On,Description\n"Engines, Inc",Lead,Jan 1840,,"Built things\nShipped more"';
  assert.equal(parseCsv(csv)[0]["Company Name"], "Engines, Inc");
  // Build a minimal stored-method zip in memory
  const name = Buffer.from("Positions.csv"), data = Buffer.from(csv);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length + name.length, 12);
  eocd.writeUInt32LE(local.length + name.length + data.length, 16);
  const zip = Buffer.concat([local, name, data, central, name, eocd]);
  const li = parseLinkedInExport(zip);
  assert.equal(li.roles[0].company, "Engines, Inc");
  assert.equal(li.roles[0].current, true);
});

test("builtin PDF text extractor reads FlateDecode Tj streams", () => {
  const stream = zlib.deflateSync(Buffer.from("BT (Hello Twin) Tj ET"));
  const pdf = Buffer.concat([Buffer.from("%PDF-1.4\nstream\n"), stream, Buffer.from("\nendstream\n%%EOF")]);
  assert.match(extractPdfTextBuiltin(pdf), /Hello Twin/);
});

test("buildProfile: schema shape, privacy gate placeholders, preserved fragments", () => {
  const existing = { howBuilt: { html: "<section id=\"how-built\">keep me</section>" }, walkthrough: { html: "<section id=\"code-walkthrough\">keep too</section>" } };
  const p = buildProfile(cfg, sources(), existing);
  assert.equal(p.person.name, "Ada Lovelace");
  assert.equal(p.contact.email, "hello@example.com"); // showEmail false -> placeholder, real email NOT published
  assert.equal(p.contact.whatsapp, "+10000000000");
  assert.ok(!JSON.stringify(p).includes("ada@example.com"));
  assert.equal(p.howBuilt.html, existing.howBuilt.html);
  assert.equal(p.experience.roles[0].company, "Analytical Engines Ltd");
  assert.equal(p.projects.articlesHtml.length, 2);
  assert.equal(p.hero.stats.length, 4);
  assert.equal(p.ask.suggestions.length, 7);
});

test("privacy gate publishes only when flags true; overrides merge last", () => {
  const shown = { ...cfg, contact: { email: "ada@example.com", showEmail: true, whatsapp: "+441234567890", showWhatsapp: true },
    overrides: { hero: { lede: "Custom lede" }, person: { role: "Chief Engineer" } } };
  const p = buildProfile(shown, sources(), null);
  assert.equal(p.contact.email, "ada@example.com");
  assert.equal(p.contact.whatsapp, "+441234567890");
  assert.equal(p.hero.lede, "Custom lede");
  assert.equal(p.person.role, "Chief Engineer");
  assert.deepEqual(deepMerge({ a: { b: 1, c: 2 } }, { a: { c: 3 } }), { a: { b: 1, c: 3 } });
});

test("buildKb: chunk schema, ids, contact only when shown", () => {
  const p = buildProfile(cfg, sources(), null);
  const kb = buildKb(cfg, sources(), p);
  const ids = kb.map((c) => c.id);
  assert.ok(ids.includes("overview") && ids.includes("engine") && ids.includes("skills"));
  const contact = kb.find((c) => c.id === "contact");
  assert.ok(contact && !contact.answer.includes("ada@example.com")); // hidden email not in KB either
  for (const c of kb) assert.deepEqual(Object.keys(c).sort(), ["answer", "from", "id", "keywords", "snippet", "title"]);
  assert.deepEqual(validateGenerated(p, kb).errors, []);
});

test("extractStats pulls metrics from bullets, pads to 4", () => {
  const stats = extractStats([{ bullets: ["Saved $2 million and cut time by 50% for 15,000 daily batches"] }], null);
  assert.equal(stats.length, 4);
  assert.ok(stats.some((s) => s.numHtml.includes("$2")));
});
