/* Usim Fácil Controle: localização. O GPS fica no aparelho; só as coordenadas vão ao OpenStreetMap para buscar o nome da rua. */
"use strict";
(function(G){
let watch=null,pos=null,erro=null;const ouv=[];
const avisa=()=>ouv.forEach(f=>f());
function ligar(){if(!navigator.geolocation||watch!=null)return;
  watch=navigator.geolocation.watchPosition(p=>{erro=null;const c=p.coords,n={lat:c.latitude,lon:c.longitude,acc:c.accuracy,ts:p.timestamp||Date.now()};
      if(!pos||n.acc<=pos.acc*1.5||n.ts-pos.ts>15000)pos=n;avisa()},e=>{erro=e;avisa()},{enableHighAccuracy:true,maximumAge:3000,timeout:30000});avisa()}
function desligar(){if(watch!=null){navigator.geolocation.clearWatch(watch);watch=null;avisa()}}
const fresco=(ms=45000)=>pos&&Date.now()-pos.ts<=ms?pos:null;
function estado(){if(!navigator.geolocation)return["bad","Sem GPS"];if(erro&&erro.code===1)return["bad","GPS bloqueado"];if(watch==null)return["","GPS em espera"];
  const p=fresco(120000);return p?[p.acc<=30?"ok":"mid",`GPS ±${Math.round(p.acc)} m`]:["mid","Procurando GPS…"]}
/* espera uma posição (até ms) */
function esperar(ms){return new Promise(res=>{const f0=fresco();if(f0)return res(f0);ligar();const t0=Date.now(),iv=setInterval(()=>{const f=fresco();if(f||Date.now()-t0>ms||(erro&&erro.code===1)){clearInterval(iv);res(f||null)}},300)})}
const geoCache=new Map();let geoFila=Promise.resolve(),geoUlt=0;
const semNet=()=>navigator.onLine===false;
function geocodificar(lat,lon){
  const k=lat.toFixed(4)+","+lon.toFixed(4);if(geoCache.has(k))return Promise.resolve(geoCache.get(k));
  const run=async()=>{const w=geoUlt+1100-Date.now();if(w>0)await new Promise(r=>setTimeout(r,w));geoUlt=Date.now();
    const ctl=new AbortController(),to=setTimeout(()=>ctl.abort(),8000);
    try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=pt-BR&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`,{signal:ctl.signal});
      if(!r.ok)throw new Error("HTTP "+r.status);const j=await r.json();if(j.error)throw new Error(j.error);
      const end=montarEnd(j);geoCache.set(k,end);return end}finally{clearTimeout(to)}};
  const p=geoFila.then(run,run);geoFila=p.catch(()=>{});return p}
function montarEnd(j){const a=j.address||{};
  const uf=(a["ISO3166-2-lvl4"]||"").replace(/^BR-/,"")||a.state_code||"";
  const e={rua:a.road||a.pedestrian||a.footway||a.path||a.track||a.residential||"",numero:a.house_number||"",
    bairro:a.suburb||a.neighbourhood||a.quarter||a.city_district||a.hamlet||"",
    cidade:a.city||a.town||a.village||a.municipality||"",uf,cep:a.postcode||"",estado:a.state||""};
  const l1=[e.rua?(e.rua+(e.numero?", "+e.numero:"")):"",e.bairro].filter(Boolean).join(" - ");
  const l2=[[e.cidade,e.uf].filter(Boolean).join("/"),e.cep?"CEP "+e.cep:""].filter(Boolean).join(" · ");
  e.linha1=l1||(j.name||"Endereço sem nome de rua");e.linha2=l2;e.completo=[l1,l2].filter(Boolean).join(", ")||j.display_name||"";
  return e}
G.Geo={ligar,desligar,fresco,estado,esperar,ouvir:f=>ouv.push(f),endereco:geocodificar,semNet,bloqueado:()=>!!(erro&&erro.code===1)};
})(window);
