/* PowerForge: public assets only. Personal documents never enter this cache. */
const CACHE="powerforge-talos-workbench-v1",PREFIX="powerforge-";
const FILES=[
  "ATTRIBUTION.md",
  "MEDIA_REVIEW.json",
  "codex/app.js",
  "codex/index.html",
  "codex/style.css",
  "icon.svg",
  "index.html",
  "manifest.webmanifest",
  "package.json",
  "panelmancer/rebirth/model.js",
  "powerforge/SQLJS-LICENSE.txt",
  "powerforge/app.js",
  "powerforge/arena-fx.js",
  "powerforge/bell-inquest.js",
  "powerforge/assets/audio/awaken.ogg",
  "powerforge/assets/audio/awaken.ogg",
  "powerforge/assets/audio/defeat.ogg",
  "powerforge/assets/audio/guard.ogg",
  "powerforge/assets/audio/hit.ogg",
  "powerforge/assets/audio/sacrifice.ogg",
  "powerforge/assets/audio/spell.ogg",
  "powerforge/assets/audio/strike.ogg",
  "powerforge/assets/audio/victory.ogg",
  "powerforge/assets/comic/awaken.png",
  "powerforge/assets/comic/defeat.png",
  "powerforge/assets/comic/guard.png",
  "powerforge/assets/comic/hit.png",
  "powerforge/assets/comic/sacrifice.png",
  "powerforge/assets/comic/spell.png",
  "powerforge/assets/comic/strike.png",
  "powerforge/assets/comic/victory.png",
  "powerforge/case-model.js",
  "powerforge/case-report.js",
  "powerforge/case-ui.js",
  "powerforge/case-worker.js",
  "powerforge/case.css",
  "powerforge/case.html",
  "powerforge/case-effect.js",
  "powerforge/chronicle.js",
  "powerforge/chronicle-studio.css",
  "powerforge/chronicle-studio.html",
  "powerforge/chronicle-studio-ui.js",
  "powerforge/chronicle-studio.js",
  "powerforge/comic-art.js",
  "powerforge/forge-lab-db.js",
  "powerforge/forge-lab-model.js",
  "powerforge/forge-lab-ui.js",
  "powerforge/forge-lab-worker.js",
  "powerforge/forge-lab.css",
  "powerforge/forge-lab.html",
  "powerforge/fork.js",
  "powerforge/expedition-comic.js",
  "powerforge/index.html",
  "powerforge/model.js",
  "powerforge/polish.css",
  "powerforge/rack.js",
  "powerforge/sql-wasm.js",
  "powerforge/sql-wasm.wasm",
  "powerforge/stitch-proof.html",
  "powerforge/stitch-proof.js",
  "powerforge/style.css",
  "powerforge/tales-ui.js",
  "powerforge/talos-archive-ui.js",
  "powerforge/talos-archive.js",
  "powerforge/talos-sensitivity.js",
  "powerforge/samples/talos-bell-inquest-sample.json",
  "powerforge/tales.css",
  "powerforge/tales.html",
  "powerforge/tales.js",
  "powerforge/tales/bell-crypt.html",
  "shared/audio-cues.js",
  "shared/base.css",
  "shared/bestiary.js",
  "shared/common.js",
  "shared/product-ui/bootstrap.js",
  "shared/product-ui/image-previews.js",
  "shared/product-ui/interactions.js",
  "shared/product-ui/state.js",
  "shared/product-ui/ui.css",
  "shared/product-ui/vendor/glisse/spring.js"
];
const allowed=new Set(FILES.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...allowed]))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key))))));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==new URL(self.registration.scope).origin||url.search)return;
 if(url.pathname.endsWith('/'))url.pathname+='index.html';
 if(!allowed.has(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),saved=await cache.match(url.href);
  const refresh=async()=>{const response=await fetch(url.href);if(response.ok&&response.type!=='opaque')await cache.put(url.href,response.clone());return response;};
  if(saved){if(/\.(?:avif|webp|png|jpg|jpeg|svg)$/.test(url.pathname))event.waitUntil(refresh().catch(()=>{}));return saved;}
  return refresh();
 })());
});
