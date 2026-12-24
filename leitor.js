/* Usim Fácil Controle: leitor ao vivo de código de barras e QR Code. Leitor.abrir({modo,aoLer,aoModo,aoFechar}) ; Leitor.foto(blob) -> [{texto,formato,...}] */
"use strict";
(function(G){
let w=null,seq=0;const esp=new Map();
function decodificar(img,forte){if(!w){w=new Worker("leitor-worker.js");w.onmessage=e=>{const p=esp.get(e.data.id);esp.delete(e.data.id);if(p){if(e.data.erro)console.warn(e.data.erro);p(e.data.r||[])}};
    w.onerror=e=>{console.error("leitor",e.message);for(const p of esp.values())p([]);esp.clear();w=null}}
  return new Promise(res=>{const id=++seq;esp.set(id,res);w.postMessage({id,img,forte},[img.data.buffer])})}
const NOMES={QRCode:"QR Code",QRCodeModel2:"QR Code",QRCodeModel1:"QR Code",MicroQRCode:"Micro QR",DataMatrix:"Data Matrix",PDF417:"PDF417",AztecCode:"Aztec",Aztec:"Aztec",Code128:"Code 128",Code39:"Code 39",Code39Std:"Code 39",Code39Ext:"Code 39",Code93:"Code 93",EAN13:"EAN-13",EAN8:"EAN-8",UPCA:"UPC-A",UPCE:"UPC-E",ITF:"ITF",ITF14:"ITF-14",Codabar:"Codabar"};
const nome=f=>NOMES[f]||f;const matriz=f=>/QR|Matrix|PDF417|Aztec/i.test(f),fraco=f=>/^(ITF|Codabar|Code39)/i.test(f);
const limpo=r=>r.filter(x=>!(fraco(x.formato)&&x.texto.replace(/\s/g,"").length<6&&/^(ITF|Codabar)/.test(x.formato))).map(x=>({texto:x.texto,formato:nome(x.formato),bruto:x.formato,gs1:x.tipo==="GS1",pos:x.pos}));
function unicos(L){const s=new Set();return L.filter(x=>!s.has(x.texto)&&s.add(x.texto))}
let ctx=null;
function som(ok){if(localStorage.getItem("ufc:som")==="0")return;try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume&&ctx.resume();const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type="square";o.frequency.value=ok?1850:420;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+(ok?.12:.28));o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.3)}catch(e){}
  if(navigator.vibrate)navigator.vibrate(ok?60:[60,60,60])}
async function foto(blob){let im;try{im=await createImageBitmap(blob)}catch(e){im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=URL.createObjectURL(blob)})}
  const W=im.width||im.naturalWidth,H=im.height||im.naturalHeight;let R=[];
  for(const lado of [2400,1200,3600]){const s=Math.min(1,lado/Math.max(W,H)),c=document.createElement("canvas");c.width=Math.round(W*s);c.height=Math.round(H*s);const x=c.getContext("2d",{willReadFrequently:true});x.imageSmoothingQuality="high";x.drawImage(im,0,0,c.width,c.height);
    R=unicos(limpo(await decodificar(x.getImageData(0,0,c.width,c.height),true)));if(R.length)break}
  return R}
async function camera(){let u=null;for(const v of [{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},{facingMode:"environment"},true]){try{return await navigator.mediaDevices.getUserMedia({video:v,audio:false})}catch(e){u=e;if(e&&e.name==="NotAllowedError")throw e}}throw u}
const QR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/></svg>';
let at=null;
async function abrir(o){
  if(at)return;if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error("sem câmera"),{name:"SemCamera"});
  try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}
  const el=document.createElement("div");el.className="lei";
  el.innerHTML=`<video playsinline autoplay muted></video><div class="mira"><i></i></div>
   <div class="topo"><span class="gps" id="leiGps">GPS</span><button class="cb" data-a="luz" aria-label="Lanterna" hidden>${QR.replace("<svg ",'<svg width="22" height="22" ')}</button><button class="cb" data-a="fim">Concluir</button></div>
   <div class="dica">Aponte para o código de barras ou QR Code</div>
   <div class="base"><div class="zoom" hidden></div><div class="ult" hidden></div>
   <div class="segm" role="group" aria-label="Modo"><button data-m="conferir">Conferir cada uma</button><button data-m="direto">Várias seguidas</button></div></div>`;
  document.body.append(el);document.body.style.overflow="hidden";
  const v=el.querySelector("video"),q=s=>el.querySelector(s);let st=null,tr=null,vivo=true,pausa=false,modo=o.modo||"conferir",luz=false;
  const fechar=()=>{if(!vivo)return;vivo=false;try{st&&st.getTracks().forEach(t=>t.stop())}catch(e){}el.remove();document.body.style.overflow="";at=null;o.aoFechar&&o.aoFechar()};
  at={fechar,pausar:p=>{pausa=p;if(!p){visto.clear();if(v.paused)v.play().catch(()=>{})}},ultima:(t,s,id)=>{const u=q(".ult");u.hidden=false;u.innerHTML="";const a=document.createElement("span"),b=document.createElement("b"),c=document.createElement("small");b.textContent=t;c.textContent=s;a.append(b,c);u.append(a);if(id){const d=document.createElement("button");d.className="cb";d.textContent="Desfazer";d.onclick=()=>{u.hidden=true;o.aoDesfazer(id)};u.append(d)}},gps:(c,t)=>{const g=q("#leiGps");g.className="gps "+c;g.textContent=t}};
  o.aoAbrir&&o.aoAbrir();
  const marca=()=>el.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===modo));marca();
  const visto=new Map(); // evita repetir o mesmo código parado na frente da câmera
  el.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.a==="fim")fechar();
    else if(b.dataset.m){modo=b.dataset.m;marca();o.aoModo&&o.aoModo(modo)}
    else if(b.dataset.a==="luz"){luz=!luz;try{await tr.applyConstraints({advanced:[{torch:luz}]});b.classList.toggle("on",luz)}catch(x){luz=!luz}}
    else if(b.dataset.z){try{await tr.applyConstraints({advanced:[{zoom:+b.dataset.z}]});el.querySelectorAll("[data-z]").forEach(x=>x.classList.toggle("on",x===b))}catch(x){}}});
  try{st=await camera()}catch(e){fechar();throw e}
  if(!vivo){st.getTracks().forEach(t=>t.stop());return}
  tr=st.getVideoTracks()[0];v.srcObject=st;try{await v.play()}catch(e){}
  const cap=tr.getCapabilities?tr.getCapabilities():{};
  try{if(cap.focusMode&&cap.focusMode.includes("continuous"))await tr.applyConstraints({advanced:[{focusMode:"continuous"}]})}catch(e){}
  if(cap.torch)q("[data-a=luz]").hidden=false;
  if(cap.zoom&&cap.zoom.max>=2){const z=q(".zoom");z.hidden=false;z.innerHTML=[1,2,3].filter(n=>n>=cap.zoom.min&&n<=cap.zoom.max).map((n,i)=>`<button data-z="${n}" class="${i?"":"on"}">${n}×</button>`).join("")}
  const c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});const F=document.createElement("canvas"),fx=F.getContext("2d",{willReadFrequently:true});let n=0;const conta=new Map();
  const quadro=()=>{ // parte do vídeo que aparece dentro da mira
    const W=v.videoWidth,H=v.videoHeight,r=v.getBoundingClientRect(),m=q(".mira").getBoundingClientRect(),k=Math.max(r.width/W,r.height/H),ox=(W-r.width/k)/2,oy=(H-r.height/k)/2;
    return{x:Math.max(0,ox+m.left/k),y:Math.max(0,oy+m.top/k),w:Math.min(W,m.width/k),h:Math.min(H,m.height/k)}};
  const pegar=(a,max)=>{const s=Math.min(1,max/Math.max(a.w,a.h));c.width=Math.max(1,Math.round(a.w*s));c.height=Math.max(1,Math.round(a.h*s));x.drawImage(v,a.x,a.y,a.w,a.h,0,0,c.width,c.height);return x.getImageData(0,0,c.width,c.height)};
  while(vivo){
    if(pausa||!v.videoWidth||v.readyState<2){await new Promise(r=>setTimeout(r,80));continue}
    n++;const a=quadro(),mg=a.h*.12,A=n%3===0?{x:0,y:0,w:v.videoWidth,h:v.videoHeight}:{x:Math.max(0,a.x-10),y:Math.max(0,a.y-mg),w:Math.min(v.videoWidth-Math.max(0,a.x-10),a.w+20),h:Math.min(v.videoHeight-Math.max(0,a.y-mg),a.h+2*mg)};
    // guarda o quadro inteiro do mesmo instante: a foto é sempre a da etiqueta que foi lida
    const s=Math.min(1,1600/Math.max(v.videoWidth,v.videoHeight)),fw=Math.round(v.videoWidth*s),fh=Math.round(v.videoHeight*s);if(F.width!==fw||F.height!==fh){F.width=fw;F.height=fh}fx.drawImage(v,0,0,fw,fh);
    const img=pegar(A,n%3===0?1280:1400),iw=img.width,ih=img.height;let L=limpo(await decodificar(img,n%7===0));if(!vivo)break;if(pausa)continue;
    const ag=Date.now();for(const [t,z] of visto)if(ag-z>2200)visto.delete(t);
    // o mais perto do centro primeiro
    const cen=p=>p?Math.hypot((p.topLeft.x+p.bottomRight.x)/2-iw/2,(p.topLeft.y+p.bottomRight.y)/2-ih/2):0;L.sort((p,r)=>cen(p.pos)-cen(r.pos));
    for(const l of L)if(visto.has(l.texto))visto.set(l.texto,ag);
    const novo=L.find(l=>!visto.has(l.texto));
    if(novo){const k=novo.bruto+novo.texto,h=conta.get(k)||{n:0,t:ag};if(ag-h.t>1500)h.n=0;h.n++;h.t=ag;conta.set(k,h);
      const prec=matriz(novo.bruto)?1:fraco(novo.bruto)?3:2;
      if(h.n>=prec){conta.clear();
        
        const outros=unicos(limpo(await decodificar(fx.getImageData(0,0,F.width,F.height),true))).filter(z=>z.texto!==novo.texto&&!fraco(z.bruto));
        for(const z of [novo,...outros])visto.set(z.texto,Date.now());
        el.classList.add("achou");setTimeout(()=>el.classList.remove("achou"),380);
        const blob=await new Promise(r=>F.toBlob(r,"image/jpeg",.82));
        try{await o.aoLer({...novo,outros,foto:blob,modo})}catch(e){console.error(e)}
        for(const [t] of visto)visto.set(t,Date.now())}}
    await new Promise(r=>setTimeout(r,30))}
}
G.Leitor={abrir,foto,som,aberto:()=>!!at,fechar:()=>at&&at.fechar(),pausar:p=>at&&at.pausar(p),ultima:(...a)=>at&&at.ultima(...a),gps:(...a)=>at&&at.gps(...a)};
})(window);
