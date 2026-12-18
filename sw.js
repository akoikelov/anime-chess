/* Офлайн-режим: все файлы игры сохраняются на телефоне */
const CACHE = 'chess-wall-v33';
const FILES = ['./', './index.html', './manifest.webmanifest', './css/style.css',
  './js/i18n-kg.js', './js/i18n.js', './js/chess.js', './js/ai.js', './js/data.js', './js/puzzles-gen.js', './js/avatar.js', './js/board.js', './js/vendor/three.min.js', './js/board3d.js', './js/anime-pieces.js', './js/dragon.js', './js/music.js', './js/app.js',
  './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Сначала сеть (чтобы сразу видеть обновления), без интернета — сохранённая копия
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(resp => {
    if (resp && resp.ok) { const copy = resp.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return resp;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
