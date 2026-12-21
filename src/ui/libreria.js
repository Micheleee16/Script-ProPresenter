// ---------- raccolta di immagini salvate, una per riquadro (sfondo, tra i passi) ----------
// Ogni immagine caricata resta nella raccolta del suo riquadro; toccando il riquadro si apre la tendina con
// tutte quelle salvate e si sceglie quella dell'occasione. Stanno nel browser (IndexedDB), chiave 'lib:bg'/'lib:sep'.
// state.lib[k] = [{id,name,type,bytes,w,h,url}]
function libList(k){return (state.lib&&state.lib[k])||[];}
function libSave(k){return DB.set('lib:'+k,libList(k).map(function(x){return {id:x.id,name:x.name,type:x.type,bytes:x.bytes,w:x.w,h:x.h};}));}
function libItem(v){
  const bytes=new Uint8Array(v.bytes);
  return {id:v.id||('i'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),name:v.name,type:v.type||'image/png',bytes:bytes,w:v.w,h:v.h,url:URL.createObjectURL(new Blob([bytes],{type:v.type||'image/png'}))};
}
function sameBytes(a,b){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i+=Math.max(1,a.length>>8))if(a[i]!==b[i])return false;   // campione: basta per riconoscere lo stesso file
  return a[a.length-1]===b[b.length-1];
}
// aggiunge un'immagine alla raccolta (se c'è già la stessa, non la ripete) e dice quale voce è
function libAdd(k,im){
  const list=libList(k);
  let it=list.filter(function(x){return x.name===im.name&&sameBytes(x.bytes,im.bytes);})[0];
  if(!it){it=libItem(im);list.unshift(it);state.lib[k]=list;libSave(k).catch(function(){});}
  return it;
}
function libCurrent(k){
  const im=state.img[k];if(!im)return null;
  return libList(k).filter(function(x){return x.name===im.name&&sameBytes(x.bytes,im.bytes);})[0]||null;
}
function libUse(k,id){
  const it=libList(k).filter(function(x){return x.id===id;})[0];if(!it)return;
  const old=state.img[k];if(old)URL.revokeObjectURL(old.url);
  state.img[k]={name:it.name,type:it.type,bytes:it.bytes,url:URL.createObjectURL(new Blob([it.bytes],{type:it.type})),w:it.w,h:it.h,remembered:true};
  remember(k,state.img[k]);
  state.done=null;uniqueNames();libClose();render();replay($('th-'+k),'pop');
}
function libDel(k,id){
  const it=libList(k).filter(function(x){return x.id===id;})[0];if(!it)return;
  if(!confirm('Togliere «'+it.name+'» dalle immagini salvate?'))return;
  URL.revokeObjectURL(it.url);
  state.lib[k]=libList(k).filter(function(x){return x.id!==id;});
  libSave(k).catch(function(){});
  paintLib(k);toast('Tolta dalle immagini salvate');
}
function paintLib(k){
  const box=$('lib-'+k);if(!box)return;
  const cur=libCurrent(k),list=libList(k);
  let o='<div class="lib-g">';
  list.forEach(function(x){
    const on=cur&&cur.id===x.id;
    o+='<div class="lib-i'+(on?' on':'')+'"><button type="button" class="lib-pick" data-id="'+h(x.id)+'" aria-pressed="'+!!on+'" aria-label="Usa '+h(x.name)+'" title="'+h(x.name)+'">'+
      '<span class="lib-th" style="background-image:url(&quot;'+x.url+'&quot;)">'+(on?'<span class="lib-ok">'+ICON.check+'</span>':'')+'</span><span class="lib-n">'+h(x.name.replace(/\.[^.]+$/,''))+'</span></button>'+
      '<button type="button" class="lib-del" data-del="'+h(x.id)+'" aria-label="Togli '+h(x.name)+' dalle immagini salvate" title="Togli dalle salvate">×</button></div>';
  });
  o+='<label class="lib-i lib-add"><input class="sr" type="file" data-add="'+k+'" accept="image/*"><span class="lib-th">'+ICON.plus+'</span><span class="lib-n">Carica nuova</span></label></div>';
  if(!list.length)o='<p class="lib-empty">Nessuna immagine salvata: caricane una, resterà qui per le prossime volte.</p>'+o;
  box.innerHTML=o;
}
let libOpen=null;
function libToggle(k){
  if(libOpen===k){libClose();return;}
  libClose();libOpen=k;
  paintLib(k);
  $('lib-'+k).hidden=false;$('pick-'+k).setAttribute('aria-expanded','true');$('slot-'+k).classList.add('open');
  const f=qs('.lib-pick[aria-pressed="true"]',$('lib-'+k))||qs('.lib-pick,.lib-add input',$('lib-'+k));
  if(f&&f.focus)f.focus({preventScroll:true});
  $('lib-'+k).scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'});
}
function libClose(){
  ['bg','sep'].forEach(function(k){$('lib-'+k).hidden=true;$('pick-'+k).setAttribute('aria-expanded','false');$('slot-'+k).classList.remove('open');});
  libOpen=null;
}
// le coppie salvate della versione 3.9 diventano immagini delle due raccolte
function libMigrate(){
  return DB.get('sets').then(function(sets){
    if(!Array.isArray(sets)||!sets.length)return;
    return Promise.all(sets.map(function(s){return DB.get('set:'+s.id).catch(function(){return null;});})).then(function(all){
      all.forEach(function(v){if(v)['bg','sep'].forEach(function(k){if(v[k])libAdd(k,v[k]);});});
      sets.forEach(function(s){DB.del('set:'+s.id).catch(function(){});});
      return DB.del('sets');
    });
  }).catch(function(){});
}
function libLoad(){
  state.lib={bg:[],sep:[]};
  return Promise.all(['bg','sep'].map(function(k){
    return DB.get('lib:'+k).then(function(v){state.lib[k]=(Array.isArray(v)?v:[]).map(libItem);}).catch(function(){});
  })).then(libMigrate).then(function(){
    // l'immagine in uso entra nella raccolta, così non si perde quando se ne sceglie un'altra
    ['bg','sep'].forEach(function(k){if(state.img[k])libAdd(k,state.img[k]);paintLib(k);});
  });
}
function bindLib(){
  state.lib={bg:[],sep:[]};
  ['bg','sep'].forEach(function(k){
    qs('.chev',$('pick-'+k)).innerHTML=ICON.chev;
    $('pick-'+k).addEventListener('click',function(){libToggle(k);});
    $('th-'+k).addEventListener('click',function(){libToggle(k);});
    $('lib-'+k).addEventListener('click',function(e){
      const d=e.target.closest('[data-del]');if(d){libDel(k,d.getAttribute('data-del'));return;}
      const p=e.target.closest('[data-id]');if(p)libUse(k,p.getAttribute('data-id'));
    });
    $('lib-'+k).addEventListener('change',function(e){
      const inp=e.target.closest('[data-add]');if(!inp)return;
      setImage(k,inp.files[0]);inp.value='';libClose();
    });
    $('lib-'+k).addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();libClose();$('pick-'+k).focus();}});
  });
}
