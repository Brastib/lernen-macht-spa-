// Voxel-Engine – Hintergrund-Faden: vernetzt Chunks, damit das Bild beim Bauen und Bewegen nicht ruckelt.
import { vernetze, vergroebere } from './netz.js';
self.onmessage = (e) => {
  const { id, p, lod, ox, oy, oz } = e.data, t = performance.now();
  const v = lod ? vernetze(vergroebere(p), 16, 2, ox, oy, oz) : vernetze(p, 32, 1, ox, oy, oz);
  self.postMessage({ id, v, p, ms: performance.now() - t }, [v.buffer, p.buffer]);
};
