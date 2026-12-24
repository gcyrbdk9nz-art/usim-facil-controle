/* Usim Fácil Controle: conversa com o leitor de texto (ocr-worker.js). */
"use strict";
(function(G){
let w=null,n=0,espera=new Map(),aoProg=null;
function worker(){if(w)return w;w=new Worker("ocr-worker.js",{type:"module"});
  w.onmessage=e=>{const m=e.data;if(m.prog){aoProg&&aoProg(m.prog);return}const p=espera.get(m.id);if(!p)return;
    if(m.feito){p.passo&&p.passo(m.feito,m.total);return}espera.delete(m.id);m.erro?p.rej(new Error(m.erro)):p.res(m.ok)};
  w.onerror=e=>{for(const p of espera.values())p.rej(new Error(e.message||"leitor de texto indisponível"));espera.clear();w=null};return w}
function pedir(o,passo,tr){return new Promise((res,rej)=>{const id=++n;espera.set(id,{res,rej,passo});try{worker().postMessage({id,...o},tr||[])}catch(e){espera.delete(id);rej(e)}})}
const cel=(cv,x,y,l,a)=>{x=Math.max(0,x|0);y=Math.max(0,y|0);l=Math.max(1,Math.min(cv.width-x,l|0));a=Math.max(1,Math.min(cv.height-y,a|0));const d=cv.getContext("2d",{willReadFrequently:true}).getImageData(x,y,l,a);return{w:l,h:a,d:d.data}};
const girado=(cv,b)=>{const c=document.createElement("canvas");c.width=Math.max(4,Math.round(b.w));c.height=Math.max(4,Math.round(b.h));const x=c.getContext("2d",{willReadFrequently:true});x.translate(c.width/2,c.height/2);x.rotate(-b.g);x.drawImage(cv,-b.x,-b.y);return cel(c,0,0,c.width,c.height)};
/* lê o texto impresso de uma foto de etiqueta: devolve linhas */
async function linhas(cv){const im=cel(cv,0,0,cv.width,cv.height),bx=(await pedir({op:"detectar",img:im})).filter(b=>b.h<cv.height*.4).slice(0,40);if(!bx.length)return[];
  const r=await pedir({op:"ler",cels:bx.map(b=>girado(cv,b))});
  return r.map((x,i)=>({t:x.texto.t,c:x.texto.c,b:bx[i]})).filter(x=>x.t&&x.c>.6)}
G.OCR={carregar:(det,prog)=>{aoProg=prog||null;return pedir({op:"carregar",det:!!det})},ler:(cels,passo)=>pedir({op:"ler",cels},passo),linhas,cel};
})(window);
