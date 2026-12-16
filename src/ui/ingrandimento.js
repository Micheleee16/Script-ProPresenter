// ---------- ingrandimento ----------
// Si sfogliano le slide nell'ordine della presentazione: tra un passo e l'altro c'è anche l'immagine
// "tra i passi", se è stata scelta. state.view = elenco di quello che si vede; state.cur = posizione in state.view.
let viewerOpen=false,viewerClosing=null;
function viewList(){
  const out=[];
  state.flat.forEach(function(f,i){
    if(i>0&&state.img.sep&&f.p!==state.flat[i-1].p)out.push({sep:true});
    out.push({k:i});
  });
  return out;
}
function viewIndexOf(k){for(let i=0;i<state.view.length;i++)if(state.view[i].k===k)return i;return 0;}
function curFlat(){const v=state.view[state.cur];return v&&v.k!==undefined?v.k:-1;}
function showSlide(i,dir){
  const n=state.view.length;if(!n)return;
  i=Math.max(0,Math.min(n-1,i));
  const moved=i!==state.cur;state.cur=i;
  const it=state.view[i],vs=$('vslide');
  if(state.vsong){showSongSlide(it,i,n);}
  else{
  const nSlides=state.view.filter(function(x){return x.k!==undefined;}).length;
  if(it.sep){
    $('vtitle').textContent='Immagine tra i passi';
    vs.innerHTML='<div class="slide sepslide" role="img" aria-label="Immagine tra i passi: '+h(state.img.sep.name)+'"></div>';
    $('vinfo').textContent=state.img.sep.name;
    $('vnote').textContent='';
    $('vedit').hidden=true;
  }else{
    const k=it.k,d=state.flat[k],rl=rules(),fi=slideFitInfo(d.sl),pr=fitProblem(fi);
    $('vtitle').textContent=d.label;
    vs.innerHTML=slideMarkup(d.sl,d.label,rl,'div',0);
    $('vinfo').textContent='Slide '+(k+1)+' di '+nSlides+' · circa '+pl(fi.lines,'riga','righe');
    $('vnote').textContent=pr?'Attenzione: '+pr.msg+'.':'';
    // quali correzioni sono possibili su questa slide (solo dentro lo stesso passo)
    const prev=state.flat[k-1],next=state.flat[k+1];
    const canPrev=!!prev&&prev.p===d.p,canNext=!!next&&next.p===d.p,canSplit=d.sl.length>1;
    $('v-pj').hidden=!canPrev;$('v-nj').hidden=!canNext;$('v-sp').hidden=!canSplit;
    $('vedit').hidden=!(canPrev||canNext||canSplit);
  }
  }
  if(moved&&dir){vs.classList.remove('to-next','to-prev');void vs.offsetWidth;vs.classList.add(dir>0?'to-next':'to-prev');}
  $('vbar').style.width=((i+1)/n*100)+'%';
  $('vprev').disabled=i===0;$('vnext').disabled=i===n-1;
}

// ---------- unire e separare i versetti dall'ingrandimento ----------
function setJoin(p,left,joined){
  const key=ovKey(p),ov=state.ov[key]||(state.ov[key]={}),rl=rules();
  const auto=autoJoins(p.verses,rl.corto,rl.max)[left]===true;
  if(joined===auto)delete ov[left];else ov[left]=joined;      // uguale all'automatico = nessuna correzione
  if(!Object.keys(ov).length)delete state.ov[key];
}
function editSlide(kind){
  const ci=curFlat(),d=state.flat[ci];if(!d)return;
  let p=d.p,first=d.sl[0][0];
  if(kind==='split')d.sl.slice(0,-1).forEach(function(v){setJoin(p,v[0],false);});
  else if(kind==='next')setJoin(p,d.sl[d.sl.length-1][0],true);
  else if(kind==='prev'){const pv=state.flat[ci-1];setJoin(p,pv.sl[pv.sl.length-1][0],true);first=pv.sl[0][0];}
  state.done=null;
  render();
  // resta sulla slide che contiene lo stesso versetto di prima
  let idx=0;
  state.flat.forEach(function(f,i){if(f.p===p&&f.sl.some(function(v){return v[0]===first;}))idx=i;});
  state.view=viewList();state.cur=-1;
  showSlide(viewIndexOf(idx),0);
  replay($('vslide'),'edited');
}
function bindEdit(){
  $('v-pj').addEventListener('click',function(){editSlide('prev');});
  $('v-sp').addEventListener('click',function(){editSlide('split');});
  $('v-nj').addEventListener('click',function(){editSlide('next');});
}
function openViewer(i){
  const v=$('viewer');if(!v.showModal||viewerOpen)return;
  state.vsong=false;v.classList.remove('song-v');
  v.classList.toggle('bg-on',!!state.img.bg);
  v.style.setProperty('--bgimg',state.img.bg?'url("'+state.img.bg.url+'")':'none');
  v.style.setProperty('--sepimg',state.img.sep?'url("'+state.img.sep.url+'")':'none');
  state.view=viewList();state.cur=-1;showSlide(viewIndexOf(i),0);
  v.showModal();viewerOpen=true;
  requestAnimationFrame(function(){requestAnimationFrame(function(){v.classList.add('show');});});
}
function closeViewer(){
  const v=$('viewer');if(!viewerOpen)return;
  viewerOpen=false;v.classList.remove('show');
  clearTimeout(viewerClosing);
  viewerClosing=setTimeout(function(){if(v.open)v.close();},reduced()?0:280);
}
function bindViewer(){
  const v=$('viewer');
  $('vclose').addEventListener('click',closeViewer);
  $('vprev').addEventListener('click',function(){showSlide(state.cur-1,-1);});
  $('vnext').addEventListener('click',function(){showSlide(state.cur+1,1);});
  v.addEventListener('cancel',function(e){e.preventDefault();closeViewer();});
  v.addEventListener('keydown',function(e){
    if(e.key==='ArrowLeft'){e.preventDefault();showSlide(state.cur-1,-1);}
    else if(e.key==='ArrowRight'){e.preventDefault();showSlide(state.cur+1,1);}
  });
  v.addEventListener('click',function(e){if(e.target===v)closeViewer();});
  // scorrimento con il dito
  let x0=null,y0=null;
  $('vstage').addEventListener('touchstart',function(e){x0=e.touches[0].clientX;y0=e.touches[0].clientY;},{passive:true});
  $('vstage').addEventListener('touchend',function(e){
    if(x0===null)return;
    const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)showSlide(state.cur+(dx<0?1:-1),dx<0?1:-1);
  },{passive:true});
}


// ---------- la canzone a schermo intero ----------
// Nell'ordine vero della presentazione: prima lo sfondo (sempre e solo la prima), poi le slide con le parole
// (sotto l'italiano, l'inglese delle note) e le slide vuote tra un gruppo e l'altro.
function songViewList(){
  const v=state.song.view,out=[{bg:true}];
  if(!v)return out;
  v.blocks.forEach(function(b){
    if(b.blank){out.push({blank:true,name:b.name});return;}
    b.slides.forEach(function(sl,j){out.push({sl:sl,name:b.name,j:j,n:b.slides.length});});
  });
  return out;
}
function showSongSlide(it,i,n){
  const vs=$('vslide');
  $('vedit').hidden=true;$('vnote').textContent='';
  $('vinfo').textContent='Slide '+(i+1)+' di '+n;
  if(it.bg){
    const vn=$('c-vname').value.trim()||'Sfondo 1.mov';
    $('vtitle').textContent='Sfondo';
    vs.innerHTML='<div class="slide sl vid" role="img" aria-label="Sfondo: '+h(vn)+'"><span class="vname">'+h(vn)+'</span></div>';
    $('vinfo').textContent='Slide 1 di '+n+' · sempre la prima';
  }else if(it.blank){
    $('vtitle').textContent=it.name;
    vs.innerHTML='<div class="slide sl" role="img" aria-label="Slide vuota"></div>';
  }else{
    const sl=it.sl,rows=fitLines(sl.it[0]);
    $('vtitle').textContent=it.name+(it.n>1?' · '+(it.j+1)+'/'+it.n:'');
    vs.innerHTML='<div class="slide sl"><span class="sl-it">'+h(upper(sl.it[0]))+'</span><span class="sl-en">'+h(upper(sl.en.join(' / ')))+'</span></div>';
    if(rows>1)$('vnote').textContent='Attenzione: la riga non entra in un rigo.';
  }
}
function openSongViewer(i){
  const v=$('viewer');if(!v.showModal||viewerOpen||!state.song.view)return;
  state.vsong=true;v.classList.add('song-v');v.classList.remove('bg-on');
  state.view=songViewList();state.cur=-1;showSlide(i||0,0);
  v.showModal();viewerOpen=true;
  requestAnimationFrame(function(){requestAnimationFrame(function(){v.classList.add('show');});});
}
