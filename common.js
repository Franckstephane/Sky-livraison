/* Sky Livraison — fonctions communes à toutes les pages */
var OK=!!(window.supabase&&/^https:\/\//.test(CFG.url)),sb=OK?supabase.createClient(CFG.url,CFG.key):null;
var PAGE={client:"client.html",livreur:"livreur.html",admin:"admin.html"};
var ROLES={client:"Client",livreur:"Livreur",admin:"Administrateur"};
var LBL={attente:"En attente",cours:"En cours",livre:"Livré",annule:"Annulé"};
var T={base:500,km:150,kg_seuil:5,kg:100,urgent:1000};

function $(s){return document.querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function fmt(n){return new Intl.NumberFormat("fr-FR").format(Math.round(n))+" FCFA"}
function dt(s){return new Date(s).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"})}
function day(s){return s?String(s).slice(0,10):""}
function price(km,kg,u){return T.base+km*T.km+Math.max(0,kg-T.kg_seuil)*T.kg+(u?T.urgent:0)}
function say(m,e){var b=$("#msg");if(b)b.innerHTML=m?'<div class="msg'+(e?" err":"")+'">'+m+'</div>':""}
function trErr(m){m=m||"";
  return /invalid login/i.test(m)?"E-mail ou mot de passe incorrect, ou compte inexistant.":
    /not confirmed/i.test(m)?"Cet e-mail n’est pas encore confirmé.":
    /already registered/i.test(m)?"Cet e-mail a déjà un compte. Connectez-vous.":
    /rate limit/i.test(m)?"Trop de tentatives. Réessayez dans un moment.":
    /at least 6|weak/i.test(m)?"Mot de passe trop court (6 caractères minimum).":esc(m)}
document.querySelectorAll("img.logo").forEach(function(i){i.src=CFG.logo});

/* ---------- Accès ---------- */
async function guard(role){
  if(!OK){$("#app").innerHTML='<div class="msg err">Configuration manquante : renseignez l’URL et la clé Supabase dans config.js.</div>';return null}
  var s=(await sb.auth.getSession()).data.session;
  if(!s){location.replace("index.html");return null}
  var p=(await sb.from("profiles").select("*").eq("id",s.user.id).single()).data;
  if(!p){await sb.auth.signOut();location.replace("index.html");return null}
  if(p.role!==role){location.replace(PAGE[p.role]);return null}
  $("#who").innerHTML='<span class="mu">'+esc(p.nom||"")+' · '+ROLES[p.role]+'</span><button class="btn s" id="out">Déconnexion</button>';
  $("#out").onclick=async function(){await sb.auth.signOut();location.replace("index.html")};
  return p;
}

/* ---------- Données ---------- */
async function loadTarifs(){var s=await sb.from("settings").select("*").eq("id",1).single();if(s.data)T=s.data}
async function loadOrders(){
  var o=await sb.from("orders").select("*, livreur:profiles!orders_livreur_fk(nom)").order("created_at",{ascending:false}).limit(300);
  if(o.error){say("Impossible de charger les commandes : "+esc(o.error.message),1);return[]}
  return o.data;
}
function autoRefresh(fn){setInterval(function(){
  var a=document.activeElement;
  if(document.hidden||(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)))return;fn()},20000)}

/* ---------- WhatsApp ---------- */
function waUrl(o,P){
  var n=String(o.tel).replace(/\D/g,"");
  if(n.indexOf("00")===0)n=n.slice(2);else if(n.length===10)n=CFG.pays+n;
  var who=o.livreur?o.livreur.nom:(P.role==="livreur"?P.nom:"notre livreur");
  var t=o.status==="livre"?"Bonjour "+o.nom+", votre colis "+o.code+" a bien été livré. Merci de votre confiance ! Sky Livraison"
    :"Bonjour "+o.nom+", votre livreur "+who+" est en route avec votre colis "+o.code+". Sky Livraison";
  return "https://wa.me/"+n+"?text="+encodeURIComponent(t);
}
function waBtn(o,P){return '<a class="btn ok" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="'+waUrl(o,P)+'">Prévenir le client sur WhatsApp</a>'}

/* ---------- Formulaire de commande ---------- */
function orderForm(P){
  return '<form id="f" class="card grid">'+
  '<label>Nom du client<input name="nom" required value="'+esc(P.role==="admin"?"":P.nom||"")+'"></label>'+
  '<label>Téléphone<input name="tel" inputmode="tel" required value="'+esc(P.role==="admin"?"":P.tel||"")+'"></label>'+
  '<label class="w2">Adresse de retrait<input name="from" required placeholder="Ex. : boutique, domicile, bureau"></label>'+
  '<label class="w2">Adresse de livraison<input name="to" required></label>'+
  '<label class="w2">Ce qu’il faut livrer<textarea name="desc" rows="2" required></textarea></label>'+
  '<label>Poids estimé (kg)<input name="kg" type="number" inputmode="decimal" min="0" step="0.5" value="1"></label>'+
  '<label>Distance estimée (km)<input name="km" type="number" inputmode="decimal" min="0" step="0.5" value="3"></label>'+
  '<label class="ck w2"><input name="urg" type="checkbox"> Livraison express</label>'+
  '<div class="w2 row"><span>Prix : <span class="pv" id="pv"></span></span><button class="btn" type="submit">Envoyer la commande</button></div></form>';
}
function previewPrice(){var f=$("#f");if(!f||!$("#pv"))return;var x=f.elements;$("#pv").textContent=fmt(price(+x.km.value||0,+x.kg.value||0,x.urg.checked))}
function bindForm(done){
  document.addEventListener("input",function(e){if(e.target.closest("#f"))previewPrice()});
  document.addEventListener("submit",async function(e){
    if(e.target.id!=="f")return;e.preventDefault();
    var d=new FormData(e.target),btn=e.target.querySelector("button[type=submit]");btn.disabled=true;
    var row={nom:d.get("nom").trim(),tel:d.get("tel").trim(),from_addr:d.get("from").trim(),to_addr:d.get("to").trim(),descr:d.get("desc").trim(),kg:+d.get("kg")||0,km:+d.get("km")||0,urgent:!!d.get("urg")};
    var i=await sb.from("orders").insert(row).select("code,prix").single();
    if(i.error){btn.disabled=false;say("Commande non envoyée : "+esc(i.error.message),1);return}
    say('Commande envoyée. Code de suivi : <b class="code">'+esc(i.data.code)+'</b> · '+fmt(i.data.prix));
    await done();window.scrollTo(0,0);
  });
}

/* ---------- Cartes de commande ---------- */
function steps(s){var n={attente:1,cours:2,livre:3,annule:0}[s];return '<div class="steps">'+[1,2,3].map(function(i){return '<i class="'+(i<=n?"on":"")+'"></i>'}).join("")+'</div>'}
function card(o,P,team){
  var r=P.role,mine=o.livreur_id===P.id,mgr=r==="admin"||(r==="livreur"&&mine),a="";
  if(r==="admin")a='<select data-a="assign" data-id="'+o.id+'"><option value="">Livreur : aucun</option>'+
    (team||[]).filter(function(t){return t.role==="livreur"}).map(function(t){return '<option value="'+t.id+'"'+(o.livreur_id===t.id?" selected":"")+'>'+esc(t.nom||"Sans nom")+'</option>'}).join("")+'</select>';
  if(r==="livreur"&&!o.livreur_id&&o.status==="attente")a+='<button class="btn s" data-a="take" data-id="'+o.id+'">Prendre en charge</button>';
  if(mgr&&o.status==="attente"&&o.livreur_id)a+='<button class="btn s" data-a="st" data-v="cours" data-id="'+o.id+'">Démarrer</button>';
  if(mgr&&o.status==="cours")a+='<button class="btn ok" data-a="st" data-v="livre" data-id="'+o.id+'">Marquer livré</button>';
  if(r==="admin"&&(o.status==="attente"||o.status==="cours"))a+='<button class="btn er" data-a="st" data-v="annule" data-id="'+o.id+'">Annuler</button>';
  if(mgr&&(o.status==="cours"||o.status==="livre"))a+=waBtn(o,P);
  return '<div class="card"><div class="row"><span class="code">'+esc(o.code)+'</span><span class="st '+o.status+'">'+LBL[o.status]+'</span></div>'+
  '<div style="margin-top:6px"><b>'+esc(o.nom)+'</b> <a class="mu" href="tel:'+esc(o.tel)+'">'+esc(o.tel)+'</a></div>'+
  '<div>'+esc(o.from_addr)+' → '+esc(o.to_addr)+'</div><div class="mu">'+esc(o.descr)+' · '+o.kg+' kg · '+o.km+' km'+(o.urgent?" · express":"")+'</div>'+
  '<div class="row" style="margin-top:6px"><span class="mono">'+fmt(o.prix)+'</span><span class="mu">'+(o.livreur?esc(o.livreur.nom)+" · ":"")+dt(o.created_at)+'</span></div>'+
  steps(o.status)+(a?'<div class="acts">'+a+'</div>':"")+'</div>';
}
function list(arr,P,team){return arr.length?arr.map(function(o){return card(o,P,team)}).join(""):'<p class="mu">Aucune commande pour le moment.</p>'}

/* Actions sur les commandes : prendre, démarrer, livrer, annuler, assigner */
function bindActions(P,reload){
  document.addEventListener("click",async function(e){
    var b=e.target.closest("[data-a]");if(!b||/SELECT|INPUT/.test(b.tagName))return;
    var a=b.dataset.a,id=b.dataset.id,v=b.dataset.v,r;
    if(a==="take"){
      r=await sb.from("orders").update({livreur_id:P.id}).eq("id",id);
      if(r.error)say(esc(r.error.message),1);else say("");await reload();
    }else if(a==="st"){
      r=await sb.from("orders").update({status:v}).eq("id",id);
      if(r.error){say(esc(r.error.message),1);return}
      var l=await reload(),o=l.filter(function(x){return String(x.id)===id})[0];
      say("Statut mis à jour."+(o&&(v==="cours"||v==="livre")?" "+waBtn(o,P):""));window.scrollTo(0,0);
    }
  });
  document.addEventListener("change",async function(e){
    var t=e.target;if(t.dataset.a!=="assign")return;
    var r=await sb.from("orders").update({livreur_id:t.value||null}).eq("id",t.dataset.id);
    if(r.error)say(esc(r.error.message),1);await reload();
  });
}
