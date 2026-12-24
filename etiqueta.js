/* Usim Fácil Controle: entende o conteúdo de uma etiqueta e separa nos campos da planilha. Sem internet, sem bibliotecas.
   Etiqueta.interpretar(texto, formato, {modelos, catalogo}) -> {tipo, campos, partes, avisos}
   Regras: GS1 (AIs), chave de NF-e/NFC-e, JSON, "CAMPO: valor", texto com separador, código simples.
   O texto lido nunca é alterado: vai inteiro na coluna "Código lido". */
"use strict";
(function(G){
const GS="\x1d";
const sem=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const SIN={
  material:["material","cod material","codigo material","codigo do material","codigo","cod","code","sku","item","part number","part no","pn","p n","referencia","ref","cod item","codigo item","produto cod","cod produto","codigo do produto","nm","mat"],
  descricao:["descricao","desc","descr","description","produto","nome","denominacao","descricao do material","texto breve","peca"],
  quantidade:["quantidade","qtd","qtde","quant","qty","qt","q","quantidade recebida","volume","volumes"],
  unidade:["unidade","un","und","unid","um","u m","uom","unit","unid medida","unidade de medida"],
  lote:["lote","lot","batch","corrida","n lote","lote fabricante","num lote"],
  serie:["serie","n serie","numero de serie","num serie","serial","sn","s n","ns","serial number","no serie"],
  validade:["validade","val","venc","vencimento","exp","expiry","data de validade","valid"],
  fabricacao:["fabricacao","fab","data de fabricacao","fabr","mfg","producao"],
  nf:["nf","nota","nota fiscal","nfe","nf e","num nf","n nf","danfe","numero nf"],
  fornecedor:["fornecedor","forn","fabricante","supplier","vendor","empresa","emitente"],
  cnpj:["cnpj","cnpj fornecedor","cnpj emitente"],
  pedido:["pedido","ped","pedido de compra","po","p o","ordem de compra","oc","ordem","purchase order"],
  local:["local","posicao","endereco","deposito","loc","almoxarifado","prateleira","rua"],
  peso:["peso","peso kg","peso liquido","peso bruto","weight","kg"]
};
const MAPA={};for(const k in SIN)for(const s of SIN[k])MAPA[s]=k;
const campoDe=nome=>MAPA[sem(nome).replace(/^n[o]? /,"n ")]||MAPA[sem(nome)]||null;
const p2=n=>String(n).padStart(2,"0");

/* datas -> AAAA-MM-DD */
function data(s){s=String(s).trim();let m;
  if((m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)))return ok(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/)))return ok(+m[3]<100?2000+ +m[3]:+m[3],+m[2],+m[1]);
  if((m=s.match(/^(\d{1,2})[-/.](\d{4})$/)))return ok(+m[2],+m[1],new Date(+m[2],+m[1],0).getDate());
  return null}
function ok(a,m,d){const t=new Date(Date.UTC(a,m-1,d));return a>1950&&a<2200&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?`${a}-${p2(m)}-${p2(d)}`:null}
/* números no padrão brasileiro ou americano */
function num(s){s=String(s).trim().replace(/\s/g,"");if(!/^-?[\d.,]+$/.test(s)||!/\d/.test(s))return null;
  const c=s.lastIndexOf(","),p=s.lastIndexOf(".");
  if(c>-1&&p>-1)s=c>p?s.replace(/\./g,"").replace(",","."):s.replace(/,/g,"");
  else if(c>-1)s=(s.match(/,/g).length>1)?s.replace(/,/g,""):s.replace(",",".");
  else if(p>-1&&(/^-?\d{1,3}(\.\d{3})+$/.test(s)))s=s.replace(/\./g,"");
  const n=Number(s);return isFinite(n)?n:null}

function digitoGTIN(s){let t=0;for(let i=s.length-2,k=3;i>=0;i--,k=4-k)t+=+s[i]*k;return (10-t%10)%10===+s[s.length-1]}
/* ---------- NF-e: chave de 44 dígitos com dígito verificador ---------- */
function chaveOk(c){if(!/^\d{44}$/.test(c))return false;let s=0,p=2;for(let i=42;i>=0;i--){s+=+c[i]*p;p=p===9?2:p+1}const r=s%11;return (r<2?0:11-r)===+c[43]}
function chaveNFe(t){const m=String(t).match(/(?:^|\D)(\d{44})(?:\D|$)/);if(!m||!chaveOk(m[1]))return null;const c=m[1];
  const cn=c.slice(6,20);return{chave:c,cnpj:`${cn.slice(0,2)}.${cn.slice(2,5)}.${cn.slice(5,8)}/${cn.slice(8,12)}-${cn.slice(12)}`,nf:String(+c.slice(25,34)),serieNf:String(+c.slice(22,25)),modelo:c.slice(20,22),emissao:`${p2(c.slice(4,6))}/20${c.slice(2,4)}`}}

/* ---------- GS1 ---------- */
const FIXO={"00":18,"01":14,"02":14,"11":6,"12":6,"13":6,"15":6,"16":6,"17":6,"20":2};
const VAR3=["240","241","242","250","251","400","401","402","403","410","411","412","413","414","415","420","421","422"];
function ais(t){ // devolve [[ai,valor]] ou null
  const out=[];
  if(/^\(\d{2,4}\)/.test(t)){const re=/\((\d{2,4})\)([^(]*)/g;let m;while((m=re.exec(t)))out.push([m[1],m[2].replace(/\x1d/g,"").trim()]);return out.length?out:null}
  let s=t.replace(/^\x1d/,"");
  while(s.length){const a2=s.slice(0,2);let ai,len;
    if(FIXO[a2]){ai=a2;len=FIXO[a2];const v=s.slice(2,2+len);if(v.length<len||!/^\d+$/.test(v))return null;out.push([ai,v]);s=s.slice(2+len).replace(/^\x1d/,"");continue}
    if(/^3[1-6]\d\d/.test(s)){ai=s.slice(0,4);const v=s.slice(4,10);if(!/^\d{6}$/.test(v))return null;out.push([ai,v]);s=s.slice(10).replace(/^\x1d/,"");continue}
    if(["10","21","22","30","37","90","91","92","93","94","95","96","97","98","99"].includes(a2))ai=a2;
    else if(VAR3.includes(s.slice(0,3)))ai=s.slice(0,3);else return null;
    const k=s.indexOf(GS,ai.length),v=k<0?s.slice(ai.length):s.slice(ai.length,k);if(!v)return null;out.push([ai,v]);s=k<0?"":s.slice(k+1)}
  return out.length?out:null}
const dGS1=v=>{const a=+v.slice(0,2),A=a>=51+(new Date().getFullYear()%100)?1900+a:2000+a,m=+v.slice(2,4);let d=+v.slice(4,6);if(!d)d=new Date(A,m,0).getDate();return ok(A,m,d)};
function gs1(t){const L=ais(t);if(!L)return null;const c={},resto=[];
  for(const [ai,v] of L){
    if(ai==="01"||ai==="02")c.material=v;else if(ai==="10")c.lote=v;else if(ai==="21")c.serie=v;
    else if(ai==="11")c.fabricacao=dGS1(v)||v;else if(ai==="17"||(ai==="15"&&!c.validade))c.validade=dGS1(v)||v;
    else if(ai==="30"||ai==="37")c.quantidade=String(+v);else if(ai==="400")c.pedido=v;
    else if(ai==="240"||ai==="241")c.obs=(c.obs?c.obs+" · ":"")+"Ref. "+v;
    else if(/^310\d$/.test(ai)){c.peso=String(+v/10**+ai[3])}
    else if(ai==="00")c.obs=(c.obs?c.obs+" · ":"")+"SSCC "+v;else resto.push(`(${ai}) ${v}`)}
  if(resto.length)c.obs=(c.obs?c.obs+" · ":"")+resto.join(" ");
  return{campos:c,n:L.length}}

/* ---------- textos com campos ---------- */
function normaliza(k,v){v=String(v).trim();if(!v)return "";
  if(k==="validade"||k==="fabricacao")return data(v)||v;
  if(k==="quantidade"){const m=v.match(/^([\d.,]+)\s*([A-Za-zçÇ]{1,6}\.?)?$/);if(m){const n=num(m[1]);if(n!=null)return{q:String(n),u:m[2]?m[2].replace(".","").toUpperCase():null}}return v}
  return v}
function por(c,k,v){const n=normaliza(k,v);if(n==="")return;if(n&&typeof n==="object"){if(!c.quantidade)c.quantidade=n.q;if(n.u&&!c.unidade)c.unidade=n.u;return}if(!c[k])c[k]=n}
function json(t){if(!/^\s*[{[]/.test(t))return null;let o;try{o=JSON.parse(t)}catch(e){return null}if(Array.isArray(o))o=o[0];if(!o||typeof o!=="object")return null;
  const c={},extra=[];for(const [k,v] of Object.entries(o)){if(v==null||typeof v==="object")continue;const f=campoDe(k);f?por(c,f,v):extra.push(`${k}: ${v}`)}
  if(extra.length)c.obs=extra.join(" · ");return Object.keys(c).length?c:null}
function pares(t){ // "COD: 123; DESC: X" ou uma linha por campo
  const seg=t.split(/[\r\n;|\t]+/).map(s=>s.trim()).filter(Boolean),c={},extra=[];let n=0;
  for(const s of seg){const m=s.match(/^([^:=]{1,28})\s*[:=]\s*(.+)$/);const f=m&&campoDe(m[1]);if(f){por(c,f,m[2]);n++}else extra.push(s)}
  if(n<1||(n<2&&seg.length>1&&extra.length>n))return null;if(extra.length)c.obs=extra.join(" · ");return c}
function partes(t){for(const sep of ["|",";","\t","\n","#","*"]){const p=t.split(sep).map(s=>s.trim());if(p.length>=3&&p.filter(Boolean).length>=3)return{sep,p}}
  const p=t.split(",").map(s=>s.trim());return p.length>=4?{sep:",",p}:null}
const assinatura=x=>`${x.sep==="\n"?"\\n":x.sep}×${x.p.length}`;
const semCtl=s=>s.replace(/^\][A-Za-z]\d/,"");

function interpretar(txt,formato,o){o=o||{};const t=semCtl(String(txt==null?"":txt)).trim(),r={tipo:"Código",campos:{},partes:null,avisos:[]};
  if(!t)return r;
  const nf=chaveNFe(t);
  if(nf){r.tipo=nf.modelo==="65"?"NFC-e":"Nota fiscal";r.campos={nf:nf.nf,cnpj:nf.cnpj,obs:`Série ${nf.serieNf} · emissão ${nf.emissao}`};r.chave=nf.chave;return r}
  const ehGS=/^\(\d{2,4}\)/.test(t)||t.includes(GS)||o.gs1;
  if(ehGS){const g=gs1(t);if(g){r.tipo="GS1";r.campos=g.campos;return completar(r,o)}}
  const j=json(t);if(j){r.tipo="Etiqueta com campos";r.campos=j;return completar(r,o)}
  if(/^https?:\/\//i.test(t)){r.tipo="Link";try{const u=new URL(t);for(const [k,v] of u.searchParams){const f=campoDe(k);if(f)por(r.campos,f,v)}}catch(e){}return completar(r,o)}
  const pr=/[:=]/.test(t)?pares(t):null;if(pr){r.tipo="Etiqueta com campos";r.campos=pr;return completar(r,o)}
  const ps=partes(t);
  if(ps){r.tipo="Etiqueta com partes";r.partes=ps.p;r.assinatura=assinatura(ps);const m=(o.modelos||{})[r.assinatura];
    if(m){ps.p.forEach((v,i)=>{if(m[i]&&m[i]!=="_")por(r.campos,m[i],v)});r.modelo=true}return completar(r,o)}
  if(t.length<=60&&!/\s{2,}|\n/.test(t))r.campos.material=t;else r.campos.obs=t;
  if(/^(EAN|UPC)/i.test(formato||""))r.tipo="Produto (EAN)";
  return completar(r,o)}
/* catálogo aprendido: mesmo material já cadastrado antes traz descrição e unidade */
function completar(r,o){const k=r.campos.material,c=k&&o.catalogo&&o.catalogo[k];
  if(c){for(const f of ["descricao","unidade","fornecedor"])if(c[f]&&!r.campos[f]){r.campos[f]=c[f];r.doCatalogo=true}}return r}

/* texto impresso da etiqueta (linhas lidas pela câmera) -> campos */
function doTexto(linhas){const c={};
  for(let i=0;i<linhas.length;i++){const s=String(linhas[i]).trim();if(!s)continue;
    let m=s.match(/^([^:=]{1,28}?)\s*[:=]\s*(.*)$/),f=m&&campoDe(m[1]);
    if(f){let v=m[2].trim();if(!v&&linhas[i+1]&&!/[:=]/.test(linhas[i+1]))v=linhas[++i];if(v)por(c,f,v);continue}
    m=s.match(/^(QTDE?|QTY|LOTE|LOT|VAL(?:IDADE)?|NF|PEDIDO|S\/N|SN|UN|DESC(?:RI[ÇC][ÃA]O)?|C[ÓO]D(?:IGO)?)\.?\s+(\S.*)$/i);f=m&&campoDe(m[1]);if(f)por(c,f,m[2])}
  return c}
G.Etiqueta={interpretar,doTexto,data,num,chaveNFe,chaveOk,digitoGTIN,campoDe,sem};
})(typeof window!=="undefined"?window:globalThis);
