/* Ask / experience / projects / skills / contact / footer sections.
   Rich editorial sections (how-built, walkthrough, project articles)
   are stored as HTML fragments in profile.json and injected verbatim,
   so v2 renders byte-identical content to v1. */
import { esc } from "./util.js";
import { emailButton, whatsappButton, contactDirect } from "./contact.js";

function secHead(index, id, heading){
  return '<div class="sec-head"><span class="sec-index">'+esc(index)+'</span><h2 id="'+id+'">'+esc(heading)+'</h2></div>';
}

export function renderAsk(p){
  const a = p.ask;
  const steps = a.traceSteps.map((s,i) =>
    '<div class="tstep" data-step="'+esc(s.step)+'"><span class="node">'+(i+1)+'</span>' +
    '<div><h4>'+esc(s.title)+'</h4><p>'+s.bodyHtml+'</p></div>' +
    '<span class="tstatus">waiting</span></div>'
  ).join("");
  return '<section id="ask" aria-labelledby="ask-h"><div class="wrap">' +
    secHead(a.index, "ask-h", a.heading) +
    '<p class="sec-sub">'+a.subHtml+'</p>' +
    '<div class="demo-grid">' +
    '<div class="panel chat-panel"><div class="panel-head">' +
      '<span class="avatar" aria-hidden="true">'+esc(p.person.initials)+'</span>' +
      '<div><h3>'+esc(a.panelTitle)+'</h3><p>'+esc(a.panelSub)+'</p></div>' +
      '<span class="live">\u25cf LIVE DEMO</span></div>' +
      '<div class="chat-log" id="chatLog" aria-live="polite" aria-label="Conversation with the AI twin"></div>' +
      '<div class="chips" id="chips" role="group" aria-label="Suggested questions"></div>' +
      '<form class="ask-form" id="askForm">' +
      '<label class="mono" for="askInput" style="position:absolute;left:-9999px">'+esc(a.inputLabel)+'</label>' +
      '<input id="askInput" type="text" autocomplete="off" maxlength="240" placeholder="'+esc(a.placeholder)+'" />' +
      '<button class="ask-btn" id="askBtn" type="submit">Ask ' +
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg></button>' +
      '</form></div>' +
    '<div class="panel trace-panel" aria-label="Pipeline trace for the latest answer">' +
      '<div class="panel-head"><div><h3>'+esc(a.traceTitle)+'</h3><p>'+esc(a.traceSub)+'</p></div>' +
      '<span class="live" id="traceState">IDLE</span></div>' +
      '<div class="trace-steps" id="traceSteps">'+steps+'</div>' +
      '<div class="sources" id="sources"><h4>Retrieved sources</h4>' +
      '<div class="sources-empty">'+esc(a.sourcesEmpty)+'</div></div>' +
      '<div class="conf-row" id="confRow" hidden><div class="score-row">' +
      '<span class="conf-lbl">Retrieval confidence</span>' +
      '<span class="score-bar"><span class="score-fill" id="confFill" style="width:0%"></span></span>' +
      '<span class="score-val" id="confVal">\u2014</span></div></div>' +
    '</div></div>' +
    '<p class="demo-note">'+a.noteHtml+'</p>' +
    '</div></section>';
}

export function renderExperience(p){
  const e = p.experience;
  const roles = e.roles.map(r =>
    '<div class="role'+(r.current ? " current" : "")+'"><div class="role-head">' +
    '<h3>'+esc(r.company)+'</h3><span class="role-title">'+esc(r.title)+'</span>' +
    '<span class="role-when">'+esc(r.when)+'</span></div><ul>' +
    r.bulletsHtml.map(b => '<li>'+b+'</li>').join("") + '</ul></div>'
  ).join("");
  return '<section id="experience" aria-labelledby="exp-h"><div class="wrap">' +
    secHead(e.index, "exp-h", e.heading) +
    '<p class="sec-sub">'+e.subHtml+'</p>' +
    '<div class="timeline">'+roles+'</div></div></section>';
}

export function renderProjects(p){
  const pr = p.projects;
  return '<section id="projects" aria-labelledby="projects-h"><div class="wrap">' +
    secHead(pr.index, "projects-h", pr.heading) +
    '<p class="sec-sub">'+pr.subHtml+'</p>' +
    pr.articlesHtml.join("\n") + "\n" + (pr.miniProjectHtml || "") +
    '</div></section>';
}

export function renderSkills(p){
  const s = p.skills;
  const rows = s.rows.map(r =>
    '<div class="skill-row"><div><h3>'+r.titleHtml+'</h3>' +
    '<p class="skill-blurb">'+r.blurbHtml+'</p></div><div class="tags">' +
    r.tags.map(t => '<span class="tag'+(t.hot ? " hot" : "")+'">'+esc(t.label)+'</span>').join("") +
    '</div></div>'
  ).join("");
  return '<section id="skills" aria-labelledby="skills-h"><div class="wrap">' +
    secHead(s.index, "skills-h", s.heading) +
    '<p class="sec-sub">'+s.subHtml+'</p>' +
    '<div class="skill-rows">'+rows+'</div></div></section>';
}

export function renderContact(p){
  const c = p.contactSection;
  return '<div class="contact" id="contact"><div class="glow" aria-hidden="true"></div>' +
    '<div class="wrap contact-in"><h2>'+c.headingHtml+'</h2><p>'+esc(c.body)+'</p>' +
    '<div class="contact-ctas">' +
    emailButton(p, "btn-primary", 18) + whatsappButton(p, 18) +
    '<a class="btn btn-ghost" href="'+esc(p.links.linkedin)+'" target="_blank" rel="noopener">Connect on LinkedIn \u2197</a>' +
    '<a class="btn btn-ghost" href="'+esc(p.links.githubKnowledgeStore)+'" target="_blank" rel="noopener">KnowledgeStore on GitHub \u2197</a>' +
    '<a class="btn btn-ghost" href="'+esc(p.links.githubGreekNN)+'" target="_blank" rel="noopener">GreekNN on GitHub \u2197</a>' +
    '</div>' + contactDirect(p) + '</div></div>';
}

export function renderFooter(p){
  return '<footer><div class="wrap foot-in"><span>'+esc(p.footer.left)+'</span>' +
    '<span class="mono">'+esc(p.footer.middle)+'</span>' +
    '<div class="foot-links">' +
    '<a href="'+esc(p.links.linkedin)+'" target="_blank" rel="noopener">LinkedIn</a>' +
    '<a href="'+esc(p.links.githubKnowledgeStore)+'" target="_blank" rel="noopener">GitHub</a>' +
    '<a href="#top">Back to top \u2191</a></div></div></footer>';
}
