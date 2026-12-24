/* Lê os códigos de barras e QR fora da tela principal, para a câmera não travar. */
"use strict";
importScripts("vendor/zxing-reader.js");
ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith(".wasm")?new URL("vendor/zxing_reader.wasm",self.location.href).href:pre+p}});
const FORM=["QRCode","DataMatrix","PDF417","Aztec","Code128","Code39","Code93","Codabar","ITF","EANUPC","DataBar"];
self.onmessage=async e=>{const{id,img,forte}=e.data;
  try{const r=await ZXingWASM.readBarcodes(img,{formats:FORM,tryHarder:true,tryRotate:true,tryInvert:!!forte,tryDownscale:true,maxNumberOfSymbols:forte?12:4,textMode:"Plain"});
    self.postMessage({id,r:r.filter(x=>x.isValid!==false&&!x.error&&x.text).map(x=>({texto:x.text,formato:x.format,tipo:x.contentType,simb:x.symbologyIdentifier,pos:x.position}))})}
  catch(err){self.postMessage({id,erro:String(err&&err.message||err),r:[]})}};
