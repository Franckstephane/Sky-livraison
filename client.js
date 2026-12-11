/* Sky Livraison — espace client */
var P,O=[],tab="new";

async function reload(){O=await loadOrders();render();return O}

function render(){
  var tabs=[["new","Nouvelle commande"],["mes","Mes commandes ("+O.length+")"]];
  $("#app").innerHTML='<div class="tabs">'+tabs.map(function(t){
    return '<button data-n="'+t[0]+'" class="'+(tab===t[0]?"on":"")+'">'+t[1]+'</button>'}).join("")+'</div>'+
    (tab==="new"?'<h2 style="margin-top:0">Commander une livraison</h2>'+orderForm(P):list(O,P,[]));
  previewPrice();
}

document.addEventListener("click",function(e){
  var b=e.target.closest("[data-n]");if(!b)return;
  tab=b.dataset.n;say("");render();
});

(async function(){
  P=await guard("client");if(!P)return;
  await loadTarifs();
  bindForm(async function(){tab="mes";await reload()});
  bindActions(P,reload);
  await reload();
  autoRefresh(function(){if(tab!=="new")reload()});
})();
