// ====================== lettura del messaggio ======================
// L'inizio di un messaggio WhatsApp, nei tre modi in cui compare:
//  [11:00, 07/11/2026] Nome:            (copiato da WhatsApp Web o dal computer)
//  [07/11/2026, 11:00:23] Nome:         (file esportato da iPhone)
//  07/11/2026, 11:00 - Nome:            (file esportato da Android)
const WA_T='\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\s?[AaPp]\\.?[Mm]\\.?)?',WA_D='\\d{1,2}[\\/.]\\d{1,2}[\\/.]\\d{2,4}';
const WA=new RegExp('\\['+WA_T+',\\s*'+WA_D+'\\][^:\\n\\[]{0,40}:|\\['+WA_D+',?\\s*'+WA_T+'\\][^:\\n\\[]{0,40}:|^'+WA_D+',?\\s*'+WA_T+'\\s*[-–]\\s[^:\\n\\[]{1,40}:','gm');
const HEADSRC='^[ \\t«“"]*((?:[1-3]\\s?)?[A-Za-zÀ-ÿ]{2,}\\.?)\\s*(\\d{1,3})(?:\\s*[:,]\\s*(\\d{1,3})?(?:\\s*[-–]\\s*(\\d{1,3}))?|([ \\t]*)(?=\\n\\s*\\d{1,3}\\s+\\S))';
// Due modi di scrivere l'inizio di un passo: "Giovanni 3:16-18" (o "3,16-18") e "Giovanni 3" a capo, con i versetti numerati sotto
// (gruppo 5 = solo il capitolo: il primo versetto è il numero che segue)
function norm(t){return t.split(/\s+/).filter(Boolean).join(' ');}
// Toglie le virgolette « » solo se sono rimaste senza la compagna (il versetto cominciava o finiva a metà citazione)
function cleanText(t){
  t=norm(t);
  const open=(t.match(/«/g)||[]).length,close=(t.match(/»/g)||[]).length;
  if(open>close)t=t.replace(/^[«\s]+/,'');
  if(close>open)t=t.replace(/[»\s]+$/,'');
  return t.replace(/^\s+|\s+$/g,'');
}
const PUNCT=/[\.;:,!?»”)"’'…]$/;

function findStarts(body,s,e,warn){
  let starts=[[s,0]],pos=0,n=s+1,loose=[];
  for(;;){
    const beyond=!!e&&n>e;   // oltre l'ultimo versetto del riferimento: si accetta solo un numero dopo la punteggiatura
    let re=new RegExp('(^|\\s)'+n+'\\s+(?=\\S)','g'),cands=[],m;
    re.lastIndex=pos;
    while((m=re.exec(body))){
      const idx=m.index+m[1].length;
      const before=body.slice(0,idx).replace(/\s+$/,'');
      const punct=before===''||/\n\s*$/.test(body.slice(0,idx))||PUNCT.test(before);
      cands.push({idx:idx,end:m.index+m[0].length,punct:punct});
    }
    if(beyond){
      const c=cands.filter(function(x){return x.punct;})[0];
      if(!c)break;
      starts.push([n,c.idx]);pos=c.end;n++;continue;
    }
    if(!cands.length)break;
    let pick=cands[0];
    if(cands.length>1){
      let firstP=null;for(let i=0;i<cands.length;i++)if(cands[i].punct){firstP=cands[i];break;}
      if(firstP)pick=firstP;
      if(pick.punct)warn('Il numero '+n+' compare '+cands.length+' volte: ho scelto quello dopo la punteggiatura. Controlla dove inizia il versetto '+n+'.');
      else warn('Il numero '+n+' compare '+cands.length+' volte, nessuno dopo la punteggiatura: ho scelto il primo. Controlla dove inizia il versetto '+n+'.');
    }else if(!pick.punct){
      loose.push(n);
    }
    starts.push([n,pick.idx]);pos=pick.end;n++;
  }
  if(loose.length)warn((loose.length===1?'Il versetto '+loose[0]+' inizia':'I versetti '+loose.join(', ')+' iniziano')+' dopo una parola senza punteggiatura: controlla che '+(loose.length===1?'sia':'siano')+' davvero '+(loose.length===1?'un nuovo versetto':'nuovi versetti')+'.');
  return starts;
}

// Parole del testo ricevuto che non sono finite nei versetti, nell'ordine in cui compaiono.
// I versetti sono pezzi del testo ricevuto, quindi si cercano come sequenza: ogni parola del testo
// che non è la prossima parola attesa di un versetto è rimasta fuori.
function leftover(body,verses){
  const vw=[];
  verses.forEach(function(v){(v[1].normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+/gu)||[]).forEach(function(w){vw.push(w);});});
  let re=/[\p{L}\p{M}]+/gu,m,j=0,total=0,left=0,runs=[],start=-1,end=-1,prevLeft=false;
  while((m=re.exec(body))){
    total++;
    const w=m[0].normalize('NFC').toLowerCase();
    if(j<vw.length&&w===vw[j]){j++;if(prevLeft){runs.push(norm(body.slice(start,end)));prevLeft=false;}}
    else{left++;if(!prevLeft){start=m.index;prevLeft=true;}end=m.index+m[0].length;}
  }
  if(prevLeft)runs.push(norm(body.slice(start,end)));
  return {total:total,left:left,runs:runs};
}

/**
 * Legge il messaggio incollato (anche con l'intestazione di WhatsApp) e ne ricava i passi.
 * @param {string} raw testo del messaggio
 * @returns {{passages:Array, errs:Array, warns:Array, ignored:string[]}} passi riconosciuti, passi con errore, avvisi, messaggi scartati
 */
function readMessage(raw){
  let warns=[],errs=[],ignored=[],out=[],pid=0,m,cw=0,cl=0;
  raw=raw.replace(/\r/g,'').replace(/[\u200e\u200f\u202a-\u202e]/g,'');   // i file esportati da iPhone hanno segni invisibili
  let msgs=[],last=0;
  WA.lastIndex=0;
  while((m=WA.exec(raw))){msgs.push({t:raw.slice(last,m.index),off:last});last=m.index+m[0].length;}
  msgs.push({t:raw.slice(last),off:last});
  msgs.forEach(function(mm){
    const t=mm.t,off=mm.off;
    let heads=[],hre=new RegExp(HEADSRC,'gm'),h;
    while((h=hre.exec(t))){const b=canonBook(h[1]);if(b)heads.push({m:h,b:b,start:h.index,end:h.index+h[0].length});if(h[0].length===0)hre.lastIndex++;}
    if(!heads.length){if(t.trim())ignored.push(norm(t).slice(0,90));return;}
    let pre=t.slice(0,heads[0].start),postLast=t.slice(heads[heads.length-1].end),preForLast=null;
    if(pre.trim().length>20&&heads.length===1&&postLast.trim().length<3)preForLast=pre;
    // dove sta il testo di ogni passo: di norma tra il suo riferimento e quello dopo
    const spans=heads.map(function(hd,i){return {from:hd.end,to:i+1<heads.length?heads[i+1].start:t.length,after:false};});
    // "18 «Nessuno ha mai visto Dio…» Giovanni 1:18": il riferimento è scritto sotto il versetto.
    // Se dopo un riferimento non c'è testo, e appena prima c'è una riga che comincia con il suo versetto,
    // quella riga (fino al riferimento) è il suo testo, e non fa parte del passo precedente.
    heads.forEach(function(hd,i){
      if(i===0||!hd.m[3]||t.slice(spans[i].from,spans[i].to).trim())return;
      const re=new RegExp('(^|\\n)[ \\t«“"]*'+parseInt(hd.m[3],10)+'\\s+(?=\\S)','g'),prev=spans[i-1];
      let m2,last=null;
      re.lastIndex=prev.from;
      while((m2=re.exec(t))&&m2.index<hd.start)last=m2.index+m2[1].length;
      if(last===null||last<=prev.from)return;
      spans[i]={from:last,to:hd.start,after:true};prev.to=last;
    });
    heads.forEach(function(hd,i){
      const id=pid++;
      let body=t.slice(spans[i].from,spans[i].to),at=off+spans[i].from;   // at = dove comincia body nel messaggio
      if(preForLast!==null&&i===heads.length-1){body=preForLast;at=off;}
      const chap=parseInt(hd.m[2],10),chapOnly=hd.m[5]!==undefined;
      const first=chapOnly?/^\s*(\d{1,3})\s+/.exec(body):null;
      const s=chapOnly?parseInt(first[1],10):(hd.m[3]?parseInt(hd.m[3],10):1),e=hd.m[4]?parseInt(hd.m[4],10):null;
      let bl=body.length;
      body=body.replace(/^[ \t]*[:.]+[ \t]*/,'');   // "Giovanni 6,35: «…»": i due punti dopo il riferimento non fanno parte del versetto
      body=body.replace(new RegExp('^\\s*'+s+'\\s+'),'');
      at+=bl-body.length;
      let nome=hd.b+' '+chap+':'+s+(e&&e!==s?'-'+e:'');
      const pw=[];   // avvisi del passo: si registrano solo se il passo viene incluso, con il riferimento definitivo
      const W=function(msg){pw.push(msg);};
      if((preForLast!==null&&i===heads.length-1)||spans[i].after)W('Il riferimento è dopo il testo: ho usato il testo che lo precede.');
      const E=function(msg,fix){const x={pid:id,ref:nome,msg:msg};if(fix)x.fix=fix;errs.push(x);};
      const starts=findStarts(body,s,e,W),verses=[];
      let lastSpan=null;
      for(let j=0;j<starts.length;j++){
        let num=starts[j][0],st=starts[j][1],nxt=j+1<starts.length?starts[j+1][1]:body.length,txt=body.slice(st,nxt);
        if(j===starts.length-1){
          txt=txt.split(/\n[ \t]*\n/)[0];   // quello che segue una riga vuota non è del versetto: lo segnala il controllo sul testo perso
          lastSpan={from:st,to:st+txt.length};
        }
        if(j>0)txt=txt.replace(new RegExp('^'+num+'\\s+'),'');
        verses.push([num,cleanText(txt)]);
      }
      const lastn=verses[verses.length-1][0];
      // Dove può cominciare il versetto che manca: le parole dell'ultimo versetto letto, con la loro posizione nel messaggio.
      // Chi corregge tocca la parola giusta e il numero viene scritto lì.
      const fixFor=function(n){
        const words=[],re=/\S+/g,seg=body.slice(lastSpan.from,lastSpan.to);let w,k=0;
        while((w=re.exec(seg))){
          if(k++===0&&lastSpan.from>0&&w[0]===String(verses[verses.length-1][0]))continue;   // il numero del versetto stesso
          words.push({w:w[0],at:at+lastSpan.from+w.index});
        }
        return words.length>1?{n:n,words:words}:null;   // la prima parola è del versetto prima: non si può scegliere
      };
      const lab=hd.b+' '+chap+':'+s+(lastn!==s?'-'+lastn:'');
      if(e&&e>s&&verses.length===1){E('Mancano i numeri dei versetti: ne servono '+(e-s+1)+', dal '+s+' al '+e+'. Passo escluso. Testo: "'+verses[0][1].slice(0,60)+'"',fixFor(s+1));return;}
      if(e&&lastn<e){E('Trovati i versetti dal '+s+' al '+lastn+', ne servono fino al '+e+': controlla il numero davanti al versetto '+(lastn+1)+'. Passo escluso.',fixFor(lastn+1));return;}
      if(e&&lastn>e){nome=lab;W('Il riferimento dice fino al versetto '+e+', ma il testo continua fino al '+lastn+': ho incluso anche '+(lastn===e+1?'il versetto '+lastn:'i versetti '+(e+1)+'-'+lastn)+'. Se non servono, togli il testo dal messaggio.');}
      if(!e&&verses.length>1){nome=lab;if(!chapOnly)W('Il riferimento non indica l\'ultimo versetto: letti dal '+s+' al '+lastn+'.');}
      if(verses.some(function(v){return !v[1];})){E('Un versetto è vuoto. Passo escluso.');return;}
      verses.forEach(function(v){if(/\d/.test(v[1]))W('Il versetto '+v[0]+' contiene una cifra: controlla.');});
      const lo=leftover(body,verses);cw+=lo.total;cl+=lo.left;
      if(lo.left){
        const shown=lo.runs.slice(0,3).map(function(x){return '"'+(x.length>70?x.slice(0,70)+'…':x)+'"';}).join(' · ')+(lo.runs.length>3?' · …':'');
        W('Testo non incluso nelle slide ('+lo.left+(lo.left===1?' parola':' parole')+'): '+shown+'. Se è parte di un versetto, togli la riga vuota o aggiungi il numero.');
      }
      pw.forEach(function(msg){warns.push({pid:id,ref:nome,msg:msg});});
      // accenti scritti con l'apostrofo: si correggono sulle slide (dopo il controllo sul testo perso, che confronta con il messaggio)
      const acc=[];
      verses.forEach(function(v){const r=fixAccents(v[1]);if(r.changes.length){v[1]=r.text;r.changes.forEach(function(c){if(!acc.some(function(x){return x.from===c.from;}))acc.push({from:c.from,to:c.to});});}});
      const pp={pid:id,book:hd.b,chap:chap,verses:verses,label:lab};
      if(acc.length)pp.acc=acc;
      out.push(pp);
    });
  });
  return {passages:out,warns:warns,errs:errs,ignored:ignored,check:{words:cw,left:cl}};
}



// ====================== accenti scritti con l'apostrofo ======================
// "E'" → "È", "perche'" → "perché", "puo'" → "può". Solo l'apostrofo a fine parola (non "l'amore") e non le
// parole che l'apostrofo ce l'hanno davvero ("po'", "di'", "va'"…). Una riga con una citazione tra apici
// ('vieni') non si tocca: lì l'apostrofo finale chiude la citazione.
const ACC_KEEP={po:1,mo:1,be:1,di:1,fa:1,da:1,sta:1,va:1,to:1,ca:1,de:1,co:1,pe:1,su:1,pu:1};
const ACC_MAP={a:'à',e:'è',i:'ì',o:'ò',u:'ù',A:'À',E:'È',I:'Ì',O:'Ò',U:'Ù'};
function accentWord(stem,v){
  const low=(stem+v).toLowerCase();
  if(ACC_KEEP[low])return null;
  let acc=ACC_MAP[v];
  // perché, poiché, affinché, né, sé, ventitré: la e è chiusa
  if((v==='e'||v==='E')&&(/ch$/i.test(stem)||/^(n|s)$/i.test(stem)||/tr$/i.test(stem)))acc=v==='e'?'é':'É';
  return stem+acc;
}
/**
 * Corregge gli accenti scritti con l'apostrofo.
 * @param {string} text
 * @returns {{text:string, changes:Array<{from:string,to:string,at:number}>}} at = posizione nel testo di partenza
 */
function fixAccents(text){
  const changes=[];
  const out=String(text).split('\n').map(function(line,li,all){
    if(/(^|[\s(«“"])['‘]\p{L}/u.test(line))return line;
    const base=all.slice(0,li).reduce(function(n,l){return n+l.length+1;},0);
    return line.replace(/(^|[^\p{L}'’])(\p{L}*?)([aeiouAEIOU])['’](?=$|[\s.,;:!?»”")\]…\-–—])/gu,function(m,pre,stem,v,off){
      if(!stem&&!/[eE]/.test(v))return m;              // "a'" "o'" da sole: non sono parole accentate
      const to=accentWord(stem,v);if(!to)return m;
      changes.push({from:stem+v+m.slice(-1),to:to,at:base+off+pre.length});
      return pre+to;
    });
  }).join('\n');
  return {text:out,changes:changes};
}
