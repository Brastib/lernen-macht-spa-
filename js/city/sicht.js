// Voxel City – 3D-Ansicht (WebGL2): Regionen aus je 4 × 4 Chunks in einem Puffer (wenige Zeichenaufrufe), Schattenkarte, Innenansicht mit
// weggeschnittenem Dach, alles Bewegliche als Würfel-Instanzen. Ablauf je Bild: Schatten → Szene in einen HDR-Puffer → Leuchten → fertiges Bild.
// Die Shader stehen in shader.js, Farben von Himmel, Licht und Wind in wetter.js.
import { MAT, M } from './material.js';
import { P, BLOCK, G0, von, bis, mod, hash, slotVon } from './raster.js';
import { ARTEN, TIEF } from './bauplan.js';
import { hoehe } from './welt.js';
import { Wetterbild } from './wetter.js';
import * as G from './shader.js';
import { Szene } from './szene.js';
const REG = 128;
// ---------- Matrizen (spaltenweise) ----------
export const mul = (a, b, o = new Float32Array(16)) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
const persp = (f, as, n, fa) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); };
const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const blick = (e, z, up) => { const f = norm([e[0] - z[0], e[1] - z[1], e[2] - z[2]]), s = norm(kreuz(up, f)), u = kreuz(f, s); return new Float32Array([s[0], u[0], f[0], 0, s[1], u[1], f[1], 0, s[2], u[2], f[2], 0, -dot(s, e), -dot(u, e), -dot(f, e), 1]); };

// Drei Klassen von Geräten. gras/teil = Zahl der Halme und Wetterteilchen, msaa = Kantenglättung der Grafikkarte (sonst im letzten Schritt), stufen = Verkleinerungen fürs Leuchten
const GERAETE = {
  handy: { dpr: 1.5, sch: 1024, rad: 5, lod: 3.2, fig: 90, takt: 3, gras: 1500, teil: 0.5, msaa: 0, stufen: 3 },
  ipad: { dpr: 1.75, sch: 1536, rad: 7, lod: 4.5, fig: 160, takt: 2, gras: 2600, teil: 0.8, msaa: 4, stufen: 4 },
  pc: { dpr: 2, sch: 2048, rad: 9, lod: 6, fig: 260, takt: 1, gras: 4500, teil: 1.3, msaa: 4, stufen: 4 },
};
const STUFEN = [[1, true], [0.86, true], [0.74, true], [0.74, false], [0.62, false], [0.52, false]];   // Schärfe, schöne Effekte

export class Sicht {
  constructor(cv, { stufe = 'ipad' } = {}) {
    this.cv = cv; this.st = { ...(GERAETE[stufe] || GERAETE.ipad) }; this.klasse = stufe; this.gut = true; this.wetter = new Wetterbild();
    const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('kein WebGL2');
    this.skala = 1; this.wahl('auto'); this.reg = new Map(); this.info = { draws: 0, quads: 0 }; this.kam = { x: 16, z: 16, d: 95, yaw: 0.72, pitch: 0.86 }; this.cut = null; this.bild = 0; this.zeit = 0; this.kx = []; this.partikel = []; this.start();
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  start() {
    const gl = this.gl; this.P = { vox: this.prog(G.VS_VOX, G.FS_VOX), voxT: this.prog(G.VS_VOX, G.FS_TIEFE(true)), box: this.prog(G.VS_BOX, G.FS_BOX), boxT: this.prog(G.VS_BOX, G.FS_TIEFE(false)), gras: this.prog(G.VS_GRAS, G.FS_GRAS), him: this.prog(G.VS_VOLL, G.FS_HIM), teil: this.prog(G.VS_TEIL, G.FS_TEIL), klein: this.prog(G.VS_VOLL, G.FS_KLEIN), gross: this.prog(G.VS_VOLL, G.FS_GROSS), fertig: this.prog(G.VS_VOLL, G.FS_FERTIG) };
    const pal = new Float32Array(96 * 4); MAT.forEach((m, i) => { if (m) pal.set([...m.c.map((v) => Math.pow(v, 2.1)), m.art], i * 4); }); for (const Q of [this.P.vox, this.P.voxT]) { gl.useProgram(Q.p); gl.uniform4fv(Q.u.uPal, pal); }
    this.format = this.hdr();
    const ra = new Uint8Array(128 * 128).map((_, i) => hash(i & 127, i >> 7, 71) * 256); this.rausch = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.rausch); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, ra); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
    this.halme = { n: 0, d: new Float32Array(this.st.gras * 4), vb: gl.createBuffer(), vao: gl.createVertexArray(), x: 1e9, z: 0, t: 0 };
    gl.bindVertexArray(this.halme.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.halme.vb); gl.bufferData(gl.ARRAY_BUFFER, this.halme.d.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null);
    this.ib = gl.createBuffer(); this.ibN = 0; this.index(60000); this.leer = gl.createVertexArray();
    // Würfel für Instanzen: Ursprung in der Mitte unten
    const w = []; for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, e = [[0, 0], [1, 0], [1, 1], [0, 1]], q = s ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of q) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s; p[u] = e[i][0]; p[v] = e[i][1]; n[a] = s ? 1 : -1; w.push(p[0] - 0.5, p[1], p[2] - 0.5, ...n); } }
    this.wb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.wb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(w), gl.STATIC_DRAW);
    this.startSzene(this.klasse); this.blend = this.instanz(1500); this.luft = this.instanz(700);
    const n = this.st.sch; this.schT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.schT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.schT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.SM = new Float32Array(16);
  }
  hdr() {   // bestes Farbformat, in das dieses Gerät wirklich zeichnen kann: 11 Bit, sonst 16 Bit, sonst normale 8 Bit
    const gl = this.gl; gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); const f = gl.createFramebuffer(); let gut = [gl.RGBA8, true];
    for (const q of [gl.R11F_G11F_B10F, gl.RGBA16F]) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, q, 4, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.deleteTexture(t); if (ok) { gut = [q, false]; break; } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); while (gl.getError()); return { f: gut[0], ldr: gut[1] };
  }
  flaechen() {   // Zeichenflächen in Bildgröße (neu), wenn sich Größe oder Schärfe ändert
    const gl = this.gl, w = this.cv.width, h = this.cv.height; if (this.F && this.F.w === w && this.F.h === h) return this.F;
    if (this.F) { for (const t of [this.F.farbe, ...this.F.st]) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); } for (const b of this.F.rb) gl.deleteRenderbuffer(b); if (this.F.ms) gl.deleteFramebuffer(this.F.ms); }
    const flaeche = (a, b) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, this.format.f, a, b); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w: a, h: b }; };
    const F = this.F = { w, h, farbe: flaeche(w, h), st: [], rb: [], ms: null }, n = Math.min(this.st.msaa, gl.getInternalformatParameter(gl.RENDERBUFFER, this.format.f, gl.SAMPLES)[0] || 0);
    const rb = (art, punkt) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, art, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, art, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, punkt, gl.RENDERBUFFER, b); F.rb.push(b); };
    if (n) { F.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms); rb(this.format.f, gl.COLOR_ATTACHMENT0); } else gl.bindFramebuffer(gl.FRAMEBUFFER, F.farbe.f); rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    for (let i = 0, a = w >> 2, b = h >> 2; i < this.st.stufen && a > 3 && b > 3; i++, a >>= 1, b >>= 1) F.st.push(flaeche(a, b)); return F;
  }
  index(q) { if (q <= this.ibN) return; const gl = this.gl, a = new Uint32Array(q * 6); for (let i = 0; i < q; i++) a.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); this.ibN = q; gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); }
  instanz(max) {
    const gl = this.gl, I = { n: 0, max, d: new Float32Array(max * 12), vb: gl.createBuffer(), vao: gl.createVertexArray() }; gl.bindVertexArray(I.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.wb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, I.vb); gl.bufferData(gl.ARRAY_BUFFER, I.d.byteLength, gl.DYNAMIC_DRAW); let o = 0; for (const [l, s] of [[2, 3], [3, 3], [4, 2], [5, 4]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(l, 1); o += s * 4; } gl.bindVertexArray(null); return I;
  }
  box(I, x, y, z, sx, sy, sz, ry, rx, c, a = 1) { if (I.n >= I.max) return; const d = I.d; let o = I.n++ * 12; d[o++] = x; d[o++] = y; d[o++] = z; d[o++] = sx; d[o++] = sy; d[o++] = sz; d[o++] = ry; d[o++] = rx; d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o] = a; }
  // ---------- Regionen ----------
  netz(c, v) {
    const rx = Math.floor(c.cx / 4), rz = Math.floor(c.cz / 4), k = rx + ':' + rz; let r = this.reg.get(k); if (!r) { if (!v) return; r = { rx, rz, t: new Map(), n: 0, vb: null, vao: null, neu: true }; this.reg.set(k, r); } if (v && v.length) r.t.set(c.k, v); else r.t.delete(c.k); r.neu = true;
  }
  regionen() {
    const gl = this.gl, k = this.kam; let frei = 2; const l = [...this.reg.values()].filter((r) => r.neu).sort((a, b) => Math.hypot(a.rx * REG + 64 - k.x, a.rz * REG + 64 - k.z) - Math.hypot(b.rx * REG + 64 - k.x, b.rz * REG + 64 - k.z));
    for (const r of l) {
      if (!frei--) break; r.neu = false; let n = 0; for (const v of r.t.values()) n += v.length; if (!n) { if (r.vb) { gl.deleteBuffer(r.vb); gl.deleteVertexArray(r.vao); } this.reg.delete(r.rx + ':' + r.rz); continue; }
      this.index(Math.ceil(n / 32)); if (!r.vb) { r.vb = gl.createBuffer(); r.vao = gl.createVertexArray(); }
      gl.bindVertexArray(r.vao); gl.bindBuffer(gl.ARRAY_BUFFER, r.vb); if (n > (r.cap || 0) || n < r.cap / 3) { r.cap = Math.ceil(n * 1.2 / 32) * 32; gl.bufferData(gl.ARRAY_BUFFER, r.cap, gl.DYNAMIC_DRAW); } let o = 0; for (const v of r.t.values()) { gl.bufferSubData(gl.ARRAY_BUFFER, o, v); o += v.length; }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_BYTE, 8, 0); gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 8, 4); gl.bindVertexArray(null); r.n = n / 32;
    }
  }
  sichtbar(r, m) {   // Region gegen den Bildausschnitt prüfen
    const x0 = r.rx * REG, z0 = r.rz * REG; const c = [0, 0, 0, 0, 0]; for (let i = 0; i < 8; i++) { const x = x0 + (i & 1) * REG, y = (i >> 2) * 90, z = z0 + (i >> 1 & 1) * REG, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], W = m[3] * x + m[7] * y + m[11] * z + m[15]; if (X < -W) c[0]++; if (X > W) c[1]++; if (Y < -W) c[2]++; if (Y > W) c[3]++; if (W < 0) c[4]++; } return !c.some((q) => q === 8);
  }
  // ---------- Kamera ----------
  matrizen() {
    const k = this.kam, as = this.cv.width / Math.max(1, this.cv.height), cp = Math.cos(k.pitch), sp = Math.sin(k.pitch); this.dir = [Math.sin(k.yaw) * cp, sp, Math.cos(k.yaw) * cp]; const ty = k.y || G0 + 2; this.eye = [k.x + this.dir[0] * k.d, ty + this.dir[1] * k.d, k.z + this.dir[2] * k.d];
    const fov = as < 1 ? 0.95 : 0.72; this.V = blick(this.eye, [k.x, ty, k.z], [0, 1, 0]); this.PM = persp(fov, as, Math.max(0.5, k.d * 0.02), 1100); this.VP = mul(this.PM, this.V); this.inv = inverse(this.VP);
  }
  strahl(px, py) { const r = this.cv.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = 1 - (py - r.top) / r.height * 2, q = (z) => { const m = this.inv, v = [0, 1, 2, 3].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]); return [v[0] / v[3], v[1] / v[3], v[2] / v[3]]; }, a = q(-1), b = q(1); return { o: a, d: norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) }; }
  boden(px, py, y = G0) { const s = this.strahl(px, py); if (s.d[1] > -0.02) return null; const t = (y - s.o[1]) / s.d[1]; return [s.o[0] + s.d[0] * t, s.o[2] + s.d[2] * t]; }
  punkt(x, y, z) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * this.cv.clientWidth, (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * this.cv.clientHeight]; }
  groesse() { const c = this.cv, d = Math.min(window.devicePixelRatio || 1, this.st.dpr) * this.skala, w = Math.max(1, Math.round(c.clientWidth * d)), h = Math.max(1, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  // Tempo halten: wird das Bild zu langsam, erst weniger Schärfe, dann einfachere Effekte. Bringt das nichts (etwa Stromsparmodus mit festen 30 Bildern), geht es zurück.
  wahl(art) { this.art = art; this.stufe_ = art === 'sparsam' ? 3 : 0; this.R = { vor: 0, prueft: false, leer: 0, ruhe: 0, gutZeit: 0, start: this.stufe_ }; this.setzeStufe(); }
  setzeStufe() { [this.skala, this.gut] = STUFEN[this.stufe_]; }
  regle(ms) {   // alle 2 Sekunden mit der mittleren Bilddauer
    const R = this.R, unten = this.art === 'schoen' ? 2 : STUFEN.length - 1; if (R.ruhe > 0) { R.ruhe--; return; }
    if (R.prueft) { R.prueft = false; if (ms > R.vor * 0.94) { if (++R.leer >= 2) { this.stufe_ = R.start; this.setzeStufe(); R.leer = 0; R.ruhe = 60; return; } } else R.leer = 0; }
    if (ms > 23 && this.stufe_ < unten) { if (!R.leer) R.start = this.stufe_; R.vor = ms; R.prueft = true; R.gutZeit = 0; this.stufe_++; this.setzeStufe(); } else if (ms < 17.6 && this.stufe_ > (this.art === 'sparsam' ? 3 : 0) && ++R.gutZeit > 8) { R.gutZeit = -12; this.stufe_--; this.setzeStufe(); }
  }
  // ---------- Licht ----------
  setLicht(Pg, Z) {
    const gl = this.gl, u = Pg.u, L = this.L, W = this.wetter, x = Z.S.wx, R = this.st.rad * 32 * L.sicht, v = (k, ...a) => { if (u[k]) gl['uniform' + a.length + 'f'](u[k], ...a); };
    v('uSun', ...L.s); v('uSunC', ...L.sc); v('uSkyC', ...L.sky); v('uBodC', ...L.bod); v('uFogC', ...L.fog); v('uZen', ...L.zen); v('uFog', this.kam.d + R * 0.35, this.kam.d + R * 0.98); v('uEye', ...this.eye); v('uNacht', L.n); v('uStadt', von(Z.S.r), bis(Z.S.r)); v('uZeit', this.zeit % 3600); v('uGut', this.gut ? (this.st.msaa ? 2 : 1) : 0); if (u.uRa) gl.uniform1i(u.uRa, 2); v('uLdr', this.format.ldr ? 1 : 0);
    v('uWet', x.nass * (1 - x.decke), x.regen, x.decke, L.dunst); v('uWolke', W.zug[0], W.zug[1], L.wolkenschatten); this.setWind(Pg); if (u.uGras) gl.uniform3fv(u.uGras, L.gras);
    if (u.uSM) { gl.uniform1i(u.uSch, 0); gl.uniformMatrix4fv(u.uSM, false, this.SM); } if (u.uLiN) { gl.uniform1i(u.uLiN, this.feuerN); if (this.feuerN) gl.uniform4fv(u.uLi, this.feuer); }
  }
  setWind(Pg) { const W = this.wetter, u = Pg.u.uWind; if (u) this.gl.uniform4f(u, W.richtung[0] * W.staerke, W.richtung[1] * W.staerke, W.weg, W.staerke); }
  setCut(Pg) { const gl = this.gl, u = Pg.u, c = this.cut; if (!c) { gl.uniform2f(u.uCutY, 0, -1); return; } const sx = this.dir[0] > 0 ? 1 : -1, sz = this.dir[2] > 0 ? 1 : -1; gl.uniform4f(u.uCut, c.x0, c.z0, c.x0 + 16, c.z0 + 16); gl.uniform4f(u.uCutW, sx > 0 ? c.w[1] : c.w[0], sz > 0 ? c.w[3] : c.w[2], sx, sz); gl.uniform2f(u.uCutY, G0 + c.f * 4, G0 + c.f * 4 + 3); }
  ausgeblendet(x, y, z) { const c = this.cut; if (!c || x < c.x0 || z < c.z0 || x >= c.x0 + 16 || z >= c.z0 + 16) return false; if (y >= G0 + c.f * 4 + 3) return true; const sx = this.dir[0] > 0 ? 1 : -1, sz = this.dir[2] > 0 ? 1 : -1; return y > G0 + c.f * 4 && ((x - (sx > 0 ? c.w[1] : c.w[0])) * sx >= 0 || (z - (sz > 0 ? c.w[3] : c.w[2])) * sz >= 0); }

  wiese(Z, welt) {   // Halme nur nahe der Kamera; neu verteilt, wenn sie sich weit genug bewegt hat oder sich die Stadt geändert haben kann
    const H = this.halme, k = this.kam, R = H.r = Math.min(46, 20 + k.d * 0.42); if (!this.gut || k.d > 95 || this.cut) { H.n = 0; H.x = 1e9; return; }
    if (Math.hypot(k.x - H.x, k.z - H.z) < 5 && this.zeit - H.t < 2.5) return; H.x = k.x; H.z = k.z; H.t = this.zeit; H.n = 0; const max = this.st.gras, dicht = Math.min(0.9, max / (R * R * 3.14) * 1.5), a = von(Z.S.r), b = bis(Z.S.r);
    for (let z = Math.floor(k.z - R); z < k.z + R && H.n < max; z++) for (let x = Math.floor(k.x - R); x < k.x + R && H.n < max; x++) {
      const q = hash(x, z, 31); if (q > dicht || (x - k.x) ** 2 + (z - k.z) ** 2 > R * R) continue; const y = x >= a && x < b && z >= a && z < b ? G0 : hoehe(x, z, Z.S.r); if (y < G0 || welt.get(x, y - 1, z) !== M.gras || welt.get(x, y, z)) continue; H.d.set([x + 0.2 + hash(x, z, 32) * 0.6, y, z + 0.2 + hash(x, z, 33) * 0.6, hash(x, z, 34)], H.n++ * 4);
    }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, H.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, H.d.subarray(0, H.n * 4));
  }
  luftig(Z) {
    const I = this.luft, W = this.wetter, S = Z.S, k = this.kam, t = this.zeit, w = W.staerke, ry = Math.atan2(W.richtung[0], W.richtung[1]); I.n = 0; this.feuerN = 0; this.feuer = this.feuer || new Float32Array(16);
    for (const key in S.haeuser) {
      const b = S.haeuser[key], s = slotVon(key); if (Math.abs(s.x0 + 8 - k.x) + Math.abs(s.z0 + 8 - k.z) > 210) continue;
      if (b.feuer > 0 && this.feuerN < 4) this.feuer.set([s.x0 + 8, G0 + ARTEN[b.art].st * 4 + 3, s.z0 + 8, (5 + 8 * b.feuer) * (0.85 + 0.15 * Math.sin(t * 13 + b.id) * Math.sin(t * 7.3))], this.feuerN++ * 4);
      const f = FAHNEN[b.art]; if (!f || b.ph !== 8 || b.zust <= 0 || (this.cut && this.cut.id === b.id)) continue; const x = s.x0 + 3.5, z = s.pz ? s.z0 + 12.5 : s.z0 + 3.5, y = G0 + ARTEN[b.art].st * 4 + 1; this.box(I, x, y, z, 0.18, 5.4, 0.18, 0, 0, GRAU);
      // Fahne aus fünf Stücken: bei Flaute hängt sie, bei Sturm steht sie und flattert
      let px = x, pz = z, py = y + 3.7; const heb = Math.min(1, w * 1.5); for (let i = 0; i < 5; i++) { const a = ry + Math.sin(W.weg * 2.6 - i * 1.1 + b.id) * (0.22 + 0.3 * (1 - heb)), l = 0.25 + 0.42 * heb, dx = Math.sin(a), dz = Math.cos(a); this.box(I, px + dx * l / 2, py - (1 - heb) * 0.28 * (i + 1) + Math.sin(W.weg * 3 - i) * 0.07, pz + dz * l / 2, 0.09, 1.5, l + 0.05, a, 0, f[i % f.length]); px += dx * l; pz += dz * l; }
    }
    if (this.L.n < 0.4 && S.wx.regen < 0.2 && S.wx.schnee < 0.2 && w < 0.75) for (let v = 0; v < 2; v++) {   // zwei Vogelschwärme ziehen Kreise über der Stadt
      const g = t * 0.16 + v * 3, mx = Math.sin(t * 0.021 + v * 2) * 60, mz = Math.cos(t * 0.017 + v) * 60; for (let i = 0; i < 7; i++) { const a = g - i * 0.045 - (i & 1) * 0.02, r = 44 + v * 14 + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 1.6, x = mx + Math.sin(a) * r, z = mz + Math.cos(a) * r, y = G0 + 42 + v * 9 + Math.sin(t + i) * 1.2, d = a + Math.PI / 2, f = Math.sin(t * 9 + i * 1.7) * (Math.sin(t * 0.7 + i) > -0.3 ? 0.55 : 0.1), c = v ? WEISS : SCHW; this.box(I, x, y, z, 0.35, 0.3, 1.1, d, 0, c); for (const e of [-1, 1]) this.box(I, x + Math.cos(d) * e * 0.6, y + 0.12 + f * 0.5, z - Math.sin(d) * e * 0.6, 1, 0.1, 0.55, d, 0, c); }
    }
    if (W.bolzen) for (const [p, q, d] of W.bolzen.l) { const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...v), g = 0.5 * d + 0.15; this.box(I, (p[0] + q[0]) / 2 - v[0] / 2, p[1], (p[2] + q[2]) / 2 - v[2] / 2, g, l, g, Math.atan2(v[0], v[2]), Math.acos(v[1] / l), [0.86, 0.92, 1], 2); }
    const gl = this.gl; if (I.n) { gl.bindBuffer(gl.ARRAY_BUFFER, I.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.d.subarray(0, I.n * 12)); }
  }
  teilchen(Z) {   // Regen, Spritzer, Schnee, Blätter und Blüten
    const gl = this.gl, u = this.P.teil.u, x = Z.S.wx, W = this.wetter, L = this.L, k = this.kam, q = this.st.teil * (this.gut ? 1 : 0.5), d = Math.min(120, 30 + k.d * 0.75), f = Math.min(1, L.blatt * 0.35 + (W.staerke > 0.5 ? (W.staerke - 0.5) * 1.6 : 0)) * Math.min(1, W.staerke * 2.2) * (1 - x.regen); if (this.cut || (x.regen < 0.02 && x.schnee < 0.02 && f < 0.03)) return;
    gl.useProgram(this.P.teil.p); gl.uniformMatrix4fv(u.uVP, false, this.VP); gl.uniform3f(u.uM, k.x + this.dir[0] * k.d * 0.3, G0, k.z + this.dir[2] * k.d * 0.3); gl.uniform3fv(u.uEye, this.eye); this.setWind(this.P.teil); gl.uniform2f(u.uWeg, W.wx, W.wz); gl.uniform1f(u.uZeit, this.zeit % 3600); gl.uniform1f(u.uLdr, this.format.ldr ? 1 : 0); gl.uniform1f(u.uBlatt, L.jahr); gl.bindVertexArray(this.leer); gl.disable(gl.CULL_FACE);
    const hell = L.sky.map((v, i) => v * 0.95 + L.sc[i] * 0.22 + 0.02), los = (art, n, breit, hoch, c, s) => { if (n < 1) return; gl.uniform1i(u.uArt, art); gl.uniform2f(u.uBox, breit, hoch); gl.uniform3fv(u.uHell, c); gl.uniform1f(u.uK, s); gl.drawArrays(gl.TRIANGLES, 0, Math.floor(n) * 6); this.info.draws++; };
    if (x.regen > 0.02) { los(0, 2200 * q * x.regen, d, d * 0.75, hell.map((v) => v * 1.25), Math.min(1, x.regen * 1.3)); if (k.d < 120) los(3, 420 * q * x.regen, Math.min(70, d), 1, hell, 1); }
    if (x.schnee > 0.02) los(1, 2600 * q * x.schnee, d, d * 0.7, hell.map((v) => v * 1.15), 0.9); if (f >= 0.03) los(2, 260 * q * f, Math.min(80, d), 20, hell.map((v, i) => v + L.sc[i] * 0.5), 1); gl.enable(gl.CULL_FACE);
  }
  // ---------- Bild ----------
  male(Z, welt, koerper, dt, ui = {}) {
    const gl = this.gl, W = this.wetter; this.bild++; this.zeit += dt; this.groesse(); this.matrizen(); W.schritt(Z, dt, this.kam); this.L = W.licht(Z); this.regionen(); this.sammle(Z, welt, koerper, ui); this.luftig(Z); this.wiese(Z, welt); this.info.draws = 0; this.info.quads = 0; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const regs = [...this.reg.values()].filter((r) => r.n), boxen = (Pg) => { gl.useProgram(Pg.p); for (const I of [this.statisch, this.fest, this.luft]) if (I.n) { gl.bindVertexArray(I.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, I.n); this.info.draws++; } };
    // Schatten: ein Ausschnitt um den Blickpunkt, auf ganze Texel gerastet (sonst flimmert es)
    if (this.bild % this.st.takt === 1 || this.st.takt === 1 || this.cut !== this.altCut) {
      this.altCut = this.cut; const R = Math.min(150, 26 + this.kam.d * 0.85), n = this.st.sch, k = this.kam, s = this.L.s, u = 2 * R / n; let V = blick([s[0] * 200, s[1] * 200, s[2] * 200], [0, 0, 0], [0, 1, 0]); const lx = V[0] * k.x + V[4] * G0 + V[8] * k.z, ly = V[1] * k.x + V[5] * G0 + V[9] * k.z, lz = V[2] * k.x + V[6] * G0 + V[10] * k.z; V[12] = -Math.round(lx / u) * u; V[13] = -Math.round(ly / u) * u; V[14] = -lz - 200; this.SM = mul(ortho(R, 20, 420), V);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, n, n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); const Pg = this.P.voxT; gl.useProgram(Pg.p); gl.uniformMatrix4fv(Pg.u.uVP, false, this.SM); this.setCut(Pg); this.setWind(Pg);
      for (const r of regs) if (this.sichtbar(r, this.SM)) { gl.uniform3f(Pg.u.uO, r.rx * REG, 0, r.rz * REG); gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, r.n * 6, gl.UNSIGNED_INT, 0); this.info.draws++; } gl.useProgram(this.P.boxT.p); gl.uniformMatrix4fv(this.P.boxT.u.uVP, false, this.SM); boxen(this.P.boxT); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    const F = this.flaechen(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms || F.farbe.f); gl.viewport(0, 0, F.w, F.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.schT);
    const V = this.P.vox, L = this.L; gl.useProgram(V.p); gl.uniformMatrix4fv(V.u.uVP, false, this.VP); this.setLicht(V, Z); this.setCut(V); gl.uniform1f(V.u.uFein, 1); gl.uniform4f(V.u.uAn, L.an, 0, 1, L.bluete); gl.uniform4fv(V.u.uLaub, L.laub); if (this.cut) gl.disable(gl.CULL_FACE);
    for (const r of regs.sort((a, b) => (a.rx - b.rx) * -Math.sign(this.dir[0]) + (a.rz - b.rz) * -Math.sign(this.dir[2]))) if (this.sichtbar(r, this.VP)) { gl.uniform3f(V.u.uO, r.rx * REG, 0, r.rz * REG); gl.bindVertexArray(r.vao); gl.drawElements(gl.TRIANGLES, r.n * 6, gl.UNSIGNED_INT, 0); this.info.draws++; this.info.quads += r.n; } gl.disable(gl.CULL_FACE);
    const X = this.P.box; gl.useProgram(X.p); gl.uniformMatrix4fv(X.u.uVP, false, this.VP); this.setLicht(X, Z); const c = this.cut; if (c) gl.uniform4f(X.u.uWet, 0, 0, 0, 0); gl.uniform4f(X.u.uRaum, ...(c ? [c.x0, c.z0, c.x0 + 16, c.z0 + 16] : [1, 1, 0, 0])); gl.uniform1f(X.u.uBlend, 0); boxen(X);
    if (this.halme.n) { const Q = this.P.gras, H = this.halme; gl.useProgram(Q.p); gl.uniformMatrix4fv(Q.u.uVP, false, this.VP); this.setLicht(Q, Z); gl.uniform4f(Q.u.uM, this.kam.x, 0, this.kam.z, H.r); gl.uniform1f(Q.u.uHoch, 1 - 0.75 * Z.S.wx.decke); gl.uniform1f(Q.u.uBlume, L.blumen); gl.bindVertexArray(H.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, H.n); this.info.draws++; } gl.enable(gl.CULL_FACE);
    const H = this.P.him.u; gl.useProgram(this.P.him.p); gl.depthFunc(gl.LEQUAL); gl.uniformMatrix4fv(H.uInv, false, this.inv); for (const [k, v] of [['uFogC', L.fog], ['uZen', L.zen], ['uSun', L.s], ['uSunC', L.sc], ['uSonne', L.sonne]]) gl.uniform3fv(H[k], v); gl.uniform4f(H.uHim, L.n, L.w, L.bogen, L.flackern); gl.uniform1f(H.uZeit, this.zeit % 3600); gl.uniform1i(H.uRa, 2); gl.uniform2f(H.uZug, ...W.zug); gl.uniform1f(H.uLdr, this.format.ldr ? 1 : 0); gl.bindVertexArray(this.leer); gl.drawArrays(gl.TRIANGLES, 0, 3); this.info.draws++;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (this.blend.n) { gl.useProgram(X.p); gl.uniform1f(X.u.uBlend, 1); gl.bindVertexArray(this.blend.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.blend.n); this.info.draws++; }
    this.teilchen(Z); gl.depthMask(true); gl.disable(gl.BLEND); this.nachher(F); gl.bindVertexArray(null);
  }
  nachher(F) {   // Leuchten und Bildschirmfarben
    const gl = this.gl, L = this.L, ldr = this.format.ldr ? 1 : 0; if (F.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.farbe.f); gl.blitFramebuffer(0, 0, F.w, F.h, 0, 0, F.w, F.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.leer); const lauf = (P, von_, nach, fn) => { gl.bindFramebuffer(gl.FRAMEBUFFER, nach ? nach.f : null); gl.viewport(0, 0, nach ? nach.w : F.w, nach ? nach.h : F.h); gl.useProgram(P.p); gl.bindTexture(gl.TEXTURE_2D, von_.t); gl.uniform1i(P.u.uT, 0); gl.uniform1f(P.u.uLdr, ldr); gl.uniform2f(P.u.uPx, 1 / von_.w, 1 / von_.h); fn(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); this.info.draws++; };
    const st = this.gut ? F.st : []; st.forEach((z, i) => lauf(this.P.klein, i ? st[i - 1] : F.farbe, z, (u) => { gl.uniform1f(u.uAb, i ? 0 : 1); gl.uniform1f(u.uHell, L.hell); }));
    if (!ldr) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = st.length - 1; i > 0; i--) lauf(this.P.gross, st[i], st[i - 1], (u) => gl.uniform1f(u.uK, 0.75)); gl.disable(gl.BLEND); }
    if (st.length) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st[0].t); gl.activeTexture(gl.TEXTURE0); }
    lauf(this.P.fertig, F.farbe, null, (u) => { gl.uniform1i(u.uG, 1); gl.uniform4f(u.uFarb, L.hell, st.length ? 0.3 + 0.25 * L.n : 0, L.n, 1.1 - 0.12 * L.w); gl.uniform1f(u.uKante, !F.ms && this.gut ? 1 : 0); });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
  }
  ende() { const e = this.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
}
Object.assign(Sicht.prototype, Szene);   // Figuren, Fahrzeuge, Möbel und alles je Bild: szene.js, figuren.js, ausstattung.js
const c3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const SCHW = c3('#22252c'), GRAU = c3('#6d7683'), WEISS = c3('#f4f4f2');
const FAHNEN = { schule: [c3('#2f62c4'), WEISS], feuer: [c3('#d8362f'), WEISS], klinik: [WEISS, c3('#d8362f')], buero: [c3('#34a05b'), c3('#f0b429')] };
function inverse(m) { const o = new Float32Array(16), a = Array.from(m), b = []; b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6]; b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
  o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; }
export { TIEF, BLOCK, mod };
