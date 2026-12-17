/* Natural voice: which voice each book uses, making its audio, and keeping it on this iPhone.
   - Puck (a man's voice) and Heart (a woman's voice) are Kokoro voices. Each book asks once which one it uses.
   - The app sends the book's sentences (with their places in the text) to AJHQ, which keeps them in the Drive folder
     "Library Audio". A free GitHub runner turns them into MP3s and puts them back there, chapter by chapter.
   - While Library is open, finished chapters are downloaded and kept on this iPhone (IndexedDB store "audio").
   Nothing of the book goes into the public GitHub repo. */
'use strict';
var VK={voice:'lib-voice',meta:'lib-vmeta',told:'lib-vtold'};
var VNAME={am_puck:'Puck',af_heart:'Heart'};
var VV=lsGet(VK.voice,{}),VM=lsGet(VK.meta,{}),AH={},VS={},VP={busy:0,t:0,dl:null},VSET=null;

/* ---------- which voice ---------- */
function vEnglish(b){return !/^(id|in|ms)\b/i.test(String(b.lang||''))}
function vCanNatural(b){return !!b&&connected()&&vEnglish(b)}
function vVoiceOf(b){if(VV[b.id])return VV[b.id];if(/never split the difference/i.test(b.title))return 'am_puck';return ''}
function vNat(b){var v=vVoiceOf(b);return VNAME[v]&&vCanNatural(b)?v:''}
function vName(b){return VNAME[vNat(b)]||'iPhone voice'}
function vFolder(b){return b.id+'-'+vNat(b)}

/* ---------- what is on this iPhone ---------- */
function vLoadHave(){return idbDo('audio','readonly',function(s){return s.getAllKeys()}).then(function(k){AH={};(k||[]).forEach(function(x){var i=String(x).lastIndexOf('|');if(i<0)return;var f=x.slice(0,i);(AH[f]=AH[f]||{})[+x.slice(i+1)]=1})}).catch(function(){})}
function vHere(c){if(!R||!vNat(R.b))return false;var h=AH[vFolder(R.b)];return !!(h&&h[c])}
function vRec(fol,c){return idbDo('audio','readonly',function(s){return s.get(fol+'|'+c)})}
function vForget(fol,c){if(AH[fol])delete AH[fol][c];return idbDo('audio','readwrite',function(s){return s.delete(fol+'|'+c)}).catch(function(){})}
function vBad(c){if(R&&vNat(R.b))vForget(vFolder(R.b),c)}
/* the next chapter after c that has words to read (pictures-only chapters have no audio) */
function vNextCh(fol,c){var m=VM[fol];if(m&&m.chs&&m.chs.length){var n=null;m.chs.forEach(function(x){if(x>c&&(n==null||x<n))n=x});return n}
 return R&&c+1<R.bk.spine.length?c+1:null}

/* ---------- talking to AJHQ ---------- */
function vGet(op,q){
 var u=CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=_libaudio&op='+op;Object.keys(q||{}).forEach(function(k){u+='&'+k+'='+encodeURIComponent(q[k])});
 return fetch(u).then(function(r){return r.text()}).then(function(t){var j;try{j=JSON.parse(t)}catch(e){throw new Error('la-html')}
  if(j&&j.error)throw new Error('la-'+j.error+(j.message?':'+j.message:''));
  /* an Apps Script without the natural voice line answers like a normal tab read (rows) */
  if(j&&Array.isArray(j.rows))throw new Error('la-nohook');
  if(!j||(!j.ok&&j.data==null))throw new Error('la-odd');return j})}
function vPost(op,o){o.app='libaudio';o.op=op;o.token=CFG.token;
 return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(o)}).then(function(r){return r.text()}).then(function(t){var j;try{j=JSON.parse(t)}catch(e){throw new Error('la-html')}
  if(j&&j.error){if(j.error==='bad-request'&&op==='setkey')throw new Error('la-nohook');throw new Error('la-'+j.error+(j.message?':'+j.message:''))}
  if(!j||!j.ok)throw new Error('la-nohook');return j})}
/* a plain reason for each way a natural voice request can fail */
function vWhy(e){
 var m=String(e&&e.message||e),d=m.indexOf(':')>0?m.slice(m.indexOf(':')+1):'';
 if(m==='la-nohook')return 'Your AJHQ Apps Script is missing the natural voice line (apps-script was replaced by a version without it). Paste the newest apps-script.txt into AJHQ, then deploy a new version.';
 if(m==='la-token')return 'Your Apps Script did not accept Library’s secret code. Check the code in Settings › Connect.';
 if(m.indexOf('la-not-in-folder')===0)return 'An audio file is no longer in your Drive folder “Library Audio”. Library downloads it again on the next try.';
 if(m.indexOf('la-gone')===0)return 'This book’s folder in “Library Audio” was removed. Tap Make the voice to make it again.';
 if(m.indexOf('la-server')===0)return 'Your Apps Script hit an error'+(d?': '+d:'')+'. Library tries again in a few minutes.';
 if(m.indexOf('la-bad-request')===0)return 'Your Apps Script did not understand a natural voice request. Make sure library-audio in AJHQ is the newest copy, then deploy a new version.';
 if(m==='la-html')return 'Your Apps Script sent back a page instead of an answer. It may be busy or need a new deployment. Library tries again in a few minutes.';
 if(m==='la-odd')return 'Your Apps Script sent back an answer Library does not understand. Make sure library-audio in AJHQ is the newest copy.';
 if(m==='size')return 'An audio file arrived incomplete. Library downloads it again on the next try.';
 return why(e)}
function vB64all(id,onPart){
 var parts=[],tot=0;
 function one(i){return vGet('file',{id:id,part:i}).then(function(j){if(typeof j.data!=='string')throw new Error('la-odd');tot=j.size;parts.push(b64(j.data));if(onPart)onPart();return i+1<j.n?one(i+1):0})}
 return one(0).then(function(){var len=0;parts.forEach(function(p){len+=p.length});if(len!==tot)throw new Error('size');var u=new Uint8Array(len),o=0;parts.forEach(function(p){u.set(p,o);o+=p.length});return u})}
/* one finished chapter: its timing map and its MP3 pieces, joined into one file and kept on this iPhone */
function vFetch(fol,d){
 return vB64all(d.map).then(function(u){var map=JSON.parse(new TextDecoder().decode(u)),bufs=[],i=0;
  VP.dl={c:d.c,i:0,n:d.segs.length};vSheetUi();
  return d.segs.reduce(function(p,id){return p.then(function(){return vB64all(id).then(function(x){bufs.push(x);VP.dl.i=++i;vSheetUi()})})},Promise.resolve()).then(function(){
   var len=0;bufs.forEach(function(x){len+=x.length});var all=new Uint8Array(len),o=0;bufs.forEach(function(x){all.set(x,o);o+=x.length});
   try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
   return idbDo('audio','readwrite',function(s){return s.put({buf:all.buffer,map:map,ts:Date.now(),b:len},fol+'|'+d.c)}).then(function(){(AH[fol]=AH[fol]||{})[d.c]=1;VP.dl=null})})}).catch(function(e){VP.dl=null;throw e})}

/* ---------- making the audio ---------- */
/* reads each chapter the same way the reader shows it, so every sentence's place matches the page */
function vChapter(bk,b,i){
 var it=bk.spine[i];if(/^image\//.test(it.t))return Promise.resolve(null);
 function parse(xml){return lbPrep(bk,it,xml).then(function(h){return new DOMParser().parseFromString(inject(h),xml?'application/xhtml+xml':'text/html')})}
 return parse(true).then(function(d){if(d.getElementsByTagName('parsererror').length||d.documentElement.nodeName==='parsererror')return parse(false);return d}).then(function(d){
  if(!d||!d.body)return null;var tn=tnodesOf(d),mk=maskOf(d,tn,isBibleOf(b,bk,d)),ch=lsChunks(mk,0,breaksOf(tn));
  return {c:i,m:mk.length,k:ch.map(function(x){return [x[0],x[1],mk.slice(x[0],x[1]).replace(/\s+/g,' ').trim()]})}}).catch(function(){return null})}
function vMake(){
 if(!R)return Promise.reject(new Error('Open the book first.'));
 var r=R,b=R.b,bk=R.bk,v=vNat(b),fol=vFolder(b),n=bk.spine.length,out=[];
 if(!v)return Promise.reject(new Error('This book uses the iPhone voice.'));
 var order=[];for(var i=0;i<n;i++)order.push((r.i+i)%n);
 VS[fol]={making:1,at:Date.now()};vSheetUi();
 return order.reduce(function(p,i){return p.then(function(){return vChapter(bk,b,i).then(function(ch){if(ch&&ch.k.length)out.push(ch)})})},Promise.resolve()).then(function(){
  if(!out.length)throw new Error('This book has no text the voice can read.');
  VM[fol]={chs:out.map(function(c){return c.c}).sort(function(a,b){return a-b})};lsSet(VK.meta,VM);
  return vPost('job',{folder:fol,job:{voice:v,chapters:out}})}).then(function(j){
  VS[fol]={job:true,total:out.length,done:[],ts:Date.now(),started:0,at:Date.now()};vSheetUi();
  toast('Making the '+VNAME[v]+' voice for this book on GitHub’s free computers. The first chapter is usually ready in 10 to 20 minutes'+(j.start==='now'?'':' (it starts within 10 minutes)')+'. Until then the iPhone voice reads.');
  clearTimeout(VP.t);VP.t=setTimeout(vPump,90000);return j}).catch(function(e){VS[fol]={err:vWhy(e),at:Date.now()};vSheetUi();throw e})}
/* called when listening starts: make the audio if it was never made, then keep fetching what is ready */
var VCHK=null;
function vEnsure(){
 if(!R||!vNat(R.b))return;var fol=vFolder(R.b),r=R;
 if(!VCHK)VCHK=vGet('check').then(function(j){return !!j.key},function(e){VCHK=null;throw e});
 VCHK.then(function(set){
  if(!set){vWarnOnce('setup','The natural voice is not set up yet, so the iPhone voice reads. Open Settings › Natural voice once to set it up.');return}
  return vGet('state',{folder:fol}).then(function(st){
   vState(fol,st);if(R!==r)return;
   if(!st.job)return vMake().catch(function(e){msg('Natural voice',vWhy(e)+' The iPhone voice reads for now.')});
   vPump()})}).catch(function(e){vWarnOnce('err','The natural voice could not be checked, so the iPhone voice reads: '+vWhy(e))})}
function vState(fol,st){st.at=Date.now();VS[fol]=st;if(st.chs&&st.chs.length){VM[fol]={chs:st.chs.slice().sort(function(a,b){return a-b})};lsSet(VK.meta,VM)}
 if(st.error)vWarnOnce('e:'+fol+st.error,'The natural voice maker stopped: '+st.error)}
var VTOLD={};function vWarnOnce(k,m){if(VTOLD[k])return;VTOLD[k]=1;toast(m)}
/* while the book is open: fetch finished chapters, the one you are on first */
function vPump(){
 clearTimeout(VP.t);if(!R||!connected()||VP.busy)return;var b=R.b,v=vNat(b);if(!v)return;var fol=vFolder(b),n=R.bk.spine.length,at=R.i;
 VP.busy=1;vSheetUi();
 vGet('state',{folder:fol}).then(function(st){
  vState(fol,st);var have=AH[fol]||{};
  var miss=(st.done||[]).filter(function(d){return !have[d.c]}).sort(function(a,b){return ((a.c-at+n)%n)-((b.c-at+n)%n)});
  return miss.reduce(function(p,d){return p.then(function(){if(!R||R.b!==b||vFolder(R.b)!==fol)return;return vFetch(fol,d).then(function(){vSheetUi();vReady(fol,d.c)})})},Promise.resolve()).then(function(){return st})}).then(function(st){
  VP.busy=0;vSheetUi();if(st.job&&(st.done||[]).length<st.total)VP.t=setTimeout(vPump,60000)},function(e){
  VP.busy=0;VS[fol]=Object.assign(VS[fol]||{},{err:vWhy(e),at:Date.now()});vSheetUi();vWarnOnce('pump'+fol,'The natural voice did not download: '+vWhy(e)+' Library tries again in a few minutes.');VP.t=setTimeout(vPump,180000)})}
/* the chapter you are listening to just arrived: switch from the iPhone voice to the natural voice at the same sentence */
function vReady(fol,c){
 if(!LS.on||LS.mode!=='tts'||!R||R.i!==c||vFolder(R.b)!==fol||LS.wait)return;
 var off=(LS.ch[LS.k]||[R.off||0])[0];ttsQuiet();toast('The '+vName(R.b)+' voice is here for this chapter.');lsBegin(off)}
/* why the iPhone voice is reading a natural-voice book (said once per book and session) */
function vWhyTts(){
 if(!R||!vNat(R.b))return;var fol=vFolder(R.b),st=VS[fol]||{},nm=vName(R.b);
 if(VTOLD['tts'+fol])return;VTOLD['tts'+fol]=1;
 if(st.job&&(st.done||[]).some(function(d){return d.c===R.i}))toast('The '+nm+' voice for this chapter is downloading. The iPhone voice reads until it is here.');
 else if(st.job)toast('The '+nm+' voice for this chapter is still being made. The iPhone voice reads until it is ready.')}

/* ---------- sheets ---------- */
function vPick(start){
 var b=R.b,cur=vVoiceOf(b)||'';
 VSET=sheet('<h2>Which voice for this book?</h2><p class="muted">'+esc(b.title)+'</p><div class="menu">'+
  [['am_puck','Puck','A man’s voice'],['af_heart','Heart','A woman’s voice'],['iphone','iPhone voice','Your Spoken Content voice. Needs the screen on']].map(function(x){
   return '<button data-vo="pick" data-v="'+x[0]+'" data-s="'+(start?1:0)+'"'+(cur===x[0]?' aria-current="true"':'')+'><b>'+x[1]+'</b><span>'+x[2]+'</span></button>'}).join('')+'</div>'+
  (start?'':'<div id="vstat"></div>')+
  '<p class="hint">Library remembers the voice for this book. Puck and Heart keep playing with the screen locked and in CarPlay. Indonesian books always use the iPhone voice.</p><button class="btn alt" data-close>Close</button>');
 vSheetUi()}
function vSheetUi(){
 var box=document.getElementById('vstat');if(!box||!R)return;var b=R.b,v=vNat(b);
 if(!vEnglish(b)){box.innerHTML='<p class="lead">This book is not in English, so the iPhone voice reads it.</p>';return}
 if(!connected()){box.innerHTML='<p class="lead">Connect Library in Settings to use Puck or Heart.</p>';return}
 if(!v){box.innerHTML='';return}
 var fol=vFolder(b),st=VS[fol]||{},here=Object.keys(AH[fol]||{}).length,h='';
 if(st.making)h='<p class="lead">Getting the book ready for the '+VNAME[v]+' voice…</p>';
 else if(st.err)h='<p class="err">'+esc(st.err)+'</p>';
 else if(!st.at)h='<p class="lead">Checking…</p>';
 else if(!st.job)h='<p class="lead">The '+VNAME[v]+' voice is not made for this book yet.</p><button class="btn" data-vo="make">Make the '+VNAME[v]+' voice</button>';
 else{var tot=st.total||0,dn=(st.done||[]).length;
  h='<p class="lead">'+here+' of '+tot+' chapters are on this '+(/iPad/.test(navigator.userAgent)?'iPad':'iPhone')+'. '+(dn<tot?(dn+' of '+tot+' are made so far.'):'All chapters are made.')+'</p>';
  if(VP.dl)h+='<p class="muted">Downloading chapter '+(VP.dl.c+1)+', part '+Math.min(VP.dl.i+1,VP.dl.n)+' of '+VP.dl.n+'…</p>';
  if(st.error)h+='<p class="err">The voice maker stopped: '+esc(st.error)+'</p><button class="btn" data-vo="make">Try making it again</button>';
  else if(dn<tot&&!st.started&&Date.now()-(st.ts||0)>25*60000)h+='<p class="err">The voice maker has not started after 25 minutes. Check that the GitHub secret LIBRARY_AUDIO is saved (Settings › Natural voice shows how).</p>';
  if(!VP.busy&&dn>here)h+='<button class="btn" data-vo="get">Download the ready chapters</button>';
  if(here)h+='<button class="btn alt" data-vo="rm">Remove this voice from this device</button>'}
 box.innerHTML=h}
function vSetupSheet(){
 sheet('<h2>Natural voice</h2><p class="lead">Puck (a man’s voice) and Heart (a woman’s voice) read your English books. The audio is made for free on GitHub, kept in your Google Drive folder “Library Audio”, and saved on this device, so it keeps playing with the screen locked, under Google Maps and in CarPlay.</p>'+
  '<p class="muted" id="vsst">'+(connected()?'Checking…':'Connect Library first (Settings › Connect).')+'</p><div id="vskey"></div><div id="vsbtn"></div>'+
  '<div class="menu"><button data-vo="clear">Remove all natural voice audio from this device<span id="vssz"></span></button></div><button class="btn alt" data-close>Close</button>');
 vSize();if(!connected())return;
 vGet('check').then(function(j){VCHK=Promise.resolve(!!j.key);var s=document.getElementById('vsst'),bt=document.getElementById('vsbtn');if(!s)return;
  s.textContent=j.key?'Set up. Books you listen to get their voice made automatically.':'Not set up yet. It takes one copy and paste in GitHub.';
  if(bt)bt.innerHTML='<button class="btn'+(j.key?' alt':'')+'" data-vo="newkey">'+(j.key?'Make a new key (replaces the old one)':'Set up natural voice')+'</button>'},function(e){var s=document.getElementById('vsst');if(s)s.textContent=vWhy(e)})}
function vSize(){idbDo('audio','readonly',function(s){return s.getAll()}).then(function(L){var t=0;(L||[]).forEach(function(r){t+=r&&r.b||0});var e=document.getElementById('vssz');if(e)e.textContent=Math.round(t/1048576)+' MB'}).catch(function(){})}
function vNewKey(){
 var a=new Uint8Array(24);crypto.getRandomValues(a);var k=Array.prototype.map.call(a,function(x){return ('0'+x.toString(16)).slice(-2)}).join('');
 var s=document.getElementById('vsst');if(s)s.textContent='Saving the key in your Apps Script…';
 vPost('setkey',{k:k}).then(function(){
  VCHK=Promise.resolve(true);if(s)s.textContent='Key saved in your Apps Script. Now put the same key in GitHub:';
  var box=document.getElementById('vskey');if(!box)return;
  box.innerHTML='<ol class="steps"><li>Tap <b>Copy</b>.</li><li>Open <a href="https://github.com/ajthereal/library/settings/secrets/actions/new" target="_blank" rel="noopener">GitHub’s new secret page for Library</a>.</li><li>Name: <b>LIBRARY_AUDIO</b>. Paste into Secret, then tap <b>Add secret</b>.</li></ol>'+
   '<label class="fld"><span>Secret (keep it private)</span><textarea id="vsec" rows="3" readonly>'+esc(CFG.url+'|'+k)+'</textarea></label><button class="btn" data-vo="copy">Copy</button>';
  var bt=document.getElementById('vsbtn');if(bt)bt.innerHTML=''},function(e){if(s)s.textContent=vWhy(e)})}

document.addEventListener('click',function(e){
 var el=e.target.closest('[data-vo]');if(!el)return;var a=el.dataset.vo,v=el.dataset.v;
 if(a==='pick'){if(!R)return;var was=LS.on,old=vNat(R.b);VV[R.b.id]=v;lsSet(VK.voice,VV);closeSheets();
  if(el.dataset.s==='1'){lsStart();return}
  if(was&&old!==vNat(R.b)){lsStop();lsStart()}
  else if(vNat(R.b))vEnsure();
  toast('Voice for this book: '+vName(R.b));return}
 if(a==='make'){vMake().catch(function(err){msg('Natural voice',vWhy(err))});return}
 if(a==='get'){vPump();return}
 if(a==='rm'){if(!R)return;var fol=vFolder(R.b),ks=Object.keys(AH[fol]||{});
  if(LS.on&&LS.mode==='au'){lsStop()}
  Promise.all(ks.map(function(c){return vForget(fol,+c)})).then(function(){toast('Removed from this device. It stays in Drive and downloads again when you listen.');vSheetUi()});return}
 if(a==='setup'){closeSheets();vSetupSheet();return}
 if(a==='newkey'){vNewKey();return}
 if(a==='copy'){var t=document.getElementById('vsec');if(!t)return;var done=function(){toast('Copied')};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t.value).then(done,function(){t.select();toast('Select the text and copy it')});else{t.select();toast('Select the text and copy it')}return}
 if(a==='clear'){if(LS.on&&LS.mode==='au')lsStop();idbDo('audio','readwrite',function(s){return s.clear()}).then(function(){AH={};vSize();toast('Natural voice audio removed from this device. It stays in Drive.')},function(){toast('Could not remove the audio from this device.')});return}});
vLoadHave();
