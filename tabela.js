/* Usim Fácil Controle: acha as linhas e colunas de uma tabela fotografada e recorta as células. Sem internet, sem bibliotecas.
   Tabela.achar(canvas) -> {lin:[{a,b}], col:[{a,b}], W, H}  linha: y=a+b*x ; coluna: x=a+b*y (em pixels do canvas) */
"use strict";
(function(G){
const LADO=1500;
function cinza(cv){const s=Math.min(1,LADO/Math.max(cv.width,cv.height)),w=Math.round(cv.width*s),h=Math.round(cv.height*s),c=document.createElement("canvas");c.width=w;c.height=h;
  const x=c.getContext("2d",{willReadFrequently:true});x.imageSmoothingQuality="high";x.drawImage(cv,0,0,w,h);const d=x.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);
  for(let i=0,j=0;j<g.length;i+=4,j++)g[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8;return{g,w,h,s}}
function tinta(o,r,k){const{g,w,h}=o,I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}
  const m=new Uint8Array(w*h);for(let y=0;y<h;y++){const a=Math.max(0,y-r),b=Math.min(h,y+r+1);for(let x=0;x<w;x++){const c=Math.max(0,x-r),d=Math.min(w,x+r+1);
    const md=(I[b*(w+1)+d]-I[a*(w+1)+d]-I[b*(w+1)+c]+I[a*(w+1)+c])/((b-a)*(d-c));m[y*w+x]=g[y*w+x]<md-k?1:0}}return m}
/* trechos longos e retos numa direção (aceita pequena inclinação e falhas) */
function longos(m,w,h,min,vert){const o=new Uint8Array(w*h),A=vert?w:h,B=vert?h:w,at=vert?(a,b)=>b*w+a:(a,b)=>a*w+b;
  for(let a=1;a<A-1;a++){let ini=-1,falha=0,ult=-1;for(let b=0;b<=B;b++){const v=b<B&&(m[at(a,b)]||m[at(a-1,b)]||m[at(a+1,b)]);
      if(v){if(ini<0)ini=b;ult=b;falha=0}else if(ini>=0&&(++falha>4||b===B)){if(ult-ini>=min)for(let q=ini;q<=ult;q++)if(m[at(a,q)])o[at(a,q)]=1;ini=-1;falha=0}}}
  return o}
function retas(o,w,h,vert){const A=vert?w:h,B=vert?h:w,at=vert?(a,b)=>b*w+a:(a,b)=>a*w+b,px=[];let b0=B,b1=0;
  for(let a=0;a<A;a++)for(let b=0;b<B;b++)if(o[at(a,b)])px.push(a,b);
  if(px.length<200)return[];
  const bs=[];for(let i=1;i<px.length;i+=2)bs.push(px[i]);bs.sort((x,y)=>x-y);b0=bs[(bs.length*.01)|0];b1=bs[(bs.length*.99)|0];const ext=Math.max(20,b1-b0),mid=(b0+b1)/2;
  // melhor inclinação geral
  let bi=0,bv=-1;const passo=px.length>240000?6:2;for(let s=-.05;s<=.0501;s+=.0025){const p=new Float32Array(A+200);for(let i=0;i<px.length;i+=passo){p[Math.round(px[i]-s*(px[i+1]-mid))+100]++}let v=0;for(const q of p)v+=q*q;if(v>bv){bv=v;bi=s}}
  const p=new Float32Array(A+200);for(let i=0;i<px.length;i+=2){const q=Math.round(px[i]-bi*(px[i+1]-mid))+100;p[q-1]+=.5;p[q]++;p[q+1]+=.5;p[q-2]+=.25;p[q+2]+=.25}
  const pic=[];for(let a=3;a<A+197;a++){if(p[a]<ext*.3)continue;let mx=true;for(let k=-7;k<=7;k++)if(p[a+k]>p[a]||(p[a+k]===p[a]&&k<0)){mx=false;break}if(mx)pic.push(a-100)}
  // ajuste fino de cada reta
  const out=[];for(const a0 of pic){let a=a0-bi*mid,b=bi;for(let it=0;it<3;it++){const lim=it?5:9;let n=0,sx=0,sy=0,xx=0,xy=0,cob=new Set();
      for(let i=0;i<px.length;i+=2){const e=px[i]-(a+b*px[i+1]);if(e>lim||e<-lim)continue;const X=px[i+1],Y=px[i];n++;sx+=X;sy+=Y;xx+=X*X;xy+=X*Y;cob.add((X/8)|0)}
      const d=n*xx-sx*sx;if(n<20||!d)break;b=(n*xy-sx*sy)/d;a=(sy-b*sx)/n;if(it===2&&cob.size*8>=ext*.45&&Math.abs(b)<.08)out.push({a,b,m:a+b*mid,cob:cob.size*8/ext})}}
  out.sort((x,y)=>x.m-y.m);const fim=[];for(const r of out){const u=fim[fim.length-1];if(u&&r.m-u.m<9){if(r.cob>u.cob)fim[fim.length-1]=r}else fim.push(r)}
  return fim}
function achar(cv){const o=cinza(cv),{w,h,s}=o,m=tinta(o,12,10),H=longos(m,w,h,w/16,false),V=longos(m,w,h,h/22,true);
  const f=(L)=>L.map(r=>({a:r.a/s,b:r.b,m:r.m/s}));let lin=f(retas(H,w,h,false)),col=f(retas(V,w,h,true));
  // borda do papel, título ou rodapé: a faixa de fora só vale se as colunas (ou linhas) também passam por ela
  const viz=(M,x,y)=>{x=Math.round(x*s);y=Math.round(y*s);for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<w&&Y<h&&M[Y*w+X])return 1}return 0};
  const faixa=(M,r1,r2,cruzam,hor)=>{let n=0;for(const c of cruzam){const p=hor?cruz(r1,c):cruz(c,r1),q=hor?cruz(r2,c):cruz(c,r2);let k=0;for(let i=1;i<20;i++)k+=viz(M,p.x+(q.x-p.x)*i/20,p.y+(q.y-p.y)*i/20);if(k>=13)n++}return n/Math.max(1,cruzam.length)};
  for(let volta=0;volta<2;volta++){
    while(lin.length>2&&col.length>2&&faixa(V,lin[0],lin[1],col,true)<.6)lin.shift();
    while(lin.length>2&&col.length>2&&faixa(V,lin[lin.length-2],lin[lin.length-1],col,true)<.6)lin.pop();
    while(col.length>2&&lin.length>2&&faixa(H,col[0],col[1],lin,false)<.6)col.shift();
    while(col.length>2&&lin.length>2&&faixa(H,col[col.length-2],col[col.length-1],lin,false)<.6)col.pop()}
  return{lin,col,W:cv.width,H:cv.height}}
const cruz=(l,c)=>{const y=(l.a+l.b*c.a)/(1-l.b*c.b);return{x:c.a+c.b*y,y}};
/* células recortadas do canvas; vazia=true quando não há escrita */
function celulas(cv,g){const o=cinza(cv),{w,h,s}=o,m=tinta(o,14,14),x0=cv.getContext("2d",{willReadFrequently:true}),R=[];
  const lv=Math.max(2,Math.round(3*s+1));
  for(let r=0;r+1<g.lin.length;r++){const L=[];for(let c=0;c+1<g.col.length;c++){
      const a=cruz(g.lin[r],g.col[c]),b=cruz(g.lin[r],g.col[c+1]),d=cruz(g.lin[r+1],g.col[c]),e=cruz(g.lin[r+1],g.col[c+1]);
      const X0=Math.min(a.x,d.x),X1=Math.max(b.x,e.x),Y0=Math.min(a.y,b.y),Y1=Math.max(d.y,e.y),bw=X1-X0,bh=Y1-Y0;
      const box={x:X0,y:Y0,w:bw,h:bh};if(bw<8||bh<8){L.push({box,vazia:true});continue}
      // tinta dentro da célula, sem as linhas da grade
      const sx0=Math.max(0,Math.round(X0*s)),sx1=Math.min(w,Math.round(X1*s)),sy0=Math.max(0,Math.round(Y0*s)),sy1=Math.min(h,Math.round(Y1*s)),W=sx1-sx0,Hh=sy1-sy0,q=new Uint8Array(W*Hh);
      const la=(r_,x,y)=>Math.abs(y/s-(r_.a+r_.b*x/s))*s,ca=(c_,x,y)=>Math.abs(x/s-(c_.a+c_.b*y/s))*s;
      for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const X=x+sx0,Y=y+sy0;if(m[Y*w+X]&&la(g.lin[r],X,Y)>lv&&la(g.lin[r+1],X,Y)>lv&&ca(g.col[c],X,Y)>lv&&ca(g.col[c+1],X,Y)>lv)q[y*W+x]=1}
      // componentes: descarta sujeira e pedaços de linha/vizinho grudados na borda
      const v=new Uint8Array(W*Hh),st=[];let bx=[W,Hh,0,0],tot=0;
      for(let i=0;i<q.length;i++){if(!q[i]||v[i])continue;st.push(i);v[i]=1;let n=0,ax=W,ay=Hh,ex=0,ey=0;const comp=[];
        while(st.length){const p=st.pop(),x=p%W,y=(p-x)/W;n++;comp.push(p);if(x<ax)ax=x;if(x>ex)ex=x;if(y<ay)ay=y;if(y>ey)ey=y;
          for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=W||Y>=Hh)continue;const k=Y*W+X;if(q[k]&&!v[k]){v[k]=1;st.push(k)}}}
        const cw=ex-ax+1,ch=ey-ay+1,bord=lv+2,topo=ey<Hh*.17,base=ay>Hh*.86,esq=ex<Math.min(bord+3,W*.05),dir=ax>W-Math.min(bord+3,W*.05)-1;
        if(n<4||(n<9&&cw<4&&ch<4&&!(n>=5))||topo||base||esq||dir||(cw>W*.8&&ch<4))continue;
        tot+=n;if(ax<bx[0])bx[0]=ax;if(ay<bx[1])bx[1]=ay;if(ex>bx[2])bx[2]=ex;if(ey>bx[3])bx[3]=ey}
      if(tot<Math.max(10,W*Hh*.0012)||bx[3]-bx[1]<Hh*.1&&tot<30){L.push({box,vazia:true});continue}
      const pad=Math.max(3,Hh*.07);let rx=Math.max(X0+(lv+1)/s,(sx0+bx[0]-pad*1.6)/s),ry=Math.max(Y0+(lv+1)/s,(sy0+bx[1]-pad)/s),fx=Math.min(X1-(lv+1)/s,(sx0+bx[2]+1+pad*1.6)/s),fy=Math.min(Y1-(lv+1)/s,(sy0+bx[3]+1+pad)/s);
      // escrita muito baixinha (traço, vírgula): não ampliar demais
      const mh=bh*.42;if(fy-ry<mh){const k=(mh-(fy-ry))/2;ry=Math.max(Y0,ry-k);fy=Math.min(Y1,fy+k)}
      L.push({box,rec:{x:rx,y:ry,w:fx-rx,h:fy-ry},vazia:false})}
    R.push(L)}
  return R}
/* recorte com borda branca, pronto para o leitor */
function recorte(cv,r){const p=Math.round(r.h*.12)+2,c=document.createElement("canvas");c.width=Math.max(4,Math.round(r.w)+2*p);c.height=Math.max(4,Math.round(r.h)+2*p);const x=c.getContext("2d",{willReadFrequently:true});x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
  x.drawImage(cv,Math.round(r.x),Math.round(r.y),Math.round(r.w),Math.round(r.h),p,p,Math.round(r.w),Math.round(r.h));return x.getImageData(0,0,c.width,c.height)}
G.Tabela={achar,celulas,recorte,cruz};
})(window);
