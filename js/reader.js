/* Reader: paged like Apple Books (CSS columns in a sandboxed frame, swipe or tap to turn, themes, fonts, scrubber,
   contents, bookmarks, highlights, search). Ported from HQ's library.js and trimmed to the reader alone.
   Positions are saved as { c: chapter, p: fraction of the chapter text, pct: whole book } — the same format HQ uses. */
'use strict';
var R=null,MOVED=0;
var S=Object.assign({theme:'auto',font:'ny',fs:19,ls:1.5,mg:1,just:0},lsGet(K.set,{}));
function saveSet(){lsSet(K.set,S)}
var THEMES={paper:['Paper','#F6F1E7','#2B261F','#9A4A22'],orig:['White','#FFFFFF','#1C1C1E','#2F6FD0'],calm:['Calm','#EADFC6','#433A2B','#8A4B12'],quiet:['Quiet','#3A3A3C','#DADADC','#9DB8FF'],night:['Night','#141414','#C9C5BD','#E0A85A']};
var FONTS=[['ny','New York','ui-serif,"New York","Iowan Old Style",Georgia,serif'],['iowan','Iowan','"Iowan Old Style",Georgia,serif'],['charter','Charter','Charter,"Bitstream Charter",Georgia,serif'],['palatino','Palatino','Palatino,"Palatino Linotype",serif'],['georgia','Georgia','Georgia,serif'],['sf','San Francisco','-apple-system,ui-sans-serif,system-ui,sans-serif']];
var HLC={y:'#ffd60a',g:'#34c759',b:'#0a84ff',p:'#ff375f'};
function dark(){try{return matchMedia('(prefers-color-scheme: dark)').matches}catch(e){return false}}
function theme(){var t=S.theme;if(t==='auto'||!THEMES[t])t=dark()?'night':'paper';var x=THEMES[t];return {k:t,bg:x[1],fg:x[2],lk:x[3]}}
function tint(){if(!R)return;var t=theme();R.t=t;var s=R.node.style;s.setProperty('--rb',t.bg);s.setProperty('--rf',t.fg);s.setProperty('--rl',t.lk);var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t.bg}

/* text offsets count every text node of the chapter body, in order */
function tnodes(){if(!R.tn){var w=R.doc.createTreeWalker(R.doc.body,4,null),a=[],n;while((n=w.nextNode()))a.push(n);R.tn=a}return R.tn}
function raw(){if(R.raw==null){R.raw=tnodes().map(function(n){return n.nodeValue}).join('');R.full=R.raw.toLowerCase()}return R.raw}
function offOf(doc,node,o){try{var r=doc.createRange();r.setStart(doc.body,0);r.setEnd(node,o);return r.toString().length}catch(e){return null}}
function rangeAt(doc,s,e){
 var t=tnodes(),c=0,r=doc.createRange(),st=false;
 for(var i=0;i<t.length;i++){var L=t[i].nodeValue.length;
  if(!st&&s<c+L){r.setStart(t[i],s-c);st=true}
  if(st&&e<=c+L){r.setEnd(t[i],Math.max(0,e-c));return r}
  c+=L}
 if(st&&t.length){r.setEndAfter(t[t.length-1]);return r}
 return null}
function chTitle(i){var t='';R.bk.toc.forEach(function(x){if(x.i<=i)t=x.t});return t||R.bk.title||R.b.title}

/* layout: one page on iPhone, a two-page spread on a wide iPad */
function dims(){
 var f=R.fr,W=f.clientWidth,H=f.clientHeight,sp=(W>=900&&W>H*1.15)?2:1,m;
 if(sp===2){m=Math.max([34,46,60][S.mg]||46,Math.floor((W/2-560)/2))}
 else{m=Math.max([22,30,46][S.mg]||30,Math.floor((W-640)/2))}
 return {W:W,H:H,m:m,sp:sp,cw:Math.floor((W-2*m*sp)/sp)}}
function css(){
 var d=R.d,t=R.t,F=FONTS.filter(function(x){return x[0]===S.font})[0]||FONTS[0];
 return 'html{margin:0!important;padding:0!important;width:'+d.W+'px!important;height:'+d.H+'px!important;overflow:hidden!important;background:'+t.bg+'!important;-webkit-text-size-adjust:none;touch-action:none;font-size:'+S.fs+'px}'+
 'body{margin:0!important;box-sizing:border-box!important;width:'+d.W+'px!important;height:'+d.H+'px!important;min-height:0!important;padding:0 '+d.m+'px!important;column-width:'+d.cw+'px;column-gap:'+(2*d.m)+'px;column-fill:auto;overflow:visible!important;position:relative;font-family:'+F[2]+'!important;font-size:'+S.fs+'px!important;line-height:'+S.ls+'!important;color:'+t.fg+'!important;background:transparent!important;-webkit-user-select:text;user-select:text;overflow-wrap:break-word;'+(S.just?'text-align:justify;-webkit-hyphens:auto;hyphens:auto;':'')+'will-change:transform}'+
 'body *{color:inherit!important;background-color:transparent!important;font-family:inherit!important;max-width:100%!important;box-sizing:border-box;float:none!important;break-before:auto!important;break-after:auto!important;page-break-before:auto!important;page-break-after:auto!important}'+
 'body a,body a *{color:'+t.lk+'!important;text-decoration:none}'+
 'h1,h2,h3,h4,h5,h6{line-height:1.25;break-after:avoid!important}p{margin:.7em 0;orphans:2;widows:2}'+
 'img,svg,video,image{max-width:100%!important;max-height:'+(d.H-12)+'px!important;object-fit:contain;break-inside:avoid}'+
 'table{display:block;overflow:hidden}pre{white-space:pre-wrap}body pre,body code{font-family:ui-monospace,Menlo,monospace!important}blockquote{margin-left:1.2em;margin-right:.6em}'+
 '::selection{background:rgba(255,190,0,.38)}'+
 '::highlight(hly){background-color:rgba(255,214,10,.5)}::highlight(hlg){background-color:rgba(52,199,89,.42)}::highlight(hlb){background-color:rgba(10,132,255,.36)}::highlight(hlp){background-color:rgba(255,55,95,.36)}::highlight(hlf){background-color:rgba(255,149,0,.55)}::highlight(hlspk){background-color:rgba(232,176,75,.42);text-decoration:underline;text-decoration-color:rgba(180,83,42,.6)}'}
function countPages(){var doc=R.doc,w=Math.max(doc.documentElement.scrollWidth,doc.body.scrollWidth),r=0;try{var rg=doc.createRange();rg.selectNodeContents(doc.body);r=rg.getBoundingClientRect().right}catch(e){}R.pages=Math.max(1,Math.ceil((Math.max(w,r)-1)/R.d.W))}
function apply(){
 if(!R||!R.doc||!R.ok)return;
 if(landscape())return;
 var st=R.doc.getElementById('lbdyn');if(!st)return;
 var d=dims();if(d.W<50||d.H<50)return;
 var first=!R.shown,keep=R.off;
 R.d=d;tint();R.node.classList.toggle('spread',d.sp===2);
 R.body.style.transition='none';R.body.style.transform='none';
 st.textContent=css();countPages();
 var pg=R.page,p=first?R.pend:null;if(first)R.pend=null;
 if(p){var q=pendPage(p);if(q!=null)pg=q}else if(keep!=null){var q2=pageOfOff(keep);if(q2!=null)pg=q2}
 R.shown=true;setPage(pg,true,!first);paintHl();if(p)findMark(p);
 R.fr.style.opacity=1;lsLoaded()}
function landscape(){try{return matchMedia('(orientation:landscape) and (pointer:coarse) and (max-height:500px)').matches}catch(e){return false}}
var RT=0;function relayout(){if(R&&R.ok&&!R.drag)apply()}function relayoutSoon(ms){clearTimeout(RT);RT=setTimeout(relayout,ms||150)}
function pageOfRect(rc){return Math.max(0,Math.min(R.pages-1,Math.floor((rc.left+2)/R.d.W)))}
function pageOfOff(off){var r=rangeAt(R.doc,off,off+1);if(!r)return null;return pageOfRect(r.getBoundingClientRect())}
function findIdx(q,n){raw();var s=R.full,from=0,idx=-1;q=q.toLowerCase();for(var k=0;k<=n;k++){idx=s.indexOf(q,from);if(idx<0)return -1;from=idx+q.length}return idx}
function pendPage(p){
 if(p.end)return R.pages-1;
 if(p.frac!=null){var L=raw().length;return pageOfOff(Math.max(0,Math.min(L-1,Math.round(p.frac*L))))}
 if(p.find){var ix=findIdx(p.find.q,p.find.n);if(ix<0)return null;p.idx=ix;return pageOfOff(ix)}
 if(p.off!=null)return pageOfOff(p.off);
 if(p.anchor){var el=R.doc.getElementById(p.anchor)||(R.doc.getElementsByName&&R.doc.getElementsByName(p.anchor)[0]);return el?pageOfRect(el.getBoundingClientRect()):null}
 return Math.max(0,Math.min(R.pages-1,Math.floor((p.pos||0)*R.pages+1e-6)))}
function flat(fn){var b=R.body,tr=b.style.transform,tn=b.style.transition;b.style.transition='none';b.style.transform='none';var v;try{v=fn()}finally{b.style.transform=tr;b.style.transition=tn}return v}
function jump(i,p){if(!R)return;MOVED=1;if(i!==R.i||!R.ok){show(i,p);return}var pg=flat(function(){return pendPage(p)});setPage(pg==null?R.page:pg,false);findMark(p)}
function setPage(p,instant,nocap){
 p=Math.max(0,Math.min(R.pages-1,p));if(LS.on&&!LS.own&&!instant&&p!==R.page)lsTouch(0);R.page=p;
 var bs=R.body.style,prev=bs.transform,to='translate3d('+(-p*R.d.W)+'px,0,0)';
 bs.transition='none';bs.transform=to;
 var w=hlApi();if(w)w.CSS.highlights.delete('hlf');
 if(!nocap)capture();
 record();ui();
 if(!instant&&prev&&prev!==to&&prev!=='none'&&!reduced()){bs.transform=prev;void R.body.offsetWidth;bs.transition='transform .3s cubic-bezier(.22,.8,.3,1)';bs.transform=to}}
function reduced(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}}
/* the first word on the page is the saved spot, so a new text size keeps you on the same sentence */
function capture(){
 if(!R||!R.ok)return;var doc=R.doc,m=R.d.m,ys=[8,26,48],xs=[m+6,R.d.W/2];
 for(var a=0;a<ys.length;a++)for(var b=0;b<xs.length;b++){
  var rg=doc.caretRangeFromPoint?doc.caretRangeFromPoint(xs[b],ys[a]):null;
  if(rg&&rg.startContainer&&doc.body.contains(rg.startContainer)){var o=offOf(doc,rg.startContainer,rg.startOffset);if(o!=null){R.off=o;return}}}}
function next(){if(!R||!R.ok)return;MOVED=1;if(R.page<R.pages-1)setPage(R.page+1,false);else if(R.i<R.bk.spine.length-1)show(R.i+1,{pos:0});else setPage(R.page,false)}
function prev(){if(!R||!R.ok)return;MOVED=1;if(R.page>0)setPage(R.page-1,false);else if(R.i>0)show(R.i-1,{end:1});else setPage(R.page,false)}

/* only the reading position is saved on a page turn, never the whole book list */
function record(){
 if(!R||!R.ok||!MOVED)return;
 var f=R.pages>1?R.page/(R.pages-1):0,pc=Math.round((R.cum[R.i]+f*R.sz[R.i])/R.tot*100);
 if(R.i===R.bk.spine.length-1&&R.page===R.pages-1)pc=100;
 R.pct=pc;var rl=raw().length;
 D.prog[R.b.id]={c:R.i,p:+((R.off!=null&&rl?R.off/rl:R.page/R.pages)).toFixed(5),pct:pc,t:Date.now()};
 lsSet(K.prog,D.prog);markDirty('prog')}
function ui(){
 if(!R)return;
 var left=R.pages-1-R.page,q=function(id){return document.getElementById(id)};
 if(q('rh'))q('rh').textContent=chTitle(R.i);
 if(q('rfl'))q('rfl').textContent=left>0?(left===1?'1 page left in chapter':left+' pages left in chapter'):(R.i<R.bk.spine.length-1?'Last page of chapter':(isListen(R.b)?'End of episode':'End of book'));
 var pc=R.pct!=null?R.pct:pct(R.b.id);
 if(q('rfp'))q('rfp').textContent=pc+'%';
 if(!R.scrub){if(q('rsr'))q('rsr').value=Math.round((R.cum[R.i]+(R.pages>1?R.page/(R.pages-1):0)*R.sz[R.i])/R.tot*1000);if(q('rsl'))q('rsl').textContent=chTitle(R.i)+' · '+pc+'%'}
 var bm=q('rbm');if(bm){var on=bmHere().length>0;bm.setAttribute('aria-pressed',String(on));bm.innerHTML=icon(on?'bmf':'bm')}}

/* notes: bookmarks and highlights, the same rows as HQ's booknotes tab */
function notes(id,k){return (D.notes[id]||[]).filter(function(n){return !n.d&&(!k||n.k===k)})}
function saveNotes(){lsSet(K.notes,D.notes);markDirty('notes')}
function bmHere(){if(!R||!R.ok)return [];var L=notes(R.b.id,'bm').filter(function(n){return n.ch===R.i});if(!L.length)return [];return flat(function(){return L.filter(function(n){return pageOfOff(n.a)===R.page})})}
function snippet(){var s=raw(),o=R.off||0;return s.slice(o,o+90).replace(/\s+/g,' ').trim()||chTitle(R.i)}
function bmToggle(){
 var id=R.b.id,h=bmHere();D.notes[id]=D.notes[id]||[];
 if(h.length){h.forEach(function(n){n.d=1;n.ts=Date.now()});toast('Bookmark removed')}
 else{D.notes[id].push({u:uid(),k:'bm',ch:R.i,a:R.off||0,b:0,c:'',t:snippet(),n:'',ts:Date.now(),d:0});toast('Bookmarked')}
 saveNotes();ui()}
function hlApi(){var w=R&&R.fr.contentWindow;return (w&&w.CSS&&w.CSS.highlights&&w.Highlight)?w:null}
function paintHl(){
 if(!R||!R.doc)return;var w=hlApi();if(!w)return;var by={};
 notes(R.b.id,'hl').forEach(function(n){if(n.ch!==R.i)return;var r=rangeAt(R.doc,n.a,n.b);if(r)(by[n.c]=by[n.c]||[]).push(r)});
 ['y','g','b','p','u','v'].forEach(function(c){w.CSS.highlights.delete('hl'+c);if(by[c]){var h=new w.Highlight();by[c].forEach(function(r){h.add(r)});w.CSS.highlights.set(c==='u'||c==='v'?'hly':'hl'+c,h)}})}
function findMark(p){
 var w=hlApi();if(!w||!p)return;var s=null,e=null;
 if(p.find&&p.idx!=null){s=p.idx;e=p.idx+p.find.q.length}else if(p.off!=null&&p.len){s=p.off;e=p.off+p.len}
 if(s==null)return;var r=rangeAt(R.doc,s,e);if(!r)return;var h=new w.Highlight();h.add(r);w.CSS.highlights.set('hlf',h)}
function hlAt(x,y){
 var L=notes(R.b.id,'hl');
 for(var i=0;i<L.length;i++){if(L[i].ch!==R.i)continue;var r=rangeAt(R.doc,L[i].a,L[i].b);if(!r)continue;var rs=r.getClientRects();
  for(var k=0;k<rs.length;k++)if(x>=rs[k].left-1&&x<=rs[k].right+1&&y>=rs[k].top-1&&y<=rs[k].bottom+1)return L[i]}
 return null}
function addHl(c){
 var s=R.doc.getSelection();if(!s||s.isCollapsed||!s.rangeCount){toast('Select some text first');return}
 var rg=s.getRangeAt(0),a=offOf(R.doc,rg.startContainer,rg.startOffset),b=offOf(R.doc,rg.endContainer,rg.endOffset);
 if(a==null||b==null||a===b){toast('Select the text again, then pick a color');return}
 if(a>b){var x=a;a=b;b=x}
 var id=R.b.id;D.notes[id]=D.notes[id]||[];
 D.notes[id].push({u:uid(),k:'hl',ch:R.i,a:a,b:b,c:c,t:String(s).trim().slice(0,300),n:'',ts:Date.now(),d:0});
 s.removeAllRanges();selBar(false);saveNotes();paintHl()}
function noteByU(u){return (D.notes[R.b.id]||[]).filter(function(n){return n.u===u})[0]}
function hlSheet(n){
 sheet('<h2>Highlight</h2><p class="quote">'+esc(n.t)+'</p><div class="chips">'+Object.keys(HLC).map(function(c){return '<button class="chip" data-r="hlc" data-v="'+c+'" data-u="'+esc(n.u)+'" aria-pressed="'+(n.c===c)+'"><i class="dot" style="background:'+HLC[c]+'"></i>'+({y:'Yellow',g:'Green',b:'Blue',p:'Pink'}[c])+'</button>'}).join('')+'</div>'+
 '<label class="fld"><span>Note</span><textarea id="hlnt" rows="3" placeholder="Add a note">'+esc(n.n||'')+'</textarea></label>'+
 '<button class="btn" data-r="hlsave" data-u="'+esc(n.u)+'">Save note</button><button class="btn alt" data-r="hlrm" data-u="'+esc(n.u)+'">Remove highlight</button><button class="btn alt" data-close>Close</button>')}
function selBar(on){var e=document.getElementById('rsel');if(e)e.classList.toggle('on',!!on)}

/* touch: swipe to turn, tap the sides to turn, tap the middle for the controls */
function wire(doc){
 var g=null;
 doc.addEventListener('dragstart',function(e){e.preventDefault()});
 doc.addEventListener('selectionchange',function(){
  var s0=doc.getSelection();if(s0&&!s0.isCollapsed&&g){if(g.drag){R.drag=0;setPage(R.page,false)}g=null}
  clearTimeout(R.sct);R.sct=setTimeout(function(){if(!R||!R.doc)return;var s=R.doc.getSelection(),on=!!(s&&!s.isCollapsed&&String(s).trim());selBar(on);if(on)R.node.classList.add('hide')},120)});
 doc.addEventListener('mousedown',function(){var s=doc.getSelection();R.hadSel=!!(s&&!s.isCollapsed&&String(s).trim())},{passive:true});
 doc.addEventListener('touchstart',function(e){
  if(!e.touches||e.touches.length!==1){g=null;return}
  var t=e.touches[0],s=doc.getSelection();R.hadSel=!!(s&&!s.isCollapsed&&String(s).trim());
  g={x:t.clientX,y:t.clientY,t:Date.now(),dx:0,drag:0,s:[[t.clientX,Date.now()]]}},{passive:true});
 doc.addEventListener('touchmove',function(e){
  if(!g||R.hadSel||!e.touches||!e.touches[0])return;
  var t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.drag){if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){g.drag=1;R.drag=1;R.body.style.transition='none'}else return}
  if(e.cancelable)e.preventDefault();
  var now=Date.now();g.s.push([t.clientX,now]);if(g.s.length>8)g.s.shift();g.dx=dx;
  var edge=(R.page===0&&R.i===0&&dx>0)||(R.page===R.pages-1&&R.i===R.bk.spine.length-1&&dx<0);
  R.body.style.transform='translate3d('+(-R.page*R.d.W+dx*(edge?.3:1))+'px,0,0)'},{passive:false});
 function end(cancel){
  if(!g)return;var G=g;g=null;if(!G.drag)return;
  R.drag=0;R.dragT=Date.now();var W=R.d.W;
  if(cancel){setPage(R.page,false);return}
  var sm=G.s,la=sm[sm.length-1],fi=sm[0],v=0;
  for(var q=0;q<sm.length;q++){if(la[1]-sm[q][1]<=80){fi=sm[q];break}}
  if(Date.now()-la[1]<=60&&la[1]>fi[1])v=(la[0]-fi[0])/(la[1]-fi[1]);
  if(G.dx<-W*.18||(v<-.5&&G.dx<-24))next();else if(G.dx>W*.18||(v>.5&&G.dx>24))prev();else setPage(R.page,false)}
 doc.addEventListener('touchend',function(e){
  R.lastTouch=Date.now();var G=g,t=e.changedTouches&&e.changedTouches[0];
  if(G&&!G.drag&&t&&Math.hypot(t.clientX-G.x,t.clientY-G.y)<12&&Date.now()-G.t<600&&(e.touches&&e.touches.length===0)){g=null;tap(t.clientX,t.clientY,doc.elementFromPoint(t.clientX,t.clientY));return}
  end(0)},{passive:true});
 doc.addEventListener('touchcancel',function(){end(1)},{passive:true});
 function tap(x,y,target){
  if(R.panel){panelClose();return}
  if(R.hadSel){R.hadSel=0;return}
  var a=target&&target.closest?target.closest('a'):null;if(a){link(a);return}
  var hl=hlAt(x,y);if(hl){hlSheet(hl);return}
  var f=(x-(R.d.sp===2?0:0))/R.d.W;
  if(f<.28){R.node.classList.add('hide');prev()}else if(f>.72){R.node.classList.add('hide');next()}else R.node.classList.toggle('hide')}
 doc.addEventListener('click',function(e){e.preventDefault();if(Date.now()-(R.lastTouch||0)<900)return;if(Date.now()-(R.dragT||0)<400)return;tap(e.clientX,e.clientY,e.target)});
 doc.addEventListener('keydown',key)}
function key(e){
 if(!R||document.querySelector('.sheet-bg'))return;var t=e.target&&e.target.tagName;if(t==='INPUT'||t==='TEXTAREA')return;
 if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();next()}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();prev()}else if(e.key==='Escape'){closeReader()}}
function link(a){
 MOVED=1;var h=a.getAttribute('href')||'';
 if(h.charAt(0)==='#'){goAnchor(h.slice(1));return}
 if(/^[a-z][a-z0-9+.-]*:/i.test(h))return;
 var idx=R.bk.idx[lbJoin(lbDirOf(R.bk.spine[R.i].p),h)];if(idx===undefined)return;
 var hs=h.indexOf('#'),an='';if(hs>=0){try{an=decodeURIComponent(h.slice(hs+1))}catch(e){an=h.slice(hs+1)}}
 if(idx===R.i&&an){goAnchor(an);return}
 show(idx,an?{anchor:an}:{pos:0})}
function goAnchor(id){try{id=decodeURIComponent(id)}catch(e){}jump(R.i,{anchor:id})}

/* open, show, close */
function readerOpen(b,buf,opts){
 MOVED=0;opts=opts||{};
 return lbParse(buf).then(function(bk){
  var n=document.createElement('div');n.className='reader hide';n.id='reader';n.setAttribute('role','dialog');n.setAttribute('aria-label',b.title);
  n.innerHTML='<div class="r-head" aria-hidden="true"><span id="rh"></span></div><iframe class="r-frame" sandbox="allow-same-origin allow-scripts" title="'+esc(b.title)+'"></iframe><div class="r-spine"></div>'+
  '<div class="r-foot" aria-hidden="true"><span id="rfl"></span><span id="rfp"></span></div>'+
  '<div class="r-top"><button class="ib" data-r="close" aria-label="Back to Library">'+icon('back')+'</button><span class="grow"></span>'+
  '<button class="ib" data-r="listen" id="rls" aria-label="Listen" aria-pressed="false">'+icon('listen')+'</button><button class="ib" data-r="search" aria-label="Search in book">'+icon('search')+'</button><button class="ib" data-r="aa" aria-label="Themes and text"><b class="aa">Aa</b></button><button class="ib" data-r="toc" aria-label="Contents and bookmarks">'+icon('list')+'</button><button class="ib" data-r="bm" id="rbm" aria-label="Bookmark this page" aria-pressed="false">'+icon('bm')+'</button></div>'+
  '<div class="r-bot"><div class="r-sl-l" id="rsl"></div><input class="r-sl" id="rsr" type="range" min="0" max="1000" value="0" aria-label="Position in book"></div>'+
  '<div class="r-ls" id="rlsbar" aria-label="Listening controls"><div class="r-ls-t"><span id="rlst"></span><button class="vchip" data-r="voice" id="rvc">Voice</button></div><div class="r-ls-c"><button class="ib sm" data-r="spd" id="rspd" aria-label="Reading speed">1x</button><button class="ib" data-r="lsback" aria-label="Back one sentence">'+icon('back15')+'</button><button class="ib pp" data-r="lsplay" id="rpp" aria-label="Pause">'+icon('pause')+'</button><button class="ib" data-r="lsfwd" aria-label="Forward one sentence">'+icon('fwd15')+'</button><button class="ib sm" data-r="lsstop" aria-label="Stop listening">'+icon('x')+'</button></div></div>'+
  '<div class="r-sel" id="rsel">'+Object.keys(HLC).map(function(c){return '<button class="hd" data-r="hl" data-v="'+c+'" style="background:'+HLC[c]+'" aria-label="Highlight '+({y:'yellow',g:'green',b:'blue',p:'pink'}[c])+'"></button>'}).join('')+'</div>'+
  '<div class="r-rot">Turn your iPhone upright to read.</div>';
  var sz=bk.spine.map(function(s){var e=lbFind(bk,s.p);return Math.max(1,e?e.cs:1)}),cum=[0];sz.forEach(function(x,i){cum.push(cum[i]+x)});
  document.body.appendChild(n);document.body.classList.add('reading');
  R={b:b,bk:bk,node:n,fr:n.querySelector('iframe'),i:0,page:0,pages:1,d:null,doc:null,body:null,pend:null,tk:0,url:'',xml:true,off:null,sz:sz,cum:cum,tot:cum[cum.length-1],tn:null,raw:null,full:null,txt:{},sk:0,shown:false,ok:false,drag:0,dragT:0,hadSel:0,panel:0,scrub:0,pct:null,auto:opts.listen?1:0};
  R.fr.addEventListener('load',loaded);tint();
  addEventListener('resize',onResize);document.addEventListener('keydown',key);
  var pr=D.prog[b.id]||{};
  /* a finished episode starts again from the top when you tap Play */
  if(opts.listen&&pr.pct>=99)pr={c:0,p:0};
  show(Math.min(pr.c||0,bk.spine.length-1),{frac:pr.p||0});
  saveCover(bk,b.id);
  history.pushState({reader:1},'')}).catch(function(e){throw new Error('This book could not be opened: '+why(e))})}
function onResize(){clearTimeout(RT);RT=setTimeout(relayout,220)}
function show(i,pend){
 if(!R||!R.bk.spine[i])return;if(LS.on&&!LS.own)lsTouch(1);
 R.i=i;R.pend=pend||{pos:0};R.ok=false;R.doc=null;R.tn=null;R.raw=null;R.full=null;R.mask=null;R.shown=false;R.off=null;R.page=0;R.pages=1;R.tk++;R.drag=0;
 page(true).catch(function(e){msg(R.b.title,'This page could not be shown. '+why(e))})}
/* the frame runs only Library's own tap handlers; scripts inside the book stay blocked by the CSP tag placed first in the head */
function inject(html){
 var csp='<meta http-equiv="Content-Security-Policy" content="default-src blob: data:; script-src \'none\'; object-src \'none\'; style-src blob: data: \'unsafe-inline\'"/>',dyn='<style id="lbdyn"></style>';
 if(/<head(?:\s[^>]*)?>/i.test(html)&&/<\/head>/i.test(html))return html.replace(/<head(?:\s[^>]*)?>/i,function(m){return m+csp}).replace(/<\/head>/i,function(){return dyn+'</head>'});
 if(/<html\b[^>]*>/i.test(html))return html.replace(/<html\b[^>]*>/i,function(m){return m+'<head><meta charset="utf-8"/>'+csp+dyn+'</head>'});
 return '<html xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"/>'+csp+dyn+'</head><body>'+html+'</body></html>'}
function page(xml){
 var r=R,tk=r.tk;
 return lbPrep(r.bk,r.bk.spine[r.i],xml).then(function(html){
  if(R!==r||tk!==r.tk)return;
  var u=URL.createObjectURL(new Blob([inject(html)],{type:xml?'application/xhtml+xml;charset=utf-8':'text/html;charset=utf-8'})),old=r.url;
  r.url=u;r.xml=xml;r.loadTk=tk;r.fr.src=u;if(old)setTimeout(function(){URL.revokeObjectURL(old)},4000)})}
function loaded(){
 if(!R||!R.url||R.loadTk!==R.tk)return;
 var doc;try{doc=R.fr.contentDocument}catch(e){return}
 if(!doc||!doc.documentElement)return;
 if(R.xml&&(doc.getElementsByTagName('parsererror').length||doc.documentElement.nodeName==='parsererror')){R.xml=false;page(false).catch(function(e){msg(R.b.title,'This chapter could not be shown. '+why(e))});return}
 R.doc=doc;R.body=doc.body;R.tn=null;R.raw=null;R.full=null;R.mask=null;
 if(!doc.getElementById('lbdyn')){var s=doc.createElement('style');s.id='lbdyn';(doc.head||doc.documentElement).appendChild(s)}
 R.ok=true;wire(doc);apply();
 [400,1400].forEach(function(ms){setTimeout(function(){if(R&&R.doc===doc)relayout()},ms)});
 Array.prototype.forEach.call(doc.images||[],function(im){if(!im.complete)im.addEventListener('load',function(){relayoutSoon()})});
 if(R.auto){R.auto=0;lsStart()}}
function saveCover(bk,id){
 if(D.cov[id]||!bk.cover)return;var e=lbFind(bk,bk.cover);if(!e)return;
 zipGet(bk.buf,e).then(function(ab){return createImageBitmap(new Blob([ab]))}).then(function(im){
  var w=200,h=Math.min(320,Math.round(200*im.height/im.width)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
  var u=c.toDataURL('image/jpeg',0.78);D.cov[id]=u;return idbDo('covers','readwrite',function(s){return s.put(u,id)})}).catch(function(){})}
function closeReader(fromPop){
 if(!R)return;var r=R;
 lsStop(1);record();pushNow();
 removeEventListener('resize',onResize);document.removeEventListener('keydown',key);
 try{URL.revokeObjectURL(r.url);Object.keys(r.bk.urls).forEach(function(k){URL.revokeObjectURL(r.bk.urls[k])})}catch(e){}
 clearTimeout(RT);clearTimeout(r.sct);r.sk++;closeSheets();
 r.node.remove();R=null;document.body.classList.remove('reading');
 var m=document.querySelector('meta[name=theme-color]');if(m)m.content='';
 if(!fromPop&&history.state&&history.state.reader)history.back();
 render()}
addEventListener('popstate',function(){if(R)closeReader(1)});

/* scrubber */
function scrub(v,go){
 if(go)MOVED=1;var x=v/1000*R.tot,k=0;while(k<R.sz.length-1&&R.cum[k+1]<=x)k++;
 var f=Math.max(0,Math.min(1,(x-R.cum[k])/R.sz[k]));
 if(!go){var sl=document.getElementById('rsl');if(sl)sl.textContent=chTitle(k)+' · '+Math.round(v/10)+'%';return}
 R.scrub=0;jump(k,{pos:f})}
/* Aa panel */
function panelHtml(){
 var sw=['auto'].concat(Object.keys(THEMES)).map(function(k){var a=k==='auto',x=THEMES[a?(dark()?'night':'paper'):k];
  return '<button class="sw" data-r="theme" data-v="'+k+'" aria-pressed="'+(S.theme===k)+'" aria-label="'+(a?'Match iPhone light and dark':x[0])+' theme" style="background:'+x[1]+';color:'+x[2]+'"><b>Aa</b><small>'+(a?'Auto':x[0])+'</small></button>'}).join('');
 var fonts=FONTS.map(function(f){return '<button class="chip" data-r="font" data-v="'+f[0]+'" aria-pressed="'+(S.font===f[0])+'" style="font-family:'+f[2].replace(/"/g,"'")+'">'+f[1]+'</button>'}).join('');
 function opt(k,vals,labels){return vals.map(function(v,i){return '<button class="chip" data-r="'+k+'" data-v="'+v+'" aria-pressed="'+(S[k]===v)+'">'+labels[i]+'</button>'}).join('')}
 return '<div class="p-row"><button class="ib" data-r="fs" data-v="-1" aria-label="Smaller text"><span style="font-size:14px">A</span></button><input id="rfs" class="r-sl" type="range" min="13" max="34" step="1" value="'+S.fs+'" aria-label="Text size"><button class="ib" data-r="fs" data-v="1" aria-label="Larger text"><span style="font-size:22px">A</span></button></div>'+
 '<div class="sws">'+sw+'</div><div class="chips scroll">'+fonts+'</div>'+
 '<div class="chips"><span class="cl">Spacing</span>'+opt('ls',[1.35,1.5,1.7],['Tight','Normal','Loose'])+'</div>'+
 '<div class="chips"><span class="cl">Margins</span>'+opt('mg',[0,1,2],['Narrow','Normal','Wide'])+'</div>'+
 '<div class="chips"><span class="cl">Justify</span>'+opt('just',[0,1],['Off','On'])+'</div>'}
function panel(){if(R.panel){panelClose();return}var d=document.createElement('div');d.className='r-panel';d.id='rpanel';d.innerHTML=panelHtml();R.node.appendChild(d);R.panel=1;R.node.classList.add('hide')}
function panelClose(){var p=document.getElementById('rpanel');if(p)p.remove();if(R)R.panel=0}
function setOpt(k,v){if(S[k]===v)return;S[k]=v;saveSet();tint();apply();var p=document.getElementById('rpanel');if(p)p.innerHTML=panelHtml()}
/* contents, bookmarks, highlights */
function tocSheet(tab){
 sheet('<h2>'+esc(R.b.title)+'</h2><div class="seg" role="tablist">'+[['c','Contents'],['b','Bookmarks'],['n','Highlights']].map(function(x){return '<button role="tab" data-r="tab" data-v="'+x[0]+'" aria-selected="'+(x[0]===(tab||'c'))+'">'+x[1]+'</button>'}).join('')+'</div><div class="list" id="rtoc"></div><button class="btn alt" data-close>Close</button>');
 tocFill(tab||'c')}
function tocFill(tab){
 var box=document.getElementById('rtoc');if(!R||!box)return;var id=R.b.id,h='';
 if(tab==='c'){var L=R.bk.toc.length?R.bk.toc:R.bk.spine.map(function(s,i){return {t:'Part '+(i+1),i:i,a:''}});
  h=L.map(function(x){return '<button data-r="ch" data-v="'+x.i+'" data-a="'+esc(x.a)+'"'+(x.i===R.i?' aria-current="true"':'')+'>'+esc(x.t)+'</button>'}).join('')}
 else if(tab==='b'){var B=notes(id,'bm').sort(function(a,b){return a.ch-b.ch||a.a-b.a});
  h=B.length?B.map(function(n){return '<button data-r="bmgo" data-u="'+esc(n.u)+'"><span>'+esc(n.t)+'</span><small>'+esc(chTitle(n.ch))+'</small></button>'}).join(''):'<p class="empty">No bookmarks yet. Tap the bookmark at the top of any page.</p>'}
 else{var H=notes(id,'hl').sort(function(a,b){return a.ch-b.ch||a.a-b.a});
  h=H.length?H.map(function(n){return '<button data-r="hlgo" data-u="'+esc(n.u)+'" class="q" style="border-left-color:'+(HLC[n.c]||HLC.y)+'"><span>'+esc(n.t)+'</span>'+(n.n?'<em>'+esc(n.n)+'</em>':'')+'<small>'+esc(chTitle(n.ch))+'</small></button>'}).join(''):'<p class="empty">No highlights yet. Select text on a page, then pick a color.</p>'}
 box.innerHTML=h}
function searchSheet(){
 sheet('<h2>Search in book</h2><label class="search"><span class="sr">Search</span>'+icon('search')+'<input id="rsq" type="search" placeholder="Words or a phrase" autocomplete="off" enterkeyhint="search"></label><div class="list" id="rres"><p class="empty">Type at least 2 letters.</p></div><button class="btn alt" data-close>Close</button>');
 var i=document.getElementById('rsq');if(i)setTimeout(function(){i.focus()},150)}
function chText(i){
 if(R.txt[i]!=null)return Promise.resolve(R.txt[i]);var it=R.bk.spine[i];if(/^image\//.test(it.t)){R.txt[i]='';return Promise.resolve('')}
 return zipText(R.bk,it.p).then(function(s){s=s.replace(/<script\b[\s\S]*?<\/script>/gi,'');var d;try{d=new DOMParser().parseFromString(s,'text/html')}catch(e){return ''}var t=d.body?d.body.textContent:'';R.txt[i]=t;return t}).catch(function(){R.txt[i]='';return ''})}
function search(q){
 var box=document.getElementById('rres');if(!R||!box)return;q=q.trim();
 if(q.length<2){box.innerHTML='<p class="empty">Type at least 2 letters.</p>';return}
 var tk=++R.sk,ql=q.toLowerCase(),res=[],n=R.bk.spine.length,i=0;box.innerHTML='<p class="empty">Searching…</p>';
 (function step(){
  if(!R||tk!==R.sk||!document.getElementById('rres'))return;
  if(i>=n||res.length>=80){R.hits=res;
   box.innerHTML=res.length?res.map(function(r,k){return '<button data-r="hit" data-v="'+k+'"><span>'+r.s+'</span><small>'+esc(r.ch)+'</small></button>'}).join(''):'<p class="empty">Nothing found for “'+esc(q)+'”.</p>';
   if(res.length>=80)box.insertAdjacentHTML('beforeend','<p class="empty">Showing the first 80 results. Try a longer phrase.</p>');return}
  chText(i).then(function(t){var l=t.toLowerCase(),from=0,k=0,at;
   while(res.length<80&&(at=l.indexOf(ql,from))>=0){var a=t.slice(Math.max(0,at-35),at).replace(/\s+/g,' '),m=t.slice(at,at+q.length),e=t.slice(at+q.length,at+q.length+45).replace(/\s+/g,' ');
    res.push({i:i,n:k,q:q,ch:chTitle(i),s:esc(a)+'<b>'+esc(m)+'</b>'+esc(e)});k++;from=at+q.length}
   i++;step()})})()}

/* reader buttons */
document.addEventListener('click',function(e){
 var el=e.target.closest('[data-r]');if(!el||!R)return;var a=el.dataset.r,v=el.dataset.v;
 if(a==='close'){closeReader();return}
 if(a==='aa'){panel();return}
 if(a==='toc'){panelClose();tocSheet('c');return}
 if(a==='search'){panelClose();searchSheet();return}
 if(a==='bm'){bmToggle();return}
 if(a==='tab'){Array.prototype.forEach.call(el.parentNode.children,function(c){c.setAttribute('aria-selected',String(c===el))});tocFill(v);return}
 if(a==='ch'){closeSheets();jump(+v,el.dataset.a?{anchor:el.dataset.a}:{pos:0});R.node.classList.add('hide');return}
 if(a==='bmgo'||a==='hlgo'){var n=noteByU(el.dataset.u);closeSheets();if(n){jump(n.ch,a==='hlgo'?{off:n.a,len:n.b-n.a}:{off:n.a});R.node.classList.add('hide')}return}
 if(a==='hit'){var h=R.hits&&R.hits[+v];closeSheets();if(h){jump(h.i,{find:{q:h.q,n:h.n}});R.node.classList.add('hide')}return}
 if(a==='hl'){addHl(v);return}
 if(a==='hlc'){var n3=noteByU(el.dataset.u);if(n3){n3.c=v;n3.ts=Date.now();saveNotes();paintHl();Array.prototype.forEach.call(el.parentNode.children,function(c){c.setAttribute('aria-pressed',String(c===el))})}return}
 if(a==='hlsave'){var n4=noteByU(el.dataset.u),ta=document.getElementById('hlnt');if(n4&&ta){n4.n=ta.value.trim().slice(0,1000);n4.ts=Date.now();saveNotes()}closeSheets();toast('Note saved');return}
 if(a==='hlrm'){var n5=noteByU(el.dataset.u);if(n5){n5.d=1;n5.ts=Date.now();saveNotes();paintHl()}closeSheets();return}
 if(a==='theme'){setOpt('theme',v);return}
 if(a==='font'){setOpt('font',v);return}
 if(a==='ls'){setOpt('ls',+v);return}
 if(a==='mg'){setOpt('mg',+v);return}
 if(a==='just'){setOpt('just',+v);return}
 if(a==='fs'){S.fs=Math.max(13,Math.min(34,S.fs+(+v)));saveSet();apply();var f=document.getElementById('rfs');if(f)f.value=S.fs;return}
 if(a==='listen'){lsStart();return}
 if(a==='voice'){vPick(0);return}
 if(a==='lsplay'){lsPlay(LS.pl?0:1);return}
 if(a==='lsback'){lsGo(-1);return}
 if(a==='lsfwd'){lsGo(1);return}
 if(a==='spd'){lsSpeed();return}
 if(a==='lsstop'){lsStop();return}});
var QT=0,FT=0;
document.addEventListener('input',function(e){
 var t=e.target;if(!t||!R)return;
 if(t.id==='rsq'){clearTimeout(QT);QT=setTimeout(function(){search(t.value)},350);return}
 if(t.id==='rfs'){S.fs=+t.value;saveSet();cancelAnimationFrame(FT);FT=requestAnimationFrame(apply);return}
 if(t.id==='rsr'){R.scrub=1;scrub(+t.value,false)}});
document.addEventListener('change',function(e){if(e.target&&e.target.id==='rsr'&&R)scrub(+e.target.value,true)});
document.addEventListener('touchend',function(e){if(e.target&&e.target.id==='rsr'&&R)setTimeout(function(){if(R&&R.scrub){R.scrub=0;ui()}},300)},{passive:true});
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',function(){if(R&&S.theme==='auto'){tint();apply()}})}catch(e){}
