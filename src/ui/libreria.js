// ---------- raccolte salvate: sfondi, immagini tra i passi, caratteri ----------
// Ogni file caricato resta nella raccolta del suo riquadro. Toccando «Scegli»/«Cambia» si apre una fila che scorre
// di lato: prima il «+» per aggiungerne uno, poi quelli salvati dal più usato di recente al meno recente.
// Stanno nel browser (IndexedDB), chiavi 'lib:bg', 'lib:sep', 'lib:font'.
// state.lib[k] = [{id,name,type,bytes,w,h,used,url}]  (per i caratteri: family, postscript, style, face)
// Dei video di sfondo delle canzoni si tengono solo nome, durata, dimensioni e un fotogramma (il file è troppo grande
// e la presentazione lo richiama per nome).
const LIB_KINDS=['bg','sep','font','video'];
function libList(k){return (state.lib&&state.lib[k])||[];}
function libSort(k){state.lib[k]=libList(k).slice().sort(function(a,b){return (b.used||0)-(a.used||0);});}
function libSave(k){
  if(k==='video')return DB.set('lib:video',libList(k).map(function(x){return {id:x.id,name:x.name,duration:x.duration,w:x.w,h:x.h,frame:x.frame,used:x.used};}));
  return DB.set('lib:'+k,libList(k).map(function(x){
    const o={id:x.id,name:x.name,type:x.type,bytes:x.bytes,w:x.w,h:x.h,used:x.used};
    if(k==='font'){o.family=x.family;o.postscript=x.postscript;o.style=x.style;}
    return o;
  }));
}
function libItem(k,v){
  if(k==='video')return {id:v.id||('v'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),name:v.name,duration:v.duration||0,w:v.w||0,h:v.h||0,frame:v.frame||null,url:v.frame||null,used:v.used||0};
  const bytes=new Uint8Array(v.bytes);
  const it={id:v.id||('i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),name:v.name,type:v.type||'image/png',bytes:bytes,w:v.w,h:v.h,used:v.used||0};
  if(k==='font'){
    it.family=v.family;it.postscript=v.postscript;it.style=v.style;
    // ogni carattere salvato si vede nella sua miniatura con il suo disegno
    try{it.face=new FontFace('SPLib'+it.id,bytes.slice().buffer);it.face.load().then(function(f){document.fonts.add(f);}).catch(function(){});}catch(e){}
  }else it.url=URL.createObjectURL(new Blob([bytes],{type:it.type}));
  return it;
}
function sameBytes(a,b){
  if(!a||!b||a.length!==b.length)return false;
  for(let i=0;i<a.length;i+=Math.max(1,a.length>>8))if(a[i]!==b[i])return false;   // campione: basta per riconoscere lo stesso file
  return a[a.length-1]===b[b.length-1];
}
// che cosa è in uso in un riquadro, con il nome e i byte del file
function libInUse(k){
  if(k==='video'){
    const i=state.song.videoInfo,n=$('c-vname').value.trim()||VIDEO_STD;
    return {name:n,duration:i&&i.name===n?i.duration:0,w:i&&i.name===n?i.w:0,h:i&&i.name===n?i.h:0,frame:store('versi.videoFrame')||null};
  }
  if(k==='font'){const f=state.font;return f?{name:f.fileName,bytes:f.bytes,family:f.family,postscript:f.postscript,style:f.style,type:'font'}:null;}
  return state.img[k];
}
function libFind(k,im){
  if(k==='video')return im?libList(k).filter(function(x){return x.name===im.name;})[0]||null:null;
  return im?libList(k).filter(function(x){return x.name===im.name&&sameBytes(x.bytes,im.bytes);})[0]||null:null;}
// mette un file nella raccolta (se c'è già non lo ripete) e lo segna come appena usato
function libAdd(k,im,touch){
  if(!state.lib||!im)return null;
  let it=libFind(k,im);
  if(!it){it=libItem(k,im);it.used=Date.now();state.lib[k]=[it].concat(libList(k));}
  else{
    if(touch!==false)it.used=Date.now();
    if(k==='video'&&(im.frame||im.duration)){it.frame=im.frame||it.frame;it.url=it.frame;it.duration=im.duration||it.duration;it.w=im.w||it.w;it.h=im.h||it.h;}
  }
  libSort(k);libSave(k).catch(function(){});
  if(libOpen===k)paintLib(k);
  return it;
}
function libUse(k,id){
  const it=libList(k).filter(function(x){return x.id===id;})[0];if(!it)return;
  it.used=Date.now();libSort(k);libSave(k).catch(function(){});
  libClose();
  if(k==='video'){
    $('c-vname').value=it.name;$('c-bgcard')._k='';
    setVideoInfo(it.name===VIDEO_STD?null:{name:it.name,duration:it.duration,w:it.w,h:it.h});
    store('versi.videoFrame',it.frame||null);paintVideoFrame();
    toast('Video di sfondo: '+it.name);
    return;
  }
  if(k==='font'){
    applyFontBytes(it.bytes,it.name,false).then(function(){DB.set('font',{name:it.name,bytes:it.bytes}).catch(function(){});})
      .catch(function(){toast('Non riesco a usare «'+it.name+'».');});
    return;
  }
  const old=state.img[k];if(old)URL.revokeObjectURL(old.url);
  state.img[k]={name:it.name,type:it.type,bytes:it.bytes,url:URL.createObjectURL(new Blob([it.bytes],{type:it.type})),w:it.w,h:it.h,remembered:true};
  remember(k,state.img[k]);
  state.done=null;uniqueNames();render();replay($('th-'+k),'pop');
}
function libDel(k,id){
  const it=libList(k).filter(function(x){return x.id===id;})[0];if(!it)return;
  if(!confirm('Togliere «'+it.name+'» da quelli salvati?'))return;
  if(it.url)URL.revokeObjectURL(it.url);
  if(it.face)try{document.fonts['delete'](it.face);}catch(e){}
  state.lib[k]=libList(k).filter(function(x){return x.id!==id;});
  libSave(k).catch(function(){});
  paintLib(k);toast('Tolto da quelli salvati');
}
function libThumb(k,x){
  if(k==='video')return x.frame?'<span class="lib-th" style="background-image:url(&quot;'+x.frame+'&quot;)"></span>':'<span class="lib-th vid">'+ICON.image+'</span>';
  if(k==='font')return '<span class="lib-th font" style="font-family:&quot;SPLib'+h(x.id)+'&quot;,sans-serif">Aa</span>';
  return '<span class="lib-th" style="background-image:url(&quot;'+x.url+'&quot;)"></span>';
}
function libLabel(k,x){return k==='font'?(x.family||x.name)+(x.style&&!/^regular$/i.test(x.style)?' '+x.style:''):x.name.replace(/\.[^.]+$/,'');}
function paintLib(k){
  const box=$('lib-'+k);if(!box)return;
  // quello in uso c'è sempre nella fila, anche se era stato tolto
  const use=libInUse(k);if(use&&!libFind(k,use))libAdd(k,use,true);
  let acc;const cur=libFind(k,use),list=libList(k);acc=k==='font'?'.ttf,.otf,.woff,.ttc,font/ttf,font/otf,font/woff':'image/*';
  if(k==='video')acc='video/*,.mov,.mp4,.m4v';
  let o='<div class="lib-g"><label class="lib-i lib-add"><input class="sr" type="file" data-add="'+k+'" accept="'+acc+'"><span class="lib-th">'+ICON.plus+'</span><span class="lib-n">'+(k==='font'||k==='video'?'Carica nuovo':'Carica nuova')+'</span></label>';
  list.forEach(function(x){
    const on=cur&&cur.id===x.id,lab=libLabel(k,x);
    o+='<div class="lib-i'+(on?' on':'')+'"><button type="button" class="lib-pick" data-id="'+h(x.id)+'" aria-pressed="'+!!on+'" aria-label="Usa '+h(lab)+'" title="'+h(x.name)+'">'+
      libThumb(k,x)+(on?'<span class="lib-ok">'+ICON.check+'</span>':'')+'<span class="lib-n">'+h(lab)+'</span></button>'+
      '<button type="button" class="lib-del" data-del="'+h(x.id)+'" aria-label="Togli '+h(lab)+' da quelli salvati" title="Togli da quelli salvati">×</button></div>';
  });
  o+='</div>';
  if(!list.length)o+='<p class="lib-empty">'+(k==='video'?'Nessun video salvato.':k==='font'?'Nessun carattere salvato: caricane uno, resterà qui per le prossime volte.':'Nessuna immagine salvata: caricane una, resterà qui per le prossime volte.')+'</p>';
  const sc=qs('.lib-g',box),left=sc?sc.scrollLeft:0;
  box.innerHTML=o;
  qs('.lib-g',box).scrollLeft=left;
}
let libOpen=null;
function libToggle(k){
  if(libOpen===k){libClose();return;}
  libClose();libOpen=k;
  paintLib(k);
  const box=$('lib-'+k);
  box.hidden=false;$('pick-'+k).setAttribute('aria-expanded','true');$('slot-'+k).classList.add('open');
  qs('.lib-g',box).scrollLeft=0;
  const f=qs('.lib-pick[aria-pressed="true"]',box)||qs('.lib-add input',box);
  if(f&&f.focus)f.focus({preventScroll:true});
  box.scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'});
}
function libClose(){
  LIB_KINDS.forEach(function(k){$('lib-'+k).hidden=true;$('pick-'+k).setAttribute('aria-expanded','false');$('slot-'+k).classList.remove('open');});
  libOpen=null;
}
// le coppie salvate della versione 3.9 diventano immagini delle due raccolte
function libMigrate(){
  return DB.get('sets').then(function(sets){
    if(!Array.isArray(sets)||!sets.length)return;
    return Promise.all(sets.map(function(s){return DB.get('set:'+s.id).catch(function(){return null;});})).then(function(all){
      all.forEach(function(v){if(v)['bg','sep'].forEach(function(k){if(v[k])libAdd(k,v[k],false);});});
      sets.forEach(function(s){DB.del('set:'+s.id).catch(function(){});});
      return DB.del('sets');
    });
  }).catch(function(){});
}
function libLoad(){
  return Promise.all(LIB_KINDS.map(function(k){
    return DB.get('lib:'+k).then(function(v){
      const arr=Array.isArray(v)?v:[],n=arr.length;
      // chi non ha ancora la data d'uso tiene l'ordine di prima
      state.lib[k]=libList(k).concat(arr.map(function(x,i){const it=libItem(k,x);if(!it.used)it.used=n-i;return it;})
        .filter(function(x){return !libFind(k,x);}));
      libSort(k);libSave(k).catch(function(){});
    }).catch(function(){});
  })).then(libMigrate).then(function(){
    // quello in uso entra nella raccolta, così non si perde quando se ne sceglie un altro
    LIB_KINDS.forEach(function(k){const u=libInUse(k);if(u&&!libFind(k,u))libAdd(k,u,true);});
  });
}
function bindLib(){
  state.lib={bg:[],sep:[],font:[]};
  LIB_KINDS.forEach(function(k){
    qs('.chev',$('pick-'+k)).innerHTML=ICON.chev;
    $('pick-'+k).addEventListener('click',function(){libToggle(k);});
    const th=$(k==='font'?'f-prev':k==='video'?'c-vthumb':'th-'+k);if(th)th.addEventListener('click',function(){libToggle(k);});
    const box=$('lib-'+k);
    box.addEventListener('click',function(e){
      const d=e.target.closest('[data-del]');if(d){libDel(k,d.getAttribute('data-del'));return;}
      const p=e.target.closest('[data-id]');if(p)libUse(k,p.getAttribute('data-id'));
    });
    box.addEventListener('change',function(e){
      const inp=e.target.closest('[data-add]');if(!inp)return;
      if(k==='font')setFontFile(inp.files[0]);else if(k==='video')setVideoFile(inp.files[0]);else setImage(k,inp.files[0]);
      inp.value='';libClose();
    });
    box.addEventListener('keydown',function(e){
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();libClose();$('pick-'+k).focus();}
      else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        const all=qsa('.lib-add input,.lib-pick',box),i=all.indexOf(document.activeElement);
        if(i<0)return;e.preventDefault();
        const n=all[Math.max(0,Math.min(all.length-1,i+(e.key==='ArrowRight'?1:-1)))];n.focus();
        n.closest('.lib-i').scrollIntoView({inline:'nearest',block:'nearest',behavior:reduced()?'auto':'smooth'});
      }
    });
    // rotellina del mouse: la fila scorre di lato
    box.addEventListener('wheel',function(e){
      const g=qs('.lib-g',box);if(!g||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      const max=g.scrollWidth-g.clientWidth;if(max<=0)return;
      const to=Math.max(0,Math.min(max,g.scrollLeft+e.deltaY));if(to===g.scrollLeft)return;
      e.preventDefault();g.scrollLeft=to;
    },{passive:false});
  });
}
