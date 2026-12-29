// Offline-Speicher für die App selbst (nicht für deine Scans, die liegen in IndexedDB).
// Bei jeder neuen Version VERSION erhöhen.
const VERSION = 'v763';
const CACHE = 'lernapp-' + VERSION;
const CSHARP = 'lernapp-csharp-3';   // hochzählen, wenn vendor/csharp neu gebaut wird. Unveränderte Teile werden übernommen (csharpUebernehmen)
const CDN_KEEP = ['/npm/@huggingface/transformers@4.3.2/', '/npm/onnxruntime-web@'];
const FILES = [
  './',
  './index.html',
  './panzer.html',
  './panzer.css',
  './js/net.js',
  './js/tankstory.js',
  './js/tankrogue.js', './js/rogcards.js', './js/rogueguest.js',
  './js/netguest.js',
  './js/online.js', './js/ice.js', './js/mirror.js', './js/zentrale.js', './zentrale.css',
  './vendor/peerjs.min.js',
  './style.css',
  './design.css',
  './ordnung.css',
  './app.css',
  './vendor/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2',
  './img/spiele/erzbomber.webp', './img/spiele/panzer.webp', './img/spiele/grubenfest.webp', './img/spiele/kruemelreich.webp', './img/spiele/chessforge.webp', './img/spiele/voxelcity.webp',
  './js/avatare.js', './js/festnetz.js', './js/festhost.js', './js/festgast.js', './fest.css',
  './js/katalog.js', './js/spiele.js', './js/spieler.js', './js/tankfx.js',
  './manifest.webmanifest',
  './js/app.js',
  './js/db.js',
  './js/scanner.js',
  './js/editor.js',
  './js/sheetsplit.js',
  './js/fcalc.js',
  './js/scicalc.js',
  './scicalc.css',
  './js/paper.js',
  './js/pen.js',
  './js/ui.js',
  './js/scan.js',
  './js/serial.js',
  './serial.css',
  './js/reader.js',
  './js/tools.js',
  './js/cards.js', './js/erzfahndung.js', './js/erzbruch.js', './js/chemdeck.js', './js/chemcourse.js', './js/course.js', './js/coursekit.js', './js/courses.js', './js/deutschcourse.js', './js/stildeck.js', './js/fehler.js', './js/wortjagd.js', './js/groesse.js', './js/notenwurf.js', './js/erzbomber.js', './js/erzbomben.js', './js/erzicons.js', './js/erzstadt.js', './js/erzgespraech.js', './js/erztag.js', './js/erzbetrieb.js', './js/erzsturz.js', './js/erzgras.js', './js/erzalltag.js', './js/erzbasis.js', './js/erztiere.js', './js/erzbaustelle.js', './js/erzled.js', './js/erzkampagne.js', './js/erzprestige.js', './js/erzziele.js', './js/erzdev.js', './js/erzwinter.js', './js/erzraeumen.js', './js/erzgeschenk.js', './js/erzspieler.js', './js/erzmusik.js', './js/erzklatsch.js', './js/erzdemo.js', './js/erzverhalten.js', './js/erzbahn.js', './js/erzbahnkarte.js', './js/geraet.js', './js/info.js', './js/joel.js', './js/grubenfest.js', './joel.html', './vendor/three-r128.min.js', './vendor/pixelify-sans-latin-500-normal.woff2', './vendor/pixelify-sans-latin-700-normal.woff2', './js/erzberge.js', './js/erzstrassen.js', './vendor/fonts/jersey-15-latin-400-normal.woff2', './js/keks.js', './js/ftool.js', './js/duo1.js', './js/duo2.js', './js/tinte.js', './js/koop.js', './js/duo4.js', './js/duo5.js', './js/duo6.js', './js/duo3.js', './js/wortliste.js', './js/mathcourse.js', './js/relicourse.js', './js/physcourse.js', './js/engcourse.js', './js/checkin.js', './js/chemcourse2.js', './js/chemcourse3.js', './js/chemsvg.js',
  './js/city/aufzug.js', './js/city/ausstattung.js', './js/city/figuren.js', './js/city/szene.js', './js/city/bauplan.js', './js/city/bewohner.js', './js/city/dag.js', './js/city/geld.js', './js/city/klang-worker.js', './js/city/klang.js', './js/city/kommando.js', './js/city/material.js', './js/city/musik.js', './js/city/netz-worker.js', './js/city/netz.js', './js/city/planer.js', './js/city/planung.js', './js/city/raster.js', './js/city/regie.js', './js/city/shader.js', './js/city/sicht.js', './js/city/sim.js', './js/city/speicher.js', './js/city/spiel.js', './js/city/stadt.css', './js/city/ton.js', './js/city/verkehr.js', './js/city/welt.js', './js/city/wetter.js', './js/city/zusatzbau.js',
  './js/homework.js',
  './js/pdfio.js',
  './js/mathfn.js',
  './js/ocr.js',
  './js/code.js',
  './js/code-examples.js', './js/csharp.js', './js/csharp-worker.js', './js/dev/schule.js', './js/dev/stand.js', './js/dev/fehler.js', './js/dev/buch.js', './js/dev/spicker.js', './js/dev/aufgaben.js', './js/dev/kurs.json', './js/dev/wissen.js', './js/dev/gedaechtnis.js', './js/dev/planer.js', './js/dev/dna.js', './js/dev/denkfehler.json', './js/dev/verstehen.js', './js/dev/verstehen.json', './js/dev/speicher.js', './js/dev/fabrik.js', './js/dev/fabrik.json', './js/dev/diagnose.js', './js/dev/pruefung.json', './js/dev/dev.css', './js/dev/varianten.js', './js/dev/boss.js', './js/dev/pixel.js', './js/dev/roboter.js', './js/dev/roboterlevel.js', './js/dev/studio.js', './js/dev/studiolauf.js', './js/dev/bausteine.js', './js/dev/spielvorlagen.js', './js/dev/auftraege.js', './js/dev/labor.js', './js/dev/studio.css', './js/dev/cs/engine.cs', './js/dev/cs/roboter.cs',
  './js/reminders.js',
  './js/game.js',
  './js/play.js',
  './js/school.js',
  './js/grades.js',
  './js/vplan.js',
  './js/sphsync.js',
  './js/messages.js',
  './js/dash.js',
  './js/plotter.js',
  './js/backup.js',
  './js/chem.js', './js/alkname.js', './js/alkane.js', './js/vocabscan.js', './js/vocabparse.js',
  './js/lab.js', './js/plan.js', './js/speech.js', './js/calc2.js', './js/markcards.js', './js/organize.js', './js/plane.js', './js/planeworld.js', './js/games.js', './js/profiles.js', './js/gpaint.js', './js/arena.js', './js/weapons.js', './js/quiz.js', './js/stack.js', './js/chess.js', './js/chess3.js', './js/wall.js', './js/runner.js', './js/pgames.js', './js/sketch.js', './js/rtgames.js', './js/hsgames.js', './js/p4a.js', './js/tanks.js', './js/tankdata.js', './js/tankhub.js', './js/tankedit.js', './js/p4b.js', './js/p5.js', './js/p6a.js', './js/p6b.js', './js/p6c.js', './js/hub.js', './js/shipart.js', './js/p7a.js', './js/p7b.js', './js/p7c.js', './js/p7d.js', './js/p8.js', './js/p9.js', './js/gaps.js', './js/autocards.js', './js/localai.js', './js/visionai.js', './js/mathgen.js', './js/morework.js', './js/myhand.js', './js/bigboy.js', './js/bbdata.js', './js/bbnlu.js', './js/topics.js',
  './js/kit.js', './js/physik.js', './js/nav.js', './js/talk.js', './talk.css',
  './js/lang.js', './js/dict.js', './js/autocorrect.js', './dict.css',
  './vendor/fengari-web.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

// Neue C#-Laufzeit: Die Dateien tragen eine Prüfsumme im Namen. Was gleich heißt, ist gleich geblieben und muss nicht nochmal geladen werden (27 MB)
async function csharpUebernehmen() {
  const alt = (await caches.keys()).find((k) => k.startsWith('lernapp-csharp-') && k !== CSHARP); if (!alt) return; const a = await caches.open(alt), n = await caches.open(CSHARP);
  for (const r of await a.keys()) if (/\.[a-z0-9]{10}\.\w+$/.test(new URL(r.url).pathname) && !r.url.includes('LernCs.') && !(await n.match(r))) { const x = await a.match(r); if (x) { await n.put(r, x); await a.delete(r); } }
}
self.addEventListener('activate', (e) => {
  e.waitUntil(
    csharpUebernehmen().catch(() => {}).then(() => caches.keys())
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lernapp-') && k !== CACHE && k !== 'lernapp-cdn' && k !== 'lernapp-dict' && k !== 'lernapp-grubenfest' && k !== 'lernapp-chessforge' && k !== CSHARP).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Erst aus dem Speicher (schnell + offline), im Hintergrund aktualisieren.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Bild-KI-Bibliothek (feste Versionen vom CDN) einmal speichern, danach offline
  if (req.method === 'GET' && url.hostname === 'cdn.jsdelivr.net' && CDN_KEEP.some((p) => url.pathname.startsWith(p))) {
    e.respondWith(caches.open('lernapp-cdn').then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // C#: Console.ReadLine() wartet hier, bis auf der Seite etwas eingegeben wurde (js/csharp.js). Nach höchstens 10 s „noch nichts“, dann fragt der Worker neu.
  if (url.pathname.endsWith('/csharp-eingabe')) {
    e.respondWith(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cl) => new Promise((ok) => {
      const spaeter = () => ok(new Response(null, { status: 204 }));
      const t = setTimeout(spaeter, 10000);
      for (const c of cl) {
        const k = new MessageChannel();
        k.port1.onmessage = (m) => {
          clearTimeout(t);
          if (m.data.spaeter) spaeter();
          else ok(new Response(m.data.text, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Eingabe': '1' } }));
        };
        c.postMessage({ csEingabe: url.searchParams.get('id') }, [k.port2]);
      }
    })));
    return;
  }
  // C#-Umgebung (ca. 27 MB): einmal laden, bleibt über App-Updates erhalten
  if (url.pathname.includes('/vendor/csharp/')) {
    e.respondWith(caches.open(CSHARP).then(async (c) => {
      const hit = await c.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.status === 200) { try { await c.put(req.url, res.clone()); } catch (er) { /* Speicher voll: läuft trotzdem */ } }
      return res;
    }));
    return;
  }
  // Wörterbücher verwaltet js/lang.js selbst im Speicher 'lernapp-dict' (bleibt über Updates erhalten)
  if (url.pathname.includes('/dict/')) return;
  // Grubenfest (Ordner grubenfest/): eigener Speicher, bleibt über App-Updates erhalten.
  // Startseite: erst das Netz, offline aus dem Speicher. Alles andere: einmal laden, dann aus dem Speicher (JS und CSS tragen ihre Version in der Adresse).
  if (url.pathname.includes('/grubenfest/')) {
    e.respondWith(caches.open('lernapp-grubenfest').then(async (c) => {
      const seite = req.mode === 'navigate', key = seite ? new URL('./grubenfest/index.html', self.registration.scope).href : req.url;
      if (!seite) { const hit = await c.match(key); if (hit) return hit; }
      const res = await fetch(req, seite ? { cache: 'no-cache' } : {}).catch(() => null);
      if (res && res.status === 200) {
        if (!seite && url.search) for (const alt of await c.keys()) if (new URL(alt.url).pathname === url.pathname) await c.delete(alt);
        try { await c.put(key, res.clone()); } catch (er) { /* Speicher voll: läuft trotzdem */ }
        return res;
      }
      return (await c.match(key)) || res || new Response('Offline: Grubenfest einmal mit Internet öffnen.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }));
    return;
  }
  // Chessforge (Ordner chessforge/, eine Datei): eigener Speicher, bleibt über App-Updates erhalten. Erst das Netz, offline aus dem Speicher.
  if (url.pathname.includes('/chessforge/')) {
    e.respondWith(caches.open('lernapp-chessforge').then(async (c) => {
      const key = new URL('./chessforge/index.html', self.registration.scope).href;
      const res = await fetch(req, { cache: 'no-cache' }).catch(() => null);
      if (res && res.status === 200) { try { await c.put(key, res.clone()); } catch (er) { /* Speicher voll: läuft trotzdem */ } return res; }
      return (await c.match(key)) || res || new Response('Offline: Chessforge einmal mit Internet öffnen.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }));
    return;
  }
  // Erinnerung für den iPad-Kalender: die App legt die .ics-Datei in die Adresse, wir liefern sie als echte Kalenderdatei aus
  if (url.pathname.includes('/kalender/') && url.searchParams.get('d')) {
    try {
      const b = url.searchParams.get('d').replace(/-/g, '+').replace(/_/g, '/');
      const text = decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4))));
      e.respondWith(new Response(text, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="erinnerung.ics"' } }));
    } catch (er) { e.respondWith(new Response('Kalenderdatei kaputt', { status: 400 })); }
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req, { cache: 'no-cache' }).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (cached) { e.waitUntil(fresh); return cached; }
      const res = await fresh;
      if (res) return res;
      if (req.mode === 'navigate') return cache.match('./index.html');
      return new Response('Offline', { status: 503 });
    })
  );
});

// Tippen auf eine Mitteilung: App nach vorne holen
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
