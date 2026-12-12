self.addEventListener('install',e=>e.waitUntil(caches.open('aj-1').then(c=>c.addAll(['/aj.svg','/silver-small.webp']))))
self.addEventListener('fetch',e=>{if(['/aj.svg','/silver-small.webp'].includes(new URL(e.request.url).pathname)) e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))})
