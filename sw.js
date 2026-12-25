const scope = self.registration.scope;
const cachePrefix = 'jmd-spending-dashboard:' + scope + ':';
const cacheName = cachePrefix + 'v25-dashboard-polish';

const appFiles = [
  './',
  './index.html',
  './trends.html',
  './vendor/chart.umd.min.js',
  './limits.html',
  './report.html',
  './recurring.html',
  './bills.html',
  './bills.css',
  './bills.js',
  './debts.html',
  './savings.html',
  './settings.html',
  './more.html',
  './paydays.html',
  './pay-cycle.js',
  './pay-cycle-settings.js',
  './paydays.js',
  './goals.css',
  './goals.js',
  './mobile.css',
  './navigation.js',
  './quick-expense.js',
  './appearance.js',
  './currency-settings.js',
  './budget-backup.js',
  './planning-overview.js',
  './spending-insight.js',
  './chart-currency.js',
  './chart-currency.css',
  './copy-budget.js',
  './expense-filters.js',
  './limit-summary.js',
  './report-export.js'
].map(function (file) {
  return new URL(file, scope).href;
});

const appUrls = new Set(appFiles);

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(cacheName);
    const freshRequests = appFiles.map(file => new Request(file, { cache: 'reload' }));

    await cache.addAll(freshRequests);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const names = await caches.keys();
    const oldCaches = names.filter(function (name) {
      return name.startsWith(cachePrefix) && name !== cacheName;
    });

    await Promise.all(oldCaches.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  const url = new URL(request.url);
  url.search = '';

  if (request.method !== 'GET' || !appUrls.has(url.href)) {
    return;
  }

  event.respondWith((async function () {
    const cache = await caches.open(cacheName);

    try {
      const response = await fetch(request);

      if (response.ok) {
        await cache.put(url.href, response.clone());
      }

      return response;
    } catch {
      return (await cache.match(url.href)) ?? Response.error();
    }
  })());
});
