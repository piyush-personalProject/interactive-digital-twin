/* Bootstrap: load profile + KB data, render sections, wire twin/contact.
   All personal content lives in data/profile.json and data/kb.json —
   fork the repo, swap those two files, and the site is yours. */
import { renderNav, renderHero } from "./render/hero.js";
import { renderAsk, renderExperience, renderProjects, renderSkills, renderContact, renderFooter } from "./render/sections.js";
import { wireContact } from "./render/contact.js";
import { initTwin } from "./twin/ui.js";

async function loadJson(path){
  const res = await fetch(path);
  if(!res.ok) throw new Error("Failed to load " + path + ": " + res.status);
  return res.json();
}

async function main(){
  const [profile, kb] = await Promise.all([
    loadJson("data/profile.json"),
    loadJson("data/kb.json"),
  ]);
  document.title = profile.meta.title;
  const desc = document.querySelector('meta[name="description"]');
  if(desc) desc.setAttribute("content", profile.meta.description);

  document.getElementById("app").innerHTML =
    renderNav(profile) +
    renderHero(profile) +
    "<main>" +
      renderAsk(profile) +
      profile.howBuilt.html +
      profile.walkthrough.html +
      renderExperience(profile) +
      renderProjects(profile) +
      renderSkills(profile) +
      renderContact(profile) +
    "</main>" +
    renderFooter(profile);

  wireContact(document);
  initTwin(profile, kb);
}

main().catch(function(err){
  document.getElementById("app").innerHTML =
    '<p style="padding:40px 22px">Could not load portfolio data. ' +
    'If you opened this file directly (file://), serve it instead: <code>npm run serve</code>.</p>';
  console.error(err);
});
