/* Library data: the book list, reading positions, notes and shelf moves live in the HQ Data Google Sheet
   (tabs books, bookprog, booknotes, bookshelf), reached through the same AJHQ Apps Script that HQ uses.
   Book files stay in the Drive folder "eBooks"; a book is downloaded once and kept on this device. */
'use strict';
var CFG={url:'',token:''};
var D={books:[],prog:{},notes:{},moves:{},saved:{},cov:{},lastSync:0,syncing:0,err:'',synced:''};
var K={cfg:'lib-cfg',books:'lib-books',prog:'lib-prog',notes:'lib-notes',moves:'lib-moves',sync:'lib-lastsync',set:'lib-set',tts:'lib-tts',dirty:'lib-dirty'};
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}
var FULLTOLD=0;
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){if(!FULLTOLD){FULLTOLD=1;toast('This device has no room to save more. Recent changes may be lost.')}}}
function dataLoad(){
 var c=lsGet(K.cfg,null);if(c&&c.url)CFG=c;
 D.books=lsGet(K.books,[]);D.prog=lsGet(K.prog,{});D.notes=lsGet(K.notes,{});D.moves=lsGet(K.moves,{});D.lastSync=+lsGet(K.sync,0)||0}
function connected(){return !!(CFG.url&&CFG.token)}

/* ---------- talking to Apps Script ---------- */
function apiErr(j){var e=new Error(j.error==='server'?'server:'+(j.message||''):String(j.error));e.api=1;return e}
function getTab(n){return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+encodeURIComponent(n)).then(function(r){return r.json()}).then(function(j){if(j&&j.error)throw apiErr(j);if(!j||!Array.isArray(j.rows))throw new Error('norows');return j.rows})}
function getTabs(names){
 return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name='+names[0]+'&names='+names.join(',')).then(function(r){return r.json()}).then(function(j){
  if(j&&j.error)throw apiErr(j);
  if(j&&j.tabs)return j.tabs;
  /* an older Apps Script has no batch read: read the tabs one by one */
  var out={};return names.reduce(function(p,n){return p.then(function(){return getTab(n).then(function(r){out[n]={rows:r}},function(e){out[n]={error:String(e.message||e)}})})},Promise.resolve()).then(function(){return out})})}
function postJSON(o){o.token=CFG.token;return fetch(CFG.url,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(o)}).then(function(r){return r.json()}).then(function(j){if(j&&j.error)throw apiErr(j);return j})}
function postTab(n,rows){return postJSON({name:n,rows:rows})}

/* a plain sentence for every way a request can fail */
function why(e){
 var m=String(e&&e.message||e);
 if(m==='nosync')return 'Library is not connected to your Google Sheet yet. Open Settings and connect it, because books come through it.';
 if(m==='token')return 'The secret code does not match the one in your Apps Script, so it refused. Check the code in Settings.';
 if(m==='old-script')return 'Your Apps Script is an older version without the book download. Deploy the current apps-script.gs from the HQ repo as a new version.';
 if(m==='bad-request'||m.indexOf('libSync_')>=0)return 'Your Apps Script does not have Sync books yet. Add library-sync.gs from the HQ repo and deploy a new version.';
 if(m==='not-in-folder')return 'That file is not in your eBooks folder, so Apps Script refused it.';
 if(m==='size')return 'The download came back incomplete. Check your connection and try again.';
 if(m==='norows')return 'Apps Script answered without the list it was asked for. It may need a new deployment.';
 if(m==='nodb')return 'This browser cannot save books on the device (private browsing may be on).';
 if(m.indexOf('server:')===0)return 'Apps Script hit an error while reading Drive or the Sheet: '+m.slice(7,140);
 if(e&&e.name==='SyntaxError')return 'Apps Script sent back something that is not data. Check the Apps Script link in Settings: it should end in /exec.';
 if(e&&e.name==='TypeError')return 'Could not reach Apps Script. Check your internet connection and try again.';
 return m.slice(0,180)}

/* ---------- merging (newest change wins, the same rule HQ uses) ---------- */
function mergeProg(rows){(rows||[]).forEach(function(r){if(!r.id)return;var l=D.prog[r.id],t=+r.ts||0;if(!l||t>(l.t||0))D.prog[r.id]={c:+r.ch||0,p:+r.pos||0,pct:+r.pct||0,t:t}})}
function mergeNotes(rows){(rows||[]).forEach(function(r){
 if(!r.id||!r.uid)return;
 var L=D.notes[r.id]=D.notes[r.id]||[],x=L.filter(function(n){return n.u===r.uid})[0],ts=+r.ts||0;
 var o={u:r.uid,k:r.k,ch:+r.ch||0,a:+r.a||0,b:+r.b||0,c:r.c||'',t:r.t||'',n:r.n||'',ts:ts,d:String(r.d)==='1'?1:0};
 if(!x)L.push(o);else if(ts>x.ts)L[L.indexOf(x)]=o})}
function mergeMoves(rows){(rows||[]).forEach(function(r){if(!r.id)return;var l=D.moves[r.id],t=+r.ts||0;if(!l||t>(l.t||0))D.moves[r.id]={s:String(r.shelf||''),t:t}})}
function setBooks(rows){
 var seen={};D.books=(rows||[]).filter(function(r){if(!r.id||!r.title||seen[r.id])return false;seen[r.id]=1;return true}).map(function(r){
  return {id:String(r.id),title:String(r.title),subtitle:String(r.subtitle||''),author:String(r.author||''),shelf:String(r.shelf||''),ext:String(r.ext||'epub').toLowerCase(),size:+r.size||0,lang:String(r.lang||''),added:String(r.added||'')}});
 lsSet(K.books,D.books)}

/* ---------- reading the Sheet ---------- */
var PULL=null;
function pullAll(){
 if(!connected())return Promise.reject(new Error('nosync'));
 if(PULL)return PULL;
 PULL=getTabs(['books','bookprog','booknotes','bookshelf']).then(function(t){
  var b=t.books;
  if(!b||b.error||!Array.isArray(b.rows))throw new Error(b&&b.error?b.error:'norows');
  setBooks(b.rows);
  if(t.bookprog&&t.bookprog.rows)mergeProg(t.bookprog.rows);
  if(t.booknotes&&t.booknotes.rows)mergeNotes(t.booknotes.rows);
  if(t.bookshelf&&t.bookshelf.rows)mergeMoves(t.bookshelf.rows);
  lsSet(K.prog,D.prog);lsSet(K.notes,D.notes);lsSet(K.moves,D.moves);
  D.err='';PULL=null}).catch(function(e){PULL=null;throw e});
 return PULL}

/* ---------- saving to the Sheet: pull and merge first, then write the whole tab (never blind) ---------- */
var Q={busy:0,again:0,want:lsGet(K.dirty,{}),tries:0,t:0,told:0};
function markDirty(what){Q.want[what]=1;lsSet(K.dirty,Q.want);clearTimeout(Q.t);Q.t=setTimeout(pushNow,6000)}
function progRows(){return Object.keys(D.prog).map(function(k){var p=D.prog[k];return {id:k,ch:p.c,pos:p.p,pct:p.pct,ts:p.t}})}
function noteRows(){var o=[];Object.keys(D.notes).forEach(function(id){D.notes[id].forEach(function(n){o.push({id:id,uid:n.u,k:n.k,ch:n.ch,a:n.a,b:n.b,c:n.c,t:n.t,n:n.n,ts:n.ts,d:n.d?'1':'0'})})});return o}
function moveRows(){return Object.keys(D.moves).map(function(k){return {id:k,shelf:D.moves[k].s,ts:D.moves[k].t}})}
var PUSH={prog:['bookprog',mergeProg,progRows,K.prog,'prog'],notes:['booknotes',mergeNotes,noteRows,K.notes,'notes'],moves:['bookshelf',mergeMoves,moveRows,K.moves,'moves']};
function pushNow(){
 if(!connected())return Promise.resolve();
 var kinds=Object.keys(Q.want).filter(function(k){return Q.want[k]&&PUSH[k]});if(!kinds.length)return Promise.resolve();
 if(Q.busy){Q.again=1;return Promise.resolve()}
 Q.busy=1;kinds.forEach(function(k){Q.want[k]=0});
 var P=Promise.resolve();
 kinds.forEach(function(k){var x=PUSH[k];P=P.then(function(){
  return getTab(x[0]).catch(function(e){if(String(e.message).indexOf('server:')===0||e.message==='norows')return [];throw e}).then(function(rows){
   x[1](rows);lsSet(x[3],D[x[4]]);var r=x[2]();if(!r.length)return;return postTab(x[0],r)})})});
 return P.then(function(){
  Q.busy=0;Q.tries=0;Q.told=0;lsSet(K.dirty,Q.want);
  if(Q.again){Q.again=0;return pushNow()}}).catch(function(e){
  Q.busy=0;kinds.forEach(function(k){Q.want[k]=1});lsSet(K.dirty,Q.want);
  if(Q.tries<2){Q.tries++;clearTimeout(Q.t);Q.t=setTimeout(pushNow,10000);return}
  Q.tries=0;if(!Q.told){Q.told=1;toast('Your place is saved on this iPhone but not in the Sheet yet: '+why(e)+' Library will try again.')}})}
document.addEventListener('visibilitychange',function(){if(document.hidden){clearTimeout(Q.t);pushNow()}});

/* ---------- Sync books: Apps Script scans the eBooks folder and adds new files to shelf "New" ---------- */
function syncBooks(quiet){
 if(!connected())return Promise.reject(new Error('nosync'));
 if(D.syncing)return Promise.resolve(null);
 D.syncing=1;uiSyncState();
 var tot={added:[],dupes:0,missing:0,left:0},n=0;
 function once(){return postJSON({action:'syncbooks'}).then(function(j){
  tot.added=tot.added.concat(j.added||[]);tot.dupes+=j.dupes||0;tot.missing=j.missing||0;tot.left=j.left||0;n++;
  if(tot.left>0&&n<10)return once()})}
 return once().then(function(){return pullAll()}).then(function(){
  D.syncing=0;D.lastSync=Date.now();lsSet(K.sync,D.lastSync);D.err='';uiSyncState();
  var a=tot.added.length,m=a?(a===1?'1 new book added to New':a+' new books added to New'):'Your library is up to date';
  if(tot.left>0)m+='. More are waiting, so tap Sync books again';
  D.synced=m;
  if(!quiet||a)toast(m);
  return tot}).catch(function(e){D.syncing=0;D.err=why(e);uiSyncState();throw e})}
function autoSync(){
 if(!connected())return;
 pullAll().then(function(){render()},function(e){D.err='The book list did not refresh. '+why(e);render()}).then(function(){
  if(Date.now()-D.lastSync<55*60*1000)return;
  return syncBooks(true).then(function(t){if(t)render()},function(){render()})})}

/* ---------- this device: IndexedDB for book files and covers ---------- */
function idb(){return new Promise(function(ok,no){
 if(idb.p)return ok(idb.p);
 if(!window.indexedDB)return no(new Error('nodb'));
 var r=indexedDB.open('library',2);
 r.onupgradeneeded=function(){var d=r.result;['files','covers','audio'].forEach(function(n){if(!d.objectStoreNames.contains(n))d.createObjectStore(n)})};
 r.onsuccess=function(){var d=r.result;d.onclose=function(){idb.p=null};d.onversionchange=function(){d.close();idb.p=null};idb.p=d;ok(d)};
 r.onerror=function(){no(new Error('nodb'))}})}
/* iOS can drop the connection after the app sat in the background: reconnect once */
function idbDo(store,mode,fn,again){return idb().then(function(d){return new Promise(function(ok,no){
 var t,q;try{t=d.transaction(store,mode);q=fn(t.objectStore(store))}catch(e){return no(e)}
 t.oncomplete=function(){ok(q&&q.result)};
 t.onerror=t.onabort=function(){no(t.error||new Error('nodb'))}})}).catch(function(e){if(again||(e&&e.message==='nodb'))throw e;idb.p=null;return idbDo(store,mode,fn,1)})}
function deviceLoad(){
 return Promise.all([
  idbDo('files','readonly',function(s){return s.getAllKeys()}).then(function(k){D.saved={};(k||[]).forEach(function(x){D.saved[x]=1})}),
  idbDo('covers','readonly',function(s){return s.getAllKeys()}).then(function(k){return idbDo('covers','readonly',function(s){return s.getAll()}).then(function(v){(k||[]).forEach(function(x,i){D.cov[x]=v[i]})})})
 ]).catch(function(){toast('Books saved on this device could not be read, so some may download again.')})}

function b64(s){var a=atob(s),u=new Uint8Array(a.length);for(var i=0;i<a.length;i++)u[i]=a.charCodeAt(i);return u}
/* download in 3 MB parts through Apps Script (only files inside the eBooks folder are allowed) */
function download(b,onPart,alive){
 if(!connected())return Promise.reject(new Error('nosync'));
 var parts=[],total=0;
 function one(i){if(alive&&!alive())return Promise.reject(new Error('cancel'));
  return fetch(CFG.url+'?token='+encodeURIComponent(CFG.token)+'&name=_file&id='+encodeURIComponent(b.id)+'&part='+i).then(function(r){return r.json()}).then(function(j){
   if(alive&&!alive())throw new Error('cancel');
   if(j.error)throw apiErr(j);
   if(typeof j.data!=='string'||!j.n)throw new Error('old-script');
   total=j.size;parts.push(b64(j.data));if(onPart)onPart(i+1,j.n);
   return i+1<j.n?one(i+1):0})}
 return one(0).then(function(){
  var len=0;parts.forEach(function(p){len+=p.length});
  if(len!==total)throw new Error('size');
  var u=new Uint8Array(len),o=0;parts.forEach(function(p){u.set(p,o);o+=p.length});return u.buffer})}
function keep(b,buf){
 try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
 return idbDo('files','readwrite',function(s){return s.put({buf:buf,ext:b.ext,ts:Date.now()},b.id)}).then(function(){D.saved[b.id]=1}).catch(function(){toast('Could not save this book on the device, storage may be full. Opening it anyway.')})}
function forget(id){return idbDo('files','readwrite',function(s){return s.delete(id)}).then(function(){delete D.saved[id]})}
function fileOf(b){return D.saved[b.id]?idbDo('files','readonly',function(s){return s.get(b.id)}).then(function(r){if(r&&r.buf)return r.buf;delete D.saved[b.id];return null}).catch(function(){delete D.saved[b.id];return null}):Promise.resolve(null)}

/* ---------- shelves ---------- */
function shelfOf(b){var m=D.moves[b.id];return m&&m.s?m.s:(b.shelf||'Unsorted')}
function isListen(b){return /wellness watch/i.test(b.author+' '+b.title)||/wellness watch/i.test(shelfOf(b))}
function shelves(){var s={};D.books.forEach(function(b){var x=shelfOf(b);s[x]=(s[x]||0)+1});return s}
function book(id){for(var i=0;i<D.books.length;i++)if(D.books[i].id===id)return D.books[i];return null}
function pct(id){var p=D.prog[id];return p&&p.pct>0?Math.min(100,p.pct):0}
function moveTo(id,shelf){D.moves[id]={s:shelf,t:Date.now()};lsSet(K.moves,D.moves);markDirty('moves')}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
