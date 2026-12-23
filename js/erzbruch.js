// Erzbomber – Voxel-Bruch (ab 7.2): Rohbomben brechen echte Würfel aus Häusern und Dingen.
// Die getroffenen Flächen werden aus dem Stadt-Puffer genommen (auf Größe null gesetzt) und als Würfelraster mit Loch in einen
// eigenen Puffer neu gebaut. Alles entsteht aus den Originalbytes plus den Treffern – heile() stellt den Zustand exakt wieder her.
const U = 0.25, HAUS = /^(f_h|b_|shop|wachhaus)/;
const hsh = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };

export function createBruch({ CITY, gl, attribs, schatten }) {
  const teile = new Map();   // Teil → { orig, treffer: [[x,y,z,r]], neu: Uint8Array }
  let vao = null, vbo = null, n = 0;

  const lies = (t) => { const b = new Uint8Array(t.n * 16); gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.getBufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); return b; };
  const schreib = (t, b) => { gl.bindBuffer(gl.ARRAY_BUFFER, CITY.st.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, t.o * 16, b); };

  function laden() {   // alle neu gebauten Flächen in einen Puffer
    let len = 0; for (const q of teile.values()) len += q.neu.length; n = len / 16;
    if (!vao) { vao = gl.createVertexArray(); vbo = gl.createBuffer(); }
    const all = new Uint8Array(len); let o = 0; for (const q of teile.values()) { all.set(q.neu, o); o += q.neu.length; }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, all, gl.DYNAMIC_DRAW); attribs(); gl.bindVertexArray(null); schatten();
  }

  // Ein Teil komplett aus Original + Treffern neu aufbauen
  function baue(t, q, weg) {
    const b = q.orig.slice(), D = new DataView(b.buffer), haus = HAUS.test(t.k), aus = [], boden = CITY.G + 0.12;
    const loch = (c) => {   // wie tief ist die Zelle um c herausgebrochen? 0 = heil
      if (c[1] < boden) return 0; const i = Math.floor(c[0] / U), j = Math.floor(c[1] / U), k = Math.floor(c[2] / U); let m = 0;
      for (const [x, y, z, r] of q.treffer) if (Math.hypot(c[0] - x, c[1] - y, c[2] - z) < r * (0.72 + 0.5 * hsh(i, j, k))) m++;
      return m ? U * Math.min(4, m + (hsh(k, i, j) > 0.5 ? 1 : 0) + (hsh(j, k, i) > 0.8 ? 1 : 0)) : 0;
    };
    for (let v = 0; v + 5 < t.n; v += 6) {
      const P = []; for (let j = 0; j < 6; j++) { const o = (v + j) * 16; P.push([D.getInt16(o, true) / 64, D.getInt16(o + 2, true) / 64, D.getInt16(o + 4, true) / 64]); }
      const lo = [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i])));
      const al = b[v * 16 + 15], fenster = al >= 10 && al < 250, gross = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) > 2.6;
      let nah = 1e9, ruf = false; for (const [x, y, z, r] of q.treffer) { const d = Math.hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]), Math.max(lo[2] - z, 0, z - hi[2])); if (d < nah) nah = d; if (d < r * 1.25) ruf = true; }
      // Scheiben springen, Fassaden werden rußig
      if (fenster && nah < 4) for (let j = 0; j < 6; j++) { const o = (v + j) * 16; b[o + 12] = 24; b[o + 13] = 28; b[o + 14] = 36; b[o + 15] = 255; }
      else if (haus && !gross && nah < 2.6 && hsh(lo[0], lo[1], lo[2]) < 0.6) for (let j = 0; j < 6; j++) { const o = (v + j) * 16, f = 0.5 + 0.15 * nah; b[o + 12] *= f; b[o + 13] *= f; b[o + 14] *= f; }
      if (!ruf) continue;
      const na = [0, 1, 2].find((i) => hi[i] - lo[i] < 0.001); if (na === undefined) continue;   // nur achsparallele Flächen
      const a = (na + 1) % 3, c = (na + 2) % 3, ebene = lo[na], da = hi[a] - lo[a], dc = hi[c] - lo[c]; if (da < 0.001 || dc < 0.001) continue;
      const tpl = P.map((p) => [p[a] > lo[a] + da / 2 ? 1 : 0, p[c] > lo[c] + dc / 2 ? 1 : 0]), F = {};
      tpl.forEach(([s, u], j) => { F[s + '' + u] = b.subarray((v + j) * 16, (v + j) * 16 + 16); });
      if (!F['00'] || !F['10'] || !F['01'] || !F['11']) continue;
      const nb = (D.getInt8(v * 16 + 8 + na) >= 0 ? 1 : -1);
      // Bereich der Fläche, der betroffen sein kann
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
      for (const T of q.treffer) { const R = T[3] * 1.25; if (Math.abs(T[na] - ebene) > R) continue; a0 = Math.min(a0, T[a] - R); a1 = Math.max(a1, T[a] + R); c0 = Math.min(c0, T[c] - R); c1 = Math.max(c1, T[c] + R); }
      a0 = Math.max(lo[a], Math.floor(a0 / U) * U); a1 = Math.min(hi[a], Math.ceil(a1 / U) * U); c0 = Math.max(lo[c], Math.floor(c0 / U) * U); c1 = Math.min(hi[c], Math.ceil(c1 / U) * U);
      if (a1 <= a0 || c1 <= c0) continue;
      const mitte = (x, y) => { const m = [0, 0, 0]; m[na] = ebene - nb * U / 2; m[a] = (Math.floor(x / U) + 0.5) * U; m[c] = (Math.floor(y / U) + 0.5) * U; return m; };
      const stuecke = [], waende = []; let offen = false;
      for (let y = c0; y < c1 - 0.001;) {
        const y1 = Math.min(c1, (Math.floor(y / U + 0.001) + 1) * U); let start = null;
        for (let x = a0; x < a1 - 0.001;) {
          const x1 = Math.min(a1, (Math.floor(x / U + 0.001) + 1) * U), m = mitte((x + x1) / 2, (y + y1) / 2), tief = loch(m);
          if (!tief) { if (start === null) start = x; } else {
            offen = true; if (start !== null) { stuecke.push([start, x, y, y1]); start = null; }
            if (weg && weg.length < 260 && !q.weg.has(m.join())) { const F0 = F['00']; weg.push([m[0], m[1], m[2], F0[12] / 255, F0[13] / 255, F0[14] / 255]); }
            q.weg.add(m.join());
            if (haus) waende.push([x, x1, y, y1, tief, m]);
          }
          x = x1;
        }
        if (start !== null) stuecke.push([start, a1, y, y1]); y = y1;
      }
      if (!offen) continue;
      if (a0 > lo[a]) stuecke.push([lo[a], a0, lo[c], hi[c]]);
      if (a1 < hi[a]) stuecke.push([a1, hi[a], lo[c], hi[c]]);
      if (c0 > lo[c]) stuecke.push([a0, a1, lo[c], c0]);
      if (c1 < hi[c]) stuecke.push([a0, a1, c1, hi[c]]);
      for (const [x0, x1, y0, y1] of stuecke) for (let j = 0; j < 6; j++) {   // heil gebliebene Teile der Fläche, Farben wie vorher
        const [s, u] = tpl[j], x = s ? x1 : x0, y = u ? y1 : y0, sa = (x - lo[a]) / da, sc = (y - lo[c]) / dc, e = F[s + '' + u].slice(), E = new DataView(e.buffer);
        E.setInt16(a * 2, Math.round(x * 64), true); E.setInt16(c * 2, Math.round(y * 64), true); E.setInt16(na * 2, Math.round(ebene * 64), true);
        for (let k = 12; k < 15; k++) e[k] = (F['00'][k] * (1 - sa) + F['10'][k] * sa) * (1 - sc) + (F['01'][k] * (1 - sa) + F['11'][k] * sa) * sc;
        aus.push(e);
      }
      for (const [x0, x1, y0, y1, tief, m] of waende) {   // Bruchkanten: Grund und Seiten des Lochs
        const o = F['00'], h = 0.75 + 0.45 * hsh(m[0], m[1], m[2]), ziegel = hsh(m[2], m[0], m[1]) > 0.45 ? [132, 74, 56] : [112, 106, 100];
        const farbe = (f) => [0, 1, 2].map((k) => Math.min(255, (ziegel[k] * 0.7 + o[12 + k] * 0.3) * f * h));
        const quad = (pts, nAchse, nVor, col) => { for (const i of [0, 1, 2, 0, 2, 3]) { const e = new Uint8Array(16), E = new DataView(e.buffer); for (let k = 0; k < 3; k++) E.setInt16(k * 2, Math.round(pts[i][k] * 64), true); E.setInt8(8 + nAchse, 127 * nVor); e[11] = o[11]; e[12] = col[0]; e[13] = col[1]; e[14] = col[2]; e[15] = 255; aus.push(e); } };
        const pt = (x, y, t) => { const p = [0, 0, 0]; p[a] = x; p[c] = y; p[na] = ebene - nb * t; return p; };
        quad([pt(x0, y0, tief), pt(x1, y0, tief), pt(x1, y1, tief), pt(x0, y1, tief)], na, nb, farbe(0.62));
        const nachbar = (dx, dy) => { const k = m.slice(); k[a] += dx * U; k[c] += dy * U; return loch(k); };
        for (const [dx, dy, p0, p1, achse, vor, f] of [[-1, 0, [x0, y0], [x0, y1], a, 1, 0.82], [1, 0, [x1, y0], [x1, y1], a, -1, 0.82], [0, -1, [x0, y0], [x1, y0], c, 1, 0.95], [0, 1, [x0, y1], [x1, y1], c, -1, 0.72]]) {
          const t = nachbar(dx, dy); if (t < tief) quad([pt(...p0, t), pt(...p1, t), pt(...p1, tief), pt(...p0, tief)], achse, vor, farbe(f));
        }
      }
      b.fill(0, v * 16, (v + 6) * 16);   // Originalfläche ausblenden (Größe null)
    }
    q.neu = new Uint8Array(aus.length * 16); aus.forEach((e, i) => q.neu.set(e, i * 16)); schreib(t, b);
  }

  // Ein Knall bei (x, y, z). Gibt die betroffenen Teile und die herausgebrochenen Würfel zurück.
  function schlag(x, y, z, r, filter) {
    const getroffen = [], weg = [];
    for (const t of CITY.teile || []) {
      if (!t.k || !t.n || !filter(t)) continue; const f = t.f;
      if (Math.hypot(Math.max(f.x0 - x, 0, x - f.x1), Math.max(f.z0 - z, 0, z - f.z1)) > 3.5) continue;
      let q = teile.get(t); if (!q) q = { orig: lies(t), treffer: [], neu: new Uint8Array(0), weg: new Set() };
      q.treffer.push([x, y, z, r]); if (q.treffer.length > 12) q.treffer.shift();
      baue(t, q, weg); teile.set(t, q); getroffen.push(t);
    }
    if (getroffen.length) laden();
    return { getroffen, weg };
  }
  function heile(t) { const q = teile.get(t); if (!q) return; schreib(t, q.orig); teile.delete(t); laden(); }
  function vergiss() { teile.clear(); n = 0; }   // Stadt wurde neu gebaut
  function zeichne() { if (n) { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, n); } }
  return { schlag, heile, vergiss, zeichne, teile, ecken: () => n };
}
