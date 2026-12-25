/* Lê os códigos de barras e QR fora da tela principal, para a câmera não travar.
   Quando a leitura direta falha, o quadro volta com um tratamento: nitidez (desfocado/pequeno), sombra (luz desigual) ou grão (pouca luz). */
"use strict";
importScripts("vendor/zxing-reader.js");
ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith(".wasm")?new URL("vendor/zxing_reader.wasm",self.location.href).href:pre+p}});
const FORM=["QRCode","DataMatrix","PDF417","Aztec","Code128","Code39","Code93","Codabar","ITF","EANUPC","DataBar"];
function cinza(img){const d=img.data,n=img.width*img.height,g=new Float32Array(n);for(let i=0;i<n;i++)g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];return g}
function imagem(g,w,h){const o=new ImageData(w,h),d=o.data;for(let i=0;i<g.length;i++){d[i*4]=d[i*4+1]=d[i*4+2]=g[i];d[i*4+3]=255}return o}
function media(g,w,h,r){const t=new Float32Array(w*h),o=new Float32Array(w*h),s=new Float32Array(w),n=2*r+1; // média da vizinhança, em tempo fixo
  for(let y=0;y<h;y++){const l=y*w;let a=g[l]*(r+1);for(let x=1;x<=r;x++)a+=g[l+Math.min(w-1,x)];for(let x=0;x<w;x++){t[l+x]=a/n;a+=g[l+Math.min(w-1,x+r+1)]-g[l+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++)s[x]=t[x]*(r+1);for(let y=1;y<=r;y++){const l=Math.min(h-1,y)*w;for(let x=0;x<w;x++)s[x]+=t[l+x]}
  for(let y=0;y<h;y++){const l=y*w,a=Math.min(h-1,y+r+1)*w,b=Math.max(0,y-r)*w;for(let x=0;x<w;x++){o[l+x]=s[x]/n;s[x]+=t[a+x]-t[b+x]}}
  return o}
const FILTRO={
  nitidez(g,w,h){const b=media(media(g,w,h,3),w,h,3);for(let i=0;i<g.length;i++)g[i]+=2.5*(g[i]-b[i]);return g},
  sombra(g,w,h){const r=Math.round(Math.max(w,h)/45),m=media(g,w,h,r),q=new Float32Array(g.length);for(let i=0;i<g.length;i++)q[i]=(g[i]-m[i])**2;const v=media(q,w,h,r);
    for(let i=0;i<g.length;i++)g[i]=128+(g[i]-m[i])*70/Math.max(6,Math.sqrt(v[i]));return g},
  grao(g,w,h){return media(g,w,h,1)}};
// ITF não tem começo e fim seguros: com a etiqueta torta, as linhas que cruzam só o canto das barras formam um código menor.
// O código de verdade aparece em muitas linhas; o pedaço, em poucas. ITF-14 com dígito conferido passa direto.
const dvCerto=t=>/^\d{14}$/.test(t)&&[...t].reduce((s,c,i)=>s+c*(i%2?1:3),0)%10===0;
const pedaco=x=>!dvCerto(x.text)&&x.lineCount<Math.max(8,.07*Math.hypot(x.position.topRight.x-x.position.topLeft.x,x.position.topRight.y-x.position.topLeft.y));
self.onmessage=async e=>{const{id,img,forte,filtro}=e.data;
  try{const alvo=filtro?imagem(FILTRO[filtro](cinza(img),img.width,img.height),img.width,img.height):img;
    const r=await ZXingWASM.readBarcodes(alvo,{formats:FORM,tryHarder:true,tryRotate:true,tryInvert:!!forte,tryDownscale:true,maxNumberOfSymbols:forte?12:4,textMode:"Plain",binarizer:filtro==="sombra"?"FixedThreshold":"LocalAverage"});
    self.postMessage({id,r:r.filter(x=>x.isValid!==false&&!x.error&&x.text&&!(/^ITF/.test(x.format)&&pedaco(x))).map(x=>({texto:x.text,formato:x.format,tipo:x.contentType,simb:x.symbologyIdentifier,pos:x.position}))})}
  catch(err){self.postMessage({id,erro:String(err&&err.message||err),r:[]})}};
