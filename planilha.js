/* Usim Fácil Controle: gera .xlsx e .zip no próprio aparelho, sem internet e sem bibliotecas. */
"use strict";
(function(G){
const enc=new TextEncoder(),pad=(n,k=2)=>String(n).padStart(k,"0");
/* ---------- ZIP (sem compressão; JPEG já é comprimido) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){
  const d=new Date(),time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),date=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  const parts=[],central=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data,crc=crc32(data),sz=data.length;
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(10,time,true);h.setUint16(12,date,true);
    h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);parts.push(new Uint8Array(h.buffer),nm,data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(12,time,true);c.setUint16(14,date,true);
    c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);central.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+sz}
  const cd=central.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cd,true);e.setUint32(16,off,true);
  const all=[...parts,...central,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let p=0;for(const x of all){out.set(x,p);p+=x.length}return out}

/* ---------- Utilidades ---------- */
const xesc=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const col=i=>{let s="";i++;while(i){const r=(i-1)%26;s=String.fromCharCode(65+r)+s;i=Math.floor((i-1)/26)}return s};
const serialTs=ts=>{const d=new Date(ts);return (Date.UTC(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds())-Date.UTC(1899,11,30))/86400000};
const serialIso=iso=>{const m=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?(Date.UTC(+m[1],+m[2]-1,+m[3])-Date.UTC(1899,11,30))/86400000:null};
/* estilos: índice do cellXfs */
const S={txt:0,data:1,hora:2,head:3,titulo:4,nota:5,num:6,dec:7,coord:8,rot:9,duv:10,duvNum:11,duvData:12,link:13};
const xf=(n,f,fi,b,al)=>`<xf numFmtId="${n}" fontId="${f}" fillId="${fi}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al}/></xf>`;
const fil=c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`;
const fon=(x,sz,c)=>`<font>${x}<sz val="${sz}"/>${c?`<color rgb="FF${c}"/>`:""}<name val="Arial"/><family val="2"/></font>`;
const lado=t=>`<${t} style="thin"><color rgb="FFD3DAE3"/></${t}>`;
const STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="hh:mm:ss"/><numFmt numFmtId="166" formatCode="0.000000"/></numFmts><fonts count="6">${fon("",10)}${fon("<b/>",10,"FFFFFF")}${fon("<b/>",16,"0B4F8A")}${fon("<i/>",9,"666666")}${fon("<b/>",10)}${fon("<u/>",10,"0563C1")}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fil("0B4F8A")}${fil("EAF2FA")}${fil("FFF2B3")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left","right","top","bottom"].map(lado).join("")}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">${[
xf(0,0,0,1,'vertical="top" wrapText="1"'),xf(164,0,0,1,'horizontal="center" vertical="top"'),xf(165,0,0,1,'horizontal="center" vertical="top"'),xf(0,1,2,1,'horizontal="center" vertical="center" wrapText="1"'),xf(0,2,0,0,'vertical="center"'),xf(0,3,0,0,'vertical="top"'),xf(0,0,0,1,'horizontal="right" vertical="top"'),xf(4,0,0,1,'horizontal="right" vertical="top"'),xf(166,0,0,1,'horizontal="center" vertical="top"'),xf(0,4,3,1,'vertical="top" wrapText="1"'),xf(0,0,4,1,'vertical="top" wrapText="1"'),xf(0,0,4,1,'horizontal="right" vertical="top"'),xf(164,0,4,1,'horizontal="center" vertical="top"'),xf(0,5,0,1,'vertical="top"')].join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0"/></styleSheet>`;

/* Célula: valor simples ou {v,s,t:"d"(serial data)|"n"} */
class Aba{
  constructor(nome,larg){this.nome=nome;this.larg=larg;this.rows=[];this.merges=[];this.freeze=0;this.filtro=null}
  linha(cells,alt){this.rows.push({cells,alt});return this.rows.length}
  vazia(){this.rows.push({cells:[]})}
  tabela(cab,linhas){this.linha(cab.map(h=>({v:h,s:S.head})),30);this.freeze=1;for(const l of linhas)this.linha(l);
    this.filtro=`A1:${col(cab.length-1)}${Math.max(2,linhas.length+1)}`}
  xml(){let sd="";
    this.rows.forEach((r,k)=>{const n=k+1;let cs="";
      r.cells.forEach((c,i)=>{if(c==null||c==="")return;if(typeof c!=="object")c={v:c};const ref=col(i)+n;
        if(c.v===""||c.v==null)return;
        if(typeof c.v==="number"&&isFinite(c.v)){cs+=`<c r="${ref}" s="${c.s??S.num}"><v>${c.v}</v></c>`;return}
        cs+=`<c r="${ref}" t="inlineStr" s="${c.s??S.txt}"><is><t xml:space="preserve">${xesc(c.v)}</t></is></c>`});
      sd+=`<row r="${n}"${r.alt?` ht="${r.alt}" customHeight="1"`:""}>${cs}</row>`});
    const cols=this.larg.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
    const pane=this.freeze?`<pane ySplit="${this.freeze}" topLeftCell="A${this.freeze+1}" activePane="bottomLeft" state="frozen"/>`:"";
    const af=this.filtro?`<autoFilter ref="${this.filtro}"/>`:"";
    const merges=this.merges.length?`<mergeCells count="${this.merges.length}">${this.merges.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>`:"";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="14"/><cols>${cols}</cols><sheetData>${sd}</sheetData>${af}${merges}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>`}
}
function pacote(abas,titulo,autor){
  const NS='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const R='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const defs=abas.map((a,ix)=>a.filtro?`<definedName name="_xlnm._FilterDatabase" localSheetId="${ix}" hidden="1">'${xesc(a.nome)}'!$${a.filtro.replace(/(\d+)/g,"$$$1").replace(":",":$")}</definedName>`:"").join("");
  return zip([
    ["[Content_Types].xml",R+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${abas.map((a,ix)=>`<Override PartName="/xl/worksheets/sheet${ix+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ["_rels/.rels",R+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ["docProps/core.xml",R+`<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xesc(titulo)}</dc:title><dc:creator>${xesc(autor||"Usim Fácil Controle")}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/,"Z")}</dcterms:created></cp:coreProperties>`],
    ["xl/workbook.xml",R+`<workbook ${NS}><bookViews><workbookView activeTab="0"/></bookViews><sheets>${abas.map((a,ix)=>`<sheet name="${xesc(a.nome)}" sheetId="${ix+1}" r:id="rId${ix+1}"/>`).join("")}</sheets>${defs?`<definedNames>${defs}</definedNames>`:""}</workbook>`],
    ["xl/_rels/workbook.xml.rels",R+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((a,ix)=>`<Relationship Id="rId${ix+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${ix+1}.xml"/>`).join("")}<Relationship Id="rId${abas.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",STYLES],
    ...abas.map((a,ix)=>[`xl/worksheets/sheet${ix+1}.xml`,a.xml()])
  ].map(([name,data])=>({name,data})))}

G.Planilha={zip,Aba,pacote,S,serialTs,serialIso,col};
})(typeof window!=="undefined"?window:globalThis);
