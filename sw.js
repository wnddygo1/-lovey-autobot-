/*
  러비오토봇 — 독립 웹앱(PWA)으로 열렸을 때를 위한 가벼운 오프라인 캐시.
  같은 폴더(같은 출처)의 파일만 다루고, 다른 주소로는 요청을 보내지 않는다.
  셸 파일은 설치할 때 미리 받아 두고(없는 파일은 조용히 건너뜀),
  파일 내용을 바꿔 새 판을 올릴 때는 CACHE 이름의 끝 숫자를 올리면 새로 받는다.
*/
var CACHE = 'lovey-autobot-v5.1';
var SHELL = ['./', './index.html', './manifest.json', './icon.png', './icon-192.png', './apple-touch-icon.png'];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(SHELL.map(function(u){
        return c.add(new Request(u, { cache: 'reload' })).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  /* 페이지 열기: 온라인이면 새 판을 받아 캐시도 갱신, 오프라인이면 캐시된 index.html */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function(res){
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put('./index.html', copy); });
        }
        return res;
      }).catch(function(){
        return caches.match('./index.html').then(function(hit){
          return hit || new Response('오프라인 상태이고 저장된 화면이 없어요.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        });
      })
    );
    return;
  }

  /* 그 밖의 같은 폴더 파일: 캐시 우선, 없으면 받아서 캐시 */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
