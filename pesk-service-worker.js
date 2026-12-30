const PESK_CACHE = 'pesk-shell-v83-survey';
const PESK_ASSETS = [
  './landing.html',
  './pesk.html',
  './shared/firebase-config.js',
  './avatar-sprites.js',
  './avatar-extras.js?v=20261004grow1',
  './avatar-female.js',
  './pet-sprites.js',
  './quiz-bank.js?v=20261005map1',
  './math-types.js?v=20261223twin1',
  './rpg-monsters.js?v=20261009fail1',
  './shared/pesk-boss-quest.js?v=20261228late1',
  './shared/pesk-class-quest-ui.js?v=20261228noadv',
  './shared/pesk-writing-store.js?v=20261021sem1',
  './shared/writing-material.js?v=20261230wm2',
  './shared/practice-core.js?v=20261229pr1',
  './shared/pesk-practice.js?v=20261229pr1',
  './shared/memo-core.js?v=20261229mm1',
  './shared/pesk-memo.js?v=20261229mm1',
  './shared/pesk-quiz-store.js?v=20261228ex1',
  './shared/stock-list.js?v=20261116names',
  './shared/version.js?v=20261117a',
  './shared/error-report.js?v=20261117a',
  './shared/site-notice.js?v=20261117a',
  './shared/class-links.js?v=20261202links1',
  './shared/econ-guard.js?v=20261117a',
  './shared/usage-meter.js?v=20261117a',
  './shared/econ-core.js?v=20261207seat',
  './shared/pesk-econ-ui.js?v=20261207seat',
  './shared/pesk-seat-auction.js?v=20261207seat',
  './shared/pesk-learning-sync.js?v=20260918',
  './shared/peer-survey.js?v=20261230ps5',
  './shared/peer-survey-form.js?v=20261230ps5',
  './shared/pesk-combat.js?v=20261005arena1',
  './shared/pesk-boss-catalog.js?v=20261223pix1',
  './shared/todo-schedule.js?v=20261228noadv',
  './shared/literacy-core.js?v=20261117b',
  './shared/pesk-progression.js?v=20261228noadv',
  './shared/economy-ownership.js?v=20260930bank1',
  './shared/pesk-student-auth-free.js?v=20261001app1',
  './shared/student-auth-free-core.js?v=20260930free1',
  './boss-sprites.js',
  './pesk-manifest.json',
  './pesk-icon.svg',
  './pesk-icon-192.png',
  './pesk-icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PESK_CACHE)
      .then((cache) => cache.addAll(PESK_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('pesk-shell-') && key !== PESK_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async()=>{
    const cache = await caches.open(PESK_CACHE);
    try{
      const res = await fetch(req);
      // A 404/503 must never replace the last usable page or script.
      if(res.ok){
        const copy=res.clone();
        event.waitUntil(cache.put(req,copy).catch(()=>{}));
      }
      return res;
    }catch(error){
      const cached = await cache.match(req);
      if(cached) return cached;
      if(req.mode === 'navigate'){
        const page = url.pathname.replace(/\/$/,'');
        const shell = ['', '/index', '/index.html', '/landing', '/landing.html'].includes(page)
          ? './landing.html' : ['/pesk','/pesk.html'].includes(page) ? './pesk.html' : null;
        const fallback = shell && await cache.match(shell);
        if(fallback) return fallback;
        return new Response('<!doctype html><meta charset="utf-8"><p>인터넷 연결을 확인한 뒤 새로고침해주세요.</p>',{
          status:503,headers:{'Content-Type':'text/html; charset=utf-8'}
        });
      }
      // Returning HTML for a missing JS file breaks all login/event handlers.
      return Response.error();
    }
  })());
});
