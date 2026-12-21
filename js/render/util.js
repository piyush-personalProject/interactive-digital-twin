/* Shared render helpers. */
export function esc(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
export function mailtoHref(contact){
  return "mailto:" + contact.email + "?subject=" + encodeURIComponent(contact.emailSubject);
}
export function whatsappHref(contact){
  return "https://wa.me/" + contact.whatsapp.replace(/[^0-9]/g,"") +
    "?text=" + encodeURIComponent(contact.whatsappText);
}
export function gmailHref(contact){
  return "https://mail.google.com/mail/?view=cm&fs=1&to=" + contact.email +
    "&su=" + encodeURIComponent(contact.emailSubject);
}
