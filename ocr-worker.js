/* Leitura de texto impresso e manuscrito no próprio aparelho (nada sai do celular).
   Modelos PP-OCRv6 (PaddleOCR, licença Apache 2.0) rodando em onnxruntime-web (MIT).
   carregar -> {ok}; ler(cels) -> [{texto,num,data,cod}]; detectar(img) -> [[x0,y0,x1,y1]] */
import * as ort from "./vendor/ort.wasm.min.mjs";
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL("./vendor/",self.location.href).href;ort.env.logLevel="error";
let rec=null,det=null,L=null,SET=null,p1=null,p2=null;
async function baixar(url,parte){const r=await fetch(url);if(!r.ok)throw new Error("download "+r.status);const tot=+r.headers.get("content-length")||0;
  if(!r.body||!r.body.getReader)return new Uint8Array(await r.arrayBuffer());
  const rd=r.body.getReader(),ps=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;ps.push(value);n+=value.length;self.postMessage({prog:{parte,n,tot}})}
  const o=new Uint8Array(n);let k=0;for(const p of ps){o.set(p,k);k+=p.length}return o}
const op={executionProviders:["wasm"],graphOptimizationLevel:"all"};
const carregarRec=()=>p1||(p1=(async()=>{L=await (await fetch("modelos/letras.json")).json();
  const m=re=>{const v=new Uint8Array(L.length);v[0]=1;L.forEach((c,i)=>{if(i&&re.test(c))v[i]=1});return v};
  SET={texto:m(/[\x20-\x7eÀ-ÖØ-öø-ÿ°ºª²³½¼¾Ø]/),num:m(/[0-9.,\-]/),data:m(/[0-9\/.\-]/),cod:m(/[A-Z0-9\-\/. ]/),dig:m(/[0-9]/)};
  rec=await ort.InferenceSession.create(await baixar("modelos/leitor.onnx","leitor"),op)})().catch(e=>{p1=null;throw e}));
const carregarDet=()=>p2||(p2=(async()=>{det=await ort.InferenceSession.create(await baixar("modelos/detector.onnx","detector"),op)})().catch(e=>{p2=null;throw e}));

/* redimensiona (média por área) RGBA -> tensor BGR 48 px de altura */
function tensor(c,fx){const h=48,W0=Math.max(8,Math.round(c.w*h/c.h*fx)),w=Math.min(1600,Math.max(160,Math.ceil(W0/8)*8)),wi=Math.min(w,W0),d=c.d,o=new Float32Array(3*h*w).fill(1);
  for(let y=0;y<h;y++){const y0=y*c.h/h,y1=(y+1)*c.h/h,ya=Math.floor(y0),yb=Math.max(ya+1,Math.ceil(y1));
    for(let x=0;x<wi;x++){const xa=Math.floor(x*c.w/wi),xb=Math.max(xa+1,Math.ceil((x+1)*c.w/wi));let r=0,g=0,b=0,n=0;
      if(c.h>h){for(let j=ya;j<yb&&j<c.h;j++)for(let i=xa;i<xb&&i<c.w;i++){const k=(j*c.w+i)*4;r+=d[k];g+=d[k+1];b+=d[k+2];n++}}
      else{ // ampliar: bilinear
        const sx=Math.min(c.w-1.001,Math.max(0,(x+.5)*c.w/wi-.5)),sy=Math.min(c.h-1.001,Math.max(0,(y+.5)*c.h/h-.5)),i=sx|0,j=sy|0,u=sx-i,v=sy-j;
        for(const [ii,jj,p] of [[i,j,(1-u)*(1-v)],[i+1,j,u*(1-v)],[i,j+1,(1-u)*v],[i+1,j+1,u*v]]){const k=(Math.min(c.h-1,jj)*c.w+Math.min(c.w-1,ii))*4;r+=d[k]*p;g+=d[k+1]*p;b+=d[k+2]*p}n=1}
      const k=y*w+x;o[k]=b/n/127.5-1;o[h*w+k]=g/n/127.5-1;o[2*h*w+k]=r/n/127.5-1}}
  return new ort.Tensor("float32",o,[1,3,h,w])}
function decodar(D,T,C,set){let ant=-1,s="",sm=0,n=0,mn=1;
  for(let t=0;t<T;t++){let b=0,bv=-1,tot=1e-9;const k=t*C;for(let c=0;c<C;c++)if(set[c]){const v=D[k+c];tot+=v;if(v>bv){bv=v;b=c}}
    if(b&&b!==ant){s+=L[b];const p=bv; sm+=p;n++;if(p<mn)mn=p}ant=b}
  return{t:s.trim(),c:n?sm/n:0,m:n?mn:0}}
async function lerUma(c){const vs=[];
  for(const fx of [1,1.25,.85]){const r=await rec.run({[rec.inputNames[0]]:tensor(c,fx)}),o=r[rec.outputNames[0]],[,T,C]=o.dims,v={};for(const k in SET)v[k]=decodar(o.data,T,C,SET[k]);vs.push(v);
    if(fx===1&&v.texto.m>.93&&v.texto.t){for(const k in v)v[k].votos=3;return v}} // leitura muito firme: não precisa repetir
  const out={};for(const k in SET){const w=new Map();vs.forEach(v=>{const x=v[k];w.set(x.t,(w.get(x.t)||0)+x.c+.001)});const t=[...w].sort((a,b)=>b[1]-a[1])[0][0],ig=vs.filter(v=>v[k].t===t);
    out[k]={t,votos:ig.length,c:ig.reduce((s,v)=>s+v[k].c,0)/ig.length,m:ig.reduce((s,v)=>s+v[k].m,0)/ig.length}}
  return out}

async function detectar(im){const s=Math.min(1,960/Math.max(im.w,im.h)),w=Math.max(32,Math.round(im.w*s/32)*32),h=Math.max(32,Math.round(im.h*s/32)*32),o=new Float32Array(3*w*h),M=[.485,.456,.406],S=[.229,.224,.225];
  for(let y=0;y<h;y++){const Y=Math.min(im.h-1,((y+.5)*im.h/h)|0);for(let x=0;x<w;x++){const k=(Y*im.w+Math.min(im.w-1,((x+.5)*im.w/w)|0))*4,i=y*w+x;for(let c=0;c<3;c++)o[c*w*h+i]=(im.d[k+2-c]/255-M[c])/S[c]}}
  const r=await det.run({[det.inputNames[0]]:new ort.Tensor("float32",o,[1,3,h,w])}),p=r[det.outputNames[0]].data,lab=new Uint8Array(w*h),st=[],bx=[];
  for(let i=0;i<w*h;i++){if(p[i]<.2||lab[i])continue;let x0=w,x1=0,y0=h,y1=0,n=0,sm=0;const px=[];st.push(i);lab[i]=1;
    while(st.length){const q=st.pop(),x=q%w,y=(q-x)/w;n++;sm+=p[q];px.push(q);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(const [a,ok] of [[q-1,x>0],[q+1,x<w-1],[q-w,y>0],[q+w,y<h-1]])if(ok&&!lab[a]&&p[a]>=.2){lab[a]=1;st.push(a)}}
    if(n<12||x1-x0<3||y1-y0<3||sm/n<.4)continue;
    // linha inclinada: gira o recorte junto com o texto
    let mx=0,my=0;for(const q of px){mx+=q%w;my+=(q/w)|0}mx/=n;my/=n;let xx=0,yy=0,xy=0;for(const q of px){const a=q%w-mx,b=((q/w)|0)-my;xx+=a*a;yy+=b*b;xy+=a*b}
    let g=.5*Math.atan2(2*xy,xx-yy);if(Math.abs(g)>.6||n<40)g=0;const co=Math.cos(g),se=Math.sin(g);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const q of px){const a=q%w-mx,b=((q/w)|0)-my,u=a*co+b*se,v=b*co-a*se;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v}
    const bw=u1-u0+1,bh=v1-v0+1,e=1.4*(bw*bh)/(2*(bw+bh)),um=(u0+u1)/2,vm=(v0+v1)/2,k=im.w/w;
    bx.push({x:(mx+um*co-vm*se)*k,y:(my+um*se+vm*co)*im.h/h,w:(bw+2*e)*k,h:(bh+2*e)*k,g})}
  // ordem de leitura já descontando a inclinação média
  const gs=bx.filter(b=>b.w>b.h*3).map(b=>b.g).sort((a,b)=>a-b),G=gs.length?gs[gs.length>>1]:0;for(const b of bx){b.Y=b.y*Math.cos(G)-b.x*Math.sin(G);b.X=b.x*Math.cos(G)+b.y*Math.sin(G)-b.w/2}
  bx.sort((a,b)=>a.Y-b.Y);const L=[];for(const b of bx){const u=L[L.length-1];if(u&&Math.abs(u[0].Y-b.Y)<Math.min(u[0].h,b.h)*.5)u.push(b);else L.push([b])}
  return L.flatMap(l=>l.sort((a,b)=>a.X-b.X))}

let fila=Promise.resolve();
self.onmessage=e=>{fila=fila.then(async()=>{const{id,op,cels,img}=e.data;
  try{if(op==="carregar"){await carregarRec();if(e.data.det)await carregarDet();self.postMessage({id,ok:true})}
    else if(op==="ler"){await carregarRec();const out=[];for(let i=0;i<cels.length;i++){out.push(await lerUma(cels[i]));self.postMessage({id,feito:i+1,total:cels.length})}self.postMessage({id,ok:out})}
    else if(op==="detectar"){await carregarDet();self.postMessage({id,ok:await detectar(img)})}}
  catch(err){console.error(err);self.postMessage({id,erro:String(err&&err.message||err)})}})};
