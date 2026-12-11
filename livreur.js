/* Sky Livraison — espace livreur */
var P,O=[],tab="mine";

async function reload(){O=await loadOrders();render();return O}

function render(){
  var mine=O.filter(function(o){return o.livreur_id===P.id&&(o.status==="attente"||o.status==="cours")});
  var free=O.filter(function(o){return !o.livreur_id&&o.status==="attente"});
  var hist=O.filter(function(o){return o.livreur_id===P.id&&o.status==="livre"});
  var tabs=[["mine","Mes livraisons ("+mine.length+")",mine],["free","À prendre ("+free.length+")",free],["hist","Historique ("+hist.length+")",hist]];
  var cur=tabs.filter(function(t){return t[0]===tab})[0];
  $("#app").innerHTML='<div class="tabs">'+tabs.map(function(t){
    return '<button data-n="'+t[0]+'" class="'+(tab===t[0]?"on":"")+'">'+t[1]+'</button>'}).join("")+'</div>'+list(cur[2],P,[]);
}

document.addEventListener("click",function(e){
  var b=e.target.closest("[data-n]");if(!b)return;
  tab=b.dataset.n;say("");render();
});

(async function(){
  P=await guard("livreur");if(!P)return;
  bindActions(P,reload);
  await reload();
  autoRefresh(reload);
})();
