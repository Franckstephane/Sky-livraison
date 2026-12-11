/* Sky Livraison — tableau de bord administrateur */
var P,O=[],TEAM=[],sec="dash",flt="all",rd=new Date().toISOString().slice(0,10);
var NAV=[["dash","Tableau de bord"],["cmd","Commandes"],["new","Nouvelle commande"],["rap","Rapports"],["team","Équipe"],["cfg","Tarifs"]];

async function reload(){
  O=await loadOrders();
  var t=await sb.from("profiles").select("*").order("created_at");if(t.data)TEAM=t.data;
  render();return O;
}
function sum(a){return a.reduce(function(s,o){return s+o.prix},0)}
function kpi(l,v){return '<div class="kpi">'+l+'<b>'+v+'</b></div>'}

function vDash(){
  var d=day(new Date().toISOString());
  var today=O.filter(function(o){return day(o.created_at)===d});
  var liv=O.filter(function(o){return o.status==="livre"&&day(o.done_at)===d});
  var days=[],i;for(i=6;i>=0;i--)days.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10));
  var vals=days.map(function(x){return sum(O.filter(function(o){return o.status==="livre"&&day(o.done_at)===x}))});
  var max=Math.max.apply(null,vals.concat([1]));
  return '<div class="kpis">'+
    kpi("Commandes aujourd’hui",today.length)+
    kpi("À assigner",O.filter(function(o){return !o.livreur_id&&o.status==="attente"}).length)+
    kpi("En cours",O.filter(function(o){return o.status==="cours"}).length)+
    kpi("Livrées aujourd’hui",liv.length)+
    kpi("Recettes du jour",fmt(sum(liv)))+'</div>'+
    '<div class="card"><h2 style="margin-top:0">Recettes des 7 derniers jours</h2><div class="chart">'+
    days.map(function(x,k){return '<div title="'+fmt(vals[k])+'"><small class="mono">'+(vals[k]?Math.round(vals[k]/1000)+"k":"")+'</small><span style="height:'+Math.round(vals[k]/max*100)+'px"></span><small>'+x.slice(8)+'/'+x.slice(5,7)+'</small></div>'}).join("")+
    '</div></div><h2>Dernières commandes</h2>'+list(O.slice(0,5),P,TEAM);
}
function vCmd(){
  var f=[["all","Toutes"],["attente","En attente"],["cours","En cours"],["livre","Livrées"],["annule","Annulées"]];
  return '<div class="tabs">'+f.map(function(x){return '<button data-f="'+x[0]+'" class="'+(flt===x[0]?"on":"")+'">'+x[1]+'</button>'}).join("")+'</div>'+
    list(O.filter(function(o){return flt==="all"||o.status===flt}),P,TEAM);
}
function vRap(){
  var dayO=O.filter(function(o){return day(o.created_at)===rd});
  var liv=O.filter(function(o){return o.status==="livre"&&day(o.done_at)===rd}),by={};
  liv.forEach(function(o){var k=o.livreur?o.livreur.nom:"Non assigné";by[k]=by[k]||{n:0,r:0};by[k].n++;by[k].r+=o.prix});
  var c=function(s){return dayO.filter(function(o){return o.status===s}).length};
  return '<label class="card" style="max-width:220px">Date<input type="date" id="rd" value="'+rd+'"></label>'+
    '<div class="kpis">'+kpi("Commandes",dayO.length)+kpi("En attente",c("attente"))+kpi("En cours",c("cours"))+kpi("Livrées ce jour",liv.length)+kpi("Recettes",fmt(sum(liv)))+'</div>'+
    '<div class="card" style="overflow-x:auto"><h2 style="margin-top:0">Par livreur</h2>'+(liv.length?'<table><tr><th>Livreur</th><th>Livraisons</th><th>Recettes</th></tr>'+
    Object.keys(by).map(function(k){return '<tr><td>'+esc(k)+'</td><td>'+by[k].n+'</td><td class="mono">'+fmt(by[k].r)+'</td></tr>'}).join("")+'</table>':'<p class="mu">Aucune livraison terminée à cette date.</p>')+'</div>';
}
function vTeam(){
  return '<div class="card"><h2 style="margin-top:0">Équipe et comptes</h2>'+TEAM.map(function(t){
    return '<div class="row" style="margin-bottom:10px"><span>'+esc(t.nom||"Sans nom")+' <span class="mu">'+esc(t.tel||"")+'</span></span>'+
    '<select style="width:auto" data-r="role" data-id="'+t.id+'"'+(t.id===P.id?" disabled":"")+'>'+
    ["client","livreur","admin"].map(function(r){return '<option value="'+r+'"'+(t.role===r?" selected":"")+'>'+ROLES[r]+'</option>'}).join("")+'</select></div>'}).join("")+'</div>'+
    '<p class="mu">Pour qu’une personne devienne livreur, elle crée d’abord un compte depuis la page de connexion. Elle apparaît ensuite ici et vous changez son rôle.</p>';
}
function vCfg(){
  var fld=function(k,l){return '<label>'+l+'<input type="number" min="0" data-r="tarif" data-k="'+k+'" value="'+T[k]+'"></label>'};
  return '<div class="card grid"><h2 class="w2" style="margin:0">Tarifs (FCFA)</h2>'+fld("base","Frais de base")+fld("km","Prix par km")+fld("kg_seuil","Poids inclus (kg)")+fld("kg","Prix par kg au-delà")+fld("urgent","Supplément express")+'</div>';
}
function render(){
  $("#nav").innerHTML=NAV.map(function(n){return '<button data-n="'+n[0]+'" class="'+(sec===n[0]?"on":"")+'">'+n[1]+'</button>'}).join("");
  var t=NAV.filter(function(n){return n[0]===sec})[0][1];
  var body={dash:vDash,cmd:vCmd,"new":function(){return orderForm(P)},rap:vRap,team:vTeam,cfg:vCfg}[sec]();
  $("#app").innerHTML='<h2 style="margin-top:0;font-size:20px">'+t+'</h2>'+body;
  previewPrice();
}

document.addEventListener("click",function(e){
  var b=e.target.closest("[data-n]");
  if(b){sec=b.dataset.n;say("");render();return}
  b=e.target.closest("[data-f]");
  if(b){flt=b.dataset.f;render()}
});
document.addEventListener("change",async function(e){
  var t=e.target,r=t.dataset.r,q;
  if(r==="role"){
    q=await sb.from("profiles").update({role:t.value}).eq("id",t.dataset.id);
    if(q.error)say(esc(q.error.message),1);else say("Rôle mis à jour.");await reload();
  }else if(r==="tarif"){
    var u={};u[t.dataset.k]=Math.max(0,+t.value||0);
    q=await sb.from("settings").update(u).eq("id",1);
    if(q.error)say(esc(q.error.message),1);else{T[t.dataset.k]=u[t.dataset.k];say("Tarif enregistré.")}
  }else if(t.id==="rd"){rd=t.value;render()}
});

(async function(){
  P=await guard("admin");if(!P)return;
  await loadTarifs();
  bindForm(async function(){sec="cmd";await reload()});
  bindActions(P,reload);
  await reload();
  autoRefresh(function(){if(sec!=="new"&&sec!=="cfg")reload()});
})();
