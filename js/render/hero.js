/* Nav + hero + stats, rendered from data/profile.json. */
import { esc } from "./util.js";
import { emailButton, whatsappButton, contactDirect } from "./contact.js";

export function renderNav(p){
  const links = p.nav.map(n => '<a href="'+esc(n.href)+'">'+esc(n.label)+'</a>').join("");
  return '<nav aria-label="Page"><div class="wrap nav-in">' +
    '<a class="nav-mark" href="#top"><span class="dot" aria-hidden="true"></span>' +
    esc(p.person.name.toUpperCase()).replace(" ","&nbsp;") + '</a>' +
    '<div class="nav-links">' + links +
    '<a class="nav-cta" href="'+esc(p.links.linkedin)+'" target="_blank" rel="noopener">LinkedIn \u2197</a>' +
    '</div></div></nav>';
}

export function renderHero(p){
  const h = p.hero;
  const steps = h.systemCard.steps.map((s,i) =>
    '<div class="sysstep"><span class="node">0'+(i+1)+'</span><div><h3>'+esc(s.title)+'</h3><p>'+s.bodyHtml+'</p></div></div>'
  ).join("");
  const stats = h.stats.map(s =>
    '<div class="stat"><div class="num">'+s.numHtml+'</div><div class="lbl">'+esc(s.label)+'</div></div>'
  ).join("");
  return '<header class="hero" id="top"><div class="glow" aria-hidden="true"></div><div class="wrap">' +
    '<div class="hero-grid"><div>' +
    '<p class="hero-eyebrow">'+h.eyebrowHtml+'</p>' +
    '<h1>'+h.headlineHtml+'</h1>' +
    '<p class="hero-role">'+h.roleHtml+'</p>' +
    '<p class="hero-lede">'+esc(h.lede)+'</p>' +
    '<div class="hero-ctas">' +
      '<a class="btn btn-primary" href="#ask">' +
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> Ask my AI twin</a>' +
      emailButton(p, "btn-ghost", 17) +
      whatsappButton(p, 17) +
      '<a class="btn btn-ghost" href="#projects">See the projects</a>' +
    '</div>' + contactDirect(p) +
    '</div>' +
    '<aside class="syscard" aria-label="How the AI twin on this page works">' +
      '<div class="syscard-head"><span class="pulse" aria-hidden="true"></span><span>'+esc(h.systemCard.headLeft)+'</span><b>'+esc(h.systemCard.headRight)+'</b></div>' +
      '<div class="sysflow">'+steps+'</div></aside>' +
    '</div>' +
    '<div class="stats" aria-label="Headline impact">'+stats+'</div>' +
    '</div></header>';
}
