/* Sky Livraison — connexion et création de compte */
function setMode(m){
  var up=m==="up";
  $("#fin").hidden=up;$("#fup").hidden=!up;
  $("#tin").className=up?"":"on";$("#tup").className=up?"on":"";
  $("#ttl").textContent=up?"Créer votre compte":"Bon retour";
  $("#sub").textContent=up?"Quelques informations suffisent pour commander.":"Connectez-vous pour accéder à votre espace.";
  say("");
}
$("#tin").onclick=function(){setMode("in")};
$("#tup").onclick=function(){setMode("up")};

async function goHome(userId){
  var p=(await sb.from("profiles").select("role").eq("id",userId).single()).data;
  if(!p){await sb.auth.signOut();say("Profil introuvable. Vérifiez que le script SQL a bien été exécuté dans Supabase.",1);return false}
  location.replace(PAGE[p.role]);return true;
}

(async function(){
  if(!OK){say("Configuration manquante : renseignez l’URL et la clé Supabase dans config.js.",1);return}
  var s=(await sb.auth.getSession()).data.session;
  if(s)await goHome(s.user.id);
})();

$("#fin").onsubmit=async function(e){
  e.preventDefault();if(!OK)return;
  var d=new FormData(e.target),btn=e.target.querySelector("button");btn.disabled=true;
  var r=await sb.auth.signInWithPassword({email:d.get("email").trim().toLowerCase(),password:d.get("pw")});
  if(r.error){say(trErr(r.error.message),1);btn.disabled=false;return}
  if(!(await goHome(r.data.user.id)))btn.disabled=false;
};

$("#fup").onsubmit=async function(e){
  e.preventDefault();if(!OK)return;
  var d=new FormData(e.target),btn=e.target.querySelector("button");btn.disabled=true;
  var r=await sb.auth.signUp({email:d.get("email").trim().toLowerCase(),password:d.get("pw"),options:{data:{nom:d.get("nom").trim(),tel:d.get("tel").trim()}}});
  if(r.error){say(trErr(r.error.message),1);btn.disabled=false;return}
  if(r.data.session){if(!(await goHome(r.data.user.id)))btn.disabled=false;return}
  setMode("in");say("Compte créé. Confirmez votre e-mail avec le message reçu, puis connectez-vous.");btn.disabled=false;
};
