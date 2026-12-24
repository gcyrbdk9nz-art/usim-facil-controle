/* Usim Fácil Controle: regras que transformam a leitura crua das células em dados de planilha (tipos por coluna, dúvidas, palavras aprendidas). */
"use strict";
(function(G){
const E=()=>G.Etiqueta,p2=n=>String(n).padStart(2,"0");
const TIPOS={texto:"Texto",numero:"Número",digitos:"Código só com números",codigo:"Código com letras e números",data:"Data",unidade:"Unidade (PC, UN, KG…)"};
const UNID=["UN","PC","PÇ","CX","KG","G","T","L","ML","M","M2","M3","CM","MM","PAR","JG","CJ","RL","FD","SC","TB","GL","BD","PT","KIT","CT","DZ","LT","BR","FL","PCT"];
const lev=(a,b)=>{let r=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(r[j]+1,n[j-1]+1,r[j-1]+(a[i-1]!==b[j-1]?1:0));r=n}return r[b.length]};
const dig=s=>(s.match(/\d/g)||[]).length,letra=s=>(s.match(/\p{L}/gu)||[]).length;

/* tipo provável da coluna pelo título e pelo conteúdo */
function tipoColuna(tit,cels){const k=E().campoDe(tit||""),s=E().sem(tit||"");const xs=cels.filter(Boolean).map(c=>c.texto.t).filter(Boolean);
  const tot=xs.join(""),fd=tot.length?dig(tot)/Math.max(1,dig(tot)+letra(tot)):0;
  if(k==="unidade")return"unidade";
  if(k==="validade"||k==="fabricacao"||/^data|\bdata\b|\bdt\b/.test(s))return"data";
  if(k==="quantidade"||k==="peso"||/valor|total|preco|saldo|item|^n$|^no$|estoque|contagem/.test(s)&&!/cod/.test(s))return fd>.45||!xs.length?"numero":"texto";
  if(xs.length&&xs.filter(x=>pareceData(x)).length>=xs.length*.6)return"data";
  if(["material","nf","pedido","lote","serie","cnpj"].includes(k))return fd>.88?"digitos":"codigo";
  if(!xs.length)return"texto";
  if(fd>.88)return xs.some(x=>/\d[.,]\d{1,2}$/.test(x))||xs.every(x=>x.length<=4)?"numero":"digitos";
  if(fd>.35&&xs.every(x=>!/\s/.test(x)))return"codigo";
  return"texto"}
const pareceData=x=>/^\d{1,2}[\/.\-|]\d{1,2}([\/.\-|]\d{2,4})?$/.test(x.replace(/\s/g,""));
/* a barra manuscrita costuma sair como 1: 2210112026 -> 22/01/2026 */
function lerData(s){s=String(s).replace(/\s/g,"");let m;const ano=new Date().getFullYear();
  const val=(d,me,a)=>{a=+a;if(a<100)a+=2000;d=+d;me=+me;const t=new Date(Date.UTC(a,me-1,d));return a>1990&&a<2100&&t.getUTCMonth()===me-1&&t.getUTCDate()===d?`${a}-${p2(me)}-${p2(d)}`:null};
  if((m=s.match(/^(\d{1,2})[\/.\-]+(\d{1,2})[\/.\-]+(\d{4}|\d{2})$/))){const v=val(m[1],m[2],m[3]);if(v)return{v,ok:true}}
  const n=s.replace(/[\/.\-]/g,(c)=>"1");
  if((m=n.match(/^(\d{2})1(\d{2})1(20\d{2})$/))){const v=val(m[1],m[2],m[3]);if(v)return{v,ok:true}}
  if((m=n.match(/^(\d{2})1(\d{2})1(\d{2})$/))){const v=val(m[1],m[2],m[3]);if(v)return{v,ok:Math.abs(2000+ +m[3]-ano)<=5}}
  for(const re of [/^(\d{1,2})1(\d{1,2})1(20\d{2})$/,/^(\d{2})(\d{2})(20\d{2})$/,/^(\d{2})1?(\d{2})1?(20\d{2})$/])if((m=n.match(re))){const v=val(m[1],m[2],m[3]);if(v)return{v,ok:false}}
  if((m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})$/))){const v=val(m[1],m[2],ano);if(v)return{v,ok:false}}
  return null}
/* aproxima cada palavra de outra já confirmada pelo usuário (voc = lista de palavras) */
function aproximar(t,voc){if(!voc||!voc.length)return null;let troca=false,conh=true;
  const v=t.split(/(\s+)/).map(tk=>{if(tk.length<4||!/\p{L}{2}/u.test(tk))return tk;const u=tk.toUpperCase();let b=null,bd=9,emp=false;
    for(const w of voc){const W=w.toUpperCase();if(W===u)return tk;if(Math.abs(W.length-u.length)>2)continue;const d=lev(u,W);if(d<bd){bd=d;b=w;emp=false}else if(d===bd)emp=true}
    if(b&&!emp&&bd<=Math.max(1,Math.floor(u.length*.2))){troca=true;return b}conh=false;return tk}).join("");
  return{v,troca,conh}}

/* cel: resultado do leitor ({texto,num,data,cod,dig}); devolve {v, duv, lido} ; datas em AAAA-MM-DD */
function valor(cel,tipo,voc){if(!cel)return{v:"",duv:false};
  const forte=x=>x.votos>=3&&x.c>.86&&!(x.m<.5);
  if(/^["”“'‘’,.]{1,3}$|^(idem|id\.?|=|\/\/|11)$/i.test(cel.texto.t)&&/^["”“'‘’]{1,3}$|^idem|^id\.?$/i.test(cel.texto.t))return{v:"",igual:true,duv:true,lido:cel.texto.t};
  if(tipo==="data"){const a=lerData(cel.data.t)||lerData(cel.num.t)||lerData(cel.texto.t.replace(/[|Il]/g,"/"));if(a)return{v:a.v,duv:!a.ok||cel.data.c<.8,lido:cel.data.t};return{v:cel.texto.t,duv:true,lido:cel.texto.t}}
  if(tipo==="numero"){const x=cel.num,t=x.t.replace(/^[.,\-]+(?=\d)|[.,\-]+$/g,"");const letras=letra(cel.texto.t)>dig(cel.texto.t)+1;
    if(!/\d/.test(t))return{v:cel.texto.t,duv:true,lido:cel.texto.t};return{v:t,duv:!forte(x)||letras||E().num(t)==null,lido:x.t}}
  if(tipo==="digitos"){const x=cel.dig,t=x.t;if(!t)return{v:cel.texto.t,duv:true,lido:cel.texto.t};return{v:t,duv:!forte(x)||letra(cel.texto.t)>2,lido:cel.texto.t}}
  if(tipo==="codigo"){const x=cel.cod,t=x.t.trim();return{v:t||cel.texto.t,duv:!forte(x)||!t,lido:cel.texto.t}}
  if(tipo==="unidade"){const t=cel.cod.t.replace(/[^A-Z0-9]/g,"").replace(/^0/,"O");if(UNID.includes(t))return{v:t,duv:!forte(cel.cod)&&cel.cod.c<.6,lido:cel.texto.t};
    const p=UNID.filter(u=>lev(u,t)===1&&u.length===t.length&&t.length>1);return p.length===1||p.includes("KG")&&t[0]==="K"?{v:p.includes("KG")&&t[0]==="K"?"KG":p[0],duv:true,lido:cel.texto.t}:{v:cel.texto.t.toUpperCase(),duv:true,lido:cel.texto.t}}
  let t=cel.texto.t.replace(/\|/g,"I").replace(/\s{2,}/g," ").replace(/(\p{L}{4,})(\d+)$/u,"$1 $2"),duv=!forte(cel.texto);const a=aproximar(t,voc);
  if(a&&a.troca)return{v:a.v,duv:true,lido:t,troca:true};
  if(a&&a.conh&&cel.texto.c>.8)duv=false;
  if(/\p{L}[\/\\_~^*<>{}\[\]]\p{L}/u.test(t)||/(^|\s)(\p{L}\d|\d\p{L})(\s|$)/u.test(t))duv=true;
  return{v:t,duv,lido:t}}

/* monta a tabela: mat[l][c] = leitura ou null */
function montar(mat,tipos,cab,vocab){
  const L=mat.map(r=>r.map(c=>c||null)),ini=cab?1:0,nc=L[0]?L[0].length:0;
  const tit=[];for(let c=0;c<nc;c++)tit.push(cab&&L[0][c]?valor(L[0][c],"texto",TITULOS):{v:"",duv:false});
  const T=[];for(let c=0;c<nc;c++)T.push(tipos&&tipos[c]||tipoColuna(tit[c].v,L.slice(ini).map(r=>r[c])));
  const out=[];for(let r=ini;r<L.length;r++)out.push(L[r].map((x,c)=>{const v=valor(x,T[c],vocab);if(v.igual){const a=out.length&&out[out.length-1][c];v.v=a?a.v:""}return v}));
  for(let c=0;c<nc;c++)if(T[c]==="texto"){const s=out.map(r=>r[c].v).join("").replace(/[^\p{L}]/gu,"");if(s&&(s.match(/\p{Lu}/gu)||[]).length>s.length*.6)out.forEach(r=>r[c].v=r[c].v.toUpperCase())}
  for(let c=0;c<nc;c++){ // foge do padrão da coluna: marca para conferir
    const moda=f=>{const n={};out.forEach(r=>{const k=r[c].v&&f(r[c].v);if(k)n[k]=(n[k]||0)+1});const e=Object.entries(n).sort((a,b)=>b[1]-a[1]),t=e.reduce((s,x)=>s+x[1],0);return t>=4&&e[0][1]>=t*.7?e[0][0]:null};
    const f=T[c]==="digitos"?v=>String(v.length):T[c]==="data"?v=>v.slice(0,4):null;if(!f)continue;const k=moda(f);if(k)out.forEach(r=>{if(r[c].v&&f(r[c].v)!==k)r[c].duv=true})}
  while(out.length&&out[out.length-1].every(x=>!x.v))out.pop();
  return{titulos:tit,tipos:T,linhas:out}}
const TITULOS=["ITEM","CÓDIGO","DESCRIÇÃO","QTD","QUANTIDADE","UNIDADE","UN","DATA","LOTE","VALIDADE","NOTA FISCAL","NF","FORNECEDOR","PEDIDO","LOCAL","OBSERVAÇÃO","OBS","RESPONSÁVEL","MATRÍCULA","NOME","PLACA","MOTORISTA","HORA","VALOR","TOTAL","PESO","SÉRIE","MATERIAL","SETOR","ASSINATURA"];
/* primeira linha é cabeçalho? (quase só letras, enquanto o resto tem números) */
function temCab(mat){const f=(mat[0]||[]).filter(Boolean).map(c=>c.texto.t).join("");return !!f&&letra(f)>dig(f)*3}
G.Manuscrito={TIPOS,tipoColuna,lerData,valor,montar,temCab,lev};
})(typeof window!=="undefined"?window:globalThis);
