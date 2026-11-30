// Papierpanzer-Grafik: Stimmungen je Karte (Himmel, Bergketten in Ebenen, Licht), Wolken-Sprites, Leucht-Effekte.
// Eigener Look: Abendlicht + ausgeschnittene Papier-Ebenen mit leuchtenden Kanten.

// sky: oben, Mitte, Horizont · sun: Farbe der Sonne/des Monds · mtn: ferne → nahe Bergkette · rim: Leuchtkante des Geländes
export const MOODS = {
  meadow:   { sky: ['#1b2350', '#4c3f86', '#ffae7a'], sun: '#ffd9a0', mtn: ['#7a64a8', '#54468a', '#352f66'], rim: '#a6ff8c' },
  peaks:    { sky: ['#0d1834', '#2c4a80', '#a9cdef'], sun: '#f2f8ff', mtn: ['#6d84b0', '#4a5f8c', '#2e3e66'], rim: '#e8f6ff', moon: true },
  twin:     { sky: ['#2a1640', '#7a3b6e', '#ffa66e'], sun: '#ffd2a0', mtn: ['#9a5486', '#6a3a68', '#42264a'], rim: '#b4ff7a' },
  canyon:   { sky: ['#2b1530', '#8e3c3c', '#ffb75e'], sun: '#ffe0a0', mtn: ['#a8543e', '#783636', '#4a222c'], rim: '#ffb066' },
  islands:  { sky: ['#0b2546', '#1f6a8c', '#86e6dc'], sun: '#fff1c0', mtn: ['#3a8a9c', '#256478', '#164458'], rim: '#ffe79a' },
  skyisles: { sky: ['#13224e', '#4060aa', '#b0d8ff'], sun: '#fff4d6', mtn: ['#6a88c4', '#4a66a0', '#2e4676'], rim: '#a8ff8a' },
  moon:     { sky: ['#04050d', '#121732', '#2e3866'], sun: '#eef0ff', mtn: ['#353b62', '#262b4c', '#181c36'], rim: '#d8dcff', moon: true },
  steps:    { sky: ['#1c2448', '#4c5c98', '#f2bca2'], sun: '#ffe2c4', mtn: ['#6e78ae', '#4c568a', '#30385e'], rim: '#a2ff86' },
  dunes:    { sky: ['#2a1a3a', '#8c4c5c', '#ffc27c'], sun: '#fff0b8', mtn: ['#c07462', '#8a4e5e', '#583250'], rim: '#ffe08a' },
  volcano:  { sky: ['#140707', '#4c1414', '#ff6c2c'], sun: '#ffb070', mtn: ['#6a2420', '#481816', '#2a0e0e'], rim: '#ff8a3c' },
  glacier:  { sky: ['#0d1a36', '#2a4e82', '#c4e8ff'], sun: '#ffffff', mtn: ['#7a9ac6', '#5878a8', '#38547e'], rim: '#dff4ff', moon: true },
  mesa:     { sky: ['#26122a', '#7c3242', '#ff9c5c'], sun: '#ffd8a0', mtn: ['#aa5444', '#7a3836', '#4a2028'], rim: '#ff9a62' },
  city:     { sky: ['#0e1328', '#2a2f62', '#ff8ab4'], sun: '#ffd6ea', mtn: ['#464c86', '#30356a', '#1e2248'], rim: '#9ad8ff', city: true },
};

export const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const p = hexRgb(a), q = hexRgb(b); return '#' + p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const rgba = (h, a) => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };

export function moodOf(map) {
  const m = MOODS[map.theme || map.id] || MOODS[map.id];
  if (m) return m;
  const s = map.skyD || ['#1c2740', '#2a2f3e'];
  return { sky: [s[0], mix(s[1], '#7a5aa0', 0.4), mix(map.sky ? map.sky[0] : '#ffb07a', '#ffb07a', 0.4)], sun: '#ffe2b0', mtn: [mix(s[1], '#9a8ac0', 0.5), mix(s[1], '#6a5a90', 0.4), mix(s[0], '#3a3060', 0.4)], rim: map.top || '#a6ff8c' };
}

// ruhiges 1D-Rauschen (für Bergketten)
function hash(n) { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vnoise(seed, u) { const i = Math.floor(u), f = u - i, s = f * f * (3 - 2 * f); return hash(seed * 7919 + i) * (1 - s) + hash(seed * 7919 + i + 1) * s; }
export function ridge(seed, u, sharp, oct = 4) { let v = 0, a = 1, f = 1, n = 0; for (let o = 0; o < oct; o++) { let q = vnoise(seed + o * 31, u * f); if (sharp) q = 1 - Math.abs(q * 2 - 1); v += q * a; n += a; a *= 0.5; f *= 2.1; } return v / n; }

// Himmel als Bild (hängt nicht von der Kamera ab): Verlauf, Sonne/Mond mit Glanz, Sterne
export function makeSky(mood, w, h, horizonY, dpr, seed, opts = {}) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const g = x.createLinearGradient(0, 0, 0, horizonY + 40);
  g.addColorStop(0, mood.sky[0]); g.addColorStop(0.55, mood.sky[1]); g.addColorStop(1, mood.sky[2]);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  // Sterne oben
  const nStars = mood.moon ? 110 : 55;
  for (let k = 0; k < nStars; k++) { const sx = hash(seed + k * 3) * w, sy = hash(seed + k * 3 + 1) * horizonY * 0.75, a = (1 - sy / (horizonY * 0.75)) * (0.35 + 0.6 * hash(seed + k * 3 + 2)); x.fillStyle = `rgba(255,255,255,${a * (opts.cloudy ? 0.3 : 1)})`; const r = hash(k + 99) < 0.12 ? 1.6 : 0.9; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.fill(); }
  // Sonne/Mond
  const sx = w * 0.78, sy = mood.moon ? horizonY * 0.32 : horizonY * 0.72, sr = mood.moon ? 26 : 38;
  const halo = x.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 9);
  halo.addColorStop(0, rgba(mood.sun, opts.cloudy ? 0.25 : 0.55)); halo.addColorStop(0.25, rgba(mood.sun, opts.cloudy ? 0.1 : 0.2)); halo.addColorStop(1, rgba(mood.sun, 0));
  x.fillStyle = halo; x.fillRect(0, 0, w, h);
  if (!opts.cloudy) {
    x.fillStyle = mood.sun; x.beginPath(); x.arc(sx, sy, sr, 0, Math.PI * 2); x.fill();
    if (mood.moon) { x.fillStyle = 'rgba(120,130,170,.22)'; [[-8, -6, 6], [9, 4, 4.5], [-2, 11, 3.5], [10, -10, 3]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(sx + dx, sy + dy, r, 0, Math.PI * 2); x.fill(); }); }
    else { x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(sx, sy, sr * 0.62, 0, Math.PI * 2); x.fill(); }
  }
  // Horizont-Glühen
  const hg = x.createLinearGradient(0, horizonY - 160, 0, horizonY + 60);
  hg.addColorStop(0, rgba(mood.sky[2], 0)); hg.addColorStop(0.75, rgba(mood.sky[2], 0.45)); hg.addColorStop(1, rgba(mood.sky[2], 0));
  x.fillStyle = hg; x.fillRect(0, horizonY - 160, w, 220);
  return c;
}

// weiche Wolke als Bild: unten vom Horizont angeleuchtet, oben im Schatten
export function cloudSprite(mood, seed, dark) {
  const W = 320, H = 90, c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
  const x = c.getContext('2d'); x.scale(2, 2);
  const lit = mix(mood.sky[2], '#ffffff', 0.3), sh = mix(mood.sky[1], mood.sky[0], 0.15);
  for (let k = 0; k < 16; k++) {
    const rx = 26 + hash(seed + k + 9) * 44, bx = rx + 4 + hash(seed + k) * (W - 2 * rx - 8), by = 46 + (hash(seed + k + 50) - 0.5) * 18, ry = rx * 0.32;
    x.save(); x.translate(bx, by); x.scale(1, ry / rx);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(mix(sh, lit, 0.35), dark ? 0.3 : 0.26)); g.addColorStop(0.6, rgba(mix(sh, lit, 0.5), 0.12)); g.addColorStop(1, rgba(lit, 0));
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
  }
  // vom Horizont angeleuchtete Unterkante
  x.globalCompositeOperation = 'source-atop';
  const lg = x.createLinearGradient(0, 35, 0, 70); lg.addColorStop(0, rgba(lit, 0)); lg.addColorStop(1, rgba(lit, 0.6));
  x.fillStyle = lg; x.fillRect(0, 0, W, H);
  return c;
}

// drei Bergketten mit Parallaxe (weiter weg = langsamer), Dunst dazwischen, Lichtkante oben
export function drawMountains(x, mood, camX, VW, TH, horizonY, seed) {
  const L = [{ f: 0.12, y: horizonY - 40, a: 170, sc: 1 / 300, sharp: true, o: 4 }, { f: 0.28, y: horizonY + 20, a: 130, sc: 1 / 260, sharp: true, o: 3 }, { f: 0.5, y: horizonY + 90, a: 100, sc: 1 / 220, sharp: false, o: 2 }];
  L.forEach((l, k) => {
    const off = camX * (1 - l.f), col = mood.mtn[k];
    // Dunst-Schleier vor der Kette dahinter
    const hz = x.createLinearGradient(0, l.y - l.a, 0, l.y + 80); hz.addColorStop(0, rgba(mood.sky[2], 0)); hz.addColorStop(1, rgba(mood.sky[2], 0.18 - k * 0.04));
    x.fillStyle = hz; x.fillRect(camX - 20, l.y - l.a, VW + 40, 200);
    x.beginPath(); x.moveTo(camX - 20, TH + 40);
    const pts = [];
    for (let sx = -20; sx <= VW + 20; sx += 6) { const u = (sx + camX - off) * l.sc + seed * 0.37 + k * 13.1; const y = l.y - ridge(seed + k * 101, u, l.sharp, l.o) * l.a * (k === 0 ? 1.25 : 1); pts.push([camX + sx, y]); x.lineTo(camX + sx, y); }
    x.lineTo(camX + VW + 20, TH + 40); x.closePath();
    const g = x.createLinearGradient(0, l.y - l.a, 0, l.y + 160); g.addColorStop(0, mix(col, mood.sky[2], 0.12 - k * 0.04)); g.addColorStop(1, mix(mix(col, mood.sky[0], 0.4), '#000000', k * 0.12));
    x.fillStyle = g; x.fill();
    // Lichtkante
    x.strokeStyle = rgba(mix(mood.sky[2], '#ffffff', 0.3), 0.35 - k * 0.08); x.lineWidth = 1.4; x.beginPath(); pts.forEach(([px, py], j) => (j ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke();
    if (mood.city && k === 2) {   // leuchtende Fenster in der Stadt-Silhouette
      x.fillStyle = 'rgba(255,214,140,.5)';
      for (let j = 2; j < pts.length - 2; j += 3) { const [px, py] = pts[j]; const n = hash(seed + Math.floor((px - off) / 18)); if (n < 0.45) continue; for (let r = 0; r < 4; r++) if (hash(j * 13 + r) > 0.5) x.fillRect(px - 2, py + 10 + r * 12, 3, 4); }
    }
  });
}

// Vignette + Farbton (Bildschirm-Koordinaten)
let vigC = null, vigK = '';
export function drawVignette(x, ox, oy, w, h, mood) {
  const k = `${w}|${h}|${mood.sky[0]}`;
  if (k !== vigK) {
    vigK = k; vigC = document.createElement('canvas'); vigC.width = Math.ceil(w / 2); vigC.height = Math.ceil(h / 2);
    const v = vigC.getContext('2d'), cw = vigC.width, ch = vigC.height;
    const g = v.createRadialGradient(cw / 2, ch * 0.45, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(mix(mood.sky[0], '#000000', 0.5), 0.42));
    v.fillStyle = g; v.fillRect(0, 0, cw, ch);
  }
  x.drawImage(vigC, ox, oy, w, h);
}
