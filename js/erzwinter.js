// Erzbomber – Winter in der Stadt (ab 6.18): Weihnachtsdeko, Schnee, der liegen bleibt, und das Silvester-Feuerwerk.
// Jahreszeit = echter Kalender (Deko 1.12.–6.1., Schnee Dezember bis Februar), Uhrzeit = Uhr im Spiel (js/erztag.js, Mitternacht bei p = 0,75).
// Zustand S.winter = { m: Schneehöhe 0…1, silv: Jahr des letzten Feuerwerks }. Modelle: tools/winter_voxel.py → img/erz/winter.bin.gz.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const MITTERNACHT = 0.75, TAG = 600, DAUER = 270;   // Sekunden Feuerwerk, wird zum Ende hin ruhiger

// ---------- Shader-Bausteine für Stadt und Insel ----------
export const GLSL_WINTER = `
uniform float uSn; uniform float uSnK; uniform float uSnA; uniform vec4 uSnI; uniform sampler2D uTr; uniform vec4 uFw[3]; uniform vec3 uFwC[3];
float sH(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float sN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1.,0.)),f.x),mix(sH(i+vec2(0.,1.)),sH(i+1.),f.x),f.y); }
uniform vec2 uStr;   // Größe der Spielfläche: daraus folgt, wo die Fahrbahn liegt (wie surf() in erzstrassen.js)
float fahrbahn(vec3 w,vec4 lr){ if(w.y>lr.w+.06||w.y<lr.w-.2) return 0.; vec2 e=max(-w.xz,w.xz-uStr); float m=max(e.x,e.y); return m>=0.&&((e.x>3.&&e.x<11.&&e.y<54.5)||(e.y>3.&&e.y<11.&&e.x<54.5)||(m>48.5&&m<54.5))?1.:0.; }
float schnee(vec3 w,vec3 n,vec4 lr){ if(uSn*uSnK<.01) return 0.; float up=smoothstep(.55,.85,n.y); if(n.y<.5&&n.y>-.5&&w.y<lr.w+.17&&w.y>lr.w-.12) up=.94; if(up<=0.) return 0.; vec2 g=(floor(w.xz*4.+.01)+.5)*.25; float q=sN(g*.45)*.62+sN(g*1.4+19.)*.3+sH(g*4.)*.08;   // zusammenhängende Flecken statt Würfelrauschen
 float k=smoothstep(0.,.12,uSn*uSnK*1.3-q*.85); if(w.y<lr.w+.32){ float t=smoothstep(.5,.72,texture(uTr,(w.xz-lr.xy)*lr.z).r); k*=1.-t*.9; } return up*k*(1.-.2*fahrbahn(w,lr)); }   // auf der Fahrbahn dünner: Markierungen schimmern durch
vec2 tritt(vec3 w,vec4 lr){ if(uSn<.05||w.y>lr.w+.32) return vec2(0.); float t=texture(uTr,(w.xz-lr.xy)*lr.z).r; return vec2(max(smoothstep(.05,.36,t)*(1.-smoothstep(.55,.75,t)),fahrbahn(w,lr)*(.5+.45*sN(w.xz*1.3))),smoothstep(.955,.985,t)); }   // x: festgetretener Schnee, y: Salz
float schneeAuto(vec3 p,vec3 n){ if(n.y<.6||uSn*uSnK<.01||(abs(p.x)<uSnI.x&&p.y<uSnI.y&&p.z>uSnI.z&&p.z<uSnI.w)) return 0.; vec2 g=(floor(p.xz*16.+.01)+.5)/16.; float q=sN(g*1.5+uSnA*7.3)*.78+sH(floor(p.xz*16.+.01))*.12; return step(0.,min(1.,uSn*1.5)*uSnK-q); }   // Autos: Muster hängt am Wagen, nicht an der Straße. Eine zusammenhängende Decke, die beim Fahren von den Rändern her schwindet
vec3 feuerlicht(vec3 w,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uFw[i].xyz-w; float l=length(d); s+=uFwC[i]*(.25+.75*max(dot(n,d/max(l,.1)),0.))/(1.+l*l*.0016); } return s; }`;

const VS_FL = `#version 300 es
uniform mat4 uVP; uniform vec3 uCR; uniform vec3 uCU; uniform vec3 uEye; uniform vec3 uZ; uniform float uTime; uniform float uG; uniform float uGr; uniform vec4 uHl[6]; uniform vec2 uHd[6]; uniform vec3 uCol; out vec2 vQ; out vec4 vC;
float H(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float i=float(gl_InstanceID); vec3 b=vec3(H(i),H(i+.31),H(i+.67)); float sp=1.1+1.3*H(i+.13)*H(i+.5)+.5*H(i+.5); vec3 S=vec3(64.,38.,64.); vec3 p=b*S; p.y-=uTime*sp; p.x+=sin(uTime*(.5+.5*H(i+.21))+i)*(.4+.7*H(i+.9))+uTime*.7; p.z+=cos(uTime*(.4+.4*H(i+.43))+i*1.7)*.8;
 vec3 o=uZ-S*.5; p=mod(p-o,S)+o; vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=q; float d=distance(p,uEye), sz=(.022+.034*H(i+.5))*uGr; float a=(p.y<uG?0.:1.)*smoothstep(9.,24.,d)*(1.-smoothstep(50.,90.,d)); vec3 c=uCol;
 for(int k=0;k<6;k++){ vec2 r=p.xz-uHl[k].xy; float l=dot(r,uHd[k]), s=abs(r.x*uHd[k].y-r.y*uHd[k].x); if(uHl[k].w>0.&&l>0.&&l<13.&&s<.5+l*.32&&p.y<uG+3.) c+=vec3(1.,.92,.7)*(1.-l/13.)*1.3*uHl[k].w; }
 vC=vec4(c,a*(.5+.35*H(i+.77))); gl_Position=uVP*vec4(p+(uCR*q.x+uCU*q.y)*sz,1.); }`;
const FS_FL = `#version 300 es
precision mediump float; in vec2 vQ; in vec4 vC; out vec4 o; void main(){ if(max(abs(vQ.x),abs(vQ.y))>.86&&min(abs(vQ.x),abs(vQ.y))>.6) discard; o=vec4(min(vC.rgb,1.),vC.a); }`;

const FARB = [[1, 0.35, 0.25], [1, 0.8, 0.3], [0.35, 0.95, 0.45], [0.35, 0.7, 1], [0.85, 0.45, 1], [1, 0.5, 0.8], [1, 0.96, 0.85], [0.4, 1, 0.95]];
const T = { an: ['Zehn … neun … acht!', 'Gleich ist es so weit!', 'Hast du die Raketen?', 'Drei! Zwei! Eins!'], los: ['Abstand halten!', 'Achtung, die geht hoch!', 'Und jetzt die große!', 'Ohren zu!'], ruf: ['Frohes neues Jahr!', 'Prosit Neujahr!', 'Oooh!', 'Aaah!', 'Guck mal, die goldene!', 'Alles Gute!', 'Auf ein gutes Jahr!', 'Die war schön!'], ende: ['Das war das schönste seit Jahren.', 'Mir ist kalt. Gehen wir rein?', 'Bis nächstes Jahr!'] };

export function createWinter(X) {
  const { CITY, R, S, MOBILE, gl, hsh } = X; S.winter = Object.assign({ m: 0, silv: 0 }, S.winter || {});
  let zwang = { deko: null, schnee: null }, scharf = false, E = null, gebaut = null, P = null, fall = 0, imEvent = [], pAlt = null, trT = 0, trF = 0, tex = null, N = MOBILE ? 1024 : 2048, KA = 64, spur = new Uint8Array(N * N), frisch = new Uint8Array((N / KA) ** 2), F0 = {};
  const heute = () => { const d = new Date(); return { m: d.getMonth(), t: d.getDate(), j: d.getFullYear() }; };
  const deko = () => { if (zwang.deko !== null) return zwang.deko; const h = heute(); return h.m === 11 || (h.m === 0 && h.t <= 6); };
  const saison = () => { const m = heute().m; return m === 11 || m < 2; };
  const silvTag = () => { const h = heute(); return h.m === 11 && h.t === 31 ? h.j + 1 : h.m === 0 && h.t === 1 ? h.j : 0; };   // Jahr, das begrüßt wird
  const menge = () => (X.isle() ? 0 : S.winter.m);
  // Deko-Fortschritt S.winter.dk (0…1): der Trupp hängt sie Stück für Stück auf und später wieder ab. War man tagelang nicht da, hat er inzwischen weitergearbeitet.
  const STUFEN = 120, nachKalender = () => { const h = heute(); return h.m === 11 ? cl((h.t - 1) / 5) : h.m === 0 ? (h.t <= 6 ? 1 : cl(1 - (h.t - 6) / 5)) : 0; };
  if (S.winter.dk === undefined) S.winter.dk = nachKalender(); else if (deko()) S.winter.dk = Math.max(S.winter.dk, nachKalender()); else S.winter.dk = Math.min(S.winter.dk, nachKalender());
  const stufe = () => S.winter.dk * STUFEN, winkel = (x, z) => { const [W, D] = X.size(); return ((Math.atan2(x - W / 2, z - D / 2) / 6.2832) + 1.02) % 1; }, stufeBei = (x, z) => 1 + Math.floor(winkel(x, z) * (STUFEN - 1)); let dkAlt = -1, lichtAlt = -1;
  function stand() { const auf = deko(), a = ((S.winter.dk - 1.02) + 2) % 1 * 6.2832, [W, D] = X.size(); return { auf, arbeitet: !!gebaut && (auf ? S.winter.dk < 1 : S.winter.dk > 0), ort: [W / 2 + Math.sin(a) * W * 1.2, D / 2 + Math.cos(a) * D * 1.2] }; }

  // ---------- Modelle ----------
  async function modelle(idx, raw, datei = 'winter') {   // hängt weitere Modelle (Winter, U-Bahn) an die Stadt-Datei an
    try {
      const res = await fetch(`img/erz/${datei}.bin.gz`); if (!res.ok) return raw; const ab = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), dv = new DataView(ab), jl = dv.getUint32(4, true), I = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, jl))), neu = new Uint8Array(ab, 8 + jl);
      const all = new Uint8Array(raw.length + neu.length); all.set(raw); all.set(neu, raw.length); for (const k in I) { I[k].o += raw.length / 16; idx[k] = I[k]; } return all;
    } catch (e) { return raw; }   // ohne Winter-Datei läuft die Stadt normal weiter
  }
  function front(k) {   // Vorderkante der Fassade je Rasterzelle (0,5 Blöcke): hier hängen die Lichterketten dran
    if (F0[k]) return F0[k]; const a = CITY.idx[k], B = [CITY.raw.subarray(a.o * 16, (a.o + a.n) * 16)]; for (const e of ['_d', '_f']) if (CITY.idx[k + e]) { const q = CITY.idx[k + e]; B.push(CITY.raw.subarray(q.o * 16, (q.o + q.n) * 16)); }
    const x0 = a.b[0], nx = Math.ceil((a.b[3] - x0) * 2) + 1, ny = 60, Z = new Float32Array(nx * ny).fill(-99);
    for (const b of B) { const p = new Int16Array(b.slice().buffer), n = new Int8Array(p.buffer); for (let v = 0; v < p.length / 8; v += 3) { if (n[v * 16 + 10] < 100) continue; let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9; const z = p[v * 8 + 2] / 64; for (let i = 0; i < 3; i++) { const x = p[(v + i) * 8] / 64, y = p[(v + i) * 8 + 1] / 64; ax = Math.min(ax, x); bx = Math.max(bx, x); ay = Math.min(ay, y); by = Math.max(by, y); }
      for (let j = Math.max(0, Math.round(ay * 2)); j < Math.min(ny, Math.max(Math.round(by * 2), Math.round(ay * 2) + 1)); j++) for (let i = Math.max(0, Math.round((ax - x0) * 2)); i < Math.min(nx, Math.round((bx - x0) * 2)); i++) Z[j * nx + i] = Math.max(Z[j * nx + i], z); } }
    const zeile = (j) => { let best = null; for (let i = 0; i < nx;) { const z = Z[j * nx + i]; let e = i; while (e < nx && Math.abs(Z[j * nx + e] - z) < 0.13) e++; if (z > -1.5 && e - i >= 6 && (!best || e - i > best.n)) best = { x: x0 + i / 2, n: e - i, z, y: j / 2 }; i = Math.max(e, i + 1); } return best; };
    let oben = null; for (let j = ny - 1; j > 6 && !oben; j--) oben = zeile(j); return (F0[k] = { oben, zeile });
  }

  // ---------- Dekoration beim Bau der Stadt ----------
  function bau(K) {
    gebaut = deko() || S.winter.dk > 0; CITY.xmas = []; if (!gebaut || !CITY.idx.wi_baum) return; const { sides, gy } = K, mit = (f) => (k, x, y, z, ...r) => { CITY.stufe = stufeBei(x, z); const q = f(k, x, y, z, ...r); CITY.stufe = 0; return q; }, place = mit(K.place), placeFree = mit(K.placeFree), n0 = CITY.spots.length, ket = ['x_kette_w', 'x_kette_e', 'x_kette_b', 'x_kette_r'], kr = ['a', 'b', 'c'];
    const an = (b, k, lx, y, lz, dr = 0) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); place(k, b.x + lx * c + lz * s, y, b.z - lx * s + lz * c, b.yaw + dr); };
    const reihe = (b, k, q, dy = 0) => { if (!q) return; const n = Math.floor(q.n / 2); for (let i = 0; i < n; i++) an(b, k, q.x + 0.5 + i + (q.n / 2 - n) / 2, gy + q.y + 0.42 + dy, q.z + 0.02); };
    CITY.bau.slice().forEach((b, i) => {
      const I = CITY.idx[b.k]; if (!I || (MOBILE && i % 2)) return; const f = front(b.k), art = Math.floor(hsh(b.x * 2.3 + b.z * 5.1 + 7) * 7), raum = CITY.rooms[b.k];
      if (I.d !== undefined && art !== 5 && I.tw) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), x = b.x + I.d * c, z = b.z - I.d * s, t = CITY.tueren.find((q) => Math.hypot(q.x - x, q.z - z) < 0.6); if (t) { t.kranz = 'x_kranz_' + kr[(i + art) % 3]; t.kst = stufeBei(x, z); } } else if (I.d !== undefined && art !== 5) {   // Haustür: Der Kranz hängt am Türblatt und schwingt mit
        const z = f.zeile(4); an(b, 'x_kranz_' + kr[(i + art) % 3], raum ? I.d : I.d + (I.tw ? 0 : 0), gy + (raum ? 2.95 : 2.1), raum ? 0.16 : z ? Math.max(z.z, 0.02) - 0.02 : 0.05); }
      if (art < 4) reihe(b, ket[art], f.oben); if (art === 1 || art === 4) reihe(b, ket[(art + i) % 4], f.zeile(MOBILE ? 7 : 9)); if (art === 2 && !MOBILE) reihe(b, 'x_kette_w', f.zeile(15));
      if (I.ban && b.k !== 'b_hosp' && (art === 4 || art === 5)) { an(b, 'x_stern', I.ban[0] + 0.9, gy + I.ban[1] - 1, I.ban[2] + 0.03); if (I.ban[3] === 'g') an(b, 'x_girl_' + kr[i % 3], I.ban[0] + 0.9, gy + I.ban[1] - 2.1, I.ban[2] + 0.03); }
      if (I.dach && (art === 3 || art === 6)) an(b, i % 2 ? 'x_schlitten' : 'wi_baum_s', I.dach[0], gy + I.dach[1], I.dach[2], Math.PI / 2);
      if (raum && X.fenster[b.k]) { const [a, e] = X.fenster[b.k]; for (let u = a + 1, n = 0; u <= e - 0.9; u += 2, n++) an(b, 'x_girl_' + kr[(i + (n >> 1)) % 3], u, gy + 2.9, 0.08); an(b, 'x_bogen', (a + e) / 2 + 1, gy + 0.8, -0.75); an(b, 'x_stern', a + 0.8, gy + 2.05, -0.5); }   // Ladenfenster: Girlande außen, Schwibbogen und Stern innen
    });
    let n = 0; for (const l of CITY.foot.filter((q) => q.k === 'lamp')) { const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2; if (n++ % (MOBILE ? 3 : 2) === 0) place('x_lampe_' + (n >> 1) % 3, x, l.y0 + 3.6, z, Math.abs(x - X.size()[0] / 2) > Math.abs(z - X.size()[1] / 2) ? Math.PI / 2 : 0); }
    const baum = (k, x, z, r) => { for (let a = 0; a < 12; a++) { const px = x + Math.cos(a * 0.9) * a * 0.9, pz = z + Math.sin(a * 0.9) * a * 0.9; if (placeFree(k, px, gy, pz, 0)) { CITY.xmas.push([px, pz, r]); CITY.spots.push({ x: px, z: pz, r: r * 3.4, i: 0.5, c: [1, 0.78, 0.45] }); return [px, pz]; } } return null; };
    (CITY.brunnen || []).slice(0, MOBILE ? 1 : 3).forEach(([x, z], i) => {   // Plätze: großer Baum, Geschenke, Buden, Schneemann
      const q = baum('wi_baum', x + 6.6, z - 1.5, 3) || baum('wi_baum_m', x - 6.4, z + 2, 1.5); if (q) for (const [a, b] of [[2.6, 2.4], [-2.8, 2.2]]) placeFree('wi_geschenke', q[0] + a, gy, q[1] + b, i);
      ['a', 'b', 'c'].forEach((c, j) => { for (const r of [7.2, 8.2, 9.4]) { const a = 2.2 + j * 0.75, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (placeFree('wi_stand_' + c, px, gy, pz, Math.round(Math.atan2(x - px, z - pz) / 1.5708) * 1.5708)) { (CITY.markt = CITY.markt || []).push([px, pz, i]); if (j === 0) placeFree('wi_box', px + 1.9, gy, pz + 0.3, 0); CITY.spots.push({ x: px, z: pz, r: 5, i: 0.55, c: [1, 0.74, 0.42] }); break; } } });
      for (const [a, b] of [[-6, -5.5], [5.8, 6.4], [-7.4, 5.8]]) if (placeFree('wi_schneemann', x + a, gy, z + b, Math.atan2(-a, -b))) break;
    });
    sides.forEach((sd, si) => { for (let u = 5, j = 0; u < sd.len - 4; u += 7.5, j++) { const h = hsh(si * 31 + j * 7.7), [x, z] = sd.pos(u + h * 3, 16.9), k = h < 0.3 ? 'wi_schneemann' : h < 0.62 ? 'wi_baum_m' : h < 0.78 ? 'wi_geschenke' : 'wi_baum_s'; if (!(MOBILE && j % 2) && placeFree(k, x, gy, z, sd.yaw + (h - 0.5))) if (k !== 'wi_schneemann' && k !== 'wi_geschenke') { CITY.xmas.push([x, z, 1]); CITY.spots.push({ x, z, r: 4, i: 0.35, c: [1, 0.78, 0.45] }); } }
      const s = ['a', 'b', 'c'][si % 3]; for (const f of [0.3, 0.62, 0.45]) { const [x, z] = sd.pos(sd.len * f, 14.6); if (placeFree('wi_schild_' + s, x, gy + 0.1, z, sd.yaw)) break; } });
    for (const q of CITY.spots.slice(n0)) q.st = stufeBei(q.x, q.z); for (const q of CITY.xmas) q[3] = stufeBei(q[0], q[1]);
  }
  // Schneeschicht auf Dächern: jede größere waagerechte Fläche bekommt eine Decke. Alpha 253 = Oberkante, der Shader hebt sie mit der Schneehöhe an.
  const drin = (x, z) => CITY.innen.some((q) => q[4] && x > q[0] - 0.4 && x < q[2] + 0.4 && z > q[1] - 0.4 && z < q[3] + 0.4);   // Geschossböden sind keine Dächer
  function dachschnee(cast, gy) {
    const out = [], max = MOBILE ? 1800 : 7000; let n = 0; const mitStufe = (b, a) => { if (a[11]) for (let i = 11; i < b.length; i += 16) b[i] = a[11]; return b; };
    for (const [a, f] of cast) {
      if (!/^(f_h|b_|shop|wi_stand|halte|bench|car|dach|fb_|planter|sign)/.test(f.k) || n >= max) continue; const p = new Int16Array(a.buffer, a.byteOffset, a.length / 2), m = new Int8Array(a.buffer, a.byteOffset, a.length), Q = [];
      for (let v = 0; v + 5 < a.length / 16 && n < max; v += 6) {
        if (m[v * 16 + 9] < 100) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const y = p[v * 8 + 1]; let ok = true; for (let i = 0; i < 6; i++) { const x = p[(v + i) * 8], z = p[(v + i) * 8 + 2]; if (p[(v + i) * 8 + 1] !== y) ok = false; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        if (!ok || y < (gy + 1.2) * 64 || x1 - x0 < 40 || z1 - z0 < 40 || (/^b_(bau|fin)$/.test(f.k) && drin((x0 + x1) / 128, (z0 + z1) / 128))) continue; Q.push([x0 - 3, x1 + 3, y, z0 - 3, z1 + 3]); n++;
      }
      const St = [];   // Schrägdächer sind gestuft: auch die niedrigen Stufen werden weiß (Alpha 252)
      if (/^(f_h|b_(cafe|wohn))/.test(f.k)) for (let v = 0; v + 5 < a.length / 16 && St.length < 260; v += 6) { if (Math.abs(m[v * 16 + 9]) > 20) continue; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < 6; i++) for (let q = 0; q < 3; q++) { const e = p[(v + i) * 8 + q]; lo[q] = Math.min(lo[q], e); hi[q] = Math.max(hi[q], e); } if (hi[1] - lo[1] > 20 || Math.max(hi[0] - lo[0], hi[2] - lo[2]) < 190 || lo[1] < (f.y0 + (f.y1 - f.y0) * 0.58) * 64) continue; St.push(v); }
      if (St.length) { const b = new Uint8Array(St.length * 96); St.forEach((v, i) => { b.set(a.subarray(v * 16, (v + 6) * 16), i * 96); for (let q = 0; q < 6; q++) b.set([226, 232, 244, 252], i * 96 + q * 16 + 12); }); out.push([b, { ...f, k: 'schnee' }]); }
      if (!Q.length) continue; const b = new Uint8Array(Q.length * 30 * 16), i16 = new Int16Array(b.buffer), i8 = new Int8Array(b.buffer); let v = 0;
      const V = (x, y, z, nx, ny, nz, al, w) => { const o = v * 8, c = v * 16; i16[o] = x; i16[o + 1] = y; i16[o + 2] = z; i8[c + 8] = nx; i8[c + 9] = ny; i8[c + 10] = nz; b[c + 12] = 238 * w; b[c + 13] = 243 * w; b[c + 14] = 252 * w; b[c + 15] = al; v++; };
      for (const [x0, x1, y, z0, z1] of Q) { for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) V(x, y, z, 0, 127, 0, 253, 1);
        for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, -127], [x1, z1, x0, z1, 0, 127], [x0, z1, x0, z0, -127, 0], [x1, z0, x1, z1, 127, 0]]) for (const [x, z, t] of [[ax, az, 0], [bx, bz, 1], [bx, bz, 0], [ax, az, 0], [ax, az, 1], [bx, bz, 1]]) V(x, y, z, nx, 0, nz, t ? 253 : 255, 0.93); }
      out.push([mitStufe(b, a), { ...f, k: 'schnee' }]);
    }
    return out;
  }

  // ---------- Spuren im Schnee ----------
  // Eine Karte über der Stadt (0,13 Blöcke je Punkt). linie() zieht eine glatte Spur mit weichem Rand, so entstehen echte Reifenspuren statt einzelner Punkte.
  function linie(x0, z0, x1, z1, r, w, plus) {
    const L = X.karte(), k = N / L.span, ax = (x0 - L.x) * k, az = (z0 - L.z) * k, bx = (x1 - L.x) * k, bz = (z1 - L.z) * k, R0 = r * k + 0.5, dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz || 1e-6, i0 = Math.max(0, Math.floor(Math.min(ax, bx) - R0)), i1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx) + R0)), j0 = Math.max(0, Math.floor(Math.min(az, bz) - R0)), j1 = Math.min(N - 1, Math.ceil(Math.max(az, bz) + R0)); if (i1 < i0 || j1 < j0) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = i + 0.5 - ax, pz = j + 0.5 - az, t = cl((px * dx + pz * dz) / q), d = Math.hypot(px - dx * t, pz - dz * t), v = w * cl(R0 - d); if (v < 1) continue; const o = j * N + i; spur[o] = plus ? Math.min(255, spur[o] + v) : Math.max(spur[o], v); }
    for (let j = j0 >> 6; j <= j1 >> 6; j++) for (let i = i0 >> 6; i <= i1 >> 6; i++) frisch[j * (N / KA) + i] = 1;
  }
  let reihe = 0; const raeder = (c) => { const b = CITY.idx[c.k].b; if (c.k === 'bus') return { x: 1.08, v: 2, h: -3.375, r: 0.19 }; const g = /suv|truck|post2|swat|van/.test(c.k); return { x: b[3] - 0.24, v: b[5] - 0.875, h: 0.875 - b[5], r: g ? 0.16 : /sport|car_x/.test(c.k) ? 0.15 : 0.125 }; };   // dieselben Radmaße wie beim Zeichnen: Spurweite, Achsen, Reifenbreite
  function spuren(dt) {
    if (menge() < 0.03) return; const fuss = (p) => { if (p.hid || p.veh || p.room || p.unt || (p.v || 0) < 0.2 || Math.abs((p.gy || 0.1) - 0.1) > 0.45) return; p.sf = (p.sf || 0) + p.v * dt; if (p.sf < 0.42) return; p.sf = 0; p.ss = -(p.ss || 1); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), x = p.x + c * 0.14 * p.ss, z = p.z - s * 0.14 * p.ss; linie(x - s * 0.09, z - c * 0.09, x + s * 0.09, z + c * 0.09, 0.08, 104); };
    for (const c of [...CITY.cars, ...CITY.jagd, ...CITY.eigen]) { if (c.hid) { c.sp = null; continue; } if (c.v < 0.05) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), A = c.rm || (c.rm = raeder(c)), P = [[A.x, A.v], [-A.x, A.v], [A.x, A.h], [-A.x, A.h]].map(([e, l]) => [c.x + e * k + s * l, c.z - e * s + k * l]); if (c.sp) P.forEach((q, i) => { const a = c.sp[i], d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d < 4) linie(a[0], a[1], q[0], q[1], A.r, 226); }); c.sp = P; }   // vier Räder, jedes zieht seine eigene Linie
    for (const p of CITY.peds) { fuss(p); if (p.dog && p.dog.v !== undefined) fuss(p.dog); } for (const p of X.betrieb.acts) fuss(p); for (const w of CITY.walk) if (!w.stay) fuss(w);
    trF += dt; const T = 1.6 / 16; while (trF > T) { trF -= T; const q = fall > 0.1 ? 5 : 1, A = N / 16, a = reihe * A * N, e = a + A * N; let da = false; for (let i = a; i < e; i++) if (spur[i]) { spur[i] = spur[i] > q ? spur[i] - q : 0; da = true; } if (da) for (let j = reihe * A / KA; j < (reihe + 1) * A / KA; j++) frisch.fill(1, j * (N / KA), (j + 1) * (N / KA)); reihe = (reihe + 1) % 16; }   // Neuschnee deckt Spuren langsam zu, streifenweise, damit nichts ruckelt
    trT += dt; if (trT > (MOBILE ? 0.3 : 0.1) && tex) { trT = 0; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N); const m = N / KA; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { if (!frisch[j * m + i]) continue; let e = i; while (e < m && frisch[j * m + e]) frisch[j * m + e++] = 0; gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, i * KA); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, j * KA); gl.texSubImage2D(gl.TEXTURE_2D, 0, i * KA, j * KA, (e - i) * KA, KA, gl.RED, gl.UNSIGNED_BYTE, spur); i = e; } for (const q of ['ROW_LENGTH', 'SKIP_PIXELS', 'SKIP_ROWS']) gl.pixelStorei(gl['UNPACK_' + q], 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0); }
  }
  function textur() { tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, spur); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.activeTexture(gl.TEXTURE0); }
  const fwP = new Float32Array(12), fwC = new Float32Array(9);
  function uniforms(u, k = 1) {   // für Stadt- und Block-Shader
    if (!tex) textur(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTr, 4); gl.uniform1f(u.uSn, menge()); gl.uniform2f(u.uStr, ...X.size()); gl.uniform1f(u.uSnK, k); gl.uniform4fv(u.uFw, fwP); gl.uniform3fv(u.uFwC, fwC);
  }
  const auto = (u, c, parkt) => { if (c.sna === undefined) { c.sna = 1 + Math.random() * 9; c.sch = parkt ? 1 : 0.55 + Math.random() * 0.35; } c.sch = cl(c.sch + (parkt || c.v < 0.2 ? 0.008 : -0.006) * (R.dt || 0.016), 0.5, 1); gl.uniform1f(u.uSnK, parkt ? 1 : c.sch); gl.uniform1f(u.uSnA, c.sna); const g = CITY.idx[c.k + '_g'], b = g && g.b; gl.uniform4f(u.uSnI, b ? b[3] - 0.04 : 0, b ? b[4] - 0.02 : 0, b ? b[2] : 0, b ? b[5] : 0); };   // wer steht, schneit ein; wer fährt, verliert Schnee

  function flocken(cam) {
    if (X.isle() || !CITY.ok || !CITY.st || fall < 0.04) return; if (!P) P = X.prog(gl, VS_FL, FS_FL); const u = P.u, D = X.DS(), z = [0, 1, 2].map((i) => cam.eye[i] + (cam.tg[i] - cam.eye[i]) * Math.min(1, 34 / Math.max(1, cam.dist))), l = 0.42 + 0.58 * (1 - D.night), H1 = new Float32Array(24), H2 = new Float32Array(12);
    if (D.lamp > 0.2) CITY.cars.filter((c) => !c.hid && !c.leer).map((c) => [Math.hypot(c.x - z[0], c.z - z[2]), c]).sort((a, b) => a[0] - b[0]).slice(0, 6).forEach(([, c], i) => { H1.set([c.x + Math.sin(c.yaw) * 2.2, c.z + Math.cos(c.yaw) * 2.2, 0, D.lamp], i * 4); H2.set([Math.sin(c.yaw), Math.cos(c.yaw)], i * 2); });
    gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uCR, cam.r); gl.uniform3fv(u.uCU, cam.u); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uZ, z); gl.uniform1f(u.uTime, R.time); gl.uniform1f(u.uG, CITY.G); gl.uniform1f(u.uGr, cl(cam.dist / 34, 0.7, 1.7)); gl.uniform4fv(u.uHl, H1); gl.uniform2fv(u.uHd, H2); gl.uniform3f(u.uCol, l, l * 1.01, l * 1.06);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(X.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((MOBILE ? 420 : 1300) * fall)); gl.depthMask(true); gl.disable(gl.BLEND);
  }

  // ---------- Silvester ----------
  function platz(o, s0) { for (let q = 0; q < 14; q++) { const s = s0 + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 1.6, [x, z, tx, tz] = X.ringPos(o, s); if (![[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([a, b]) => CITY.net.road(x + a, z + b))) return { x, z, tx, tz, s }; } return null; }
  function gruppen() {   // Leute kommen raus: an jeder Stelle zündet einer, die anderen schauen, plaudern und feiern
    const W = X.betrieb.werk, n = MOBILE ? 4 : 8, L = X.ringLen(12.9); imEvent = []; E.orte = [];
    for (let i = 0; i < n; i++) {
      const P0 = platz(12.9, L * ((i + 0.35) / n)); if (!P0) continue; const nx = -P0.tz, nz = P0.tx, o = E.orte.length, ort = { x: P0.x, z: P0.z, i: o }; E.orte.push(ort);
      const stell = (a, b) => [P0.x + P0.tx * a + nx * b, P0.z + P0.tz * a + nz * b], zu = (p, q) => Math.atan2(q[0] - p.x, q[1] - p.z), rk = stell(0, -0.4); ort.r = rk;
      const weg = function* (p) { yield* W.wait(p, rnd(1, 9)); X.say(p, pick(T.ende), 0, 2.6); const [gx, gz] = X.ringPos(12.9, P0.s + (Math.random() < 0.5 ? 9 : -9)); yield* W.go(p, gx, gz, 1.3); p.hid = true; p.dead = true; };
      imEvent.push(W.actor({ ...X.newLook(), role: 'silv', act: 'x', sp: 1.4, hat: Math.random() < 0.5 ? 'x_muetze' : null }, function* (p) {   // zündet
        [p.x, p.z] = stell(1.1, 0.2); p.hid = false; p.yaw = zu(p, rk); while (E && E.t < 0) { yield* W.wait(p, 0.6, zu(p, rk)); if (Math.random() < 0.12) X.say(p, pick(T.an), 1, 2.2); } yield* W.wait(p, i * 0.9 % 5);
        while (E && E.t < DAUER - 14) { yield* W.go(p, ...stell(0.55, 0), 1.4); p.pose = 'kauert'; yield* W.wait(p, 1.2, zu(p, rk)); p.pose = null; if (Math.random() < 0.2) X.say(p, pick(T.los), 1, 2); yield* W.go(p, ...stell(1.7, 0.4), 2.4); if (!E) break; rakete(rk[0], CITY.G + 0.3, rk[1], 0); p.pose = 'stare'; yield* W.wait(p, 2, zu(p, rk)); p.pose = 'cheer'; yield* W.wait(p, 1.6, zu(p, rk)); p.pose = null; yield* W.wait(p, rnd(1, 4) + 11 * Math.pow(cl(E ? E.t / DAUER : 1), 1.6)); }
        yield* weg(p); }));
      const m = i % 3 === 0 ? 3 : 2; let paar = null; for (let k = 0; k < m; k++) { const freunde = k > 0, me = imEvent[imEvent.push(W.actor({ ...X.newLook(), role: 'silv', act: 'x', sp: 1.2, hat: k === 1 && i % 2 ? 'x_muetze' : undefined }, function* (p) {   // schaut zu oder feiert mit Freunden
        [p.x, p.z] = stell(-1.4 - k * 0.95, 0.6 - (k % 2) * 0.5); p.hid = false; const kum = paar; while (E && E.t < DAUER - rnd(0, 30)) { const st = frischerStern(), w = E.t < 0 ? (E.t > -8 ? 'uhr' : kum && Math.floor(R.time / 3 + k) % 2 ? 'talk' : 'hoert') : st ? (freunde ? 'cheer' : p.lat > 0.45 ? 'film' : 'staunt') : kum ? (Math.floor(R.time / 3 + k) % 2 ? 'talk' : 'lacht') : 'stare', b = (w === 'talk' || w === 'lacht') && kum ? [kum.x, kum.z] : [rk[0], rk[1]]; p.pose = w; if (E.t > 0 && st && Math.random() < 0.2) X.say(p, pick(T.ruf), 1, 2.4); yield* W.wait(p, st ? 1.5 : 1.1, zu(p, b)); } p.pose = null; yield* weg(p); })) - 1]; paar = me; }
    }
    for (const k of ['b_wohn', 'b_cafe', 'shop']) { const r = CITY.rooms[k], f = r && X.fenster[k]; if (!f) continue; for (let i = 0; i < 2; i++) imEvent.push(W.actor({ ...X.newLook(), role: 'silv', act: 'x', room: k }, function* (p) {   // bleibt drinnen und schaut durchs Fenster
      [p.x, p.z] = X.betrieb.world(r, f[0] + 0.9 + i * 1.3, -1.15); p.hid = false; while (E && E.t < DAUER) { p.pose = E.t < 0 ? null : frischerStern() ? (i ? 'staunt' : 'klatscht') : 'stare'; yield* W.wait(p, 1.4, r.yaw); } p.hid = true; p.dead = true; })); }
  }
  const frischerStern = () => { const f = E && E.fl[E.fl.length - 1]; return f && f.t < 1.5 ? f : null; };   // eben geplatzt: darauf reagieren die Leute
  function start(jahr) { E = { t: 0, jahr, rak: [], fl: [], orte: [], next: 0.5, volk: 2, n: 0 }; }
  function rakete(x, y, z, art) {   // art 0 = von Leuten gezündet, 1 = aus Gärten, von Dächern und Plätzen
    if (!E || E.rak.length > 24) return; const h = CITY.G + rnd(23, 40), dur = rnd(1.1, 1.7); E.rak.push({ x, y, z, y0: y, h, t: 0, dur, dx: rnd(-3, 3), dz: rnd(-3, 3), c: pick(FARB) }); E.n++;
    const v = nah(x, z); X.sTone(rnd(700, 1000), dur * 0.8, 'sine', 0.05 * v, 0, rnd(1700, 2400)); void art;
  }
  const nah = (x, z) => { const e = X.eye(); return cl(1.2 - Math.hypot(x - e[0], z - e[2]) / 130, 0.15, 1); };
  function platzt(r) {
    const k = pick(['kugel', 'kugel', 'kugel', 'ring', 'weide', 'doppel', 'knister', 'palme']), n = Math.round((k === 'ring' ? 30 : k === 'palme' ? 26 : 56) * (MOBILE ? 0.5 : 1)), D = [];
    for (let i = 0; i < n; i++) { if (k === 'ring') { const a = i / n * 6.283; D.push([Math.cos(a), Math.sin(a) * 0.35, Math.sin(a) * 0.94, 1]); continue; } const u = 1 - 2 * (i + 0.5) / n, w = Math.sqrt(1 - u * u), a = i * 2.39996; D.push([Math.cos(a) * w, k === 'palme' ? Math.abs(u) * 0.7 + 0.3 : u, Math.sin(a) * w, k === 'doppel' && i % 2 ? 0.5 : rnd(0.86, 1.06)]); }
    const c2 = pick(FARB), gold = [1, 0.75, 0.35]; if (E.fl.length > (MOBILE ? 5 : 11)) E.fl.shift(); E.fl.push({ x: r.x, y: r.y, z: r.z, t: 0, k, D, R: rnd(6, 10.5) * (k === 'ring' ? 0.9 : 1), dur: k === 'weide' ? 3.6 : k === 'palme' ? 2.8 : rnd(1.8, 2.4), c: k === 'weide' || k === 'palme' ? gold : r.c, c2 });
    const v = nah(r.x, r.z), d = Math.hypot(r.x - X.eye()[0], r.y - X.eye()[1], r.z - X.eye()[2]) / 160; X.knall(v, d); if (k === 'knister') for (let i = 0; i < 9; i++) X.sTone(rnd(1800, 4200), 0.03, 'square', 0.018 * v, d + 0.35 + i * 0.07);
  }
  function eventSim(dt) {
    E.t += dt; if (E.vor && !E.leute) { E.leute = true; gruppen(); }
    if (E.t < 0) return; if (!E.los) {
      E.los = true; if (!E.leute) { E.leute = true; gruppen(); } S.st.silv = 1; if (!E.probe) S.winter.silv = E.jahr; X.save(); X.titel(`Frohes neues Jahr ${E.jahr}!`, 'Die ganze Stadt ist draußen.'); X.ansehen(); for (let i = 0; i < 8; i++) X.sTone(523 * (i % 2 ? 1 : 0.75), 1.6, 'sine', 0.05, i * 0.75);   // Glocken
    }
    const s = E.t / DAUER, kraft = s < 0.06 ? 1 : s < 0.45 ? 0.75 : Math.max(0.06, 0.75 * (1 - (s - 0.45) / 0.55));   // Höhepunkt um Mitternacht, danach immer ruhiger
    E.next -= dt; if (E.next <= 0 && E.t < DAUER - 8) { E.next = rnd(0.25, 1.1) / kraft * (MOBILE ? 1.8 : 1); const b = CITY.bau.length ? pick(CITY.bau) : null, q = Math.random(); if (b && q < 0.5) { const I = CITY.idx[b.k], tief = q < 0.25 ? I.b[2] - 2.5 : I.b[2] / 2; rakete(b.x + tief * Math.sin(b.yaw), CITY.G + (q < 0.25 ? 0.4 : I.b[4]), b.z + tief * Math.cos(b.yaw), 1); } else if (q < 0.75 && CITY.brunnen && CITY.brunnen.length) { const [x, z] = pick(CITY.brunnen); rakete(x + rnd(-6, 6), CITY.G + 0.3, z + rnd(-6, 6), 1); } else { const [x, z] = X.ringPos(rnd(20, 32), Math.random() * X.ringLen(25)); rakete(x, CITY.G + 0.4, z, 1); } }
    E.volk -= dt; if (E.volk <= 0) { E.volk = rnd(1.2, 3); const L = CITY.peds.filter((p) => !p.hid && !p.re && !p.fest && !p.flieht && p.st === 'ring' && !CITY.net.road(p.x, p.z)); for (let i = 0; i < 2 && L.length; i++) { const p = pick(L), f = E.fl[E.fl.length - 1]; const art = X.V().wer(p); X.life.react(p, !f || f.t > 1.6 ? 'stare' : art === 'froh' ? 'cheer' : art === 'neugier' ? 'film' : art === 'ruhe' ? 'klatscht' : 'staunt', rnd(2.5, 4), f || { x: p.x, z: p.z + 3 }); if (Math.random() < 0.25) X.say(p, pick(T.ruf), 0, 2.4); } }
    for (let i = E.rak.length - 1; i >= 0; i--) { const r = E.rak[i]; r.t += dt; const k = Math.min(1, r.t / r.dur); r.y = r.y0 + (r.h - r.y0) * (1 - (1 - k) * (1 - k)); r.x += r.dx * dt; r.z += r.dz * dt; if (k >= 1) { E.rak.splice(i, 1); platzt(r); } }
    for (let i = E.fl.length - 1; i >= 0; i--) { E.fl[i].t += dt; if (E.fl[i].t > E.fl[i].dur) E.fl.splice(i, 1); }
    fwP.fill(0); fwC.fill(0); E.fl.map((f) => [Math.pow(1 - f.t / f.dur, 2) * Math.min(1, f.t * 12), f]).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([h, f], i) => { fwP.set([f.x, f.y, f.z, 1], i * 4); fwC.set(f.c.map((v) => v * h * 1.5), i * 3); });
    if (E.t > DAUER + 30) { X.neujahr(); E = null; fwP.fill(0); fwC.fill(0); }
  }
  function sim(dt) {
    if (X.isle() || !CITY.ok || !CITY.st) return;
    const will = zwang.schnee === null ? (saison() ? cl(0.62 + 0.75 * Math.sin((S.st.play || 0) / 140 + 1.1) + 0.25 * Math.sin((S.st.play || 0) / 47), 0, 1) : 0) : zwang.schnee ? 1 : 0; fall += (will * (E ? 0.25 : 1) - fall) * Math.min(1, dt * 0.4);
    const w = S.winter; w.m = cl(w.m + (fall > 0.05 ? fall * dt / 210 : saison() && zwang.schnee === null ? (w.m > 0.6 ? -dt / 2400 : 0) : -dt / 420)); spuren(dt);   // fällt Schnee, wächst die Decke; im Winter bleibt sie liegen, sonst taut sie
    const p = X.uhr(), j = scharf ? heute().j + 1 : silvTag(), offen = scharf || (j && S.winter.silv !== j);
    if (!E && offen && p < MITTERNACHT && p > MITTERNACHT - 0.05) { start(j); E.t = -(MITTERNACHT - p) * TAG; E.vor = true; E.probe = scharf; scharf = false; }
    else if (!E && offen && pAlt !== null && pAlt < MITTERNACHT && p >= MITTERNACHT) { start(j); E.probe = scharf; scharf = false; }
    pAlt = p; if (E) eventSim(dt); if (gebaut === false && deko() && !E) { gebaut = true; X.rebuild(); }
    const ziel = deko() ? 1 : 0; if (w.dk !== ziel) w.dk = cl(w.dk + Math.sign(ziel - w.dk) * dt / (zwang.deko !== null ? 45 : 540)); const st = Math.floor(stufe()); if (st !== dkAlt) { dkAlt = st; X.schattenNeu(); } if (Math.abs(st - lichtAlt) >= 30 || (st !== lichtAlt && (w.dk === ziel))) { lichtAlt = st; X.lichtNeu(); }
  }
  function licht(glow, I) {
    for (const [x, z, r, s0] of CITY.xmas || []) { if (s0 > stufe()) continue; glow(x, CITY.G + r * 1.4, z, r * 1.9, 0, 0, 0, [1, 0.74, 0.4], 0.2 * I); glow(x, CITY.G + (r > 2 ? 9.6 : r > 1.2 ? 4.8 : 2.4), z, 0.5 + r * 0.25, 0, 0, 0, [1, 0.85, 0.45], 0.8 * I); }
    if (!E) return;
    for (const r of E.rak) for (let i = 0; i < 5; i++) glow(r.x - r.dx * i * 0.04, r.y - i * 0.75, r.z - r.dz * i * 0.04, 1.2 - i * 0.18, 0, 0, 0, [1, 0.8, 0.5], 0.95 - i * 0.18);
    for (const f of E.fl) {
      const q = f.t / f.dur, a = f.R * (1 - Math.exp(-f.t * (f.k === 'weide' ? 1.7 : 3))) * 1.05, g = (f.k === 'weide' ? 1.5 : f.k === 'palme' ? 1.9 : 0.7) * f.t * f.t, h = Math.pow(1 - q, 1.25); if (f.t < 0.16) glow(f.x, f.y, f.z, 11, 0, 0, 0, f.c, 0.9);
      f.D.forEach((d, i) => { const bl = f.k === 'knister' ? (Math.sin(R.time * 40 + i * 7.3) > 0 ? 1.3 : 0.15) : 0.8 + 0.2 * Math.sin(R.time * 22 + i * 3), c = f.k === 'doppel' && i % 2 ? f.c2 : f.c; glow(f.x + d[0] * a * d[3], f.y + d[1] * a * d[3] - g, f.z + d[2] * a * d[3], 1.7 * (0.65 + h * 0.6), 0, 0, 0, q < 0.12 ? [1, 1, 0.9] : c, Math.min(1.5, h * 1.9) * bl); if (!MOBILE && f.k !== 'knister' && i % 2 === 0) { const b = a * 0.86; glow(f.x + d[0] * b * d[3], f.y + d[1] * b * d[3] - g * 0.8, f.z + d[2] * b * d[3], 1.1, 0, 0, 0, c, h * 0.8); } });
    }
  }
  function draw(D) {   // Raketenkisten an den Zündstellen, Festschmuck an manchen Autos
    if (E) for (const o of E.orte) D.cityPart('wi_kiste', D.m4.tr(o.r[0], CITY.G + 0.1, o.r[1]));
    if (!gebaut || S.winter.dk < 0.5 || !CITY.idx.x_geweih) return; CITY.cars.forEach((c, i) => { if (c.hid || !c.KM || !/sedan|hatch|kombi|suv/.test(c.k) || i % 3 || !X.seen(c.x, CITY.G + 1, c.z, 4)) return; const b = CITY.idx[c.k].b; if (i % 6 === 0) { D.cityPart('x_geweih', D.m4.mul(c.KM, D.m4.tr(0, b[4] - 0.12, 0.1))); D.cityPart('x_nase', D.m4.mul(c.KM, D.m4.tr(0, 0.62, b[5] - 0.02))); } else D.cityPart('x_baum_auto', D.m4.mul(c.KM, D.m4.mul(D.m4.tr(0, b[4] + 0.42, 0.7), D.m4.rx(-Math.PI / 2)))); });
  }
  if (saison() && S.winter.m < 0.35) S.winter.m = 0.35;   // im Winter liegt beim Start schon etwas Schnee
  return { erzwungen: () => zwang.deko === true, wartet: () => scharf, stufe, stand, raeum: (x, z, r) => linie(x, z, x, z, r, 236), raeumZug: (a, b, x, z, r) => linie(a, b, x, z, r, 236), abdruck: (x, z, r, s = 104) => linie(x, z, x, z, r, s), am: (x, z) => { const L = X.karte(), k = N / L.span, i = Math.floor((x - L.x) * k), j = Math.floor((z - L.z) * k); return i < 0 || j < 0 || i >= N || j >= N ? 0 : spur[j * N + i]; }, taue: (a, b, x, z, r, w) => linie(a, b, x, z, r, w, true), deko2: () => S.winter.dk, saison, modelle, bau, dachschnee, uniforms, auto, flocken, sim, licht, draw, deko, menge, start: () => { imEvent = []; if (E) { E.rak = []; E.fl = []; if (E.leute) gruppen(); } },
    schalteSchnee: () => { zwang.schnee = !(fall > 0.05); X.toast(zwang.schnee ? 'Es schneit.' : 'Schneefall aus.', 'moon'); }, setze: (v) => { S.winter.m = v; if (!v) { zwang.schnee = false; spur.fill(0); frisch.fill(1); } }, schalteWeihnacht: () => { zwang.deko = !deko(); X.toast(zwang.deko ? 'Der Trupp hängt die Weihnachtsdeko auf (45 Sekunden).' : 'Die Weihnachtsdeko wird abgebaut (45 Sekunden).', 'gem'); },
    silvester: (warten) => { if (E) return; if (warten) { scharf = true; X.stelle(MITTERNACHT - 0.035); } else { start(heute().j + 1); E.probe = true; } }, zurueck: () => { zwang = { deko: null, schnee: null }; scharf = false; E = null; fwP.fill(0); fwC.fill(0); S.winter = Object.assign({ m: 0, silv: 0, dk: nachKalender() }, S.winter || {}); lichtAlt = -1; }, get aktiv() { return !!E; }, get E() { return E; }, get fall() { return fall; }, get leute() { return imEvent; } };
}
