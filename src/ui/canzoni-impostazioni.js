// ---------- impostazioni: video di sfondo e colori ----------
const VIDEO_STD='Sfondo 1.mov',COL_DEF={intro:'#999999',inst:'#999999',outro:'#cc2929'};
function hexToRgba(x){const n=parseInt(x.slice(1),16);return [((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255,1];}
function songOpts(){
  const G=state.song,i=G.videoInfo,colors={};
  ['intro','inst','outro'].forEach(function(k){const v=($('c-col-'+k).value||'').toLowerCase();if(v&&v!==COL_DEF[k])colors[k]=hexToRgba(v);});
  return {video:true,videoInfo:i&&i.name&&i.name!==VIDEO_STD?i:null,colors:colors,font:fontOpt()};
}
function paintVideoInfo(){
  const i=state.song.videoInfo,name=$('c-vname').value.trim()||VIDEO_STD,el=$('c-vinfo');
  if(name===VIDEO_STD)el.textContent='';
  else if(i&&i.duration>0)el.textContent='Durata '+i.duration.toFixed(1).replace('.',',')+' s · '+i.w+'×'+i.h;
  else el.textContent='Durata e dimensioni del modello: controlla in ProPresenter che parta.';
  $('c-vpick').textContent=name===VIDEO_STD&&!i?'Scegli':'Cambia';
  if(typeof libOpen!=='undefined'&&libOpen==='video')paintLib('video');
}
function setVideoInfo(info){
  state.song.videoInfo=info&&info.name&&info.name!==VIDEO_STD?info:null;
  store('versi.videoFile',state.song.videoInfo?JSON.stringify(state.song.videoInfo):null);
  state.done=null;paintVideoInfo();renderDock();
}
// Durata, dimensioni e un fotogramma del video (per vedere lo sfondo nell'anteprima delle slide).
// Un video che il browser non sa mostrare dà solo quello che riesce (o niente).
function readVideoMeta(file){
  return new Promise(function(ok){
    let v=document.createElement('video'),url=URL.createObjectURL(file),done=false,meta=null;
    function fin(r){if(done)return;done=true;URL.revokeObjectURL(url);ok(r);}
    v.preload='auto';v.muted=true;v.playsInline=true;
    v.onloadedmetadata=function(){
      meta=isFinite(v.duration)&&v.videoWidth?{duration:v.duration,w:v.videoWidth,h:v.videoHeight}:null;
      if(!meta){fin(null);return;}
      try{v.currentTime=Math.min(1,v.duration*0.1);}catch(e){fin(meta);}
    };
    v.onseeked=function(){
      try{
        const W=640,c=document.createElement('canvas');c.width=W;c.height=Math.round(W*v.videoHeight/v.videoWidth);
        c.getContext('2d').drawImage(v,0,0,c.width,c.height);
        meta.frame=c.toDataURL('image/jpeg',0.72);
      }catch(e){}
      fin(meta);
    };
    v.onerror=function(){fin(meta);};
    setTimeout(function(){fin(meta);},6000);
    v.src=url;
  });
}
function setVideoFile(f){
  if(!f)return;
  const name=f.name.normalize('NFC');
  readVideoMeta(f).then(function(m){
    $('c-vname').value=name;$('c-bgcard')._k='';
    setVideoInfo({name:name,duration:m?m.duration:0,w:m?m.w:0,h:m?m.h:0});
    store('versi.videoFrame',m&&m.frame?m.frame:null);paintVideoFrame();
    libAdd('video',libInUse('video'));
    if(!m)toast('Il browser non riesce a leggere questo video: uso solo il nome');
    else if(!m.frame)toast('Non riesco a vedere il video: l\'anteprima usa lo sfondo scuro');
  });
}
// lo sfondo nell'anteprima delle slide delle canzoni
function paintVideoFrame(){
  if($('c-bgcard'))$('c-bgcard')._k='';if(state.song.model)renderSong();
  const f=store('versi.videoFrame'),th=$('c-vthumb');
  if(f){th.src=f;th.hidden=false;document.documentElement.style.setProperty('--vframe','url("'+f+'")');}
  else{th.hidden=true;th.removeAttribute('src');document.documentElement.style.removeProperty('--vframe');}
}
function bindSongSettings(){
  const G=state.song;
  try{const vi=JSON.parse(store('versi.videoFile')||'null');if(vi&&vi.name){G.videoInfo=vi;$('c-vname').value=vi.name;}}catch(e){}
  paintVideoInfo();paintVideoFrame();
  $('c-vname').addEventListener('input',function(){const n=$('c-vname').value.trim();$('c-bgcard')._k='';setVideoInfo(n&&n!==VIDEO_STD?{name:n}:null);store('versi.videoFrame',null);paintVideoFrame();});
  $('c-vname').addEventListener('change',function(){libAdd('video',libInUse('video'));});
  $('c-vfile').addEventListener('change',function(e){const f=e.target.files[0];e.target.value='';setVideoFile(f);});
  try{const cs=JSON.parse(store('versi.colori')||'null');if(cs)Object.keys(COL_DEF).forEach(function(k){if(/^#[0-9a-f]{6}$/i.test(cs[k]||''))$('c-col-'+k).value=cs[k];});}catch(e){}
  Object.keys(COL_DEF).forEach(function(k){$('c-col-'+k).addEventListener('input',function(){
    const o={};Object.keys(COL_DEF).forEach(function(j){o[j]=$('c-col-'+j).value;});store('versi.colori',JSON.stringify(o));state.done=null;renderDock();
  });});
  $('c-col-reset').addEventListener('click',function(){Object.keys(COL_DEF).forEach(function(k){$('c-col-'+k).value=COL_DEF[k];});store('versi.colori',null);state.done=null;renderDock();});
}
function paintViews(){
  qsa('#c-views button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-v')===state.song.vista?'true':'false');});
}
function bindSongViews(){
  const v=store('versi.vistaCanzoni');if(v==='preview')state.song.vista='preview';
  paintViews();
  qsa('#c-views button').forEach(function(b){b.addEventListener('click',function(){
    state.editing=null;state.song.vista=b.getAttribute('data-v');store('versi.vistaCanzoni',state.song.vista);paintViews();renderSong();
  });});
  $('c-undo').addEventListener('click',songUndo);
  document.addEventListener('keydown',function(e){
    if(state.mode!=='canzoni'||!(e.ctrlKey||e.metaKey)||e.shiftKey||e.key.toLowerCase()!=='z')return;
    const t=e.target;if(t&&(t.tagName==='TEXTAREA'||t.tagName==='INPUT'))return;
    if(state.song.undo.length){e.preventDefault();songUndo();}
  });
}
function bindSong(){
  bindSongSettings();bindSongViews();bindSongDrag();
  let tm=null;
  ['c-it','c-en'].forEach(function(id){$(id).addEventListener('input',function(e){state.editing=null;if(e&&/^insertFrom(Paste|Drop)/.test(e.inputType||''))state.song.autoArm=true;const sd=id==='c-it'?'it':'en';if(!$(id).value.trim()){$('src-'+sd).hidden=true;}clearTimeout(tm);tm=setTimeout(analyzeSong,200);});});
  ['it','en'].forEach(function(sd){
    $('cf-'+sd).addEventListener('change',function(e){loadSongFiles(e.target.files,sd);e.target.value='';});
    let fd=qs('.field[data-side="'+sd+'"]'),dep=0;
    fd.addEventListener('dragenter',function(e){if(!e.dataTransfer||Array.prototype.indexOf.call(e.dataTransfer.types||[],'Files')<0)return;e.preventDefault();dep++;fd.classList.add('drag');});
    fd.addEventListener('dragover',function(e){if(e.dataTransfer&&Array.prototype.indexOf.call(e.dataTransfer.types||[],'Files')>=0)e.preventDefault();});
    fd.addEventListener('dragleave',function(){dep=Math.max(0,dep-1);if(!dep)fd.classList.remove('drag');});
    fd.addEventListener('drop',function(e){
      dep=0;fd.classList.remove('drag');
      if(!e.dataTransfer||!e.dataTransfer.files||!e.dataTransfer.files.length)return;
      e.preventDefault();e.stopPropagation();loadSongFiles(e.dataTransfer.files,sd);
    });
    $('fx-'+sd).addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-act="fx-apply"]'))songFixApply(sd);});
    $('fx-'+sd).addEventListener('input',function(){songFixPreview($('fx-'+sd),state.song.fix[sd]||[]);});
  });
  $('c-clear').addEventListener('click',function(){
    const G=state.song;if($('c-it').value.trim()||$('c-en').value.trim())pushUndo();state.editing=null;G.fix={it:[],en:[]};$('src-it').hidden=true;$('src-en').hidden=true;$('c-it').value='';$('c-en').value='';G.touched=false;G.order=null;G.extra={};G.auto=[];G.autoNo=[];
    analyzeSong();$('c-it').focus();
  });
  $('c-list').addEventListener('click',function(e){
    const b=e.target.closest?e.target.closest('button[data-act]'):null;if(!b||b.disabled)return;
    const act=b.getAttribute('data-act'),li=b.closest('li');
    if(act==='edit'){
      let key=null;state.song.order.forEach(function(o){if(li&&o.id===li.getAttribute('data-key'))key=o.key;});
      state.editing={key:key,side:b.getAttribute('data-side'),i:parseInt(b.getAttribute('data-i'),10)};
      renderSong();
      const inp=qs('#c-list .ed-in');if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length);}
      return;
    }
    if(act.indexOf('ed-')===0){songEdit(act,b);return;}
    if(act==='auto-do'){pushUndo();state.song.autoForce=b.getAttribute('data-k');state.done=null;analyzeSong();return;}
    if(act==='auto-undo'){autoRevert(parseInt(b.getAttribute('data-a'),10));return;}
    if(act==='fx-one'){const sd=b.getAttribute('data-side'),i=b.getAttribute('data-i'),inp=b.parentNode.querySelector('.fx-in');songFixOne(sd,parseInt(i,10),inp&&inp.value);return;}
    if(li)songAct(act,li.getAttribute('data-key'),b);
  });
  $('c-list').addEventListener('keydown',function(e){
    const fx=e.target.closest?e.target.closest('.fx-in'):null;
    if(fx&&e.key==='Enter'){e.preventDefault();songFixOne(fx.getAttribute('data-side'),parseInt(fx.getAttribute('data-i'),10),fx.value);return;}
    const inp=e.target.closest?e.target.closest('.ed-in'):null;if(!inp)return;
    if(e.key==='Enter'){e.preventDefault();songEdit('ed-save',qs('[data-act="ed-save"]',inp.closest('.editor')));}
    else if(e.key==='Escape'){e.preventDefault();state.editing=null;renderSong();}
  });
  $('c-add-btn').addEventListener('click',function(){
    const G=state.song,m=G.model,k=$('c-add').value;if(!m||!k)return;
    pushUndo();
    if(!m.secs[k]){G.extra[k]=1;ensureSec(m,k);}
    G.order.push({id:'b'+(++G.uid),key:k});G.touched=true;state.done=null;renderSong();
    const last=$('c-list').lastElementChild;if(last)last.scrollIntoView({behavior:reduced()?'auto':'smooth',block:'center'});
  });
  $('c-ord-en').addEventListener('click',function(){const G=state.song;pushUndo();G.touched=false;G.order=null;state.done=null;analyzeSong();});
  $('c-ord-hd').addEventListener('click',songOrderFromHeader);
  $('c-sum-go').addEventListener('click',songFirstProblem);
  $('c-swap-btn').addEventListener('click',songSwap);
  $('c-swap-no').addEventListener('click',function(){state.song.swapNo=hash($('c-it').value+'\u0001'+$('c-en').value);$('c-swap').hidden=true;});
  $('c-play').addEventListener('click',function(){openSongViewer(0);});
  $('c-bgcard').addEventListener('click',function(e){if(e.target.closest('.sl'))openSongViewer(0);});
  // tocco su una slide dell'anteprima: si apre lì
  $('c-list').addEventListener('click',function(e){
    const f=e.target.closest?e.target.closest('.sprev .sp'):null;if(!f)return;
    const card=f.closest('.pc'),name=qs('h3',card).textContent,j=Array.prototype.indexOf.call(f.parentNode.children,f);
    const list=songViewList();let at=0;
    list.some(function(x,i){if(x.sl&&x.name===name&&x.j===j){at=i;return true;}return false;});
    openSongViewer(at);
  });
  $('c-punt').checked=store('versi.punt')==='1';
  $('c-punt').addEventListener('change',function(){store('versi.punt',$('c-punt').checked?'1':'0');state.done=null;renderSong();});
}

