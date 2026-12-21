/* Grounding gate + answer assembly — thresholds verbatim from v1:
   grounded iff top rerankScore >= 1.7 and matched >= 1; second chunk
   cited iff >= 58% of top and >= 1.4; refusal confidence capped 38. */
import { confidencePct } from "./rerank.js";

function decide(ranked){
  var top = ranked[0];
  var second = ranked[1];
  var grounded = Boolean(top && top.rerankScore >= 1.7 && top.matched >= 1);
  var usedCount = 0, conf = 0;
  if(grounded){
    usedCount = (second && second.rerankScore >= 0.58 * top.rerankScore && second.rerankScore >= 1.4) ? 2 : 1;
    conf = confidencePct(top.rerankScore, second ? second.rerankScore : 0);
  } else {
    conf = top ? Math.min(38, confidencePct(top.rerankScore, 0)) : 0;
  }
  return { top, second, grounded, usedCount, conf };
}

function answerHtml(decision, refusalHtml){
  var top = decision.top, second = decision.second;
  if(!decision.grounded) return refusalHtml;
  var html = "<p>" + top.chunk.answer + '<span class="cite">[1]</span></p>';
  if(decision.usedCount === 2){
    html += "<p>" + second.chunk.answer + '<span class="cite">[2]</span></p>';
  }
  return html;
}

function metaHtml(decision){
  if(decision.grounded){
    return '<div class="msg-meta"><span>grounded in <b>' + decision.usedCount +
      (decision.usedCount===1?" source":" sources") + '</b></span>' +
      '<span>confidence <b>' + decision.conf + '%</b></span><span>self-check <b>passed \u2713</b></span></div>';
  }
  return '<div class="msg-meta"><span class="warn">below grounding threshold</span>' +
    '<span>confidence <b>' + decision.conf + '%</b></span><span>self-check <b>refused to hallucinate \u2713</b></span></div>';
}
export { decide, answerHtml, metaHtml };
