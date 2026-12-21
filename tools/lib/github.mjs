/* GitHub public API ingestion (no auth needed for public data).
   Normalizers are pure functions so tests use fixtures, never network. */
import { parseGithubUsername, truncate } from "./config.mjs";

export function normalizeGithubUser(u) {
  if (!u) return null;
  return {
    login: u.login, name: u.name || u.login, bio: u.bio || "",
    location: u.location || "", blog: u.blog || "",
    publicRepos: u.public_repos ?? 0, followers: u.followers ?? 0,
    createdAt: u.created_at || "", profileUrl: u.html_url || `https://github.com/${u.login}`,
  };
}

export function normalizeRepo(r) {
  return {
    name: r.name, fullName: r.full_name, url: r.html_url,
    description: r.description || "", language: r.language || "",
    stars: r.stargazers_count ?? 0, forks: r.forks_count ?? 0,
    topics: Array.isArray(r.topics) ? r.topics : [],
    homepage: r.homepage || "", updatedAt: r.updated_at || "",
    fork: !!r.fork, archived: !!r.archived,
  };
}

/** Featured first (config order), then top non-fork repos by stars/activity. */
export function selectProjects(repos, cfg = {}) {
  const exclude = new Set((cfg.exclude || []).map((x) => String(x).toLowerCase()));
  const pool = repos.filter((r) => !r.archived && !exclude.has(r.name.toLowerCase()));
  const byName = new Map(pool.map((r) => [r.name.toLowerCase(), r]));
  const picked = [];
  for (const f of cfg.featured || []) {
    const name = String(f).split("/").pop().toLowerCase();
    const repo = byName.get(name);
    if (repo && !picked.includes(repo)) picked.push(repo);
  }
  const rest = pool.filter((r) => !picked.includes(r) && !r.fork)
    .sort((a, b) => (b.stars - a.stars) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const max = Math.max(1, cfg.maxFeatured || 3);
  return [...picked, ...rest].slice(0, Math.max(max, picked.length));
}

export function languageSkills(repos) {
  const counts = new Map();
  for (const r of repos) {
    if (r.language) counts.set(r.language, (counts.get(r.language) || 0) + 1);
    for (const t of r.topics || []) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

/** First meaningful README paragraph (markdown stripped), for project/KB text. */
export function readmeExcerpt(md, max = 420) {
  if (!md) return "";
  const lines = String(md).split(/\r?\n/).map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("!") && !l.startsWith("[!") &&
      !l.startsWith("|") && !l.startsWith("```") && !/^[-=*_]{3,}$/.test(l));
  const text = lines.join(" ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "").replace(/\s+/g, " ").trim();
  return truncate(text, max);
}

async function gh(path, fetchImpl) {
  const res = await fetchImpl(`https://api.github.com${path}`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "interactive-digital-twin-generator" },
  });
  if (!res.ok) throw new Error(`GitHub API ${path} -> ${res.status} ${res.statusText || ""}`.trim());
  return res.json();
}

export async function fetchGithub(githubUrlOrUser, { fetchImpl = fetch, featured = [] } = {}) {
  const user = parseGithubUsername(githubUrlOrUser);
  if (!user) throw new Error(`Cannot parse GitHub username from: ${githubUrlOrUser}`);
  const profile = normalizeGithubUser(await gh(`/users/${user}`, fetchImpl));
  const rawRepos = await gh(`/users/${user}/repos?per_page=100&sort=updated`, fetchImpl);
  const repos = (Array.isArray(rawRepos) ? rawRepos : []).map(normalizeRepo);
  const readmes = {};
  for (const f of featured) {
    const name = String(f).split("/").pop();
    try {
      const res = await fetchImpl(`https://raw.githubusercontent.com/${user}/${name}/HEAD/README.md`,
        { headers: { "user-agent": "interactive-digital-twin-generator" } });
      if (res.ok) readmes[name.toLowerCase()] = readmeExcerpt(await res.text());
    } catch { /* README optional */ }
  }
  return { profile, repos, readmes };
}
