# Architecture — Interactive AI Portfolio & Digital Twin (v2)

This document describes the system exactly as implemented in this repository. Every constant and formula below was verified against the source. v2 is a behaviour-preserving refactor of v1's single 136 KB `index.html` into small ES modules plus JSON data files; the twin pipeline (§3 onwards) is unchanged — logic was moved, not rewritten. See §Migration from v1 for the equivalence evidence.

## 1. System context

The portfolio is a **static site with no server, database, build step, framework, or API keys**. A visitor's browser downloads the shell `index.html`, the CSS/JS modules, and two same-origin JSON files (`data/profile.json`, `data/kb.json`), renders the page from the profile data, and runs the digital-twin engine locally. Questions typed into the twin never leave the device; external requests are Google Fonts and the same-origin data files. Because ES modules and `fetch()` are blocked under `file://`, local preview needs a static server (`npm run serve`); any static host (GitHub Pages etc.) works with relative paths.

```mermaid
flowchart LR
    Visitor([Visitor / recruiter]) -->|opens link| Shell[index.html shell]
    Shell -->|loads| Modules[css/ + js/ ES modules]
    Modules -->|fetch| Data[(data/profile.json<br/>data/kb.json)]
    Modules -->|renders| Sections[Hero · Twin demo · How it's built<br/>Code walkthrough · Experience<br/>Projects · Skills · Contact]
    Visitor -->|asks a question| Twin[In-browser RAG miniature<br/>js/twin/*]
    Twin -->|grounded answer + citations<br/>or refusal| Visitor
    Visitor -->|Email / WhatsApp buttons| Owner([Piyush Jain])
    Shell -.->|links out| KS[KnowledgeStore repo<br/>production RAG]
    Shell -.->|links out| GNN[GreekNN repo<br/>production NN risk]
```

**Actors:** visitors (recruiters, collaborators, engineers evaluating the work) and the owner, who receives contact via the Email/WhatsApp buttons. There is no admin surface; content changes are edits to `data/profile.json` / `data/kb.json`.

## 2. Component map (v2 modules)

| File | Contents |
|---|---|
| `index.html` | Shell only (~1.4 KB): meta, Google Fonts, five stylesheet links, `<div id="app">`, `<script type="module" src="js/main.js">` |
| `css/base.css` | Design tokens, reset, typography, background texture |
| `css/layout.css` | Nav, hero, contact-direct fallback, system card, stats, sections |
| `css/twin.css` | Chat panel, chips, pipeline trace, source cards, confidence |
| `css/how-built.css` | "How this twin is built" section styles |
| `css/walkthrough.css` | Engineers' code walkthrough styles |
| `js/main.js` | Bootstrap: fetch `data/profile.json` + `data/kb.json`, render sections in v1 order, wire contact + twin |
| `js/render/util.js` | HTML escaping; mailto/wa.me/Gmail href builders from `profile.contact` |
| `js/render/hero.js` | Nav, hero (CTAs, system card, stats) |
| `js/render/sections.js` | Ask, experience, projects, skills, contact, footer renderers |
| `js/render/contact.js` | Email/WhatsApp buttons, copyable direct details, copy/flash wiring (never `preventDefault`) |
| `js/twin/tokenize.js` | `STOP` stopword set, `tokenize()` |
| `js/twin/synonyms.js` | `SYNONYMS` (52 keys), `expandTerms()` (0.55 expansion weight) |
| `js/twin/retrieve.js` | `createRetriever(kb)`: field-weighted index (`DF`, `CHUNK_TERMS`), `idf()`, `retrieve()` with phrase bonuses |
| `js/twin/rerank.js` | `rerank()`, `relevancePct()`, `confidencePct()` |
| `js/twin/answer.js` | `decide()` grounding gate (≥1.7, second-chunk 58%/1.4, refusal cap 38), answer/meta HTML assembly |
| `js/twin/ui.js` | Chat UI, staged pipeline trace (520/520/640/560 ms), source cards, chips, walkthrough probe buttons, welcome + auto-run |
| `data/profile.json` | **All personal content**: meta, person, links, contact, nav, hero/stats, ask copy + suggestions, how-built & walkthrough HTML fragments, experience roles, project articles, skills rows, contact section, footer |
| `data/kb.json` | The 18 twin knowledge chunks (§3) |

The engine modules (`tokenize/synonyms/retrieve/rerank/answer`) have **no DOM dependency** and take the KB as an injected argument (`createRetriever(kb)`), which is what lets the test suite import them directly in Node (see §9) and what makes the code generic: swap the two JSON files and the same modules render and answer for a different person.

**Data-driven rendering:** structured content (hero, stats, experience, skills, contact) is rendered from typed fields; rich editorial sections (how-built, walkthrough, project articles) are stored as HTML fragments in `profile.json` and injected verbatim. That hybrid keeps v2 pixel- and text-identical to v1 while still separating content from code; fragments are the pragmatic escape hatch for one-off editorial markup.

## 3. Knowledge base

`data/kb.json` is an array of **18 hand-curated chunks**. Schema per chunk:

```js
{
  id:       string,  // stable slug, unique
  title:    string,  // shown on the source card; title terms get a rerank boost
  from:     string,  // provenance tag, e.g. "CV · LinkedIn", "GitHub"
  keywords: string,  // space-separated retrieval terms (highest field weight)
  snippet:  string,  // short text shown on the source card
  answer:   string   // pre-written answer prose (may contain <strong> HTML)
}
```

Chunk ids, in order:

```
overview, self-healing, hybrid-search, privacy-mcp, ai-skills, greeknn,
news-risk, market-risk, impact, performance, leadership, regulatory,
morgan-stanley, credit-suisse, early-career, engineering,
entity-resolution, contact
```

Content is distilled from the owner's CV, LinkedIn profile, and the KnowledgeStore/GreekNN repositories. Answers are **pre-written per chunk** — there is no generative model (see §7, honest boundary). The only personal contact details in the KB/page are the owner's intentionally public email and WhatsApp number in the contact paths.

## 4. Pipeline

```mermaid
flowchart TD
    Q[Visitor question] --> T[tokenize<br/>lowercase · split hyphens · regex tokens<br/>drop stopwords & 1-char tokens]
    T --> E[expandTerms<br/>originals weight 1<br/>synonym expansions weight 0.55]
    E --> R[retrieve — score all 18 chunks<br/>Σ weight × idf × tf/(tf+2.2)<br/>+ phrase bonuses]
    R --> RR[rerank top 6<br/>score × (1 + 0.22·titleHits + 0.35·coverage)]
    RR --> G{Grounding gate<br/>top ≥ 1.7 and matched ≥ 1?}
    G -->|yes| A[Assemble answer verbatim<br/>top chunk [1], second [2] if<br/>≥ 58% of top and ≥ 1.4]
    G -->|no| F[Refuse with fixed message<br/>confidence capped at 38%]
    A --> C[Confidence = saturation curve<br/>+ margin bonus, capped 97%]
    F --> C
    C --> UI[Render answer, source cards,<br/>trace, confidence bar]
```

### 4.1 Tokenization — `tokenize(text)`

- Lowercase; hyphens replaced with spaces (`self-healing` → `self`, `healing`).
- Tokens matched by `/[a-z0-9][a-z0-9+]*/g` (keeps e.g. `gpt2`, `c++`).
- Filter: length > 1 and not in the `STOP` stopword set (~90 words: articles, pronouns, question words, auxiliaries, etc.).

### 4.2 Query expansion — `expandTerms(terms)`

- `SYNONYMS` is a **52-key** concept map (e.g. `rag → [retrieval, augmented, generation, knowledgestore]`, `greeks → [delta, gamma, vega, theta, rho, greeknn]`). This synonym/concept matching is the "semantic-style" half of the hybrid retrieval; there are no embeddings.
- Original query terms get weight **1**; each synonym expansion gets weight **0.55**.
- Terms are deduplicated **first-occurrence-wins**: if a term is first added as a synonym (0.55) and later appears as an original query term, it keeps 0.55 (verified behaviour; covered by a test).

### 4.3 Index — built once at load

For each chunk, `CHUNK_TERMS[i]` accumulates field-weighted term frequencies:

| Field | Weight |
|---|---|
| `keywords` | ×3 |
| `title` | ×2.5 |
| `snippet` | ×1.2 |
| `answer` (HTML stripped) | ×0.7 |

`DF[term]` counts in how many chunks a term appears. Inverse document frequency is smoothed:

```
idf(term) = ln(1 + (N − df + 0.5) / (df + 0.5)) + 0.35        N = 18
```

### 4.4 Retrieval — `retrieve(question)`

Exhaustive scoring of all 18 chunks (at this size an inverted index would be needless complexity; measured retrieval is single-digit milliseconds):

```
score(chunk) = Σ over expanded terms e present in chunk:
                   e.weight × idf(e.term) × tf / (tf + 2.2)
               + phrase bonuses
```

- `tf` is the field-weighted term frequency from §4.3; `tf/(tf+2.2)` is BM25-style saturation (no document-length normalisation — chunks are uniformly short).
- `matched` counts only **original** (weight-1) query terms found in the chunk; it later gates grounding and coverage.
- **Phrase bonuses** (hardcoded intent boosts added to specific chunks when the lowercased question contains the phrase):

| Phrase | Chunk | Bonus |
|---|---|---|
| `self-healing` / `self healing` | self-healing | +2.4 |
| `greeknn` | greeknn | +3.0 |
| `greeknn` | news-risk | +1.4 |
| `finbert` | news-risk | +3.0 |
| `news-driven` / `news driven` | news-risk | +2.6 |
| `privacy` | privacy-mcp | +2.6 |
| `neural network` / `pytorch` | greeknn | +2.4 |
| `vol shock` | news-risk | +2.4 |
| `entity resolution` | entity-resolution | +2.2 |
| `hybrid search` | hybrid-search | +2.2 |
| `piyush` | overview | +1.9 |
| `greeks` | greeknn | +1.8 |
| `market risk` | market-risk | +1.6 |
| `knowledgestore` | self-healing | +1.6 |

Results are sorted by score descending. The UI counts "candidates" as chunks with `score > 0.4`.

### 4.5 Reranking — `rerank(results, question)`

Only the **top 6** retrieval results are reranked:

```
coverage    = matched / qTerms            (qTerms = original query term count)
titleHits   = # original query terms present in tokenize(chunk.title)
rerankScore = score × (1 + 0.22·titleHits + 0.35·coverage)
```

Re-sorted by `rerankScore`; each result keeps its `retrievalRank` so the UI can show "retrieval rank #n → reranked #m".

### 4.6 Grounding gate, answer assembly, confidence — `ask(question)`

- **Grounded** iff `top.rerankScore ≥ 1.7` **and** `top.matched ≥ 1`.
- If grounded, the answer is the top chunk's pre-written `answer` HTML cited as `[1]`, plus the second chunk as `[2]` **only if** `second.rerankScore ≥ 0.58 × top.rerankScore` **and** `second.rerankScore ≥ 1.4`.
- If not grounded, a fixed refusal message is shown ("That isn't in Piyush's profile knowledge base, so I won't invent an answer…") with suggested topics.
- **Relevance** (source cards): `relevancePct(score) = min(98, round(100 × (1 − exp(−score/5.2))))`.
- **Confidence**: 
  ```
  base       = 1 − exp(−top/5.2)
  margin     = second > 0 ? min(0.12, (top−second)/max(top,1) × 0.15) : 0.10
  confidence = min(97, round(100 × min(1, base + margin)))
  ```
  On the refusal path confidence is `min(38, confidencePct(top, 0))` — never presented as trustworthy.

### 4.7 UI trace timings

The four trace steps animate with staged delays so a human can follow the pipeline — retrieve **520 ms**, rerank **520 ms**, generate **640 ms**, check **560 ms** (each clamped to ≤40 ms under `prefers-reduced-motion`). The retrieval time displayed in the trace is **real**, measured with `performance.now()` around `retrieve()`. On load, a welcome message posts and the flagship question ("How does your self-healing RAG work?") auto-runs after 700 ms (60 ms reduced-motion). Seven suggestion chips are offered; the input is capped at 240 characters; user text is HTML-escaped before rendering.

### 4.8 Observed behaviour (verified against the shipped code)

| Question | Top chunk | Reranked score | Grounded | Confidence |
|---|---|---|---|---|
| How does your self-healing RAG work? | self-healing | 19.13 | yes | 97% |
| What is GreekNN? | greeknn | 6.55 | yes | 81% |
| What AI skills do you have? | ai-skills | 15.02 | yes | 97% |
| Tell me about your market risk platform | market-risk | 12.90 | yes | 97% |
| What impact have you delivered? | impact | 4.91 | yes | 72% |
| How do you lead teams? | leadership | 9.14 | yes | 94% |
| Why privacy-first AI? | privacy-mcp | 12.37 | yes | 94% |
| What is your favourite food? | — (score 0) | 0.00 | **refused** | 10% |
| What is the capital of France? | — (score 0) | 0.00 | **refused** | 10% |

## 5. Design decisions & trade-offs

| Decision | Why | Trade-off |
|---|---|---|
| Single static file, no backend | Zero hosting cost/security surface; shareable as one public link; works offline once downloaded | No persistence, analytics, or form capture; content edits are code edits |
| Curated chunks + verbatim answers | Every claim is owner-approved; impossible to hallucinate facts | Coverage scales by hand-editing `KB`/`SYNONYMS`; phrasing is fixed |
| Synonym expansion instead of embeddings | No model download, instant, explainable ("semantic-style" matching) | Weaker paraphrase handling than real embeddings; map needs manual upkeep |
| Exhaustive scoring over 18 chunks | Simpler than an inverted index; still ~ms | Would not scale to thousands of chunks (Phase 2 solves this server-side) |
| Hard grounding threshold + refusal | Demonstrates the owner's core thesis: refuse rather than invent | Some legitimate but weakly-worded questions get refused |
| Confidence capped at 97% / refusal at 38% | Honest uncertainty signalling; never theatrical 100% | Confidence is a heuristic score, not a calibrated probability |
| Staged trace animation, real timing readout | Makes the pipeline legible to non-engineers without faking measurements | Adds ~2.2 s perceived latency per answer (mitigated by reduced-motion) |
| Native `target="_blank"` contact links + copy fallback | Sandboxed in-app webviews swallow `mailto:` frame navigation; native handoff + visible copyable details always work | Email/number are public by design (owner-approved) |

## 6. Security & privacy

- **No data collection.** Questions are processed in-memory in the visitor's browser; nothing is transmitted or stored. No cookies, analytics, or tracking. Only external request: Google Fonts.
- **XSS hygiene.** Visitor input is HTML-escaped (`esc()`) before insertion; chunk `answer` HTML is owner-authored static content. Contact links use `rel="noopener"`.
- **Intentionally public contact details.** The owner's email and WhatsApp number appear in `mailto:`/`wa.me` links (hero + contact) and as visible copyable text — an explicit owner decision for lead capture. No other personal data (no CV phone/email beyond these, no credentials) is in the file; a test guards the email allow-list.
- **No secrets.** There are no API keys or tokens anywhere in the repository.

## 7. Honest boundary vs production systems

The twin is a **miniature of the pattern**, not the production stack. Specifically, none of the following run in this page: LLM generation, HuggingFace embeddings, FAISS, LangGraph regeneration loops, Flask, MCP, FinBERT, ONNX/PyTorch. Those belong to the owner's separate repositories, which the page describes and links:

- **KnowledgeStore** — https://github.com/piyush-personalProject/faq-rag-assistant — LangGraph quality gate (regenerate up to 3 attempts), hybrid BM25 + FAISS over HuggingFace embeddings, reranking, Flask API, MCP integration, local gpt2-medium, fully offline.
- **GreekNN** — https://github.com/piyush-personalProject/greek-nn — NewsAPI/RSS → FinBERT event vectors → vol-shock model → vol surface → NN Greeks engine (ONNX/PyTorch/Black-Scholes), FastAPI + WebSockets, multi-tier Redis caching, Docker, Prometheus.

The page states this boundary explicitly ("How this twin is built" comparison table and the walkthrough's closing section), so a technical reader is never misled about what is running.

## 8. Scaling limits

- **Content:** answer quality/coverage grows by editing `data/kb.json`, `SYNONYMS`, and phrase bonuses. Fine for a portfolio (tens of chunks); not a general chatbot.
- **Retrieval:** exhaustive scoring is O(chunks × query terms). Comfortable to hundreds of chunks in-browser; beyond that, an inverted index or server-side vector search is needed.
- **Language:** English-only tokenization/stopwords/synonyms; no stemming (synonyms partially compensate).
- **Freshness:** content is as current as the last edit; there is no ingestion pipeline.

## 9. Testing

`tests/twin.test.js` (Node's built-in test runner, zero dependencies) imports the twin ES modules directly, loads `data/kb.json`, and asserts against the **real** code (v1 extracted the engine script from HTML; v2 modules make that unnecessary). `tests/profile.test.js` adds schema validation for both JSON data files, rendered section order, and shell asset references — 42 tests total:

- KB: 18 chunks, required fields, unique/expected ids; 52 synonym keys.
- `tokenize` stopword/short-token/hyphen behaviour; `expandTerms` weights (1 / 0.55) and first-wins dedup.
- Grounding: flagship → `self-healing` (high confidence), GreekNN, FinBERT → `news-risk`, all 7 suggestion chips ground.
- Refusal: favourite-food and capital-of-France questions refused, confidence ≤ 38%.
- Rerank: top-6 cap, sorted output, multiplier ≥ 1, title/coverage boost reordering.
- Confidence/relevance bounds ([0,97] / ≤98).
- Page wiring: ≥2 `mailto:` and ≥2 `wa.me` links, email allow-list, no placeholders/secrets, key sections present.

Run with `npm test` (see README). CI (`.github/workflows/test.yml`) runs the suite on push and pull requests with Node LTS.

## 10. Phase 2 — target architecture

Goal: the demo becomes the real system. Deploy the KnowledgeStore backend and point the twin UI at it, keeping the same trace/sources/confidence presentation.

```mermaid
flowchart LR
    Visitor([Visitor]) --> Page[index.html<br/>same UI + trace]
    Page -->|POST /ask| API[KnowledgeStore API<br/>Flask, e.g. Hugging Face Spaces]
    API --> LG[LangGraph pipeline<br/>retrieve → rerank → generate → quality gate<br/>regenerate ≤ 3 attempts]
    LG --> BM25[BM25 index]
    LG --> FAISS[FAISS + HuggingFace embeddings]
    LG --> LLM[Local LLM]
    API -->|answer + sources + scores| Page
    OtherTools[Other AI tools] -->|MCP| API
```

Migration notes: the UI already renders candidates, rerank movement, citations, and confidence, so the API only needs to return those fields; the in-browser engine can remain as an offline fallback. New concerns Phase 2 must add: rate limiting/abuse control on a public endpoint, CORS, latency budgeting for the trace animation, and keeping the refusal behaviour when the quality gate exhausts regeneration attempts.

## Migration from v1 (equivalence evidence)

v1 was one 136,464-byte `index.html`. v2 moves, without rewriting:

- **CSS** — the three v1 `<style>` blocks split into five files at the original comment boundaries, cascade order preserved. Verified: concatenated v2 CSS is identical to v1's style blocks after stripping comments/whitespace (29,654 normalized chars both sides).
- **Content** — all personal copy extracted to `data/profile.json`; KB extracted to `data/kb.json`. Verified: visible text extracted from v1 `<body>` vs v2 rendered output is **identical** (954 lines, zero diff). Href inventory matches except the four `<head>` asset links that now live in the shell. Contact hrefs: 4× `mailto:piyushvick@gmail.com`, 4× `wa.me/6587980844` (hero + contact, button + visible text), same as v1.
- **Engine** — `tokenize/expandTerms/retrieve/rerank/relevancePct/confidencePct` moved verbatim (including phrase bonuses and the first-occurrence-wins synonym-weight nuance, §4.2); grounding/second-chunk/refusal logic extracted from `ask()` into `decide()` with identical thresholds. Verified: 18 probe questions (suggestions, GreekNN/FinBERT, refusal cases, phrase-bonus cases) produce identical ranked chunk order, rerank scores (to 1e-12), grounded/used/confidence outcomes in v1 and v2. Flagship 97%, GreekNN 81%, impact 72%, favourite-food refusal 10% — unchanged.
- **Tests** — all 23 v1 tests ported (now importing modules directly instead of extracting script from HTML), plus 9 profile/kb schema and rendered-structure tests: **42 passing** (incl. generator tests), zero dependencies.
- **Deliberate differences** — (1) `file://` preview no longer works (ES modules + `fetch`); use `npm run serve`. (2) Page renders after two same-origin JSON fetches instead of inline content; a `<noscript>` note and a load-failure message cover the degraded cases. (3) Title/meta description are set from `profile.meta` at runtime (shell carries the same values for first paint/SEO).

## 11. Config-driven generation (`twin.config.json` → `data/*.json`)

Content can be auto-built instead of hand-edited. One user-edited config
file holds the required URLs/inputs; a zero-dependency Node generator
normalizes every source into the exact `profile.json`/`kb.json` schemas
the site already renders. Generation is an offline, owner-run step —
the published site remains static with no runtime fetching of sources.

```mermaid
flowchart LR
    CFG[twin.config.json<br/>URLs + inputs + privacy flags] --> GEN[tools/generate.mjs]
    GH[GitHub public API<br/>profile, repos, READMEs] --> GEN
    CV[CV PDF<br/>pdftotext or builtin extractor] --> GEN
    LI[LinkedIn official export zip / profile PDF<br/>never scraped] --> GEN
    OLD[existing data/profile.json<br/>editorial fragments preserved] --> GEN
    GEN --> VAL[validateGenerated<br/>schema + privacy gate]
    VAL --> PROF[data/profile.json]
    VAL --> KB[data/kb.json]
    PROF --> SITE[static site]
    KB --> SITE
```

Design points:

- **Modules:** `tools/lib/config.mjs` (validation, GitHub username parsing,
  deep-merge), `github.mjs` (API fetch + pure normalizers, fixture-tested),
  `documents.mjs` (PDF text via `pdftotext` or built-in FlateDecode/Tj
  extractor; CV heuristics; LinkedIn export zip via zlib + CSV parser),
  `build.mjs` (`buildProfile`/`buildKb`/`validateGenerated`).
- **Privacy gate:** `contact.email`/`whatsapp` reach the output only when
  `showEmail`/`showWhatsapp` are explicitly `true`; otherwise placeholders
  are emitted and the real values appear nowhere (asserted by tests).
- **Preservation & overrides:** `howBuilt`/`walkthrough` HTML fragments are
  merge-preserved from the existing `profile.json`; `config.overrides`
  deep-merges last so manual curation always wins over generation.
- **Safe writes:** `--dry-run` previews; overwriting requires `--force`
  and backs up to `data/.backup/<timestamp>/`; `--out <dir>` writes a
  side-by-side copy for diffing against hand-curated data.
- **LinkedIn honesty:** there is no public LinkedIn profile API and
  scraping violates LinkedIn's ToS, so `urls.linkedin` is stored/displayed
  only. Extraction uses the owner's official data export (zip of CSVs:
  Positions/Skills/Profile) or profile PDF.
- **Generated ≠ curated:** stats are mined from CV metrics, skills grouped
  automatically, KB chunks assembled per project/role/skills/impact/contact
  with auto keywords. Output is validated structurally and shipped with a
  human review checklist; editorial quality remains the owner's job.
