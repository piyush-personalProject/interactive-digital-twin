/* Contact buttons + copyable direct details (hero and contact section).
   Links keep target="_blank" so mail/WhatsApp opens in a new context
   instead of navigating an embedded frame (the v1 webview fix). */
import { esc, mailtoHref, whatsappHref, gmailHref } from "./util.js";

const mailIcon = (size) =>
  '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>';
const waIcon = (size) =>
  '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>';

export function emailButton(profile, cls, size){
  const c = profile.contact;
  return '<a class="btn '+cls+'" href="'+esc(mailtoHref(c))+'" target="_blank" rel="noopener" aria-label="Email '+
    esc(profile.person.name.split(" ")[0])+' at '+esc(c.email)+'">'+mailIcon(size)+' Email me</a>';
}
export function whatsappButton(profile, size){
  const c = profile.contact;
  return '<a class="btn btn-whatsapp" href="'+esc(whatsappHref(c))+'" target="_blank" rel="noopener" aria-label="Message '+
    esc(profile.person.name.split(" ")[0])+' on WhatsApp">'+waIcon(size)+' WhatsApp me</a>';
}
export function contactDirect(profile){
  const c = profile.contact;
  return '<p class="contact-direct" aria-label="Direct contact details">' +
    '<span class="cd-item"><a class="cd-value" href="'+esc(mailtoHref(c))+'" target="_blank" rel="noopener">'+esc(c.email)+'</a>' +
    '<button type="button" class="copy-btn" data-copy="'+esc(c.email)+'" aria-label="Copy email address">Copy</button></span>' +
    '<span class="cd-sep" aria-hidden="true">\u00b7</span>' +
    '<span class="cd-item"><a class="cd-value" href="'+esc(whatsappHref(c))+'" target="_blank" rel="noopener">'+esc(c.whatsappDisplay)+'</a>' +
    '<button type="button" class="copy-btn" data-copy="'+esc(c.whatsapp)+'" aria-label="Copy WhatsApp number">Copy</button></span>' +
    '<span class="cd-note">If a button doesn\'t open your mail or WhatsApp app, copy the details above \u2014 or <a href="'+
    esc(gmailHref(c))+'" target="_blank" rel="noopener">write to me in Gmail \u2197</a>.</span></p>';
}

/* Wire copy buttons + fallback highlight. Never preventDefault the tap. */
export function wireContact(root){
  function flashDetails(link){
    var scope = link.closest("header, .contact") || root;
    var row = scope.querySelector(".contact-direct");
    if(!row) return;
    row.classList.add("flash");
    setTimeout(function(){ row.classList.remove("flash"); }, 2600);
  }
  root.querySelectorAll('a[href^="mailto:"], a[href^="https://wa.me/"]').forEach(function(link){
    link.addEventListener("click", function(){ flashDetails(link); });
  });
  function legacyCopy(text){
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch(err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  root.querySelectorAll(".copy-btn").forEach(function(btn){
    btn.addEventListener("click", function(){
      var text = btn.getAttribute("data-copy");
      var done = function(ok){
        btn.textContent = ok ? "Copied \u2713" : "Select & copy";
        if(!ok){
          var value = btn.parentElement.querySelector(".cd-value");
          if(value && window.getSelection){
            var range = document.createRange();
            range.selectNodeContents(value);
            var sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
        setTimeout(function(){ btn.textContent = "Copy"; }, 2200);
      };
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(
          function(){ done(true); },
          function(){ done(legacyCopy(text)); }
        );
      } else {
        done(legacyCopy(text));
      }
    });
  });
}
