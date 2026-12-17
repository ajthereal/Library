/* Library offline shell: the app files are kept so it opens without a connection.
   Apps Script calls are never cached (they always go to the network). Bump V when any file changes. */
var V='library-v2';
var FILES=['./','index.html','css/app.css?v=2','js/epub.js?v=2','js/data.js?v=2','js/reader.js?v=2','js/listen.js?v=2','js/voice.js?v=2','js/app.js?v=2','manifest.webmanifest','icons/icon-192.png','icons/apple-touch-icon.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(FILES)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==V}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){
  var u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  /* the page itself: network first so a new version shows up, cache when offline */
  if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(function(r){var c=r.clone();caches.open(V).then(function(x){x.put('index.html',c)});return r}).catch(function(){return caches.match('index.html')}));return}
  e.respondWith(caches.match(e.request).then(function(h){return h||fetch(e.request)}))});
