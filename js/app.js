/* Library app shell: Reading Now, Library (shelves), Listen, Search, Settings. */
'use strict';
var TAB='home',SHELF='All',SORT=lsGet('lib-sort','recent'),QRY='';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var IC={
 home:'<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v13.5"/>',
 lib:'<rect x="4" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><path d="M16.6 5.2l3.4 14.3"/>',
 listen:'<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="6.5" rx="1.6"/><rect x="16" y="14" width="5" height="6.5" rx="1.6"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".9" fill="currentColor"/><circle cx="4.5" cy="12" r=".9" fill="currentColor"/><circle cx="4.5" cy="18" r=".9" fill="currentColor"/>',
 bm:'<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>',bmf:'<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="currentColor"/>',
 play:'<path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z" fill="currentColor" stroke="none"/>',
 pause:'<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
 back15:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 4v4h4"/><path d="M10.5 10l-1.5 1.2M10.5 10v5"/><path d="M13.5 10h2.6M13.5 10v2.2c.4-.3.9-.4 1.4-.4a1.6 1.6 0 1 1-1.5 2.2"/>',
 fwd15:'<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M20 4v4h-4"/><path d="M10.5 10l-1.5 1.2M10.5 10v5"/><path d="M13.5 10h2.6M13.5 10v2.2c.4-.3.9-.4 1.4-.4a1.6 1.6 0 1 1-1.5 2.2"/>',
 x:'<path d="M6 6l12 12M18 6L6 18"/>',sync:'<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 more:'<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',wave:'<path d="M4 12h1.5M8 8v8M11.5 5v14M15 9v6M18.5 11v2"/>',cloud:'<path d="M7 18.5h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 11a3.8 3.8 0 0 0 1 7.5z"/><path d="M12 11v5M9.8 13.8L12 16l2.2-2.2"/>'};
function icon(n){return '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(IC[n]||'')+'</svg>'}
var TT=0;function toast(m){var t=document.getElementById('toast');if(!t)return;t.textContent=m;t.classList.add('on');clearTimeout(TT);TT=setTimeout(function(){t.classList.remove('on')},Math.min(9000,2600+m.length*45))}
function sheet(html,cls){
 var bg=document.createElement('div');bg.className='sheet-bg';bg.innerHTML='<div class="sheet '+(cls||'')+'" role="dialog" aria-modal="true"><div class="grab" aria-hidden="true"></div>'+html+'</div>';
 bg.addEventListener('click',function(e){if(e.target===bg||e.target.closest('[data-close]'))bg.remove()});
 document.body.appendChild(bg);var f=bg.querySelector('h2');if(f){f.tabIndex=-1;f.focus({preventScroll:true})}return bg}
function closeSheets(){Array.prototype.forEach.call(document.querySelectorAll('.sheet-bg'),function(x){x.remove()})}
function msg(title,text,retry){return sheet('<h2>'+esc(title)+'</h2><p class="lead">'+esc(text)+'</p>'+(retry?'<button class="btn" data-a="retry" data-id="'+esc(retry)+'">Try again</button>':'')+'<button class="btn alt" data-close>Close</button>')}

/* covers: the book's own cover once it has been opened, a calm cloth-bound cover before that */
var CLOTH=[['#33413B','#E8E0CC'],['#7A3B2E','#F3E4D2'],['#24485A','#E3ECEE'],['#5A4A2E','#F1E6CD'],['#3E3A5C','#E9E5F3'],['#8A5A2B','#FFF1DF'],['#2E3A46','#EEE9DF'],['#6B2F45','#F6E3EA'],['#4C5A3A','#EEF1E3']];
function hash(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)}
function cleanTitle(b){return b.title.replace(/^Wellness Watch\s*/i,'')}
function epDate(b){var m=/(\d{4})-(\d{2})-(\d{2})/.exec(b.title);if(!m)return '';var d=new Date(+m[1],+m[2]-1,+m[3]);return d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}
function coverHtml(b,cls){
 cls=cls||'cv';
 if(D.cov[b.id])return '<div class="'+cls+' img"><img src="'+D.cov[b.id]+'" alt="" loading="lazy" decoding="async"></div>';
 if(isListen(b)){var m=/(\d{4})-(\d{2})-(\d{2})/.exec(b.title),dt=m?new Date(+m[1],+m[2]-1,+m[3]):null;
  return '<div class="'+cls+' ep" aria-hidden="true">'+icon('wave')+'<b>Wellness Watch</b><small>'+(dt?dt.toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'')+'</small></div>'}
 var p=CLOTH[hash(b.title)%CLOTH.length];
 return '<div class="'+cls+'" style="--c:'+p[0]+';--t:'+p[1]+'" aria-hidden="true"><i></i><b>'+esc(b.title.length>58?b.title.slice(0,56)+'…':b.title)+'</b><small>'+esc((b.author||'').split(/&| and |,/)[0].trim())+'</small></div>'}
function lastRead(b){var p=D.prog[b.id];return p?p.t||0:0}
function bookTile(b,opt){
 opt=opt||{};var pc=pct(b.id),isNew=shelfOf(b)==='New';
 return '<div class="tile"><button class="tbtn" data-a="open" data-id="'+esc(b.id)+'" aria-label="'+esc(b.title+(b.author?' by '+b.author:''))+(pc?', '+pc+' percent read':'')+'">'+coverHtml(b)+(isNew&&!opt.nonew?'<span class="badge">New</span>':'')+'</button>'+
 '<div class="tmeta"><span class="tt">'+esc(isListen(b)?epDate(b)||b.title:b.title)+'</span><button class="more" data-a="opts" data-id="'+esc(b.id)+'" aria-label="More for '+esc(b.title)+'">'+icon('more')+'</button></div>'+
 (pc?'<div class="tp"><i style="width:'+pc+'%"></i></div>':'')+'</div>'}
function row(title,books,seeAll){
 if(!books.length)return '';
 return '<section class="row"><div class="rhd"><h2>'+esc(title)+'</h2>'+(seeAll?'<button class="link" data-a="seeall" data-v="'+esc(seeAll)+'">See all</button>':'')+'</div><div class="rsc">'+books.slice(0,12).map(function(b){return bookTile(b,{nonew:title==='New'})}).join('')+'</div></section>'}
function sortBooks(L,how){
 L=L.slice();
 if(how==='title')L.sort(function(a,b){return a.title.localeCompare(b.title)});
 else if(how==='author')L.sort(function(a,b){return (a.author||'~').localeCompare(b.author||'~')||a.title.localeCompare(b.title)});
 else L.sort(function(a,b){return lastRead(b)-lastRead(a)||String(b.added).localeCompare(String(a.added))||a.title.localeCompare(b.title)});
 return L}
function episodes(){return D.books.filter(isListen).sort(function(a,b){return b.title.localeCompare(a.title)})}
function readingBooks(){return D.books.filter(function(b){return !isListen(b)})}

/* ---------- screens ---------- */
function banner(){
 if(D.syncing)return '<div class="note" role="status">'+icon('sync')+'<span>Checking your eBooks folder for new books…</span></div>';
 if(D.err)return '<div class="note bad" role="alert"><span>'+esc(D.err)+'</span><button class="link" data-a="sync">Try again</button></div>';
 return ''}
function connectCard(){
 return '<section class="card connect"><h2>Connect your library</h2><p>Library reads your books from the HQ Data Sheet and your Drive eBooks folder, through the same Apps Script HQ uses. Paste its link and your secret code once on this device.</p><button class="btn" data-a="settings">Connect</button></section>'}
function homeScreen(){
 var now=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
 var h='<header class="top"><div><p class="eyebrow">'+esc(now)+'</p><h1>Reading Now</h1></div><button class="ib round" data-a="settings" aria-label="Settings">'+icon('gear')+'</button></header>';
 if(!connected())return h+connectCard();
 h+=banner();
 if(!D.books.length)return h+'<p class="empty big">'+(D.syncing?'Loading your books…':'No books yet. Put EPUB files in your Drive eBooks folder, then tap Sync books in Library.')+'</p>';
 var cont=D.books.filter(function(b){var p=D.prog[b.id];return p&&p.t&&p.pct<100}).sort(function(a,b){return lastRead(b)-lastRead(a)})[0];
 if(cont){var p=D.prog[cont.id],L=isListen(cont);
  h+='<section class="hero"><button class="tbtn" data-a="open" data-id="'+esc(cont.id)+'" aria-label="Open '+esc(cont.title)+'">'+coverHtml(cont)+'</button><div class="hb"><p class="eyebrow acc">'+(L?'Continue listening':'Continue reading')+'</p><h2>'+esc(L?'Wellness Watch':cont.title)+'</h2><p class="by">'+esc(L?epDate(cont):cont.author)+'</p><div class="tp lg"><i style="width:'+p.pct+'%"></i></div><p class="by sm">'+p.pct+'% · '+esc(ago(p.t))+'</p><div class="btns"><button class="btn sm" data-a="open" data-id="'+esc(cont.id)+'">'+(L?'Open':'Read')+'</button><button class="btn sm alt" data-a="listen" data-id="'+esc(cont.id)+'">'+icon('listen')+'Listen</button></div></div></section>'}
 var nw=D.books.filter(function(b){return shelfOf(b)==='New'}).sort(function(a,b){return String(b.added).localeCompare(String(a.added))});
 h+=row('New',nw,'New');
 h+=row('Listen',episodes(),'#listen');
 var rec=readingBooks().filter(function(b){return lastRead(b)&&b!==cont}).sort(function(a,b){return lastRead(b)-lastRead(a)});
 h+=row('Recently opened',rec,null);
 var sh=shelves();Object.keys(sh).sort().forEach(function(s){if(s==='New'||/wellness watch/i.test(s))return;h+=row(s,sortBooks(D.books.filter(function(b){return shelfOf(b)===s}),'recent'),s)});
 return h}
function ago(t){if(!t)return '';var d=(Date.now()-t)/864e5;if(d<1/24)return 'just now';if(d<1)return 'today';if(d<2)return 'yesterday';if(d<7)return Math.floor(d)+' days ago';return new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
function libraryScreen(){
 var h='<header class="top"><div><h1>Library</h1><p class="eyebrow">'+D.books.length+' books and episodes</p></div><button class="pill" data-a="sync"'+(D.syncing?' disabled':'')+'>'+icon('sync')+'<span>'+(D.syncing?'Syncing…':'Sync books')+'</span></button></header>';
 if(!connected())return h+connectCard();
 h+=banner();
 var sh=shelves(),names=Object.keys(sh).sort(function(a,b){if(a==='New')return -1;if(b==='New')return 1;return a.localeCompare(b)});
 if(SHELF!=='All'&&!sh[SHELF])SHELF='All';
 h+='<div class="chips scroll shelves" role="tablist" aria-label="Shelves"><button class="chip" role="tab" data-a="shelf" data-v="All" aria-selected="'+(SHELF==='All')+'">All <span>'+D.books.length+'</span></button>'+names.map(function(s){return '<button class="chip" role="tab" data-a="shelf" data-v="'+esc(s)+'" aria-selected="'+(SHELF===s)+'">'+esc(s)+' <span>'+sh[s]+'</span></button>'}).join('')+'</div>';
 h+='<div class="sortbar"><label><span class="sr">Sort</span><select id="sort" aria-label="Sort books"><option value="recent"'+(SORT==='recent'?' selected':'')+'>Recent</option><option value="title"'+(SORT==='title'?' selected':'')+'>Title</option><option value="author"'+(SORT==='author'?' selected':'')+'>Author</option></select></label>'+(D.synced&&!D.syncing?'<span class="muted">'+esc(D.synced)+'</span>':'')+'</div>';
 var L=sortBooks(D.books.filter(function(b){return SHELF==='All'||shelfOf(b)===SHELF}),SORT);
 h+=L.length?'<div class="grid">'+L.map(function(b){return bookTile(b)}).join('')+'</div>':'<p class="empty">This shelf is empty.</p>';
 return h}
function listenScreen(){
 var h='<header class="top"><div><h1>Listen</h1><p class="eyebrow">Read aloud to you</p></div></header>';
 if(!connected())return h+connectCard();
 h+=banner();
 var E=episodes();
 if(!E.length)return h+'<p class="empty big">No episodes yet. Wellness Watch episodes appear here when they are added to your eBooks folder each week.</p>';
 h+='<ul class="eps">'+E.map(function(b){var pc=pct(b.id),st=pc>=99?'Played':pc?pc+'% heard':'Not played yet';
  return '<li class="ep-row'+(pc>=99?' done':'')+'"><button class="tbtn" data-a="opts" data-id="'+esc(b.id)+'" aria-label="More for '+esc(b.title)+'">'+coverHtml(b,'cv sm')+'</button><div class="eb"><span class="eyebrow">'+esc(epDate(b)||b.title)+'</span><b>'+esc(b.subtitle||b.title)+'</b><span class="muted">'+(pc>=99?icon('check'):'')+esc(st)+(D.saved[b.id]?' · on this iPhone':'')+'</span>'+(pc&&pc<99?'<div class="tp"><i style="width:'+pc+'%"></i></div>':'')+'</div><button class="playb" data-a="listen" data-id="'+esc(b.id)+'" aria-label="Play '+esc(b.title)+'">'+icon('play')+'</button></li>'}).join('')+'</ul>';
 h+='<p class="hint">English books and episodes can use the natural voice you pick for them (Puck or Heart), which keeps playing with the screen locked and in CarPlay. Otherwise the iPhone voice reads (Settings › Accessibility › Spoken Content › Voices), and it needs the screen on.</p>';
 return h}
function searchScreen(){
 var h='<header class="top"><div><h1>Search</h1></div></header><label class="search big"><span class="sr">Search your library</span>'+icon('search')+'<input id="q" type="search" placeholder="Title, author or topic" value="'+esc(QRY)+'" autocomplete="off" enterkeyhint="search"></label><div id="qres">'+searchResults()+'</div>';
 return h}
function searchResults(){
 var q=QRY.trim().toLowerCase();if(!q)return '<p class="empty">Search titles, authors, shelves and episode topics.</p>';
 var L=D.books.filter(function(b){return (b.title+' '+b.subtitle+' '+b.author+' '+shelfOf(b)).toLowerCase().indexOf(q)>=0});
 return L.length?'<div class="grid">'+sortBooks(L,'title').map(function(b){return bookTile(b)}).join('')+'</div>':'<p class="empty">No books match “'+esc(QRY)+'”.</p>'}
var NAV=[['home','Reading Now','home'],['library','Library','lib'],['listen','Listen','listen'],['search','Search','search']];
function render(){
 var m=document.getElementById('main');if(!m)return;
 if(R)return;
 var keepQ=document.activeElement&&document.activeElement.id==='q';
 var y=window.scrollY;
 m.innerHTML={home:homeScreen,library:libraryScreen,listen:listenScreen,search:searchScreen}[TAB]();
 document.getElementById('nav').innerHTML=NAV.map(function(x){return '<button data-a="tab" data-v="'+x[0]+'"'+(TAB===x[0]?' aria-current="page"':'')+'>'+icon(x[2])+'<span>'+x[1]+'</span></button>'}).join('');
 if(keepQ){var q=document.getElementById('q');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}
 if(render.same)window.scrollTo(0,y);render.same=0}
function go(tab){if(TAB!==tab){TAB=tab;window.scrollTo(0,0)}render()}
function uiSyncState(){render.same=1;if(!R&&!document.querySelector('.sheet-bg'))render()}

/* ---------- opening a book ---------- */
var OPENING=0;
function openBook(id,listen){
 var b=book(id);if(!b||OPENING)return;
 if(listen)lsUnlock();
 if(b.ext==='pdf'){fileThen(b,function(buf){openPdf(b,buf)});return}
 if(b.ext!=='epub'){msg(b.title,'This is a '+b.ext.toUpperCase()+' file, and Library opens EPUB and PDF. Put an EPUB copy in your eBooks folder and tap Sync books.');return}
 OPENING=1;
 fileThen(b,function(buf){
  /* fetch the newest place from the Sheet first (2.5 s at most), so a book never opens at an older spot from another device */
  var w=connected()?Promise.race([getTab('bookprog').then(mergeProg),new Promise(function(r){setTimeout(r,2500)})]).catch(function(){}):Promise.resolve();
  return w.then(function(){return readerOpen(b,buf,{listen:listen})})},function(){OPENING=0}).then(function(){OPENING=0},function(){OPENING=0})}
function fileThen(b,fn,fin){
 return fileOf(b).then(function(buf){
  if(buf)return fn(buf);
  if(!connected())throw new Error('nosync');
  var sh=sheet('<h2>'+esc(b.title)+'</h2><p class="lead" id="dlm">Downloading from Drive…</p><div class="tp lg"><i id="dlb" style="width:3%"></i></div><p class="muted">It is kept on this device, so this only happens once.</p><button class="btn alt" data-close>Cancel</button>');
  return download(b,function(i,n){var t=sh.querySelector('#dlm'),p=sh.querySelector('#dlb');if(t)t.textContent=n>1?'Downloading from Drive, part '+i+' of '+n+'…':'Downloading from Drive…';if(p)p.style.width=Math.max(3,Math.round(i/n*100))+'%'},function(){return sh.isConnected}).then(function(buf){sh.remove();return keep(b,buf).then(function(){return fn(buf)})},function(e){sh.remove();throw e})
 }).catch(function(e){if(fin)fin();if(e&&e.message==='cancel')return;msg(b.title,why(e),b.id)})}
/* PDFs open in Apple Books through the share sheet (a home-screen app can show a PDF link blank) */
function openPdf(b,buf){
 var f=null;try{f=new File([buf],b.title.replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,80)+'.pdf',{type:'application/pdf'});if(!(navigator.share&&navigator.canShare&&navigator.canShare({files:[f]})))f=null}catch(e){f=null}
 var u=URL.createObjectURL(new Blob([buf],{type:'application/pdf'}));
 var s=sheet('<h2>'+esc(b.title)+'</h2><p class="lead">This book is a PDF. '+(f?'Open it in Apple Books, which shows PDFs best.':'It opens in Safari’s PDF viewer.')+'</p>'+(f?'<button class="btn" id="pdfshare">Open in Books</button>':'')+'<a class="btn'+(f?' alt':'')+'" href="'+u+'" target="_blank" rel="noopener">Open PDF here</a><button class="btn alt" data-close>Close</button>');
 var x=s.querySelector('#pdfshare');if(x)x.onclick=function(){navigator.share({files:[f]}).catch(function(e){if(e&&e.name==='AbortError')return;toast('The share sheet did not open. Use Open PDF here instead.')})}}

/* ---------- book options and shelves ---------- */
function optsSheet(id){
 var b=book(id);if(!b)return;var pc=pct(id),sv=D.saved[id],L=isListen(b);
 sheet('<div class="oh">'+coverHtml(b,'cv sm')+'<div><h2>'+esc(L?'Wellness Watch, '+epDate(b):b.title)+'</h2><p class="muted">'+esc(L?b.subtitle:(b.author||'Author unknown'))+'</p><p class="muted">'+esc(shelfOf(b))+(pc?' · '+pc+'% '+(L?'heard':'read'):'')+'</p></div></div>'+
 '<div class="btnrow"><button class="btn" data-a="open" data-id="'+esc(id)+'">'+(L?'Open':'Read')+'</button><button class="btn alt" data-a="listen" data-id="'+esc(id)+'">'+icon('listen')+'Listen</button></div>'+
 '<div class="menu"><button data-a="move" data-id="'+esc(id)+'">Move to shelf…<span>'+esc(shelfOf(b))+'</span></button>'+
 (pc<100?'<button data-a="finish" data-id="'+esc(id)+'">Mark as finished</button>':'')+(pc?'<button data-a="reset" data-id="'+esc(id)+'">Start again from the beginning</button>':'')+
 (sv?'<button data-a="unsave" data-id="'+esc(id)+'">Remove download from this device</button>':'<button data-a="save" data-id="'+esc(id)+'">Download to this device</button>')+
 '<a href="https://drive.google.com/file/d/'+encodeURIComponent(id)+'/view" target="_blank" rel="noopener">Show in Google Drive</a></div><button class="btn alt" data-close>Close</button>')}
function moveSheet(id){
 var b=book(id);if(!b)return;var cur=shelfOf(b),names=Object.keys(shelves()).filter(function(s){return s!=='New'}).sort();
 if(names.indexOf(cur)<0&&cur!=='New')names.push(cur);
 sheet('<h2>Move to shelf</h2><p class="muted">'+esc(b.title)+'</p><div class="menu">'+names.map(function(s){return '<button data-a="moveto" data-id="'+esc(id)+'" data-v="'+esc(s)+'"'+(s===cur?' aria-current="true"':'')+'>'+esc(s)+(s===cur?icon('check'):'')+'</button>'}).join('')+'</div>'+
 '<label class="fld"><span>New shelf</span><input id="newshelf" maxlength="40" placeholder="Shelf name" autocomplete="off"></label><button class="btn" data-a="moveto" data-id="'+esc(id)+'" data-new="1">Create shelf and move</button><button class="btn alt" data-close>Cancel</button>')}

/* ---------- settings / connect ---------- */
function settingsSheet(){
 var n=Object.keys(D.saved).length;
 sheet('<h2>Settings</h2>'+
 '<p class="lead">'+(connected()?'Connected to your HQ Data Sheet.':'Paste the same Apps Script link and secret code you use in HQ. They stay on this device only.')+'</p>'+
 '<label class="fld"><span>Apps Script link</span><input id="cfgurl" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(CFG.url)+'" autocomplete="off" autocapitalize="off" spellcheck="false"></label>'+
 '<label class="fld"><span>Secret code</span><input id="cfgtok" type="password" placeholder="Secret code" value="'+esc(CFG.token)+'" autocomplete="off" autocapitalize="off" spellcheck="false"></label>'+
 '<p class="err" id="cfgerr" role="alert"></p>'+
 '<button class="btn" data-a="connect">'+(connected()?'Save and check':'Connect')+'</button>'+
 (connected()?'<div class="menu"><button data-vo="setup">Natural voice<span>Puck and Heart</span></button><button data-a="sync">Sync books now<span>'+esc(D.lastSync?'Last checked '+ago(D.lastSync):'Not checked yet')+'</span></button><button data-a="clearall">Remove downloads from this device<span>'+n+(n===1?' book':' books')+'</span></button><button data-a="disconnect">Disconnect this device</button></div>':'')+
 '<p class="hint">Library checks your Drive eBooks folder for new books when you open it (at most once an hour), and puts them on the New shelf. Reading places, bookmarks and highlights are shared with HQ.</p><button class="btn alt" data-close>Close</button>')}
function connect(){
 var u=(document.getElementById('cfgurl').value||'').trim(),t=(document.getElementById('cfgtok').value||'').trim(),er=document.getElementById('cfgerr');
 function bad(m){if(er)er.textContent=m}
 if(!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(u))return bad('The link should start with https://script.google.com/ and end in /exec. Copy it from Apps Script › Deploy › Manage deployments.');
 if(!t)return bad('Enter the secret code. It is the TOKEN value at the top of your apps-script.gs.');
 bad('Checking…');
 var old=CFG;CFG={url:u,token:t};
 getTab('_info').then(function(rows){
  if(!rows[0]||!rows[0].id)throw new Error('norows');
  lsSet(K.cfg,CFG);closeSheets();toast('Connected');D.err='';
  autoSync();render()}).catch(function(e){CFG=old;bad(why(e))})}

/* ---------- clicks ---------- */
document.addEventListener('click',function(e){
 var el=e.target.closest('[data-a]');if(!el)return;var a=el.dataset.a,id=el.dataset.id,v=el.dataset.v;
 if(a==='tab'){go(v);return}
 if(a==='open'){closeSheets();openBook(id,false);return}
 if(a==='listen'){closeSheets();openBook(id,true);return}
 if(a==='opts'){optsSheet(id);return}
 if(a==='retry'){closeSheets();openBook(id,false);return}
 if(a==='seeall'){if(v==='#listen'){go('listen');return}SHELF=v;go('library');return}
 if(a==='shelf'){SHELF=v;render.same=1;render();return}
 if(a==='settings'){settingsSheet();return}
 if(a==='connect'){connect();return}
 if(a==='sync'){closeSheets();if(!connected()){settingsSheet();return}syncBooks(false).then(function(){render()},function(err){msg('Sync books',why(err))});return}
 if(a==='disconnect'){CFG={url:'',token:''};lsSet(K.cfg,CFG);closeSheets();render();toast('Disconnected. Your books stay in Drive and the Sheet.');return}
 if(a==='clearall'){idbDo('files','readwrite',function(s){return s.clear()}).then(function(){D.saved={};closeSheets();toast('Downloads removed. Books stay in Drive.');render()},function(){toast('Could not remove the downloads from this device.')});return}
 if(a==='move'){closeSheets();moveSheet(id);return}
 if(a==='moveto'){var s=v;if(el.dataset.new){s=(document.getElementById('newshelf').value||'').trim().replace(/\s+/g,' ');if(!s){toast('Type a shelf name first');return}}
  moveTo(id,s);closeSheets();render.same=1;render();toast('Moved to '+s);return}
 if(a==='finish'||a==='reset'){var p=D.prog[id]||{c:0,p:0};D.prog[id]=a==='finish'?{c:p.c,p:p.p,pct:100,t:Date.now()}:{c:0,p:0,pct:0,t:Date.now()};lsSet(K.prog,D.prog);markDirty('prog');closeSheets();render.same=1;render();toast(a==='finish'?'Marked as finished':'Starts from the beginning next time');return}
 if(a==='unsave'){forget(id).then(function(){closeSheets();render.same=1;render();toast('Download removed. The book stays in Drive.')},function(){toast('Could not remove it from this device.')});return}
 if(a==='save'){var b=book(id);closeSheets();if(b)fileThen(b,function(){render.same=1;render();toast('Downloaded to this device')});return}});
document.addEventListener('input',function(e){var t=e.target;if(t&&t.id==='q'){QRY=t.value;var r=document.getElementById('qres');if(r)r.innerHTML=searchResults()}});
document.addEventListener('change',function(e){var t=e.target;if(t&&t.id==='sort'){SORT=t.value;lsSet('lib-sort',SORT);render.same=1;render()}});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.querySelector('.sheet-bg')){closeSheets();e.stopPropagation()}},true);

/* ---------- start ---------- */
dataLoad();
render();
deviceLoad().then(function(){render.same=1;render()});
autoSync();
if(Object.keys(Q.want).some(function(k){return Q.want[k]}))setTimeout(pushNow,3000);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!R&&connected()&&Date.now()-D.lastSync>55*60*1000)autoSync()});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(function(){});
