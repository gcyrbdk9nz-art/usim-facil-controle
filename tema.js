/* Cor do app: Aço (padrão), Aurora ou Rosé. Salva só neste aparelho (localStorage "ufc:tema"). Carregado no <head> para não piscar. */
(function(){
  const K="ufc:tema",COR={aco:"#070b14",aurora:"#0a0d12",rose:"#0d0a0e"},NOME={aco:"Aço",aurora:"Aurora",rose:"Rosé"};
  const ler=()=>{try{const t=localStorage.getItem(K);return COR[t]?t:"aco"}catch(e){return "aco"}};
  function aplicar(t){const r=document.documentElement;if(t==="aco")delete r.dataset.theme;else r.dataset.theme=t;
    const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=COR[t];
    document.querySelectorAll("[data-theme-opt]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.themeOpt===t)))}
  aplicar(ler());
  document.addEventListener("DOMContentLoaded",()=>{
    const btn=document.getElementById("themeBtn"),menu=document.getElementById("themeMenu");if(!btn||!menu)return;
    const abrir=v=>{menu.hidden=!v;btn.setAttribute("aria-expanded",String(v))};
    aplicar(ler());
    btn.addEventListener("click",e=>{e.stopPropagation();abrir(menu.hidden)});
    menu.querySelectorAll("[data-theme-opt]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();const t=b.dataset.themeOpt;try{localStorage.setItem(K,t)}catch(x){}aplicar(t);abrir(false);
      if(typeof toast==="function")toast("Cor "+NOME[t]+" ativada")}));
    document.addEventListener("click",e=>{if(!menu.hidden&&!e.target.closest("#themeMenu"))abrir(false)});
  });
})();
