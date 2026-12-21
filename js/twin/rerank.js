/* Stage 2: reranking + relevance/confidence — verbatim from v1. */
import { tokenize } from "./tokenize.js";

function rerank(results, question){
  var qTerms = tokenize(question);
  var scored = results.slice(0, 6).map(function(r, pos){
    var titleTerms = tokenize(r.chunk.title);
    var titleHits = qTerms.filter(function(t){ return titleTerms.indexOf(t) > -1; }).length;
    var coverage = r.qTerms ? (r.matched / r.qTerms) : 0;
    var rerankScore = r.score * (1 + 0.22*titleHits + 0.35*coverage);
    return { chunk:r.chunk, index:r.index, score:r.score, matched:r.matched,
             qTerms:r.qTerms, rerankScore:rerankScore, retrievalRank:pos+1 };
  });
  scored.sort(function(a,b){ return b.rerankScore - a.rerankScore; });
  return scored;
}

function relevancePct(score){ return Math.min(98, Math.round(100 * (1 - Math.exp(-score/5.2)))); }
function confidencePct(top, second){
  var base = 1 - Math.exp(-top/5.2);
  var margin = second > 0 ? Math.min(0.12, (top-second)/Math.max(top,1) * 0.15) : 0.1;
  return Math.min(97, Math.round(100 * Math.min(1, base + margin)));
}
export { rerank, relevancePct, confidencePct };
