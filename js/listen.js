/* Listen: reads the open book aloud and keeps the page and the voice together.
   Two voices:
   - the natural voice (Puck or Heart): real audio made for the book and kept on this iPhone, so it keeps playing with the
     screen locked, under Google Maps and in CarPlay's Now Playing. Each sentence knows its place in the text, so the page
     turns with the voice, and turning the page moves the voice.
   - the iPhone voice (Settings > Accessibility > Spoken Content): used for chapters whose natural audio is not on this
     iPhone yet, and for Indonesian books. It needs the screen on.
   Either way your listening place is your reading place, saved the same way.
   Verse numbers, footnote markers and (in Bibles) headings are skipped: they stay on the page but are not spoken. */
'use strict';
var LS={on:0,pl:0,gen:0,ch:[],k:0,own:0,wait:0,zero:0,wl:null,warned:0,rt:0,last:0,mode:'tts',keep:0};
var LST=Object.assign({s:1},lsGet(K.tts,{}));
var SPEEDS=[0.75,1,1.25,1.5,1.75,2];
function lsOk(){return !!(window.speechSynthesis&&window.SpeechSynthesisUtterance)}
/* iOS only lets a page speak or play after a tap: call this inside the tap, before anything slow */
function lsUnlock(){auUnlock();try{if(!lsOk())return;var u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}}

/* ---------- the text as it is spoken (shared by the reader and by the audio maker) ---------- */
function tnodesOf(doc){var w=doc.createTreeWalker(doc.body,4,null),a=[],n;while((n=w.nextNode()))a.push(n);return a}
function isBibleOf(b,bk,doc){var t=(b.title+' '+b.author+' '+(bk.title||''));if(/\bbible\b|alkitab|scripture/i.test(t))return true;
 var n=0;Array.prototype.forEach.call(doc.querySelectorAll('sup'),function(s){if(/^\s*\d{1,3}\s*$/.test(s.textContent))n++});return n>=8}
function isBible(){return isBibleOf(R.b,R.bk,R.doc)}
var VERSE=/(^|\s)(v|vn|vs|verse|verses|versenum|verse-num|verse-number|versenumber|vnum|chapternum|chapter-num|chapnum|cv|c-num|v-num|fn|fnref|noteref|footnote-ref)(\s|$)/i;
function skipNode(el,bible,body){
 for(var e=el;e&&e!==body;e=e.parentNode){
  if(!e.tagName)continue;var tg=e.tagName.toLowerCase(),cl=e.getAttribute('class')||'',et=e.getAttribute('epub:type')||'';
  if(tg==='sup'&&/^\s*[\d\s,:\-–a-z]{0,8}\s*$/i.test(e.textContent))return true;
  if(VERSE.test(cl)||/noteref|footnote/.test(et))return true;
  if(tg==='a'&&/^\s*\[?\d{1,3}\]?\s*$/.test(e.textContent)&&(e.getAttribute('href')||'').indexOf('#')>=0)return true;
  if(bible&&(/^h[1-6]$/.test(tg)||/(^|\s)(meta|theme|heading|title|chapter-title|section-title|psalm-title|superscription|subtitle)(\s|$)/i.test(cl)))return true}
 return false}
/* the chapter text with every skipped part turned into spaces, so offsets still match the page */
function maskOf(doc,tn,bible){
 var out=[];
 tn.forEach(function(n){var v=n.nodeValue;out.push(skipNode(n.parentNode,bible,doc.body)?v.replace(/[^\n]/g,' '):v)});
 /* a verse number typed as plain text at the start of a line ("12 And he said") */
 var s=out.join('');
 if(bible)s=s.replace(/(^|\n|[.!?;:”"’]\s+)(\d{1,3})(?=\s+[A-Z“"‘(])/g,function(m,a,d){return a+d.replace(/\d/g,' ')});
 return s}
function lsMask(){if(R.mask==null)R.mask=maskOf(R.doc,tnodes(),isBible());return R.mask}
function lsChunks(t,from,brk){
 brk=brk||[];var bi=0,out=[],n=t.length,st=from,j=from,AB=/\b(Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs|etc|No|Mt|Gen|Ex|Ps|Prov|Rom|Cor|Rev)$/;
 function emit(s,e){
  while(s<e&&/\s/.test(t.charAt(s)))s++;while(e>s&&/\s/.test(t.charAt(e-1)))e--;
  while(e-s>220){var w=t.slice(s,s+220),c=Math.max(w.lastIndexOf(', '),w.lastIndexOf('; '),w.lastIndexOf(': '),w.lastIndexOf(' - ')),k=c>=100?c+1:w.lastIndexOf(' ');if(k<60)k=220;out.push([s,s+k]);s+=k;while(s<e&&/\s/.test(t.charAt(s)))s++}
  if(e>s&&/[\p{L}\p{N}]/u.test(t.slice(s,e)))out.push([s,e])}
 while(bi<brk.length&&brk[bi]<=from)bi++;
 for(;j<n;j++){
  while(bi<brk.length&&brk[bi]<=j){var b=brk[bi++];if(b>st){emit(st,b);st=b}}
  var ch=t.charAt(j);
  if(ch==='\n'){emit(st,j);st=j+1;continue}
  if(ch==='.'||ch==='!'||ch==='?'||ch==='…'){var q=j+1;while(q<n&&/[.!?…"'”’)\]]/.test(t.charAt(q)))q++;var nx=t.charAt(q);
   if(q>=n||/\s/.test(nx)||/[A-Z"“‘(]/.test(nx)){if(ch==='.'&&AB.test(t.slice(Math.max(0,j-5),j)))continue;emit(st,q);st=q;j=q-1}}}
 if(st<n)emit(st,n);return out}
function breaksOf(tn){
 var BL=/^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TD|TH|TR|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|NAV|PRE|DT|DD|FIGCAPTION|FIGURE|TABLE|UL|OL|DL|BODY)$/,o=0,pb=null,br=[];
 for(var i=0;i<tn.length;i++){var nd=tn[i],e=nd.parentNode,x=nd;
  while(e&&!(e.tagName&&BL.test(String(e.tagName).toUpperCase())))e=e.parentNode;
  var afterBr=0;
  while(x){var ps=x.previousSibling;while(ps&&ps.nodeType===3&&!/\S/.test(ps.nodeValue))ps=ps.previousSibling;if(ps){afterBr=ps.tagName&&String(ps.tagName).toUpperCase()==='BR';break}x=x.parentNode;if(!x||x===e)break}
  if(i>0&&(e!==pb||afterBr))br.push(o);pb=e;o+=nd.nodeValue.length}
 return br}
function lsBreaks(){return breaksOf(tnodes())}

/* ---------- following along on the page ---------- */
function lsClear(){var w=R&&R.doc?hlApi():null;try{if(w)w.CSS.highlights.delete('hlspk')}catch(e){}}
function lsMark(c){
 if(!R||!R.ok)return;MOVED=1;R.off=c[0];
 var pg=flat(function(){return pageOfOff(c[0])});
 if(pg!=null&&pg!==R.page){LS.own=1;try{setPage(pg,false,1)}finally{LS.own=0}}
 else if(Date.now()-LS.last>4000){LS.last=Date.now();record()}
 var w=hlApi();if(w){try{var r=rangeAt(R.doc,c[0],c[1]);if(r){var h=new w.Highlight();h.add(r);w.CSS.highlights.set('hlspk',h)}}catch(e){}}}

/* ---------- the iPhone voice ---------- */
function lsSpeak(){
 if(!R||!LS.on||!LS.pl)return;var c=LS.ch[LS.k];if(!c){lsChEnd();return}
 var sy=speechSynthesis,g=++LS.gen;
 try{if(sy.speaking||sy.pending)sy.cancel()}catch(e){}
 lsMark(c);lsLine();
 var u=new SpeechSynthesisUtterance(lsMask().slice(c[0],c[1]).replace(/\s+/g,' ').trim());
 u.lang=R.b.lang==='id'?'id-ID':'en-US';u.rate=LST.s;
 u.onend=function(){if(g!==LS.gen)return;LS.k++;lsSpeak()};
 u.onerror=function(e){if(g!==LS.gen)return;var er=e&&e.error;if(er==='interrupted'||er==='canceled')return;
  lsStop();msg('Listening stopped','The iPhone voice stopped with the message “'+(er||'unknown')+'”. Check that the ring/silent switch is not on silent and the volume is up, then tap Listen again.')};
 try{sy.speak(u)}catch(e){lsStop();msg('Listening stopped','The iPhone voice could not start: '+(e&&e.message||'unknown reason')+'.')}
 lsMS()}
function ttsQuiet(){LS.gen++;try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}}
/* a page can start mid-word: begin at the next whole word, not at a broken one */
function wordStart(mk,off){if(off>0&&/[\p{L}\p{N}]/u.test(mk.charAt(off-1)))while(off<mk.length&&/[\p{L}\p{N}'’]/u.test(mk.charAt(off)))off++;return off}
/* starts reading the current chapter from a text offset, with the natural voice when this chapter's audio is here */
function lsBegin(from){
 if(!R||!R.ok||!LS.on)return;var off=from!=null?from:(R.off||0);
 if(vHere(R.i)){lsModeSet('au');auStart(off);return}
 lsModeSet('tts');vWhyTts();
 var mk=lsMask();off=wordStart(mk,off);
 LS.ch=lsChunks(mk,off,lsBreaks());LS.k=0;
 if(!LS.ch.length){lsChEnd();return}
 if(!lsOk()){lsStop();msg('Listen','This chapter’s natural voice is not on this iPhone yet, and this browser has no iPhone voice to use instead. Open Voice in the listening bar to get the natural voice.');return}
 lsWake(1);lsSpeak()}
function lsModeSet(m){if(LS.mode===m)return;if(m==='au'){ttsQuiet();lsWake(0)}else{auQuiet()}LS.mode=m;lsMS();lsUi()}
function lsChEnd(){
 if(!R||!LS.on)return;LS.gen++;lsClear();
 if(R.i>=R.bk.spine.length-1){MOVED=1;R.page=R.pages-1;record();lsStop();toast(isListen(R.b)?'End of episode':'End of book');return}
 LS.wait=1;LS.zero=1;LS.own=1;try{show(R.i+1,{pos:0})}finally{LS.own=0}}
function lsLoaded(){
 if(!LS.on||!LS.wait)return;LS.wait=0;var z=LS.zero;LS.zero=0;
 /* the next chapter's audio is already playing (it started the moment the last one ended): just line it up with the page */
 if(LS.keep){LS.keep=0;if(AU.cur&&AU.cur.c===R.i){auAlign(AU.cur.rec);AU.k=-1;auTick();return}}
 if(LS.pl)lsBegin(z?0:null)}
/* you turned a page or jumped while listening: it reads on from there */
function lsTouch(chapter){
 clearTimeout(LS.rt);lsClear();
 if(LS.mode==='au'){
  if(chapter){LS.keep=0;auQuiet();LS.wait=1;LS.zero=0;return}
  LS.rt=setTimeout(function(){if(LS.on&&R&&R.ok&&AU.t)auSeekOff(R.off||0)},350);return}
 ttsQuiet();
 if(chapter){LS.wait=1;LS.zero=0;return}
 LS.rt=setTimeout(function(){if(LS.on&&LS.pl&&R&&R.ok)lsBegin(null)},350)}
function lsWake(on){
 if(!on||LS.mode==='au'){var l=LS.wl;LS.wl=null;try{if(l)l.release()}catch(e){}return}
 if(LS.wl)return;
 function warn(){if(!LS.warned){LS.warned=1;toast('Keep the screen on while the iPhone voice reads. iPhone pauses it when the screen locks.')}}
 if(!navigator.wakeLock){warn();return}
 try{navigator.wakeLock.request('screen').then(function(l){LS.wl=l;l.addEventListener('release',function(){if(LS.wl===l)LS.wl=null})},warn)}catch(e){warn()}}

/* ---------- the natural voice: one audio file per chapter, kept on this iPhone ---------- */
var SILENT='data:audio/mpeg;base64,/+MYxAAAAANIAAAAAExBTUU0LjBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
var AU={el:null,ok:0,cur:null,nx:null,t:null,k:-1,from:0,self:0,approx:{},urls:[]};
function auEl(){
 if(AU.el)return AU.el;
 var a=document.createElement('audio');a.preload='auto';a.setAttribute('playsinline','');a.setAttribute('aria-hidden','true');a.style.display='none';
 document.body.appendChild(a);AU.el=a;
 a.addEventListener('timeupdate',auTick);
 a.addEventListener('ended',auEnded);
 a.addEventListener('loadedmetadata',auPos);a.addEventListener('ratechange',auPos);a.addEventListener('seeked',auPos);
 /* paused by the car, a phone call or the lock screen: show it and save the place */
 a.addEventListener('pause',function(){if(AU.self||!LS.on||LS.mode!=='au'||a.ended)return;LS.pl=0;lsUi();lsMS();record();pushNow()});
 a.addEventListener('play',function(){if(AU.self||!LS.on||LS.mode!=='au')return;if(!LS.pl){LS.pl=1;lsUi();lsMS()}});
 a.addEventListener('error',function(){if(!LS.on||LS.mode!=='au'||!a.src||a.src.indexOf('blob:')!==0)return;var c=R?R.i:0;
  auQuiet();lsModeSet('tts');toast('The natural voice for this chapter could not play, so the iPhone voice reads it. Remove and download it again under Voice.');vBad(c);if(R&&LS.pl)lsBegin(R.off)});
 return a}
function auUnlock(){var a=auEl();if(AU.ok||AU.cur||!a.paused)return;try{a.src=SILENT;var p=a.play();if(p&&p.then)p.then(function(){AU.ok=1;if(a.src===SILENT)a.pause()},function(){})}catch(e){}}
function auQuiet(keepSrc){var a=AU.el;if(!a)return;AU.self=1;try{a.pause()}catch(e){}AU.self=0;if(!keepSrc){AU.cur=null;AU.t=null}}
function auUrl(rec){var u=URL.createObjectURL(new Blob([rec.buf],{type:'audio/mpeg'}));AU.urls.push(u);if(AU.urls.length>3){try{URL.revokeObjectURL(AU.urls.shift())}catch(e){}}return u}
/* line the audio's sentence times up with this page's text */
function auAlign(rec){
 var mp=rec.map,mk=lsMask(),live=lsChunks(mk,0,lsBreaks()),T=mp.t||[];
 if(mp.m===mk.length&&T.length===live.length&&T.every(function(x,i){return x[0]===live[i][0]&&x[1]===live[i][1]})){AU.t=T;return}
 if(T.length===live.length){AU.t=live.map(function(x,i){return [x[0],x[1],T[i][2]]});return}
 /* the book changed since its audio was made: follow along by position instead */
 var L=mk.length||1,d=mp.dur||1;AU.t=live.map(function(x){return [x[0],x[1],x[0]/L*d]});
 var key=R.b.id+'|'+R.i;if(!AU.approx[key]){AU.approx[key]=1;toast('This chapter changed since its natural voice was made, so the page follows it roughly.')}}
function auIdxT(t){var T=AU.t,lo=0,hi=T.length-1,k=-1;while(lo<=hi){var m=(lo+hi)>>1;if(T[m][2]<=t+0.05){k=m;lo=m+1}else hi=m-1}return k}
function auIdxOff(off){var T=AU.t;for(var i=0;i<T.length;i++)if(T[i][1]>off)return i;return T.length-1}
function auTick(){
 if(!LS.on||LS.mode!=='au'||!AU.t||!AU.t.length||!R||!R.ok)return;
 var k=auIdxT(AU.el.currentTime);if(k<0)k=0;if(k===AU.k)return;
 var c=AU.t[k];AU.k=k;lsMark([Math.max(c[0],AU.from&&k===AU.fk?AU.from:0),c[1]]);lsLine()}
function auSeekOff(off){var k=auIdxOff(off);if(k<0)return;AU.from=off;AU.fk=k;AU.k=-1;auSeekT(AU.t[k][2])}
function auSeekT(t){var a=AU.el;try{a.currentTime=Math.max(0,t)}catch(e){}auTick()}
function auPlay(){var a=auEl();if(!LS.pl)return;a.playbackRate=LST.s;var p;try{p=a.play()}catch(e){p=null}
 if(p&&p.catch)p.catch(function(e){if(e&&e.name==='AbortError')return;LS.pl=0;lsUi();lsMS();toast('Tap play to start the natural voice. iPhone wants a tap first.')})}
function auStart(off){
 var r=R,c=R.i,fol=vFolder(R.b),g=++LS.gen;
 vRec(fol,c).then(function(rec){
  if(g!==LS.gen||R!==r||R.i!==c||!LS.on)return;
  if(!rec){vForget(fol,c);lsBegin(off);return}
  var a=auEl(),u=auUrl(rec);AU.cur={c:c,rec:rec,url:u,fol:fol};AU.nx=null;
  auAlign(rec);
  var k=auIdxOff(wordStart(lsMask(),off||0));AU.from=off||0;AU.fk=k;AU.k=-1;
  var t=k>=0&&AU.t[k]?AU.t[k][2]:0;
  AU.self=1;a.src=u;AU.self=0;
  function go(){a.removeEventListener('loadedmetadata',go);try{a.currentTime=t}catch(e){}auTick();auPlay();lsMS();auNext()}
  if(a.readyState>=1)go();else a.addEventListener('loadedmetadata',go);
  try{a.load()}catch(e){}
  lsUi()}).catch(function(e){if(g!==LS.gen)return;toast('The natural voice could not be read from this iPhone: '+why(e)+' The iPhone voice reads instead.');vForget(fol,c);lsModeSet('tts');lsBegin(off)})}
/* the next chapter with audio is opened ahead, so it starts with no gap, even with the screen locked */
function auNext(){
 var cur=AU.cur;if(!cur||!R)return;var n=vNextCh(cur.fol,cur.c);if(n==null)return;
 vRec(cur.fol,n).then(function(rec){if(AU.cur!==cur||!rec)return;AU.nx={c:n,rec:rec,url:auUrl(rec),fol:cur.fol}}).catch(function(){})}
function auEnded(){
 if(!LS.on||LS.mode!=='au'||!R)return;var cur=AU.cur,nx=AU.nx;
 if(!cur)return;
 if(vNextCh(cur.fol,cur.c)==null){MOVED=1;R.page=R.pages-1;record();lsStop();toast(isListen(R.b)?'End of episode':'End of book');return}
 if(nx){
  var a=AU.el;AU.self=1;a.src=nx.url;AU.self=0;a.playbackRate=LST.s;
  try{var p=a.play();if(p&&p.catch)p.catch(function(){})}catch(e){}
  AU.cur=nx;AU.nx=null;AU.t=null;AU.k=-1;AU.from=0;
  LS.keep=1;LS.wait=1;LS.zero=1;LS.own=1;try{show(nx.c,{pos:0})}finally{LS.own=0}
  lsMS();auNext();return}
 /* the next chapter's natural voice is not here yet: the iPhone voice takes over (it needs the screen on) */
 lsModeSet('tts');lsChEnd();
 if(document.hidden)vLater=1}
var vLater=0;
function auPos(){
 if(!('mediaSession' in navigator)||!AU.el||LS.mode!=='au')return;var a=AU.el;
 try{if(isFinite(a.duration)&&a.duration>0)navigator.mediaSession.setPositionState({duration:a.duration,playbackRate:a.playbackRate||1,position:Math.min(a.currentTime,a.duration)})}catch(e){}}

/* ---------- lock screen, CarPlay and headphone controls ---------- */
function lsMS(){
 if(!('mediaSession' in navigator)||!R)return;var ms=navigator.mediaSession,au=LS.mode==='au';
 try{var art=D.cov[R.b.id]?[{src:D.cov[R.b.id],sizes:'200x300',type:'image/jpeg'}]:[{src:'icons/apple-touch-icon.png',sizes:'180x180',type:'image/png'}];
  ms.metadata=new MediaMetadata({title:chTitle(R.i),artist:R.b.author||R.b.title,album:R.b.title,artwork:art});ms.playbackState=LS.pl?'playing':'paused'}catch(e){}
 function on(a,f){try{ms.setActionHandler(a,f)}catch(e){}}
 on('play',function(){lsPlay(1)});on('pause',function(){lsPlay(0)});
 if(au){
  on('seekbackward',function(d){auSeekT(AU.el.currentTime-((d&&d.seekOffset)||15))});
  on('seekforward',function(d){auSeekT(AU.el.currentTime+((d&&d.seekOffset)||15))});
  on('seekto',function(d){if(d&&d.seekTime!=null)auSeekT(d.seekTime)});
  on('previoustrack',null);on('nexttrack',null);auPos()}
 else{on('seekto',null);on('previoustrack',function(){lsGo(-1)});on('nexttrack',function(){lsGo(1)});
  on('seekbackward',function(){lsGo(-1)});on('seekforward',function(){lsGo(1)})}}
function lsMSOff(){if(!('mediaSession' in navigator))return;try{navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none';['play','pause','previoustrack','nexttrack','seekbackward','seekforward','seekto'].forEach(function(a){try{navigator.mediaSession.setActionHandler(a,null)}catch(e){}})}catch(e){}}

/* ---------- the listening bar ---------- */
function lsLine(){var t=document.getElementById('rlst');if(t&&R)t.textContent=chTitle(R.i)}
function lsUi(){
 var p=document.getElementById('rpp'),s=document.getElementById('rspd'),l=document.getElementById('rls'),v=document.getElementById('rvc');
 if(p){p.innerHTML=icon(LS.pl?'pause':'play');p.setAttribute('aria-label',LS.pl?'Pause':'Play')}
 if(s)s.textContent=(LST.s+'').replace(/^0\./,'.')+'x';
 if(l)l.setAttribute('aria-pressed',String(!!LS.on));
 if(v&&R){var nm=vName(R.b),here=LS.on&&LS.mode==='au';v.textContent=nm+(LS.on&&!here&&nm!=='iPhone voice'?' · iPhone voice for now':'');v.setAttribute('aria-label','Voice: '+v.textContent+'. Change voice')}
 lsLine()}
function lsStart(){
 if(!R||!R.ok)return;
 if(LS.on){lsStop();return}
 auUnlock();
 /* first listen of an English book: pick its voice once */
 if(vCanNatural(R.b)&&!vVoiceOf(R.b)){vPick(1);return}
 if(!lsOk()&&!vNat(R.b)){msg('Listen','This browser cannot read aloud. Update iOS, then try again.');return}
 LS.on=1;LS.pl=1;LS.wait=0;LS.zero=0;LS.last=0;LS.keep=0;
 R.node.classList.add('lsn');R.node.classList.add('hide');relayout();
 lsUi();vEnsure();lsBegin(R.off||0)}
function lsStop(noui){
 clearTimeout(LS.rt);var was=LS.on;LS.on=0;LS.pl=0;LS.wait=0;LS.keep=0;
 ttsQuiet();auQuiet();
 lsClear();lsWake(0);if(was)lsMSOff();LS.mode='tts';
 if(R&&R.node){var had=R.node.classList.contains('lsn');R.node.classList.remove('lsn');if(had&&!noui)relayout()}
 if(was&&R){record();pushNow()}
 if(!noui)lsUi()}
function lsPlay(on){
 if(!LS.on||on===LS.pl)return;LS.pl=on;
 if(LS.mode==='au'){if(on){if(LS.wait){}else if(AU.cur)auPlay();else lsBegin(R.off)}else{auQuiet(1);record();pushNow()}lsMS();lsUi();return}
 if(on){lsWake(1);lsSpeak()}else{ttsQuiet();lsWake(0);lsMS();record();pushNow()}
 lsUi()}
function lsGo(d){
 if(!LS.on||LS.wait)return;
 if(LS.mode==='au'){if(!AU.t)return;var k=Math.max(0,(AU.k<0?0:AU.k)+d);if(k>=AU.t.length){auSeekT(AU.el.duration||0);return}LS.pl=1;AU.k=-1;auSeekT(AU.t[k][2]);auPlay();lsUi();lsMS();return}
 LS.k=Math.max(0,LS.k+d);LS.pl=1;lsWake(1);lsUi();
 if(LS.k>=LS.ch.length)lsChEnd();else lsSpeak()}
function lsSpeed(){var i=SPEEDS.indexOf(LST.s);LST.s=SPEEDS[(i+1)%SPEEDS.length];lsSet(K.tts,LST);lsUi();
 if(LS.mode==='au'){if(AU.el)AU.el.playbackRate=LST.s;return}
 if(LS.on&&LS.pl&&!LS.wait)lsSpeak()}
/* back from another app or the lock screen */
document.addEventListener('visibilitychange',function(){
 if(!R)return;
 if(document.hidden){if(LS.on){record();pushNow()}return}
 if(!LS.on)return;
 if(LS.mode==='au'){AU.k=-1;auTick();if(vLater){vLater=0;toast('The natural voice for the next chapter is not on this iPhone yet, so the iPhone voice reads it.')}return}
 if(!LS.pl)return;lsWake(1);if(LS.wait)return;
 var sy=window.speechSynthesis;if(sy&&(!sy.speaking||sy.paused)){ttsQuiet();lsSpeak();toast('Picked up where it stopped')}});
