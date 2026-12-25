/* Usim Fácil Controle: telas, dados e envio. Tudo fica no aparelho (IndexedDB "ufc"). */
"use strict";
const VERSAO="1.0",$=id=>document.getElementById(id),pad=(n,k=2)=>String(n).padStart(k,"0");
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(m,ms=2600){const t=$("toast");t.textContent=m;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,ms)}
const LS={get:(k,d)=>{try{const v=localStorage.getItem("ufc:"+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem("ufc:"+k,JSON.stringify(v))}catch(e){}}};
const dataBr=ts=>{const d=new Date(ts);return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`},horaBr=ts=>{const d=new Date(ts);return `${pad(d.getHours())}:${pad(d.getMinutes())}`};
const isoBr=v=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(v||"");return m?`${m[3]}/${m[2]}/${m[1]}`:v||""};
const mapa=(la,lo)=>`https://www.google.com/maps/search/?api=1&query=${(+la).toFixed(6)},${(+lo).toFixed(6)}`;
const plural=(n,s,p)=>`${n} ${n===1?s:p}`;

/* ---------- Banco local ---------- */
const DB=(()=>{let p=null;const abrir=()=>p||(p=new Promise((ok,no)=>{const r=indexedDB.open("ufc",1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("leituras",{keyPath:"id"});d.createObjectStore("folhas",{keyPath:"id"});d.createObjectStore("blobs");d.createObjectStore("cfg")};r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error)}}));
  const tx=async(s,m,f)=>{const d=await abrir();return new Promise((ok,no)=>{const t=d.transaction(s,m);const r=f(t.objectStore(s));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)})};
  return{todos:s=>tx(s,"readonly",o=>o.getAll()),ler:(s,k)=>tx(s,"readonly",o=>o.get(k)),gravar:(s,v,k)=>tx(s,"readwrite",o=>k===undefined?o.put(v):o.put(v,k)),apagar:(s,k)=>tx(s,"readwrite",o=>o.delete(k))}})();
/* blobs como ArrayBuffer: o Safari já perdeu Blobs guardados no IndexedDB */
const Fotos={gravar:async(id,b)=>DB.gravar("blobs",{t:b.type||"image/jpeg",d:await b.arrayBuffer()},id),ler:async id=>{const x=await DB.ler("blobs",id);return x?new Blob([x.d],{type:x.t}):null}};

/* ---------- Configuração ---------- */
const CAMPOS_PADRAO=[["material","Código do material"],["descricao","Descrição"],["quantidade","Quantidade","num"],["unidade","Unidade"],["lote","Lote"],["serie","Nº de série"],["validade","Validade","data"],["nf","Nota fiscal"],["fornecedor","Fornecedor"],["cnpj","CNPJ do emitente"],["pedido","Pedido"],["local","Local de armazenagem"],["fabricacao","Fabricação","data",0],["peso","Peso (kg)","num",0],["obs","Observação"]].map(([k,nome,tipo,on])=>({k,nome,tipo:tipo||"txt",on:on!==0}));
let cfg=Object.assign({nome:"",setor:"",email:"",modo:"conferir",campos:null},LS.get("cfg",{}));
if(!Array.isArray(cfg.campos)||!cfg.campos.length)cfg.campos=CAMPOS_PADRAO.map(c=>({...c}));
const salvarCfg=()=>LS.set("cfg",cfg),ativos=()=>cfg.campos.filter(c=>c.on);
let aprendido={catalogo:{},modelos:{},palavras:[]};
const salvarAprendido=()=>DB.gravar("cfg",aprendido,"aprendido").catch(e=>console.error(e));
function aprenderPalavras(txt){for(const p of String(txt||"").toUpperCase().split(/[^\p{L}]+/u))if(p.length>=4&&!aprendido.palavras.includes(p))aprendido.palavras.push(p);if(aprendido.palavras.length>3000)aprendido.palavras=aprendido.palavras.slice(-3000)}
(function(){ /* link de configuração: ?nome=&setor=&email= (cada valor aplicado uma vez) */
  const u=new URLSearchParams(location.search),j=LS.get("link",{});let m=false;for(const k of ["nome","setor","email"]){const v=u.get(k);if(v&&j[k]!==v){cfg[k]=v.slice(0,200);j[k]=v;m=true}}if(m){salvarCfg();LS.set("link",j)}})();

/* ---------- Estado ---------- */
let leituras=[],folhas=[],aba="etiquetas",busca="",filtro="pend";
const novoId=pre=>{const n=LS.get("seq"+pre,0)+1;LS.set("seq"+pre,n);let ap=LS.get("aparelho",null);if(!ap){ap=Array.from(crypto.getRandomValues(new Uint8Array(4)),b=>"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b%31]).join("");LS.set("aparelho",ap)}return `${pre}-${ap}-${pad(n,5)}`};
const ICO={cod:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6v12M8 6v12M11 6v12M15 6v12M20 6v12"/></svg>',folha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg>',
  ler:'<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="M5 16V9a4 4 0 0 1 4-4h7M40 5h7a4 4 0 0 1 4 4v7M51 40v7a4 4 0 0 1-4 4h-7M16 51H9a4 4 0 0 1-4-4v-7"/><path d="M16 18v20M23 18v20M29 18v20M40 18v20" /><path d="M34.5 18v20" stroke-width="2"/></svg>',
  lapis:'<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="38" height="40" rx="4"/><path d="M5 20h38M18 8v40M5 34h20M50 22 34 38l-2 7 7-2 16-16z"/></svg>'};

/* ---------- Localização de uma leitura ---------- */
function carimbar(r){const f=Geo.fresco();if(f)Object.assign(r,{lat:f.lat,lon:f.lon,acc:f.acc,gpsTs:f.ts,gpsFonte:"GPS na hora da leitura"});else{r.lat=r.lon=null;r.gpsFonte=Geo.bloqueado()?"GPS bloqueado":"";if(!Geo.bloqueado())r.gpsEspera=Date.now()}return r}
Geo.ouvir(()=>{const[c,t]=Geo.estado(),g=$("gps");g.className="gps "+c;g.textContent=t;Leitor.gps(c,t);completarGps()});
let ocupGps=false;
async function completarGps(){const f=Geo.fresco();if(!f||ocupGps)return;const l=[...leituras,...folhas].filter(r=>r.lat==null&&r.gpsEspera&&Date.now()-r.gpsEspera<180000);if(!l.length)return;ocupGps=true;
  try{for(const r of l){const s=Math.max(1,Math.round((f.ts-r.gpsEspera)/1000));Object.assign(r,{lat:f.lat,lon:f.lon,acc:f.acc,gpsTs:f.ts,gpsFonte:`GPS ${s} s depois da leitura`});delete r.gpsEspera;await DB.gravar(folhas.includes(r)?"folhas":"leituras",r)}enderecos();if(!$("modal").hidden)return;desenhar()}finally{ocupGps=false}}
let ocupEnd=false;
async function enderecos(){if(ocupEnd||Geo.semNet())return;ocupEnd=true;
  try{for(const r of [...leituras,...folhas]){if(r.lat==null||r.end)continue;
      try{const e=await Geo.endereco(r.lat,r.lon);r.end=e.completo}catch(e){break}
      await DB.gravar(folhas.includes(r)?"folhas":"leituras",r)}}finally{ocupEnd=false}}
addEventListener("online",enderecos);

/* ---------- Janela ---------- */
let aoFecharModal=null;
function janela(html,o){o=o||{};const m=$("modal"),s=m.firstElementChild;s.innerHTML=(o.fixa?"":'<button class="x" data-fechar aria-label="Fechar">✕</button>')+html;m.hidden=false;s.scrollTop=0;aoFecharModal=o.aoFechar||null;m.dataset.fixa=o.fixa?"1":"";return s}
function fecharJanela(){const m=$("modal");if(m.hidden)return;m.hidden=true;m.firstElementChild.innerHTML="";const f=aoFecharModal;aoFecharModal=null;f&&f()}
$("modal").addEventListener("click",e=>{if(e.target===$("modal")&&!$("modal").dataset.fixa||e.target.closest("[data-fechar]"))fecharJanela()});
addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("modal").dataset.fixa)fecharJanela()});
function perguntar(tit,txt,ops){return new Promise(res=>{let r=null;const s=janela(`<h3>${esc(tit)}</h3><p class="muted">${esc(txt)}</p><div class="acts">${ops.map((o,i)=>`<button class="btn ${o[2]||""}" data-i="${i}">${esc(o[1])}</button>`).join("")}</div>`,{aoFechar:()=>res(r)});
  s.onclick=e=>{const b=e.target.closest("[data-i]");if(b){r=ops[+b.dataset.i][0];s.onclick=null;fecharJanela()}}})}
/* esconde a barra de baixo quando o teclado abre */
document.addEventListener("focusin",e=>{if(e.target.matches("input:not([type=checkbox]),textarea,select"))document.body.classList.add("kb")});document.addEventListener("focusout",()=>setTimeout(()=>{if(!document.activeElement||!document.activeElement.matches("input,textarea,select"))document.body.classList.remove("kb")},60));

/* ---------- Tela inicial ---------- */
const tituloDe=r=>r.campos.descricao||r.campos.material||(r.campos.nf?"Nota fiscal "+r.campos.nf:"")||r.codigo||"Sem código";
function visiveis(){const q=Etiqueta.sem(busca);return leituras.filter(r=>(filtro==="todas"||!r.enviadoEm)&&(!q||Etiqueta.sem([r.codigo,...Object.values(r.campos)].join(" ")).includes(q)))}
function instalar(){if(matchMedia("(display-mode: standalone)").matches||navigator.standalone||LS.get("semInst",0))return"";const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);if(!ios&&!/android/i.test(navigator.userAgent))return"";
  return `<div class="alert">Instale na tela de início: ${ios?"toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>.":"abra o menu ⋮ e toque em <b>Instalar app</b>."} <button class="linkbtn" data-a="semInst">Entendi</button></div>`}
function desenhar(){document.querySelectorAll("[data-ir]").forEach(b=>b.classList.toggle("on",b.dataset.ir===aba));aba==="folhas"?telaFolhas():telaEtiquetas()}
const reg=(r,ic,t,s,q,tag)=>`<button class="reg" data-abrir="${esc(r.id)}"><span class="im" data-img="${esc(r.foto||"")}">${ic}</span><span><b>${esc(t)}</b><small>${esc(s)}</small>${tag}</span><span class="q">${q}</span></button>`;
function telaEtiquetas(){const pend=leituras.filter(r=>!r.enviadoEm),hj=dataBr(Date.now()),L=visiveis(),gps=pend.filter(r=>r.lat!=null).length;
  $("app").innerHTML=`${instalar()}<h1 class="hero">Aponte, leu, <em>cadastrou.</em></h1>
  <button class="ler" data-a="ler">${ICO.ler}<div><b>Ler etiqueta</b><span>Código de barras ou QR Code, com localização</span></div></button>
  <div class="dois"><button class="btn" data-a="foto">Ler de uma foto</button><button class="btn" data-a="digitar">Digitar código</button></div>
  <div class="kpis"><div class="kpi"><b>${leituras.filter(r=>dataBr(r.ts)===hj).length}</b><span>lidas hoje</span></div><div class="kpi"><b>${pend.length}</b><span>para enviar</span></div><div class="kpi"><b>${pend.length?Math.round(100*gps/pend.length)+"%":"-"}</b><span>com GPS</span></div></div>
  ${Geo.bloqueado()?'<div class="alert err">A localização está bloqueada. No iPhone: Ajustes › Privacidade › Serviços de Localização › Safari › Durante o uso.</div>':""}
  <div class="cab"><h2>Leituras</h2><button class="btn pri" style="width:auto;min-height:46px" data-a="enviar" ${L.length?"":"disabled"}>Enviar planilha</button></div>
  ${leituras.length?`<label class="fld"><input type="search" id="busca" placeholder="Buscar código, descrição, lote…" value="${esc(busca)}" aria-label="Buscar"></label><div class="chips"><button class="chip ${filtro==="pend"?"on":""}" data-f="pend">Não enviadas (${pend.length})</button><button class="chip ${filtro==="todas"?"on":""}" data-f="todas">Todas (${leituras.length})</button></div>`:""}
  <div id="lista"></div>`;listaEtiquetas()}
function listaEtiquetas(){const L=visiveis();$("lista").innerHTML=L.length?L.slice(0,200).map(r=>reg(r,ICO.cod,tituloDe(r),`${dataBr(r.ts)} ${horaBr(r.ts)} · ${r.formato}${r.campos.descricao&&r.campos.material?" · "+r.campos.material:""}`,r.campos.quantidade?`${esc(r.campos.quantidade)}<small class="muted"> ${esc(r.campos.unidade||"")}</small>`:"",
    (r.lat!=null?`<span class="tag ok">GPS ±${Math.round(r.acc||0)} m</span>`:`<span class="tag warn">${r.gpsEspera&&Date.now()-r.gpsEspera<180000?"buscando GPS":"sem GPS"}</span>`)+(r.enviadoEm?' <span class="tag">enviada</span>':""))).join("")+(L.length>200?`<p class="muted small">Mostrando 200 de ${L.length}. Use a busca.</p>`:""):`<div class="vazio">${leituras.length?"Nada encontrado neste filtro.":"Nenhuma leitura ainda. Toque em Ler etiqueta."}</div>`;miniaturas()}
function telaFolhas(){$("app").innerHTML=`<h1 class="hero">Do papel <em>para o Excel.</em></h1>
  <button class="ler" data-a="fotografar">${ICO.lapis}<div><b>Fotografar planilha</b><span>Tabela escrita à mão, com linhas e colunas</span></div></button>
  <button class="btn" data-a="arquivo">Escolher foto ou PDF</button>
  <p class="muted small">Funciona melhor com letra de forma, folha esticada e boa luz. Letra cursiva sai com muitos erros. O que ficou em dúvida aparece em amarelo para você conferir antes de enviar.</p>
  <div class="cab"><h2>Planilhas lidas</h2></div><div id="lista">${folhas.length?folhas.map(f=>{const d=duvidas(f);return reg(f,ICO.folha,f.nome,`${dataBr(f.ts)} ${horaBr(f.ts)} · ${plural(f.linhas.length,"linha","linhas")}`,"",(d?`<span class="tag warn">${d} para conferir</span>`:'<span class="tag ok">conferida</span>')+(f.enviadoEm?' <span class="tag">enviada</span>':""))}).join(""):'<div class="vazio">Nenhuma planilha lida ainda.</div>'}</div>`;miniaturas()}
const urls=new Map();
async function miniaturas(){for(const el of document.querySelectorAll("[data-img]")){const id=el.dataset.img;if(!id)continue;let u=urls.get(id);if(!u){try{const b=await Fotos.ler(id);if(!b)continue;const im=await createImageBitmap(b),c=document.createElement("canvas"),k=120/Math.min(im.width,im.height);c.width=c.height=120;c.getContext("2d").drawImage(im,(120-im.width*k)/2,(120-im.height*k)/2,im.width*k,im.height*k);u=c.toDataURL("image/jpeg",.7);urls.set(id,u)}catch(e){continue}}el.style.backgroundImage=`url(${u})`;el.innerHTML=""}}
$("app").addEventListener("input",e=>{if(e.target.id==="busca"){busca=e.target.value;listaEtiquetas()}});
$("app").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const a=b.dataset.a;
  if(b.dataset.f){filtro=b.dataset.f;telaEtiquetas()}
  else if(b.dataset.abrir){const r=leituras.find(x=>x.id===b.dataset.abrir),f=folhas.find(x=>x.id===b.dataset.abrir);r?formulario(r,{}):f&&abrirFolha(f)}
  else if(a==="ler")ler();else if(a==="foto")$("inEtq").click();else if(a==="digitar")formulario(nova({texto:"",formato:"Digitado"}),{nova:true,digitar:true});
  else if(a==="enviar")enviarLeituras(visiveis());else if(a==="fotografar")$("inCam").click();else if(a==="arquivo")$("inFolha").click();
  else if(a==="semInst"){LS.set("semInst",1);desenhar()}});
$("nav").addEventListener("click",e=>{const b=e.target.closest("[data-ir]");if(b){aba=b.dataset.ir;desenhar();scrollTo(0,0)}});
$("navLer").onclick=()=>ler();$("inicio").onclick=()=>{aba="etiquetas";desenhar();scrollTo(0,0)};$("btnCfg").onclick=()=>configurar();

/* ---------- Leitura de etiquetas ---------- */
function nova(x){Geo.ligar();const i=Etiqueta.interpretar(x.texto,x.bruto||x.formato,{gs1:x.gs1,modelos:aprendido.modelos,catalogo:aprendido.catalogo});
  return carimbar({id:null,ts:Date.now(),codigo:x.texto,formato:x.formato,tipo:i.tipo,campos:{...i.campos},resp:cfg.nome,setor:cfg.setor,_i:i,_foto:x.foto||null,_outros:x.outros||[]})}
async function guardar(r){const foto=r._foto;const novo=!r.id;if(novo)r.id=novoId("ETQ");if(foto&&!r.foto){r.foto=r.id;await Fotos.gravar(r.id,foto)}
  const g={...r};delete g._i;delete g._foto;delete g._outros;for(const k in g.campos)if(g.campos[k]==null||g.campos[k]==="")delete g.campos[k];
  await DB.gravar("leituras",g);const i=leituras.findIndex(x=>x.id===g.id);if(i<0)leituras.unshift(g);else leituras[i]=g;
  const m=g.campos.material;if(m&&g.campos.descricao){aprendido.catalogo[m]={descricao:g.campos.descricao,unidade:g.campos.unidade||"",fornecedor:g.campos.fornecedor||""}}aprenderPalavras(g.campos.descricao);salvarAprendido();enderecos();return g}
const igual=t=>t&&leituras.find(r=>!r.enviadoEm&&r.codigo===t);
async function repetida(r,ant){const q=Etiqueta.num(ant.campos.quantidade),soma=(q==null?1:q)+(Etiqueta.num(r.campos.quantidade)??1);
  Leitor.som(false);const op=await perguntar("Esta etiqueta já foi lida",`${tituloDe(ant)}, às ${horaBr(ant.ts)}${q!=null?`, quantidade ${ant.campos.quantidade}`:""}.`,[["ignorar","Ignorar esta leitura","pri"],...(/^Nota fiscal|^NFC/.test(ant.tipo)?[]:[["somar",`Somar na mesma linha (fica ${String(soma).replace(".",",")})`]]),["nova","Cadastrar em outra linha"]]);
  if(op==="somar"){ant.campos.quantidade=String(soma).replace(".",",");await guardar(ant);toast("Quantidade atualizada")}return op}
async function ler(){Geo.ligar();
  try{await Leitor.abrir({modo:cfg.modo,aoModo:m=>{cfg.modo=m;salvarCfg()},aoAbrir:()=>Leitor.gps(...Geo.estado()),aoFechar:()=>{desenhar()},aoFoto:()=>$("inEtqCam").click(),
    aoDesfazer:async id=>{const r=leituras.find(x=>x.id===id);if(r){await apagar(r);toast("Leitura desfeita")}},
    aoLer:async x=>{const ant=igual(x.texto);const r=nova(x);if(!ant)Leitor.som(true);
      if(ant){Leitor.pausar(true);const op=await repetida(r,ant);if(op!=="nova"){Leitor.pausar(false);return}}
      if(x.modo==="direto"&&!(r._i.partes&&!r._i.modelo)){if(x.outros.length)r.campos.obs=[r.campos.obs,"Outros códigos: "+x.outros.map(o=>o.texto).join(" | ")].filter(Boolean).join(" · ");const g=await guardar(r);Leitor.pausar(false);Leitor.ultima(tituloDe(g),`${plural(leituras.filter(z=>!z.enviadoEm).length,"leitura","leituras")} · ${g.lat!=null?"GPS gravado":"buscando GPS"}`,g.id);return}
      Leitor.pausar(true);await new Promise(res=>formulario(r,{nova:true,aoFim:res}));Leitor.pausar(false)}})}
  catch(e){console.error(e);if(e&&e.name==="NotAllowedError")janela('<h3>A câmera está bloqueada</h3><p class="muted">No iPhone: Ajustes › Safari › Câmera › Permitir. Depois feche e abra o app. Enquanto isso, você pode ler de uma foto.</p><div class="acts"><button class="btn pri" data-fechar onclick="">Entendi</button></div>');else{toast("Não consegui abrir a câmera aqui. Use Ler de uma foto.",4000)}}}
$("inEtq").onchange=$("inEtqCam").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;Geo.ligar();const p=progresso("Procurando códigos na foto…");
  try{const L=await Leitor.foto(f);const red=await reduzir(f,1600);p.fim();
    if(!L.length){const op=await perguntar("Não achei nenhum código nesta foto","Chegue mais perto, evite reflexo e deixe o código inteiro na imagem.",[["cam","Usar a câmera ao vivo","pri"],["dig","Digitar o código"]]);if(op==="cam")ler();else if(op==="dig")formulario(nova({texto:"",formato:"Digitado",foto:red}),{nova:true,digitar:true});return}
    Leitor.som(true);const r=nova({...L[0],outros:L.slice(1),foto:red});const ant=igual(r.codigo);if(ant&&await repetida(r,ant)!=="nova")return desenhar();formulario(r,{nova:true})}
  catch(x){console.error(x);p.fim();toast("Não consegui abrir essa imagem")}};
async function reduzir(b,max){const im=await createImageBitmap(b),s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,"image/jpeg",.85))}
async function apagar(r){await DB.apagar("leituras",r.id);if(r.foto)await DB.apagar("blobs",r.foto);leituras=leituras.filter(x=>x.id!==r.id)}

/* ---------- Ficha da leitura ---------- */
function formulario(r,o){o=o||{};const novo=!!o.nova,i=r._i||{},outros=r._outros||[];let salvo=false,separar=false;const lido={};
  const entrada=c=>{const v=r.campos[c.k]||"",m=c.tipo==="num"?'inputmode="decimal"':c.tipo==="data"?'inputmode="numeric" placeholder="dd/mm/aaaa"':"";
    return `<label class="fld ${["descricao","obs","material","fornecedor"].includes(c.k)?"larga":""} ${lido[c.k]?"nova":""}"><span>${esc(c.nome)}</span><input type="text" data-c="${esc(c.k)}" value="${esc(c.tipo==="data"?isoBr(v):v)}" ${m} autocomplete="off"></label>`};
  const opc=s=>`<option value="_">Não usar</option>`+cfg.campos.map(c=>`<option value="${esc(c.k)}" ${s===c.k?"selected":""}>${esc(c.nome)}</option>`).join("");
  const s=janela(`<h3>${novo?(o.digitar?"Digitar código":"Etiqueta lida"):"Leitura "+esc(r.id)}</h3>
   <p class="muted small" style="margin:0 0 8px">${esc(r.formato)}${r.tipo&&r.tipo!=="Código"?" · "+esc(r.tipo):""} · ${dataBr(r.ts)} ${horaBr(r.ts)}</p>
   ${o.digitar?`<label class="fld"><span>Código</span><input type="text" id="cod" value="${esc(r.codigo)}" autocomplete="off" autocapitalize="characters"></label>`:`<div class="bruto">${esc(r.codigo).replace(/\x1d/g,"⟨GS⟩")}</div>`}
   <div id="gpsF" class="small" style="margin:10px 0"></div>
   ${i.partes&&!i.modelo?`<div class="card"><b>O que é cada parte desta etiqueta?</b>${i.partes.map((p,n)=>`<div class="parte"><span>${esc(p)||"(vazio)"}</span><select data-p="${n}" aria-label="Campo de ${esc(p)}">${opc("")}</select></div>`).join("")}<label class="ck"><input type="checkbox" id="lembrar" checked><span>Lembrar nas próximas<small>As etiquetas deste formato entram preenchidas</small></span></label></div>`:""}
   ${outros.length?`<div class="card"><b>${plural(outros.length,"outro código","outros códigos")} na mesma etiqueta</b>${outros.map((x,n)=>`<div class="parte"><span>${esc(x.texto)}</span><select data-o="${n}" aria-label="Campo de ${esc(x.texto)}">${opc("")}</select></div>`).join("")}<button class="linkbtn" id="separar">São etiquetas diferentes: cadastrar todas</button></div>`:""}
   <div class="grade2" id="campos">${ativos().map(entrada).join("")}</div>
   <div id="fotoEt"></div>
   <div class="acts"><button class="btn pri big" id="ok">${novo?"Cadastrar":"Salvar"}</button>${novo?"":'<button class="btn danger" id="del">Apagar leitura</button>'}</div>`,{aoFechar:()=>{clearInterval(iv);if(!salvo&&novo)toast("Leitura não cadastrada");desenhar();o.aoFim&&o.aoFim(salvo)}});
  const gps=()=>{const g=s.querySelector("#gpsF");if(!g)return;if(r.lat==null&&novo&&r.gpsEspera){const f=Geo.fresco();if(f){Object.assign(r,{lat:f.lat,lon:f.lon,acc:f.acc,gpsTs:f.ts,gpsFonte:`GPS ${Math.max(1,Math.round((f.ts-r.gpsEspera)/1000))} s depois da leitura`});delete r.gpsEspera}}
    const h=r.lat!=null?`<span class="tag ok">Localização gravada ±${Math.round(r.acc||0)} m</span> <a class="linkbtn" href="${mapa(r.lat,r.lon)}" target="_blank" rel="noopener">ver no mapa</a>${r.end?`<div class="muted">${esc(r.end)}</div>`:""}`:`<span class="tag warn">${Geo.bloqueado()?"Localização bloqueada no aparelho":r.gpsEspera?"Buscando localização…":"Sem localização"}</span>${!novo&&!Geo.bloqueado()?' <button class="linkbtn" id="gpsJa">gravar a de agora</button>':""}`;if(g._h!==h){g._h=h;g.innerHTML=h}};
  gps();const iv=setInterval(gps,700);
  const coletar=()=>{s.querySelectorAll("[data-c]").forEach(e=>{const c=cfg.campos.find(x=>x.k===e.dataset.c);let v=e.value.trim();if(c.tipo==="data"&&v)v=Etiqueta.data(v)||v;r.campos[c.k]=v})};
  const pintar=()=>{s.querySelector("#campos").innerHTML=ativos().map(entrada).join("")};
  const cod=s.querySelector("#cod");if(cod){cod.onchange=()=>{coletar();r.codigo=cod.value.trim();const n=Etiqueta.interpretar(r.codigo,"",{modelos:aprendido.modelos,catalogo:aprendido.catalogo});r.tipo=n.tipo;for(const k in n.campos)if(!r.campos[k]||k==="material")r.campos[k]=n.campos[k];pintar()};setTimeout(()=>cod.focus(),60)}
  s.onchange=e=>{const t=e.target;if(t.dataset.p!=null||t.dataset.o!=null){coletar();const v=t.dataset.p!=null?i.partes[+t.dataset.p]:outros[+t.dataset.o].texto;if(t._ant&&r.campos[t._ant]===v)r.campos[t._ant]="";t._ant=t.value;if(t.value!=="_"){const c=cfg.campos.find(x=>x.k===t.value);if(!c.on){c.on=true;salvarCfg()}r.campos[t.value]=c.tipo==="data"?Etiqueta.data(v)||v:v}pintar()}};
  s.onclick=async e=>{const b=e.target.closest("button");if(!b)return;
    if(b.id==="separar"){separar=true;s.querySelector("#ok").click()}
    else if(b.id==="gpsJa"){b.textContent="buscando…";const f=await Geo.esperar(15000);if(f){Object.assign(r,{lat:f.lat,lon:f.lon,acc:f.acc,gpsTs:f.ts,gpsFonte:"GPS gravado depois, na edição"});delete r.end}else toast("Não consegui a localização");gps()}
    else if(b.id==="del"){if(await confirmar("Apagar esta leitura?","Ela sai da lista e da planilha.")){await apagar(r);toast("Leitura apagada")}desenhar()}
    else if(b.id==="lerTexto")lerTexto(b);
    else if(b.id==="ok"){coletar();if(cod)r.codigo=cod.value.trim();if(!r.codigo&&!Object.values(r.campos).some(Boolean)){toast("Preencha o código ou algum campo");return}
      b.disabled=true;
      if(i.partes&&!i.modelo&&s.querySelector("#lembrar").checked){const m=[...s.querySelectorAll("[data-p]")].map(x=>x.value);if(m.some(x=>x!=="_"))aprendido.modelos[i.assinatura]=m}
      try{await guardar(r);if(separar)for(const x of outros)if(!igual(x.texto))await guardar(nova({...x,foto:r._foto}));salvo=true;fecharJanela();toast(novo?(separar?`${outros.length+1} etiquetas cadastradas`:"Cadastrada"):"Salva")}catch(x){console.error(x);b.disabled=false;toast("Não consegui salvar. Verifique o espaço do aparelho.",4000)}}};
  (async()=>{const f=r._foto||(r.foto&&await Fotos.ler(r.foto));const d=s.querySelector("#fotoEt");if(!f||!d)return;const u=URL.createObjectURL(f);d.innerHTML=`<img class="fotoet" alt="Foto da etiqueta" src="${u}"><button class="btn" id="lerTexto" style="margin-top:8px">Ler também o texto impresso</button>`;d.firstChild.onload=()=>setTimeout(()=>URL.revokeObjectURL(u),2000)})();
  async function lerTexto(b){b.disabled=true;b.textContent="Lendo o texto…";
    try{const f=r._foto||await Fotos.ler(r.foto),im=await createImageBitmap(f),c=document.createElement("canvas");c.width=im.width;c.height=im.height;c.getContext("2d",{willReadFrequently:true}).drawImage(im,0,0);
      await OCR.carregar(true,p=>{if(p.tot)b.textContent=`Baixando o leitor (só na 1ª vez)… ${Math.round(100*p.n/p.tot)}%`});b.textContent="Lendo o texto…";
      const L=await OCR.linhas(c);coletar();const t=L.map(x=>x.t),n=Etiqueta.doTexto(t);let q=0;for(const k in n)if(!r.campos[k]){r.campos[k]=n[k];lido[k]=1;q++}
      r.textoEtiqueta=t.join(" | ").slice(0,2000);pintar();b.textContent=q?`${plural(q,"campo preenchido","campos preenchidos")}. Confira.`:t.length?"Texto lido":"Não achei texto legível";
      if(t.length){const d=document.createElement("div");d.innerHTML=`<p class="muted small">Texto encontrado (toque para pôr na descrição):</p><div class="chips" style="flex-wrap:wrap">${t.map(x=>`<button class="chip" data-t="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;b.after(d);d.onclick=e=>{const z=e.target.closest("[data-t]");if(!z)return;e.stopPropagation();coletar();r.campos.descricao=[r.campos.descricao,z.dataset.t].filter(Boolean).join(" ");pintar();z.classList.add("on")}}}
    catch(x){console.error(x);b.disabled=false;b.textContent="Não consegui ler. Tentar de novo"}}}
async function confirmar(t,x){return await perguntar(t,x,[[true,"Apagar","danger"],[false,"Cancelar"]])===true}
function progresso(t){const s=janela(`<h3 id="pgT">${esc(t)}</h3><div class="barra"><i></i></div><p class="muted small" id="pgS"></p>`,{fixa:true});return{passo:(p,tx,sub)=>{const i=s.querySelector(".barra i");if(!i)return;i.style.width=Math.round(p*100)+"%";if(tx)s.querySelector("#pgT").textContent=tx;s.querySelector("#pgS").textContent=sub||""},fim:()=>fecharJanela()}}

/* ---------- Planilha escrita à mão ---------- */
const duvidas=f=>f.linhas.reduce((n,l)=>n+l.filter(c=>c.duv&&!c.ok).length,0);
$("inCam").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f&&await QualFoto.checar(f,{refazer:()=>$("inCam").click()}))processarFolha(f)};
$("inFolha").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)processarFolha(f)};
function carregarScript(u){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=u;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function dePdf(f){if(!window.pdfjsLib){await carregarScript("vendor/pdf.min.js");pdfjsLib.GlobalWorkerOptions.workerSrc="vendor/pdf.worker.min.js"}
  const d=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;let n=1;if(d.numPages>1){const ops=Array.from({length:Math.min(8,d.numPages)},(_,i)=>[i+1,"Página "+(i+1),i?"":"pri"]);n=await perguntar("Qual página?",`O PDF tem ${d.numPages} páginas. Leia uma por vez.`,ops);if(!n)return null}
  const p=await d.getPage(n),v0=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(4,2600/Math.max(v0.width,v0.height))}),c=document.createElement("canvas");c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext("2d"),viewport:v}).promise;return new Promise(r=>c.toBlob(r,"image/jpeg",.92))}
async function processarFolha(f){Geo.ligar();
  try{if(f.type==="application/pdf"||/\.pdf$/i.test(f.name||"")){f=await dePdf(f);if(!f)return}
    const b=await DocScanner.open(f);if(!b)return;const im=await createImageBitmap(b),cv=document.createElement("canvas");cv.width=im.width;cv.height=im.height;cv.getContext("2d",{willReadFrequently:true}).drawImage(im,0,0);
    OCR.carregar(false).catch(()=>{});linhasDaFolha(cv,b,Tabela.achar(cv))}
  catch(e){console.error(e);toast("Não consegui abrir esse arquivo",3500)}}
/* mostra a grade encontrada; dá para corrigir antes de ler */
function linhasDaFolha(cv,blob,g){const u=URL.createObjectURL(blob),W=cv.width,H=cv.height;let sel=null;const achou=g.lin.length>1&&g.col.length>1;
  if(!achou){if(g.lin.length<2)g.lin=[.03,.97].map(k=>({a:H*k,b:0}));if(g.col.length<2)g.col=[.03,.97].map(k=>({a:W*k,b:0}))}
  const s=janela(`<h3>${achou?"Confira as linhas da tabela":"Marque as linhas da tabela"}</h3><p class="muted small">${achou?"As linhas azuis precisam cair sobre a tabela. Toque em uma para mover ou apagar.":"Não achei as linhas sozinho. Acrescente linhas e colunas e arraste até o lugar."}</p>
   <div class="lnh"><img src="${u}" alt="Folha"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"></svg></div><p class="small" id="lnhN"></p>
   <div class="dois"><button class="btn" data-l="lin">+ Linha</button><button class="btn" data-l="col">+ Coluna</button></div><div class="acts"><button class="btn danger" data-l="del" hidden>Apagar a linha marcada</button><button class="btn pri big" data-l="ler">Ler planilha</button></div>`,{fixa:false,aoFechar:()=>URL.revokeObjectURL(u)});
  const svg=s.querySelector("svg"),pt=r=>{const t=[];r.lin.forEach((l,i)=>t.push(["lin",i,g.col[0].a,l.a+l.b*g.col[0].a,g.col[g.col.length-1].a,l.a+l.b*g.col[g.col.length-1].a]));r.col.forEach((c,i)=>t.push(["col",i,c.a+c.b*g.lin[0].a,g.lin[0].a,c.a+c.b*g.lin[g.lin.length-1].a,g.lin[g.lin.length-1].a]));return t};
  const des=()=>{const R=pt(g);const T=(x,c)=>`<line class="${c}" data-k="${x[0]}" data-i="${x[1]}" x1="${x[2]}" y1="${x[3]}" x2="${x[4]}" y2="${x[5]}"/>`;svg.innerHTML=R.map(x=>T(x,sel&&sel.k===x[0]&&sel.r===g[x[0]][x[1]]?"on":"")).join("")+R.map(x=>T(x,"pega")).join("");s.querySelector("#lnhN").textContent=`${plural(g.lin.length-1,"linha","linhas")} × ${plural(g.col.length-1,"coluna","colunas")}`;s.querySelector("[data-l=del]").hidden=!sel};
  des();let arr=null;
  svg.addEventListener("pointerdown",e=>{const l=e.target.closest(".pega");if(!l){sel=null;des();return}e.preventDefault();sel={k:l.dataset.k,r:g[l.dataset.k][+l.dataset.i]};arr={x:e.clientX,y:e.clientY,a:sel.r.a};svg.setPointerCapture(e.pointerId);des()});
  svg.addEventListener("pointermove",e=>{if(!arr)return;const r=svg.getBoundingClientRect();sel.r.a=arr.a+(sel.k==="lin"?(e.clientY-arr.y)*H/r.height:(e.clientX-arr.x)*W/r.width);des()});
  const solta=()=>{if(arr){arr=null;g.lin.sort((a,b)=>a.a-b.a);g.col.sort((a,b)=>a.a-b.a);des()}};svg.addEventListener("pointerup",solta);svg.addEventListener("pointercancel",solta);
  s.onclick=async e=>{const b=e.target.closest("[data-l]");if(!b)return;const k=b.dataset.l;
    if(k==="lin"||k==="col"){const v=g[k];let m=0,p=0;for(let i=1;i<v.length;i++)if(v[i].a-v[i-1].a>m){m=v[i].a-v[i-1].a;p=i}const n={a:v[p-1].a+m/2,b:v[p].b};v.splice(p,0,n);sel={k,r:n};des()}
    else if(k==="del"&&sel){if(g[sel.k].length<=2)return toast("Precisa de pelo menos duas");g[sel.k]=g[sel.k].filter(x=>x!==sel.r);sel=null;des()}
    else if(k==="ler"){s.onclick=null;fecharJanela();await lerFolha(cv,blob,g)}}}
let trava=null;const acordado=async v=>{try{if(v&&navigator.wakeLock)trava=await navigator.wakeLock.request("screen");else if(!v&&trava){trava.release();trava=null}}catch(e){}};
async function lerFolha(cv,blob,g){const p=progresso("Preparando o leitor…");acordado(true);
  try{let tot={};await OCR.carregar(false,x=>{tot[x.parte]=x;if(x.tot)p.passo(x.n/x.tot,"Baixando o leitor de letra","Só na primeira vez. Depois funciona sem internet.")});
    const C=Tabela.celulas(cv,g),J=[],P=[];C.forEach((L,r)=>L.forEach((c,k)=>{if(!c.vazia){const d=Tabela.recorte(cv,c.rec);P.push([r,k]);J.push({w:d.width,h:d.height,d:d.data})}}));
    if(!J.length){p.fim();toast("Não achei nada escrito dentro das linhas",3500);return}
    p.passo(0,"Lendo a planilha…");const t0=Date.now(),R=await OCR.ler(J,(n,t)=>p.passo(n/t,"Lendo a planilha…",`${n} de ${t} células${n>8?` · faltam uns ${Math.max(1,Math.round((Date.now()-t0)/n*(t-n)/1000))} s`:""}`));
    const mat=C.map(L=>L.map(()=>null));R.forEach((x,i)=>mat[P[i][0]][P[i][1]]=x);
    const cab=Manuscrito.temCab(mat),f=carimbar({id:novoId("PLA"),ts:Date.now(),nome:"Planilha "+dataBr(Date.now()).slice(0,5)+" "+horaBr(Date.now()),resp:cfg.nome,setor:cfg.setor,mat,cab,caixas:C.map(L=>L.map(c=>[c.box.x,c.box.y,c.box.w,c.box.h].map(Math.round))),tipos:null});
    remontar(f);f.foto=f.id;await Fotos.gravar(f.id,blob);await DB.gravar("folhas",f);folhas.unshift(f);p.fim();aba="folhas";enderecos();abrirFolha(f)}
  catch(e){console.error(e);p.fim();janela(`<h3>Não consegui ler a planilha</h3><p class="muted">${Geo.semNet()?"Na primeira vez o app precisa de internet para baixar o leitor de letra.":"Feche outros apps e tente de novo com uma foto mais próxima."}</p>`)}
  finally{acordado(false)}}
function remontar(f,manter){const m=Manuscrito.montar(f.mat,f.tipos,f.cab,aprendido.palavras),ini=f.cab?1:0;f.tipos=m.tipos;if(!manter)f.titulos=m.titulos.map((t,i)=>t.v||"Coluna "+(i+1));f.linhas=m.linhas.map((l,r)=>l.map((c,k)=>({v:c.v,duv:!!c.duv,lido:c.lido||"",o:[r+ini,k]})))}
const mostra=(c,t)=>t==="data"?isoBr(c.v):c.v;
function abrirFolha(f){const salvar=()=>DB.gravar("folhas",f).catch(e=>{console.error(e);toast("Não consegui salvar")});let img=null;
  const s=janela("",{aoFechar:()=>{desenhar()}});
  const des=()=>{const rol=s.querySelector(".rol"),sx=rol?rol.scrollLeft:0,sy=rol?rol.scrollTop:0,d=duvidas(f);
    s.innerHTML=`<button class="x" data-fechar aria-label="Fechar">✕</button><h3>Confira a planilha</h3><label class="fld" style="margin:6px 0"><input type="text" id="fn" value="${esc(f.nome)}" aria-label="Nome da planilha"></label>
     ${d?`<div class="alert">${plural(d,"célula em amarelo","células em amarelo")} para conferir. As outras também podem ter erro: passe o olho.</div>`:'<div class="alert ok">Nenhuma dúvida pendente.</div>'}
     <div class="rol"><table class="tab"><thead><tr><th class="n"></th>${f.titulos.map((t,k)=>`<th><button data-h="${k}">${esc(t)}<small>${esc(Manuscrito.TIPOS[f.tipos[k]].split(" (")[0])}</small></button></th>`).join("")}</tr></thead><tbody>${f.linhas.map((l,r)=>`<tr><td class="n"><button data-r="${r}" style="min-width:36px;text-align:center;padding:4px" aria-label="Linha ${r+1}">${r+1}</button></td>${l.map((c,k)=>`<td class="${c.duv&&!c.ok?"duv":""} ${f.tipos[k]==="numero"?"num":""}"><button data-cel="${r},${k}">${esc(mostra(c,f.tipos[k]))||"&nbsp;"}</button></td>`).join("")}</tr>`).join("")}</tbody></table></div>
     <div class="acts">${d?`<button class="btn pri big" data-x="duv">Conferir as ${d} em amarelo</button><button class="btn" data-x="env">Enviar</button>`:'<button class="btn pri big" data-x="env">Enviar</button>'}
     <div class="dois"><button class="btn" data-x="mais">+ Linha</button><button class="btn" data-x="cab">${f.cab?"1ª linha é dado":"1ª linha é título"}</button></div><button class="btn danger" data-x="del">Apagar planilha</button></div>`;
    const n=s.querySelector(".rol");n.scrollLeft=sx;n.scrollTop=sy};
  des();
  const recorte=async o=>{if(!o||!f.caixas[o[0]])return"";if(!img){const b=await Fotos.ler(f.foto);if(!b)return"";img=await createImageBitmap(b)}const[x,y,w,h]=f.caixas[o[0]][o[1]],m=h*.18,c=document.createElement("canvas");c.width=w+2*m;c.height=h+2*m;const t=c.getContext("2d");t.fillStyle="#fff";t.fillRect(0,0,c.width,c.height);t.drawImage(img,x-m,y-m,w+2*m,h+2*m,0,0,w+2*m,h+2*m);return c.toDataURL("image/jpeg",.85)};
  const proxima=(r,k)=>{const n=f.titulos.length,t=f.linhas.length*n;for(let i=1;i<=t;i++){const p=(r*n+k+i)%t,c=f.linhas[(p/n)|0][p%n];if(c.duv&&!c.ok)return[(p/n)|0,p%n]}return null};
  async function celula(r,k){const c=f.linhas[r][k],u=await recorte(c.o),t=f.tipos[k];
    s.innerHTML=`<button class="x" id="volta" aria-label="Voltar">✕</button><h3>${esc(f.titulos[k])} · linha ${r+1}</h3>${u?`<div class="recorte"><img src="${u}" alt="Recorte da folha"></div>`:""}<label class="fld"><span>${u?"O que está escrito":"Valor"}</span><input type="text" id="cv" value="${esc(mostra(c,t))}" autocomplete="off" ${t==="numero"?'inputmode="decimal"':t==="digitos"||t==="data"?'inputmode="numeric"':""}></label>${c.lido&&c.lido!==c.v&&t!=="data"?`<p class="muted small">Leitura original: ${esc(c.lido)}</p>`:""}
      <div class="acts"><button class="btn pri big" id="certo">${proxima(r,k)?"Está certo, próxima":"Está certo"}</button><button class="btn" id="volta2">Voltar para a tabela</button></div><p class="muted small">Faltam ${duvidas(f)} em amarelo</p>`;
    const inp=s.querySelector("#cv");const grava=()=>{let v=inp.value.trim();if(t==="data"&&v)v=Etiqueta.data(v)||v;c.v=v;c.ok=true;if(t==="texto")aprenderPalavras(v);salvar()};
    const ir=()=>{grava();const p=proxima(r,k);p?celula(...p):(salvarAprendido(),des())};
    s.querySelector("#certo").onclick=ir;inp.onkeydown=e=>{if(e.key==="Enter")ir()};s.querySelector("#volta").onclick=s.querySelector("#volta2").onclick=e=>{e.stopPropagation();if(inp.value.trim()!==mostra(c,t))grava();salvarAprendido();des()}}
  s.onchange=e=>{if(e.target.id==="fn"){f.nome=e.target.value.trim()||f.nome;salvar()}};
  s.onclick=async e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.cel)return celula(...b.dataset.cel.split(",").map(Number));
    if(b.dataset.h){const k=+b.dataset.h;s.innerHTML=`<h3>Coluna ${k+1}</h3><label class="fld"><span>Título</span><input type="text" id="ht" value="${esc(f.titulos[k])}"></label><label class="fld"><span>Tipo de dado</span><select id="hp">${Object.entries(Manuscrito.TIPOS).map(([v,t])=>`<option value="${v}" ${f.tipos[k]===v?"selected":""}>${t}</option>`).join("")}</select></label><p class="muted small">Ao trocar o tipo, as células ainda não conferidas são relidas.</p><div class="acts"><button class="btn pri" id="hok">Pronto</button></div>`;
      s.querySelector("#hok").onclick=ev=>{ev.stopPropagation();f.titulos[k]=s.querySelector("#ht").value.trim()||f.titulos[k];const t=s.querySelector("#hp").value;if(t!==f.tipos[k]){f.tipos[k]=t;const m=Manuscrito.montar(f.mat,f.tipos,f.cab,aprendido.palavras),ini=f.cab?1:0;f.linhas.forEach(l=>{const c=l[k];if(c.ok||!c.o)return;const n=m.linhas[c.o[0]-ini];if(n){c.v=n[k].v;c.duv=!!n[k].duv;c.lido=n[k].lido||""}})}salvar();des()};return}
    if(b.dataset.r){const r=+b.dataset.r;const l=f.linhas[r];if(l.every(c=>!c.v)||confirm(`Apagar a linha ${r+1}?`)){f.linhas.splice(r,1);salvar();des()}return}
    const x=b.dataset.x;if(x==="duv"){const p=proxima(f.linhas.length-1,f.titulos.length-1);p&&celula(...p)}
    else if(x==="mais"){f.linhas.push(f.titulos.map(()=>({v:"",duv:false,ok:true,lido:"",o:null})));salvar();des();s.querySelector(".rol").scrollTop=1e6}
    else if(x==="cab"){if(f.linhas.some(l=>l.some(c=>c.ok))&&!confirm("Isso refaz a leitura e perde o que você já corrigiu. Continuar?"))return;f.cab=!f.cab;f.tipos=null;remontar(f);salvar();des()}
    else if(x==="del"){if(confirm("Apagar esta planilha?")){await DB.apagar("folhas",f.id);await DB.apagar("blobs",f.foto);folhas=folhas.filter(z=>z!==f);fecharJanela()}}
    else if(x==="env"){s.onclick=null;s.onchange=null;enviarFolha(f)}}}

/* ---------- Planilhas .xlsx ---------- */
const S=Planilha.S,T=v=>v==null||v===""?"":{v:String(v),s:S.txt};
const nomeArq=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60);
const dArq=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`};
function valorX(v,tipo){if(v==null||v==="")return"";if(tipo==="num"||tipo==="numero"){const n=Etiqueta.num(v);if(n!=null)return{v:n,s:S.num}}if(tipo==="data"){const n=Planilha.serialIso(v);if(n!=null)return{v:n,s:S.data}}return T(tipo==="data"?isoBr(v):v)}
function gpsCols(r){return r.lat!=null?[{v:+r.lat.toFixed(6),s:S.coord},{v:+r.lon.toFixed(6),s:S.coord},{v:Math.round(r.acc||0),s:S.num},T(r.gpsFonte),T(r.end||""),{v:mapa(r.lat,r.lon),s:S.link}]:["","","",T(r.gpsFonte||"Sem GPS"),"",""]}
const GPS_CAB=["Latitude","Longitude","Precisão (m)","Origem do GPS","Endereço","Link do mapa"],GPS_L=[12,12,11,26,44,40];
const fotoNome=r=>r.foto?`${r.id}.jpg`:"";
function xlsxLeituras(L){const l=[...L].sort((a,b)=>a.ts-b.ts),C=ativos();
  const larg={material:20,descricao:36,quantidade:11,unidade:9,obs:34,fornecedor:24,cnpj:20};
  const a=new Planilha.Aba("Leituras",[6,18,12,10,22,18,16,14,...C.map(c=>larg[c.k]||16),36,...GPS_L,22]);
  a.tabela(["Nº","ID","Data","Hora","Responsável","Setor","Tipo","Formato do código",...C.map(c=>c.nome),"Código lido",...GPS_CAB,"Foto"],l.map((r,i)=>{const s=Planilha.serialTs(r.ts);return[{v:i+1,s:S.num},T(r.id),{v:Math.floor(s),s:S.data},{v:s-Math.floor(s),s:S.hora},T(r.resp),T(r.setor),T(r.tipo),T(r.formato),...C.map(c=>valorX(r.campos[c.k],c.tipo)),T((r.codigo||"").replace(/\x1d/g," ")),...gpsCols(r),T(fotoNome(r))]}));
  const m=new Map();for(const r of l){const k=r.campos.material||r.codigo||"(sem código)";const o=m.get(k)||{d:"",u:"",n:0,q:0};o.n++;o.d=o.d||r.campos.descricao||"";o.u=o.u||r.campos.unidade||"";const q=Etiqueta.num(r.campos.quantidade);if(q!=null)o.q+=q;else o.s=(o.s||0)+1;m.set(k,o)}
  const b=new Planilha.Aba("Resumo por material",[24,40,12,16,10,26]);b.tabela(["Código do material","Descrição","Leituras","Soma da quantidade","Unidade","Leituras sem quantidade"],[...m].map(([k,o])=>[T(k),T(o.d),{v:o.n,s:S.num},{v:Math.round(o.q*1e6)/1e6,s:S.num},T(o.u),{v:o.s||0,s:S.num}]));
  return Planilha.pacote([a,b],"Usim Fácil Controle - Leituras",cfg.nome)}
function xlsxFolha(f){const a=new Planilha.Aba("Planilha",f.titulos.map((t,k)=>Math.min(48,Math.max(10,t.length+3,...f.linhas.map(l=>mostra(l[k],f.tipos[k]).length+2)))));
  const duvS={[S.txt]:S.duv,[S.num]:S.duvNum,[S.data]:S.duvData};
  a.tabela(f.titulos.map(t=>t),f.linhas.map(l=>l.map((c,k)=>{let v=valorX(c.v,f.tipos[k]);if(c.duv&&!c.ok){if(v==="")v={v:" ",s:S.txt};v={v:v.v,s:duvS[v.s]??v.s}}return v})));
  const i=new Planilha.Aba("Informações",[30,70]);const d=duvidas(f),L=(k,v)=>i.linha([{v:k,s:S.rot},v===""?T("-"):typeof v==="string"?T(v):v]);
  L("Planilha",f.nome);L("Lida em",`${dataBr(f.ts)} ${horaBr(f.ts)}`);L("Responsável",f.resp||"");L("Setor",f.setor||"");L("Localização",f.lat!=null?`${f.lat.toFixed(6)}, ${f.lon.toFixed(6)} (±${Math.round(f.acc||0)} m)`:"Sem GPS");L("Endereço",f.end||"");if(f.lat!=null)L("Link do mapa",{v:mapa(f.lat,f.lon),s:S.link});L("Células não conferidas",d?`${d} (em amarelo na aba Planilha)`:"Nenhuma");L("Origem","Folha escrita à mão, lida pelo app Usim Fácil Controle");
  return Planilha.pacote([a,i],f.nome,cfg.nome)}

/* ---------- Envio ---------- */
const MIME={xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",zip:"application/zip"},arq=(n,d)=>new File([d],n,{type:MIME[n.split(".").pop()]});
function baixar(f){const u=URL.createObjectURL(f),a=document.createElement("a");a.href=u;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const podeEnviar=fs=>{try{return !!(navigator.canShare&&navigator.canShare({files:fs}))}catch(e){return false}};
async function telaEnvio({itens,base,assunto,texto,xlsx,marca}){
  const s=janela(`<h3>Enviar</h3><p class="muted" id="envR">Preparando os arquivos…</p><div class="barra"><i></i></div>`,{aoFechar:desenhar});
  const X=xlsx(),fx=arq(base+".xlsx",X),fot=[];let n=0;for(const r of itens){if(r.foto){const b=await Fotos.ler(r.foto);if(b)fot.push({name:`FOTOS/${fotoNome(r)}`,data:new Uint8Array(await b.arrayBuffer())})}const i=s.querySelector(".barra i");if(!i)return;i.style.width=100*++n/itens.length+"%"}
  if($("modal").hidden)return;
  const fz=arq(base+".zip",Planilha.zip([{name:base+".xlsx",data:X},...fot])),mb=(fz.size/1048576).toFixed(1).replace(".",",");
  const cel=podeEnviar([fz])||podeEnviar([fx]);
  s.innerHTML=`<button class="x" data-fechar aria-label="Fechar">✕</button><h3>Enviar ${esc(texto)}</h3>
   <label class="ck"><input type="checkbox" id="cf" ${fot.length?"checked":"disabled"}><span>Mandar as fotos junto<small>${fot.length?`${plural(fot.length,"foto","fotos")} · arquivo .zip de ${mb} MB com a planilha dentro`:"Sem fotos"}</small></span></label>
   <label class="fld"><span>E-mail para onde enviar</span><input type="email" id="em" value="${esc(cfg.email)}" placeholder="nome@empresa.com.br" autocapitalize="off" autocomplete="email"></label>
   <div class="share"><button class="btn wa" data-e="wa">WhatsApp</button><button class="btn pri" data-e="mail">E-mail</button><button class="btn" data-e="bx">Salvar no aparelho</button></div>
   <p class="muted small">${cel?"Vai abrir a lista de apps do celular: escolha o WhatsApp ou o e-mail. O endereço já fica copiado para colar em Para.":"Neste aparelho o arquivo é baixado e você anexa na conversa ou no e-mail."}</p><div id="fim"></div>`;
  const feito=()=>{const d=s.querySelector("#fim");if(!d)return;d.innerHTML=`<div class="alert ok">Enviou? Marque para tirar da lista de pendentes.</div><button class="btn" id="mk">Marcar como enviada</button>`;d.scrollIntoView({block:"nearest"});d.querySelector("#mk").onclick=async()=>{const t=Date.now();for(const r of itens){r.enviadoEm=t;await DB.gravar(marca,r)}fecharJanela();toast("Marcada como enviada")}};
  s.oninput=e=>{if(e.target.id==="em"){cfg.email=e.target.value.trim();salvarCfg()}};
  s.onclick=async e=>{const b=e.target.closest("[data-e]");if(!b)return;const k=b.dataset.e,ft=s.querySelector("#cf").checked,corpo=`${assunto}\n${texto}${cfg.nome?`\nResponsável: ${cfg.nome}`:""}`;
    // e-mail do iPhone às vezes descarta o .xlsx solto: por isso ele também vai dentro do .zip
    let fs=ft?(k==="mail"?[fz,fx]:[fz]):[fx];if(k==="bx"){baixar(ft?fz:fx);toast("Arquivo salvo");return feito()}
    if(!podeEnviar(fs))fs=podeEnviar([fz])?[fz]:podeEnviar([fx])&&!ft?[fx]:null;
    if(k==="mail"&&cfg.email)try{navigator.clipboard.writeText(cfg.email).catch(()=>{})}catch(x){}
    if(fs){try{await navigator.share({files:fs,text:corpo});feito()}catch(x){if(!x||x.name!=="AbortError"){console.error(x);toast("Não consegui abrir o compartilhar. Use Salvar no aparelho.",4000)}}return}
    baixar(ft?fz:fx);const t=encodeURIComponent(corpo);
    if(k==="wa")window.open("https://wa.me/?text="+t,"_blank","noopener");else location.href=`mailto:${encodeURIComponent(cfg.email)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo+"\n\nAnexe o arquivo "+(ft?fz.name:fx.name)+" que acabou de ser baixado.")}`;
    toast("Arquivo baixado. Anexe na mensagem.",4000);feito()}}
function enviarLeituras(L){if(!L.length)return;enderecos();telaEnvio({itens:L,base:"UsimFacil_Leituras_"+dArq(),assunto:"Usim Fácil Controle - Leituras de etiquetas "+dataBr(Date.now()),texto:plural(L.length,"leitura","leituras"),xlsx:()=>xlsxLeituras(L),marca:"leituras"}).catch(e=>{console.error(e);toast("Não consegui preparar o envio",4000)})}
async function enviarFolha(f){const d=duvidas(f);if(d){const o=await perguntar(`Ainda há ${plural(d,"célula não conferida","células não conferidas")}`,"Elas vão pintadas de amarelo no Excel.",[["conf","Conferir antes","pri"],["ir","Enviar assim mesmo"]]);if(o!=="ir"){if(o==="conf")abrirFolha(f);return}}
  telaEnvio({itens:[f],base:"UsimFacil_"+nomeArq(f.nome)+"_"+dArq(),assunto:"Usim Fácil Controle - "+f.nome,texto:`${f.nome} (${plural(f.linhas.length,"linha","linhas")})`,xlsx:()=>xlsxFolha(f),marca:"folhas"}).catch(e=>{console.error(e);toast("Não consegui preparar o envio",4000)})}

/* ---------- Configurações ---------- */
function configurar(){const s=janela("",{aoFechar:desenhar});
  const des=()=>{s.innerHTML=`<button class="x" data-fechar aria-label="Fechar">✕</button><h3>Configurações</h3>
    <label class="fld"><span>Seu nome (vai na planilha)</span><input type="text" data-g="nome" value="${esc(cfg.nome)}" autocomplete="name"></label>
    <label class="fld"><span>Setor</span><input type="text" data-g="setor" value="${esc(cfg.setor)}"></label>
    <label class="fld"><span>E-mail para onde enviar</span><input type="email" data-g="email" value="${esc(cfg.email)}" autocapitalize="off"></label>
    <label class="ck"><input type="checkbox" id="som" ${localStorage.getItem("ufc:som")==="0"?"":"checked"}><span>Som ao ler</span></label>
    <h2>Colunas da planilha</h2><p class="muted small">Marque as que quer usar, mude o nome e a ordem.</p>
    ${cfg.campos.map((c,i)=>`<div class="cfgc"><input type="checkbox" data-on="${i}" ${c.on?"checked":""} aria-label="Usar ${esc(c.nome)}"><input type="text" data-nm="${i}" value="${esc(c.nome)}" aria-label="Nome da coluna"><button class="ic" data-up="${i}" aria-label="Subir" ${i?"":"disabled"}>↑</button>${c.extra?`<button class="ic" data-rm="${i}" aria-label="Remover">✕</button>`:"<span></span>"}</div>`).join("")}
    <button class="btn" id="mais" style="margin-top:10px">+ Nova coluna</button>
    <h2>Sem internet</h2><p class="muted small" id="off">Verificando…</p><button class="btn" id="bx">Baixar o leitor de letra agora (29 MB)</button>
    <h2>Aprendizado</h2><p class="muted small">${plural(Object.keys(aprendido.catalogo).length,"material conhecido","materiais conhecidos")}, ${plural(aprendido.palavras.length,"palavra","palavras")} e ${plural(Object.keys(aprendido.modelos).length,"formato de etiqueta","formatos de etiqueta")}.</p><button class="btn danger" id="esq">Esquecer o que aprendeu</button>
    <p class="muted small" style="margin-top:16px">Versão ${VERSAO}. As leituras e fotos ficam só neste aparelho até você enviar. O nome da rua vem do OpenStreetMap, que recebe apenas as coordenadas.</p>`;pronto()};
  const pronto=async()=>{let ok=false;try{const c=await caches.open("ufc-modelos-1");ok=!!(await c.match("modelos/leitor.onnx"))&&!!(await c.match("vendor/ort-wasm-simd-threaded.wasm"))}catch(e){}const p=s.querySelector("#off"),b=s.querySelector("#bx");if(p){p.textContent=ok?"Pronto para ler planilhas manuscritas sem internet.":"A leitura de etiquetas já funciona sem internet. A de planilhas manuscritas precisa baixar o leitor uma vez.";b.hidden=ok}};
  des();
  s.oninput=e=>{const t=e.target;if(t.dataset.g){cfg[t.dataset.g]=t.value.trim();salvarCfg()}else if(t.dataset.nm){cfg.campos[+t.dataset.nm].nome=t.value.trim()||cfg.campos[+t.dataset.nm].nome;salvarCfg()}else if(t.dataset.on){cfg.campos[+t.dataset.on].on=t.checked;salvarCfg()}else if(t.id==="som")localStorage.setItem("ufc:som",t.checked?"1":"0")};
  s.onclick=async e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.up){const i=+b.dataset.up;[cfg.campos[i-1],cfg.campos[i]]=[cfg.campos[i],cfg.campos[i-1]];salvarCfg();des()}
    else if(b.dataset.rm){if(confirm("Remover esta coluna?")){cfg.campos.splice(+b.dataset.rm,1);salvarCfg();des()}}
    else if(b.id==="mais"){const n=prompt("Nome da nova coluna");if(n&&n.trim()){cfg.campos.push({k:"x"+Date.now().toString(36),nome:n.trim().slice(0,40),tipo:"txt",on:true,extra:true});salvarCfg();des()}}
    else if(b.id==="bx"){b.disabled=true;try{await OCR.carregar(true,p=>{if(p.tot)b.textContent=`Baixando… ${Math.round(100*p.n/p.tot)}%`});b.textContent="Pronto";setTimeout(pronto,800)}catch(x){b.disabled=false;b.textContent="Falhou. Tentar de novo"}}
    else if(b.id==="esq"&&confirm("Esquecer materiais, palavras e formatos aprendidos?")){aprendido={catalogo:{},modelos:{},palavras:[]};salvarAprendido();des()}}}

/* ---------- Início ---------- */
(async()=>{try{leituras=(await DB.todos("leituras")).sort((a,b)=>b.ts-a.ts);folhas=(await DB.todos("folhas")).sort((a,b)=>b.ts-a.ts);aprendido=Object.assign(aprendido,await DB.ler("cfg","aprendido")||{})}catch(e){console.error(e);toast("O armazenamento do aparelho está bloqueado. Saia da aba anônima.",6000)}
  desenhar();enderecos();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  try{const p=navigator.permissions&&await navigator.permissions.query({name:"geolocation"});if(p&&p.state==="granted")Geo.ligar()}catch(e){}
  document.addEventListener("visibilitychange",()=>{if(document.hidden){Leitor.fechar();Geo.desligar()}else if(leituras.length)Geo.ligar()});
  if("serviceWorker" in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(e=>console.warn(e))})();
