// ---------- carattere scelto dall'utente ----------
// Tutto il testo delle slide è in maiuscolo. Di norma il carattere è quello del modello; si può caricarne un altro
// (.ttf, .otf, .woff): serve a mostrare l'anteprima, e il suo nome viene scritto nella presentazione.
// ProPresenter lo usa solo se è installato anche sul computer dove si apre il file.
const FONT_ALIAS='SPCarattere';
let fontFace=null;
function fontOpt(){return state.font?{postscript:state.font.postscript,family:state.font.family}:null;}
// Il carattere con cui si misura e si disegna il testo
function slideFontFamily(){return state.font?FONT_ALIAS:verseGeometry().font;}
function paintFont(){
  const f=state.font,root=document.documentElement;
  if(f){root.style.setProperty('--slide-font','"'+FONT_ALIAS+'"');root.setAttribute('data-customfont','1');}
  else{root.style.removeProperty('--slide-font');root.removeAttribute('data-customfont');}
  $('f-name').textContent=f?f.family+(f.style&&!/^regular$/i.test(f.style)?' '+f.style:''):verseGeometry().font;
  $('f-name').title=f?f.fileName:'';
  $('f-rm').hidden=!f;$('f-pick').textContent=f?'Cambia':'Scegli';
  if(typeof libOpen!=='undefined'&&libOpen==='font')paintLib('font');
  $('f-info').textContent=f
    ?'Nella presentazione il carattere si chiama "'+f.postscript+'": per vederlo in ProPresenter va installato anche su quel computer (su Mac: doppio clic sul file e "Installa"). Il grassetto delle canzoni si toglie: lo decide il file.'
    :'Tutto il testo delle slide è in maiuscolo. Se scegli un carattere, deve essere installato anche sul computer dove apri ProPresenter.';
}
// dopo un cambio di carattere si rifanno le misure delle righe e si ridisegna tutto
function repaintFont(){
  fitCache2={};fitCache={};
  state.done=null;
  paintFont();
  if(state.mode==='canzoni')renderSong();else render();
  renderDock();
}
function applyFontBytes(bytes,fileName,quiet){
  return parseFont(bytes).then(function(info){
    const face=new FontFace(FONT_ALIAS,bytes.slice().buffer);
    return face.load().then(function(){
      if(fontFace)document.fonts['delete'](fontFace);
      document.fonts.add(face);fontFace=face;
      state.font={family:info.family,postscript:info.postscript,style:info.style,fileName:fileName,bytes:bytes};
      repaintFont();
      if(!quiet)toast('Carattere: '+info.family);
      return true;
    });
  });
}
function setFontFile(file){
  if(!file)return;
  file.arrayBuffer().then(function(ab){
    const bytes=new Uint8Array(ab);
    return applyFontBytes(bytes,file.name,false).then(function(){
      DB.set('font',{name:file.name,bytes:bytes}).catch(function(){});
      libAdd('font',libInUse('font'));
    });
  }).catch(function(e){toast(file.name+': '+(e&&e.message||'carattere non leggibile'));});
}
function clearFont(){
  if(fontFace){document.fonts['delete'](fontFace);fontFace=null;}
  state.font=null;DB.del('font').catch(function(){});
  repaintFont();
}
function restoreFont(){
  DB.get('font').then(function(v){
    if(!v||state.font)return;
    return applyFontBytes(new Uint8Array(v.bytes),v.name,true).then(function(){libAdd('font',libInUse('font'),false);});
  }).catch(function(){});
}
function bindFont(){
  paintFont();
  $('f-file').addEventListener('change',function(e){setFontFile(e.target.files[0]);e.target.value='';});
  $('f-rm').addEventListener('click',clearFont);
}
