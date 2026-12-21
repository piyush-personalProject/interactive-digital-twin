/* Synonym expansion — map and weights moved verbatim from v1 (52 keys, 0.55). */
const SYNONYMS = {
  "rag": [
    "retrieval",
    "augmented",
    "generation",
    "knowledgestore"
  ],
  "llm": [
    "language",
    "model",
    "genai"
  ],
  "ai": [
    "artificial",
    "intelligence",
    "genai",
    "rag",
    "machine"
  ],
  "genai": [
    "ai",
    "llm",
    "rag"
  ],
  "job": [
    "role",
    "career",
    "work"
  ],
  "work": [
    "role",
    "career",
    "experience"
  ],
  "career": [
    "experience",
    "history",
    "roles"
  ],
  "experience": [
    "career",
    "history"
  ],
  "team": [
    "teams",
    "leadership",
    "mentoring"
  ],
  "teams": [
    "team",
    "leadership",
    "mentoring"
  ],
  "lead": [
    "leadership",
    "mentoring",
    "manage"
  ],
  "manage": [
    "leadership",
    "mentoring"
  ],
  "boss": [
    "leadership"
  ],
  "money": [
    "savings",
    "saved",
    "cost",
    "million"
  ],
  "save": [
    "savings",
    "saved",
    "cost"
  ],
  "saved": [
    "savings",
    "cost",
    "million"
  ],
  "fast": [
    "performance",
    "speed",
    "latency",
    "throughput"
  ],
  "faster": [
    "performance",
    "speed"
  ],
  "speed": [
    "performance",
    "latency"
  ],
  "bank": [
    "standard",
    "chartered",
    "morgan",
    "credit",
    "goldman",
    "fintech"
  ],
  "banks": [
    "standard",
    "morgan",
    "credit",
    "goldman"
  ],
  "hire": [
    "contact",
    "connect",
    "linkedin"
  ],
  "hiring": [
    "contact",
    "connect"
  ],
  "reach": [
    "contact",
    "connect"
  ],
  "skill": [
    "skills",
    "expertise",
    "stack"
  ],
  "skills": [
    "expertise",
    "capabilities"
  ],
  "tech": [
    "stack",
    "engineering",
    "technologies"
  ],
  "technology": [
    "stack",
    "engineering"
  ],
  "project": [
    "projects",
    "built",
    "knowledgestore",
    "platform"
  ],
  "projects": [
    "built",
    "knowledgestore",
    "platform"
  ],
  "build": [
    "built",
    "developed",
    "designed"
  ],
  "built": [
    "developed",
    "designed"
  ],
  "risk": [
    "var",
    "market",
    "attribution"
  ],
  "trading": [
    "desks",
    "fx",
    "trader"
  ],
  "finance": [
    "fintech",
    "market",
    "risk",
    "trading"
  ],
  "fintech": [
    "finance",
    "market",
    "risk"
  ],
  "hallucinate": [
    "faithfulness",
    "accuracy",
    "quality",
    "regenerate"
  ],
  "hallucination": [
    "faithfulness",
    "accuracy",
    "quality"
  ],
  "trust": [
    "faithfulness",
    "quality",
    "accuracy"
  ],
  "private": [
    "privacy",
    "offline",
    "local"
  ],
  "security": [
    "privacy",
    "offline"
  ],
  "current": [
    "present",
    "standard",
    "chartered",
    "now"
  ],
  "now": [
    "present",
    "standard",
    "chartered"
  ],
  "where": [
    "singapore",
    "standard"
  ],
  "education": [
    "degree",
    "university",
    "study"
  ],
  "degree": [
    "education",
    "university"
  ],
  "greeks": [
    "delta",
    "gamma",
    "vega",
    "theta",
    "rho",
    "greeknn"
  ],
  "neural": [
    "network",
    "pytorch",
    "onnx",
    "greeknn"
  ],
  "nlp": [
    "finbert",
    "sentiment",
    "news"
  ],
  "news": [
    "headline",
    "finbert",
    "sentiment"
  ],
  "volatility": [
    "vol",
    "shock",
    "surface"
  ],
  "quant": [
    "greeks",
    "risk",
    "volatility"
  ]
};

function expandTerms(terms){
  var out = {}, list = [];
  terms.forEach(function(t){
    if(!out[t]){ out[t]=1; list.push({term:t, weight:1}); }
    (SYNONYMS[t]||[]).forEach(function(s){
      if(!out[s]){ out[s]=0.55; list.push({term:s, weight:0.55}); }
    });
  });
  return list;
}
export { SYNONYMS, expandTerms };
