/* CV PDF + LinkedIn export parsing, zero dependencies.
   PDF: uses `pdftotext` if installed, else a built-in text-stream
   extractor (FlateDecode + Tj/TJ). LinkedIn: official data-export zip
   (CSV entries read via zlib) or profile PDF. Never scrapes LinkedIn. */
import fs from "node:fs";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

export function extractPdfTextBuiltin(buf) {
  const parts = [];
  const s = buf.toString("latin1");
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m;
  while ((m = streamRe.exec(s))) {
    let data;
    try { data = zlib.inflateSync(Buffer.from(m[1], "latin1")).toString("latin1"); }
    catch { data = m[1]; }
    for (const t of data.matchAll(/\((?:\\.|[^()\\])*\)\s*Tj/g)) parts.push(unescapePdf(t[0].slice(1, t[0].lastIndexOf(")"))));
    for (const arr of data.matchAll(/\[((?:\\.|[^[\]\\])*)\]\s*TJ/g))
      for (const t of arr[1].matchAll(/\((?:\\.|[^()\\])*\)/g)) parts.push(unescapePdf(t[0].slice(1, -1)));
    if (/Tj|TJ/.test(data)) parts.push("\n");
  }
  return parts.join(" ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}
function unescapePdf(t) {
  return t.replace(/\\([nrtbf()\\])/g, (_, c) => ({ n: "\n", r: "", t: " ", b: "", f: "", "(": "(", ")": ")", "\\": "\\" }[c]))
    .replace(/\\(\d{1,3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
}

export function extractPdfText(pathOrBuf) {
  const buf = Buffer.isBuffer(pathOrBuf) ? pathOrBuf : fs.readFileSync(pathOrBuf);
  if (!Buffer.isBuffer(pathOrBuf)) {
    try { return execFileSync("pdftotext", ["-layout", pathOrBuf, "-"], { encoding: "utf8", timeout: 20000 }); }
    catch { /* fall through to builtin */ }
  }
  return extractPdfTextBuiltin(buf);
}

const DATE_RANGE = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[–—-]\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|Present|Current)/i;

/** Heuristic CV structure: summary, roles (Company | Title | dates + bullets), skills. */
export function parseCvText(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.replace(/\s+$/g, ""));
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  let summary = "";
  const sumIdx = clean.findIndex((l) => /^(professional\s+)?summary$/i.test(l));
  if (sumIdx >= 0) {
    const buf = [];
    for (let i = sumIdx + 1; i < clean.length && !/^[A-Z][A-Z &/]{4,}$/.test(clean[i]); i++) buf.push(clean[i]);
    summary = buf.join(" ").replace(/\s+/g, " ").trim();
  }
  const roles = [];
  let current = null;
  for (const line of clean) {
    const pipe = line.split("|").map((x) => x.trim());
    const dateHit = line.match(DATE_RANGE);
    if (pipe.length >= 2 && dateHit && pipe[0].length < 80) {
      current = {
        company: pipe[0], title: pipe[1] || "", when: `${dateHit[1]} — ${dateHit[2]}`,
        current: /present|current/i.test(dateHit[2]), bullets: [],
      };
      roles.push(current);
      continue;
    }
    if (current && /^[•·\-–]\s*/.test(line)) {
      current.bullets.push(line.replace(/^[•·\-–]\s*/, ""));
    } else if (current && current.bullets.length && !/^[A-Z][A-Z &/]{4,}$/.test(line) && line.length > 3) {
      current.bullets[current.bullets.length - 1] += " " + line; // wrapped bullet line
    }
  }
  for (const r of roles) r.bullets = r.bullets.map((b) => b.replace(/\s+/g, " ").trim()).filter((b) => b.length > 10);
  const skills = [];
  const skIdx = clean.findIndex((l) => /^(technical\s+)?skills$/i.test(l));
  if (skIdx >= 0) {
    for (let i = skIdx + 1; i < Math.min(clean.length, skIdx + 8); i++) {
      if (/^[A-Z][A-Z &/]{4,}$/.test(clean[i])) break;
      skills.push(...clean[i].split(/[,•·|]/).map((x) => x.trim()).filter((x) => x && x.length < 40));
    }
  }
  return { summary, roles: roles.filter((r) => r.company), skills: [...new Set(skills)] };
}

/* --- LinkedIn official data export (zip of CSVs) --- */
export function readZipEntries(buf) {
  const entries = new Map();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--)
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Not a zip file (no end-of-central-directory)");
  let off = buf.readUInt32LE(eocd + 16);
  const count = buf.readUInt16LE(eocd + 10);
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString("utf8", off + 46, off + 46 + nameLen);
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(dataStart, dataStart + compSize);
    try { entries.set(name, method === 8 ? zlib.inflateRawSync(comp) : Buffer.from(comp)); } catch { /* skip */ }
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  const s = String(text).replace(/\r\n/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQ = false;
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || "").trim()])));
}

/** LinkedIn export zip -> { summary, roles, skills } (Positions/Skills/Profile CSVs). */
export function parseLinkedInExport(buf) {
  const entries = readZipEntries(buf);
  const find = (re) => { for (const [k, v] of entries) if (re.test(k)) return v.toString("utf8"); return ""; };
  const positions = parseCsv(find(/Positions\.csv$/i));
  const roles = positions.map((p) => ({
    company: p["Company Name"] || "", title: p.Title || "",
    when: [p["Started On"], p["Finished On"] || "Present"].filter(Boolean).join(" — "),
    current: !p["Finished On"],
    bullets: (p.Description || "").split(/\n|•/).map((x) => x.trim()).filter((x) => x.length > 10).slice(0, 4),
  })).filter((r) => r.company);
  const skills = parseCsv(find(/Skills\.csv$/i)).map((r) => r.Name || Object.values(r)[0]).filter(Boolean);
  const profileRows = parseCsv(find(/Profile\.csv$/i));
  const summary = profileRows[0]?.Summary || profileRows[0]?.Headline || "";
  return { summary, roles, skills: [...new Set(skills)] };
}

export async function loadDocumentText({ path, url }, fetchImpl = fetch) {
  if (url) {
    const res = await fetchImpl(url);
    if (!res.ok) throw new Error(`Fetching ${url} -> ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
  if (path) return fs.readFileSync(path);
  return null;
}
