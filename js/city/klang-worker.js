// Voxel City – Hintergrund-Faden für den Klang: berechnet Geräusche und Musik, damit das Bild nicht ruckelt.
import { baue, rate, SR } from './klang.js';
import { baueTeil } from './musik.js';
self.onmessage = (e) => {
  const q = e.data;
  try {
    if (q.typ === 'klang') { const x = baue(q.id, q.nr); self.postMessage({ typ: 'klang', id: q.id, nr: q.nr, x, sr: rate(q.id) }, [x.buffer]); }
    else { const t = baueTeil(q.lage, q.teil); self.postMessage({ typ: 'teil', nr: q.nr, l: t.l, r: t.r, sr: SR }, [t.l.buffer, t.r.buffer]); }
  } catch (f) { self.postMessage({ typ: 'fehler', id: q.id, nr: q.nr, text: String(f && f.message) }); }
};
