// ====================== carattere caricato dall'utente ======================
// Legge nome e famiglia di un carattere (.ttf, .otf, .woff, anche in raccolta .ttc) e li scrive nelle caselle di testo
// della presentazione, come fa ProPresenter: il file .pro contiene solo il NOME del carattere,
// che deve essere installato anche sul computer dove si apre la presentazione.

function fontU16(dv,o){return dv.getUint16(o);}
function fontU32(dv,o){return dv.getUint32(o);}
function fontTag(dv,o){return String.fromCharCode(dv.getUint8(o),dv.getUint8(o+1),dv.getUint8(o+2),dv.getUint8(o+3));}
function fontInflate(bytes){
  if(typeof DecompressionStream==='undefined')return Promise.reject(new Error('Questo browser non sa aprire il carattere.'));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer().then(function(b){return new Uint8Array(b);});
}
// Restituisce la tabella "name" come byte (decompressa se serve)
function fontNameTable(bytes){
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<12)throw new Error('Il file non è un carattere.');
  let tag=fontTag(dv,0),base=0;
  if(tag==='ttcf'){base=fontU32(dv,12);tag=fontTag(dv,base);}     // raccolta: si usa il primo carattere
  if(tag==='wOFF'){
    const n=fontU16(dv,12);
    for(let i=0;i<n;i++){
      const e=44+i*20;
      if(fontTag(dv,e)!=='name')continue;
      const off=fontU32(dv,e+4),comp=fontU32(dv,e+8),orig=fontU32(dv,e+12),raw=bytes.subarray(off,off+comp);
      return comp<orig?fontInflate(raw):Promise.resolve(raw);
    }
    throw new Error('Nel carattere non trovo il nome.');
  }
  if(tag==='wOF2')throw new Error('I caratteri .woff2 non si possono usare: scegli un file .ttf, .otf o .woff.');
  if(!(tag==='\u0000\u0001\u0000\u0000'||tag==='OTTO'||tag==='true'||tag==='typ1'))throw new Error('Il file non è un carattere (.ttf, .otf o .woff).');
  const n=fontU16(dv,base+4);
  for(let i=0;i<n;i++){
    const e=base+12+i*16;
    if(fontTag(dv,e)!=='name')continue;
    const off=fontU32(dv,e+8),len=fontU32(dv,e+12);
    return Promise.resolve(bytes.subarray(off,off+len));
  }
  throw new Error('Nel carattere non trovo il nome.');
}
function fontNames(t){
  const dv=new DataView(t.buffer,t.byteOffset,t.byteLength),count=fontU16(dv,2),so=fontU16(dv,4),found={};
  for(let i=0;i<count;i++){
    const r=6+i*12,plat=fontU16(dv,r),lang=fontU16(dv,r+4),id=fontU16(dv,r+6),len=fontU16(dv,r+8),off=so+fontU16(dv,r+10);
    if(off+len>t.length)continue;
    let s='';
    if(plat===0||plat===3){for(let k=0;k+1<len;k+=2)s+=String.fromCharCode(dv.getUint16(off+k));}
    else if(plat===1){for(let k=0;k<len;k++){const c=t[off+k];s+=c<128?String.fromCharCode(c):PDF_MACROMAN.charAt(c-128);}}
    else continue;
    s=s.trim();if(!s)continue;
    const score=plat===3&&lang===0x409?3:(plat===3?2:(plat===1&&lang===0?2:1));
    if(!found[id]||score>found[id].score)found[id]={s:s,score:score};
  }
  const g=function(id){return found[id]?found[id].s:'';};
  return {family:g(16)||g(1),style:g(17)||g(2),full:g(4),ps:g(6)};
}
/**
 * Legge un carattere e ne ricava i nomi che servono a ProPresenter.
 * @param {Uint8Array} bytes contenuto del file
 * @returns {Promise<{family:string, postscript:string, style:string}>}
 */
function parseFont(bytes){
  return Promise.resolve().then(function(){return fontNameTable(bytes);}).then(function(t){
    const n=fontNames(t);
    let ps=n.ps||n.full.replace(/\s+/g,'-');
    ps=ps.replace(/[^\x21-\x7e]/g,'').replace(/[;{}\\]/g,'');
    if(!ps)throw new Error('Nel carattere non trovo il nome.');
    return {family:n.family||ps,postscript:ps,style:n.style};
  });
}

// ---- nelle caselle di testo della presentazione ----
function fontElementPath(i){return [[10,0],[23,0],[2,0],[1,0],[1,i],[1,0],[13,0]];}
// Cambia il carattere di tutte le caselle di testo della slide (non le note, che si leggono solo sul computer).
// font = {postscript, family}. Il corpo dei caratteri resta quello del modello.
function applyFont(cue,font){
  if(!font||!font.postscript)return cue;
  for(let i=0;i<8;i++){
    const P=fontElementPath(i);
    try{pick(cue,P);}catch(e){break;}
    const edits=[
      [P.concat([[3,0],[1,0],[1,0]]),function(){return te.encode(font.postscript);}],
      [P.concat([[3,0],[1,0],[9,0]]),function(){return te.encode(font.family||font.postscript);}],
      [P.concat([[5,0]]),function(v){
        return latin1Bytes(latin1Str(v).replace(/(\\fonttbl\\f0\\fnil\\fcharset0 )[^;]*;/,function(m,a){return a+font.postscript+';';}));
      }]];
    edits.forEach(function(e){try{cue=edit(cue,e[0],e[1]);}catch(err){/* quella casella non ha quel campo */}});
  }
  return cue;
}
// Il nome del carattere scritto nel testo (RTF) di una casella della slide, oppure null
function fontOfElement(cue,i){
  try{
    const m=latin1Str(pick(cue,fontElementPath(i).concat([[5,0]]))).match(/\\fonttbl\\f0\\fnil\\fcharset0 ([^;]*);/);
    return m?m[1]:null;
  }catch(e){return null;}
}
