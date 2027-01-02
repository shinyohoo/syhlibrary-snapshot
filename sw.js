// 정적 사본의 서비스 워커.
// 화면(index.html)은 네트워크 우선이라 온라인이면 항상 새 사본을 받고, 오프라인이면 마지막으로 받은 사본을 보여 준다.
// CSS, 아이콘, 표지는 캐시 우선 (표지 파일 이름은 원래 주소에서 만든 해시라 내용이 바뀌지 않는다).
var CACHE = "library-v1";
var CORE = [
  "./",
  "manifest.webmanifest",
  "static/mapo.png",
  "static/vendor/bootstrap-3.3.4.min.css",
  "static/vendor/bootstrap-4.4.1.min.css"
];

self.addEventListener("install", function(event) {
  event.waitUntil(caches.open(CACHE).then(function(cache) { return cache.addAll(CORE); }));
  self.skipWaiting();
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(key) { return key !== CACHE; })
                             .map(function(key) { return caches.delete(key); }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event) {
  var request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;   // PC 확인(ping) 등 다른 주소는 건드리지 않는다
  }

  var page = self.registration.scope;   // 화면은 ?stay 같은 쿼리와 상관없이 한 벌만 저장
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request.url, {cache: "no-store"}).then(function(response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function(cache) { cache.put(page, copy); });
        }
        return response;
      }).catch(function() {
        return caches.match(page);
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function(cached) {
      return cached || fetch(request).then(function(response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function(cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});

// 화면이 지금 쓰는 표지 목록을 보내 주면, 거기 없는 표지는 캐시에서 지운다.
self.addEventListener("message", function(event) {
  var keep = new Set((event.data && event.data.keep) || []);
  caches.open(CACHE).then(function(cache) {
    return cache.keys().then(function(requests) {
      requests.forEach(function(request) {
        if (new URL(request.url).pathname.indexOf("/covers/") >= 0 && !keep.has(request.url)) {
          cache.delete(request);
        }
      });
    });
  });
});
