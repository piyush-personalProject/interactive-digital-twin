/* Normalize sources (GitHub + CV + LinkedIn export) into the exact
   data/profile.json + data/kb.json schemas the site renders.
   Editorial HTML fragments (howBuilt/walkthrough) are merge-preserved
   from the existing profile.json when present; config.overrides win last. */
import { esc, slug, initials, firstName, truncate, deepMerge } from "./config.mjs";
import { selectProjects, languageSkills } from "./github.mjs";

const STOP = new Set("the a an and or of to in for with on at by from as is are was were be been this that it its into over per via using used use".split(" "));
export function keywordsFrom(...texts) {
  const words = texts.join(" ").toLowerCase().replace(/[^a-z0-9+#. -]/g, " ").split(/[\s-]+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
  return [...new Set(words)].slice(0, 28).join(" ");
}

export function extractStats(roles, github) {
  const stats = [];
  const seen = new Set();
  const metricRe = /(\$[\d][\d,.]*\s?(?:million|billion|[MBK])?\+?|\d[\d,]{2,}\+?\s?(?:daily|users|requests|transactions|batches)?|\d+(?:\.\d+)?%\+?|\d+\s?(?:hours?|minutes?|ms|seconds?)\b[^.]{0,40})/gi;
  for (const r of roles) for (const b of r.bullets || []) {
    for (const m of b.matchAll(metricRe)) {
      const num = m[0].trim();
      if (seen.has(num.toLowerCase()) || stats.length >= 4) continue;
      seen.add(num.toLowerCase());
      stats.push({ numHtml: esc(num.replace(/\s+(daily|users|requests|transactions|batches).*$/i, "")), label: truncate(b, 90) });
    }
  }
  const fillers = github ? [
    { numHtml: String(github.profile.publicRepos), label: "public repositories on GitHub" },
    { numHtml: String(github.repos.reduce((a, r) => a + r.stars, 0)), label: "GitHub stars across public projects" },
    { numHtml: String(roles.length), label: "roles across my career so far" },
  ] : [{ numHtml: String(roles.length), label: "roles across my career so far" }];
  for (const f of fillers) { if (stats.length >= 4) break; stats.push(f); }
  while (stats.length < 4) stats.push({ numHtml: "—", label: "Add a headline metric in twin.config.json overrides" });
  return stats.slice(0, 4);
}

function projectArticle(repo, readme) {
  const desc = repo.description || readme || "Open-source project — see the repository for details.";
  const meta = [repo.language, repo.stars ? `★ ${repo.stars}` : "", ...repo.topics.slice(0, 4)].filter(Boolean).join(" · ");
  return `<article class="project" id="project-${slug(repo.name)}">\n  <h3>${esc(repo.name)}</h3>\n` +
    (meta ? `  <p class="project-meta">${esc(meta)}</p>\n` : "") +
    `  <p>${esc(desc)}</p>\n` +
    (readme && readme !== desc ? `  <p>${esc(truncate(readme, 520))}</p>\n` : "") +
    `  <p><a href="${esc(repo.url)}" target="_blank" rel="noopener">View on GitHub ↗</a></p>\n</article>`;
}

function genericFragment(id, heading, body) {
  return `<section id="${id}" aria-labelledby="${id}-h">\n  <div class="wrap">\n` +
    `    <div class="sec-head"><h2 id="${id}-h">${esc(heading)}</h2></div>\n    <p>${esc(body)}</p>\n  </div>\n</section>`;
}

export function buildProfile(cfg, sources = {}, existing = null) {
  const id = cfg.identity || {};
  const gh = sources.github || null;
  const doc = (sources.cv?.roles?.length ? sources.cv : sources.linkedin) || { summary: "", roles: [], skills: [] };
  const roles = (doc.roles?.length ? doc.roles : sources.linkedin?.roles || []).slice(0, 8);
  const summary = id.summary || doc.summary || sources.linkedin?.summary || gh?.profile.bio || "";
  const name = id.name || gh?.profile.name || "Your Name";
  const first = firstName(name);
  const headline = id.headline || roles[0]?.title || "Software Engineer";
  const location = id.location || gh?.profile.location || "";
  const since = id.since || "";
  const projects = gh ? selectProjects(gh.repos, cfg.projects || {}) : [];
  const contact = cfg.contact || {};
  const showEmail = contact.showEmail === true;
  const showWhatsapp = contact.showWhatsapp === true;
  const whatsapp = String(contact.whatsapp || "").replace(/[\s-]/g, "");
  const skillsPool = [...new Set([...(doc.skills || []), ...(sources.linkedin?.skills || []), ...(gh ? languageSkills(gh.repos) : [])])];
  const chunkSkills = (arr, n) => arr.slice(0, n).map((label, i) => ({ label, hot: i < 3 }));
  const skillRows = [
    { titleHtml: "Core skills", blurbHtml: "From my CV and profile.", tags: chunkSkills(skillsPool.slice(0, 10), 10) },
    { titleHtml: "Languages &amp; platforms", blurbHtml: "What I build with on GitHub.", tags: chunkSkills(gh ? languageSkills(gh.repos).slice(0, 10) : skillsPool.slice(10, 20), 10) },
    { titleHtml: "Projects &amp; domains", blurbHtml: "Themes across my featured work.", tags: chunkSkills([...new Set(projects.flatMap((p) => p.topics))].slice(0, 10), 10) },
    { titleHtml: "More", blurbHtml: "Also in my toolkit.", tags: chunkSkills(skillsPool.slice(10, 20), 10) },
  ].map((r) => ({ ...r, tags: r.tags.length >= 3 ? r.tags : [...r.tags, ...chunkSkills(["Engineering", "Delivery", "Collaboration"], 3)].slice(0, Math.max(3, r.tags.length)) }));

  const profile = {
    meta: {
      title: `${name} — Interactive AI Portfolio`,
      description: truncate(`${name} — ${headline}${location ? `, ${location}` : ""}. ${summary}`, 300),
    },
    person: { name, initials: initials(name), location, role: headline, since },
    links: {
      linkedin: cfg.urls?.linkedin || "https://www.linkedin.com/",
      githubKnowledgeStore: projects[0]?.url || gh?.profile.profileUrl || "https://github.com/",
      githubGreekNN: projects[1]?.url || gh?.profile.profileUrl || "https://github.com/",
    },
    contact: {
      email: showEmail ? contact.email : "hello@example.com",
      whatsapp: showWhatsapp ? whatsapp : "+10000000000",
      whatsappDisplay: showWhatsapp ? whatsapp : "+1 000 000 0000",
      emailSubject: "Opportunity / collaboration — via your AI portfolio",
      whatsappText: `Hi ${first}, I saw your AI portfolio and would like to connect.`,
    },
    nav: [
      { label: "AI twin", href: "#ask" }, { label: "How it's built", href: "#how-built" },
      { label: "Code", href: "#code-walkthrough" }, { label: "Experience", href: "#experience" },
      { label: "Projects", href: "#projects" }, { label: "Skills", href: "#skills" },
    ],
    hero: {
      eyebrowHtml: [location, headline, since].filter(Boolean).map(esc).join(' <span class="sep">/</span> '),
      headlineHtml: `${esc(name)} <span class="thin">builds</span> software<span class="accent">.</span>`,
      roleHtml: esc(headline),
      lede: truncate(summary || `${headline}${location ? ` based in ${location}` : ""}. Ask my AI twin below about my work.`, 420),
      systemCard: {
        headLeft: "Live on this page", headRight: "RAG PIPELINE",
        steps: [
          { title: "Hybrid retrieval", bodyHtml: "Keyword <span class=\"mono\">BM25</span> + semantic matching over a curated profile knowledge base." },
          { title: "Reranking", bodyHtml: "Top candidates rescored so the most relevant source leads the answer." },
          { title: "Grounded generation", bodyHtml: "Answers composed only from retrieved sources — with citations you can inspect." },
          { title: "Self-check", bodyHtml: "A quality gate verifies grounding before anything is shown." },
        ],
      },
      stats: extractStats(roles, gh),
    },
    ask: {
      index: "01", heading: "Ask my AI twin",
      subHtml: `Ask about my work — every answer is <strong>retrieved from my actual profile</strong>, reranked, cited and self-checked in front of you. Ask something outside it and it will say so instead of inventing an answer.`,
      panelTitle: `${first}'s AI twin`,
      panelSub: "Grounded in CV, LinkedIn and GitHub projects",
      inputLabel: `Ask a question about ${first}`,
      placeholder: "Ask about my projects, experience, skills…",
      traceTitle: "Pipeline trace", traceSub: "What happens between your question and the answer",
      traceSteps: [
        { step: "retrieve", title: "Hybrid retrieval", bodyHtml: "Keyword + semantic-style matching over <span class=\"mono\" id=\"kbSize\">—</span> knowledge chunks." },
        { step: "rerank", title: "Reranking", bodyHtml: "Candidates rescored on relevance, title match and coverage." },
        { step: "generate", title: "Grounded generation", bodyHtml: "Answer composed strictly from the top sources, with citations." },
        { step: "check", title: "Quality self-check", bodyHtml: "Gate: is every claim traceable to a source?" },
      ],
      sourcesEmpty: "Ask a question and the sources behind the answer will appear here, ranked with relevance scores.",
      noteHtml: "Honest small print: this demo runs <span class=\"mono\">entirely in your browser</span> over a knowledge base generated from my CV, LinkedIn and GitHub — no API keys, no data leaves the page. <a href=\"#how-built\">How this twin is built</a> breaks down each stage.",
      suggestions: [
        ...(projects[0] ? [`What is ${projects[0].name}?`] : []),
        ...(projects[1] ? [`Tell me about ${projects[1].name}`] : []),
        "What skills do you have?", "Tell me about your experience",
        "What impact have you delivered?", "Where are you based?", "How can I contact you?",
      ].slice(0, 7),
      welcomeHtml: `<p>Hi — I'm ${esc(first)}'s AI twin, grounded in the CV, LinkedIn and GitHub projects. Ask me anything about the work and watch the pipeline trace. If it's not in the profile, I'll say so.</p>`,
      autoQuestion: projects[0] ? `What is ${projects[0].name}?` : "What skills do you have?",
      refusalHtml: `<p>That isn't in ${esc(first)}'s profile knowledge base, so I won't invent an answer.</p><p>Try asking about <strong>projects</strong>, <strong>experience</strong> or <strong>skills</strong> — or tap a suggestion below.</p>`,
      sourcesEmptyHtml: "No source cleared the grounding threshold for that question — so no answer was generated. Ask about projects, experience or skills instead.",
    },
    howBuilt: { html: existing?.howBuilt?.html || genericFragment("how-built", "How this twin is built",
      "Retrieval, reranking, grounded generation and a quality self-check run entirely in your browser over data/kb.json, generated from twin.config.json sources. See docs/ARCHITECTURE.md.") },
    walkthrough: { html: existing?.walkthrough?.html || genericFragment("code-walkthrough", "Engineers' code walkthrough",
      "The twin engine lives in js/twin/ (tokenize, synonyms, retrieve, rerank, answer). Content lives in data/profile.json + data/kb.json, auto-built by tools/generate.mjs from twin.config.json.") },
    experience: {
      index: "04", heading: "Experience",
      subHtml: esc(since || "Career history from CV / LinkedIn export."),
      roles: roles.map((r) => ({
        company: r.company, title: r.title || headline, when: r.when || "",
        current: !!r.current,
        bulletsHtml: (r.bullets?.length ? r.bullets : [`${r.title || "Role"} at ${r.company}.`]).slice(0, 4).map(esc),
      })),
    },
    projects: {
      index: "05", heading: "Project deep-dives",
      subHtml: "Featured open-source work from GitHub — descriptions and READMEs pulled at generation time.",
      articlesHtml: projects.map((p) => projectArticle(p, gh?.readmes?.[p.name.toLowerCase()] || "")),
      miniProjectHtml: projects[2] ? `<div class="mini-project"><span class="mp-badge">ALSO ON GITHUB</span><p><a href="${esc(projects[2].url)}" target="_blank" rel="noopener">${esc(projects[2].name)}</a> — ${esc(projects[2].description || "see repository")}</p></div>` : "",
    },
    skills: { index: "06", heading: "Skills map", subHtml: "Generated from CV, LinkedIn and GitHub languages/topics — review and curate.", rows: skillRows },
    contactSection: {
      headingHtml: `Let's talk<span class="accent">.</span>`,
      body: truncate(summary || `Interested in working with ${name}? Reach out via the buttons below.`, 280),
    },
    footer: {
      left: [name, location, since].filter(Boolean).join(" · "),
      middle: "RAG demo runs in-browser · no data leaves this page",
    },
  };
  return deepMerge(profile, cfg.overrides || {});
}

export function buildKb(cfg, sources = {}, profile) {
  const name = profile.person.name, first = firstName(name);
  const gh = sources.github || null;
  const doc = (sources.cv?.roles?.length ? sources.cv : sources.linkedin) || { summary: "", roles: [], skills: [] };
  const roles = profile.experience.roles;
  const projects = gh ? selectProjects(gh.repos, cfg.projects || {}) : [];
  const chunks = [];
  const add = (id, title, from, answer, kwExtra = "") => {
    if (!answer || chunks.some((c) => c.id === id)) return;
    chunks.push({ id, title, from, keywords: keywordsFrom(title, answer, kwExtra), snippet: truncate(answer.replace(/<[^>]+>/g, ""), 140), answer });
  };
  add("overview", `Who is ${name}?`, "Profile",
    `<strong>${esc(name)}</strong> is a ${esc(profile.person.role)}${profile.person.location ? ` based in ${esc(profile.person.location)}` : ""}. ${esc(truncate(profile.hero.lede, 520))}`,
    "who about background introduction profile");
  for (const p of projects) {
    const readme = gh?.readmes?.[p.name.toLowerCase()] || "";
    add(slug(p.name), p.name, "GitHub",
      `<strong>${esc(p.name)}</strong>${p.description ? ` — ${esc(p.description)}` : ""} ${readme ? esc(truncate(readme, 560)) : ""} ${p.language ? `Built with ${esc(p.language)}.` : ""} <a href="${esc(p.url)}" target="_blank" rel="noopener">Repository</a>`.trim(),
      `${p.topics.join(" ")} project github repository code`);
  }
  roles.slice(0, 6).forEach((r, i) => {
    add(i === 0 ? "current-role" : slug(r.company), `${r.company} — ${r.title}`, "CV / LinkedIn",
      `At <strong>${esc(r.company)}</strong> (${esc(r.when)}), ${esc(first)} ${r.current ? "works" : "worked"} as ${esc(r.title)}. ${r.bulletsHtml.map((b) => esc(b.replace(/<[^>]+>/g, ""))).join(" ")}`,
      `${r.company} experience job career work employer`);
  });
  const skillLabels = profile.skills.rows.flatMap((r) => r.tags.map((t) => t.label));
  add("skills", "Skills and expertise", "CV / GitHub",
    `${esc(first)}'s skills include ${esc([...new Set(skillLabels)].slice(0, 24).join(", "))}.`,
    "skills expertise technologies stack tools languages frameworks");
  const impact = roles.flatMap((r) => r.bulletsHtml).filter((b) => /\$|%|\d{3,}/.test(b)).slice(0, 4);
  if (impact.length) add("impact", "Impact and results", "CV",
    impact.map((b) => esc(b.replace(/<[^>]+>/g, ""))).join(" "), "impact results achievements metrics delivered savings performance");
  if (gh) add("github", "GitHub and open source", "GitHub",
    `${esc(first)} publishes open-source work at <a href="${esc(gh.profile.profileUrl)}" target="_blank" rel="noopener">github.com/${esc(gh.profile.login)}</a> — ${gh.profile.publicRepos} public repositories${projects.length ? `, including ${projects.map((p) => esc(p.name)).join(", ")}` : ""}.`,
    "github open source repositories code projects");
  const c = cfg.contact || {};
  const contactBits = [
    c.showEmail === true ? `email <strong>${esc(c.email)}</strong>` : "",
    c.showWhatsapp === true ? `WhatsApp <strong>${esc(c.whatsapp)}</strong>` : "",
    cfg.urls?.linkedin ? `<a href="${esc(cfg.urls.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : "",
  ].filter(Boolean);
  if (contactBits.length) add("contact", "How to contact", "Profile",
    `You can reach ${esc(first)} via ${contactBits.join(", ")} — or use the Email/WhatsApp buttons at the top or bottom of this page.`,
    "contact email whatsapp linkedin reach hire connect message");
  return chunks;
}

/** Flexible structural validation for generated output (counts may vary by person). */
export function validateGenerated(profile, kb) {
  const errors = [], warnings = [];
  for (const k of ["meta", "person", "links", "contact", "nav", "hero", "ask", "howBuilt", "walkthrough", "experience", "projects", "skills", "contactSection", "footer"])
    if (profile?.[k] === undefined) errors.push(`profile.${k} missing`);
  if (!profile?.person?.name) errors.push("profile.person.name missing");
  if (!Array.isArray(kb) || !kb.length) errors.push("kb must be a non-empty array");
  const ids = new Set();
  for (const c of kb || []) {
    if (JSON.stringify(Object.keys(c).sort()) !== JSON.stringify(["answer", "from", "id", "keywords", "snippet", "title"]))
      errors.push(`kb chunk ${c.id} has wrong keys`);
    if (ids.has(c.id)) errors.push(`duplicate kb id ${c.id}`);
    ids.add(c.id);
  }
  if (!profile?.experience?.roles?.length) warnings.push("no experience roles generated — add a CV or LinkedIn export to twin.config.json");
  if (!profile?.projects?.articlesHtml?.length) warnings.push("no projects generated — check urls.github / projects.featured");
  if (profile?.contact?.email === "hello@example.com") warnings.push("contact email is a placeholder (showEmail not true) — set contact.email + showEmail to publish");
  if (profile?.contact?.whatsapp === "+10000000000") warnings.push("WhatsApp is a placeholder (showWhatsapp not true) — set contact.whatsapp + showWhatsapp to publish");
  return { errors, warnings };
}
