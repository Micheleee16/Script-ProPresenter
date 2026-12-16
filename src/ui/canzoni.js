// ---------- canzoni ----------
const SONG_COL={blank:'#c7cbd1',verse:'#5aa9ff',prechorus:'#cc298c',chorus:'#b04dff',bridge:'#3fc1e6',outro:'#d33a3a',tag:'#d33a3a',intro:'#9aa3ad',inst:'#9aa3ad'};
const BLANK_TYPES={intro:1,inst:1,tag:1};

// Quante righe occuperà una riga italiana sulla slide: si misura con il carattere vero (Helvetica Neue Bold 80)
// nella casella larga 1920 punti. Se il carattere non c'è, ci si avvicina con Arial/Helvetica.
let fitCache={},fitCtx=null;
function fitLines(text){
  const up=String(text).toUpperCase();
  if(fitCache[up]!==undefined)return fitCache[up];
  let n;
  try{
    fitCtx=fitCtx||document.createElement('canvas').getContext('2d');
    fitCtx.font=(state.font?'400 80px "'+FONT_ALIAS+'",':'700 80px ')+'"Helvetica Neue",Helvetica,Arial,sans-serif';
    let words=up.split(/\s+/),cur='';n=1;
    words.forEach(function(w){const t=cur?cur+' '+w:w;if(fitCtx.measureText(t).width>1840&&cur){n++;cur=w;}else cur=t;});
  }catch(e){n=slideFit([text]);}
  return (fitCache[up]=n);
}
function songPreviewHtml(s,r){
  let out='<div class="sprev">';
  r.slides.forEach(function(sl){
    const rows=fitLines(sl.it[0]),long=rows>1;
    out+='<figure class="sp'+(long?' long':'')+'"><div class="sl"><span class="sl-it">'+h(upper(sl.it[0]))+'</span><span class="sl-en">'+h(upper(sl.en.join(' / ')))+'</span>'+(long?'<span class="sl-tag">Non entra in un rigo</span>':'')+'</div></figure>';
  });
  return out+'</div>';
}
function dockSay(cls,icon,txt){
  const st=$('dlstatus'),key=cls+'|'+txt;
  if(st._k===key)return;st._k=key;
  st.className='status '+(cls||'');st.innerHTML=(icon||'')+'<span>'+h(txt)+'</span>';
}
// ---------- annulla ----------
function snapshot(){const G=state.song;return {it:$('c-it').value,en:$('c-en').value,order:JSON.stringify(G.order),touched:G.touched,extra:JSON.stringify(G.extra),fix:JSON.stringify(G.fix)};}
function pushUndo(){const G=state.song;G.undo.push(snapshot());if(G.undo.length>40)G.undo.shift();paintUndo();}
function paintUndo(){$('c-undo').hidden=!state.song.undo.length;}
function songUndo(){
  const G=state.song,s=G.undo.pop();if(!s)return;
  $('c-it').value=s.it;$('c-en').value=s.en;G.order=JSON.parse(s.order);G.touched=s.touched;G.extra=JSON.parse(s.extra);G.fix=JSON.parse(s.fix);
  state.editing=null;state.done=null;paintUndo();analyzeSong();toast('Annullato');
}
function ensureSec(m,key){
  if(m.secs[key])return m.secs[key];
  const type=key.replace(/\d+$/,''),n=parseInt((key.match(/\d+$/)||[0])[0],10)||0;
  if(!SEC_TYPES[type])return null;
  return (m.secs[key]={key:key,type:type,name:secName(type,n),it:[],en:[],hasIt:false,hasEn:false,itJ:[],enJ:[]});
}
function autoOrder(keys){const occ={};return keys.map(function(k){occ[k]=(occ[k]||0)+1;return {id:k+'#'+occ[k],key:k};});}

// ---------- lettura dei testi ----------
// La sezione italiana che corrisponde a una sezione della canzone (comanda l'inglese: i nomi possono essere diversi)
function libKey(side,key){const m=state.song.model,s=m&&m.secs[key];return side==='it'&&s&&s.itKey?s.itKey:key;}
function sideBox(side){return $(side==='it'?'c-it':'c-en');}

// ---------- righe divise in automatico ----------
// Dove un lato ha meno righe dell'altro si prova a dividere le sue righe nei punti naturali (parentesi, barre,
// maiuscole a metà riga…). La divisione si fa nel testo, come la farebbe l'utente con «Spezza qui», e si annota
// in state.song.auto, così si vede che cosa è stato cambiato e si può annullare. Un annullamento resta valido
// (state.song.autoNo): quella riga non viene più divisa da sola.
function autoSig(key,side,orig){return key+'|'+side+'|'+orig;}
// Si divide da solo quando il testo arriva tutto insieme (incollato, trascinato o da file); mentre si scrive
// a mano no: la nota delle righe che non corrispondono offre «Dividi in automatico».
function autoPlanOf(s){
  if(!s||!s.hasIt||!s.hasEn||!s.it.length||!s.en.length||s.it.length===s.en.length)return null;
  const side=s.it.length<s.en.length?'it':'en',short=s[side],long=side==='it'?s.en:s.it;
  const plan=autoSplitPlan(short,long.length,long);
  return plan?{side:side,plan:plan}:null;
}
function autoSplitAll(m){
  const G=state.song,done=[],force=G.autoForce,arm=G.autoArm;
  G.autoForce=null;
  if($('c-it').value.trim()&&$('c-en').value.trim())G.autoArm=false;
  if(!arm&&!force)return done;
  Object.keys(m.secs).forEach(function(k){
    if(!arm&&k!==force)return;
    const s=m.secs[k];
    if(!s.hasIt||!s.hasEn||!s.it.length||!s.en.length||s.it.length===s.en.length)return;
    const side=s.it.length<s.en.length?'it':'en',short=s[side],long=side==='it'?s.en:s.it;
    const plan=autoSplitPlan(short,long.length,long);
    if(!plan)return;
    if(k!==force&&plan.some(function(e){return G.autoNo.indexOf(autoSig(k,side,short[e.j]))>=0;}))return;
    // dall'ultima riga alla prima, rileggendo il testo ogni volta: gli indici delle righe prima restano validi
    const mine=[];
    plan.slice().reverse().forEach(function(e){
      const box=sideBox(side),info=parseSongText(box.value.replace(/\r/g,''),side==='it'?'Italiano':'Inglese');
      box.value=editSongText(box.value.replace(/\r/g,''),info.lib,side==='it'?s.itKey:k,e.j,e.parts);
      mine.unshift({key:k,name:s.name,side:side,orig:short[e.j],parts:e.parts});
    });
    Array.prototype.push.apply(done,mine);   // nell'avviso, dall'alto in basso
  });
  return done;
}
// Accenti scritti con l'apostrofo nel testo italiano: si correggono nel testo (senza spostare il cursore)
// e si annotano. Non c'è Annulla: si può sempre correggere la riga toccandola.
function songAutoAccents(){
  const G=state.song,box=$('c-it'),v=box.value.replace(/\r/g,''),r=fixAccents(v);
  if(!r.changes.length)return;
  const focus=document.activeElement===box,c0=box.selectionStart,c1=box.selectionEnd;
  const shift=function(c){let d=0;r.changes.forEach(function(x){if(x.at+x.from.length<=c)d+=x.from.length-x.to.length;});return c-d;};
  box.value=r.text;
  if(focus)box.setSelectionRange(shift(c0),shift(c1));
  r.changes.forEach(function(x){
    if(!G.auto.some(function(a){return a.kind==='acc'&&a.from===x.from;}))G.auto.push({kind:'acc',side:'it',from:x.from,to:x.to});
  });
}
function fixWords(a){return a.ctx.map(function(w){return {from:w,to:w.split(a.mark).join(a.val)};});}
function autoRevert(i){
  const G=state.song,a=G.auto[i];if(!a)return;
  if(a.kind==='fix'){
    // si rimettono le lettere da confermare: la scheda chiede di nuovo
    const box=sideBox(a.side);pushUndo();
    fixWords(a).forEach(function(x){box.value=box.value.split(x.to).join(x.from);});
    G.fix[a.side]=(G.fix[a.side]||[]).concat([{mark:a.mark,suggest:a.suggest,ctx:a.ctx,manual:true}]);
    G.auto.splice(i,1);state.done=null;analyzeSong();toast('Lettere da confermare');return;
  }
  const box=sideBox(a.side),lang=a.side==='it'?'Italiano':'Inglese',key=libKey(a.side,a.key);
  let info=parseSongText(box.value.replace(/\r/g,''),lang),lines=(info.lib[key]||{}).lines||[],j=-1;
  for(let x=0;x+a.parts.length<=lines.length;x++)if(a.parts.every(function(p,y){return lines[x+y]===p;})){j=x;break;}
  pushUndo();
  if(j>=0){
    for(let n=1;n<a.parts.length;n++){
      info=parseSongText(box.value.replace(/\r/g,''),lang);
      box.value=mergeSongLines(box.value.replace(/\r/g,''),info.lib,key,j);
    }
    info=parseSongText(box.value.replace(/\r/g,''),lang);
    box.value=editSongText(box.value.replace(/\r/g,''),info.lib,key,j,[a.orig]);
  }
  G.autoNo.push(autoSig(a.key,a.side,a.orig));
  G.auto.splice(i,1);
  state.done=null;analyzeSong();toast('Divisione annullata');
}

// ---------- lingua nel riquadro sbagliato ----------
// Si guarda che lingua c'è in ogni riquadro (servono un po' di parole); se l'italiano è nel riquadro inglese
// (o il contrario) si propone di scambiarli. «Va bene così» vale finché i testi restano quelli.
function boxLang(t){
  const body=t.split('\n').filter(function(l){return !sectionHeader(l.trim());}).join('\n');
  if((body.match(/[a-zà-ÿ']+/gi)||[]).length<8)return null;
  return guessLang(body,'');
}
function swapPlan(itT,enT){
  const a=itT.trim()?boxLang(itT):'',b=enT.trim()?boxLang(enT):'';
  if(a==='en'&&b==='it')return {msg:'Sembra che i testi siano invertiti: l\'inglese è nel riquadro Italiano e l\'italiano nel riquadro Inglese.',btn:'Scambia i testi'};
  if(a==='en'&&b==='')return {msg:'Il testo nel riquadro Italiano sembra in inglese.',btn:'Spostalo in Inglese'};
  if(b==='it'&&a==='')return {msg:'Il testo nel riquadro Inglese sembra in italiano.',btn:'Spostalo in Italiano'};
  return null;
}
function paintSwap(itT,enT){
  const G=state.song,p=swapPlan(itT,enT),sig=hash(itT+'\u0001'+enT),bar=$('c-swap');
  const show=!!p&&G.swapNo!==sig;
  bar.hidden=!show;
  if(show){$('c-swap-t').textContent=p.msg;$('c-swap-btn').textContent=p.btn;}
}
function songSwap(){
  const G=state.song,a=$('c-it').value,b=$('c-en').value;
  pushUndo();
  $('c-it').value=b;$('c-en').value=a;
  const si=$('src-it'),se=$('src-en'),ti=si.textContent,hi=si.hidden;
  si.textContent=se.textContent;si.hidden=se.hidden;se.textContent=ti;se.hidden=hi;si.title=si.textContent;se.title=ti;
  G.fix={it:G.fix.en||[],en:G.fix.it||[]};
  G.auto=(G.auto||[]).filter(function(x){return x.kind==='fix';}).map(function(x){return Object.assign({},x,{side:x.side==='it'?'en':'it'});});
  G.touched=false;G.order=null;G.extra={};state.editing=null;state.done=null;
  analyzeSong();toast('Testi scambiati');
}
function analyzeSong(){
  const G=state.song;
  state.done=null;
  songAutoFix('it');songAutoFix('en');
  songAutoAccents();
  songFixRender('it');songFixRender('en');
  let itT=$('c-it').value,enT=$('c-en').value;
  $('c-wrap').classList.toggle('has-text',!!(itT.trim()||enT.trim()));
  paintSwap(itT,enT);
  if(!itT.trim()&&!enT.trim()){G.model=null;G.view=null;G.auto=[];renderSong();return;}
  let it=parseSongText(itT,'Italiano'),en=parseSongText(enT,'Inglese'),m=makeSong(it,en);
  const auto=autoSplitAll(m);
  if(auto.length){
    G.auto=G.auto.concat(auto);
    it=parseSongText($('c-it').value,'Italiano');en=parseSongText($('c-en').value,'Inglese');m=makeSong(it,en);
  }
  // le divisioni automatiche che non ci sono più nel testo (righe cambiate a mano) non si mostrano più
  G.auto=G.auto.filter(function(a){
    if(a.kind==='acc')return sideBox('it').value.indexOf(a.to)>=0;
    if(a.kind==='fix'){const t=sideBox(a.side).value;return fixWords(a).some(function(x){return t.indexOf(x.to)>=0;});}
    const lib=(a.side==='it'?it:en).lib,s=m.secs[a.key],l=lib[a.side==='it'&&s?s.itKey:a.key];
    return l&&a.parts.every(function(p){return l.lines.indexOf(p)>=0;});
  });
  m.itInfo=it;m.enInfo=en;
  Object.keys(G.extra).forEach(function(k){ensureSec(m,k);});
  if(!G.touched||!G.order)G.order=autoOrder(m.order);
  else G.order=G.order.filter(function(o){return m.secs[o.key];});
  G.model=m;
  if(!state.nameTouched&&m.title)$('nome').value=m.title+' - ITA + ENG';
  renderSong();
}

// ---------- che cosa mostrare ----------
// Tutto quello che l'app ha cambiato da sola in una sezione, in un unico riquadro
// Nelle canzoni ogni slide ha UN rigo: una riga che andrebbe a capo diventa più slide, divisa nei punti
// naturali (virgole, maiuscole…) o tra le parole, con pezzi il più possibile uguali. L'inglese resta lo stesso.
// Poi, se scelto nelle impostazioni, si toglie la punteggiatura a fine riga.
// parole che non chiudono bene una slide: articoli, preposizioni, congiunzioni
const ONE_ROW_WEAK={};('il lo la i gli le un uno una di a da in con su per tra fra e ed o che del della dei delle al alla nel nella mi ti si ci vi non ma se come the a an of to and or in on for with my your his her our their is are')
  .split(' ').forEach(function(w){ONE_ROW_WEAK[w]=1;});
function oneRowParts(text){
  if(fitLines(text)<=1)return null;
  const toks=[],re=/\S+/g;let m;
  while((m=re.exec(text)))toks.push(m.index);
  if(toks.length<2)return null;
  const nat={};splitPoints(text).forEach(function(c){nat[c.at]=c.cost;});
  const cuts=toks.slice(1),tot=text.length;
  for(let k=2;k<=4&&k<=toks.length;k++){
    let best=null;
    const pick=function(from,left,chosen){
      if(left===0){
        const pts=[0].concat(chosen.map(function(i){return cuts[i];})).concat([tot]),parts=[];
        for(let x=0;x+1<pts.length;x++)parts.push(text.slice(pts[x],pts[x+1]).trim());
        if(parts.some(function(p){return !p||fitLines(p)>1;}))return;
        let cost=chosen.reduce(function(c,i){
          const prev=(text.slice(0,cuts[i]).match(/(\S+)\s*$/)||['',''])[1].toLowerCase().replace(/[^\p{L}']/gu,'');
          return c+(nat[cuts[i]]!==undefined?nat[cuts[i]]:.35)+(ONE_ROW_WEAK[prev]?.6:0);
        },0);
        const avg=tot/parts.length;parts.forEach(function(p){cost+=Math.abs(p.length-avg)/tot;});
        if(!best||cost<best.cost)best={cost:cost,parts:parts};
        return;
      }
      for(let i=from;i<cuts.length;i++){chosen.push(i);pick(i+1,left-1,chosen);chosen.pop();}
    };
    pick(0,k-1,[]);
    if(best)return best.parts;
  }
  return null;
}
function stripEnd(t){return /\.\.\.[)"»”’]*$/.test(t)?t:t.replace(/\s*[,.;:]+(?=[)"»”’]*$)/,'');}
function oneRowSlides(r){
  const longs=[];
  if(r.error||r.blank||!r.slides)return longs;
  const out=[],punt=store('versi.punt')==='1';
  r.slides.forEach(function(sl){
    const parts=oneRowParts(sl.it[0]);
    if(parts){longs.push({orig:sl.it[0],parts:parts});parts.forEach(function(p){out.push({it:[p],en:sl.en});});}
    else out.push(sl);
  });
  r.longs=longs;
  r.slides=punt?out.map(function(sl){return {it:sl.it.map(stripEnd),en:sl.en.map(stripEnd)};}):out;
  return longs;
}
function autoBoxHtml(s,key,m,longs){
  const G=state.song,rows=[],undo=function(ai){return '<button type="button" class="link auto-undo" data-act="auto-undo" data-a="'+ai+'">Annulla</button>';};
  G.auto.forEach(function(a,ai){
    if(a.kind==='fix'){
      const lines=a.side==='it'?s.it:s.en,ws=fixWords(a).filter(function(x){return lines.some(function(l){return l.indexOf(x.to)>=0;});});
      if(!ws.length)return;
      rows.push('<li><div class="auto-what">Lettere del PDF '+(a.side==='it'?'italiano':'inglese')+' completate'+undo(ai)+'</div><div class="auto-fix">'+
        ws.map(function(x){return '<span>'+x.from.split(a.mark).map(h).join('<ins>'+h(a.val)+'</ins>')+'</span>';}).join('')+'</div></li>');
      return;
    }
    if(a.kind==='acc')return;
    if(a.key!==key)return;
    rows.push('<li><div class="auto-what">Riga '+(a.side==='it'?'italiana':'inglese')+' divisa in '+a.parts.length+undo(ai)+'</div>'+
      '<div class="auto-from">'+h(a.orig)+'</div><ol class="auto-to">'+a.parts.map(function(p){return '<li>'+h(p)+'</li>';}).join('')+'</ol></li>');
  });
  const acc=G.auto.filter(function(a){
    return a.kind==='acc'&&s.it.some(function(l){return new RegExp('(^|[^\\p{L}])'+a.to.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}])','u').test(l);});
  });
  if(acc.length)rows.push('<li><div class="auto-what">Accenti corretti</div><div class="auto-fix">'+acc.map(function(a){return '<span>'+h(a.from)+' → <ins>'+h(a.to)+'</ins></span>';}).join('')+'</div></li>');
  (longs||[]).forEach(function(x){
    rows.push('<li><div class="auto-what">Riga troppo lunga: divisa in '+x.parts.length+' slide</div>'+
      '<div class="auto-from">'+h(x.orig)+'</div><ol class="auto-to">'+x.parts.map(function(p){return '<li>'+h(p)+'</li>';}).join('')+'</ol></li>');
  });
  // intestazioni scritte in altro modo e ripetizioni (testi copiati da internet)
  [['it',m.itInfo&&m.itInfo.lib[s.itKey||key]],['en',m.enInfo&&m.enInfo.lib[key]]].forEach(function(x){
    const L=x[1],lang=x[0]==='it'?'italiano':'inglese';if(!L)return;
    (L.heads||[]).forEach(function(hd){rows.push('<li><div class="auto-what">Intestazione letta ('+lang+')</div><div class="auto-pair">«'+h(hd)+'» → '+h(s.name)+'</div></li>');});
    (L.reps||[]).forEach(function(r){
      rows.push('<li><div class="auto-what">Ripetizione ('+lang+')</div><div class="auto-pair">'+(r.sec?'«'+h(r.raw)+'»: la sezione si ripete '+r.n+' volte':'«'+h(r.raw)+'»: la riga va su '+r.n+' slide')+'</div></li>');
    });
  });
  (m.paired||[]).forEach(function(pp){
    if(pp.key===key)rows.push('<li><div class="auto-what">Sezione abbinata</div><div class="auto-pair">Inglese «'+h(pp.enName)+'» con italiano «'+h(pp.itName)+'»</div></li>');
  });
  return rows.length?'<b class="auto-h">Sistemato in automatico</b><ul class="auto-l">'+rows.join('')+'</ul>':'';
}
function songView(G){
  G.auto=G.auto||[];
  let m=G.model,blocks=[],items=[],errors=[],slides=0,nWarn=0,nMis=0,misSig=[],seen={},words=false;
  G.order.forEach(function(o,i){
    const s=m.secs[o.key],r=sectionSlides(s),notes=[],first=!seen[o.key]||o.key==='blank';seen[o.key]=1;
    const longs=oneRowSlides(r);
    if(first){
      const box=autoBoxHtml(s,o.key,m,longs);
      if(box)notes.push({k:'a',html:box});
      if(r.note){notes.push({k:'w',msg:r.note});nWarn++;}
    }
    if(r.error){if(first)notes.push({k:'e',msg:r.error});if(errors.indexOf(r.error)<0)errors.push(r.error);}
    else{
      if(r.mismatch.length&&first){notes.push(songMismatchNote(s,r));nWarn++;nMis++;misSig.push(s.key+r.counts.join('/'));}
      r.slides.forEach(function(sl,j){
      const rows=fitLines(sl.it[0]);
      if(rows>1&&first){
        notes.push({k:'w',msg:'Slide '+(j+1)+': la riga non entra in un rigo e non c\'è un punto dove dividerla'});
        nWarn++;
      }
      });
    }
    // la prima slide è sempre lo sfondo e la seconda ha già le parole: le slide vuote prima delle parole non si mettono
    const skip=!!r.blank&&!words;
    if(!r.blank&&!r.error)words=true;
    if(skip)notes.unshift({k:'a',html:'<b class="auto-h">Non sarà nella presentazione</b>Dopo lo sfondo vengono subito le parole: le slide vuote all\'inizio non si mettono.'});
    else{
      slides+=r.blank?1:r.slides.length;
      blocks.push({key:o.key,name:s.name,type:s.type,blank:!!r.blank,slides:r.slides,error:r.error});
    }
    items.push({o:o,s:s,r:r,notes:notes,i:i,n:G.order.length,first:first,skip:skip});
  });
  let pend=0;
  Object.keys(m.secs).forEach(function(k){m.secs[k].it.concat(m.secs[k].en).forEach(function(l){if(FIX_MARK.test(l))pend++;});});
  if(pend){const msg='Ci sono lettere del PDF da confermare ({?1}…)';if(errors.indexOf(msg)<0)errors.push(msg);}
  const info=[];
  if(m.chords.length)info.push(pl(m.chords.length,'riga di accordi tolta','righe di accordi tolte')+' ('+m.chords.filter(function(c,i,a){return a.indexOf(c)===i;}).slice(0,6).join(', ')+')');
  if(m.strays.length){nWarn++;info.push('Righe fuori da una sezione: "'+m.strays.slice(0,3).join('" · "')+'"');}
  m.warns.forEach(function(w){nWarn++;info.push(w);});
  [['italiano',m.itInfo],['inglese',m.enInfo]].forEach(function(x){
    if(x[1]&&x[1].junk&&x[1].junk.length)info.push('Righe tolte dal testo '+x[0]+' (non sono da cantare): "'+x[1].junk.slice(0,4).join('" · "')+'"'+(x[1].junk.length>4?' …':''));
  });
  (m.unusedIt||[]).forEach(function(n){nWarn++;info.push('Sezione italiana «'+n+'» non usata: nel testo inglese non c\'è (comanda l\'inglese). Puoi aggiungerla dall\'elenco.');});
  return {items:items,blocks:blocks,errors:errors,slides:slides,nWarn:nWarn,nMis:nMis,misSig:misSig.join('|'),info:info};
}

function lineHtml(side,key,gi,text,shown){
  const ed=state.editing,m=state.song.model,sc=m&&m.secs[key],last=!sc||gi>=(side==='it'?sc.it.length:sc.en.length)-1;
  if(ed&&ed.key===key&&ed.side===side&&ed.i===gi)
    return '<span class="editor"><input class="ed-in" type="text" value="'+h(text)+'" aria-label="Modifica la riga" spellcheck="false"><span class="ed-btns"><button type="button" class="btn small primary" data-act="ed-save">Salva</button><button type="button" class="btn small" data-act="ed-split">Spezza qui</button><button type="button" class="btn small" data-act="ed-merge"'+(last?' disabled':'')+'>Unisci con la successiva</button><button type="button" class="btn small ghost" data-act="ed-cancel">Annulla</button></span><span class="ed-hint">Cursore dove andare a capo, poi «Spezza qui». Invio salva, Esc annulla.</span></span>';
  return '<button type="button" class="ln" data-act="edit" data-side="'+side+'" data-i="'+gi+'" title="Correggi o spezza la riga" aria-label="Correggi o spezza la riga: '+h(text)+'"><span class="tx">'+markFix(h(shown))+'</span><span class="pen">'+ICON.pen+'</span></button>';
}
function markFix(x){return x.replace(/\{\?\d+\}/g,function(mk){return '<mark class="fxm">'+mk+'</mark>';});}
function songPairsHtml(s,r){
  if(r.enOnly){
    let o='<div class="pairs en-only"><div class="ph" style="grid-area:1/1">Slide (inglese: manca l\'italiano)</div><div class="ph" style="grid-area:1/2">Note (inglese)</div>';
    r.slides.forEach(function(sl,j){
      o+='<div class="cell it" style="grid-area:'+(j+2)+'/1"><span class="no">'+(j+1)+'</span><span class="ln ro"><span class="tx">'+markFix(h(sl.it[0].toUpperCase()))+'</span></span></div>';
      o+='<div class="cell en" style="grid-area:'+(j+2)+'/2">'+lineHtml('en',s.key,j,sl.en[0],sl.en[0])+'</div>';
    });
    return o+'</div>';
  }
  let out='<div class="pairs"><div class="ph" style="grid-area:1/1">Slide (italiano)</div><div class="ph" style="grid-area:1/2">Note (inglese)</div>',row=2,slideNo=0,k;
  r.groups.forEach(function(g){
    const rows=g.it.length,mis=g.it.length!==g.en.length,cls=mis?' mis':'';
    g.it.forEach(function(l,j){
      const lg=(r.longs||[]).filter(function(x){return x.orig===l;})[0],n0=slideNo+1;
      slideNo+=lg?lg.parts.length:1;
      out+='<div class="cell it'+cls+(lg?' split':'')+'" style="grid-area:'+(row+j)+'/1"><span class="no">'+(lg?n0+'-'+slideNo:n0)+'</span>'+lineHtml('it',s.key,g.itFrom-1+j,l,l.toUpperCase())+(lg?'<span class="mtag">Non entra in un rigo: diventa '+lg.parts.length+' slide</span>':'')+'</div>';
    });
    let html='<div class="cell en'+cls+'" style="grid-area:'+row+'/2/span '+rows+'">';
    g.en.forEach(function(l,j){html+=lineHtml('en',s.key,g.enFrom-1+j,l,l);});
    if(mis)html+='<span class="mtag">'+(g.it.length>g.en.length?pl(g.it.length,'riga italiana','righe italiane')+' per '+pl(g.en.length,'riga inglese','righe inglesi'):pl(g.en.length,'riga inglese','righe inglesi')+' per '+pl(g.it.length,'riga italiana','righe italiane'))+'</span>';
    out+=html+'</div>';
    row+=rows;
  });
  return out+'</div>';
}
function misRange(a,b){return a===b?String(a):a+'-'+b;}
function cut(t){t=String(t);return t.length>38?t.slice(0,38)+'…':t;}
// dove le righe non corrispondono, in parole
function songMismatchNote(s,r){
  const items=r.mismatch.map(function(g){
    const it=g.it.map(function(l){return '«'+cut(l)+'»';}).join(' · '),en=g.en.map(function(l){return '«'+cut(l)+'»';}).join(' · ');
    return g.it.length>g.en.length
      ?'Righe italiane '+misRange(g.itFrom,g.itTo)+' ('+it+') ↔ riga inglese '+misRange(g.enFrom,g.enTo)+' ('+en+')'
      :'Righe inglesi '+misRange(g.enFrom,g.enTo)+' ('+en+') ↔ riga italiana '+misRange(g.itFrom,g.itTo)+' ('+it+')';
  });
  return {k:'w',html:'<b>'+r.counts[0]+' righe italiane, '+r.counts[1]+' inglesi</b><ul class="mis-l">'+items.map(function(x){return '<li>'+h(x)+'</li>';}).join('')+'</ul><span class="mis-h">Tocca una riga per spezzarla o unirla.'+(autoPlanOf(s)?' <button type="button" class="link" data-act="auto-do" data-k="'+h(s.key)+'">Dividi in automatico</button>':'')+'</span>'};
}
// lettere del PDF da confermare, dentro la sezione dove si trovano
function songFixInline(sec){
  const G=state.song;let rows='';
  ['it','en'].forEach(function(side){
    (G.fix[side]||[]).forEach(function(u,i){
      if(!sec[side].some(function(l){return l.indexOf(u.mark)>=0;}))return;
      rows+='<div class="fx-row"><span class="fx-ctx">'+(side==='it'?'Italiano':'Inglese')+': '+markFix(u.ctx.map(h).join(' · '))+'</span><span class="fx-arrow">→</span><input class="fx-in" type="text" data-side="'+side+'" data-i="'+i+'" value="'+h(u.suggest||'')+'" aria-label="Lettere al posto di '+h(u.mark)+'" spellcheck="false"><button type="button" class="btn small primary" data-act="fx-one" data-side="'+side+'" data-i="'+i+'">Conferma</button></div>';
    });
  });
  return rows?'<div class="fx-inline"><b>Lettere del PDF che non si leggono</b><span class="fx-h">Controlla la proposta e conferma.</span>'+rows+'</div>':'';
}
function songFixOne(side,i,val){
  const G=state.song,u=(G.fix[side]||[])[i],box=sideBox(side);
  val=String(val||'').trim();if(!u)return;
  if(!val){toast('Scrivi le lettere al posto di '+u.mark);return;}
  pushUndo();
  box.value=box.value.split(u.mark).join(val);
  G.fix[side].splice(i,1);state.done=null;analyzeSong();toast('Corretto');
}
function songCardHtml(c){
  const s=c.s,btn=function(act,label,icon,dis){return '<button type="button" class="ib" data-act="'+act+'" aria-label="'+label+': '+h(s.name)+'" title="'+label+'"'+(dis?' disabled':'')+'>'+icon+'</button>';};
  const acts='<span class="acts">'+btn('up','Sposta su',ICON.up,c.i===0)+btn('down','Sposta giù','<span class="flip">'+ICON.up+'</span>',c.i===c.n-1)+btn('dup','Duplica',ICON.copy,false)+btn('del','Elimina',ICON.trash,false)+'</span>';
  const meta=c.skip?'non inclusa':c.r.blank?'slide vuota':(c.r.error?'da sistemare':pl(c.r.slides.length,'slide','slide'));
  const body=c.r.blank?'':(c.first?(state.song.vista==='preview'?songPreviewHtml(s,c.r):songPairsHtml(s,c.r)):'<p class="same">Come la prima «'+h(s.name)+'»</p>');
  const notes=(c.notes.length?'<ul class="notes">'+c.notes.map(noteHtml).join('')+'</ul>':'')+(c.first?songFixInline(s):'');
  const cls=c.notes.some(function(n){return n.k==='e';})?' err':(c.notes.some(function(n){return n.k!=='a';})?' has-warn':'')+(c.first?'':' copy');
  const gap='<button type="button" class="gap-add" data-act="blank-after" aria-label="Aggiungi una slide vuota dopo «'+h(s.name)+'»" title="Aggiungi una slide vuota qui">'+ICON.plus+'<span>Slide vuota</span></button>';
  return '<article class="pc song'+cls+(s.type==='blank'?' blank':'')+(c.skip?' skipped':'')+'" style="--sc:'+(SONG_COL[s.type]||'#9aa3ad')+'"><header class="pc-h"><span class="grip" title="Trascina per spostare" aria-hidden="true">'+ICON.grip+'</span><h3>'+h(s.name)+'</h3><span class="meta">'+meta+'</span>'+acts+'</header>'+notes+body+'</article>'+gap;
}

function renderSong(){
  const G=state.song,m=G.model;
  let itN=0,enN=0;
  $('c-empty').hidden=!!m;$('c-review').hidden=!m;
  if(!m){
    reconcile($('c-list'),[],'c-');
    $('c-count').textContent='';$('c-count').className='count';$('c-bgcard').hidden=true;
    G.view=null;state.counts={err:0,warn:0,slides:0,passages:0};renderDock();paintUndo();draftQueue();return;
  }
  const v=G.view=songView(G);
  // la prima slide: lo sfondo (il video), sempre e solo lì
  const bc=$('c-bgcard'),vn=$('c-vname').value.trim()||'Sfondo 1.mov',hasFrame=!!store('versi.videoFrame');
  const bk=vn+'|'+hasFrame+'|'+G.vista;
  if(bc._k!==bk){
    bc._k=bk;
    bc.className='pc song bgcard'+(G.vista==='preview'?'':' tbl');
    bc.innerHTML='<header class="pc-h"><h3>Sfondo</h3><span class="meta">slide 1 · sempre la prima</span></header>'+
      '<div class="sprev"><figure class="sp"><div class="sl vid"><span class="vname">'+h(vn)+'</span></div></figure></div>'+
      (hasFrame?'':'<p class="bg-h">Per vedere il video qui, sceglilo in Impostazioni → Canzoni.</p>');
  }
  bc.hidden=false;
  itN=Object.keys(m.itInfo.lib).length;enN=Object.keys(m.enInfo.lib).length;
  $('c-count').textContent='IT '+pl(itN,'sezione','sezioni')+' · EN '+pl(enN,'sezione','sezioni');
  $('c-count').className='count '+(itN&&enN?'ok':'');

  // elenco delle sezioni
  const items=v.items.map(function(c,idx){
    const sig=hash(JSON.stringify([c.s.name,c.s.it,c.s.en,c.r.error,c.notes,c.i,c.n,c.first,c.skip,state.song.vista,state.song.fix,store('versi.punt'),c.r.slides,state.editing&&state.editing.key===c.s.key?state.editing:0]));
    return {key:c.o.id,sig:sig,pid:idx,html:songCardHtml(c)};
  });
  reconcile($('c-list'),items,'c-');

  // riepilogo
  const nErr=v.errors.length,nWarn=v.nWarn,st=nErr?'err':(nWarn?'warn':'ok'),sum=$('c-sum'),sic=$('c-sum-ic');
  if(sum.getAttribute('data-state')!==st||!sic.innerHTML){
    sum.setAttribute('data-state',st);
    sic.innerHTML=st==='ok'?ICON.check:(st==='warn'?ICON.warn:ICON.err);
    replay(sic,'pop');
  }
  $('c-sum-t').textContent=v.blocks.length?pl(v.blocks.length,'sezione','sezioni')+' · '+pl(v.slides,'slide','slide'):'Nessuna sezione';
  $('c-sum-p').textContent=nErr?v.errors[0]:(nWarn?pl(nWarn,'punto','punti')+' da controllare':'Tutto a posto');
  $('c-sum-go').hidden=!(nErr||nWarn);

  // aggiungere sezioni, cambiare ordine
  let sel=$('c-add'),keep=sel.value,opts='';
  Object.keys(m.secs).forEach(function(k){opts+='<option value="'+h(k)+'">'+h(m.secs[k].name)+'</option>';});
  ['intro','inst','tag','blank'].forEach(function(k){if(!m.secs[k])opts+='<option value="'+k+'">'+h(secName(k,0))+'</option>';});
  if(sel._o!==opts){sel.innerHTML=opts;sel._o=opts;if(keep)sel.value=keep;}
  const curKeys=G.order.map(function(o){return o.key;}).join(',');
  const arr=m.arrangement,arrKeys=arr?arr.keys.join(','):'';
  $('c-ord-en').hidden=!G.touched;
  $('c-ord-hd').hidden=!(arr&&arrKeys!==curKeys);
  $('c-ord-hd').title=arr?'Ordine indicato: '+arr.src:'';

  // note
  $('c-info').hidden=!v.info.length;
  $('c-info-s').textContent=pl(v.info.length,'nota','note');
  $('c-info-l').innerHTML=v.info.map(function(x){return '<li>'+h(x)+'</li>';}).join('');
  state.counts={err:nErr,warn:nWarn,slides:v.slides,passages:v.blocks.length};
  renderDock();
  paintUndo();draftQueue();
}

// ---------- barra Scarica ----------
function renderDockSong(){
  const G=state.song,btn=$('dlbtn'),v=G.view;
  $('dlpro').hidden=true;
  const s=state.busy?'work':(state.done?'done':'idle');
  const mis=v&&v.nMis?v.nMis:0;
  if(v&&G.misSigSeen!==v.misSig){G.misSigSeen=v.misSig;$('ack').checked=false;}      // righe cambiate: la conferma vale da capo
  $('ackwrap').hidden=!mis;
  if(mis)$('acktext').textContent=mis===1?'Ho controllato le righe: scarica comunque':'Ho controllato le '+mis+' sezioni: scarica comunque';
  btn.setAttribute('data-state',s);
  qs('.dl-t',btn).textContent=s==='work'?'Preparo…':(s==='done'?'Scaricato':'Scarica');
  if(!v||!v.blocks.length){btn.disabled=true;dockSay('','','');return;}
  if(v.errors.length){btn.disabled=true;dockSay('bad',ICON.err,v.errors[0]);return;}
  btn.disabled=state.busy||(mis>0&&!$('ack').checked);
  if(mis&&!$('ack').checked&&!state.done){dockSay('warn',ICON.warn,'Righe non in pari: conferma per scaricare');return;}
  if(state.done){dockSay('ok',ICON.check,(state.verified?'Scaricato e controllato':'Scaricato')+'. Trascinalo in ProPresenter.');return;}
  if(v.nWarn)dockSay('warn',ICON.warn,pl(v.nWarn,'punto','punti')+' da controllare');
  else dockSay('ok',ICON.check,'Pronto');
}
function downloadSong(){
  const G=state.song,v=G.view;
  if(!v||v.errors.length||!v.blocks.length||state.busy||(v.nMis&&!$('ack').checked))return;
  state.busy=true;renderDock();
  setTimeout(function(){
    try{
      const nm=nome(),o=songOpts(),bytes=buildSongFile(v.blocks,nm,o);
      const problems=verifySongFile(bytes,v.blocks,{video:o.video,font:o.font});
      if(problems.length)throw new Error('il controllo finale ha trovato una differenza. '+problems[0]);
      const fname=nm.replace(/[\/:\\]/g,'-')+'.pro';
      saveBlob(bytes,fname);state.done=fname;state.verified=true;toast('Scaricato');
    }catch(e){
      state.done=null;state.verified=false;
      const st=$('dlstatus');st._k='';st.className='status bad';st.innerHTML=ICON.err+'<span>Non scarico il file perché non è sicuro ('+h(e&&e.message||e)+'). Riprova, e se succede ancora avvisa chi mantiene la pagina.</span>';
      state.busy=false;$('dlbtn').setAttribute('data-state','idle');qs('.dl-t',$('dlbtn')).textContent='Scarica';
      return;
    }
    state.busy=false;renderDock();
  },reduced()?0:500);
}

