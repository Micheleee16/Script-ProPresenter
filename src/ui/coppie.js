// ---------- coppie di immagini salvate (sfondo + immagine tra i passi) ----------
// Per ogni occasione (la domenica, un evento…) si salva una coppia con un nome; scegliendola le due immagini
// tornano senza ricaricarle. Le coppie stanno nel browser (IndexedDB), come le immagini in uso.
// state.sets = elenco {id,name}; state.setCur = coppia in uso (null se le immagini sono state cambiate a mano).
function setsLoad(){
  return DB.get('sets').then(function(v){state.sets=Array.isArray(v)?v:[];}).catch(function(){state.sets=[];})
    .then(function(){
      const c=store('versi.coppia');
      state.setCur=state.sets.some(function(s){return s.id===c;})?c:null;
      paintSets();
    });
}
function setsSaveList(){return DB.set('sets',state.sets.map(function(s){return {id:s.id,name:s.name};}));}
function setCurrent(id){state.setCur=id;store('versi.coppia',id||'');paintSets();}
function imgCopy(im){return im?{name:im.name,type:im.type,bytes:im.bytes,w:im.w,h:im.h}:null;}
function paintSets(){
  const list=state.sets||[],cur=state.setCur,box=$('sets-l');
  box.innerHTML=list.length?list.map(function(s){
    const on=s.id===cur;
    return '<span class="set-chip'+(on?' on':'')+'"><button type="button" class="set-pick" data-id="'+h(s.id)+'" aria-pressed="'+on+'">'+(on?ICON.check:'')+'<span>'+h(s.name)+'</span></button>'+
      '<button type="button" class="set-del" data-del="'+h(s.id)+'" aria-label="Elimina la coppia «'+h(s.name)+'»" title="Elimina">×</button></span>';
  }).join(''):'<span class="sets-empty">Nessuna coppia salvata</span>';
  const any=!!(state.img.bg||state.img.sep);
  $('sets-save').disabled=!any||!!cur;      // la coppia in uso è già salvata così
  // scelta rapida nella pagina, sopra le slide
  const sel=$('sets-sel');
  $('sets-q').hidden=!list.length;
  let o=cur?'':'<option value="">Scelte a mano</option>';
  list.forEach(function(s){o+='<option value="'+h(s.id)+'"'+(s.id===cur?' selected':'')+'>'+h(s.name)+'</option>';});
  if(sel._o!==o){sel.innerHTML=o;sel._o=o;}
  sel.value=cur||'';
}
function setsPick(id){
  if(!id)return;
  const s=(state.sets||[]).filter(function(x){return x.id===id;})[0];if(!s)return;
  DB.get('set:'+id).then(function(v){
    if(!v)throw new Error('vuota');
    ['bg','sep'].forEach(function(k){
      const old=state.img[k];if(old)URL.revokeObjectURL(old.url);
      const im=v[k];
      if(im){
        const bytes=new Uint8Array(im.bytes);
        state.img[k]={name:im.name,type:im.type,bytes:bytes,url:URL.createObjectURL(new Blob([bytes],{type:im.type||'image/png'})),w:im.w,h:im.h,remembered:true};
        remember(k,state.img[k]);
      }else{state.img[k]=null;DB.del(k).catch(function(){});}
    });
    state.done=null;uniqueNames();setCurrent(id);render();
    ['bg','sep'].forEach(function(k){replay($('th-'+k),'pop');});
    toast('Immagini: '+s.name);
  }).catch(function(){toast('Non riesco a leggere la coppia «'+s.name+'».');});
}
function setsSave(name){
  name=String(name||'').trim();
  if(!name){toast('Scrivi un nome per la coppia');$('sets-name').focus();return;}
  let s=(state.sets||[]).filter(function(x){return x.name.toLowerCase()===name.toLowerCase();})[0];
  const isNew=!s;
  if(isNew){s={id:'c'+Date.now().toString(36),name:name};state.sets.push(s);}
  DB.set('set:'+s.id,{bg:imgCopy(state.img.bg),sep:imgCopy(state.img.sep)}).then(setsSaveList).then(function(){
    $('sets-new').hidden=true;$('sets-name').value='';
    setCurrent(s.id);toast(isNew?'Coppia «'+s.name+'» salvata':'Coppia «'+s.name+'» aggiornata');
  }).catch(function(){toast('Non riesco a salvare: il browser non lo permette.');});
}
function setsDelete(id){
  const s=(state.sets||[]).filter(function(x){return x.id===id;})[0];if(!s)return;
  if(!confirm('Eliminare la coppia «'+s.name+'»? Le immagini in uso restano.'))return;
  state.sets=state.sets.filter(function(x){return x.id!==id;});
  DB.del('set:'+id).catch(function(){});
  setsSaveList().catch(function(){});
  if(state.setCur===id)setCurrent(null);else paintSets();
  toast('Coppia «'+s.name+'» eliminata');
}
function bindSets(){
  state.sets=[];state.setCur=null;
  $('sets-l').addEventListener('click',function(e){
    const d=e.target.closest('[data-del]');if(d){setsDelete(d.getAttribute('data-del'));return;}
    const p=e.target.closest('[data-id]');if(p)setsPick(p.getAttribute('data-id'));
  });
  $('sets-save').addEventListener('click',function(){
    $('sets-new').hidden=false;$('sets-name').focus();
  });
  $('sets-ok').addEventListener('click',function(){setsSave($('sets-name').value);});
  $('sets-no').addEventListener('click',function(){$('sets-new').hidden=true;$('sets-name').value='';});
  $('sets-name').addEventListener('keydown',function(e){
    if(e.key==='Enter'){e.preventDefault();setsSave($('sets-name').value);}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();$('sets-no').click();}
  });
  $('sets-sel').addEventListener('change',function(){setsPick(this.value);});
  setsLoad();
}
