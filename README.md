# Interactive AI Portfolio — Piyush Jain (v2)

An interactive portfolio for **Piyush Jain** (Tech Lead, Singapore — market risk platforms and privacy-first GenAI), featuring a working in-browser **"Ask my AI twin"** demo: a miniature retrieval-augmented generation (RAG) pipeline that answers questions about his work from a curated knowledge base, shows its retrieval/reranking trace, cites sources, reports confidence — and refuses to answer when a question is outside the profile instead of hallucinating.

**Live site:** https://piyush-personalproject.github.io/interactive-digital-twin/
**Code:** https://github.com/piyush-personalProject/interactive-digital-twin

No build step, no server, no API keys, no dependencies. v2 refactors v1's single 136 KB `index.html` into small ES modules and JSON data files — **content is separated from code**, so the whole site is driven by `data/profile.json` + `data/kb.json`. The rendered page, styling, twin answers, confidence scores and refusal behaviour are identical to v1 (verified by text diff, CSS equivalence, and engine-output comparison; see `docs/ARCHITECTURE.md` §Migration).

## Features

- **AI twin demo** — hybrid retrieval (BM25-style keyword scoring + synonym/concept expansion), reranking, grounded answer assembly with `[1]`/`[2]` citations, a confidence score, and a grounding threshold that refuses out-of-profile questions.
- **Live pipeline trace** — visitors watch the four stages (retrieve → rerank → generate → self-check), the retrieved source cards with relevance bars, and retrieval-rank → reranked-rank movement.
- **"How this twin is built"** — a conceptual architecture section for all readers.
- **Engineers' code walkthrough** — the same pipeline mapped to the real functions, formulas, and constants, with "run it live" probe questions.
- **Experience, projects, skills** — Standard Chartered / Morgan Stanley / Credit Suisse / Goldman Sachs / Accenture; KnowledgeStore and GreekNN deep-dives; a skills map.
- **Contact buttons** — Email and WhatsApp (top hero and bottom contact section), plus LinkedIn/GitHub. See *Privacy notes* below.
- **Privacy-first by construction** — everything runs in the visitor's browser; questions never leave the page.
- **Forkable** — swap `data/profile.json` and `data/kb.json` and the same code renders someone else's portfolio and twin.

## Quick start

Serve it locally (required — see the `file://` note below):

```bash
npm run serve
# equivalent to: python3 -m http.server 8000
# then visit http://localhost:8000
```

Any static host works (GitHub Pages, Netlify, Cloudflare Pages, S3, …) — deploy the repository root as-is. All paths are relative, so project subpaths (e.g. `username.github.io/repo/`) work.

> **`file://` limitation:** opening `index.html` directly from disk will *not* work in v2. The page uses ES modules and `fetch()` to load `data/profile.json` / `data/kb.json`, both of which browsers block under `file://`. Use `npm run serve` (or any static server) for local preview. This is the one deliberate trade-off of the refactor; v1's single file could be opened directly.

## Project structure

```
.
├── index.html                  # shell only: head, CSS links, #app, module entry
├── css/
│   ├── base.css                # tokens, reset, typography, background
│   ├── layout.css              # nav, hero, stats, sections
│   ├── twin.css                # chat panel, chips, pipeline trace, sources
│   ├── how-built.css           # "How this twin is built" section
│   └── walkthrough.css         # engineers' code walkthrough section
├── js/
│   ├── main.js                 # bootstrap: fetch data, render, wire UI
│   ├── render/
│   │   ├── util.js             # escaping + contact href builders
│   │   ├── hero.js             # nav + hero + stats
│   │   ├── sections.js         # ask / experience / projects / skills / contact / footer
│   │   └── contact.js          # Email/WhatsApp buttons, copy fallback, wiring
│   └── twin/
│       ├── tokenize.js         # stopwords + tokenizer
│       ├── synonyms.js         # 52-key synonym map + expandTerms (0.55)
│       ├── retrieve.js         # field-weighted index, IDF, hybrid retrieval
│       ├── rerank.js           # reranking, relevance, confidence
│       ├── answer.js           # grounding gate (1.7), answer/meta assembly
│       └── ui.js               # chat UI, pipeline trace, probe buttons
├── twin.config.json            # USER-EDITED config: URLs/inputs for auto-generation
├── tools/
│   ├── generate.mjs            # auto-build data/*.json from twin.config.json
│   └── lib/                    # config / github / documents / build modules
├── data/
│   ├── profile.json            # ALL personal content (generated or hand-edited)
│   └── kb.json                 # twin knowledge chunks (generated or hand-curated)
├── tests/
│   ├── twin.test.js            # engine tests (imports modules directly)
│   ├── profile.test.js         # profile/kb schema + rendered structure
│   └── generate.test.js        # generator unit tests (fixtures, no network)
├── docs/ARCHITECTURE.md
├── package.json                # serve/test scripts; zero dependencies
└── .github/workflows/test.yml  # CI: run tests on push / pull request
```

## Auto-build from config

`data/profile.json` and `data/kb.json` can be **auto-generated** from a single user-edited config file, **`twin.config.json`** (repo root), which holds the required URLs and inputs. Edit the config, run the generator, review, publish:

```bash
# 1. Edit twin.config.json (URLs, CV path, contact privacy flags, featured projects)
npm run generate:dry     # preview: fetch sources, validate, write nothing
npm run generate         # write data/profile.json + data/kb.json (backs up previous to data/.backup/)
npm test                 # schema + engine + generator tests
npm run serve            # preview locally, ask the twin a few questions
```

| Config field | Meaning |
|---|---|
| `identity.name/headline/location/since/summary` | Who you are; `summary` overrides CV/GitHub text when set |
| `urls.github` | GitHub profile URL or username — public API: profile, repos, languages/topics/stars, featured READMEs |
| `urls.linkedin` | LinkedIn URL — **stored and displayed only, never scraped** (no public profile API; scraping violates LinkedIn ToS) |
| `urls.website` | Optional website/blog URL |
| `cv.path` / `cv.url` | CV PDF (local path relative to the config file, or URL) — summary, roles, bullets, skills extracted |
| `linkedinExport.path` | Official LinkedIn data-export `.zip` (Settings → Get a copy of your data) or profile PDF (More → Save to PDF) |
| `contact.email/whatsapp` + `showEmail/showWhatsapp` | **Privacy gate:** published only when the matching `show*` flag is explicitly `true`; otherwise placeholders are generated and the real values never reach the output |
| `projects.featured/exclude/maxFeatured` | Featured repo names/URLs (in order); default is top repos by stars/activity |
| `overrides` | Any `profile.json` fields to deep-merge last — your manual curation always wins |

Safety and honesty notes:

- The generator **refuses to overwrite** existing `data/*.json` without `--force` (`npm run generate` passes it) and backs up previous files to `data/.backup/<timestamp>/`. Use `--out <dir>` for a side-by-side generated copy, `--dry-run` to preview.
- Editorial HTML fragments (`howBuilt.html`, `walkthrough.html`) are **preserved** from the existing `profile.json` when generating into `data/`; a fresh fork gets generic fragments to replace.
- Generated copy is a starting point, not finished editorial: stats are mined from CV metrics, skills are grouped automatically, KB answers are assembled from source text. The generator prints a **review checklist** — read every `kb.json` answer before publishing, because the twin quotes them verbatim.
- CV parsing uses `pdftotext` when installed, else a built-in zero-dependency PDF text extractor (best on text-based PDFs; scanned/image CVs need OCR first). GitHub-only generation needs nothing but Node ≥ 18.
- GitHub's unauthenticated API is rate-limited (~60 req/hour/IP); if you hit `403 rate limit exceeded`, wait a few minutes and re-run.

## Make it yours (fork & customize)

All personal content lives in two files; no code changes needed for a new person:

1. **`data/profile.json`** — name, headline, stats, nav, hero, ask-section copy and suggestion questions, experience roles, project articles, skills rows, contact details, links, footer. Rich editorial sections (`howBuilt.html`, `walkthrough.html`, `projects.articlesHtml`) are HTML fragments stored in the JSON and injected verbatim — edit them as HTML.
2. **`data/kb.json`** — the twin's knowledge chunks, each `{ id, title, from, keywords, snippet, answer }`. `answer` may contain simple HTML (`<strong>` etc.) and is shown verbatim with a citation. Write answers you would be happy to be quoted on; the twin never paraphrases.
3. Update the `<title>` / meta description in `index.html` (also set at runtime from `profile.meta`), then run `npm test` — schema tests validate both JSON files and the rendered section order.

Contact details in `profile.contact` are rendered as public Email/WhatsApp buttons (hero + contact). Only put details there that you intend to publish.

## How the digital twin works (summary)

1. **Knowledge base** — 18 hand-curated chunks in `data/kb.json`, distilled from the owner's CV, LinkedIn, and GitHub projects.
2. **Tokenize + expand** — the question is lowercased, hyphen-split, stopword-filtered, then expanded with a 52-key synonym/concept map (original terms weigh `1`, expansions `0.55`).
3. **Hybrid retrieval** — every chunk is scored BM25-style: `weight × idf × tf/(tf+2.2)` over a field-weighted index (keywords ×3, title ×2.5, snippet ×1.2, answer ×0.7), plus small phrase bonuses for known intents.
4. **Reranking** — the top 6 are rescored by `score × (1 + 0.22·titleHits + 0.35·coverage)`.
5. **Grounded generation + self-check** — if the top chunk clears the grounding threshold (reranked score ≥ `1.7` and ≥1 original term matched), the answer is assembled verbatim from the top one or two chunks with citations. Below threshold, the twin refuses. Confidence is a saturation curve capped at 97%; refusals are capped at 38%.

Full details, formulas, and trade-offs: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Testing

Requires Node.js ≥18 (no npm dependencies to install):

```bash
npm test
# equivalent to:
node --test tests/*.test.js
```

32 tests: the 23 v1 engine tests ported to import the ES modules directly (KB shape/ids, tokenization, synonym weights, grounding for flagship/GreekNN/FinBERT questions, refusal, rerank ordering, confidence bounds, contact links, no-private-data guard), plus 9 schema/structure tests for `profile.json`/`kb.json`, rendered section order, and shell asset references.

## Privacy notes

- The email address and WhatsApp number on the page are **intentionally public** — the owner explicitly chose Email/WhatsApp contact buttons (hero and contact section) so recruiters and collaborators can reach him. They are the only personal contact details in the data files.
- Visitor questions are processed entirely in the browser. There is no analytics, tracking, form submission, or network call in the twin (external requests: Google Fonts, plus the same-origin `data/*.json` files).

## Honest boundary: demo miniature vs production systems

This page is a **deliberate in-browser miniature** of the owner's RAG pattern. No LLM, embeddings, FAISS, LangGraph, Flask, MCP, FinBERT, or ONNX code runs on the page; answers are pre-written per chunk and assembled verbatim. The production systems it describes live in their own repositories:

- **KnowledgeStore** — self-healing RAG FAQ assistant: LangGraph quality gates with regeneration, hybrid BM25 + FAISS search over HuggingFace embeddings, reranking, Flask, MCP, fully offline. https://github.com/piyush-personalProject/faq-rag-assistant
- **GreekNN** — real-time neural-network portfolio risk: FinBERT news pipeline → volatility shock model → Greeks (Delta/Gamma/Vega/Theta/Rho) via ONNX/PyTorch/Black-Scholes, FastAPI + WebSockets, Redis, Docker, Prometheus. https://github.com/piyush-personalProject/greek-nn

## Roadmap

- **Generic generator** — ingest a GitHub username (public API), a CV PDF, and a LinkedIn data export/profile PDF, and generate `profile.json` + `kb.json` automatically (with human review before publishing).
- **Phase 2 backend** — deploy the real KnowledgeStore backend and point the twin at it: real embeddings, FAISS retrieval, LLM generation, and LangGraph regeneration behind the same UI trace.

## License

© Piyush Jain. All rights reserved. This is a personal portfolio; the code and content are published for viewing and evaluation, not for reuse or redistribution without permission.
