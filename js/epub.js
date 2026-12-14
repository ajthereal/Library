/* EPUB reading without any outside library (zip + OPF + chapter prep). Ported from HQ's library.js. */
/* LB-CORE-START: EPUB reading without any outside library (zip + OPF + chapter prep) */
function lbTxt(s){return String(s||'').replace(/<[^>]*>/g,'').replace(/&#x([0-9a-f]+);/gi,function(m,h){return String.fromCharCode(parseInt(h,16))}).replace(/&#(\d+);/g,function(m,d){return String.fromCharCode(+d)}).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/\s+/g,' ').trim()}
function lbAttr(tag,n){var m=String(tag).match(new RegExp('(?:^|[\\s<])'+n+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));return m?(m[1]!==undefined?m[1]:m[2]):''}
function lbDirOf(p){return p.indexOf('/')>=0?p.slice(0,p.lastIndexOf('/')+1):''}
function lbJoin(dir,rel){rel=String(rel).split('#')[0].split('?')[0];try{rel=decodeURIComponent(rel)}catch(e){}var p=(rel.charAt(0)==='/'?rel.slice(1):dir+rel).split('/'),o=[];p.forEach(function(s){if(s==='..')o.pop();else if(s!=='.'&&s!=='')o.push(s)});return o.join('/')}
function zipIndex(buf){
 var v=new DataView(buf),u=new Uint8Array(buf),i=buf.byteLength-22,min=Math.max(0,i-65535);
 while(i>=min&&v.getUint32(i,true)!==0x06054b50)i--;
 if(i<min)throw new Error('This file is not a valid EPUB (zip index not found).');
 var cnt=v.getUint16(i+10,true),off=v.getUint32(i+16,true),E={},td=new TextDecoder('utf-8');
 for(var k=0;k<cnt;k++){
  if(v.getUint32(off,true)!==0x02014b50)break;
  var me=v.getUint16(off+10,true),cs=v.getUint32(off+20,true),nl=v.getUint16(off+28,true),el=v.getUint16(off+30,true),cl=v.getUint16(off+32,true),lo=v.getUint32(off+42,true);
  E[td.decode(u.subarray(off+46,off+46+nl))]={m:me,cs:cs,lo:lo};
  off+=46+nl+el+cl}
 return E}
function zipGet(buf,e){
 if(!e)return Promise.reject(new Error('A file is missing inside this book.'));
 var v=new DataView(buf),o=e.lo,s=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true),d=new Uint8Array(buf,s,e.cs);
 if(e.m===0)return Promise.resolve(d.slice().buffer);
 if(e.m!==8)return Promise.reject(new Error('This book uses a zip compression Library cannot open.'));
 if(typeof DecompressionStream==='undefined')return Promise.reject(new Error('This browser cannot unzip books. Update iOS.'));
 return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()}
function lbFind(bk,p){return bk.E[p]?bk.E[p]:(bk.L[String(p).toLowerCase()]?bk.E[bk.L[String(p).toLowerCase()]]:null)}
function zipText(bk,p){var e=lbFind(bk,p);if(!e)return Promise.reject(new Error('Missing in book: '+p));return zipGet(bk.buf,e).then(function(ab){return new TextDecoder('utf-8').decode(ab)})}
var LBMIME={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',svg:'image/svg+xml',webp:'image/webp',otf:'font/otf',ttf:'font/ttf',woff:'font/woff',woff2:'font/woff2',css:'text/css'};
function lbUrls(bk,paths){
 var U={};
 return Promise.all(paths.map(function(p){
  if(bk.urls[p]){U[p]=bk.urls[p];return 0}
  var e=lbFind(bk,p);if(!e)return 0;
  return zipGet(bk.buf,e).then(function(ab){var x=(p.split('.').pop()||'').toLowerCase(),u=URL.createObjectURL(new Blob([ab],{type:LBMIME[x]||'application/octet-stream'}));bk.urls[p]=u;U[p]=u}).catch(function(){})})).then(function(){return U})}
function lbToc(bk,src,tx,isNav){
 var out=[],dir=lbDirOf(src.p);
 function add(t,h){if(!h||!t)return;var p=lbJoin(dir,h),a=h.indexOf('#')>=0?h.slice(h.indexOf('#')+1):'',i=bk.idx[p];if(i===undefined)return;out.push({t:t,i:i,a:a})}
 if(isNav){
  var nv=tx.match(/<nav\b[^>]*(?:epub:type|role)\s*=\s*["'][^"']*toc[^"']*["'][\s\S]*?<\/nav>/i),seg=nv?nv[0]:tx;
  (seg.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi)||[]).forEach(function(a){add(lbTxt(a),lbAttr(a,'href'))})}
 else{
  var re=/<navPoint\b[\s\S]*?<text>([\s\S]*?)<\/text>[\s\S]*?<content\b[^>]*src\s*=\s*["']([^"']*)["']/gi,m;
  while((m=re.exec(tx)))add(lbTxt(m[1]),m[2])}
 return out}
function lbParse(buf){
 var E,L={};
 try{E=zipIndex(buf)}catch(e){return Promise.reject(e)}
 Object.keys(E).forEach(function(k){L[k.toLowerCase()]=k});
 var bk={buf:buf,E:E,L:L,urls:{},toc:[]};
 return zipText(bk,'META-INF/container.xml').then(function(c){
  var rf=(c.match(/<rootfile\b[^>]*>/i)||[''])[0],op=lbAttr(rf,'full-path');
  if(!op)throw new Error('This EPUB has no content file.');
  bk.dir=lbDirOf(op);return zipText(bk,op)}).then(function(x){
  var man={};
  (x.match(/<item\b[^>]*>/gi)||[]).forEach(function(t){man[lbAttr(t,'id')]={p:lbJoin(bk.dir,lbAttr(t,'href')),t:lbAttr(t,'media-type'),pr:lbAttr(t,'properties')}});
  var sp=[];
  (x.match(/<itemref\b[^>]*>/gi)||[]).forEach(function(t){var m=man[lbAttr(t,'idref')];if(m)sp.push({p:m.p,t:m.t})});
  if(!sp.length)throw new Error('This EPUB has no readable pages.');
  bk.spine=sp;bk.idx={};sp.forEach(function(s,i){if(bk.idx[s.p]===undefined)bk.idx[s.p]=i});
  var tt=x.match(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i);bk.title=tt?lbTxt(tt[1]):'';
  var cv=null,navI=null,ncxI=null;
  Object.keys(man).forEach(function(k){var m=man[k];if(!cv&&/cover-image/.test(m.pr))cv=m;if(!navI&&/(^|\s)nav(\s|$)/.test(m.pr))navI=m;if(!ncxI&&m.t==='application/x-dtbncx+xml')ncxI=m});
  if(!cv){var mm=(x.match(/<meta\b[^>]*name\s*=\s*["']cover["'][^>]*>/i)||[''])[0],cid=lbAttr(mm,'content');if(cid&&man[cid])cv=man[cid]}
  if(cv&&/^image\//.test(cv.t))bk.cover=cv.p;
  var src=navI||ncxI;
  if(!src)return bk;
  return zipText(bk,src.p).then(function(tx){bk.toc=lbToc(bk,src,tx,src===navI);return bk}).catch(function(){return bk})})}
function lbPrep(bk,item,xml){
 var path=item.p,dir=lbDirOf(path),P;
 if(/^image\//.test(item.t)){
  var nm=encodeURIComponent(path.split('/').pop());
  P=Promise.resolve('<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Page</title></head><body><img src="'+nm+'" alt=""/></body></html>')}
 else P=zipText(bk,path);
 return P.then(function(src){
  src=src.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<script\b[^>]*\/>/gi,'').replace(/<\/?(iframe|object|embed|frame|frameset|base|form)\b[^>]*>/gi,'').replace(/<[a-z][^>]*>/gi,function(t){return t.replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/(href|src|xlink:href|action)\s*=\s*(["'])\s*javascript:[^"']*\2/gi,'$1=$2#$2')});
  var css={},res={},isExt=/^(https?:|data:|blob:|mailto:|#)/i;
  (src.match(/<(?:img|image|source|link)\b[^>]*>/gi)||[]).forEach(function(t){
   if(/^<link/i.test(t)){if(!/stylesheet/i.test(t))return;var h=lbAttr(t,'href');if(h&&!isExt.test(h))css[lbJoin(dir,h)]=1}
   else{var s=lbAttr(t,'src')||lbAttr(t,'xlink:href')||lbAttr(t,'href');if(s&&!isExt.test(s))res[lbJoin(dir,s)]=1}});
  src.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){if(!isExt.test(u))res[lbJoin(dir,u)]=1;return m});
  var cp=Object.keys(css);
  return Promise.all(cp.map(function(p){return zipText(bk,p).catch(function(){return ''})})).then(function(tx){
   var cssTxt={};
   cp.forEach(function(p,i){cssTxt[p]=tx[i];tx[i].replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){if(!isExt.test(u))res[lbJoin(lbDirOf(p),u)]=1;return m})});
   return lbUrls(bk,Object.keys(res)).then(function(U){
    function rw(t,d){return t.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,function(m,q,u){var k=isExt.test(u)?null:U[lbJoin(d,u)];return k?'url('+k+')':m})}
    src=src.replace(/<(?:img|image|source)\b[^>]*>/gi,function(t){return t.replace(/\b(src|xlink:href|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/i,function(m,a,v1,v2){var v=v1!==undefined?v1:v2,k=isExt.test(v)?null:U[lbJoin(dir,v)];return k?a+'="'+k+'"':m})});
    src=src.replace(/<link\b[^>]*>/gi,function(t){
     if(!/stylesheet/i.test(t))return '';
     var h=lbAttr(t,'href'),p=h&&!isExt.test(h)?lbJoin(dir,h):'';
     if(cssTxt[p]===undefined)return '';
     var c=rw(cssTxt[p],lbDirOf(p));
     if(xml)c=c.replace(/&/g,'&amp;').replace(/</g,'&lt;');else c=c.replace(/<\/style/gi,'');
     return '<style>'+c+'</style>'});
    src=src.replace(/(<[^>]*\sstyle\s*=\s*")([^"]*)"/gi,function(m,a,s){return a+rw(s,dir)+'"'});
    return src})})})}
/* LB-CORE-END */

