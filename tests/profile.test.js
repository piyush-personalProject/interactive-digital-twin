/**
 * Schema validation for data/profile.json and data/kb.json, plus
 * rendered-structure checks (section order, stats, contact buttons).
 * Run: npm test
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderNav, renderHero } from "../js/render/hero.js";
import { renderAsk, renderExperience, renderProjects, renderSkills, renderContact, renderFooter } from "../js/render/sections.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = JSON.parse(fs.readFileSync(path.join(root, "data/profile.json"), "utf8"));
const kb = JSON.parse(fs.readFileSync(path.join(root, "data/kb.json"), "utf8"));

function isNonEmptyString(v){ return typeof v === "string" && v.trim().length > 0; }

test("profile.json has the required top-level sections", () => {
  for (const key of ["meta","person","links","contact","nav","hero","ask","howBuilt",
                     "walkthrough","experience","projects","skills","contactSection","footer"]) {
    assert.ok(profile[key] !== undefined, `profile.${key} missing`);
  }
  assert.ok(isNonEmptyString(profile.meta.title));
  assert.ok(isNonEmptyString(profile.meta.description));
  assert.ok(isNonEmptyString(profile.person.name));
});

test("profile contact details are well-formed", () => {
  assert.match(profile.contact.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
  assert.match(profile.contact.whatsapp, /^\+\d{8,15}$/);
  assert.ok(isNonEmptyString(profile.contact.whatsappDisplay));
  assert.ok(isNonEmptyString(profile.contact.emailSubject));
  assert.ok(isNonEmptyString(profile.contact.whatsappText));
  for (const url of Object.values(profile.links)) assert.match(url, /^https:\/\//);
});

test("hero has 4 stats and 4 system-card steps", () => {
  assert.equal(profile.hero.stats.length, 4);
  assert.equal(profile.hero.systemCard.steps.length, 4);
  for (const s of profile.hero.stats) {
    assert.ok(isNonEmptyString(s.numHtml) && isNonEmptyString(s.label));
  }
});

test("experience roles are complete and ordered newest-first as authored", () => {
  assert.equal(profile.experience.roles.length, 5);
  for (const r of profile.experience.roles) {
    for (const f of ["company","title","when"]) assert.ok(isNonEmptyString(r[f]), f);
    assert.ok(Array.isArray(r.bulletsHtml) && r.bulletsHtml.length >= 1);
    assert.ok(r.bulletsHtml.every(isNonEmptyString));
  }
  assert.equal(profile.experience.roles[0].current, true);
});

test("Standard Chartered experience uses Principal Engineer intraday wording", () => {
  const role = profile.experience.roles[0];
  assert.equal(role.company, "Standard Chartered");
  assert.equal(role.title, "Principal Engineer · Singapore");
  assert.equal(role.when, "Apr 2022 — Present");
  assert.ok(role.bulletsHtml[0].includes(
    "Acting as Principal Engineer for the intraday market risk system"));
  assert.equal(role.bulletsHtml.length, 1);
  assert.ok(!JSON.stringify(role).includes("precious metals"));
  assert.ok(!JSON.stringify(role).includes("desks"));
  assert.ok(!JSON.stringify(role).includes("15,000"));
  assert.ok(!JSON.stringify(role).includes("$2M"));
});

test("projects and skills are complete", () => {
  assert.equal(profile.projects.articlesHtml.length, 5);
  assert.ok(profile.projects.articlesHtml.every((a) => a.includes("<article")));
  assert.ok(isNonEmptyString(profile.projects.miniProjectHtml));
  assert.equal(profile.skills.rows.length, 4);
  for (const row of profile.skills.rows) {
    assert.ok(isNonEmptyString(row.titleHtml) && isNonEmptyString(row.blurbHtml));
    assert.ok(row.tags.length >= 3 && row.tags.every((t) => isNonEmptyString(t.label)));
  }
});

test("ask section config is complete", () => {
  assert.equal(profile.ask.suggestions.length, 7);
  assert.ok(profile.ask.suggestions.every(isNonEmptyString));
  assert.equal(profile.ask.traceSteps.length, 4);
  assert.deepEqual(profile.ask.traceSteps.map((s) => s.step),
    ["retrieve","rerank","generate","check"]);
  for (const f of ["welcomeHtml","autoQuestion","refusalHtml","sourcesEmptyHtml"]) {
    assert.ok(isNonEmptyString(profile.ask[f]), f);
  }
});

test("kb.json chunks conform to the twin schema", () => {
  assert.ok(Array.isArray(kb) && kb.length > 0);
  const ids = new Set();
  for (const chunk of kb) {
    assert.deepEqual(Object.keys(chunk).sort(),
      ["answer","from","id","keywords","snippet","title"], `chunk ${chunk.id} keys`);
    assert.ok(!ids.has(chunk.id), `duplicate id ${chunk.id}`);
    ids.add(chunk.id);
  }
});

test("rendered sections appear with how-built last before contact", () => {
  const page = renderNav(profile) + renderHero(profile) + renderAsk(profile) +
    renderExperience(profile) + renderProjects(profile) + renderSkills(profile) +
    profile.howBuilt.html + profile.walkthrough.html + renderContact(profile) + renderFooter(profile);
  const order = ['id="top"','id="ask"','id="experience"','id="projects"','id="skills"',
                 'id="how-built"','id="code-walkthrough"','id="contact"'];
  let last = -1;
  for (const marker of order) {
    const idx = page.indexOf(marker);
    assert.ok(idx > last, `${marker} out of order`);
    last = idx;
  }
});

test("index.html shell references only relative local assets that exist", () => {
  const shell = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const refs = [...shell.matchAll(/(?:href|src)="(css\/[^"]+|js\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 6, "shell should link css/js assets");
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.join(root, ref)), `missing asset ${ref}`);
  }
  assert.ok(shell.includes('type="module"'), "ES module entry point");
});
