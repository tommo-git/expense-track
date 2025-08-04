const CACHE_NAME = 'expenses-app-v4-new-design-' + Date.now();
const STATIC_CACHE_URLS = [
  '/',
  '/manifest.json',
  'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_CACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - implement cache strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle API requests - never cache auth endpoints
  if (url.pathname.startsWith('/api/')) {
    // Never cache authentication endpoints
    if (url.pathname.includes('/auth/')) {
      event.respondWith(fetch(request));
      return;
    }
    
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Store successful API responses in cache for offline access
          if (response.ok && request.method === 'GET') {
            const responseClone = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => cache.put(request, responseClone));
          }
          return response;
        })
        .catch(() => {
          // Return cached response if network fails
          return caches.match(request);
        })
    );
    return;
  }

  // Handle image uploads - store in IndexedDB for offline sync
  if (url.pathname === '/api/receipts' && request.method === 'POST') {
    event.respondWith(
      fetch(request)
        .catch(() => {
          // Store in IndexedDB for background sync
          return storeOfflineReceipt(request);
        })
    );
    return;
  }

  // Handle static assets with cache-first strategy
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        
        return fetch(request)
          .then((response) => {
            // Cache successful responses
            if (response.ok) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME)
                .then((cache) => cache.put(request, responseClone));
            }
            return response;
          });
      })
  );
});

// Background sync for offline receipts
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-receipts') {
    event.waitUntil(syncOfflineReceipts());
  }
});

// Store receipt data for offline sync
async function storeOfflineReceipt(request) {
  try {
    const formData = await request.formData();
    const receiptData = {
      id: Date.now().toString(),
      image: formData.get('image'),
      timestamp: Date.now(),
      synced: false
    };

    // Store in IndexedDB
    const db = await openDB();
    const transaction = db.transaction(['offline_receipts'], 'readwrite');
    const store = transaction.objectStore('offline_receipts');
    await store.add(receiptData);

    // Register background sync
    if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
      await self.registration.sync.register('sync-receipts');
    }

    return new Response(JSON.stringify({ 
      id: receiptData.id, 
      status: 'offline',
      message: 'Receipt saved offline, will sync when online' 
    }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to store offline receipt' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// Sync offline receipts when back online
async function syncOfflineReceipts() {
  try {
    const db = await openDB();
    const transaction = db.transaction(['offline_receipts'], 'readonly');
    const store = transaction.objectStore('offline_receipts');
    const unsynced = await store.getAll();

    for (const receipt of unsynced) {
      if (!receipt.synced) {
        try {
          const formData = new FormData();
          formData.append('image', receipt.image);

          const response = await fetch('/api/receipts', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });

          if (response.ok) {
            // Mark as synced
            const updateTransaction = db.transaction(['offline_receipts'], 'readwrite');
            const updateStore = updateTransaction.objectStore('offline_receipts');
            receipt.synced = true;
            await updateStore.put(receipt);
          }
        } catch (error) {
          console.error('Failed to sync receipt:', error);
        }
      }
    }
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

// IndexedDB helper
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ReceiptTracker', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('offline_receipts')) {
        const store = db.createObjectStore('offline_receipts', { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp');
        store.createIndex('synced', 'synced');
      }
    };
  });
}
