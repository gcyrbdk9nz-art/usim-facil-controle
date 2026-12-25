/* Usim Fácil Controle: leitor ao vivo de código de barras e QR Code. Leitor.abrir({modo,aoLer,aoModo,aoFechar}) ; Leitor.foto(blob) -> [{texto,formato,...}] */
"use strict";
(function(G){
let w=null,seq=0;const esp=new Map();
function decodificar(img,forte,filtro){if(!w){w=new Worker("leitor-worker.js");w.onmessage=e=>{const p=esp.get(e.data.id);esp.delete(e.data.id);if(p){if(e.data.erro)console.warn(e.data.erro);p(e.data.r||[])}};
    w.onerror=e=>{console.error("leitor",e.message);for(const p of esp.values())p([]);esp.clear();w=null}}
  return new Promise(res=>{const id=++seq;esp.set(id,res);w.postMessage({id,img,forte,filtro},[img.data.buffer])})}
const NOMES={QRCode:"QR Code",QRCodeModel2:"QR Code",QRCodeModel1:"QR Code",MicroQRCode:"Micro QR",DataMatrix:"Data Matrix",PDF417:"PDF417",AztecCode:"Aztec",Aztec:"Aztec",Code128:"Code 128",Code39:"Code 39",Code39Std:"Code 39",Code39Ext:"Code 39",Code93:"Code 93",EAN13:"EAN-13",EAN8:"EAN-8",UPCA:"UPC-A",UPCE:"UPC-E",ITF:"ITF",ITF14:"ITF-14",Codabar:"Codabar"};
const nome=f=>NOMES[f]||f;const matriz=f=>/QR|Matrix|PDF417|Aztec/i.test(f),fraco=f=>/^(ITF|Codabar|Code39)/i.test(f);
// ITF não tem conferência: um pedaço do código pode sair como se fosse o código inteiro. Fica só o mais comprido.
const itf=f=>/^ITF/i.test(f);const inteiros=r=>r.filter(x=>!(itf(x.formato)&&r.some(y=>itf(y.formato)&&y.texto.length>x.texto.length&&y.texto.includes(x.texto))));
const limpo=r=>inteiros(r).filter(x=>!(fraco(x.formato)&&x.texto.replace(/\s/g,"").length<6&&/^(ITF|Codabar)/.test(x.formato))).map(x=>({texto:x.texto,formato:nome(x.formato),bruto:x.formato,gs1:x.tipo==="GS1",pos:x.pos}));
function unicos(L){const s=new Set();return L.filter(x=>!s.has(x.texto)&&s.add(x.texto))}
let ctx=null;
function som(ok){if(localStorage.getItem("ufc:som")==="0")return;try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume&&ctx.resume();const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type="square";o.frequency.value=ok?1850:420;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+(ok?.12:.28));o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.3)}catch(e){}
  if(navigator.vibrate)navigator.vibrate(ok?60:[60,60,60])}
const tela=()=>{const c=document.createElement("canvas");return[c,c.getContext("2d",{willReadFrequently:true})]};
// recorta uma área (girada, se pedido) da foto ou do vídeo; código de barras comum só é lido perto da horizontal ou vertical
function recorte([c,x],o,a,esc,giro){const w=Math.max(1,Math.round(a.w*esc)),h=Math.max(1,Math.round(a.h*esc));x.imageSmoothingQuality="high";
  if(!giro){c.width=w;c.height=h;x.drawImage(o,a.x,a.y,a.w,a.h,0,0,w,h)}
  else{const t=giro*Math.PI/180,k=Math.abs(Math.cos(t)),n=Math.abs(Math.sin(t));c.width=Math.round(w*k+h*n);c.height=Math.round(w*n+h*k);x.fillStyle="#888";x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality="high";x.translate(c.width/2,c.height/2);x.rotate(t);x.drawImage(o,a.x,a.y,a.w,a.h,-w/2,-h/2,w,h);x.setTransform(1,0,0,1,0,0)}
  return x.getImageData(0,0,c.width,c.height)}
async function foto(blob){let im;try{im=await createImageBitmap(blob)}catch(e){im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=URL.createObjectURL(blob)})}
  const W=im.width||im.naturalWidth,H=im.height||im.naturalHeight,T=tela(),tudo={x:0,y:0,w:W,h:H},meio={x:W*.2,y:H*.2,w:W*.6,h:H*.6};
  const ler=async(a,lado,giro,filtro)=>limpo(await decodificar(recorte(T,im,a,Math.min(2.5,lado/Math.max(a.w,a.h)),giro),true,filtro));
  for(const lado of [2400,1200,3600]){if(lado>2400&&Math.max(W,H)<=2400)continue;const R=unicos(await ler(tudo,Math.min(lado,Math.max(W,H))));if(R.length)return R}
  // não saiu direto: insiste com tratamentos. Sem dígito de conferência forte, só aceita se duas tentativas concordarem
  const votos=new Map();
  for(const p of [[tudo,2000,0,"nitidez"],[tudo,1800,30],[tudo,1800,-30],[tudo,2000,0,"sombra"],[meio,1600],[meio,1600,0,"nitidez"],[tudo,1400,0,"grao"],[tudo,1800,45],[tudo,1800,30,"nitidez"],[tudo,1800,-30,"nitidez"],[meio,1600,0,"sombra"],[tudo,3000,0,"nitidez"]]){
    const R=unicos(await ler(...p));const bons=R.filter(x=>{if(matriz(x.bruto)||/^(Code128|Code93)/i.test(x.bruto))return true;const n=(votos.get(x.texto)||0)+1;votos.set(x.texto,n);return n>1});if(bons.length)return bons}
  return[]}
async function camera(id){let u=null;for(const v of [...(id?[{deviceId:{exact:id},width:{ideal:1920},height:{ideal:1080}}]:[]),{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},{facingMode:"environment"},true]){try{return await navigator.mediaDevices.getUserMedia({video:v,audio:false})}catch(e){u=e;if(e&&e.name==="NotAllowedError")throw e}}throw u}
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const le=k=>{try{return localStorage.getItem("ufc:cam:"+k)}catch(e){return null}},guarda=(k,v)=>{try{localStorage.setItem("ufc:cam:"+k,v)}catch(e){}};
const QR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/></svg>';
let at=null;
async function abrir(o){
  if(at)return;if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw Object.assign(new Error("sem câmera"),{name:"SemCamera"});
  try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){}
  const el=document.createElement("div");el.className="lei";
  el.innerHTML=`<video playsinline autoplay muted></video><div class="mira"><i></i></div>
   <div class="topo"><span class="gps" id="leiGps">GPS</span><button class="cb" data-a="luz" aria-label="Lanterna" hidden>${QR.replace("<svg ",'<svg width="22" height="22" ')}</button><button class="cb" data-a="lente" hidden>Lente</button><button class="cb" data-a="fim">Concluir</button></div>
   <div class="dica">Aponte para o código de barras ou QR Code</div>
   <div class="base"><button class="cb tfoto" data-a="foto" hidden>Não leu? Tire uma foto</button><div class="zoom" hidden></div><div class="ult" hidden></div>
   <div class="segm" role="group" aria-label="Modo"><button data-m="conferir">Conferir cada uma</button><button data-m="direto">Várias seguidas</button></div></div>`;
  document.body.append(el);document.body.style.overflow="hidden";
  const v=el.querySelector("video"),q=s=>el.querySelector(s);let st=null,tr=null,lentes=[],trocando=false,vivo=true,pausa=false,modo=o.modo||"conferir",luz=false;
  const fechar=()=>{if(!vivo)return;vivo=false;try{st&&st.getTracks().forEach(t=>t.stop())}catch(e){}el.remove();document.body.style.overflow="";at=null;o.aoFechar&&o.aoFechar()};
  at={fechar,pausar:p=>{pausa=p;if(!p){visto.clear();if(v.paused)v.play().catch(()=>{})}},ultima:(t,s,id)=>{const u=q(".ult");u.hidden=false;u.innerHTML="";const a=document.createElement("span"),b=document.createElement("b"),c=document.createElement("small");b.textContent=t;c.textContent=s;a.append(b,c);u.append(a);if(id){const d=document.createElement("button");d.className="cb";d.textContent="Desfazer";d.onclick=()=>{u.hidden=true;o.aoDesfazer(id)};u.append(d)}},gps:(c,t)=>{const g=q("#leiGps");g.className="gps "+c;g.textContent=t}};
  o.aoAbrir&&o.aoAbrir();
  const marca=()=>el.querySelectorAll("[data-m]").forEach(b=>b.classList.toggle("on",b.dataset.m===modo));marca();
  const visto=new Map(); // evita repetir o mesmo código parado na frente da câmera
  el.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.a==="fim")fechar();
    else if(b.dataset.m){modo=b.dataset.m;marca();o.aoModo&&o.aoModo(modo)}
    else if(b.dataset.a==="foto"){fechar();o.aoFoto&&o.aoFoto()}
    else if(b.dataset.a==="lente")trocar()
    else if(b.dataset.a==="luz"){luz=!luz;try{await tr.applyConstraints({advanced:[{torch:luz}]});b.classList.toggle("on",luz)}catch(x){luz=!luz}}
    else if(b.dataset.z){try{await tr.applyConstraints({advanced:[{zoom:+b.dataset.z}]});guarda("zoom",b.dataset.z);el.querySelectorAll("[data-z]").forEach(x=>x.classList.toggle("on",x===b))}catch(x){}}});
  async function ligar(id){st=await camera(id);if(!vivo){st.getTracks().forEach(t=>t.stop());return}
    tr=st.getVideoTracks()[0];v.srcObject=st;try{await v.play()}catch(e){}
    const cap=tr.getCapabilities?tr.getCapabilities():{};luz=false;q("[data-a=luz]").classList.remove("on");
    try{if(cap.focusMode&&cap.focusMode.includes("continuous"))await tr.applyConstraints({advanced:[{focusMode:"continuous"}]})}catch(e){}
    q("[data-a=luz]").hidden=!cap.torch;const z=q(".zoom");z.hidden=true;
    if(cap.zoom&&cap.zoom.max>=2){ // o iPhone não foca muito de perto: com 2x a etiqueta fica grande sem precisar encostar
      const N=[1,2,3].filter(n=>n>=cap.zoom.min&&n<=cap.zoom.max),g=+le("zoom"),ini=N.includes(g)?g:(IOS?2:1);z.hidden=false;z.innerHTML=N.map(n=>`<button data-z="${n}">${n}×</button>`).join("");
      try{if(ini!==1)await tr.applyConstraints({advanced:[{zoom:ini}]});z.querySelectorAll("button").forEach(b=>b.classList.toggle("on",+b.dataset.z===ini))}catch(e){}}
    try{const D=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput"&&d.deviceId&&!/front|frontal|frente|selfie|facetime|user/i.test(d.label));lentes=D;q("[data-a=lente]").hidden=D.length<2}catch(e){}}
  async function trocar(){if(trocando||lentes.length<2)return;trocando=true;const cur=tr.getSettings().deviceId,i=lentes.findIndex(d=>d.deviceId===cur),n=lentes[(i+1)%lentes.length];
    try{st.getTracks().forEach(t=>t.stop());await ligar(n.deviceId);guarda("lente",n.deviceId);dica(`Lente: ${n.label||"outra câmera"}`)}catch(e){console.warn(e);try{await ligar()}catch(x){}}trocando=false;desde=Date.now()}
  let desde=Date.now(),fixa=0;const dica=(t,ms=2500)=>{q(".dica").textContent=t;fixa=Date.now()+ms};
  try{await ligar(le("lente"))}catch(e){fechar();throw e}
  if(!vivo)return;desde=Date.now();
  const T=tela(),[F,fx]=tela();let n=0,insiste=null;const conta=new Map();
  // cada quadro tenta de um jeito; as formas diretas se repetem mais porque resolvem a maioria
  const JEITOS=[["mira",1400],["tudo",2000],["mira",1400,0,"nitidez"],["mira",1400,30],["mira",1400],["centro",1350,0,"nitidez"],["mira",1400,-30],["mira",1400,0,"sombra"],["tudo",1280],["mira",1000,0,"grao"]];
  const quadro=()=>{ // parte do vídeo que aparece dentro da mira
    const W=v.videoWidth,H=v.videoHeight,r=v.getBoundingClientRect(),m=q(".mira").getBoundingClientRect(),k=Math.max(r.width/W,r.height/H),ox=(W-r.width/k)/2,oy=(H-r.height/k)/2;
    return{x:Math.max(0,ox+m.left/k),y:Math.max(0,oy+m.top/k),w:Math.min(W,m.width/k),h:Math.min(H,m.height/k)}};
  while(vivo){
    if(pausa||trocando||!v.videoWidth||v.readyState<2){await new Promise(r=>setTimeout(r,80));continue}
    const VW=v.videoWidth,VH=v.videoHeight,m=quadro(),mg=m.h*.12,j=insiste||JEITOS[n++%JEITOS.length];insiste=null;
    const x0=Math.max(0,m.x-10),y0=Math.max(0,m.y-mg),A=j[0]==="tudo"?{x:0,y:0,w:VW,h:VH}:j[0]==="mira"?{x:x0,y:y0,w:Math.min(VW-x0,m.w+20),h:Math.min(VH-y0,m.h+2*mg)}:{x:m.x+m.w*.2,y:m.y+m.h*.2,w:m.w*.6,h:m.h*.6};
    // guarda o quadro inteiro do mesmo instante: a foto é sempre a da etiqueta que foi lida
    const s=Math.min(1,1600/Math.max(v.videoWidth,v.videoHeight)),fw=Math.round(v.videoWidth*s),fh=Math.round(v.videoHeight*s);if(F.width!==fw||F.height!==fh){F.width=fw;F.height=fh}fx.drawImage(v,0,0,fw,fh);
    const img=recorte(T,v,A,Math.min(j[0]==="centro"?2.5:1,j[1]/Math.max(A.w,A.h)),j[2]),iw=img.width,ih=img.height;let L=limpo(await decodificar(img,j[0]==="tudo",j[3]));if(!vivo)break;if(pausa){desde=Date.now();continue}
    const ag=Date.now();if(L.length)desde=ag;const espera=ag-desde;q(".tfoto").hidden=espera<6000||!o.aoFoto;
    if(ag>fixa)q(".dica").textContent=espera<3500?"Aponte para o código de barras ou QR Code":espera<8000?"Afaste uns 20 cm e segure firme":q("[data-a=luz]").hidden?"Procure mais luz e evite reflexo":"Tente a lanterna ou incline para fugir do reflexo";
for(const [t,z] of visto)if(ag-z>2200)visto.delete(t);
    // o mais perto do centro primeiro
    const cen=p=>p?Math.hypot((p.topLeft.x+p.bottomRight.x)/2-iw/2,(p.topLeft.y+p.bottomRight.y)/2-ih/2):0;L.sort((p,r)=>cen(p.pos)-cen(r.pos));
    for(const l of L)if(visto.has(l.texto))visto.set(l.texto,ag);
    const novo=L.find(l=>!visto.has(l.texto));
    if(novo){const k=novo.bruto+novo.texto,h=conta.get(k)||{n:0,t:ag};if(ag-h.t>1500)h.n=0;h.n++;h.t=ag;conta.set(k,h);
      // leituras que se contradizem no mesmo instante pedem mais confirmações
      const rival=[...conta].some(([z,y])=>z!==k&&ag-y.t<1500&&z.startsWith(novo.bruto)),maior=itf(novo.bruto)&&[...conta].some(([z,y])=>z!==k&&ag-y.t<3000&&z.length>k.length&&z.includes(novo.texto));
      const prec=(matriz(novo.bruto)?1:fraco(novo.bruto)?3:2)+(rival?2:0);if(maior)h.n=0;else if(h.n<prec&&h.n<4)insiste=j;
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
