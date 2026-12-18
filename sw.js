/* Офлайн-режим: все файлы игры сохраняются на телефоне */
const CACHE = 'chess-wall-v13';
const FILES = ['./', './index.html', './manifest.webmanifest', './css/style.css',
  './js/chess.js', './js/ai.js', './js/data.js', './js/puzzles-gen.js', './js/avatar.js', './js/board.js', './js/app.js',
  './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(resp => {
    const copy = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return resp;
  })));
});
