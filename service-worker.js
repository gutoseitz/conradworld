const CACHE_NAME = "conradworld-shell-v17";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/main.js",
  "./js/kit.js",
  "./js/graphics.js",
  "./js/meadow.js",
  "./js/character.js",
  "./js/chooser.js",
  "./js/world.js",
  "./js/woodcutting.js",
  "./js/life.js",
  "./js/monsters.js",
  "./js/giants.js",
  "./js/night.js",
  "./js/fishing.js",
  "./js/survival.js",
  "./js/homes.js",
  "./js/items.js",
  "./js/quests.js",
  "./js/skills.js",
  "./js/advanced.js",
  "./js/wild.js",
  "./js/squad.js",
  "./js/team.js",
  "./js/gear.js",
  "./js/doll.js",
  "./js/bag.js",
  "./js/store.js",
  "./js/shortcuts.js",
  "./js/capsule.js",
  "./js/animals.js",
  "./js/player.js",
  "./js/building.js",
  "./js/vehicles.js",
  "./js/save.js",
  "./assets/icon.svg",
  "./assets/icon-180.png"
];
const CDN = "https://cdn.jsdelivr.net/npm/three@0.170.0/";
const LIBS = [
  CDN + "build/three.module.js",
  CDN + "examples/jsm/utils/BufferGeometryUtils.js",
  CDN + "examples/jsm/geometries/RoundedBoxGeometry.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
    await cache.addAll(APP_SHELL);
    await cache.addAll(LIBS).catch(console.warn); // permite jogar offline
  }));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
  )));
  self.clients.claim();
});
self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.url.startsWith(CDN)) {
    event.respondWith(caches.match(request.url).then(cached => cached || fetch(request)));
    return;
  }
  if (new URL(request.url).origin !== self.location.origin) return;
  // Rede primeiro: atualizações aparecem na hora; o cache só entra quando estiver offline.
  event.respondWith(fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request, { ignoreSearch: true })));
});
