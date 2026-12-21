/* Twin chat UI + pipeline trace. Behaviour and staged timings
   (520/520/640/560ms) moved verbatim from v1; content (suggestions,
   welcome, refusal) now comes from data/profile.json. */
import { createRetriever } from "./retrieve.js";
import { rerank, relevancePct } from "./rerank.js";
import { decide, answerHtml, metaHtml } from "./answer.js";
import { esc } from "../render/util.js";

export function initTwin(profile, kb){
  var chatLog = document.getElementById("chatLog");
  if(!chatLog) return;
  var retriever = createRetriever(kb);
  var chipsEl = document.getElementById("chips");
  var form = document.getElementById("askForm");
  var input = document.getElementById("askInput");
  var askBtn = document.getElementById("askBtn");
  var sourcesEl = document.getElementById("sources");
  var traceState = document.getElementById("traceState");
  var confRow = document.getElementById("confRow");
  var confFill = document.getElementById("confFill");
  var confVal = document.getElementById("confVal");
  document.getElementById("kbSize").textContent = kb.length;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var busy = false;

  function sleep(ms){ return new Promise(function(r){ setTimeout(r, reduced ? Math.min(ms,40) : ms); }); }
  function scrollChat(){ chatLog.scrollTop = chatLog.scrollHeight; }

  function addUserMsg(text){
    var d = document.createElement("div");
    d.className = "msg msg-user";
    d.innerHTML = "<p>" + esc(text) + "</p>";
    chatLog.appendChild(d); scrollChat();
    return d;
  }
  function addBotMsg(html){
    var d = document.createElement("div");
    d.className = "msg msg-bot";
    d.innerHTML = html;
    chatLog.appendChild(d); scrollChat();
    return d;
  }

  function setStep(name, state, statusText){
    var el = document.querySelector('.tstep[data-step="' + name + '"]');
    if(!el) return;
    el.classList.remove("active","done");
    if(state) el.classList.add(state);
    var node = el.querySelector(".node");
    var order = {retrieve:"1", rerank:"2", generate:"3", check:"4"};
    node.textContent = state === "done" ? "✓" : order[name];
    if(statusText) el.querySelector(".tstatus").textContent = statusText;
  }
  function resetTrace(){
    ["retrieve","rerank","generate","check"].forEach(function(s){ setStep(s, "", "waiting"); });
    confRow.hidden = true;
    confFill.style.width = "0%";
    confVal.textContent = "—";
  }

  function renderSources(ranked, usedCount){
    var html = "<h4>Retrieved sources · reranked</h4>";
    var shown = ranked.filter(function(r){ return r.rerankScore > 0.4; }).slice(0, 3);
    if(shown.length < usedCount) shown = ranked.slice(0, usedCount);
    shown.forEach(function(r, i){
      var pct = relevancePct(r.rerankScore);
      var used = i < usedCount;
      html += '<div class="src-card" style="animation-delay:' + (i*90) + 'ms' + (used ? "" : ";opacity:.55") + '">' +
        '<div class="src-top"><span class="src-rank">[' + (i+1) + ']</span>' +
        '<span class="src-title">' + esc(r.chunk.title) + '</span>' +
        '<span class="src-from">' + esc(r.chunk.from) + '</span></div>' +
        '<p class="src-text">' + esc(r.chunk.snippet) + '</p>' +
        '<div class="score-row"><span>relevance</span>' +
        '<span class="score-bar"><span class="score-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="score-val">' + pct + '%</span></div>' +
        '<div class="score-row" style="margin-top:6px"><span class="mono" style="font-size:.7rem;color:var(--faint)">' +
          (used ? "cited in answer" : "considered, not cited") +
          " · retrieval rank #" + r.retrievalRank + " → reranked #" + (i+1) +
        '</span></div></div>';
    });
    sourcesEl.innerHTML = html;
  }

  function setBusy(b){
    busy = b;
    askBtn.disabled = b;
    input.disabled = b;
    chipsEl.querySelectorAll(".chip").forEach(function(c){ c.disabled = b; });
    traceState.textContent = b ? "RUNNING" : "IDLE";
  }

  async function ask(question){
    if(busy || !question.trim()) return;
    setBusy(true);
    resetTrace();
    addUserMsg(question);

    /* --- Stage 1: hybrid retrieval --- */
    setStep("retrieve", "active", "searching…");
    var t0 = performance.now();
    var retrieved = retriever.retrieve(question);
    var elapsed = Math.max(0.1, performance.now() - t0);
    await sleep(520);
    var candidates = retrieved.filter(function(r){ return r.score > 0.4; }).length;
    setStep("retrieve", "done", candidates + " candidates · " + elapsed.toFixed(1) + "ms");

    /* --- Stage 2: reranking --- */
    setStep("rerank", "active", "rescoring…");
    var ranked = rerank(retrieved, question);
    await sleep(520);
    setStep("rerank", "done", "top-" + Math.min(3, candidates || 0) + " selected");

    var decision = decide(ranked);
    var typing = addBotMsg('<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>');

    /* --- Stage 3: grounded generation --- */
    setStep("generate", "active", "composing…");
    await sleep(640);
    setStep("generate", "done", decision.grounded ? decision.usedCount + " source" + (decision.usedCount===1?"":"s") + " cited" : "no grounded source");

    /* --- Stage 4: quality self-check --- */
    setStep("check", "active", "verifying…");
    await sleep(560);
    setStep("check", "done", decision.grounded ? "faithfulness ✓" : "refusal ✓");

    typing.innerHTML = answerHtml(decision, profile.ask.refusalHtml) + metaHtml(decision);
    scrollChat();

    if(decision.grounded || (decision.top && decision.top.rerankScore > 0.4)){
      renderSources(ranked, decision.usedCount);
    } else {
      sourcesEl.innerHTML = "<h4>Retrieved sources</h4>" +
        '<div class="sources-empty">' + esc(profile.ask.sourcesEmptyHtml) + '</div>';
    }
    confRow.hidden = false;
    requestAnimationFrame(function(){
      confFill.style.width = decision.conf + "%";
      confVal.textContent = decision.conf + "%";
    });

    setBusy(false);
    input.focus({ preventScroll:true });
  }

  /* suggestion chips */
  profile.ask.suggestions.forEach(function(q){
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = q;
    b.addEventListener("click", function(){ ask(q); });
    chipsEl.appendChild(b);
  });

  form.addEventListener("submit", function(e){
    e.preventDefault();
    var q = input.value;
    input.value = "";
    ask(q);
  });

  /* code-walkthrough probe buttons run a question on the live twin */
  document.querySelectorAll(".probe-btn").forEach(function(btn){
    btn.addEventListener("click", function(){
      document.getElementById("ask").scrollIntoView({ behavior:"smooth", block:"start" });
      if(askBtn && askBtn.disabled){ input.value = btn.getAttribute("data-q"); return; }
      input.value = btn.getAttribute("data-q");
      setTimeout(function(){
        if(form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event("submit", { cancelable:true }));
      }, 450);
    });
  });

  /* welcome + auto-run the flagship question */
  addBotMsg(profile.ask.welcomeHtml);
  setTimeout(function(){ ask(profile.ask.autoQuestion); }, reduced ? 60 : 700);
}
