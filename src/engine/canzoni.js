
// ====================== canzoni: lettura dei testi ======================
// Si leggono due testi (italiano e inglese), ciascuno diviso in sezioni (Verse 1, Chorus, Bridge…).
// Non si traduce e non si corregge niente: si riordinano solo le righe ricevute.
const SEC_TYPES={verse:'Verse',prechorus:'PreChorus',chorus:'Chorus',bridge:'Bridge',outro:'Outro',intro:'Intro',inst:'Instrumental',tag:'Tag',blank:'Slide vuota'};
const SEC_WORDS={intro:'intro',verse:'verse',strofa:'verse',prechorus:'prechorus',preritornello:'prechorus',chorus:'chorus',ritornello:'chorus',inciso:'chorus',bridge:'bridge',ponte:'bridge',outro:'outro',ending:'outro',finale:'outro',interlude:'inst',instrumental:'inst',strumentale:'inst',inst:'inst',tag:'tag'};
const SEC_HEAD=/^(intro|verse|strofa|pre[\s-]?chorus|pre[\s-]?ritornello|chorus|ritornello|inciso|bridge|ponte|outro|ending|finale|interlude|instrumental|strumentale|inst|tag)\s*(\d+)?\s*(?:[×x*]\s*(\d+))?\s*(?:[:\-–—]\s*(.*))?$/i;
const CHORD_TOK=/^(?:[A-G](?:#|b)?(?:maj|Maj|MAJ|min|Min|dim|aug|sus|add|m|M)?\d*(?:\/[A-G](?:#|b)?)?)+$/;

// Una riga di soli accordi (EsusD, C#MajB, G D Em C): non è testo da cantare.
function isChordLine(l){
  const t=l.trim().split(/\s+/);
  if(!t.length||t.length>8||l.length>60)return false;
  return t.every(function(x){return CHORD_TOK.test(x)&&(x.length<=2||/[#\d\/]|(?:[A-G])b|sus|maj|Maj|MAJ|min|Min|dim|aug|add|m/.test(x));});
}
function secName(type,n){return type==='verse'?'Verse '+(n||1):SEC_TYPES[type]+(n?' '+n:'');}
function sectionHeader(line){
  const m=line.trim().match(SEC_HEAD);
  if(!m)return null;
  const rest=m[4];
  if(rest&&!isChordLine(rest)&&!/^\(?\s*[×x*]\s*\d+\s*\)?$/i.test(rest))return null;
  const type=SEC_WORDS[m[1].toLowerCase().replace(/[\s-]+/g,'')]||'verse';
  const n=m[2]?parseInt(m[2],10):(type==='verse'?1:0);
  return {type:type,n:n,key:type+(n||''),name:secName(type,n),count:m[3]?parseInt(m[3],10):1};
}
// Sigle dell'ordine: Intro, V1, PC, C×2, Inst, B×3, Outro×2…
const ARR_TOK=/^(intro|inst|interlude|instrumental|outro|ending|tag|pc|pre-?chorus|c|chorus|b|bridge|v\s*\d+|verse\s*\d*)(?:\s*[×x*]\s*(\d+))?$/i;
function arrToken(t){
  const m=t.trim().match(ARR_TOK);if(!m)return null;
  let w=m[1].toLowerCase().replace(/\s+/g,''),type,n=0;
  if(/^v(erse)?\d*$/.test(w)){type='verse';n=parseInt(w.replace(/\D/g,''),10)||1;}
  else if(w==='pc'||/^pre-?chorus$/.test(w))type='prechorus';
  else if(w==='c'||w==='chorus')type='chorus';
  else if(w==='b'||w==='bridge')type='bridge';
  else if(w==='outro'||w==='ending')type='outro';
  else if(w==='intro')type='intro';
  else if(w==='tag')type='tag';
  else type='inst';
  return {key:type+(n||''),count:m[2]?parseInt(m[2],10):1};
}
function arrList(src){
  const toks=src.split(/\s*,\s*/);
  if(toks.length<3)return null;
  const list=[];
  for(let i=0;i<toks.length;i++){const t=arrToken(toks[i]);if(!t)return null;for(let r=0;r<t.count;r++)list.push(t.key);}
  return list;
}
// Una riga con l'ordine ("Intro, V1, PC, C×2…"), anche preceduta dal titolo ("Taste and See - Intro, V1, …")
function arrangementOf(l){
  let re=/\s*[-–—]\s+/g,m,cands=[{prefix:'',src:l}];
  while((m=re.exec(l)))cands.push({prefix:l.slice(0,m.index),src:l.slice(m.index+m[0].length)});
  for(let i=0;i<cands.length;i++){const k=arrList(cands[i].src);if(k)return {src:cands[i].src.trim(),prefix:cands[i].prefix.trim(),keys:k};}
  return null;
}
function cleanTitle(l){return l.split(/\s+[–—-]\s+|\s*\[/)[0].trim();}
function sameLines(a,b){
  const f=function(x){return x.map(function(s){return s.replace(/\s+/g,' ').trim().toLowerCase();}).join('\n');};
  return f(a)===f(b);
}

// Legge un testo: titolo, ordine indicato (se c'è), sezioni nell'ordine in cui compaiono,
// righe di accordi tolte, righe che non appartengono a nessuna sezione.
/**
 * Divide il testo di una canzone in sezioni (Verse, Chorus, ...) e righe.
 * @param {string} raw testo incollato o letto da file
 * @param {string} lang 'it' o 'en'
 */
// ---------- testi copiati da internet ----------
// Le intestazioni si trovano scritte in tanti modi: "Rit.", "RIT:", "[Ritornello]", "(Chorus)", "Pre-Rit.",
// "Chorus 2x", "Rit. (x2)", "Bridge (bis)". Si riportano alla forma che sectionHeader conosce.
const REP_RE=/\(\s*(?:[x×]\s*(\d+)|(\d+)\s*[x×]|(\d+)\s*(?:volte|v\.?)|(bis))\s*\)|(?:^|\s)(?:[x×](\d+)|(\d+)[x×])$/i;
function repCount(m){return m[4]?2:parseInt(m[1]||m[2]||m[3]||m[5]||m[6],10);}
function normHeadLine(l){
  let t=l.trim(),inner=t.match(/^[\[(](.+)[\])]\s*[:.]?$/);
  if(inner)t=inner[1].trim();
  const rm=t.match(REP_RE);let n=1;
  if(rm){n=repCount(rm);t=t.slice(0,rm.index).trim();}
  t=t.replace(/[:.]+$/,'').trim()
    .replace(/^pre[\s.-]*rit(?:ornello)?\.?$/i,'preritornello')
    .replace(/^rit(?:\.|$)\s*(\d*)$/i,function(m0,d){return 'ritornello'+(d?' '+d:'');})
    .replace(/^str\.?\s*(\d+)$/i,'strofa $1');
  return n>1?t+' ×'+n:t;
}
// righe che non sono del testo cantato (autori, accordi, siti…)
const JUNK_RE=/^(?:autor[ei]\s*:|written\s+by\b|words\s+and\s+music\b|copyright\b|©|\(c\)\s|ccli\b|tonalit[aà]\s*:|capo\s*\d|\d*\s*bpm\b|https?:\/\/|www\.|accordi\s*:|chords\s*:|traduzione\s*:|(?:testo|parole|musica)(?:\s+e\s+musica)?\s*:)/i;
// "Testo e musica di Mario Rossi", "Musica di Luca": "di" seguito da un nome (maiuscola), non "Parole di vita"
function isJunkLine(l){return l.length<90&&(JUNK_RE.test(l)||/^(?:testo|parole|musica)(?:\s+e\s+musica)?\s+di\s+\p{Lu}/iu.test(l)&&/\sdi\s+\p{Lu}/u.test(l));}
function parseSongText(raw,lang){
  let title='',arr=null,occ=[],cur=null,chords=[],strays=[],warns=[],junk=[];
  // una riga con l'ordine può andare a capo (succede nei PDF): "… B×2," e poi "Outro×2"
  const rows=raw.replace(/\r/g,'').split('\n').map(function(t,i){return {t:t.replace(/\u00a0/g,' ').trim(),idx:i};});
  for(let r=0;r<rows.length-1;r++){
    if(!/,$/.test(rows[r].t))continue;
    let nx=r+1;while(nx<rows.length&&!rows[nx].t)nx++;
    if(nx<rows.length&&arrangementOf(rows[r].t+' '+rows[nx].t)){rows[r].t+=' '+rows[nx].t;rows[nx].t='';}
  }
  rows.forEach(function(row){
    const l=row.t,idx=row.idx;
    if(!l)return;
    if(/^\d{1,3}$/.test(l))return;                         // numero di pagina
    const a=arrangementOf(l);
    if(a){if(!arr)arr=a;if(!title&&a.prefix)title=cleanTitle(a.prefix);return;}
    if(isJunkLine(l)){junk.push(l);return;}
    let h=sectionHeader(l),hr=null;
    if(!h){const nl=normHeadLine(l);if(nl!==l){h=sectionHeader(nl);if(h)hr=l;}}
    if(h){cur={type:h.type,n:h.n,key:h.key,name:h.name,count:h.count,lines:[],src:[],head:hr,reps:[]};occ.push(cur);return;}
    if(/^\[[^\]]*\]$/.test(l))return;                      // [VIVE WORSHIP]
    // "(x2)" da solo dentro una sezione: la sezione si ripete
    if(cur&&/^\(?\s*(?:[x×]\s*\d+|\d+\s*[x×]|\d+\s*volte|bis)\s*\)?$/i.test(l)){
      const m0=l.match(/(\d+)/),n=m0?parseInt(m0[1],10):2;
      if(n>1&&n<9){cur.count*=n;cur.reps.push({sec:true,n:n,raw:l});}
      return;
    }
    if(isChordLine(l)){chords.push(l);return;}
    if(!cur){if(!title)title=cleanTitle(l);else strays.push(l);return;}
    // "Alleluia (x2)": la riga si ripete
    const rm=l.match(REP_RE);
    if(rm&&rm.index>0){
      const n=repCount(rm),t=l.slice(0,rm.index).trim();
      if(n>1&&n<9&&t){for(let k=0;k<n;k++){cur.lines.push(t);cur.src.push(idx);}cur.reps.push({line:t,n:n,raw:l});return;}
    }
    cur.lines.push(l);cur.src.push(idx);
  });
  const lib={},order=[];
  occ.forEach(function(o){
    const s=lib[o.key];
    if(!s)lib[o.key]={key:o.key,type:o.type,name:o.name,lines:o.lines.slice(),srcs:[o.src],heads:[],reps:[]};
    else if(o.lines.length){
      if(!s.lines.length){s.lines=o.lines.slice();s.srcs=[o.src];}
      else if(sameLines(s.lines,o.lines))s.srcs.push(o.src);
      else warns.push(lang+': "'+o.name+'" compare più volte con testo diverso. Uso la prima volta.');
    }
    const L=lib[o.key];
    if(o.head&&L.heads.indexOf(o.head)<0)L.heads.push(o.head);
    o.reps.forEach(function(r){L.reps.push(r);});
    for(let r=0;r<o.count;r++)order.push(o.key);
  });
  return {title:title,arrangement:arr,lib:lib,order:order,chords:chords,strays:strays,warns:warns,junk:junk};
}

// ====================== abbinamento delle righe ======================
// Una "slide" è un gruppo di righe italiane con il gruppo di righe inglesi che le traduce.
// itJ[i] = true: la riga i e la i+1 stanno nella stessa slide (lo stesso per enJ).
function cumFrac(lines){
  let tot=0,c=[],s=0;lines.forEach(function(l){tot+=l.length+1;});
  lines.forEach(function(l){s+=l.length+1;c.push(s/tot);});
  return c;
}
// Proposta iniziale: righe in pari numero = una slide per riga. Altrimenti si uniscono righe
// del lato più lungo (in proporzione alla lunghezza del testo) fino ad avere lo stesso numero di slide.
function defaultJoins(itL,enL){
  let n=itL.length,m=enL.length,itJ=[],enJ=[],i;
  for(i=0;i<n-1;i++)itJ.push(false);
  for(i=0;i<m-1;i++)enJ.push(false);
  if(!n||!m||n===m)return {itJ:itJ,enJ:enJ};
  let lg=n>m?itL:enL,sh=n>m?enL:itL,J=n>m?itJ:enJ,k=sh.length,cl=cumFrac(lg),cs=cumFrac(sh),splits=[],last=-1;
  for(let j=0;j<k-1;j++){
    let best=-1,bd=9,maxI=lg.length-2-(k-2-j);
    for(i=last+1;i<=maxI;i++){const d=Math.abs(cl[i]-cs[j]);if(d<bd){bd=d;best=i;}}
    splits.push(best);last=best;
  }
  for(i=0;i<lg.length-1;i++)J[i]=splits.indexOf(i)<0;
  return {itJ:itJ,enJ:enJ};
}
function chunksOf(lines,joins){
  let out=[],cur=[];
  lines.forEach(function(l,i){cur.push(l);if(!joins[i]||i===lines.length-1){out.push(cur);cur=[];}});
  return out;
}

// Mette insieme i due testi: sezioni con le righe italiane e inglesi e l'ordine iniziale.
// Comanda l'inglese: l'ordine è quello del testo inglese (ripetizioni comprese); se manca, quello italiano.
// Se una sezione inglese non ha una sezione italiana con lo stesso nome, le si abbina, nell'ordine, una
// sezione italiana rimasta senza compagna (paired). Le sezioni italiane che restano fuori sono in unusedIt.
function makeSong(it,en){
  const secs={},keys=[],warns=it.warns.concat(en.warns),itOf={},paired=[],unusedIt=[];
  function uniq(a){return a.filter(function(k,i){return a.indexOf(k)===i;});}
  Object.keys(it.lib).forEach(function(k){itOf[k]=k;});
  if(en.order.length){
    const enMiss=uniq(en.order).filter(function(k){return !it.lib[k]&&en.lib[k]&&en.lib[k].lines.length;});
    const itExtra=uniq(it.order).filter(function(k){return !en.lib[k]&&it.lib[k].lines.length;});
    enMiss.forEach(function(k,i){
      const x=itExtra[i];if(!x)return;
      itOf[k]=x;delete itOf[x];
      paired.push({key:k,itKey:x,enName:en.lib[k].name,itName:it.lib[x].name});
    });
    itExtra.slice(enMiss.length).forEach(function(x){unusedIt.push(it.lib[x].name);});
  }
  function add(k){if(keys.indexOf(k)<0)keys.push(k);}
  en.order.forEach(add);it.order.forEach(function(k){if(itOf[k]===k)add(k);});
  keys.forEach(function(k){
    const ik=itOf[k],a=ik?it.lib[ik]:null,b=en.lib[k],base=b||a,j=defaultJoins(a?a.lines:[],b?b.lines:[]);
    secs[k]={key:k,itKey:ik||k,type:base.type,name:b?b.name:base.name,it:a?a.lines.slice():[],en:b?b.lines.slice():[],hasIt:!!a,hasEn:!!b,itJ:j.itJ,enJ:j.enJ};
  });
  const order=en.order.length?en.order.slice():it.order.slice();
  return {title:en.title||it.title,secs:secs,order:order,arrangement:en.arrangement||it.arrangement,chords:en.chords.concat(it.chords),strays:en.strays.concat(it.strays),warns:warns,paired:paired,unusedIt:unusedIt};
}
// Le slide di una sezione, oppure il motivo per cui non si può farle.
// Ogni slide ha UNA riga italiana. Se le righe sono in pari numero, ognuna ha la sua riga inglese.
// Se non lo sono, l'abbinamento è una proposta (in proporzione alla lunghezza) e si segna dove le righe
// non corrispondono: in quel caso una riga inglese che ne traduce più d'una italiane è ripetuta nelle note di ognuna.
// Una sezione che c'è solo in inglese (comanda l'inglese) ha l'inglese anche sulla slide: enOnly, con un avviso.
function sectionSlides(s){
  if(!s.it.length&&!s.en.length)return {blank:true,slides:[],groups:[],mismatch:[],counts:[0,0],error:null};
  if((!s.hasIt||!s.it.length)&&s.hasEn&&s.en.length){
    const g=s.en.map(function(l,i){return {it:[l],en:[l],itFrom:i+1,itTo:i+1,enFrom:i+1,enTo:i+1};});
    return {slides:s.en.map(function(l){return {it:[l],en:[l]};}),groups:g,mismatch:[],counts:[0,s.en.length],error:null,enOnly:true,
      note:'Manca l\'italiano di "'+s.name+'": sulle slide c\'è il testo inglese.'};
  }
  if(!s.hasIt||!s.it.length)return {slides:[],groups:[],mismatch:[],counts:[s.it.length,s.en.length],error:'Manca il testo italiano di "'+s.name+'".'};
  if(!s.hasEn||!s.en.length)return {slides:[],groups:[],mismatch:[],counts:[s.it.length,s.en.length],error:'Manca il testo inglese di "'+s.name+'".'};
  let j=defaultJoins(s.it,s.en),a=chunksOf(s.it,j.itJ),b=chunksOf(s.en,j.enJ),groups=[],slides=[],ia=0,ib=0;
  a.forEach(function(c,i){
    groups.push({it:c,en:b[i],itFrom:ia+1,itTo:ia+c.length,enFrom:ib+1,enTo:ib+b[i].length});
    c.forEach(function(l){slides.push({it:[l],en:b[i]});});
    ia+=c.length;ib+=b[i].length;
  });
  return {slides:slides,groups:groups,mismatch:groups.filter(function(g){return g.it.length!==g.en.length;}),counts:[s.it.length,s.en.length],error:null};
}

// ====================== righe da dividere in automatico ======================
// Quando un lato ha meno righe dell'altro, spesso una sua riga contiene più frasi:
// "Open your eyes and see Mighty and Great is He (Mighty and Great is He)".
// Punti dove si può dividere: prima di una parentesi, dopo una barra, prima di una parola con la maiuscola
// a metà riga (non "I"), dopo ; : — e, meno volentieri, dopo una virgola.
function splitPoints(line){
  const out=[],re=/\S+/g,toks=[];let m;
  while((m=re.exec(line)))toks.push({w:m[0],at:m.index});
  for(let i=1;i<toks.length;i++){
    const prev=toks[i-1].w,w=toks[i].w;let cost=-1;
    if(/^[(\[]/.test(w))cost=0;
    else if(/\/$/.test(prev)||w==='/')cost=0;
    else if(/[;:—–]$/.test(prev))cost=.05;
    else if(/^\p{Lu}/u.test(w)&&!/^I(?:['’](?:m|ll|ve|d))?\W*$/.test(w))cost=.05;
    else if(/,$/.test(prev))cost=.15;
    if(cost<0)continue;
    const a=line.slice(0,toks[i].at).replace(/[\s\/]+$/,'').trim(),b=line.slice(toks[i].at).replace(/^[\s\/]+/,'').trim();
    if(a.length<3||b.length<3)continue;
    out.push({at:toks[i].at,cost:cost});
  }
  return out;
}
/**
 * Proposta di divisione delle righe del lato più corto, perché abbia tante righe quante l'altro.
 * @param {string[]} lines righe da dividere
 * @param {number} target quante righe servono
 * @param {string[]} other righe dell'altro lato (servono per scegliere i punti più simili in proporzione)
 * @returns {Array<{j:number,parts:string[]}>|null} null se non c'è una divisione sensata
 */
function autoSplitPlan(lines,target,other){
  const d=target-lines.length;
  if(d<1||d>4||!other.length)return null;
  const cands=[];
  lines.forEach(function(l,j){splitPoints(l).forEach(function(c){cands.push({j:j,at:c.at,cost:c.cost});});});
  if(cands.length<d||cands.length>16)return null;
  const co=cumFrac(other);let best=null;
  function apply(pick){
    const out=[],by={};
    pick.forEach(function(c){(by[c.j]=by[c.j]||[]).push(c.at);});
    lines.forEach(function(l,j){
      const ats=(by[j]||[]).slice().sort(function(a,b){return a-b;});let from=0;
      ats.forEach(function(at){out.push(l.slice(from,at).replace(/[\s\/]+$/,'').trim());from=at;});
      out.push(l.slice(from).replace(/^[\s\/]+/,'').trim());
    });
    return out;
  }
  (function rec(start,pick){
    if(pick.length===d){
      const nl=apply(pick),cn=cumFrac(nl);let c=0,worst=0;
      for(let i=0;i<cn.length;i++){const x=Math.abs(cn[i]-co[i]);c+=x;if(x>worst)worst=x;}
      pick.forEach(function(p){c+=p.cost;});
      if(!best||c<best.c)best={c:c,worst:worst,pick:pick.slice()};
      return;
    }
    for(let i=start;i<cands.length;i++){pick.push(cands[i]);rec(i+1,pick);pick.pop();}
  })(0,[]);
  if(!best||best.worst>.3)return null;
  const by={};
  best.pick.forEach(function(c){(by[c.j]=by[c.j]||[]).push(c.at);});
  return Object.keys(by).map(Number).sort(function(a,b){return a-b;}).map(function(j){
    const l=lines[j],ats=by[j].sort(function(a,b){return a-b;}),parts=[];let from=0;
    ats.forEach(function(at){parts.push(l.slice(from,at).replace(/[\s\/]+$/,'').trim());from=at;});
    parts.push(l.slice(from).replace(/^[\s\/]+/,'').trim());
    return {j:j,parts:parts};
  });
}
// I blocchi della canzone, pronti per costruire il file (o con l'elenco degli errori).
function songBlocks(song){
  const blocks=[],errors=[];
  song.order.forEach(function(k,i){
    const s=song.secs[k];
    if(!s){errors.push('La sezione "'+k+'" non esiste.');return;}
    const r=sectionSlides(s);
    if(r.error)errors.push(r.error);
    blocks.push({key:k,name:s.name,type:s.type,blank:!!r.blank,slides:r.slides,error:r.error});
  });
  return {blocks:blocks,errors:errors.filter(function(e,i,a){return a.indexOf(e)===i;})};
}
// Quante righe italiane entrano in una slide: la casella è alta due righe, circa 26 lettere ciascuna.
function slideFit(itLines){
  let rows=0;itLines.forEach(function(l){rows+=Math.max(1,Math.ceil(l.length/26));});
  return rows;
}

// Sostituisce nel testo la riga j di una sezione (in tutte le copie uguali) con una o più righe nuove:
// serve per correggere una parola o per spezzare una riga in due, direttamente dalla tabella.
// lib = la libreria di parseSongText del testo; raw = il testo da cui è stata letta (senza \r).
function editSongText(raw,lib,key,j,newLines){
  const s=lib[key];if(!s||!s.srcs)return raw;
  const lines=raw.split('\n'),old=s.lines[j],clean=function(x){return (x||'').replace(/\u00a0/g,' ').trim();},at=[];
  s.srcs.forEach(function(src){if(src[j]!==undefined&&clean(lines[src[j]])===clean(old))at.push(src[j]);});
  at.sort(function(a,b){return b-a;});
  at.forEach(function(i){Array.prototype.splice.apply(lines,[i,1].concat(newLines));});
  return lines.join('\n');
}

// Unisce la riga j di una sezione con la successiva (in tutte le copie uguali): serve quando una riga
// è stata spezzata di troppo, per far tornare i conti con l'altra lingua.
function mergeSongLines(raw,lib,key,j){
  const s=lib[key];if(!s||!s.srcs||j+1>=s.lines.length)return raw;
  const lines=raw.split('\n'),clean=function(x){return (x||'').replace(/\u00a0/g,' ').trim();},at=[];
  s.srcs.forEach(function(src){
    if(src[j]!==undefined&&src[j+1]!==undefined&&clean(lines[src[j]])===clean(s.lines[j])&&clean(lines[src[j+1]])===clean(s.lines[j+1]))at.push([src[j],src[j+1]]);
  });
  at.sort(function(x,y){return y[0]-x[0];});
  at.forEach(function(p){lines[p[0]]=clean(lines[p[0]])+' '+clean(lines[p[1]]);lines.splice(p[1],1);});
  return lines.join('\n');
}

