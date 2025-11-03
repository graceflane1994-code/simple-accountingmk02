// 簡易記帳程式 - Service Worker
// 版本：1.0.0

const CACHE_NAME = 'accounting-app-v1.0.0';
const urlsToCache = [
  '/',
  '/index.html',
  '/style.css',
  '/script.js',
  '/manifest.json'
];

// 安裝 Service Worker
self.addEventListener('install', event => {
  console.log('[Service Worker] 安裝中...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] 快取檔案');
        return cache.addAll(urlsToCache);
      })
      .then(() => {
        console.log('[Service Worker] 安裝完成');
        return self.skipWaiting(); // 立即啟用新版本
      })
  );
});

// 啟用 Service Worker
self.addEventListener('activate', event => {
  console.log('[Service Worker] 啟用中...');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            // 刪除舊版本快取
            if (cacheName !== CACHE_NAME) {
              console.log('[Service Worker] 刪除舊快取:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('[Service Worker] 啟用完成');
        return self.clients.claim(); // 立即控制所有頁面
      })
  );
});

// 攔截網路請求
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  
  // 對於匯率 API，總是從網路獲取
  if (url.hostname === 'open.er-api.com') {
    event.respondWith(
      fetch(event.request)
        .catch(() => {
          console.log('[Service Worker] 匯率 API 離線，使用快取資料');
          // 如果網路失敗，應用會使用 localStorage 中的快取匯率
          return new Response(JSON.stringify({ 
            result: 'error', 
            error: 'offline' 
          }), {
            headers: { 'Content-Type': 'application/json' }
          });
        })
    );
    return;
  }
  
  // 對於 Chart.js CDN，使用快取優先策略
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('chart.js')) {
    event.respondWith(
      caches.match(event.request)
        .then(response => {
          if (response) {
            console.log('[Service Worker] Chart.js 從快取載入');
            return response;
          }
          
          // 如果沒有快取，從網路獲取並快取
          return fetch(event.request).then(fetchResponse => {
            return caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, fetchResponse.clone());
              console.log('[Service Worker] Chart.js 已快取');
              return fetchResponse;
            });
          });
        })
    );
    return;
  }
  
  // 其他請求使用 Cache First 策略
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        // 如果快取中有，直接返回
        if (response) {
          return response;
        }
        
        // 否則從網路獲取
        return fetch(event.request)
          .then(response => {
            // 檢查是否為有效回應
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // 複製回應（因為回應只能用一次）
            const responseToCache = response.clone();
            
            // 動態加入快取
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });
            
            return response;
          })
          .catch(error => {
            console.log('[Service Worker] 網路錯誤:', error);
            
            // 如果是導航請求（載入頁面），返回離線頁面
            if (event.request.mode === 'navigate') {
              return caches.match('/index.html');
            }
            
            throw error;
          });
      })
  );
});

// 背景同步（可選）
self.addEventListener('sync', event => {
  if (event.tag === 'sync-records') {
    console.log('[Service Worker] 背景同步記錄');
    // 未來可以實作雲端同步功能
  }
});

// 推播通知（可選）
self.addEventListener('push', event => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-72.png',
      vibrate: [200, 100, 200],
      data: {
        dateOfArrival: Date.now(),
        primaryKey: 1
      }
    };
    
    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// 通知點擊
self.addEventListener('notificationclick', event => {
  console.log('[Service Worker] 通知被點擊');
  event.notification.close();
  
  event.waitUntil(
    clients.openWindow('/')
  );
});

// 訊息處理（與主應用溝通）
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'GET_VERSION') {
    event.ports[0].postMessage({ version: CACHE_NAME });
  }
});

console.log('[Service Worker] 已載入');

