// ---------- azioni sulle sezioni ----------
function songEditApply(newLines){
  const G=state.song,m=G.model,ed=state.editing;
  if(!m||!ed)return;
  const info=ed.side==='it'?m.itInfo:m.enInfo,box=$(ed.side==='it'?'c-it':'c-en');
  pushUndo();
  box.value=editSongText(box.value.replace(/\r/g,''),info.lib,libKey(ed.side,ed.key),ed.i,newLines);
  state.editing=null;state.done=null;
  analyzeSong();
}
function songEdit(act,btn){
  const ed=state.editing,box=btn.closest('.editor'),inp=box&&qs('.ed-in',box);
  if(act==='ed-cancel'){state.editing=null;renderSong();return;}
  if(!ed||!inp)return;
  const m=state.song.model,info=ed.side==='it'?m.itInfo:m.enInfo,old=info.lib[libKey(ed.side,ed.key)].lines[ed.i];
  if(act==='ed-merge'){
    const side=ed.side,boxT=$(side==='it'?'c-it':'c-en');
    pushUndo();
    boxT.value=mergeSongLines(boxT.value.replace(/\r/g,''),info.lib,libKey(side,ed.key),ed.i);
    state.editing=null;state.done=null;analyzeSong();return;
  }
  if(act==='ed-save'){
    const v=inp.value.replace(/\s+/g,' ').trim();
    if(!v){toast('La riga non può essere vuota');return;}
    if(v===old){state.editing=null;renderSong();return;}
    songEditApply([v]);
  }else if(act==='ed-split'){
    const pos=inp.selectionStart,a=inp.value.slice(0,pos).replace(/\s+/g,' ').trim(),b=inp.value.slice(pos).replace(/\s+/g,' ').trim();
    if(!a||!b){toast('Metti il cursore tra due parole');inp.focus();return;}
    songEditApply([a,b]);
  }
}
function songAct(act,id,btn){
  let G=state.song,m=G.model,idx=-1;
  G.order.forEach(function(o,i){if(o.id===id)idx=i;});
  if(idx<0||!m)return;
  const o=G.order[idx];
  pushUndo();
  if(act==='up'&&idx>0){G.order.splice(idx-1,2,G.order[idx],G.order[idx-1]);G.touched=true;}
  else if(act==='down'&&idx<G.order.length-1){G.order.splice(idx,2,G.order[idx+1],G.order[idx]);G.touched=true;}
  else if(act==='dup'){G.order.splice(idx+1,0,{id:'b'+(++G.uid),key:o.key});G.touched=true;}
  else if(act==='del'){G.order.splice(idx,1);G.touched=true;}
  else if(act==='blank-after'){if(!m.secs.blank){G.extra.blank=1;ensureSec(m,'blank');}G.order.splice(idx+1,0,{id:'b'+(++G.uid),key:'blank'});G.touched=true;}
  state.done=null;renderSong();
}
function songFirstProblem(){
  const fxc=qs('#c-list .fx-inline'),el=(fxc&&fxc.closest('.pc'))||qs('#c-list .pc.err')||qs('#c-list .pc.has-warn')||qs('#c-info');
  if(el)el.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'center'});
  const pc=el&&el.classList&&el.classList.contains('pc')?el:null;if(pc)replay(pc,'flash');
}
function songOrderFromHeader(){
  const G=state.song,m=G.model;if(!m||!m.arrangement)return;
  const missing=[],order=[];
  m.arrangement.keys.forEach(function(k){
    if(!m.secs[k]){if(BLANK_TYPES[k.replace(/\d+$/,'')]){G.extra[k]=1;ensureSec(m,k);}else{if(missing.indexOf(k)<0)missing.push(k);return;}}
    order.push({id:'b'+(++G.uid),key:k});
  });
  pushUndo();G.order=order;G.touched=true;state.done=null;renderSong();
  if(missing.length)toast('Sezioni mancanti: '+missing.map(function(k){return secName(k.replace(/\d+$/,''),parseInt((k.match(/\d+$/)||[0])[0],10)||0);}).join(', ')+'.');
}

// ---------- spostare le sezioni trascinandole ----------
// Si prende la maniglia a sinistra del nome: le sezioni si stringono (solo i nomi), così è facile scegliere
// il posto, e si riaprono quando si lascia. Le frecce su e giù restano, anche per la tastiera.
function bindSongDrag(){
  const list=$('c-list');let d=null;
  function rects(){const r={};Array.prototype.forEach.call(list.children,function(li){r[li.getAttribute('data-key')]=li.getBoundingClientRect().top;});return r;}
  function flip(before){
    if(reduced())return;
    Array.prototype.forEach.call(list.children,function(li){
      const k=li.getAttribute('data-key');if(li===d.li||before[k]===undefined)return;
      const dy=before[k]-li.getBoundingClientRect().top;if(!dy)return;
      li.style.transition='none';li.style.transform='translateY('+dy+'px)';
      requestAnimationFrame(function(){li.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';li.style.transform='';});
    });
  }
  list.addEventListener('pointerdown',function(e){
    const g=e.target.closest?e.target.closest('.grip'):null;if(!g||e.button!==0||state.editing)return;
    e.preventDefault();
    const li=g.closest('li');
    d={li:li,start:Array.prototype.map.call(list.children,function(x){return x.getAttribute('data-key');}).join('|'),y:e.clientY};
    list.classList.add('compact');li.classList.add('dragging');document.body.classList.add('dragging-sec');
    // la sezione presa resta sotto il puntatore anche dopo che le altre si sono strette
    const r=li.getBoundingClientRect();window.scrollBy(0,r.top+r.height/2-e.clientY);
    try{g.setPointerCapture(e.pointerId);}catch(err){}
  });
  document.addEventListener('pointermove',function(e){
    if(!d)return;
    d.y=e.clientY;
    if(e.clientY<90)window.scrollBy(0,-14);else if(e.clientY>window.innerHeight-60)window.scrollBy(0,14);
    const sibs=Array.prototype.filter.call(list.children,function(x){return x!==d.li;});
    let before=null;
    for(let i=0;i<sibs.length;i++){const r=sibs[i].getBoundingClientRect();if(e.clientY<r.top+r.height/2){before=sibs[i];break;}}
    if(before===d.li.nextElementSibling||(!before&&d.li===list.lastElementChild))return;
    const b=rects();
    list.insertBefore(d.li,before);
    flip(b);
  });
  function end(){
    if(!d)return;
    const G=state.song,now=Array.prototype.map.call(list.children,function(x){return x.getAttribute('data-key');});
    list.classList.remove('compact');d.li.classList.remove('dragging');document.body.classList.remove('dragging-sec');
    Array.prototype.forEach.call(list.children,function(li){li.style.transition='';li.style.transform='';});
    const li=d.li,changed=now.join('|')!==d.start;d=null;
    if(!changed)return;
    pushUndo();
    const byId={};G.order.forEach(function(o){byId[o.id]=o;});
    G.order=now.map(function(k){return byId[k];}).filter(Boolean);G.touched=true;state.done=null;renderSong();
    li.scrollIntoView({block:'center',behavior:'auto'});replay(qs('.pc',li),'flash');
  }
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('keydown',function(e){if(d&&e.key==='Escape'){const k=d.start.split('|');k.forEach(function(x){const el=qs('#c-list>li[data-key="'+x+'"]');if(el)list.appendChild(el);});d.start=k.join('|');end();}});
}
