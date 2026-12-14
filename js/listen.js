/* Listen: reads the open book aloud with the iPhone's own voice (the one chosen in Settings > Accessibility > Spoken Content).
   No voice picker. It reads from your place on the page, follows along, turns pages and chapters by itself,
   and your listening place is your reading place, so it is saved the same way.
   Verse numbers, footnote markers and (in Bibles) headings are skipped: they stay on the page but are not spoken. */
'use strict';
var LS={on:0,pl:0,gen:0,ch:[],k:0,own:0,wait:0,zero:0,wl:null,warned:0,rt:0,last:0};
var LST=Object.assign({s:1},lsGet(K.tts,{}));
var SPEEDS=[0.75,1,1.25,1.5,1.75,2];
function lsOk(){return !!(window.speechSynthesis&&window.SpeechSynthesisUtterance)}
/* iOS only lets a page speak after a tap: call this inside the tap, before anything slow */
function lsUnlock(){try{if(!lsOk())return;var u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}catch(e){}}
function isBible(){var b=R.b,t=(b.title+' '+b.author+' '+(R.bk.title||''));if(/\bbible\b|alkitab|scripture/i.test(t))return true;
 var n=0;Array.prototype.forEach.call(R.doc.querySelectorAll('sup'),function(s){if(/^\s*\d{1,3}\s*$/.test(s.textContent))n++});return n>=8}
/* the chapter text with every skipped part turned into spaces, so offsets still match the page */
var VERSE=/(^|\s)(v|vn|vs|verse|verses|versenum|verse-num|verse-number|versenumber|vnum|chapternum|chapter-num|chapnum|cv|c-num|v-num|fn|fnref|noteref|footnote-ref)(\s|$)/i;
function skipNode(el,bible){
 for(var e=el;e&&e!==R.doc.body;e=e.parentNode){
  if(!e.tagName)continue;var tg=e.tagName.toLowerCase(),cl=e.getAttribute('class')||'',et=e.getAttribute('epub:type')||'';
  if(tg==='sup'&&/^\s*[\d\s,:\-–a-z]{0,8}\s*$/i.test(e.textContent))return true;
  if(VERSE.test(cl)||/noteref|footnote/.test(et))return true;
  if(tg==='a'&&/^\s*\[?\d{1,3}\]?\s*$/.test(e.textContent)&&(e.getAttribute('href')||'').indexOf('#')>=0)return true;
  if(bible&&(/^h[1-6]$/.test(tg)||/(^|\s)(meta|theme|heading|title|chapter-title|section-title|psalm-title|superscription|subtitle)(\s|$)/i.test(cl)))return true}
 return false}
function lsMask(){
 if(R.mask!=null)return R.mask;
 var bible=isBible(),out=[];
 tnodes().forEach(function(n){var v=n.nodeValue;out.push(skipNode(n.parentNode,bible)?v.replace(/[^\n]/g,' '):v)});
 /* a verse number typed as plain text at the start of a line ("12 And he said") */
 var s=out.join('');
 if(bible)s=s.replace(/(^|\n|[.!?;:”"’]\s+)(\d{1,3})(?=\s+[A-Z“"‘(])/g,function(m,a,d){return a+d.replace(/\d/g,' ')});
 R.mask=s;return s}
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
function lsBreaks(){
 var BL=/^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TD|TH|TR|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|NAV|PRE|DT|DD|FIGCAPTION|FIGURE|TABLE|UL|OL|DL|BODY)$/,tn=tnodes(),o=0,pb=null,br=[];
 for(var i=0;i<tn.length;i++){var nd=tn[i],e=nd.parentNode,x=nd;
  while(e&&!(e.tagName&&BL.test(String(e.tagName).toUpperCase())))e=e.parentNode;
  var afterBr=0;
  while(x){var ps=x.previousSibling;while(ps&&ps.nodeType===3&&!/\S/.test(ps.nodeValue))ps=ps.previousSibling;if(ps){afterBr=ps.tagName&&String(ps.tagName).toUpperCase()==='BR';break}x=x.parentNode;if(!x||x===e)break}
  if(i>0&&(e!==pb||afterBr))br.push(o);pb=e;o+=nd.nodeValue.length}
 return br}
function lsClear(){var w=R&&R.doc?hlApi():null;try{if(w)w.CSS.highlights.delete('hlspk')}catch(e){}}
function lsMark(c){
 if(!R||!R.ok)return;MOVED=1;R.off=c[0];
 var pg=flat(function(){return pageOfOff(c[0])});
 if(pg!=null&&pg!==R.page){LS.own=1;try{setPage(pg,false,1)}finally{LS.own=0}}
 else if(Date.now()-LS.last>4000){LS.last=Date.now();record()}
 var w=hlApi();if(w){try{var r=rangeAt(R.doc,c[0],c[1]);if(r){var h=new w.Highlight();h.add(r);w.CSS.highlights.set('hlspk',h)}}catch(e){}}}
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
function lsBegin(from){
 if(!R||!R.ok||!LS.on)return;var off=from!=null?from:(R.off||0);
 var mk=lsMask();
 /* a page can start mid-word: begin at the next whole word, not at a broken one */
 if(off>0&&/[\p{L}\p{N}]/u.test(mk.charAt(off-1)))while(off<mk.length&&/[\p{L}\p{N}'’]/u.test(mk.charAt(off)))off++;
 LS.ch=lsChunks(mk,off,lsBreaks());LS.k=0;
 if(!LS.ch.length){lsChEnd();return}lsSpeak()}
function lsChEnd(){
 if(!R||!LS.on)return;LS.gen++;lsClear();
 if(R.i>=R.bk.spine.length-1){MOVED=1;R.page=R.pages-1;record();lsStop();toast(isListen(R.b)?'End of episode':'End of book');return}
 LS.wait=1;LS.zero=1;LS.own=1;try{show(R.i+1,{pos:0})}finally{LS.own=0}}
function lsLoaded(){if(!LS.on||!LS.wait)return;LS.wait=0;var z=LS.zero;LS.zero=0;if(LS.pl)lsBegin(z?0:null)}
/* you turned a page or jumped while listening: it reads on from there */
function lsTouch(chapter){
 LS.gen++;try{speechSynthesis.cancel()}catch(e){}clearTimeout(LS.rt);lsClear();
 if(chapter){LS.wait=1;LS.zero=0;return}
 LS.rt=setTimeout(function(){if(LS.on&&LS.pl&&R&&R.ok)lsBegin(null)},350)}
function lsWake(on){
 if(!on){var l=LS.wl;LS.wl=null;try{if(l)l.release()}catch(e){}return}
 if(LS.wl)return;
 function warn(){if(!LS.warned){LS.warned=1;toast('Keep the screen on while listening. iPhone pauses the voice when the screen locks.')}}
 if(!navigator.wakeLock){warn();return}
 try{navigator.wakeLock.request('screen').then(function(l){LS.wl=l;l.addEventListener('release',function(){if(LS.wl===l)LS.wl=null})},warn)}catch(e){warn()}}
function lsMS(){
 if(!('mediaSession' in navigator)||!R)return;var ms=navigator.mediaSession;
 try{ms.metadata=new MediaMetadata({title:chTitle(R.i),artist:R.b.title,album:'Library'});ms.playbackState=LS.pl?'playing':'paused'}catch(e){}
 function on(a,f){try{ms.setActionHandler(a,f)}catch(e){}}
 on('play',function(){lsPlay(1)});on('pause',function(){lsPlay(0)});
 on('previoustrack',function(){lsGo(-1)});on('nexttrack',function(){lsGo(1)});
 on('seekbackward',function(){lsGo(-1)});on('seekforward',function(){lsGo(1)})}
function lsMSOff(){if(!('mediaSession' in navigator))return;try{navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none';['play','pause','previoustrack','nexttrack','seekbackward','seekforward'].forEach(function(a){try{navigator.mediaSession.setActionHandler(a,null)}catch(e){}})}catch(e){}}
function lsLine(){var t=document.getElementById('rlst');if(t&&R)t.textContent=chTitle(R.i)}
function lsUi(){
 var p=document.getElementById('rpp'),s=document.getElementById('rspd'),l=document.getElementById('rls');
 if(p){p.innerHTML=icon(LS.pl?'pause':'play');p.setAttribute('aria-label',LS.pl?'Pause':'Play')}
 if(s)s.textContent=(LST.s+'').replace(/^0\./,'.')+'x';
 if(l)l.setAttribute('aria-pressed',String(!!LS.on));lsLine()}
function lsStart(){
 if(!R||!R.ok)return;
 if(!lsOk()){msg('Listen','This browser cannot read aloud. Update iOS, then try again.');return}
 if(LS.on){lsStop();return}
 LS.on=1;LS.pl=1;LS.wait=0;LS.zero=0;LS.last=0;
 R.node.classList.add('lsn');R.node.classList.add('hide');relayout();
 lsWake(1);lsUi();lsBegin(R.off||0)}
function lsStop(noui){
 clearTimeout(LS.rt);var was=LS.on;LS.on=0;LS.pl=0;LS.wait=0;LS.gen++;
 try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}
 lsClear();lsWake(0);if(was)lsMSOff();
 if(R&&R.node){var had=R.node.classList.contains('lsn');R.node.classList.remove('lsn');if(had&&!noui)relayout()}
 if(was&&R)record();
 if(!noui)lsUi()}
function lsPlay(on){
 if(!LS.on||on===LS.pl)return;LS.pl=on;
 if(on){lsWake(1);lsSpeak()}else{LS.gen++;try{speechSynthesis.cancel()}catch(e){}lsWake(0);lsMS();record();pushNow()}
 lsUi()}
function lsGo(d){
 if(!LS.on||LS.wait)return;
 LS.k=Math.max(0,LS.k+d);LS.pl=1;lsWake(1);lsUi();
 if(LS.k>=LS.ch.length)lsChEnd();else lsSpeak()}
function lsSpeed(){var i=SPEEDS.indexOf(LST.s);LST.s=SPEEDS[(i+1)%SPEEDS.length];lsSet(K.tts,LST);lsUi();if(LS.on&&LS.pl&&!LS.wait)lsSpeak()}
/* back from another app or the lock screen: pick up where the voice stopped */
document.addEventListener('visibilitychange',function(){
 if(document.hidden||!LS.on||!LS.pl||!R)return;lsWake(1);if(LS.wait)return;
 var sy=window.speechSynthesis;if(sy&&(!sy.speaking||sy.paused)){try{sy.cancel()}catch(e){}LS.gen++;lsSpeak();toast('Picked up where it stopped')}});
