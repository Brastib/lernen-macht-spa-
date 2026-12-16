// Papierpanzer (v96): großes Artillerie-Spiel auf Papier.
// Bis zu 8 Panzer (Menschen und Computer), Teams, viele Modi, 12 Karten, Wetter, 36 Waffen, Extras, Kisten, Minen,
// Gelände geht kaputt, Upgrades aus der Garage. battle() spielt eine Partie, tanks() ist das schnelle Duell für Turnier/Duelle.
import { h, icon, toast, sheet } from './ui.js';
import { isPalm, pointsOf } from './pen.js';
import { FONT, isDark, inkOf, prect, pcirc, shade, canvasBox, chip, rng } from './sketch.js';
import { MOODS, moodOf, mix, rgba, makeSky, cloudSprite, drawMountains, drawVignette } from './tankfx.js';
import { WEAPONS, W, CLASSIC, EXTRAS, MAPS, MAP, MODE, garage, findMap, OP_IDS, NORMAL_IDS, STRONG_IDS, OP_MAX, SHOT_MAX, CLS } from './tankdata.js';

const GRAV = 420, SPEED = 85, FUEL_PX = 1.7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Schnelles Duell (Turnier, Duell zu zweit, gegen Computer) ----------
export function tanks(fx, A, B, o = {}) {
  const pool = MAPS.filter((m) => !['city'].includes(m.id));
  const map = pool[(Math.random() * pool.length) | 0].id;
  return battle(fx, { players: [{ ...A }, { ...B, cpu: o.cpu ? 2 : 0 }], mode: 'ffa', map, weather: 'map', opts: { ups: 0 }, duel: true })
    .then((r) => (r ? { w: r.winner, detail: r.detail } : null));
}

// ---------- Eine Partie ----------
// cfg: { players: [{name, color, cpu (0 = Mensch, 1-4 Stärke), team, boss}], mode, map, weather, opts }
// Ergebnis: { ranking: [{i, name, color, cpu, team, place, score, kills, dmg}], winner (Index bei 2 Spielern), detail, solo }
export function battle(fx, cfg) {
  return new Promise((resolve) => {
    const mode = MODE[cfg.mode] || MODE.ffa;
    const O = Object.assign({ size: 1, hp: 100, rounds: 8, wind: 1, crates: 1, fuel: 1, timer: 0, arsenal: 'all', ammo: 1, ff: 0, aim: 1, grav: 0, fall: 1, cpu: 2, ups: 1 }, cfg.opts || {});
    const R = rng((Math.random() * 1e9) | 0);
    const map = (cfg.map !== 'random' && findMap(cfg.map)) || MAPS[(R() * MAPS.length) | 0];
    const dark = isDark(), ink = inkOf(dark);
    const night = !!map.night;
    const scoreMode = mode.kind === 'score', solo = mode.kind === 'solo';
    const N = cfg.players.length;
    const SIZE = cfg.duel ? 1 : MODE[cfg.mode]?.ctf && !(map.wide > 1) ? clamp((+O.size || 1) * 1.1, 1.1, 2.6) : (MODE[cfg.mode]?.castle || MODE[cfg.mode]?.fort) && !(map.wide > 1) ? clamp((+O.size || 1) * 1.6, 1.6, 3) : map.wide > 1 ? clamp(map.wide * (MODE[cfg.mode]?.coop ? 1.1 : 1), 1, 8.8) : MODE[cfg.mode]?.coop ? clamp((+O.size || 1) * 2.2, 2.2, 4.4) : clamp(+O.size || 1, 1, 3);   // Bosskampf: deutlich größere Karte   // Kartengröße: 1 normal, 1.8 groß, 2.6 riesig
    const VW = N <= 2 ? 1200 : N <= 4 ? 1500 : 1800, TW = Math.round(VW * SIZE), THL = Math.round(VW * 0.54);
    // Hochkant: mehr Himmel oben, das Gelände bleibt gleich
    const tall = typeof window !== 'undefined' && window.innerHeight > window.innerWidth * 1.1;
    // Hohe/tiefe Karten (map.tall = 2…4): die Welt ist mehrere Bildschirme hoch, die Kamera fährt auch hoch und runter
    const KT = Math.max(1, map.tall || 1), VH = tall ? Math.round(VW * 0.95) : THL, OFF = VH - THL, TH = OFF + THL * KT;
    const grav = GRAV * (O.grav || map.grav || 1);
    const windK = (map.wind ?? 1) * [0, 1, 1.8, 2.6][O.wind];
    // ---------- Wetter ----------
    const WXS = ['clear', 'rain', 'snow', 'storm', 'fog', 'thunder'];
    let wx = cfg.weather === 'map' || !cfg.weather ? map.weather || 'clear' : cfg.weather === 'mixed' ? WXS[(R() * WXS.length) | 0] : cfg.weather;
    const mixed = cfg.weather === 'mixed';
    // ---------- Gelände ----------
    const ground = new Float32Array(TW);
    // Höhlen/Tunnel: je Spalte ein Luftraum von cTop bis cBot unter der Oberfläche (cBot <= cTop: keine Höhle).
    // Schwebende Inseln sind Spalten mit Höhle bis ganz nach unten.
    const cTop = new Float32Array(TW), cBot = new Float32Array(TW), ROOF = 14;
    // FLOOR: tiefster Boden. Bei schwebenden Inseln gibt es unten keinen Boden, nur Wasser (unter dem Bild)
    const FLOOR = map.float ? TH + 40 : TH - 6;
    // Sand: oberste Schicht einer Spalte von ground bis sBot (sBot <= ground: kein Sand). Sand rutscht und fällt.
    const sBot = new Float32Array(TW), fH = new Float32Array(TW), fY = new Float32Array(TW), fV = new Float32Array(TW), fS = new Uint8Array(TW), fallCols = new Set(), REP = 1.1;
    let sandOn = false, sandMoved = 0, sandFlip = 0, flyT = 0, softT = 0;
    const airInit = new Uint8Array(TW), darkC = new Uint8Array(TW), srcs = [], pools0 = []; let cellsF = null;   // cellsF: eigene Karte mit Erd-/Wasser-Zellen   // srcs: endlose Lava-/Wasserquellen der Karte   // Karten-Hohlräume mit Himmel dahinter (Brücken)
    { const f = map.gen(R, Math.round(1200 * SIZE), 696 * KT), sx = Math.round(1200 * SIZE) / TW, sy = THL / 696;
      for (let i = 0; i < TW; i++) {
        const g0 = f(i * sx); ground[i] = map.float && g0 > 5000 ? FLOOR : clamp(g0 * sy + OFF, 70 + OFF, TH - 24);
        if (f.cave) { const c = f.cave(i * sx); if (c) { cTop[i] = c[0] * sy + OFF; cBot[i] = c[1] > 5000 ? FLOOR : Math.min(FLOOR, c[1] * sy + OFF); if (c[2] === 'air') airInit[i] = 1; if (c[2] === 'dark') darkC[i] = 1; } }
        if (f.sand) { const d = f.sand(i * sx) * sy; if (d > 1) { sBot[i] = Math.min(ground[i] + d, cBot[i] > cTop[i] + 1 ? cTop[i] - 8 : FLOOR); if (sBot[i] > ground[i] + 1) sandOn = true; } }
      }
      if (f.dirt || f.liq) cellsF = { dirt: f.dirt, liq: f.liq, sx, sy };
      if (f.pools) for (const q of f.pools) pools0.push({ x: q.x / sx, y: q.y * sy + OFF, r: q.r, k: q.k });
      if (f.src) for (const q of f.src) srcs.push({ x: q.x / sx, y: q.y * sy + OFF, k: q.k, r: q.r || 10, acc: 0, left: q.n > 0 ? q.n : Infinity });
      if (sandOn) for (let k = 0; k < 400; k++) if (slumpPass(3, false) < 0.05) break;   // Startgelände ruhig legen
    }   // Karten sind für 1200×696 gebaut und werden skaliert   // Karten sind für 1200×696 gebaut und werden skaliert
    // ---------- Körner-Sand (wie ein Sandbox-Spiel): jede Zelle GC×GC px ist ein Korn ----------
    const GC = 3, GW = Math.ceil(TW / GC), GH = Math.ceil((TH + 40) / GC), G = new Uint8Array(GW * GH), GV = new Uint8Array(GW * GH), gTop = new Int16Array(GW).fill(GH), wTop = new Int16Array(GW).fill(GH);
    const WAT = 5, DIRT = 6, STONE = 7, STEEL = 8, LAV = 9, PLANT = 10;   // 10 = Pflanzen-Pixel (Farbe in GV)   // 9 = Lava (fließt wie Wasser, nur langsam)
    const LSLOW = 0.16;     // 5 = Wasser (1-4 = Sandkörner), 6 = gebaute Erde, 7 = Stein, 8 = Stahl (fallen nicht; Stein/Stahl halten Explosionen aus)
    const WP = [], WPMAX = 1600, WH = 11.5, WRHO0 = 4, WK = 0.022, WKN = 0.046, WNEG = 0.6, WG = 900 / 14400, WVISC = 0.02, WPXS = 0.05, WVMAX = 2.3;
    const wHash = new Map(); let wpOn = false;
    const crMask = new Uint8Array(GW * GH), crMaskL = [];   // Kisten: Wasser kann nicht hinein
    const isS = (id) => { const v = G[id]; return v > 0 && v !== WAT && v !== LAV && v !== PLANT; };
    const CHK = 8, NCH = Math.ceil(GW / CHK), gAct = new Uint8Array(NCH), gNext = new Uint8Array(NCH);
    let gSolid = 0, wTick = 1, rainAcc = 0, evapT = 0, meltAcc = 0, wCan = null, wCtx = null, grainsOn = false, gAcc = 0, gMoves = 0, gFlip = 0, gDirty = null, gDisp = 0, gParts = 0, gQuiet = false, gCan = null, gCtx = null, gPal = null, gPaintWY = null, lavaOn = false, lavaPh = 0, lavaPhT = 0;
    const gAt = (px) => { const g = ground[clamp(Math.round(px), 0, TW - 1)]; if (!grainsOn) return g; const t = gTop[clamp(Math.floor(px / GC), 0, GW - 1)] * GC; return t < g ? t : g; };
    const hasCave = (i) => cBot[i] > cTop[i] + 1;
    const airC = new Uint8Array(TW);   // Hohlraum unter einer Zwergen-Brücke: Luft statt Höhlenwand
    airC.set(airInit);
    // Karten-Höhlen, die seitlich offen sind (z. B. Felsbögen): dahinter Himmel statt dunkler Wand
    if (!map.float) for (let pass = 0; pass < 2; pass++) for (let n = 1; n < TW - 1; n++) {
      const i = pass ? TW - 1 - n : n, j = pass ? i + 1 : i - 1, cv = (k) => cBot[k] > cTop[k] + 1;
      if (!cv(i) || airC[i] || darkC[i]) continue;
      if ((!cv(j) && ground[j] > cTop[i] + 2) || (cv(j) && airC[j] && cBot[j] > cTop[i] + 2 && cTop[j] < cBot[i] - 2)) airC[i] = 1;
    }
    // Riesenhöhle: unter der ursprünglichen Höhlendecke ist überall Höhle (auch unter Schächten und Löchern) → Höhlenwand statt Himmel
    // Unter der ursprünglichen Erdoberfläche ist Erdreich: Löcher, Krater und Tunnel zeigen dort die dunkle Erd-Rückwand statt Himmel.
    // Riesenhöhle: Höhlendecke bzw. Oberkante der Schächte. Schwebende Inseln: keine Rückwand. Felsbögen (Luft-Höhlen): darunter Himmel.
    const bgTop = !map.spawnCave ? (map.float ? null : Float32Array.from(ground, (g, i) => (cBot[i] > cTop[i] + 1 && airC[i] ? Math.max(g, cBot[i]) : g))) : (() => {
      const b = new Float32Array(TW).fill(-1); for (let i = 0; i < TW; i++) if (darkC[i] && cBot[i] > cTop[i] + 1) b[i] = cTop[i];
      let last = -1;
      for (let i = 0; i < TW; i++) { if (b[i] < 0) continue; if (last < 0) b.fill(b[i], 0, i); else if (i - last > 1) { const g0 = ground[last], g1 = ground[i]; for (let k = last + 1; k < i; k++) b[k] = g0 + (g1 - g0) * (k - last) / (i - last); } last = i; }   // Schacht: Höhle beginnt da, wo es runtergeht (Oberkante der Nachbarplatten)
      if (last >= 0) b.fill(b[last], last + 1); else return null;
      return b;
    })();
    // fester Fels an (px, py)?
    const rockAt = (px, py) => { const i = clamp(Math.round(px), 0, TW - 1); return py >= ground[i] && !(hasCave(i) && py > cTop[i] && py < cBot[i]); };
    const grainAt = (px, py) => { if (!grainsOn || py < 0) return false; const gy = Math.floor(py / GC); return gy < GH && isS(gy * GW + clamp(Math.floor(px / GC), 0, GW - 1)); };
    // fester Boden an (px, py)? (Fels oder Sandkorn)
    const solidAt = (px, py) => rockAt(px, py) || grainAt(px, py);
    // Boden unter einem Ding, das bei Höhe py ist (Oberfläche oder Höhlenboden)
    const rockFloor = (px, py) => { const i = clamp(Math.round(px), 0, TW - 1); return hasCave(i) && py >= cTop[i] + 2 ? cBot[i] : ground[i]; };
    const floorAt = (px, py) => {
      const f = rockFloor(px, py); if (!grainsOn) return f;
      const gx = clamp(Math.floor(px / GC), 0, GW - 1), tp = gTop[gx]; if (tp >= GH) return f;
      const ty = tp * GC; if (ty >= py - GC) return ty < f ? ty : f;
      let gy = Math.max(0, Math.floor(py / GC));
      if (gy < GH && isS(gy * GW + gx)) { while (gy > 0 && isS((gy - 1) * GW + gx)) gy--; return Math.min(f, gy * GC); }
      for (gy++; gy < GH && gy * GC < f; gy++) if (isS(gy * GW + gx)) return gy * GC;
      return f;
    };
    const tgAt = (t, px) => floorAt(px, t.y - 3);
    // Boden unter der ganzen Kette: Löcher, die schmaler als die Kette sind, werden überfahren
    const trackAt = (t, px = t.x) => { const w = 14 * t.scale; let g = Infinity; for (let k = -w; k <= w; k += w / 2) g = Math.min(g, tgAt(t, px + k)); return g; };
    const inCave = (t) => t.y > gAt(t.x) + 6 && hasCave(Math.round(clamp(t.x, 0, TW - 1)));   // nur echte Höhle (im Sand eingesunken zählt nicht)
    let waterY = map.water ? OFF + THL * KT * map.water : Infinity, waterVis = null; const lavaY = map.lava ? OFF + THL * KT * map.lava : Infinity;
    let inkY = mode.id === 'ink' ? TH + 10 : Infinity;
    // Meer/Seen der Karte sind Wasserzellen (seaOn); seaRef = ungefähre Meereshöhe für Entscheidungen (Computer, Startplätze, Regen)
    let seaOn = false, seaRef = Infinity, seaT = 0;
    const hazardY = () => Math.min(waterY, seaRef, lavaY, inkY);
    // ---------- Pfützen (Regen sammelt sich) + Schneedecke ----------
    const CS = 4, NC = Math.ceil(TW / CS);
    const pool = new Float32Array(NC), cg = new Float32Array(NC);   // Wassertiefe je Zelle, Boden je Zelle
    const snow = new Float32Array(TW);
    const SNOW_MAX = 22, DROWN = 24;
    let wetK = 0, snowSmoothT = 0;
    if (wx === 'snow') for (let i = 0; i < TW; i++) snow[i] = 9;
    const raining = () => wx === 'rain' || wx === 'thunder';
    const cellOf = (px) => clamp(Math.floor(px / CS), 0, NC - 1);
    function cellGround() { for (let c = 0; c < NC; c++) { let s = 0, n = 0; for (let i = c * CS; i < Math.min(TW, c * CS + CS); i++) { s += ground[i]; n++; } cg[c] = s / n; } }
    cellGround();
    // Wasseroberfläche an Stelle px (Infinity = trocken)
    // Wasser liegt als Zellen im Sand-Gitter (Wert WAT): Oberfläche = oberste Wasserzelle der Spalte
    const poolTop = (px) => { if (!grainsOn) return Infinity; const w = wTop[clamp(Math.floor(px / GC), 0, GW - 1)]; return w < GH && w * GC < gAt(px) - 1 ? w * GC : Infinity; };
    const poolDepth = (px) => { const t = poolTop(px); return t < Infinity ? gAt(px) - t : 0; };
    // Wassertiefe über einem Punkt (auch in Höhlen): zusammenhängende Wasserzellen nach oben zählen
    const wDepthAt = (px, py) => { if (!grainsOn) return 0; const gx = clamp(Math.floor(px / GC), 0, GW - 1); let gy = Math.min(GH - 1, Math.floor((py - 2) / GC)), n = 0; while (gy >= 0 && gy < GH && G[gy * GW + gx] === WAT) { n++; gy--; } return n * GC; };
    const snowAt = (px) => snow[clamp(Math.round(px), 0, TW - 1)];
    const wetCell = (px) => { if (!cellsF || !cellsF.liq) return false; const g = gAt(px); for (let dy = 3; dy < 40; dy += 6) for (const dx of [-18, 0, 18]) if (cellsF.liq((px + dx) * cellsF.sx, (g - dy - OFF) / cellsF.sy)) return true; return false; };   // eigene Karte: gemaltes Wasser/Lava (noch nicht als Zellen da)
    const dryAt = (px, m) => gAt(px) < hazardY() - m && poolDepth(px) < 4 && !srcs.some((q) => Math.abs(q.x - px) < 110) && !wetCell(px);   // nicht neben Lava-/Wasserquellen starten
    // Meer steigt (Karte „Flut“): leere Zellen bis zur neuen Höhe mit Wasser füllen
    function seaRise(dh) {
      const L = Math.max(OFF + THL * 0.35, seaRef - dh), g0 = Math.max(0, Math.floor(L / GC));
      for (let gx = 0; gx < GW; gx++) { const px = gx * GC + 1.5; for (let gy = g0; gy < GH; gy++) { const id = gy * GW + gx; if (rockAt(px, gy * GC + 1.5) || (G[id] && G[id] !== WAT)) break; G[id] = WAT; } gTopCol(gx); }
      seaRef = L; gDirty = null; gCan = null; gWake(0, TW);
    }
    // ungefähre Meereshöhe: Mittelwert der Oberfläche aller tiefen Wasserspalten
    function seaMeasure() {
      const a = []; for (let gx = 0; gx < GW; gx += 2) { const w = wTop[gx]; if (w + 8 < GH && G[(w + 8) * GW + gx] === WAT) a.push(w); }
      if (a.length < GW / 40) { seaRef = Infinity; return; } a.sort((p, q) => p - q); seaRef = a[a.length >> 1] * GC;
    }
    // Karten-Quellen: sprudeln endlos (mit Obergrenze, damit die Karte nicht vollläuft)
    let srcCnt = [0, 0], srcCntT = 9;
    function srcTick(dt) {
      if ((srcCntT += dt) > 1) { srcCntT = 0; let l = 0, w = 0; for (let k = 0; k < G.length; k++) { const v = G[k]; if (v === LAV) l++; else if (v === WAT) w++; } srcCnt = [l, w]; }
      for (const q of srcs) {
        const lav = q.k === 'lava'; if (q.left <= 0 || (lav ? srcCnt[0] : srcCnt[1]) > (lav ? 5200 : 7000)) continue;
        q.acc += dt * q.r;
        while (q.acc >= 1) {
          q.acc -= 1; const gx = clamp(Math.floor(q.x / GC) + ((R() * 3) | 0) - 1, 1, GW - 2);
          // Quelle an der Felsoberfläche: erste freie Zelle über dem Gestein (bei Höhlendecken: direkt darunter)
          let gy = clamp(Math.floor(q.y / GC), 1, GH - 2);
          if (rockAt(gx * GC + 1.5, gy * GC + 1.5)) { let k = 0; while (k++ < 40 && gy > 1 && rockAt(gx * GC + 1.5, gy * GC + 1.5)) gy--; }
          let k2 = 0; while (k2++ < 30 && gy > 1 && G[gy * GW + gx]) gy--;
          const id = gy * GW + gx; if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue;
          G[id] = lav ? LAV : WAT; GV[id] = 0; grainsOn = true; if (lav) lavaOn = true; gMark(gx, gy); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
          if (--q.left <= 0) break;   // Quelle mit begrenzter Menge ist leer
        }
      }
    }
    function waterStep(dt) {
      if (srcs.length && !over) srcTick(dt);
      if (lavaOn) { lavaCool(dt); lavaContact(dt); }
      if (lavaOn && (lavaPhT += dt) > 0.3) {   // Lava-Oberfläche flackert: obere Lavazeilen neu zeichnen
        lavaPhT = 0; lavaPh = (lavaPh + 1) % 7; lavaSeep(); let mt = GH;
        for (let gx = 0; gx < GW; gx++) { const w = wTop[gx]; if (w < mt && w < GH && G[w * GW + gx] === LAV) mt = w; }
        if (mt < GH) { gMark(0, mt); gMark(GW - 1, Math.min(GH - 1, mt + 12)); }
        // Blasen und Rauch an der echten Lava-Oberfläche
        for (let k = 0; k < 3; k++) { const gx = (R() * GW) | 0, w = wTop[gx]; if (w < GH && G[w * GW + gx] === LAV) parts.push(R() < 0.5 ? { x: gx * GC + 1.5, y: w * GC, vx: wind * 8, vy: -25, t: 0, life: 1.6, kind: 'smoke', r: 4 + R() * 4 } : { x: gx * GC + 1.5, y: w * GC, vx: (R() - 0.5) * 30, vy: -60 - R() * 60, t: 0, life: 0.6, kind: 'spark', c: R() < 0.5 ? '#ffb02e' : '#ff5a14', r: 2 }); }
      }
      if (seaOn && (seaT += dt) > 1) { seaT = 0; seaMeasure(); }
      const hz = hazardY();
      // Regen wird echtes Wasser: Tropfen landen als Wasserzellen und fließen zusammen
      if (raining()) { rainAcc += dt * GW * (wx === 'thunder' ? 0.045 : 0.035); while (rainAcc >= 1) { rainAcc--; placeWater(R() * TW); } }
      // Verdunsten und Versickern: dünne Schichten schnell, tiefe Pfützen langsam
      evapT += dt;
      if (evapT > 0.25 && grainsOn) { evapT = 0; const n = Math.ceil(GW / 30), fast = raining() ? 0.12 : 0.5, slow = raining() ? 0.01 : 0.06;
        for (let k = 0; k < n; k++) { const gx = (R() * GW) | 0, gy = wTop[gx]; if (gy >= GH) continue; const id = gy * GW + gx; if (G[id] !== WAT) continue; const thin = !(gy + 1 < GH && G[id + GW] === WAT); if (seaOn && gy + 12 < GH && G[id + 12 * GW] === WAT) continue; if (R() < (thin ? fast : slow)) { G[id] = 0; gTopCol(gx); gMark(gx, gy); gWakeCol(gx); } } }
      // Schnee: fällt, rutscht von steilen Hängen, schmilzt sonst (Schmelzwasser läuft in die Pfützen)
      if (wx === 'snow') {
        const add = 0.2 * dt;
        for (let i = 2; i < TW - 2; i++) {
          if (ground[i] > hz - 4) { snow[i] = 0; continue; }
          const sl = Math.abs(ground[i + 2] - ground[i - 2]) / 4, cap = SNOW_MAX * clamp(1.6 - sl, 0.15, 1);
          snow[i] = Math.min(cap, snow[i] + add * (poolDepth(i) > 1 ? 0 : 1));
        }
      } else {
        const m = (raining() ? 0.6 : wx === 'clear' ? 0.12 : 0.05) * dt;
        for (let i = 0; i < TW; i++) if (snow[i] > 0) { const d = Math.min(snow[i], m); snow[i] -= d; meltAcc += d * 0.35; if (meltAcc >= GC * GC) { meltAcc -= GC * GC; placeWater(i); } }   // Schmelzwasser
      }
      snowSmoothT += dt;
      if (snowSmoothT > 0.4) { snowSmoothT = 0; for (let i = 1; i < TW - 1; i++) snow[i] = snow[i] * 0.6 + (snow[i - 1] + snow[i + 1]) * 0.2; }
      wetK = clamp(wetK + (raining() ? dt / 20 : -dt / 40), 0, 1);
      // Panzer: Schneehaube, Ertrinken
      for (const t of T) {
        if (t.dead) continue;
        if (t.castle) { t.slide = 0; if (t.cx0 != null) t.x = t.cx0; }
        if (grainsOn) plantCrush(t);
        if (ctf) ctfTouch(t);
        if (wx === 'snow') t.snowCap = Math.min(7, (t.snowCap || 0) + dt * 0.35); else t.snowCap = Math.max(0, (t.snowCap || 0) - dt * 0.5);
        if (t.hurt > 0.9) t.snowCap = 0;
        if (t.fallFrom != null) continue;
        // Lava: wer sie berührt, schmilzt. Wasser/Tinte (Pfütze, Meer): wer ganz untergeht, ist raus.
        // Lavasee der Karte schmilzt sofort, Lava darüber (Pfütze vom Lavabrocken, Ufer) brennt nur: 4 Schaden pro Sekunde
        const lavaN = lavaOn ? inLavaCells(t) : t.y > lavaY + 3 ? 99 : 0, inLava = lavaN > 0 && t.y > lavaY + 3;   // schmelzen nur im Lavasee der Karte (unter der Lavalinie)
        // Lava-Zellen: viel mehr Schaden als früher (je tiefer, desto mehr); steckt der Panzer tief drin, schmilzt er sofort (wie Ertrinken im Wasser)
        const lavaDeep = lavaN >= 8 && !t.boss;
        if (lavaN > 0 && !inLava && !t.boss && !lavaDeep) { t.lavaT = (t.lavaT || 0) + 1; if (t.lavaT % 15 === 1) { dealDamage(t, 2 + lavaN, null); t.burnT = 1.5; for (let k = 0; k < 3; k++) parts.push({ x: t.x + (R() - 0.5) * 30, y: t.y - 4, vx: (R() - 0.5) * 40, vy: -70 - R() * 60, t: 0, life: 0.5, kind: 'spark', c: '#ffb02e', r: 2 }); if (t.lavaT % 60 === 1) pop(t.x, t.y - 70, 'Heiß!', '#ff5a1a'); } }
        const pd = wDepthAt(t.x, t.y);
        const dep = Math.max(pd, t.y - waterY, t.y - inkY, 0);
        const inInk = t.y - inkY > t.y - waterY && t.y - inkY >= pd;
        if (dep > 8 && dep <= DROWN * t.scale && !inLava && !t.wetWarn) { t.wetWarn = true; pop(t.x, t.y - 90, inInk ? 'Tinte steigt!' : 'Wasser steigt!', inInk ? '#3d3dbd' : '#2f7fd6'); }
        if (dep < 4) t.wetWarn = false;
        let how = null;
        if (t.boss) {   // Riesenpanzer: Schnorchel! Taucht durch Wasser und Tinte, Lava kitzelt nur
          if (dep > DROWN * t.scale * 0.6 && !t.snorkOk) { t.snorkOk = true; pop(t.x, t.y - 120, 'Schnorchel!', '#2f7fd6'); } if (dep < 4) t.snorkOk = false;
          if (inLava) { t.lavaT = (t.lavaT || 0) + 1; if (t.lavaT % 30 === 1) { dealDamage(t, 6, null); if (R() < 0.5) smoke(t.x, lavaY - 10, 3); } }
          continue;
        }
        if (inLava || lavaDeep) { how = 'lava'; for (let k = 0; k < 26; k++) parts.push({ x: t.x + (R() - 0.5) * 50, y: lavaY, vx: (R() - 0.5) * 160, vy: -80 - R() * 220, t: 0, life: 0.9, kind: 'spark', c: k % 2 ? '#ffb02e' : '#ff5a14', r: 3 }); smoke(t.x, lavaY - 10, 10); }
        else if (dep > DROWN * t.scale) { how = inInk ? 'ink' : 'water'; if (!inInk) splashW(t.x, 8); for (let k = 0; k < 18; k++) parts.push({ x: t.x + (R() - 0.5) * 40, y: t.y - dep, vx: (R() - 0.5) * 80, vy: -60 - R() * 140, t: 0, life: 0.9, kind: 'drop', c: inInk ? '#6a6aff' : '#7fb8ff', r: 2.5 }); }
        if (how) {
          pop(t.x, t.y - 90, how === 'lava' ? 'Geschmolzen!' : 'Untergegangen!', how === 'lava' ? '#e0483e' : how === 'ink' ? '#3d3dbd' : '#2f7fd6');
          t.liq = how; t.shield = 0; dealDamage(t, t.hp + 999, null);
          if (t.dead) { const f = feed[feed.length - 1]; if (f) f.txt = how === 'lava' ? `${t.p.name} ist in der Lava geschmolzen` : how === 'ink' ? `${t.p.name} ist in der Tinte versunken` : `${t.p.name} ist untergegangen`; if (t === cur() && phase === 'aim' && !over) { phase = 'settle'; cpuDrive = null; syncCtrl(); later(nextTurn, 1000); } }
        }
      }
    }
    function wetBlast(cx, cy, r) {
      let puff = 0;
      for (let i = Math.max(0, Math.floor(cx - r * 1.2)); i < Math.min(TW, Math.ceil(cx + r * 1.2)); i++) { const f = 1 - Math.abs(i - cx) / (r * 1.2); if (snow[i] > 0) { puff += snow[i] * f; snow[i] = Math.max(0, snow[i] - snow[i] * f * 1.4); } }
      for (let k = 0; k < Math.min(24, puff / 20); k++) parts.push({ x: cx + (R() - 0.5) * r, y: cy - 6, vx: (R() - 0.5) * 300, vy: -R() * 260 - 40, t: 0, life: 1, kind: 'drop', c: '#ffffff', r: 2 + R() * 2.5 });
    }
    // Hintergrund-Berge (nur Deko)
    const far = [0, 1].map((k) => { const p = R() * 6, a = 40 + R() * 40; return Array.from({ length: 41 }, (_, j) => OFF + THL * (0.42 + k * 0.1) - a * Math.sin(j / 40 * Math.PI * (2 + k) + p) - 20 * Math.sin(j * 1.7 + p)); });
    // Deko am Boden je nach Karte (Bäume, Kakteen, Tannen, Felsen, Laternen, Palmen)
    const PROP = { meadow: ['tree', 'flower', 'tree', 'bush'], twin: ['tree', 'bush', 'flower'], steps: ['bush', 'flower', 'tree'], peaks: ['pine', 'pine', 'rock'], glacier: ['pine', 'rock'], dunes: ['cactus', 'cactus', 'rock'], canyon: ['rock', 'cactus'], mesa: ['rock', 'cactus', 'rock'], volcano: ['dead', 'rock'], moon: ['rock', 'flag'], city: ['lamp', 'lamp', 'bush'], islands: ['palm', 'palm', 'bush'] }[map.theme || map.id] || ['bush'];
    const props = []; for (let px = 30 + R() * 60; px < TW - 30; px += 70 + R() * 110) props.push({ x: px, k: PROP[(R() * PROP.length) | 0], s: 0.95 + R() * 0.55, f: R() < 0.5 ? -1 : 1 });
    const stones = Array.from({ length: Math.round(TW / 22) }, () => ({ x: R() * TW, d: 20 + R() * 200, r: 2 + R() * 4 }));
    const clouds = Array.from({ length: Math.round(6 * SIZE) }, (_, k) => ({ x: R() * TW, y: 50 + R() * 130, s: 0.6 + R() * 0.7, k }));
    const stars = night || dark ? Array.from({ length: 60 }, () => ({ x: R() * TW, y: R() * TH * 0.5, s: R() })) : [];

    // ---------- Arsenal ----------
    let arsenal;
    if (O.arsenal === 'classic') arsenal = CLASSIC.slice();
    else if (O.arsenal === 'few') arsenal = ['ball'];
    else if (O.arsenal === 'deck') { const rest = NORMAL_IDS.filter((id) => id !== 'ball').sort(() => R() - 0.5); arsenal = ['ball', ...rest.slice(0, 9)]; }
    else arsenal = NORMAL_IDS.slice();
    if (mode.id === 'legend') arsenal = ['ball', ...OP_IDS];
    if (O.only && W[O.only]) arsenal = O.only === 'ball' ? ['ball'] : ['ball', O.only];   // Test: alle kämpfen nur mit einer Waffe (Kugel nur fürs Zielen des Computers)   // Modus „Nur Legendär“: Kugel + alle legendären Waffen
    const ammoOf = (id) => (W[id].n === Infinity || O.ammo >= 99 ? Infinity : mode.id === 'legend' && W[id].op ? (W[id].heal ? 1 : 2) * O.ammo : W[id].n * O.ammo);

    // ---------- Panzer ----------
    const T = cfg.players.map((p, i) => {
      const cpu = p.cpu ? clamp(p.cpu, 1, 4) : 0;
      const g = garage(p.name), up = (O.ups && !cpu && !cfg.duel) ? g.up : {};
      const lv = (k) => up[k] || 0;
      const boss = !!p.boss, egg = boss && !!p.egg;   // Easter Egg: Joel als winziger Riesenpanzer
      const hpMax = p.castle && mode.fort ? Math.round(O.hp * (3.2 + 0.8 * cfg.players.filter((q) => q.team === p.team && !q.castle).length)) : p.castle ? Math.round(O.hp * (2.2 + 1.1 * cfg.players.filter((q) => q.team === 1).length)) : (mode.id === 'glass' ? 40 : O.hp) * (boss ? Math.max(3, 1.45 + 1.2 * ((mode.waves ? cfg.players.filter((q) => !q.foe).length : N) - 1)) * (egg ? 2 : 1) : 1) + [0, 10, 20, 30][lv('armor')];
      const fuelMax = O.fuel >= 99 ? 99999 : 100 * O.fuel * SIZE * (1 + [0, 0.25, 0.5, 0.8][lv('engine')]) * (mode.ctf ? 3 : 1);   // Flaggen-Klau: viel mehr Sprit (Weg hin und zurück)
      const ammo = {}; arsenal.forEach((id) => { ammo[id] = ammoOf(id) * (boss && ammoOf(id) !== Infinity ? 2 : 1); });
      if (lv('ammo') >= 1 && ammo.big != null) ammo.big += 1;
      if (lv('ammo') >= 2 && ammo.cluster != null) ammo.cluster += 1;
      if (lv('ammo') >= 3 && ammo.nuke != null) ammo.nuke += 1;
      const ex = [1 + (lv('tools') >= 1) + (lv('tools') >= 3), 1, 1, 1, 1];
      // Klasse: eigene Waffen und mehrere Aktionen pro Zug
      const cl = !boss && mode.coop && p.cls && CLS[p.cls] && CLS[p.cls].id ? CLS[p.cls] : null;
      if (cl) { for (const k in ammo) delete ammo[k]; cl.ars.forEach((id) => { ammo[id] = W[id].n === Infinity ? Infinity : W[id].n * Math.max(1, O.ammo); }); }
      const bossArs = boss && !cpu ? [...arsenal, 'bswarm', 'bcannon', 'bcloud', 'bdash'] : null;   // Spieler steuert den Riesenpanzer: dessen Spezialangriffe als Waffen
      if (bossArs) ['bswarm', 'bcannon', 'bcloud', 'bdash'].forEach((id) => { ammo[id] = W[id].n; });
      return {
        cls: cl ? cl.id : '', ars: cl ? cl.ars.slice() : bossArs, base: cl ? cl.base : 'ball', shots: boss ? 3 : cl ? cl.shots : 1, actN: 0,
        p, i, cpu, boss, foe: !!p.foe, castle: !!p.castle, ammo0: { ...ammo }, team: mode.coop ? (boss || p.foe ? 1 : 0) : mode.teams ? (p.team ?? (i % 2)) : i,
        x: 0, y: 0, vy: 0, ang: 45, pow: 62, hpMax: cl && cl.hp ? Math.round(hpMax * cl.hp) : hpMax, hp: cl && cl.hp ? Math.round(hpMax * cl.hp) : hpMax, fuelMax, fuel: fuelMax,
        shield: Math.max([0, 12, 22, 32][lv('shield')], cl && cl.shield || 0), ammo, ex, healAmt: lv('tools') >= 2 ? 40 : 30, w: cl ? cl.base : 'ball',
        dmgMul: 1 + [0, 0.06, 0.12, 0.18][lv('barrel')], scopeLv: lv('scope'), grab: 34 + [0, 30, 60, 60][lv('magnet')], crateX2: lv('magnet') >= 3,
        bk: p.bk || '', body: boss ? 'crown' : g.body, pat: p.bk ? { sand: 'stripes', rain: 'dots', lava: 'stars' }[p.bk] : boss ? 'gold' : g.pat, scale: p.castle ? 2.2 : egg ? 0.6 : boss ? 1.7 : 1, egg,
        dead: false, score: 0, kills: 0, dmg: 0, deaths: 0, poison: 0, chute: false, scope: false, usedEx: false, hurt: 0, lost: 0, roll: 0, fallFrom: null, lastBy: null, slide: 0, turns: 0,
      };
    });
    let castleWalls = [], ctf = null;
    // Festungskrieg: jedes Team hat eine Festung (Panzer-Objekt t.castle mit team), Münzen fürs Halten und Treffen, Mörser kaufen
    const FORT_R = 5, MCOST = 4;
    let fk = mode.fort ? { coins: [0, 0], acc: [0, 0], last: [0, 0], queue: [] } : null;   // ctf: Flaggen-Klau { base: [x Blau, x Rot], f: [Flagge Blau, Flagge Rot], caps: [0, 0] }
    const CTF_WIN = 3, CTF_R = 20, CTF_COL = ['#4f7cff', '#e0483e'];
    // Startplätze: gleichmäßig verteilt, auf trockenem Boden
    {
      const order = T.map((_, k) => k).sort(() => R() - 0.5);
      order.forEach((ti, k) => {
        let x0 = TW * (0.06 + 0.88 * (k + 0.5) / N) + (R() - 0.5) * TW / N * 0.3;
        const okAt = (xx) => dryAt(xx, 30) && (!map.float || (dryAt(xx - 42, 30) && dryAt(xx + 42, 30)));
        if (!okAt(x0)) { let best = null; for (let s = 0; s < 400; s++) { const xx = 40 + R() * (TW - 80); if (okAt(xx) && T.every((o) => o.i === ti || !o.x || Math.abs(o.x - xx) > 80)) { if (!best || Math.abs(xx - x0) < Math.abs(best - x0)) best = xx; } } if (best != null) x0 = best; }
        T[ti].x = clamp(x0, 40, TW - 40);
      });
      // eigene Startplätze aus dem Karten-Editor (in 1200er-Kartenbreite)
      const fixed = new Set(), bossFix = map.bossX != null && T.some((t) => t.boss);
      if (map.spawns && !cfg.resume) { const sp = map.spawns.map((m) => clamp(m / 1200 * TW, 40, TW - 40)).sort(() => R() - 0.5); T.filter((t) => !(bossFix && t.boss)).forEach((t, k) => { if (k < sp.length) { t.x = sp[k]; fixed.add(t); } }); }
      if (bossFix && !cfg.resume) T.forEach((t) => { if (t.boss) { t.x = clamp(map.bossX / 1200 * TW, 70, TW - 70); fixed.add(t); } });   // Boss-Startplatz aus dem Editor
      // kein Planieren mehr: der Panzer sucht in der Nähe die flachste Stelle und steht auf dem echten Gelände
      T.forEach((t, k) => { if (fixed.has(t)) { t.y = gAt(t.x); return; } t.x = flatSpot(t.x, 70, t); t.y = gAt(t.x); });
      // Riesenhöhle: Start unten in der Höhle (auf dem Höhlenboden), flachste freie Stelle in der Nähe
      if (map.spawnCave && !cfg.resume && !mode.castle && !mode.ctf) T.forEach((t) => {
        const big = (i) => i > 1 && i < TW - 2 && hasCave(i) && cBot[i] - cTop[i] > 90 && cBot[i] < FLOOR - 1;
        let best = null, bs = Infinity;
        for (let r = 80; r <= TW && best == null; r *= 2) for (let xx = Math.max(60, t.x - r); xx <= Math.min(TW - 60, t.x + r); xx += 4) {
          const i = Math.round(xx); if (!big(i - 20) || !big(i) || !big(i + 20)) continue;
          if (srcs.some((q) => Math.abs(q.x - xx) < 170) || T.some((o) => o !== t && o.inCaveSp && Math.abs(o.x - xx) < 110)) continue;
          const sl = Math.abs(cBot[i + 18] - cBot[i - 18]) + Math.abs(cBot[i + 9] - cBot[i - 9]) + Math.abs(xx - t.x) * 0.04;
          if (sl < bs) { bs = sl; best = xx; }
        }
        if (best != null) { t.x = best; t.y = cBot[Math.round(best)]; t.inCaveSp = true; }
      });
      if (mode.castle && !cfg.resume) castleSetup();
      if (fk && !cfg.resume) fortSetup();
      if (mode.ctf && !cfg.resume) ctfSetup();
      T.forEach((t) => { const foe = T.filter((o) => o !== t).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0]; t.ang = foe && foe.x < t.x ? 135 : 45; });
    }
    // Burg erobern: Burg auf einer Seite, Steinmauern links und rechts, Verteidiger drinnen, Angreifer auf der anderen Seite
    function ctfSetup() {
      const pick = (x0) => { let bx = x0; for (let s2 = 0; s2 < 60 && !dryAt(bx, 30); s2++) bx = x0 + (R() - 0.5) * 240; return clamp(bx, 90, TW - 90); };
      const base = [pick(TW * 0.07), pick(TW * 0.93)];
      base.forEach((b) => flat(b, 60));
      ctf = { base, f: [0, 1].map((tm) => ({ team: tm, x: base[tm], y: gAt(base[tm]), home: true, by: null })), caps: [0, 0] };
      [0, 1].forEach((tm) => T.filter((t) => t.team === tm).forEach((t, k) => { t.x = flatSpot(clamp(base[tm] + (tm ? -1 : 1) * (70 + 60 * k), 60, TW - 60), 40, t); t.y = gAt(t.x); }));
    }
    function ctfGoal(t) {
      const mine = ctf.f[t.team], theirs = ctf.f[1 - t.team];
      if (theirs.by === t) return ctf.base[t.team];
      if (!mine.home && !mine.by) return mine.x;   // eigene Flagge liegt herum: zurückholen
      if (mine.by && Math.abs(mine.by.x - t.x) < 900 && R() < 0.6) return mine.by.x;   // Dieb jagen
      if (!theirs.by) return theirs.x;
      return ctf.base[1 - t.team] + (t.team ? 1 : -1) * 0;
    }
    function ctfHome(f) { f.by = null; f.home = true; f.x = ctf.base[f.team]; f.y = gAt(f.x); }
    function ctfTouch(t) {
      if (over) return;
      for (const f of ctf.f) {
        if (f.by) { if (f.by === t) { f.x = t.x; f.y = t.y; } continue; }
        if (Math.abs(t.x - f.x) > 34 * t.scale || Math.abs(t.y - f.y) > 60) continue;
        if (f.team !== t.team) { f.by = t; f.home = false; pop(t.x, t.y - 100, 'Flagge geklaut!', t.p.color); booms.push({ x: f.x, y: f.y - 30, r: 50, t: 0, c: CTF_COL[t.team], ring: true, big: true }); sparkle(t.x, t.y - 30, CTF_COL[t.team]); msg = `${t.p.name} hat die Flagge!`; msgT = 1.6; dirty = true; }
        else if (!f.home) { ctfHome(f); pop(t.x, t.y - 100, 'Flagge zurück!', t.p.color); sparkle(f.x, f.y - 30, CTF_COL[f.team]); dirty = true; }
      }
      const mine = ctf.f[t.team], theirs = ctf.f[1 - t.team];
      if (theirs.by === t && mine.home && Math.abs(t.x - ctf.base[t.team]) < 55) {
        ctf.caps[t.team]++; t.score += 1; ctfHome(theirs);
        msg = `Flagge erobert! Blau ${ctf.caps[0]} : ${ctf.caps[1]} Rot`; msgT = 2.6; shake = Math.max(shake, 16); flash = Math.max(flash, 0.15); dirty = true;
        pop(t.x, t.y - 110, '+1 Flagge!', CTF_COL[t.team]);
        if (ctf.caps[t.team] >= CTF_WIN) later(() => { if (!over) finish(); }, 1800);
        for (let k = 0; k < 8; k++) fxLater(() => { const fx0 = t.x + (R() - 0.5) * 360, fy = t.y - 160 - R() * 200; booms.push({ x: fx0, y: fy, r: 40 + R() * 40, t: 0, c: k % 2 ? CTF_COL[t.team] : '#ffd25a', ring: true, big: true }); for (let j = 0; j < 14; j++) parts.push({ x: fx0, y: fy, vx: (R() - 0.5) * 460, vy: (R() - 0.5) * 460, t: 0, life: 1, kind: 'ember', r: 2 + R() * 2 }); }, 100 + k * 180);
      }
    }
    function drawCtf(tm) {
      for (let tm2 = 0; tm2 < 2; tm2++) {
        const bx = ctf.base[tm2], by = gAt(bx), c = CTF_COL[tm2];
        x.fillStyle = rgba(c, 0.18); x.strokeStyle = rgba(c, 0.8); x.lineWidth = 2; x.beginPath(); x.ellipse(bx, by, 55, 10, 0, 0, Math.PI * 2); x.fill(); x.stroke();
        x.fillStyle = rgba(c, 0.75); x.font = `800 13px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(tm2 ? 'BASIS ROT' : 'BASIS BLAU', bx, by - 86);
      }
      for (const f of ctf.f) {
        if (!f.by) f.y = f.home ? gAt(f.x) : Math.min(f.y + 4, gAt(f.x));
        const k = f.by ? f.by.scale : 1, px = f.by ? f.x - 36 * k : f.x, d = f.by ? -1 : 1, py = f.by ? f.y - 12 * k : f.y, hgt = f.by ? 92 : 70, wv = Math.sin(tm / 200 + f.team) * 3;
        // Pixel-Flagge (fest, weht nicht): 4-px-Blöcke, Stange, Rand dunkler, Licht oben, weißes Kreuz-Abzeichen
        const P = 4, X0 = Math.round(px / P) * P, Y0 = Math.round((py - hgt) / P) * P, sx = (cx) => (d > 0 ? X0 + P + cx * P : X0 - (cx + 1) * P);
        x.fillStyle = '#3a2a1e'; x.fillRect(X0 - 1, Y0, P, Math.round(hgt / P) * P);
        x.fillStyle = '#e8c35a'; x.fillRect(X0 - 2, Y0 - P, P + 2, P);
        const FL = ['DDDDDDDD', 'DLLLLLLD', 'DCCWCCCD', 'DCWWWCCD', 'DCCWCCCD', 'DDDDDDDD'], col = CTF_COL[f.team], pal = { D: shade(col, -0.35), L: shade(col, 0.3), C: col, W: '#ffffff' };
        FL.forEach((row, ry) => { for (let cx = 0; cx < row.length; cx++) { x.fillStyle = pal[row[cx]]; x.fillRect(sx(cx), Y0 + ry * P, P, P); } });
        if (!f.home && !f.by) { x.fillStyle = rgba(CTF_COL[f.team], 0.9); x.font = `700 12px ${FONT}`; x.textAlign = 'center'; x.fillText('Flagge liegt!', px, py - hgt - 12); }
      }
    }
    function castleSetup() {
      const cT = T.find((t) => t.castle); if (!cT) return;
      const side = R() < 0.5 ? 1 : -1;
      let cx = TW / 2 + side * TW * 0.3;
      for (let s2 = 0; s2 < 80 && !dryAt(cx, 30); s2++) cx = TW / 2 + side * TW * (0.2 + R() * 0.2);
      cx = clamp(cx, 260, TW - 260); cT.x = cx; cT.cx0 = cx; cT.side = side;
      flat(cx, 70);
      const g0 = ground[Math.round(cx)];
      castleWalls = [];
      for (const d of [-1, 1]) for (let i = Math.round(cx + d * 165); d > 0 ? i <= cx + 230 : i >= cx - 230; i += d) {
        if (i < 2 || i >= TW - 2) continue;
        const u = Math.abs(i - cx) - 165, prof = clamp(u < 8 ? u / 8 : u > 57 ? (65 - u) / 8 : 1, 0, 1), merl = u > 4 && u < 61 && Math.floor((u - 4) / 8) % 2 === 0 ? 14 : 0, top = Math.min(ground[i], g0) - (96 + merl) * prof;
        if (top < ground[i]) { ground[i] = Math.max(OFF + 60, top); castleWalls.push([i, g0 - ground[i] + 30]); }
      }
      const def = T.filter((t) => t.team === 0 && !t.castle), att = T.filter((t) => t.team === 1);
      def.forEach((t, k) => { t.x = cx + (k % 2 ? 1 : -1) * (78 + 30 * (k >> 1)); t.y = gAt(t.x); });
      att.forEach((t, k) => { let ax = cx - side * (520 + k * 130 + R() * 60); if (ax < 60 || ax > TW - 60) ax = clamp(ax, 60, TW - 60); t.x = flatSpot(ax, 80, t); t.y = gAt(t.x); });
      cT.y = gAt(cx);
    }
    function fortOf(tm) { return T.find((q) => q.castle && q.team === tm); }
    function fortRange(tm) { return tm ? [TW / 2 + 240, TW - 230] : [230, TW / 2 - 240]; }
    function fortWalls(cx, post) {
      const x0 = Math.round(cx), g0 = ground[clamp(x0, 0, TW - 1)];
      for (const d of [-1, 1]) for (let i = x0 + d * 135; d > 0 ? i <= x0 + 178 : i >= x0 - 178; i += d) {
        if (i < 2 || i >= TW - 2) continue;
        const u = Math.abs(i - x0) - 135, prof = clamp(u < 7 ? u / 7 : u > 36 ? (43 - u) / 7 : 1, 0, 1), merl = u > 3 && u < 40 && Math.floor((u - 3) / 7) % 2 === 0 ? 12 : 0, top = Math.min(ground[i], g0) - (70 + merl) * prof;
        if (top < ground[i]) { ground[i] = Math.max(OFF + 60, top); if (post) { if (grainsOn) gNext[Math.floor(i / GC / CHK)] = 1; fortifyCol(i, g0 - ground[i] + 30); } else castleWalls.push([i, g0 - ground[i] + 30]); }
      }
    }
    function fortPlace(tm, cx, post) {
      const f = fortOf(tm); if (!f) return;
      const [a, b] = fortRange(tm); cx = clamp(cx, a, b);
      for (let s2 = 0; s2 < 40 && !dryAt(cx, 30); s2++) cx = clamp(cx + (R() - 0.5) * 200, a, b);
      if (post) { const x0 = Math.round(cx), g = ground[x0]; for (let k = -70; k <= 70; k++) { const i = x0 + k; if (i < 0 || i >= TW) continue; const w = clamp((70 - Math.abs(k)) / 18, 0, 1); ground[i] = g * w + ground[i] * (1 - w); if (grainsOn) gNext[Math.floor(i / GC / CHK)] = 1; } }
      else flat(cx, 70);
      f.off = false; f.x = f.cx0 = cx; f.y = gAt(cx); f.side = tm ? 1 : -1;
      fortWalls(cx, post);
      T.filter((t) => t.team === tm && !t.castle).forEach((t, k) => { t.x = cx + (k % 2 ? 1 : -1) * (72 + 24 * (k >> 1)); t.y = gAt(t.x); t.fallFrom = null; });
      fk.last[tm] = f.hp;
      if (post) {
        liftTanks(); dirty = true; shake = Math.max(shake, 12);
        for (let k = 0; k < 6; k++) fxLater(() => { const bx = cx + (R() - 0.5) * 360, by = f.y - 40 - R() * 120; booms.push({ x: bx, y: by, r: 30 + R() * 30, t: 0, c: CTF_COL[tm], ring: true, big: true }); for (let j = 0; j < 10; j++) parts.push({ x: bx, y: by, vx: (R() - 0.5) * 400, vy: (R() - 0.5) * 400, t: 0, life: 0.9, kind: 'ember', r: 2 + R() * 2 }); }, k * 120);
        pop(cx, f.y - 150, 'Festung steht!', CTF_COL[tm]);
      }
    }
    function fortSetup() {
      // Teams mit Mensch: Festung setzt der erste Mensch selbst (Tippen), Computer-Teams sofort
      for (const tm of [0, 1]) {
        const lead = T.find((t) => t.team === tm && !t.castle && !t.cpu);
        const f = fortOf(tm); if (!f) continue;
        if (lead) { f.off = true; fk.queue.push(tm); const [a, b] = fortRange(tm); T.filter((t) => t.team === tm && !t.castle).forEach((t, k) => { t.x = flatSpot((a + b) / 2 + (k - 1) * 70, 60, t); t.y = gAt(t.x); }); }
        else fortPlace(tm, tm ? TW * 0.8 : TW * 0.2, false);
      }
    }
    function placeLeader() { return fk && fk.queue.length ? T.find((t) => t.team === fk.queue[0] && !t.castle && !t.cpu) : null; }
    function placeAsk() {
      const L = placeLeader(); if (!L) return placeDone();
      phase = 'place'; const [a, b] = fortRange(L.team);
      msg = `${L.p.name}: Tippe auf eure Seite, dort baut ihr die Festung`; msgT = 999; camGoal = camClamp((a + b) / 2 - VW / 2); camHold = 1; syncCtrl();
    }
    function placeAt(px) {
      const L = placeLeader(); if (!L || phase !== 'place') return;
      const tm = fk.queue.shift(); fortPlace(tm, px, true); msgT = 0;
      later(() => { if (fk.queue.length) placeAsk(); else placeDone(); }, 900);
    }
    function placeDone() {
      phase = 'aim'; msg = 'Haltet eure Festung! Treffer und Halten bringen Münzen für Mörser.'; msgT = 2.4; camHold = 0; if (cfg.squads && !cfg.resume) spawnSquads(); syncCtrl(); saveGame(false);
      if (!human()) later(cpuTurn, 900);
    }
    function drawPlace() {
      const L = placeLeader(); if (!L) return; const [a, b] = fortRange(L.team);
      x.fillStyle = rgba(CTF_COL[L.team], 0.12); x.fillRect(a - 60, 0, b - a + 120, TH);
      x.strokeStyle = rgba(CTF_COL[L.team], 0.7); x.lineWidth = 3; x.setLineDash([10, 8]); x.strokeRect(a - 60, OFF, b - a + 120, TH - OFF - 4); x.setLineDash([]);
    }
    // Münzen: Treffer auf die gegnerische Festung (je 15 Schaden 1), Abschuss 2, jede gehaltene Runde 2
    function fortCoins(newRound) {
      for (const tm of [0, 1]) {
        const f = fortOf(tm); if (!f || f.off) continue;
        fk.acc[tm] += Math.max(0, fk.last[tm] - Math.max(0, f.hp)); fk.last[tm] = Math.max(0, f.hp);
        let n = 0; while (fk.acc[tm] >= 15) { fk.acc[tm] -= 15; n++; }
        if (n) { fk.coins[1 - tm] += n; pop(f.x, f.y - 170, `+${n} Münzen für ${tm ? 'Blau' : 'Rot'}`, CTF_COL[1 - tm]); }
      }
      for (const t of T) { if (t.castle) continue; if (t.dead && !t.fkDead) { t.fkDead = true; fk.coins[1 - t.team] += 2; } else if (!t.dead) t.fkDead = false; }
      if (newRound) for (const tm of [0, 1]) { const f = fortOf(tm); if (f && !f.dead) { fk.coins[tm] += 2; pop(f.x, f.y - 190, '+2 Münzen: Festung gehalten', CTF_COL[tm]); } }
    }
    function buyMortar(t) {
      if (!fk || fk.coins[t.team] < MCOST || phase !== 'aim' || over) return;
      fk.coins[t.team] -= MCOST;
      const A = armOf(t); if (!A.includes('mortar')) A.push('mortar'); if (t.ammo.mortar !== Infinity) t.ammo.mortar = (t.ammo.mortar || 0) + 1;
      t.w = 'mortar'; pop(t.x, t.y - 90, 'Mörser gekauft! Schieß ihn dorthin, wo er stehen soll', t.p.color); sparkle(t.x, t.y - 30, '#ffd25a'); syncCtrl();
    }
    function flatSpot(x0, rng, t) {
      let best = x0, bs = Infinity;
      for (let xx = Math.max(40, x0 - rng); xx <= Math.min(TW - 40, x0 + rng); xx += 4) {
        if (!dryAt(xx, 30) || T.some((o) => o !== t && !o.off && o.x && Math.abs(o.x - xx) < 70)) continue;
        const sl = Math.abs(gAt(xx + 18) - gAt(xx - 18)) + Math.abs(gAt(xx + 9) - gAt(xx - 9)) + Math.abs(xx - x0) * 0.04;
        if (sl < bs) { bs = sl; best = xx; }
      }
      return best;
    }
    function flat(cx, half) { const x0 = Math.round(cx), g = ground[clamp(x0, 0, TW - 1)]; for (let k = -half - 18; k <= half + 18; k++) { const xx = x0 + k, w = clamp((half + 18 - Math.abs(k)) / 18, 0, 1); if (map.float && xx >= 0 && xx < TW && Math.abs(ground[xx] - g) > 40) continue; if (xx >= 0 && xx < TW) ground[xx] = g * w + ground[xx] * (1 - w); } }

    // Zielscheiben (Solo-Modus)
    let targets = [], shots = 0;
    if (solo) {
      const me = T[0];
      for (let k = 0; k < 7; k++) {
        let tx = 0; for (let s = 0; s < 50; s++) { tx = 60 + R() * (TW - 120); if (Math.abs(tx - me.x) > 180 && targets.every((q) => Math.abs(q.x - tx) > 70)) break; }
        const air = k % 3 === 2; targets.push({ x: tx, y: air ? gAt(tx) - 140 - R() * 160 : gAt(tx), air, hit: false, bob: R() * 6 });
      }
    }

    // ---------- Zustand ----------
    let turn = T.findIndex(() => true), shells = [], booms = [], parts = [], crates = [], pops = [], flames = [], mines = [], beams = [], bolts = [], feed = [], erasers = [], storms = [], wclouds = [], twisters = [], jets = [], giants = [], turrets = [], fields = [];
    if (!solo) turn = (R() * N) | 0;
    if (mode.coop) turn = T.findIndex((t) => t.team === 0);
    if (mode.castle) turn = T.findIndex((t) => t.team === 1);
    if (fk && T[turn] && T[turn].castle) turn = T.findIndex((t) => !t.castle);
    let wave = 0, waveBreak = 0;   // Wellen-Überleben: aktuelle Welle, Bau-Pause (Züge des Teams bis zur nächsten Welle)
    const WAVES = mode.rush ? 3 : 5;
    let phase = 'aim', raf = 0, last = 0, turnsDone = 0, over = false, msg = '', msgT = 0, shake = 0, flash = 0, settleT = 0, wind = 0, timeLeft = 0;
    // windV: Wind mit Böen (nur fürs Aussehen: Rauch, Regen, Lianen, Fahnen …). Geschosse nutzen weiter den festen Zug-Wind, damit Zielen fair bleibt
    let windV = 0, gustT = 0;
    let dirty = false, keyL = 0, keyR = 0, dragX = null, cpuDrive = null, hill = null, deathOrder = [], rainP = [], ripples = [], resultSent = false;
    const NA = Math.max(1, N - T.filter((t) => t.castle).length), CASTLE_R = 10;   // Burg erobern: Burg hat keinen eigenen Zug
    const totalTurns = scoreMode ? O.rounds * N : solo ? 25 : mode.waves ? 1e9 : mode.castle ? CASTLE_R * NA : fk ? FORT_R * NA : mode.ctf ? CTF_R * N : 60 * N;
    const newWind = () => { const v = (R() * 2 - 1) * windK * (wx === 'storm' ? 2.2 : 1); wind = Math.round(v * 10) / 10; };
    newWind();
    if (mode.id === 'hill') moveHill();
    if (mode.waves && !cfg.resume) T.forEach((t) => { if (t.foe) { t.dead = true; t.off = true; t.hp = 0; } });
    let volcs = [];   // Mini-Vulkane (Waffe 'vulkan'): Krater-Glühen + Rauch, solange Lava kommt
    let shotHits = new Map(), trees = [], pendingFx = 0, scorches = [], barrels = [];
    let planes = [], flags = [];   // Luftangriff: Papierflieger mit Zwerg am Steuer, Fahnen am Fallschirm
    let bugs = [], bugShots = [], squads = [];   // Raupen-Kommando (Wurminfanterie)
    const BUG_W = [
      { n: 'Pistole', hp: 18, cd: 2.0, dmg: 1, sp: 640, g: 0, range: 300, kind: 'b', len: 9, spread: 0.08 },
      { n: 'Bazooka', hp: 12, cd: 12, dmg: 5, sp: 380, g: 70, range: 430, kind: 'rk', r: 20, len: 22, spread: 0.06 },
      { n: 'Minigun', hp: 12, cd: 8, burst: 5, bcd: 0.09, dmg: 1, sp: 720, g: 0, range: 330, kind: 'b', spread: 0.08, len: 20 },
      { n: 'Granatwerfer', hp: 12, cd: 12, dmg: 4, sp: 0, g: 420, range: 380, kind: 'gr', r: 22, len: 18 },
      { n: 'Scharfschützengewehr', hp: 12, cd: 12, dmg: 4, sp: 1150, g: 0, range: 540, kind: 'sn', len: 26, spread: 0.02 },
    ];
    const BUG_NAMES = ['Cpt. Krabbel', 'Bruno', 'Kevin', 'Dieter', 'Lars'];
    const BUG_TALK = {
      go: ['Vorwärts, Raupen!', 'Formation halten!', 'Leise kriechen …', 'Bewegung, Bewegung!', 'Zusammenbleiben!'],
      hold: ['Stellung halten!', 'Nicht nachlassen!', 'Gleich haben wir ihn!', 'Nachladen und weiter!'],
      tgt: (n) => [`Ziel: ${n}!`, `Da ist ${n}! Los!`, `${n} im Visier!`],
      fire: ['Feuer frei!', 'Auf mein Zeichen … FEUER!', 'Gebt alles!', 'Jetzt, Jungs!'],
      ok: ['Jawohl, Captain!', 'Roger!', 'Bin dran!', 'Verstanden!', 'Für die Blätter!', 'Die Knarre ist schwerer als ich …'],
      role: ['Peng!', 'Rakete raus!', 'BRRRRRT!', 'Granate!', 'Ein Schuss, ein Treffer.'],
      cover: ['Deckung!', 'In Deckung!', 'Kopf runter!'],
      wall: ['Mauer! Wir klettern!', 'Rauf da!'],
      down: (n) => [`${n} ist gefallen!`, `Neeein, ${n}!`, 'Mann am Boden!'],
      lead: ['Ich übernehme das Kommando!', 'Hört jetzt auf mich!'],
      win: ['Ziel erledigt!', 'Sauber, Leute!', 'Mission erfüllt!'],
    };
    const pickT = (a) => a[(R() * a.length) | 0];
    // ---------- Gespeichertes Spiel laden ----------
    const S0 = cfg.resume;
    if (S0) {
      const dy = OFF - S0.OFF;
      for (let i = 0; i < TW; i++) ground[i] = clamp((S0.ground[i] ?? ground[i]) + dy, 70 + OFF, FLOOR);
      if (S0.air) S0.air.forEach((i) => { if (i < TW) airC[i] = 1; });
      if (S0.cTop) { S0.cTop.forEach((v, k) => { if (k < TW) cTop[k] = v ? v + dy : 0; }); S0.cBot.forEach((v, k) => { if (k < TW) cBot[k] = v ? Math.min(FLOOR, v + dy) : 0; }); }
      if (S0.sBot) S0.sBot.forEach((v, k) => { if (k < TW) sBot[k] = v ? v + dy : 0; });
      if (bgTop && !map.spawnCave) for (let i = 0; i < TW; i++) bgTop[i] = cBot[i] > cTop[i] + 1 && airC[i] ? Math.max(ground[i], cBot[i]) : ground[i];   // fortgesetztes Spiel: Erdreich ab der gespeicherten Oberfläche
      if (S0.waterY != null && map.water) waterY = S0.waterY + OFF;
      // alte Pfützen (vor 1.40) werden nicht übernommen
      if (S0.snow) S0.snow.forEach((v, k) => { if (k < TW) snow[k] = v; });
      wetK = S0.wetK || 0; arsenal = S0.arsenal || arsenal; if (S0.wx) wx = S0.wx;
      turn = S0.turn; turnsDone = S0.turnsDone; wind = S0.wind; shots = S0.shots || 0; wave = S0.wave || 0; waveBreak = S0.waveBreak || 0;
      T.forEach((q) => { if (q.castle) q.cx0 = q.x; });
      if (S0.fk && fk) { fk.coins = S0.fk.coins; fk.acc = S0.fk.acc; fk.last = S0.fk.last; }
      if (S0.ctf) ctf = { base: S0.ctf.base, caps: S0.ctf.caps, f: S0.ctf.f.map((f) => ({ ...f, y: f.y + OFF, by: f.by >= 0 ? T[f.by] : null })) };
      inkY = S0.inkY == null ? Infinity : S0.inkY + OFF;
      hill = S0.hill || null;
      if (solo && S0.targets) targets = S0.targets.map((q) => ({ ...q, y: q.y + dy }));
      scorches = (S0.scorches || []).map((q) => ({ ...q, y: q.y + dy }));
      crates = (S0.crates || []).map((c) => ({ ...c, y: c.y + dy }));
      restoreBugs(S0.bugs || [], dy);
      barrels = (S0.barrels || []).map((b) => ({ x: b.x, y: b.y + dy }));
      mines = (S0.mines || []).map((m) => ({ ...m, y: m.y + dy, o: T[m.o] || null }));
      trees = (S0.trees || []).map((tr) => ({ ...tr, o: T[tr.o] }));
      S0.tanks.forEach((q, k) => {
        const t = T[k]; if (!t) return;
        Object.assign(t, q, { y: q.y + dy, lastBy: q.lastBy != null ? T[q.lastBy] : null, burn: 0, usedEx: false, scope: false, chute: false, fallFrom: null, vy: 0, slide: 0, hurt: 0, lost: 0 });
        t.ammo = {}; Object.entries(q.ammo).forEach(([id, n]) => { t.ammo[id] = n < 0 ? Infinity : n; });
      });
      deathOrder = (S0.deathOrder || []).map((i) => T[i]).filter(Boolean);
    }
    if (S0 && S0.grains) { sBot.fill(0); sandOn = false; grainsDecode(S0.grains, OFF - S0.OFF); lavaOn = G.includes(LAV); if (S0.sea) { seaOn = true; seaRef = waterY; waterY = Infinity; } else seaFill(); grainsInit(false); } else { convertSand(); seaFill(); lavaFill(); grainsInit(!S0); }
    let plantsDone = false;   // Pflanzen werden beim ersten Bild in Pixel umgewandelt (dann ist die Zeichenfläche bereit)
    // Meer der Karte als Pixelwasser: alles unter der Wasserlinie, was nicht Fels ist, wird Wasserzelle
    // ---------- Pflanzen als Teil der Karte: Pixel im Raster (Wasser fließt drumherum, Panzer fahren sie platt) ----------
    const plantPal = [];
    const plantOwn = new Int16Array(GW * GH);   // welche Pflanze (Index+1) diese Zelle ist
    function plantsToCells() {
      const PL = ['tree', 'bush', 'flower', 'pine', 'cactus', 'dead', 'palm'];
      const can = document.createElement('canvas'); can.width = GW; can.height = GH; const c = can.getContext('2d', { willReadFrequently: true });
      c.setTransform(1 / GC, 0, 0, 1 / GC, 0, 0); c.imageSmoothingEnabled = false;
      const main = x; x = c; let any = false;
      try {
        props.forEach((q, qi) => {
          if (q.gone || !PL.includes(q.k)) return;
          const hw = 8 * q.s, g = Math.max(gAt(q.x - hw), gAt(q.x), gAt(q.x + hw)); if (g >= TH - 4) return;
          const sw = 0, k = q.k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, GW, GH); c.setTransform(1 / GC, 0, 0, 1 / GC, 0, 0);
          x.save(); x.translate(q.x, g + 3); x.scale(q.s * q.f, q.s); x.strokeStyle = ink; x.lineWidth = 1.6; x.lineCap = 'round'; x.lineJoin = 'round';
          const blob = (cx, cy, r, cc) => { x.fillStyle = cc; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.stroke(); };
          if (k === 'tree') { x.fillStyle = '#a87a4a'; x.fillRect(-2.5, -18, 5, 18); x.strokeRect(-2.5, -18, 5, 18); blob(sw, -26, 11, '#4fae5a'); blob(-7 + sw, -20, 7, '#3f9a4b'); blob(7 + sw, -21, 7, '#5cbf63'); }
          else if (k === 'bush') { blob(-6, -5, 7, '#3f9a4b'); blob(5, -6, 8, '#4fae5a'); blob(0, -10, 6, '#5cbf63'); }
          else if (k === 'flower') { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(sw, -8, sw, -14); x.stroke(); blob(sw, -16, 3.5, ['#ff6b8a', '#f2b632', '#a46bff'][Math.round(q.x) % 3]); }
          else if (k === 'pine') { x.fillStyle = '#7a5a35'; x.fillRect(-2, -8, 4, 8); [[-13, -8, -24], [-10, -18, -34], [-7, -28, -42]].forEach(([w0, y0, y1]) => { x.fillStyle = '#2f7a4b'; x.beginPath(); x.moveTo(w0 + sw * 0.3, y0); x.lineTo(sw, y1); x.lineTo(-w0 + sw * 0.3, y0); x.closePath(); x.fill(); x.stroke(); }); if (wx === 'snow' || map.id === 'glacier' || map.id === 'peaks') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-4 + sw, -38); x.lineTo(sw, -42); x.lineTo(4 + sw, -38); x.closePath(); x.fill(); } }
          else if (k === 'cactus') { x.fillStyle = '#5c9e3f'; x.beginPath(); x.roundRect(-4, -30, 8, 30, 4); x.fill(); x.stroke(); x.beginPath(); x.roundRect(-13, -22, 6, 12, 3); x.fill(); x.stroke(); x.beginPath(); x.roundRect(7, -26, 6, 10, 3); x.fill(); x.stroke(); }
          else if (k === 'dead') { x.strokeStyle = '#3a2f2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.moveTo(0, -16); x.lineTo(-8, -24); x.moveTo(0, -20); x.lineTo(7, -28); x.stroke(); }
          else if (k === 'palm') { x.strokeStyle = '#8a6a3a'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(4, -18, 2 + sw, -36); x.stroke(); x.strokeStyle = '#2f9e5b'; x.lineWidth = 3; for (const a of [-2.6, -2, -1.2, -0.5]) { x.beginPath(); x.moveTo(2 + sw, -36); x.quadraticCurveTo(2 + sw + Math.cos(a) * 12, -36 + Math.sin(a) * 12 - 4, 2 + sw + Math.cos(a) * 20, -36 + Math.sin(a) * 6 + 6); x.stroke(); } }
          x.restore();
          const ax = Math.max(0, Math.floor((q.x - 40 * q.s) / GC)), bx = Math.min(GW - 1, Math.ceil((q.x + 40 * q.s) / GC)), ay = Math.max(0, Math.floor((g - 70 * q.s) / GC)), by = Math.min(GH - 1, Math.ceil((g + 6) / GC));
          if (bx < ax || by < ay) return;
          const w = bx - ax + 1, d = c.getImageData(ax, ay, w, by - ay + 1).data; q.cells = [];
          for (let yy = ay; yy <= by; yy++) for (let xx = ax; xx <= bx; xx++) { const j = ((yy - ay) * w + xx - ax) * 4, id = yy * GW + xx; if (d[j + 3] < 150 || G[id] || rockAt(xx * GC + 1.5, yy * GC + 1.5)) continue; G[id] = PLANT; GV[id] = 0; plantOwn[id] = qi + 1; q.cells.push(id); }
          q.lost = 0; any = q.cells.length > 0 || any;
        });
      } finally { x = main; }
      if (any) grainsOn = true;
    }
    // Pflanze ganz weg: Form verschwindet (Wasser fließt nach), Blätter fliegen
    function plantKill(q, sp = 1) {
      if (!q || q._dead) return; q._dead = true; q.gone = true;
      const leaf = q.k === 'dead' ? '#3a2f2a' : q.k === 'flower' ? '#ff6b8a' : q.k === 'cactus' ? '#5c9e3f' : '#4fae5a';
      let n = 0; for (const id of q.cells || []) { if (G[id] !== PLANT || plantOwn[id] !== props.indexOf(q) + 1) continue; const gx = id % GW, gy = (id / GW) | 0; G[id] = 0; plantOwn[id] = 0; gMark(gx, gy); gWakeCol(gx);
        if (n++ % 4 === 0 && parts.length < 1300) parts.push({ x: gx * GC + 1.5, y: gy * GC + 1.5, vx: (Math.random() - 0.5) * 140 * sp, vy: -50 - Math.random() * 110 * sp, t: 0, life: 1, kind: 'chunk', r: 1.4 + Math.random() * 1.6, rot: Math.random() * 6, c: n % 3 === 0 && q.k !== 'flower' ? '#a87a4a' : leaf }); }
    }
    // Panzer fahren Pflanzen platt, Explosionen reißen sie weg; was nicht mehr auf etwas steht, fällt auseinander
    function plantBreak(id, sp = 1) {
      const q = props[plantOwn[id] - 1];
      if (q) { q.lost = (q.lost || 0) + 1; if (q.lost > Math.max(2, (q.cells ? q.cells.length : 10) * 0.15)) { plantKill(q, sp); return; } }
      const gx = id % GW, gy = (id / GW) | 0; G[id] = 0; GV[id] = 0; plantOwn[id] = 0; gMark(gx, gy); gWakeCol(gx);
    }
    function plantCrush(t) {
      const s = t.scale, x0 = Math.floor((t.x - 24 * s) / GC), x1 = Math.ceil((t.x + 24 * s) / GC), y0 = Math.floor((t.y - 26 * s) / GC), y1 = Math.floor((t.y + 1) / GC);
      for (let gy = Math.max(0, y0); gy <= Math.min(GH - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(GW - 1, x1); gx++) { const id = gy * GW + gx; if (G[id] === PLANT) plantBreak(id, 0.6); }
    }
    function plantLoose(a, b) {   // Pflanzen-Pixel, die nicht mehr (über andere Pflanzen-Pixel) auf Boden stehen, brechen ab
      a = Math.max(0, a - 20); b = Math.min(GW - 1, b + 20);
      const solidBelow = (gx, gy) => { if (gy + 1 >= GH) return true; const v = G[(gy + 1) * GW + gx]; return (v && v !== WAT && v !== LAV && v !== PLANT) || rockAt(gx * GC + 1.5, (gy + 1) * GC + 1.5); };
      const seen = new Set(), st = [];
      for (let gy = 0; gy < GH; gy++) for (let gx = a; gx <= b; gx++) { const id = gy * GW + gx; if (G[id] === PLANT && solidBelow(gx, gy)) { seen.add(id); st.push(id); } }
      while (st.length) { const id = st.pop(), gx = id % GW; for (const o of [-GW - 1, -GW, -GW + 1, -1, 1, GW - 1, GW, GW + 1]) { const n = id + o, nx = n % GW; if (n < 0 || n >= G.length || Math.abs(nx - gx) > 1 || nx < a || nx > b) continue; if (G[n] === PLANT && !seen.has(n)) { seen.add(n); st.push(n); } } }
      for (let gy = 0; gy < GH; gy++) for (let gx = a; gx <= b; gx++) { const id = gy * GW + gx; if (G[id] === PLANT && !seen.has(id)) plantBreak(id, 0.4); }
    }
    // Lava der Karte als Pixel-Lava: alles unter der Lavalinie, was nicht Fels ist, wird Lavazelle (fließt langsam nach)
    function lavaFill() {
      if (!(lavaY < TH)) return;
      const g0 = Math.max(0, Math.ceil(lavaY / GC));
      for (let gx = 0; gx < GW; gx++) { const px = gx * GC + 1.5; for (let gy = g0; gy < GH; gy++) { const id = gy * GW + gx; if (!G[id] && !rockAt(px, gy * GC + 1.5)) G[id] = LAV; } }
      lavaOn = true; grainsOn = true;
    }
    // Unter der Lavalinie liegt überall Lava im Fels: wird ein Krater bis darunter gesprengt, quillt sie langsam von unten nach
    function lavaSeep() {
      for (let gx = 1; gx < GW - 1; gx++) {
        const g = ground[clamp(Math.round(gx * GC + 1.5), 0, TW - 1)]; if (g <= lavaY + GC) continue;
        let gy = Math.min(GH - 1, Math.floor(g / GC) - 1); while (gy >= 0 && G[gy * GW + gx] && gy * GC + 1.5 > lavaY) gy--;
        if (gy < 0 || gy * GC + 1.5 <= lavaY) continue; const id = gy * GW + gx; if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue;
        G[id] = LAV; grainsOn = true; gMark(gx, gy); gWakeCol(gx); gTopCol(gx);
      }
    }
    // Wasser neben Lava: Wasser verdampft, die Lava erstarrt oft zu Stein
    function lavaTouch(gx, gy) {
      for (const [ax, ay] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const nx = gx + ax, ny = gy + ay; if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue;
        const nid = ny * GW + nx; if (G[nid] !== LAV) continue;
        G[nid] = STONE; GV[nid] = 1; gMark(nx, ny); gWakeCol(nx);
        for (let k = 0; k < 2; k++) if (Math.random() < 0.6) parts.push({ x: gx * GC + 1.5, y: gy * GC, vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 50, t: 0, life: 1.3, kind: 'steam', r: 3 + Math.random() * 4 });   // zischt: viel Dampf
        if (Math.random() < 0.3) parts.push({ x: gx * GC + 1.5, y: gy * GC, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, t: 0, life: 0.5, kind: 'drop', c: '#cfe8ff', r: 1.2 });
        return true;
      }
      return false;
    }
    // Steckt ein Panzer in Lavazellen?
    function inLavaCells(t) {
      if (!lavaOn) return 0; let n = 0;
      const gy0 = Math.floor((t.y - 12 * t.scale) / GC), gy1 = Math.floor((t.y - 1) / GC);
      for (const ox of [-10, 0, 10]) { const gx = clamp(Math.floor((t.x + ox * t.scale) / GC), 0, GW - 1); for (let gy = Math.max(0, gy0); gy <= Math.min(GH - 1, gy1); gy++) if (G[gy * GW + gx] === LAV) n++; }
      return n;
    }
    function seaFill() {
      if (!(waterY < TH)) return;
      const g0 = Math.max(0, Math.ceil(waterY / GC));
      for (let gx = 0; gx < GW; gx++) { const px = gx * GC + 1.5; for (let gy = g0; gy < GH; gy++) { const id = gy * GW + gx; if (!G[id] && !rockAt(px, gy * GC + 1.5)) G[id] = WAT; } }
      seaOn = true; seaRef = waterY; waterY = Infinity; grainsOn = true;
    }
    // ---------- Spiel speichern (Platz für ein laufendes Spiel) ----------
    const canSave = !cfg.duel && !cfg.noSave;
    function snapshot() {
      const r1 = (v) => Math.round(v * 10) / 10;
      return {
        v: 1, time: Date.now(), ctx: cfg.saveCtx || null, cfg: { players: cfg.players, mode: mode.id, map: map.id, weather: cfg.weather, opts: O },
        OFF, ground: Array.from(ground, r1), cTop: Array.from(cTop, r1), cBot: Array.from(cBot, r1), air: Array.from(airC).flatMap((v, i) => (v ? [i] : [])), sBot: sandOn ? Array.from(sBot, r1) : null, grains: grainsOn ? grainsEncode() : null, waterY: seaOn ? (seaRef === Infinity ? null : seaRef - OFF) : waterY === Infinity ? null : waterY - OFF, sea: seaOn ? 1 : 0, pool: Array.from(pool, r1), snow: Array.from(snow, r1), wetK, arsenal, wx,
        turn, turnsDone, wind, shots, wave, waveBreak, fk: fk ? { coins: fk.coins, acc: fk.acc, last: fk.last } : null, ctf: ctf ? { base: ctf.base, caps: ctf.caps, f: ctf.f.map((f) => ({ team: f.team, x: f.x, y: f.y - OFF, home: f.home, by: f.by ? f.by.i : -1 })) } : null, inkY: inkY === Infinity ? null : inkY - OFF, hill, targets: solo ? targets : null, scorches: scorches.slice(-20),
        bugs: bugs.filter((b) => !b.dead && !b.para).map((b) => ({ x: Math.round(b.x), y: Math.round(b.y), o: b.o ? T.indexOf(b.o) : -1, role: b.role, hp: b.hp, cap: b.cap ? 1 : 0, sq: squads.indexOf(b.sq) })),
        crates: crates.filter((c) => !c.fall && !c.gone), barrels: barrels.map((b) => ({ x: b.x, y: b.y })), mines: mines.filter((m) => !m.gone).map((m) => ({ x: m.x, y: m.y, armed: m.armed, o: m.o ? m.o.i : -1 })),
        trees: trees.map((tr) => ({ x: tr.x, o: tr.o.i, left: tr.left, grow: tr.grow })), deathOrder: deathOrder.map((t) => t.i),
        tanks: T.map((t) => ({ x: t.x, y: t.y, ang: t.ang, pow: t.pow, hp: t.hp, hpMax: t.hpMax, fuel: t.fuel, fuelMax: t.fuelMax, shield: t.shield, ex: t.ex, w: t.w, dead: t.dead, off: t.off || 0, score: t.score, kills: t.kills, dmg: t.dmg, deaths: t.deaths, poison: t.poison, liq: t.liq || null, sinkK: t.sinkK || 0, turns: t.turns, lotto: t.lotto || null, deathTurn: t.deathTurn, lastBy: t.lastBy ? t.lastBy.i : null,
          ammo: Object.fromEntries(Object.entries(t.ammo).map(([id, n]) => [id, n === Infinity ? -1 : n])) })),
      };
    }
    const calm = () => phase === 'aim' && !over && !shells.some((s) => !s.dead) && pendingFx === 0 && !flames.length;
    function saveGame(manual) {
      if (!canSave) return false;
      if (!calm()) { if (manual) toast('Speichern geht, sobald alles ruhig ist'); return false; }
      try { localStorage.setItem('tkSave', JSON.stringify(snapshot())); if (manual) toast('Spiel gespeichert. Im Panzer-Menü geht es weiter.'); return true; }
      catch (e) { if (manual) toast('Speichern hat nicht geklappt (Speicher voll?)'); return false; }
    }
    function moveHill() { let hx = TW / 2; for (let s = 0; s < 40; s++) { hx = 120 + R() * (TW - 240); if (dryAt(hx, 30)) break; } hill = { x: hx, w: 150, t: 0 }; }

    // ---------- Oberfläche ----------
    // Zielbereich: normal 0–180°, Sniper bis 60° nach unten; auf einer Schräge darf man zur abfallenden Seite so weit nach unten zielen, wie der Hang geneigt ist (+5°)
    const slopeDeg = (t) => (t && !t.dead ? Math.round(tilt(t) * 180 / Math.PI) : 0);
    const angLo = (t) => Math.min(t && t.cls === 'sniper' ? -60 : 0, slopeDeg(t) > 3 ? -(slopeDeg(t) + 5) : 0);
    const angHi = (t) => Math.max(t && t.cls === 'sniper' ? 240 : 180, slopeDeg(t) < -3 ? 180 - slopeDeg(t) + 5 : 180);
    const angIn = h('input.tkrange', { type: 'range', min: 0, max: 180, step: 1, 'aria-label': 'Winkel' });
    const powIn = h('input.tkrange', { type: 'range', min: 10, max: 100, step: 1, 'aria-label': 'Kraft' });
    const angV = h('b'), powV = h('b');
    const mv = (ic, lab) => h('button.ewmove', { 'aria-label': lab, title: lab }, icon(ic));
    const bL = mv('left', 'Nach links fahren'), bR = mv('right', 'Nach rechts fahren');
    const fuelBar = h('span.tkbar.tkfuelbar', null, h('i')), fuelV = h('b');
    const fuelBox = h('div.tkfuel', null, h('small', { text: 'Sprit' }), fuelV, fuelBar);
    const exSeg = h('div.tkextras');
    const wCv = h('canvas.tkwglyph', { width: 64, height: 64 });
    const wName = h('b'), wAmmo = h('small');
    const weapBtn = h('button.tkweapbtn', { 'aria-label': 'Waffe wählen', on: { click: () => togglePanel() } }, wCv, h('span.tkwtx', null, wName, wAmmo), icon('chev-down'));
    const fireBtn = h('button.btn.primary.tkfire', null, icon('target'), h('span', { text: 'Feuer!' }));
    const endBtn = h('button.btn.tkendbtn', { hidden: true, title: 'Restliche Aktionen auslassen', on: { click: () => { if (canAct()) endActs(); } } }, icon('check'), h('span', { text: 'Zug beenden' }));
    const tip = h('small.ewtip');
    const plEls = T.map((t) => {
      const bar = h('span.tkbar', null, h('i', { style: { background: t.p.color } }));
      const sc = h('em.tkpsc'), sh = h('span.tkshield', null, icon('shield'), h('span'));
      const el = h('div.tkpl', { style: { '--pc': t.p.color } }, h('div.tkhprow', null, chip(t.p), t.cls ? h('em.tkclstag', { text: CLS[t.cls].short }) : null, sh, sc), bar);
      return { el, bar, sc, sh };
    });
    const windCv = h('canvas.tkwindcv', { width: 112, height: 44 });
    const infoTop = h('b'), infoSub = h('small'), timerEl = h('span.tktimer');
    const saveBtn = cfg.duel || cfg.noSave ? null : h('button.icbtn.tksavebtn', { 'aria-label': 'Spiel speichern', title: 'Spiel speichern', on: { click: () => saveGame(true) } }, icon('save'));
    const info = h('div.tkinfo', null, h('div.tkinfotx', null, infoTop, infoSub), windCv, timerEl, saveBtn);
    const hud = h('div.hshud.tkhud2', null, h('div.tkplayers' + (N > 4 ? '.many' : ''), null, ...plEls.map((e) => e.el)), info);
    const ctrl = h('div.tkctrl.ewctrl.tkctrl2.tkctrl3', null,
      h('div.tkdrive', null, bL, bR, fuelBox),
      h('label.tklab', null, h('small', { text: 'Winkel' }), angV, angIn),
      h('label.tklab', null, h('small', { text: 'Kraft' }), powV, powIn),
      weapBtn, exSeg, fireBtn, endBtn, tip);
    const host = h('div.tkfield.ewfield');
    const panel = h('div.tkwpanel', { hidden: true });
    const dwm = h('div.tkdwm', { hidden: true });   // Bau-Zwerge: Auftrag wählen
    const wrap = h('div.hswrap.tkwrap', null, hud, host, ctrl);
    fx.stage.append(wrap);
    const C = canvasBox(host); let x = C.x;
    const pbar = h('div.tkpbar', { hidden: true });   // Bau-Zwerge selbst malen: Leiste
    host.append(panel, dwm, pbar);
    let U = 1, ox = 0, oy = 0;
    // Kamera: zeigt einen Ausschnitt der Breite VW, fährt mit Panzer und Geschoss mit. camHold = Nutzer hat selbst verschoben
    let camHoldY = 0, panLastY = 0, camX = 0, camGoal = 0, camHold = 0, panPtr = null, panLast = 0, camY = Math.max(0, TH - VH), camGoalY = camY;
    const camClampY = (v) => clamp(v, 0, Math.max(0, TH - VH));
    const bigMap = TW > VW + 2;
    const camClamp = (v) => clamp(v, 0, Math.max(0, TW - VW));
    const mmRect = () => { const w = Math.min(C.cw - 24, 420), hh = 30; return { x: (C.cw - w) / 2, y: oy + VH * U - hh - 8, w, h: hh }; };
    const cur = () => T[turn];
    const human = () => !cur().cpu;
    let netNow = null, netL = 0, netR = 0;   // Online: Eingaben eines Gastes (netNow = gerade handelnder Gast)
    let netCv = null, netCx = null, netF = 0;   // Online: kleines Bild nur vom Spielfeld (1280 px breit) statt der ganzen großen Leinwand → flüssig am Handy
    const canAct = () => phase === 'aim' && human() && !over && (!cur().p.net || netNow === cur().p.net);
    const armOf = (t) => t.ars || arsenal;
    const dashGone = (t, id) => W[id].dash && t.dashT === turnsDone;
    const avail = (t) => (mode.id === 'lotto' ? [t.lotto || 'ball'] : armOf(t).filter((id) => t.ammo[id] > 0 && !dashGone(t, id)));
    const isFoe = (a, b) => a !== b && a.team !== b.team;

    function syncCtrl() {
      const t = cur(), dis = !canAct();
      angIn.min = String(angLo(t)); angIn.max = String(angHi(t)); if (t.ang < angLo(t)) t.ang = angLo(t); if (t.ang > angHi(t)) t.ang = angHi(t); angIn.value = String(Math.round(t.ang)); powIn.value = String(Math.round(t.pow)); angV.textContent = `${Math.round(t.ang)}°`; powV.textContent = String(Math.round(t.pow));
      const w = W[t.w];
      glyph(wCv.getContext('2d'), w, 64, dark);
      wName.textContent = w.name; wAmmo.textContent = mode.id === 'lotto' ? 'Lotto-Waffe' : t.ammo[t.w] === Infinity ? 'unbegrenzt' : `noch ${t.ammo[t.w]}`;
      weapBtn.disabled = dis || mode.id === 'lotto';
      exSeg.replaceChildren(...EXTRAS.map((e, k) => h('button.tkex', { disabled: dis || !t.ex[k] || t.usedEx || (e.id === 'fuel' && O.fuel >= 99), title: `${e.name}: ${e.d} (${t.ex[k]})`, 'aria-label': e.name, on: { click: () => useExtra(t, k) } },
        icon(e.ic), h('span', { text: e.name }), h('em', { text: String(t.ex[k]) }))),
        h('button.tkex.tkdwbtn', { disabled: dis || (t.bt === turnsDone && !fk), title: 'Bau-Zwerge: bauen einen Weg, einen Bunker oder einen Schutzwall (unbegrenzt, einmal pro Zug)', 'aria-label': 'Bau-Zwerge', on: { click: () => toggleDwarfMenu() } }, dwarfIcon(), h('span', { text: 'Bau-Zwerge' }), h('em', { text: '∞' })));
      if (dis && !dwm.hidden) dwm.hidden = true;
      [angIn, powIn, fireBtn].forEach((el) => { el.disabled = dis; });
      endBtn.hidden = !(canAct() && t.shots > 1 && t.actN > 0);
      [bL, bR].forEach((el) => { el.disabled = dis || t.fuel <= 0; });
      fuelV.textContent = O.fuel >= 99 ? '∞' : String(Math.max(0, Math.round(t.fuel)));
      fuelBar.firstChild.style.width = `${clamp(t.fuel / t.fuelMax * 100, 0, 100)}%`;
      ctrl.style.setProperty('--pc', t.p.color);
      tip.textContent = (canAct() && t.shots > 1 ? `Aktion ${t.actN + 1} von ${t.shots}. ` : '') + (t.p.net && !over ? `${t.p.name} (online) ist dran …` : !human() ? `${t.p.name} (Computer) ist dran …` : phase === 'paint' ? 'Mit Stift oder Finger malen: Rot wird abgebaut, Grün wird gebaut. Nur im Kreis.' : phase !== 'aim' ? '' : t.fuel > 0 ? 'Pfeile halten oder Panzer ziehen: fahren. Aufs Feld tippen: zielen.' : 'Sprit leer. Aufs Feld tippen: zielen, dann Feuer!');
      const lead = leader();
      plEls.forEach((e, k) => {
        const q = T[k];
        e.bar.firstChild.style.width = `${clamp(q.hp / q.hpMax * 100, 0, 100)}%`;
        e.el.classList.toggle('on', k === turn); e.el.classList.toggle('dead', q.dead); e.el.style.display = q.off ? 'none' : '';
        e.sh.hidden = !(q.shield > 0); e.sh.lastChild.textContent = String(Math.round(q.shield));
        e.sc.hidden = !scoreMode && !solo; e.sc.textContent = solo ? `${shots} Schüsse` : `${Math.round(q.score)}${mode.id === 'bounty' && lead === q ? ' ★' : ''}`;
      });
      infoTop.textContent = mode.name;
      const roundNo = Math.min(Math.floor(turnsDone / Math.max(1, NA)) + 1, scoreMode ? O.rounds : mode.castle ? CASTLE_R : fk ? FORT_R : mode.ctf ? CTF_R : 999);
      infoSub.textContent = mode.rush ? (waveBreak ? `Bau-Pause vor Boss ${wave + 1}` : `Boss ${wave}/${WAVES}`) : ctf ? `Flaggen Blau ${ctf.caps[0]} : ${ctf.caps[1]} Rot · Runde ${roundNo}/${CTF_R}` : fk ? `Runde ${roundNo}/${FORT_R} · Münzen Blau ${fk.coins[0]} · Rot ${fk.coins[1]}` : mode.castle ? `Runde ${roundNo}/${CASTLE_R} · Burg ${Math.max(0, Math.round(T.find((q) => q.castle).hp))} Leben` : mode.waves ? (waveBreak ? `Bau-Pause vor Welle ${wave + 1}` : `Welle ${wave}/${WAVES} · ${T.filter((q) => q.team === 1 && !q.dead).length} Gegner`) : solo ? `${targets.filter((q) => q.hit).length} von ${targets.length} Scheiben · ${wxName()}` : `${map.name} · ${wxName()} · ${scoreMode ? `Runde ${roundNo}/${O.rounds}` : `Runde ${roundNo}`}`;
      drawWind();
      timerEl.hidden = !(O.timer && human() && phase === 'aim' && !over);
    }
    const wxName = () => ({ clear: 'Klar', rain: 'Regen', snow: 'Schnee', storm: 'Sturm', fog: 'Nebel', thunder: 'Gewitter' })[wx];
    function drawWind() {
      const c = windCv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 56, 22);
      c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 2; c.lineCap = 'round'; c.font = `700 12px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (Math.abs(wind) < 0.05) { c.fillText('windstill', 28, 11); return; }
      const L = clamp(Math.abs(wind) / 2.6, 0.15, 1) * 40, d = Math.sign(wind), cx = 28;
      c.strokeStyle = Math.abs(wind) > 1.6 ? '#e0483e' : Math.abs(wind) > 0.8 ? '#e0a106' : '#2f9e5b';
      c.beginPath(); c.moveTo(cx - d * L / 2, 8); c.lineTo(cx + d * L / 2, 8); c.lineTo(cx + d * L / 2 - d * 5, 4); c.moveTo(cx + d * L / 2, 8); c.lineTo(cx + d * L / 2 - d * 5, 12); c.stroke();
      c.fillStyle = ink; c.fillText(`Wind ${Math.round(Math.abs(wind) * 10)}`, 28, 18);
    }
    function togglePanel(open = panel.hidden) {
      if (!canAct() && open) return;
      panel.hidden = !open; if (!open) return;
      const t = cur();
      const info2 = h('p.tkwinfo');
      const grid = h('div.tkwgrid', null, ...armOf(t).map((id) => {
        const w = W[id], n = dashGone(t, id) ? 0 : t.ammo[id] ?? 0, cv = h('canvas', { width: 64, height: 64 });
        glyph(cv.getContext('2d'), w, 64, dark);
        const b = h('button.tkwcell' + (id === t.w ? '.on' : ''), { disabled: !n, title: w.d, on: { click: () => { t.w = id; togglePanel(false); syncCtrl(); }, pointerenter: () => { info2.textContent = `${w.name}: ${w.d}`; } } },
          cv, h('b', { text: w.name }), h('small', { text: n === Infinity ? '∞' : `×${n}` }));
        return b;
      }));
      info2.textContent = `${W[t.w].name}: ${W[t.w].d}`;
      panel.replaceChildren(h('div.tkwhead', null, h('b', { text: 'Waffe wählen' }), h('button.icbtn', { 'aria-label': 'Schließen', on: { click: () => togglePanel(false) } }, icon('close'))), grid, info2);
    }
    angIn.addEventListener('input', () => { cur().ang = +angIn.value; syncCtrl(); });
    powIn.addEventListener('input', () => { cur().pow = +powIn.value; syncCtrl(); });
    fireBtn.addEventListener('click', () => { if (canAct()) shoot(); });
    const hold = (b, set) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (b.disabled) return; set(1); try { b.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } });
      const up = () => set(0); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    };
    hold(bL, (v) => { keyL = v; }); hold(bR, (v) => { keyR = v; });
    let aiming = null, driving = null;
    const toW = (e) => { const r = C.cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / U + camX, (e.clientY - r.top - oy) / U + camY]; };
    const inMM = (e) => { if (!bigMap) return null; const r = C.cv.getBoundingClientRect(), m = mmRect(), px = e.clientX - r.left, py = e.clientY - r.top; return px >= m.x - 6 && px <= m.x + m.w + 6 && py >= m.y - 8 && py <= m.y + m.h + 8 ? (px - m.x) / m.w : null; };
    const panTo = (f) => { camX = camGoal = camClamp(f * TW - VW / 2); camHold = 1; };
    // Lenkrakete mit dem Finger steuern: solange eine eigene Lenkrakete fliegt, folgt sie dem Finger
    let steer = null;
    const steerable = () => phase === 'fly' && shells.some((s) => !s.dead && s.w.home && s.o && !s.o.cpu);
    // ---------- Cheat-Menü (A + D gleichzeitig): Wasser, Lava, Kisten per Tippen ins Feld (nicht online) ----------
    let cheat = null, cheatEl = null;
    function toggleCheat() {
      if (cfg.net) { pop(cur().x, cur().y - 80, 'Cheats gehen online nicht', ink); return; }
      if (cheatEl) { cheatEl.remove(); cheatEl = null; cheat = null; return; }
      const mk2 = (id, txt) => { const b = h('button', { text: txt, style: { padding: '6px 10px', borderRadius: '10px', border: '1px solid rgba(0,0,0,.2)', font: `600 14px ${FONT}`, cursor: 'pointer' } }); b.onclick = () => { cheat = cheat === id ? null : id; paintC(); }; b.dataset.id = id; return b; };
      const close = h('button', { text: '✕', style: { padding: '6px 10px', borderRadius: '10px', border: '1px solid rgba(0,0,0,.2)', cursor: 'pointer' } }); close.onclick = () => toggleCheat();
      cheatEl = h('div.tkcheat', { style: { position: 'absolute', left: '8px', top: '8px', zIndex: 5, display: 'flex', gap: '6px', alignItems: 'center', padding: '6px 8px', borderRadius: '12px', background: dark ? 'rgba(30,32,40,.92)' : 'rgba(255,255,255,.94)', boxShadow: '0 2px 10px rgba(0,0,0,.25)', font: `600 13px ${FONT}`, color: ink } },
        h('span', { text: 'Cheats:' }), mk2('water', 'Wasser'), mk2('lava', 'Lava'), mk2('crate', 'Kiste'), close);
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      host.append(cheatEl); paintC();
    }
    function paintC() { if (cheatEl) cheatEl.querySelectorAll('button[data-id]').forEach((b) => { const on = b.dataset.id === cheat; b.style.background = on ? '#4f7cff' : ''; b.style.color = on ? '#fff' : ''; }); }
    // mit dem Stift malen: an jeder Stelle ein runder Klecks Wasser/Lava in der Luft, der dann runterfällt; Kiste fällt ab der Tippstelle
    let cheatPtr = null;
    function cheatBlob(px, py, v) {
      const cx0 = Math.floor(px / GC), cy0 = Math.floor(py / GC), rr = 4;
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        if (dx * dx + dy * dy > rr * rr) continue; const gx = cx0 + dx, gy = cy0 + dy;
        if (gx < 1 || gx >= GW - 1 || gy < 0 || gy >= GH) continue; const id = gy * GW + gx;
        if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue;
        if (v === WAT) { wpAdd(gx * GC + 1.5, gy * GC + 1.5, 0, 0.3); continue; }
        G[id] = v; GV[id] = 0; gMark(gx, gy); gTopCol(gx); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
      }
      grainsOn = true; if (v === LAV) lavaOn = true;
    }
    C.cv.addEventListener('pointerdown', (e) => {
      if (!cheat || isPalm(e)) return; e.preventDefault(); e.stopImmediatePropagation();
      const [px, py] = toW(e);
      if (cheat === 'crate') { dropCrate(px, Math.min(py, gAt(px) - 20)); return; }
      cheatPtr = e.pointerId; try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ }
      cheatBlob(px, py, cheat === 'lava' ? LAV : WAT);
    }, true);
    C.cv.addEventListener('pointermove', (e) => {
      if (!cheat || cheatPtr !== e.pointerId) return; e.preventDefault(); e.stopImmediatePropagation();
      for (const ev of pointsOf(e)) { const [px, py] = toW(ev); cheatBlob(px, py, cheat === 'lava' ? LAV : WAT); }
    }, true);
    const cheatUp = (e) => { if (cheatPtr === e.pointerId) { cheatPtr = null; e.stopImmediatePropagation(); } };
    C.cv.addEventListener('pointerup', cheatUp, true); C.cv.addEventListener('pointercancel', cheatUp, true);
    C.cv.addEventListener('pointerdown', (e) => { if (steerable() && !isPalm(e)) { steer = { id: e.pointerId, p: toW(e) }; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    C.cv.addEventListener('pointermove', (e) => { if (steer && steer.id === e.pointerId) { steer.p = toW(e); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    const steerEnd = (e) => { if (steer && steer.id === e.pointerId) { steer = null; e.stopImmediatePropagation(); } };
    C.cv.addEventListener('pointerup', steerEnd, true); C.cv.addEventListener('pointercancel', steerEnd, true);
    C.cv.addEventListener('pointerdown', (e) => {
      if (phase === 'place') { e.preventDefault(); const L = placeLeader(); if (L && !L.p.net && inMM(e) == null) placeAt(toW(e)[0]); else if (inMM(e) != null) { panPtr = e.pointerId; panTo(inMM(e)); } return; }
      if (paint) {   // Zwergen-Auftrag malen (Pencil oder Finger; Handballen zählt nicht)
        e.preventDefault(); if (paint.ptr != null || isPalm(e) || e.button > 0) return;
        const mm = inMM(e); if (mm != null) { panPtr = e.pointerId; panTo(mm); try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } return; }
        paint.ptr = e.pointerId; paint.stroke = []; paint.last = null; paint.fullT = 0; const w0 = toW(e); paint.cur = w0; paintLine(w0[0], w0[1]);
        try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } return;
      }
      const mm = inMM(e); if (mm != null) { e.preventDefault(); panPtr = e.pointerId; panTo(mm); try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ } return; }
      if ((bigMap || KT > 1) && (aiming != null || driving != null) && e.pointerId !== aiming && e.pointerId !== driving) { aiming = null; driving = null; dragX = null; panPtr = e.pointerId; panLast = e.clientX; panLastY = e.clientY; camHold = 1; return; }   // zweiter Finger: Karte verschieben
      if (!canAct()) { if (bigMap || KT > 1) { panPtr = e.pointerId; panLast = e.clientX; panLastY = e.clientY; camHold = 1; } return; }
      e.preventDefault(); if (!panel.hidden) togglePanel(false);
      const [wx2, wy] = toW(e), t = cur();
      if (t.fuel > 0 && Math.abs(wx2 - t.x) < 42 * t.scale && wy > t.y - 50 * t.scale && wy < t.y + 22) { driving = e.pointerId; dragX = wx2; }
      else { aiming = e.pointerId; aimAt([wx2, wy]); }
      try { C.cv.setPointerCapture(e.pointerId); } catch (er) { /* egal */ }
    });
    C.cv.addEventListener('pointermove', (e) => { if (paint) { if (e.pointerType !== 'touch' || paint.ptr === e.pointerId) paint.cur = toW(e); if (paint.ptr === e.pointerId) { e.preventDefault(); for (const ev of pointsOf(e)) { const w2 = toW(ev); paintLine(w2[0], w2[1]); } } if (panPtr !== e.pointerId) return; } if (panPtr === e.pointerId) { const mm = inMM(e); if (mm != null && panLast === 0) panTo(mm); else { camX = camGoal = camClamp(camX - (e.clientX - panLast) / U); panLast = e.clientX; if (KT > 1) { camY = camGoalY = camClampY(camY - (e.clientY - panLastY) / U); panLastY = e.clientY; camHoldY = 2.5; } } return; } if (aiming === e.pointerId) aimAt(toW(e)); else if (driving === e.pointerId) dragX = toW(e)[0]; });
    C.cv.addEventListener('wheel', (e) => { if (KT > 1 && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) { e.preventDefault(); camY = camGoalY = camClampY(camY + e.deltaY / U); camHoldY = 2.5; return; } if (!bigMap) return; e.preventDefault(); camX = camGoal = camClamp(camX + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / U); camHold = 1; }, { passive: false });
    const endPtr = (e) => { if (paint && paint.ptr === e.pointerId) { paint.ptr = null; if (paint.stroke && paint.stroke.length) paint.undo.push(paint.stroke); paint.stroke = null; paint.last = null; if (e.pointerType === 'touch') paint.cur = null; paintBar(); } if (panPtr === e.pointerId) { panPtr = null; panLast = 0; } if (aiming === e.pointerId) aiming = null; if (driving === e.pointerId) { driving = null; dragX = null; } };
    C.cv.addEventListener('pointerup', endPtr); C.cv.addEventListener('pointercancel', endPtr);
    function aimAt([wx2, wy]) { const t = cur(), [px, py] = pivot(t), dx = wx2 - px, dy = py - wy, lo = angLo(t), hi = angHi(t); let a0 = Math.atan2(lo < 0 || hi > 180 ? dy : Math.max(0, dy), dx) * 180 / Math.PI; if (a0 < -90) a0 += 360; t.ang = clamp(Math.round(a0), lo, hi); t.pow = clamp(Math.round(Math.hypot(dx, dy) / 3.2), 10, 100); syncCtrl(); }
    const onKey = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
      if (e.code === 'KeyA' || e.code === 'KeyD') { if (e.code === 'KeyA') keyL = e.type === 'keydown' ? 1 : 0; else keyR = e.type === 'keydown' ? 1 : 0; e.preventDefault(); if (e.type === 'keydown' && !e.repeat && keyL && keyR) toggleCheat(); return; }
      if (e.type !== 'keydown' || !canAct()) return; const t = cur();
      if (e.code === 'ArrowLeft') t.ang = Math.min(angHi(t), t.ang + 1); else if (e.code === 'ArrowRight') t.ang = Math.max(angLo(t), t.ang - 1);
      else if (e.code === 'ArrowUp') t.pow = Math.min(100, t.pow + 1); else if (e.code === 'ArrowDown') t.pow = Math.max(10, t.pow - 1);
      else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); shoot(); return; } else if (e.code === 'KeyW') { togglePanel(); return; } else return;
      e.preventDefault(); syncCtrl();
    };
    document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!fx.signal.aborted) fn(); }, ms); timers.add(id); };
    const cleanup = () => { if (cfg.net) try { cfg.net.detach(); } catch (e) { /* egal */ } cancelAnimationFrame(raf); C.ro.disconnect(); timers.forEach(clearTimeout); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); if (typeof window !== 'undefined' && window.__tk && window.__tk.T === T) window.__tk = null; };
    fx.signal.addEventListener('abort', () => { cleanup(); if (!resultSent) { resultSent = true; resolve(null); } });

    // ---------- Fahren ----------
    // Neigung aus zwei Messbreiten gemittelt (ruhiger auf holprigem Boden); gezeichnet wird ein weich nachgeführter Wert
    const tiltRaw = (t) => (t.dead ? 0.18 : clamp((Math.atan2(tgAt(t, t.x + 18 * t.scale) - tgAt(t, t.x - 18 * t.scale), 36 * t.scale) + Math.atan2(tgAt(t, t.x + 10 * t.scale) - tgAt(t, t.x - 10 * t.scale), 20 * t.scale)) / 2, -0.55, 0.55));
    const tilt = (t) => (t.dead ? 0.18 : t.tiltS ?? tiltRaw(t));
    // Boden zum Fahren: zu niedrige Höhlen sind eine Wand
    const driveAt = (t, px) => { const i = clamp(Math.round(px), 0, TW - 1); if (hasCave(i) && t.y - 3 >= cTop[i] + 2 && cBot[i] - cTop[i] < 26 * t.scale) return ground[i]; return tgAt(t, px); };
    const pivot = (t) => { const a = tilt(t); return [t.x + Math.sin(a) * 16 * t.scale, t.y - Math.cos(a) * 16 * t.scale]; };
    const muzzle = (t, ang = t.ang) => { const a = ang * Math.PI / 180, [px, py] = pivot(t); const L = t.cls === 'sniper' ? 40 : 30; return [px + Math.cos(a) * L * t.scale, py - Math.sin(a) * L * t.scale]; };
    const fuelCost = (t) => (map.fuelCost || 1) * (wx === 'snow' ? 1.2 : 1) * (1 + (t ? snowAt(t.x) : 0) / 30) * (t && poolDepth(t.x) > 3 ? 1.3 : 1);
    function drive(t, dir, dt) {
      if (t.fuel <= 0 || !dir) return false;
      const g0 = trackAt(t); if (t.y < g0 - 2) return false;
      // sanft anfahren: Tempo steigt in gut 0,2 s auf volle Fahrt, beim Richtungswechsel neu
      t.spd = t.spdDir === dir ? Math.min(SPEED * (t.egg ? 2 : 1), (t.spd || 0) + 280 * dt * (t.egg ? 2 : 1)) : 28; if (t.spdDir !== dir) t.pitchV = (t.pitchV || 0) - dir * 2.2; t.spdDir = dir; t.driveT = 0.12;
      let step = dir * t.spd * dt;
      if ((dir < 0 && t.x + step < 26) || (dir > 0 && t.x + step > TW - 26)) {   // Kartenrand: Panzer kommt auf der anderen Seite raus
        const tx = dir < 0 ? TW - 30 : 30;
        if (T.some((o) => o !== t && !o.dead && !o.off && Math.abs(o.x - tx) < 50 * (t.scale + o.scale) / 2)) { if (!t.bump) { t.bump = 1; pop(t.x, t.y - 60, 'Drüben ist besetzt', ink); } return false; }
        sparkle(t.x, t.y - 20, '#a46bff'); t.x = tx; t.y = trackAt(t); t.fallFrom = null; t.vy = 0; t.slide = 0; sparkle(t.x, t.y - 20, '#a46bff'); pop(t.x, t.y - 70, 'Durch den Rand!', '#a46bff');
        if (O.fuel < 99) t.fuel = Math.max(0, t.fuel - 2 * fuelCost(t)); pickCrates(t); checkMines(); return true;
      }
      const nx = clamp(t.x + step, 26, TW - 26);
      if (Math.abs(nx - t.x) < 0.01) return false;
      if (!ctf && T.some((o) => o !== t && !o.dead && !o.off && !o.castle && Math.abs(o.y - t.y) < 34 * (t.scale + o.scale) && Math.abs(nx - o.x) < 30 * (t.scale + o.scale) && Math.abs(nx - o.x) < Math.abs(t.x - o.x))) { if (!t.bump) { t.bump = 1; pop(t.x, t.y - 60, 'Panzer im Weg', ink); } return false; }   // nur Panzer auf gleicher Höhe blockieren (nicht einer unter der Brücke)
      // Steigung über die ganze Kette messen (sonst zieht sich die Kettenspitze an fast senkrechten Wänden hoch)
      const dA = driveAt(t, nx), climb = Math.max(g0 - dA, g0 - trackAt(t, nx)), slope = climb / Math.abs(nx - t.x);
      const fw = 14 * t.scale, wall = (tgAt(t, nx + dir * fw * 0.5) - tgAt(t, nx + dir * fw * 1.5)) / fw;   // Hang direkt vor der Kette
      if (wall > 1.75 && g0 - tgAt(t, nx + dir * fw * 1.5) > 10 && !(t.y > tgAt(t, nx + dir * fw * 1.5) - 2)) { if (!t.bump) { t.bump = 1; pop(t.x, t.y - 60, 'Zu steil!', ink); } return false; }
      if (t.cpu && climb < -90 && tgAt(t, nx) > hazardY() - 30) return false;   // Computer fährt nicht absichtlich in den Abgrund
      if (slope > 2.4 && climb > 14 * t.scale) { if (!t.bump) { t.bump = 1; pop(t.x, t.y - 60, 'Zu steil!', ink); } return false; }   // kleine Stufen (bis 14 px, z. B. einzelne Sandkörner) einfach hochfahren
      t.bump = 0;
      if (slope > 0) step *= Math.max(0.5, 1 - slope * 0.3); else step *= 1 + Math.min(0.35, -slope * 0.25);   // bergab etwas schneller
      const nx2 = clamp(t.x + step, 26, TW - 26);
      if (O.fuel < 99) t.fuel = Math.max(0, t.fuel - Math.abs(nx2 - t.x) / FUEL_PX * (1 + Math.max(0, slope) * 0.6) * fuelCost(t));
      const yOld = t.y;
      t.roll += (nx2 - t.x) * 0.3; t.snowCap = Math.max(0, (t.snowCap || 0) - Math.abs(nx2 - t.x) * 0.05); t.x = nx2; const g = trackAt(t); if (t.y > g || g - t.y < 6) t.y = g;
      t.bobV = (t.bobV || 0) + clamp(t.y - yOld, -6, 6) * 7;   // Federung: Unebenheiten schaukeln den Aufbau
      if (R() < 0.3) parts.push({ x: t.x - dir * 22, y: t.y - 2, vx: -dir * (20 + R() * 30), vy: -20 - R() * 30, t: 0, life: 0.6, kind: 'dust', r: 3 + R() * 3 });
      pickCrates(t); checkMines();
      return true;
    }
    function pickCrates(t) {
      for (const c of crates) { if (c.gone || c.fall || t.dead) continue; if (Math.abs(c.x - t.x) < t.grab && Math.abs(c.y - t.y) < 60) { c.gone = true; giveCrate(t, c); } }
      crates = crates.filter((c) => !c.gone);
    }
    function giveCrate(t, c) {
      let r = c.kind; const mul = t.crateX2 ? 2 : 1; let txt;
      const giveW = (id, n) => { const A = armOf(t); if (!A.includes(id)) A.push(id); if (t.ammo[id] !== Infinity) t.ammo[id] = (t.ammo[id] || 0) + n; };
      const cl = t.cls ? CLS[t.cls] : null, clPool = cl ? cl.ars.filter((id) => W[id].n !== Infinity && id !== 'mega' && !W[id].nocrate) : null;
      if (cl && r.startsWith('w:') && !t.ars.includes(r.slice(2))) r = 'w:' + clPool[(R() * clPool.length) | 0];   // Klasse: Munition nur für eigene Waffen
      if (r === 'gold') { const gp = cl ? cl.gold : OP_IDS, id = gp[(R() * gp.length) | 0]; giveW(id, mul); txt = `Gold: ${W[id].name}!`; sparkle(c.x, c.y - 20, '#f2b632'); sparkle(c.x, c.y - 30, '#ffd84d'); flash = Math.max(flash, 0.3); }
      else if (r === 'epic') { const pool = (cl ? clPool : STRONG_IDS).slice().sort(() => R() - 0.5).slice(0, 2); pool.forEach((id) => giveW(id, mul)); txt = `Episch: ${pool.map((id) => W[id].name).join(' + ')}`; sparkle(c.x, c.y - 20, '#a46bff'); }
      else if (r === 'hp') { const add = Math.min(t.hpMax - t.hp, 25 * mul); t.hp += add; txt = `+${add} Leben`; }
      else if (r === 'b:shield') { t.shield = Math.max(t.shield, 0) + 40 * mul; t.shHit = 1; txt = `Buff: +${40 * mul} Schild`; sparkle(c.x, c.y - 20, '#4fb3ff'); }
      else if (r === 'b:hp') { t.hpMax += 15 * mul; const add = Math.min(t.hpMax - t.hp, 40 * mul); t.hp += add; txt = `Buff: +${add} Leben, +${15 * mul} Max-Leben`; sparkle(c.x, c.y - 20, '#2fbf71'); }
      else if (r === 'b:dmg') { t.cryR = Math.max(t.cryR || 0, 2); txt = 'Buff: +20 % Schaden (2 Runden)'; sparkle(c.x, c.y - 20, '#e0483e'); }
      else if (r === 'b:team') { for (const q of T) if (!q.dead && !isFoe(t, q) && !q.boss) { const add = Math.min(q.hpMax - q.hp, 20 * mul); if (add > 0) { q.hp += add; pop(q.x, q.y - 70, `+${add}`, '#2f9e5b'); } q.shield = Math.max(q.shield, 0) + 15 * mul; } txt = 'Team-Buff: +20 Leben, +15 Schild für alle'; sparkle(c.x, c.y - 20, '#f5d76e'); }
      else if (r.startsWith('w:')) { const id = r.slice(2), add = (['big', 'nuke'].includes(id) ? 1 : 2) * mul; if (t.ammo[id] !== Infinity) t.ammo[id] = (t.ammo[id] || 0) + add; txt = `+${add} ${W[id].name}`; }
      else { const k = +r.slice(2); t.ex[k] += mul; txt = `+${mul} ${EXTRAS[k].name}`; }
      if (mode.id === 'crates') { addScore(t, 30 * mul); txt += ` · +${30 * mul}`; }
      pop(c.x, c.y - 50, txt, t.p.color); syncCtrl();
    }
    function dropCrate(atX = null, atY = -30) {
      const pool = arsenal.filter((id) => id !== 'ball');
      const kinds = mode.coop ? ['b:shield', 'b:shield', 'b:hp', 'b:hp', 'b:dmg', 'b:team', 'hp', 'e:0', 'e:1', 'e:2', 'e:3', 'e:4', ...pool.slice(0, 4).map((id) => 'w:' + id)] : ['hp', 'hp', 'e:0', 'e:1', 'e:2', 'e:3', 'e:4', ...pool.map((id) => 'w:' + id)];   // Bosskampf: viele Buff-Kisten
      const roll = R(), boost = mode.id === 'crates' ? 1.7 : 1;
      const tier = roll < 0.07 * boost ? 'gold' : roll < 0.25 * boost ? 'epic' : 'normal';
      let cx = 0; if (atX != null) cx = clamp(atX, 20, TW - 20); else for (let k = 0; k < 30; k++) { cx = 80 + R() * (TW - 160); if (T.every((t) => Math.abs(t.x - cx) > 70) && dryAt(cx, 20)) break; }
      crates.push({ x: cx, y: atY, fall: true, kind: tier === 'normal' ? kinds[(R() * kinds.length) | 0] : tier, tier, sway: R() * 6 });
      msg = tier === 'gold' ? 'Goldene Kiste!' : tier === 'epic' ? 'Epische Kiste!' : crates[crates.length - 1].kind.startsWith('b:') ? 'Buff-Kiste!' : 'Nachschub-Kiste!'; msgT = tier === 'normal' ? 1.1 : 1.6;
    }
    // ---------- Bau-Zwerge ----------
    function dwarfIcon() {
      const cv = h('canvas.tkdwicon', { width: 44, height: 44 }), c = cv.getContext('2d');
      c.scale(2, 2); c.lineJoin = 'round'; c.strokeStyle = ink; c.lineWidth = 1.4;
      c.fillStyle = '#e0483e'; c.beginPath(); c.moveTo(5, 10); c.lineTo(11, 0.8); c.lineTo(17, 10); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(11, 12, 4.4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(6.5, 13); c.quadraticCurveTo(11, 23, 15.5, 13); c.closePath(); c.fill(); c.stroke();
      return cv;
    }
    function nearCrate(t) { let best = null; for (const c of crates) { if (c.gone) continue; if (!best || Math.abs(c.x - t.x) < Math.abs(best.x - t.x)) best = c; } return best; }
    function nearFoe(t) { let best = null; for (const o of T) { if (o.dead || !isFoe(t, o) || (o.cloak > 0 && t.cpu)) continue; if (!best || Math.abs(o.x - t.x) < Math.abs(best.x - t.x)) best = o; } return best; }
    function toggleDwarfMenu(show = dwm.hidden) {
      const t = cur();
      if (!show || !canAct()) { dwm.hidden = true; return; }
      if (!panel.hidden) togglePanel(false);
      const cr = nearCrate(t);
      const built = t.bt === turnsDone ? 'Diesen Zug schon gebaut' : null;
      const opt = (kind, title, sub, dis) => h('button.tkdwopt', { disabled: !!(dis || built), title: built || '', on: { click: () => { dwm.hidden = true; startBuild(t, kind); } } }, kindIcon(kind), h('span', null, h('b', { text: title }), h('small', { text: dis || sub })));
      dwm.replaceChildren(...[
        h('div.tkdwhead', null, dwarfIcon(), h('span', null, h('b', { text: 'Bau-Zwerge' }), h('small', { text: 'Drei Zwerge springen raus und bauen. Unbegrenzt, einmal pro Zug, kostet keinen Schuss.' })), h('button.icbtn.tkdwx', { 'aria-label': 'Schließen', on: { click: () => toggleDwarfMenu(false) } }, icon('close'))),
        fk ? h('button.tkdwopt', { disabled: fk.coins[t.team] < MCOST, on: { click: () => { dwm.hidden = true; buyMortar(t); } } }, h('span.tkdwk', null, icon('castle')), h('span', null, h('b', { text: `Mörser kaufen (${MCOST} Münzen)` }), h('small', { text: `Dein Team hat ${fk.coins[t.team]} Münzen. Dann den Mörser dorthin schießen, wo er stehen soll.` }))) : null,
        opt('path', 'Weg zur Kiste', 'Ebener Weg, Brücke über Lücken, Tunnel durch Berge', cr ? null : 'Gerade liegt keine Kiste auf der Karte'),
        t.cls === 'dwarf' ? opt('boss', 'Steinweg zum Boss', 'Fester Weg aus Stein Richtung Riesenpanzer, Brücken und Tunnel inklusive, hält Explosionen gut aus') : null,
        opt('bunker', 'Bunker', 'Eingegrabener Bunker mit Erddach und Schießscharte vorne, nochmal = tiefer'),
        opt('wall', 'Schutzwall', 'Hohe Mauer zwischen dir und dem nächsten Gegner'),
        h('button.tkdwopt', { disabled: !!built, on: { click: () => { dwm.hidden = true; startPaint(t); } } }, kindIcon('paint'), h('span', null, h('b', { text: 'Selbst malen' }), h('small', { text: 'Mit Stift oder Finger malen, was die Zwerge abbauen oder bauen. Mittlere Reichweite um deinen Panzer' })))].filter(Boolean));
      dwm.hidden = false;
    }
    function kindIcon(kind) {
      const cv = h('canvas.tkdwk', { width: 72, height: 56 }), c = cv.getContext('2d'); c.scale(2, 2);
      const soil = map.soil[0], ln = ink; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = ln; c.lineWidth = 1.5; c.fillStyle = soil;
      if (kind === 'boss') c.fillStyle = '#9a968e';
      if (kind === 'path' || kind === 'boss') { c.beginPath(); c.moveTo(1, 26); c.lineTo(1, 18); c.lineTo(8, 18); c.lineTo(28, 12); c.lineTo(35, 12); c.lineTo(35, 26); c.fill(); c.beginPath(); c.moveTo(1, 18); c.lineTo(8, 18); c.lineTo(28, 12); c.lineTo(35, 12); c.stroke(); c.fillStyle = '#e9b44c'; c.fillRect(27, 5, 7, 6); c.strokeRect(27, 5, 7, 6); }
      else if (kind === 'bunker') { c.beginPath(); c.moveTo(3, 26); c.lineTo(3, 14); c.quadraticCurveTo(18, 2, 33, 14); c.lineTo(33, 18); c.lineTo(27, 18); c.lineTo(27, 14); c.quadraticCurveTo(18, 8, 9, 14); c.lineTo(9, 26); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#4f7cff'; c.fillRect(13, 20, 10, 5); }
      else if (kind === 'paint') { c.beginPath(); c.moveTo(1, 26); c.lineTo(1, 16); c.quadraticCurveTo(10, 10, 18, 16); c.lineTo(18, 26); c.closePath(); c.fill(); c.stroke(); c.fillStyle = 'rgba(224,72,62,.55)'; c.beginPath(); c.arc(9, 19, 4.5, 0, 7); c.fill(); c.fillStyle = 'rgba(70,170,90,.6)'; c.beginPath(); c.arc(27, 14, 5, 0, 7); c.fill(); c.save(); c.translate(26, 10); c.rotate(0.6); c.fillStyle = '#e9b44c'; c.fillRect(-2, -12, 4, 10); c.strokeRect(-2, -12, 4, 10); c.restore(); }
      else { c.beginPath(); c.moveTo(1, 26); c.lineTo(35, 26); c.stroke(); c.beginPath(); c.moveTo(18, 26); c.lineTo(20, 6); c.quadraticCurveTo(24, 3, 28, 6); c.lineTo(30, 26); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#4f7cff'; c.fillRect(4, 20, 10, 5); }
      return cv;
    }
    let build = null;
    // plant die Änderungen je Spalte: { i, g1, cave }
    function planBuild(t, kind) {
      const S = t.scale, out = [], foe = nearFoe(t), dirF = foe ? Math.sign(foe.x - t.x) || 1 : 1;
      if (kind !== 'bunker' && inCave(t)) return { err: 'Im Tunnel können die Zwerge nicht bauen' };
      if (kind === 'wall') {
        const cx = t.x + dirF * 78 * S, half = 26 * S, gb = gAt(cx);
        for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) { if (i < 2 || i >= TW - 2) continue; const u = Math.abs(i - cx) / half, prof = u < 0.45 ? 1 : Math.cos((u - 0.45) / 0.55 * Math.PI / 2); if (ground[i] >= FLOOR - 1 || ground[i] - gb > 60) continue; const g1 = Math.min(ground[i], Math.max(gb - 84 * S * prof, ground[i] - 96 * S * prof));   /* am Hang: Mauer folgt dem Boden statt als dünne Säule hochzuragen */ if (g1 < ground[i] - 0.5) out.push({ i, g1, cave: null }); }
        if (!out.length) return { err: 'Hier ist kein Boden für eine Mauer' };
        return { cols: dirF > 0 ? out : out.reverse(), name: 'Schutzwall' };
      }
      if (kind === 'bunker') {
        // Zwerge graben einen überdachten Bunker nach unten: Grube unter dem Panzer, Erddach darüber,
        // vorne eine Schießscharte (Lücke zwischen Dach und Erdwall), hinten eine Rampe zum Rausfahren. Nochmal drücken = tiefer graben.
        const back = -dirF, inner = 24 * S, rampF = 22 * S, rampB = 70 * S, wall = 22 * S, depth = 44 * S, roofB = inner + 20 * S, head = 46 * S;
        const own = inCave(t), cx0 = Math.round(t.x);
        let base = t.y + depth;
        for (let i = Math.round(t.x - inner); i <= Math.round(t.x + inner); i++) if (i >= 0 && i < TW && hasCave(i) && cTop[i] > t.y + 2) base = Math.min(base, cTop[i] - ROOF - 6);
        base = Math.min(base, FLOOR - 24);
        if (base - t.y < 12) return { err: 'Hier ist der Boden zu dünn zum Graben' };
        const roofY0 = own && hasCave(cx0) ? ground[cx0] : null;   // schon im Bunker: Dach bleibt, wo es ist
        for (let i = Math.round(t.x - inner - rampB - wall); i <= Math.round(t.x + inner + rampB + wall); i++) {
          if (i < 2 || i >= TW - 2 || ground[i] >= FLOOR - 1) continue;
          const dx = i - t.x, side = Math.sign(dx) || 1, a = Math.abs(dx), ramp = side === back ? rampB : rampF;
          const inOld = own && hasCave(i) && cTop[i] <= t.y + 2 && cBot[i] > ground[i] + ROOF;   // Spalte gehört zum Bunker, in dem der Panzer steht
          const top = inOld ? cBot[i] : ground[i];   // Boden, von dem aus gegraben wird
          let g1;
          if (a <= inner) g1 = base;
          else if (a <= inner + ramp) { const u = (a - inner) / ramp; g1 = base + (top - base) * (u * u * (3 - 2 * u)); }
          else if (a <= inner + ramp + wall) { if (own) continue; const u = (a - inner - ramp) / wall; g1 = ground[i] - Math.sin(u * Math.PI) * (side === back ? 6 : 14) * S; }
          else continue;
          if (inOld) g1 = Math.max(g1, cBot[i]);
          if (hasCave(i) && !inOld && cTop[i] > ground[i]) g1 = Math.min(g1, cTop[i] - ROOF - 4);
          // Dach: über der Grube und ein Stück über der hinteren Rampe, vorne offen bis zur Schießscharte
          const roofed = side === back ? a <= roofB : a <= inner;
          if (roofed) {
            const dome = Math.cos(Math.min(1, a / roofB) * Math.PI / 2) * 8 * S;
            const rTop = inOld ? ground[i] : Math.min(ground[i], (roofY0 ?? base - head - ROOF) - dome);
            if (g1 - (rTop + ROOF) >= 10) {
              // Spalte hat schon eine Höhle darunter (Riesenhöhle, Brücke, schwebende Insel): nur EIN Hohlraum je Spalte möglich,
              // also Dach als feste Erde ins Zell-Raster legen. Vorher wurde die alte Höhle überschrieben → Säule bis zum Boden.
              if (!inOld && hasCave(i) && cTop[i] > ground[i]) { out.push({ i, g1, cave: null, gs: [rTop, rTop + ROOF] }); continue; }
              out.push({ i, g1: rTop, cave: [inOld ? cTop[i] : rTop + ROOF, g1] }); continue;
            }
          }
          if (inOld) { if (g1 > cBot[i] + 0.5) out.push({ i, g1: ground[i], cave: [cTop[i], g1] }); continue; }
          if (Math.abs(g1 - ground[i]) > 0.5) out.push({ i, g1, cave: null });
        }
        if (!out.length) return { err: 'Hier können die Zwerge nicht graben' };
        out.sort((p, q) => Math.abs(p.i - t.x) - Math.abs(q.i - t.x));
        return { cols: out, name: 'Bunker graben' };
      }
      const boss = kind === 'boss' ? T.find((q) => q.boss && !q.dead) : null; if (kind === 'boss' && !boss) return { err: 'Kein Boss da' };
      const cr = boss ? { x: boss.x - Math.sign(boss.x - t.x) * 120, y: trackAt(boss), fall: false } : kind === 'goal' ? (t.bGoal != null ? { x: t.bGoal, y: t.y, fall: false } : null) : nearCrate(t); if (!cr) return { err: 'Keine Kiste da' };
      const dir = Math.sign(cr.x - t.x) || 1, x0 = t.x + dir * 22 * S, x1 = Math.abs(cr.x - t.x) > (t.cls === 'engineer' ? 1400 : 900) ? t.x + dir * (t.cls === 'engineer' ? 1400 : 900) : cr.x, y0 = t.y, y1r = clamp(cr.fall ? floorAt(cr.x, cr.y) : cr.y, t.y - 300, t.y + 300), y1 = y0 + clamp(y1r - y0, -Math.abs(x1 - x0) * 0.9, Math.abs(x1 - x0) * 0.9);   // Weg höchstens ~42° steil: keine Säulen
      for (let i = Math.round(x0); dir > 0 ? i <= x1 : i >= x1; i += dir) {
        if (i < 2 || i >= TW - 2) break;
        const ly = y0 + (y1 - y0) * ((i - x0) / ((x1 - x0) || 1)), g = ground[i];
        if (g > ly + 2) { if ((g - ly > 40 || g >= FLOOR - 1) && !hasCave(i)) out.push({ i, g1: ly, cave: [ly + 14, g], air: true }); else if (g - ly > 40) out.push({ i, g1: g, cave: null, gs: [ly, ly + 14] }); /* Höhle darunter: Brücke im Zell-Raster statt dicker Säule */ else out.push({ i, g1: ly, cave: null }); }
        else if (g < ly - 2) { if (ly - g > 70 && !hasCave(i)) out.push({ i, g1: g, cave: [ly - 46 * S, ly] }); else out.push({ i, g1: ly, cave: null }); }
      }
      if (!out.length) return { err: 'Der Weg ist schon frei' };
      return { cols: out, name: boss ? 'Steinweg zum Boss' : kind === 'goal' ? 'Brücke' : 'Weg zur Kiste' };
    }
    function startBuild(t, kind, after) {
      if (phase !== 'aim' || over || t.bt === turnsDone || build) return false;
      const pl = planBuild(t, kind);
      if (pl.err) { if (!t.cpu) pop(t.x, t.y - 70, pl.err, ink); return false; }
      t.bt = turnsDone;
      const n = pl.cols.length, dur = clamp(n / 90, 1.2, 3.4);
      pl.cols.forEach((c, k) => { c.g0 = ground[c.i]; c.st = 0.7 + (k / n) * dur; });
      const dir = Math.sign(pl.cols[0].i - t.x) || 1;
      build = { t, kind, cols: pl.cols, T: 0, dur, fx: t.x, dir, dw: [0, 1, 2].map((k) => ({ x: t.x + (k - 1) * 4, y: t.y - 24 * t.scale, vx: (k - 1) * 70 + dir * 50, vy: -280 - k * 20, ph: 'jump', face: dir, sw: k * 2.1, off: 10 + k * 13, hop: 0 })) };
      build.after = after; phase = 'build'; syncCtrl(); pop(t.x, t.y - 70, `${pl.name}: los geht's!`, t.p.color); return true;
    }
    // ---------- Bau-Zwerge: selbst malen (abbauen / bauen) ----------
    // Raster 4 px: 1 = abbauen, 2 = bauen. Mittlere Reichweite um den Panzer, begrenzte Menge pro Zug.
    const PM = 4, PW = Math.ceil(TW / PM), PH = Math.ceil(TH / PM), P_RANGE = 300, P_DIG = 2000, P_FILL = 1400, P_SIZES = [10, 18, 30];
    let paint = null;
    function startPaint(t) {
      if (phase !== 'aim' || over || t.bt === turnsDone || build || paint) return;
      const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
      const cx = cv.getContext('2d'), img = cx.createImageData(PW, PH);
      const pk = t.cls === 'engineer' ? 2.7 : t.cls === 'medic' ? 1.6 : 1;   // Medic/Engineer: größere Reichweite und mehr Material
      paint = { eng: t.cls === 'engineer', mat: 'stone', t, rng: P_RANGE * pk, mxD: Math.round(P_DIG * pk), mxF: Math.round(P_FILL * pk), cx0: t.x, cy0: t.y - 20 * t.scale, m: new Uint8Array(PW * PH), mode: 'dig', size: 1, dig: 0, fill: 0, undo: [], cv, cx, img, u: new Uint32Array(img.data.buffer), ptr: null, cur: null, stroke: null, dirty: true };
      phase = 'paint'; dwm.hidden = true; if (!panel.hidden) togglePanel(false); syncCtrl(); paintBar(); paintFocus();
    }
    function paintFocus() { if (bigMap && paint) { camGoal = camClamp(paint.cx0 - VW / 2); camHold = 1; } }
    function paintBar() {
      const p = paint; if (!p) { pbar.hidden = true; return; }
      const seg = (on, txt, fn, cls = '') => h('button.tkpseg' + cls + (on ? '.on' : ''), { on: { click: fn } }, h('span', { text: txt }));
      const meter = (lbl, v, mx, cls) => h('div.tkpmeter' + cls, null, h('small', { text: lbl }), h('i', null, h('b', { style: `width:${Math.round(Math.min(1, v / mx) * 100)}%` })), h('em', { text: `${Math.round(Math.min(1, v / mx) * 100)} %` }));
      pbar.replaceChildren(
        h('div.tkprow', null,
          h('div.tkpgrp', null, seg(p.mode === 'dig', 'Abbauen', () => { p.mode = 'dig'; paintBar(); }, '.dig'), seg(p.mode === 'fill', 'Bauen', () => { p.mode = 'fill'; paintBar(); }, '.fill')),
          p.eng ? h('div.tkpgrp', null, seg(p.mat === 'stone', 'Stein', () => { p.mat = 'stone'; p.mode = 'fill'; paintBar(); }), seg(p.mat === 'steel', 'Stahl', () => { p.mat = 'steel'; p.mode = 'fill'; paintBar(); })) : null,
          h('div.tkpgrp', null, ...['Fein', 'Mittel', 'Dick'].map((n, k) => seg(p.size === k, n, () => { p.size = k; paintBar(); })))),
        h('div.tkprow', null, meter('Abbauen', p.dig, p.mxD, '.dig'), meter('Bauen', p.fill, p.mxF, '.fill')),
        h('div.tkprow', null,
          h('button.btn.tkpbtn.tkpsm', { disabled: !p.undo.length, on: { click: paintUndo } }, h('span', { text: 'Zurück' })),
          h('button.btn.tkpbtn.tkpsm', { on: { click: () => paintEnd(false) } }, h('span', { text: 'Abbrechen' })),
          h('button.btn.primary.tkpbtn', { disabled: !p.dig && !p.fill, on: { click: () => paintEnd(true) } }, h('span', { text: 'Los, Zwerge!' }))));
      // Leiste auf die Seite, wo der Panzer nicht ist
      pbar.classList.toggle('left', (p.cx0 - camX) > VW / 2);
      pbar.hidden = false;
    }
    // Punkt malen: markiert Rasterzellen im Pinselkreis (nur in Reichweite, nur bis zur Grenze)
    function paintDab(wx, wy) {
      const p = paint, r = P_SIZES[p.size], mode = p.mode === 'dig' ? 1 : p.eng && p.mat === 'steel' ? 3 : 2, st = p.stroke;
      const a = Math.max(0, Math.floor((wx - r) / PM)), b = Math.min(PW - 1, Math.floor((wx + r) / PM)), c0 = Math.max(1, Math.floor((wy - r) / PM)), c1 = Math.min(PH - 1, Math.floor((wy + r) / PM));
      const col = pCol(mode, p.eng);
      let full = false;
      for (let gy = c0; gy <= c1; gy++) for (let gx = a; gx <= b; gx++) {
        const px = gx * PM + PM / 2, py = gy * PM + PM / 2;
        if ((px - wx) ** 2 + (py - wy) ** 2 > r * r) continue;
        if ((px - p.cx0) ** 2 + (py - p.cy0) ** 2 > p.rng * p.rng) continue;
        const id = gy * PW + gx; if (p.m[id] === mode) continue;
        const sol = solidAt(px, py);
        if (mode === 1 && !sol && p.m[id] < 2) continue;   // Luft abbauen bringt nichts
        if (mode >= 2 && sol && p.m[id] !== 1) continue;    // schon Erde
        if (mode >= 2 && (T.some((o) => !o.dead && Math.abs(px - o.x) < 26 * o.scale && py > o.y - 40 * o.scale && py < o.y + 3) || crates.some((k) => !k.gone && Math.abs(px - k.x) < 16 && py > k.y - 24 && py < k.y + 2))) continue;   // niemanden einmauern
        if (mode === 1 ? p.dig >= p.mxD : p.fill + pCost(mode) > p.mxF) { full = true; continue; }
        const old = p.m[id]; if (old === 1) p.dig--; else if (old >= 2) p.fill -= pCost(old);
        p.m[id] = mode; if (mode === 1) p.dig++; else p.fill += pCost(mode);
        p.u[id] = col; st.push(id, old); p.dirty = p.mDirty = true;
      }
      if (full && !p.fullT) { p.fullT = 1; pop(wx, wy - 30, mode === 1 ? 'Genug abgebaut für diesen Zug' : 'Genug gebaut für diesen Zug', ink); }
    }
    // Malfarbe (ABGR) und Kosten: rot = abbauen, grün = Erde, grau = Stein, blau = Stahl (Stahl kostet 2,5-mal so viel)
    const pCol = (m, eng) => (m === 1 ? 0x8c3e48e0 : m === 3 ? 0x99d89a5a : eng ? 0x99a8a4a0 : 0x995aaa46);
    const pCost = (m) => (m === 3 ? 2.5 : 1);
    function paintLine(wx, wy) {
      const p = paint, l = p.last, r = P_SIZES[p.size];
      if (l) { const d = Math.hypot(wx - l[0], wy - l[1]), n = Math.max(1, Math.ceil(d / Math.max(3, r * 0.4))); for (let k = 1; k <= n; k++) paintDab(l[0] + (wx - l[0]) * k / n, l[1] + (wy - l[1]) * k / n); }
      else paintDab(wx, wy);
      p.last = [wx, wy];
    }
    function paintUndo() {
      const p = paint; if (!p || !p.undo.length) return; const st = p.undo.pop();
      for (let k = st.length - 2; k >= 0; k -= 2) { const id = st[k], old = st[k + 1], now = p.m[id]; if (now === 1) p.dig--; else if (now >= 2) p.fill -= pCost(now); p.m[id] = old; if (old === 1) p.dig++; else if (old >= 2) p.fill += pCost(old); p.u[id] = old ? pCol(old, p.eng) : 0; }
      p.dirty = true; paintBar();
    }
    function paintEnd(go) {
      const p = paint; if (!p) return; paint = null; pbar.hidden = true;
      if (!go || over) { phase = 'aim'; syncCtrl(); return; }
      const t = p.t, cols = [];
      // Spalten-Aufträge: Abschnitte (oben, unten) zum Abbauen bzw. Bauen
      for (let gx = 0; gx < PW; gx++) {
        const runs = []; let rs = -1, rm = 0;
        for (let gy = 0; gy <= PH; gy++) { const v = gy < PH ? p.m[gy * PW + gx] : 0; if (v !== rm) { if (rm) runs.push([rm, rs * PM, gy * PM]); rm = v; rs = gy; } }
        if (runs.length) cols.push({ gx, runs, d: Math.abs(gx * PM + PM / 2 - t.x) });
      }
      if (!cols.length) { phase = 'aim'; syncCtrl(); return; }
      cols.sort((q, r2) => q.d - r2.d);
      phase = 'aim'; t.bt = turnsDone;
      const n = cols.length, dur = clamp(n / 22, 1.4, 4.2), dir = Math.sign(cols[cols.length - 1].gx * PM - t.x) || 1;
      cols.forEach((c, k) => { c.st = 0.9 + (k / n) * dur; c.i = c.gx * PM + PM / 2; c.ops = true; c.eng = p.eng; });
      const cave = inCave(t);
      build = { t, kind: 'paint', eng: p.eng, cols, T: 0, dur, fx: t.x, dir, lad: [], plats: [], dw: [0, 1, 2].map((k) => ({ x: t.x + (k - 1) * 4, y: t.y - 24 * t.scale, vx: (k - 1) * (cave ? 30 : 70) + dir * 50, vy: cave ? -110 - k * 10 : -280 - k * 20, ph: 'jump', face: dir, sw: k * 2.1, off: 10 + k * 13, hop: 0 })) };
      phase = 'build'; syncCtrl(); pop(t.x, t.y - 70, 'Zwerge legen los!', t.p.color);
    }
    // Erde in einer Spalte von top bis bot aufschütten
    function fillCol(i, top, bot) {
      top = Math.max(top, 6); if (bot <= top) return;
      const g = ground[i]; sBot[i] = 0;
      if (hasCave(i) && top < cBot[i] && bot > cTop[i]) {   // in einen Hohlraum hinein: Hohlraum verkleinern
        if (top <= cTop[i] + 2) cTop[i] = Math.max(cTop[i], bot);
        else if (bot >= cBot[i] - 2) cBot[i] = Math.min(cBot[i], top);
        else return;   // mitten in der Höhle: das macht das Erd-Raster (keine Säule bis Decke/Boden)
        if (cBot[i] - cTop[i] < 3) { cTop[i] = cBot[i] = 0; airC[i] = 0; }
        return;
      }
      if (bot >= g - 3) { if (top < g) ground[i] = top; return; }   // auf der Oberfläche
      if (hasCave(i)) return;   // zweiter Hohlraum in der Spalte: das macht das Erd-Raster
      if (g - bot < 6) { ground[i] = top; return; }
      if (bot - top < ROOF + 2) return;   // dünne schwebende Platte: Erd-Raster statt dicker Säule nach unten
      ground[i] = top; cTop[i] = Math.max(bot, top + ROOF); cBot[i] = g; airC[i] = bgTop && top > bgTop[i] ? 0 : 1;   /* in der Riesenhöhle: unter dem Fels bleibt Höhle */ if (flo) flo[i] = 1;   // schwebend: Luft darunter
      if (cBot[i] - cTop[i] < 3) { cTop[i] = cBot[i] = 0; airC[i] = 0; }
    }
    // feste Erde im Zell-Raster (Spalten x0..x1, Höhe top..bot): für einen zweiten Hohlraum in einer Spalte (Bunkerdach, Brücke über Höhle)
    function gridSolid(x0, x1, top, bot, keep = false) {   // keep: stehengebliebenes Gelände (sieht genau aus wie das Gelände ringsum)
      grainsOn = true;
      const ga = clamp(Math.floor(x0 / GC), 0, GW - 1), gb = clamp(Math.floor(x1 / GC), 0, GW - 1);
      for (let gx = ga; gx <= gb; gx++) { for (let gy = Math.max(1, Math.floor(top / GC)); gy <= Math.min(GH - 2, Math.floor((bot - 1) / GC)); gy++) { const id = gy * GW + gx; if (G[id] === DIRT || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue; G[id] = DIRT; GV[id] = keep ? 2 : 0; gMark(gx, gy); } gTopCol(gx); }
      gWake(x0 - 12, x1 + 12);
    }
    function paintCol(c) {
      for (let k = 0; k < PM; k++) {
        const i = c.gx * PM + k; if (i < 1 || i >= TW - 1) continue;
        for (const [m, a, b] of c.runs) { if (m === 1) carveCol(i, a, b); else if (!c.eng) fillCol(i, a, b); }   // Engineer: Stein/Stahl liegt nur im Zell-Raster
      }
      if (sandOn) sandSupport(Math.max(0, c.gx * PM - 1), Math.min(TW - 1, c.gx * PM + PM));
      if (!grainsOn && c.runs.some((r) => r[0] >= 2)) grainsOn = true;   // gebaute Erde liegt im Körner-Raster
      if (grainsOn) {   // Sand und Wasser im Bereich: abgebaut bzw. von Erde ersetzt
        const ga = Math.floor(c.gx * PM / GC), gb = Math.min(GW - 1, Math.floor((c.gx * PM + PM - 1) / GC));
        for (const [m, a, b] of c.runs) for (let gx = ga; gx <= gb; gx++) { for (let gy = Math.max(0, Math.floor(a / GC)); gy <= Math.min(GH - 1, Math.floor((b - 1) / GC)); gy++) { const id = gy * GW + gx, nv = m >= 2 && !rockAt(gx * GC + 1.5, gy * GC + 1.5) ? (c.eng ? (m === 3 ? STEEL : STONE) : DIRT) : 0; if (G[id] !== nv) { G[id] = nv; GV[id] = 0; gMark(gx, gy); } } gTopCol(gx); }
        gWake(c.gx * PM - 12, c.gx * PM + PM + 12);
      }
      const y = c.runs[0][1], m = c.runs[0][0];
      for (let k = 0; k < 2; k++) parts.push({ x: c.i, y: y + R() * 8, vx: (R() - 0.5) * 90, vy: -70 - R() * 90, t: 0, life: 0.7, kind: 'chunk', r: 1.5 + R() * 2, rot: R() * 6, c: m === 1 ? map.soil[1] : map.soil[0] });
    }
    function drawPaint(tm) {
      const p = paint; if (!p) return;
      if (p.dirty) { p.cx.putImageData(p.img, 0, 0); p.dirty = false; }
      if (p.mDirty) { p.mDirty = false; pbar.querySelectorAll('.tkpmeter').forEach((el, k) => { const f = Math.min(1, k ? p.fill / p.mxF : p.dig / p.mxD); el.querySelector('b').style.width = `${Math.round(f * 100)}%`; el.querySelector('em').textContent = `${Math.round(f * 100)} %`; }); }
      x.save();
      // Reichweite
      x.fillStyle = dark ? 'rgba(10,14,24,.35)' : 'rgba(20,30,50,.16)';
      x.beginPath(); x.rect(camX - 20, -20, VW + 40, TH + 40); x.arc(p.cx0, p.cy0, p.rng, 0, Math.PI * 2, true); x.fill('evenodd');
      x.strokeStyle = p.t.p.color; x.lineWidth = 2.5; x.setLineDash([10, 8]); x.lineDashOffset = -tm / 60; x.beginPath(); x.arc(p.cx0, p.cy0, p.rng, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      x.imageSmoothingEnabled = false; x.drawImage(p.cv, 0, 0, PW * PM, PH * PM); x.imageSmoothingEnabled = true;
      if (p.cur) { x.strokeStyle = p.mode === 'dig' ? '#e0483e' : '#3f9d58'; x.lineWidth = 2; x.beginPath(); x.arc(p.cur[0], p.cur[1], P_SIZES[p.size], 0, Math.PI * 2); x.stroke(); }
      x.restore();
    }
    function buildStep(dt) {
      const b = build; if (!b) return;
      b.T += dt; let front = null, open = 0, ci = -1;
      for (const c of b.cols) {
        ci++;
        if (c.done) { front = c; b.fi = ci; continue; }
        if (b.T < c.st) { open++; continue; }
        if (c.ops) { paintCol(c); c.done = true; front = c; b.fi = ci; continue; }
        if (!c.started) {
          // frisch gebaute/gegrabene Erde: Schneedecke weg, sonst wandert sie mit nach oben
          c.started = true; for (let i = c.i - 2; i <= c.i + 2; i++) { if (i >= 0 && i < TW) snow[i] = 0; }
          if (c.cave) { cTop[c.i] = c.cave[0]; cBot[c.i] = c.cave[1]; airC[c.i] = c.air ? 1 : 0; } if (c.g1 < c.g0) sBot[c.i] = 0;
          // neuer Weg liegt in einem alten Hohlraum (alte Brücke, Inselunterseite): darunter eine feste Decke lassen, sonst fällt man durch
          else if (!c.cave && hasCave(c.i) && c.g1 > cTop[c.i] - ROOF) { const nt = c.g1 + ROOF; if (nt < cBot[c.i] - 2) cTop[c.i] = nt; else cTop[c.i] = cBot[c.i] = 0; }
        }
        const k = clamp((b.T - c.st) / 0.3, 0, 1), e = k * k * (3 - 2 * k);
        ground[c.i] = c.g0 + (c.g1 - c.g0) * e; front = c; if (grainsOn) gNext[Math.floor(c.i / GC / CHK)] = 1;
        if (k >= 1) { c.done = true; if (c.gs) gridSolid(c.i, c.i, c.gs[0], c.gs[1]); for (let q = Math.max(0, c.i - 8); q <= Math.min(TW - 1, c.i + 8); q++) dmgC[q] = 1; spkDirty = true; } else open++;
        if (R() < 0.04) parts.push({ x: c.i, y: ground[c.i], vx: (R() - 0.5) * 80, vy: -60 - R() * 80, t: 0, life: 0.7, kind: 'chunk', r: 1.5 + R() * 2, rot: R() * 6, c: map.soil[1] });
      }
      if (front) b.fx = front.i;
      const t = b.t, all = !open;
      for (const d of b.dw) {
        if (d.ph === 'jump' || d.ph === 'in') {
          d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
          if (d.ph === 'in') { d.inT = (d.inT || 0) + dt; if ((d.vy > 0 && d.y >= t.y - 20 * t.scale) || d.inT > 1.4) d.ph = 'gone'; continue; }   // spätestens nach 1,4 s ist er drin
          const fl = floorAt(d.x, d.y - 6); if (d.vy > 0 && d.y >= fl) { d.y = fl; d.ph = 'walk'; }
          if (d.y > hazardY() - 6 || d.y > t.y + 140) { d.x = t.x + (d.off - 22) * 0.4; d.y = trackAt(t); d.vx = 0; d.vy = 0; d.ph = 'walk'; }   // nie ins Wasser oder in den Abgrund
          continue;
        }
        if (d.ph === 'gone') continue;
        if (b.kind === 'paint') { paintDw(b, d, b.dw.indexOf(d), dt, all); continue; }
        if (all && (d.backT = (d.backT || 0) + dt) > 2.2) { d.ph = 'in'; d.vx = clamp((t.x - d.x) * 1.4, -320, 320); d.vy = -300 - Math.min(200, Math.max(0, d.y - t.y) * 2); continue; }   // findet keinen Weg zurück: Sprung in den Panzer
        const goal = all ? t.x + (d.off - 22) * 0.6 : b.fx - b.dir * d.off;
        const dx = goal - d.x, sp = 190;
        let stuck = false;
        if (Math.abs(dx) > 3) { const nx = d.x + clamp(dx, -sp * dt, sp * dt), fn = floorAt(nx, d.y - 12); d.face = Math.sign(dx); if (fn > hazardY() - 6 || fn > d.y + 34) stuck = true; else { d.x = nx; d.walk = (d.walk || 0) + dt * 14; d.work = false; } }
        if (stuck) { d.work = !all; if (all) { d.ph = 'in'; d.vx = clamp((t.x - d.x) * 2.2, -240, 240); d.vy = -260 - Math.min(160, Math.max(0, d.y - t.y)); continue; } }
        if (!stuck && Math.abs(dx) <= 3) { d.work = !all; if (all && Math.abs(t.x - d.x) < 26) { d.ph = 'in'; d.vx = clamp((t.x - d.x) * 2.5, -160, 160); d.vy = -230; continue; } }
        if (d.work) { d.sw += dt * 13; if (R() < 0.06) parts.push({ x: d.x + d.face * 8, y: d.y - 4, vx: d.face * (20 + R() * 60), vy: -60 - R() * 60, t: 0, life: 0.5, kind: 'dust', r: 2.5 }); }
        const fl = floorAt(d.x, d.y - 12); if (fl < d.y - 5 && fl > d.y - 22 && d.ph === 'walk' && !d.work) { d.ph = 'jump'; d.vy = -120 - (d.y - fl) * 5; d.vx = d.face * 40; continue; }   /* kleine Stufe: hochhüpfen; wächst der Boden unter ihm (Mauer), fährt er einfach mit hoch */ if (fl < d.y - 5) d.y = fl; d.y += (fl - d.y) * Math.min(1, dt * 16); if (d.y > fl + 40) d.y = fl;
      }
      if ((all && b.dw.every((d) => d.ph === 'gone')) || b.T > b.dur + 9) {
        for (const c of b.cols) { if (c.ops) { if (!c.done) paintCol(c); continue; } if (!c.started && c.cave) { cTop[c.i] = c.cave[0]; cBot[c.i] = c.cave[1]; airC[c.i] = c.air ? 1 : 0; } ground[c.i] = c.g1; if (c.gs && !c.done) gridSolid(c.i, c.i, c.gs[0], c.gs[1]); }
        if (b.lad && (b.lad.length || b.plats.length)) ladFx = { lad: b.lad, plats: b.plats, t: 1.6 };
        if (b.kind === 'boss') for (const c of b.cols) fortifyCol(c.i, 12);
        else if ((t.cls === 'engineer' || t.fort) && b.kind !== 'paint') for (const c of b.cols) fortifyCol(c.i, b.kind === 'bunker' ? ROOF + 3 : b.kind === 'wall' ? 30 : 12);   // Engineer baut mit Stein: Bunkerdach, Mauer und Wege halten viel mehr aus
        if (b.kind !== 'paint') t.fort = 0;
        build = null; liftTanks();
        if (!over) { phase = 'aim'; pop(t.x, t.y - 70, 'Fertig gebaut!', t.p.color); syncCtrl(); if (b.after) later(b.after, 300); }
      }
    }
    // Zwerge beim Selbst-Malen: laufen zur Arbeitsstelle, bauen Leitern und Pixel-Plattformen, wenn es nach oben geht
    let ladFx = null;
    function dwSupport(b, px, py) { let f = floorAt(px, py - 12); for (const q of b.plats) if (Math.abs(px - q.x) < 11 && q.y >= py - 14 && q.y < f) f = q.y; return f; }
    function dwLadder(b, d, top) {
      top = Math.round(top); if (d.y - top < 10) return false;
      for (let y = d.y - 6; y > top - 14; y -= 4) if (solidAt(d.x, y)) return false;   // Schacht muss frei sein
      const L = { x: Math.round(d.x), y0: d.y, y1: top, k: 0 }; b.lad.push(L); d.climb = L; return true;
    }
    function paintDw(b, d, k, dt, all) {
      const t = b.t;
      if (d.climb) {   // Leiter: erst bauen, dann hochklettern, oben eine Plattform legen
        const L = d.climb; d.x = L.x; L.k = Math.min(1, L.k + dt * 2.6);
        if (L.k < 1) { d.work = true; d.sw += dt * 13; return; }
        d.work = false; d.y = Math.max(L.y1, d.y - 140 * dt); d.walk = (d.walk || 0) + dt * 10;
        if (d.y <= L.y1 + 0.5) { d.climb = null; if (!solidAt(L.x, L.y1 + 3)) b.plats.push({ x: L.x, y: L.y1 }); }
        return;
      }
      let tx, ty;
      if (all) { tx = t.x + (d.off - 22) * 0.6; ty = t.y; }
      else { const c = b.cols[Math.max(0, (b.fi ?? 0) - k * 3)], r = c.runs[0]; tx = c.i + (k - 1) * 3; ty = r[2]; }   // unter der Stelle stehen: abbauen von unten, bauen von unten
      let sup = dwSupport(b, d.x, d.y); if (sup < d.y - 14) sup = d.y;   // steckt in frisch gebauter Erde: nicht nach oben springen
      if (d.y < sup - 1) { d.vy = (d.vy || 0) + 900 * dt; d.y = Math.min(sup, d.y + d.vy * dt); return; }   // fällt
      d.vy = 0; d.y = sup;
      if (d.y > hazardY() - 6 || d.y > TH) { d.x = t.x; d.y = trackAt(t); return; }
      const dx = tx - d.x;
      if (Math.abs(dx) > 4) {
        const nx = d.x + clamp(dx, -150 * dt, 150 * dt), fn = dwSupport(b, nx, d.y); d.face = Math.sign(dx);
        if (fn < d.y - 14) { if (!dwLadder(b, d, fn)) { d.work = !all; if (all) { d.ph = 'in'; d.vx = (t.x - d.x) * 2.5; d.vy = -200; } } }
        else if (fn > hazardY() - 6) { d.work = !all; }
        else { d.x = nx; d.walk = (d.walk || 0) + dt * 14; d.work = false; }
      } else if (d.y - ty > 14 && dwLadder(b, d, ty)) { /* klettert */ }
      else { d.work = !all; if (all && Math.abs(t.x - d.x) < 26) { d.ph = 'in'; d.vx = (t.x - d.x) * 2.5; d.vy = inCave(t) ? -120 : -230; } }
      if (d.work) { d.sw += dt * 13; if (R() < 0.06) parts.push({ x: d.x + d.face * 8, y: d.y - 4, vx: d.face * (20 + R() * 60), vy: -60 - R() * 60, t: 0, life: 0.5, kind: 'dust', r: 2.5 }); }
    }
    // Leitern und Plattformen im Pixel-Look
    function drawLadders(lad, plats, a) {
      if (!lad.length && !plats.length) return;
      x.save(); x.globalAlpha = a; const wd = dark ? '#a0703a' : '#c08a48', wl = dark ? '#c9955a' : '#e0b070', dk = dark ? '#4a2f14' : '#6b4520';
      for (const L of lad) {
        const top = L.y0 - (L.y0 - L.y1) * L.k, x0 = L.x - 6, h2 = L.y0 - top;
        x.fillStyle = dk; x.fillRect(x0 - 1, top - 1, 4, h2 + 1); x.fillRect(x0 + 9, top - 1, 4, h2 + 1);
        x.fillStyle = wd; x.fillRect(x0, top, 2, h2); x.fillRect(x0 + 10, top, 2, h2);
        for (let y = L.y0 - 4; y > top; y -= 6) { x.fillStyle = dk; x.fillRect(x0 + 1, y - 1, 10, 3); x.fillStyle = wl; x.fillRect(x0 + 2, y - 1, 8, 2); }
      }
      for (const q of plats) {
        x.fillStyle = dk; x.fillRect(q.x - 12, q.y - 1, 24, 6);
        for (let k = 0; k < 4; k++) { x.fillStyle = k % 2 ? wd : wl; x.fillRect(q.x - 11 + k * 6, q.y, 5, 4); }
        x.fillStyle = dk; x.fillRect(q.x - 9, q.y + 5, 2, 4); x.fillRect(q.x + 7, q.y + 5, 2, 4);
      }
      x.restore();
    }
    function drawDwarves(tm) {
      if (ladFx) { ladFx.t -= 1 / 60; if (ladFx.t <= 0) ladFx = null; else drawLadders(ladFx.lad, ladFx.plats, Math.min(1, ladFx.t)); }
      if (!build) return; const col = build.t.p.color;
      if (build.lad) drawLadders(build.lad, build.plats, 1);
      const k0 = build.dw.length;
      for (let di = 0; di < k0; di++) {
        const d = build.dw[di]; if (d.ph === 'gone') continue;
        // Pixel-Zwerg (gleicher Look wie Gelände und Panzer): Zipfelmütze in Teamfarbe, Gesicht, Bart, Kittel, Gürtel, Stiefel, Werkzeug
        const u = 1.5, air = d.ph === 'jump' || d.ph === 'in', fr = air ? 1 : d.work ? 0 : Math.floor((d.walk || 0) / 2.2) % 4, bob = !air && (fr === 1 || fr === 3) ? -u : 0;
        x.save(); x.translate(Math.round(d.x), Math.round(d.y)); x.scale(d.face || 1, 1);
        const P = (c, px, py, w = 1, hh = 1) => { x.fillStyle = c; x.fillRect(px * u, py * u + bob, w * u, hh * u); };
        const hat = col, hatD = shade(col, -0.3), skin = '#f2c49a', skinD = '#d9a277', beard = di === 1 ? '#d9d2c4' : di === 2 ? '#b87333' : '#f4f1ea', coat = di === 2 ? '#5b7a3a' : di === 1 ? '#7a4f9a' : '#3f6fb0', boot = '#3b2a1e';
        // Beine/Stiefel (4 Bilder Laufzyklus, in der Luft angezogen)
        const lg = air ? [[-3, -3], [1, -3]] : fr === 0 ? [[-3, -2], [1, -2]] : fr === 1 ? [[-4, -2], [2, -3]] : fr === 2 ? [[-3, -2], [1, -2]] : [[-2, -3], [0, -2]];
        for (const [lx, ly] of lg) { P(boot, lx, ly, 2, -ly); P(shade(boot, 0.15), lx, ly, 2, 1); }
        // Kittel + Gürtel
        P(coat, -4, -9, 8, 6); P(shade(coat, -0.25), -4, -9, 1, 6); P(shade(coat, 0.18), 2, -9, 1, 5);
        P('#5a3a22', -4, -5, 8, 1); P('#f2c14e', 0, -5, 1, 1);
        // Arm
        const sw = d.work ? Math.sin(d.sw) : air ? -0.6 : Math.sin((d.walk || 0) * 0.7) * 0.25;
        // Werkzeug: Spitzhacke / Hammer / Schaufel
        x.save(); x.translate(2 * u, -8 * u + bob); x.rotate(-0.4 - sw * 0.9);
        x.fillStyle = '#8a5a32'; x.fillRect(0, -u * 0.5, 9 * u, u);
        x.fillStyle = '#b8c0cc'; if (di === 0) { x.fillRect(8 * u, -3 * u, u, 6 * u); x.fillStyle = '#8b93a0'; x.fillRect(8 * u, -3 * u, u, u); } else if (di === 1) { x.fillRect(7.5 * u, -2 * u, 2.5 * u, 4 * u); x.fillStyle = '#8b93a0'; x.fillRect(7.5 * u, 1 * u, 2.5 * u, u); } else { x.fillRect(8 * u, -1.5 * u, 3 * u, 3 * u); x.fillStyle = '#8b93a0'; x.fillRect(10 * u, -1.5 * u, u, 3 * u); }
        x.fillStyle = skinD; x.fillRect(-u, -u, 2 * u, 2 * u); x.restore();
        // Kopf: Gesicht, Nase, Auge
        P(skin, -3, -13, 6, 4); P(skinD, -3, -13, 1, 4); P('#2a1d14', 1, -12, 1, 1); P('#e8a07a', 3, -11, 1, 1);
        // Bart (fällt über den Kittel)
        P(beard, -3, -10, 6, 2); P(beard, -2, -8, 5, 2); P(beard, -1, -6, 3, 1); P(shade(beard, -0.15), -3, -10, 1, 2);
        // Zipfelmütze (Spitze wippt beim Laufen)
        const tip = Math.round(Math.sin(tm / 230 + di * 2) * (air ? 1.5 : 0.8));
        P(hat, -4, -14, 8, 1); P(hat, -3, -16, 6, 2); P(hat, -2, -18, 4, 2); P(hat, -2 - 1 + tip, -20, 3, 2); P(hatD, -4 + tip, -21, 2, 1);
        P(hatD, -3, -16, 1, 2); P('#ffffff', -4, -14, 8, 1); x.globalAlpha = 0.85; P(hatD, -4, -14, 8, 1); x.globalAlpha = 1;
        // Umriss-Schatten unter den Füßen
        if (!air) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(-4 * u, 0, 8 * u, u * 0.7); }
        x.restore();
      }
    }
    function useExtra(t, k) {
      if (!canAct() || !t.ex[k] || t.usedEx) return;
      applyExtra(t, k); syncCtrl();
    }
    function applyExtra(t, k) {
      t.ex[k]--; t.usedEx = true;
      const id = EXTRAS[k].id;
      if (id === 'heal') { const add = Math.min(t.healAmt, t.hpMax - t.hp); t.hp += add; pop(t.x, t.y - 70, `+${add} Leben`, '#2f9e5b'); sparkle(t.x, t.y - 20, '#2fbf71'); }
      else if (id === 'shield') { t.shield = Math.max(t.shield, 45); pop(t.x, t.y - 70, 'Schild an', t.p.color); }
      else if (id === 'fuel') { t.fuel = t.fuelMax; pop(t.x, t.y - 70, 'Tank voll', t.p.color); }
      else if (id === 'chute') { t.chute = true; pop(t.x, t.y - 70, 'Fallschirm bereit', t.p.color); }
      else { t.scope = true; pop(t.x, t.y - 70, 'Zielhilfe an', t.p.color); }
    }
    // Meldungen so setzen, dass sie weder Namensschilder, Schadenszahlen noch andere Meldungen überdecken
    const pop = (px, py, text, color) => { if (typeof window !== 'undefined' && window.__pops) window.__pops.push((cur() && (cur().cls || 'B')) + ':' + text);
      const w = text.length * 12 + 24;
      for (const t of T) if (Math.abs(px - t.x) < 70 * t.scale + w / 2) py = Math.min(py, (t.tagY ?? t.y - 58 * t.scale) - 74);
      for (let k = 0; k < 8; k++) { const hit = pops.find((q) => q.t < 1.4 && Math.abs(q.x - px) < (q.w + w) / 2 && Math.abs((q.y - q.t * 30) - py) < 33); if (!hit) break; py = hit.y - hit.t * 30 - 35; }
      pops.push({ x: clamp(px, w / 2 + 6, TW - w / 2 - 6), y: Math.max(40, py), text, color, t: 0, w });
    };
    function sparkle(px, py, color) { for (let k = 0; k < 14; k++) parts.push({ x: px + (R() - 0.5) * 40, y: py + (R() - 0.5) * 20, vx: (R() - 0.5) * 60, vy: -40 - R() * 80, t: 0, life: 0.9, kind: 'spark', c: color, r: 2 + R() * 2 }); }

    // ---------- Punkte, Schaden ----------
    function leader() { if (mode.id !== 'bounty') return null; const s = T.slice().sort((a, b) => b.score - a.score)[0]; return s && s.score > 0 ? s : null; }
    function addScore(t, n) { t.score += n; }
    function dealDamage(t, dmg, o, w) {
      if (t.dead || dmg <= 0) return 0;
      if (o && o !== t && o.team === t.team && !O.ff) return 0;
      const friendly = o && o !== t && o.team === t.team;
      if (o) dmg *= o.dmgMul * (o.rage ? 1.25 : 1) * (o.cryR > 0 ? 1.2 : 1);
      if (t.marked > 0 && o && isFoe(o, t)) dmg *= 1.5;
      if (mode.id === 'glass') dmg *= 2;
      // Deckel pro Schuss und Panzer: OP-Waffen höchstens OP_MAX, alle anderen höchstens SHOT_MAX (kein Ein-Schuss-Sieg bei 100 Leben)
      if (w && !w.heal) { const e = shotHits.get(t) || { u: 0, cap: w.cap || (w.swarm ? 45 : SHOT_MAX * (w.boss ? 2 : 1)) }; if (w.op) e.cap = Math.min(e.cap, OP_MAX * (w.boss ? 2 : 1)); dmg = Math.min(dmg, e.cap - e.u); if (dmg <= 0) return 0; e.u += Math.round(dmg); shotHits.set(t, e); }
      dmg = Math.round(dmg);
      if (t.shield > 0) { const ab = Math.min(t.shield, dmg); t.shield -= ab; dmg -= ab; t.shHit = 1; t.shPt = [0, -40 * t.scale]; if (t.shield <= 0) pop(t.x, t.y - 95, 'Schild kaputt', ink); }
      if (dmg <= 0) return 0;
      const lead = leader();
      const real = Math.min(dmg, Math.max(0, t.hp));
      t.hp -= dmg; t.hurt = 1; t.lost += dmg; if (o) t.lastBy = o; dirty = true;
      if (o && isFoe(o, t)) { o.dmg += real; if (scoreMode) addScore(o, real * (lead === t ? 2 : 1)); }
      if (w && w.leech && o && !o.dead) { const add = Math.min(o.hpMax - o.hp, Math.round(dmg * w.leech)); if (add > 0) { o.hp += add; pop(o.x, o.y - 70, `+${add}`, '#2f9e5b'); } }
      if (w && w.poison) t.poison = w.poison;
      if (friendly && t.hp > 0 && (t.ffT || 0) < turnsDone + 1) { t.ffT = turnsDone + 1; pop(t.x, t.y - 95, 'Eigenes Team!', '#e0a106'); }
      if (t.hp <= 0 && t.angel) { t.hp = 1; t.angel = 0; pop(t.x, t.y - 110, 'Schutzengel!', '#f5d76e'); sparkle(t.x, t.y - 20, '#f5d76e'); }
      if (t.hp <= 0) kill(t, o, lead === t);
      return dmg;
    }
    // Panzer-Explosion: erst Funken und Stichflamme, dann großer Feuerball, Turm fliegt weg, Wrack brennt nach
    function tankBlast(t) {
      const cx = t.x, cy = t.y - 14 * t.scale, sc = t.scale;
      t.burn = 7;
      pop(cx, t.y - 70 * sc, 'Zerstört!', '#e0483e');
      booms.push({ x: cx, y: cy, r: 34 * sc, t: 0 });
      for (let k = 0; k < 18; k++) parts.push({ x: cx, y: cy, vx: (R() - 0.5) * 520, vy: -R() * 420, t: 0, life: 0.4, kind: 'spark', c: k % 2 ? '#ffd166' : '#ff7a1a', r: 2 });
      shake = Math.max(shake, 6);
      fxLater(() => {
        booms.push({ x: cx, y: cy - 6, r: 115 * sc, t: 0, big: true });
        flash = Math.max(flash, 0.35); shake = Math.max(shake, 18);
        for (let k = 0; k < 42; k++) { const a = -Math.PI * R(), sp = 160 + R() * 560; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.8 + R() * 1.1, kind: 'ember', r: 1.5 + R() * 2.5 }); }
        for (let k = 0; k < 16; k++) parts.push({ x: cx, y: cy, vx: (R() - 0.5) * 460, vy: -180 - R() * 420, t: 0, life: 1.8, kind: 'chunk', r: 3 + R() * 4, rot: R() * 6, c: k % 3 ? t.p.color : '#555' });
        parts.push({ x: cx, y: cy - 10, vx: (R() - 0.5) * 220, vy: -560, t: 0, life: 2.4, kind: 'chunk', r: 9 * sc, rot: 0, c: t.p.color });   // Turm
        for (let k = 0; k < 14; k++) parts.push({ x: cx + (R() - 0.5) * 60 * sc, y: cy - R() * 50 * sc, vx: wind * 14 + (R() - 0.5) * 50, vy: -25 - R() * 45, t: 0, life: 2.6 + R() * 1.6, kind: 'smoke', r: 14 + R() * 16 });
        for (let k = 0; k < 20; k++) parts.push({ x: cx + (R() - 0.5) * 24, y: cy, vx: (R() - 0.5) * 60, vy: -260 - R() * 280, t: 0, life: 0.6, kind: 'spark', c: k % 2 ? '#ff7a1a' : '#ffe27a', r: 3 });
        scorches.push({ x: cx, y: t.y, r: 70 * sc }); if (scorches.length > 40) scorches.shift();
      }, 320);
      fxLater(() => booms.push({ x: cx, y: cy - 44 * sc, r: 62 * sc, t: 0, big: true }), 420);
      fxLater(() => { booms.push({ x: cx + (R() - 0.5) * 40, y: cy - 20, r: 45 * sc, t: 0 }); shake = Math.max(shake, 7); }, 760);
      for (let k = 0; k < 4; k++) fxLater(() => { miniBoom(cx + (R() - 0.5) * 70 * sc, cy - 10 - R() * 50 * sc, 0.7 + R() * 0.5); if (k === 1) pop(cx, t.y - 100 * sc, 'Munition geht hoch!', '#e0483e'); }, 1000 + k * 230);   // Munition im Wrack knallt nach
    }
    function kill(t, o, wasLead) {
      if (ctf) for (const f of ctf.f) if (f.by === t) { f.by = null; f.x = clamp(t.x, 20, TW - 20); f.y = t.y; pop(t.x, t.y - 120, 'Flagge fällt!', CTF_COL[f.team]); }
      t.dead = true; t.hp = 0; t.deaths++; t.poison = 0; t.deathTurn = turnsDone; deathOrder.push(t);
      if (t.liq) { t.lost = 0; t.hurt = 0; } else tankBlast(t);
      if (t.castle) castleCollapse(t);
      if (o && isFoe(o, t)) { o.kills++; if (scoreMode) addScore(o, 50 * (wasLead ? 2 : 1)); feed.push({ txt: `${o.p.name} erwischt ${t.p.name}`, c: o.p.color, t: 0 }); }
      else if (o && o !== t && o.team === t.team) feed.push({ txt: `${o.p.name} erwischt ${t.p.name} (eigenes Team)`, c: o.p.color, t: 0 });
      else if (o === t) feed.push({ txt: `${t.p.name} hat sich selbst erwischt`, c: t.p.color, t: 0 });
      else feed.push({ txt: `${t.p.name} ist raus`, c: t.p.color, t: 0 });
      if (feed.length > 4) feed.shift();
      if (!over && !solo && !t.boss && endCheck()) { legSlow = 1.5; flash = Math.max(flash, 0.6); shake = Math.max(shake, 26); pop(t.x, t.y - 150 * Math.max(1, t.scale * 0.6), 'ENTSCHEIDENDER TREFFER!', '#e0483e'); }   // Zeitlupe beim letzten Abschuss
    }
    // Krater: liegt der Kreis ganz unter der Oberfläche, entsteht eine Höhle (die Decke bleibt stehen), sonst ein offener Krater
    function carve(cx, cy, r) {
      for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(TW, Math.ceil(cx + r)); i++) {
        const d = Math.sqrt(Math.max(0, r * r - (i - cx) ** 2)); carveCol(i, cy - d, cy + d);
      }
      // seitlich offene Höhle (Krater in einen steilen Hang): ist ein Überhang → dahinter Luft statt dunkler Höhlenwand, keine senkrechte Kante
      { const a0 = Math.max(1, Math.floor(cx - r) - 1), a1 = Math.min(TW - 2, Math.ceil(cx + r) + 1);
        for (let pass = 0; pass < 2; pass++) for (let n = 0; n <= a1 - a0; n++) {
          const i = pass ? a1 - n : a0 + n, j = pass ? i + 1 : i - 1; if (!hasCave(i) || airC[i] || darkC[i] || (bgTop && cTop[i] >= bgTop[i] - 2)) continue;   // Höhle mit Loch darüber bleibt Höhle
          if ((!hasCave(j) && ground[j] > cTop[i] + 2) || (hasCave(j) && airC[j] && cBot[j] > cTop[i] + 2 && cTop[j] < cBot[i] - 2)) airC[i] = 1;
        } }
      if (sandOn) sandSupport(Math.max(0, Math.floor(cx - r)), Math.min(TW, Math.ceil(cx + r)) - 1);
      if (grainsOn) grainCarve(cx, cy, r);
    }
    // eine Spalte von top bis bot ausheben (offen oder als Höhle)
    // dünne Erdnadeln, die zwischen zwei Kratern stehen bleiben, fallen weg (nur an beschädigten Stellen, Bergspitzen der Karte bleiben)
    const dmgC = new Uint8Array(TW); let spkDirty = false; let wakeRR = 0;
    function spikeFix() {
      spkDirty = false;
      // Schmale Gruben und dünne Spitzen werden über den NÄCHSTEN höheren/tieferen Rand erkannt (Breite höchstens SW Spalten).
      // Früher wurde fest 6 Spalten links/rechts verglichen: das ergab Kämme (jede 6. Spalte anders) und Schlitze bis zum Höhlenboden.
      const SW = 5;
      for (let pass = 0; pass < 2; pass++) for (let i = SW + 1; i < TW - SW - 1; i++) {
        if (!dmgC[i]) continue;
        if (!hasCave(i)) {   // schmale feste Säule mitten in einer Höhle (Nachbarn links/rechts haben Höhle): Höhle wiederherstellen
          let l = -1, r = -1; for (let k = 1; k <= 3; k++) { if (l < 0 && hasCave(i - k)) l = i - k; if (r < 0 && hasCave(i + k)) r = i + k; }
          if (l >= 0 && r >= 0 && Math.abs(cTop[l] - cTop[r]) < 30 && ground[i] < Math.max(cTop[l], cTop[r])) { const ct = Math.max(ground[i] + ROOF, cTop[l], cTop[r]), cb = Math.min(cBot[l], cBot[r]); if (cb > ct + 3) { cTop[i] = ct; cBot[i] = cb; airC[i] = airC[l] || airC[r] ? 1 : 0; continue; } }
        }
        if (hasCave(i) && cTop[i] - ground[i] < 4) { ground[i] = Math.max(ground[i], cBot[i]); cTop[i] = cBot[i] = 0; airC[i] = 0; continue; }   // hauchdünne Decke: bricht ein
        if (hasCave(i)) { let a0 = i, b0 = i; while (a0 > 0 && hasCave(a0 - 1) && i - a0 < 8) a0--; while (b0 < TW - 1 && hasCave(b0 + 1) && b0 - i < 8) b0++; if (b0 - a0 + 1 <= 3) { const ct = cTop[i], open = (j) => j >= 0 && j < TW && !hasCave(j) && ground[j] > ct + 2; const roof = open(a0 - 1) && open(b0 + 1); for (let q = a0; q <= b0; q++) { if (roof) ground[q] = Math.max(ground[q], cBot[q]); cTop[q] = cBot[q] = 0; airC[q] = 0; } } continue; }   // schmales Deckenstück über offenem Loch: bricht runter (statt Säule)   // schmaler senkrechter Höhlenschlitz (auch mehrere nebeneinander wie ein Kamm): zu. Spalten mit Höhle sonst nie anfassen (kein Durchbruch bis zum Höhlenboden)
        const g = ground[i]; let a = -1, b = -1;
        if (!build) {   // schmale Grube: zuschütten bis zum tieferen Rand
          for (let k = 1; k <= SW; k++) if (ground[i - k] < g - 10) { a = i - k; break; }
          if (a >= 0) for (let k = 1; i + k - a - 1 <= SW; k++) if (ground[i + k] < g - 10) { b = i + k; break; }
          if (a >= 0 && b >= 0) {
            ground[i] = Math.max(ground[a], ground[b]);
            // Loch durch eine Platte über einer Höhle (Riesenhöhle, Brücke): Pfropfen mit Höhle darunter, keine Säule bis zum Boden
            if (hasCave(a) && hasCave(b)) { const ct = Math.max(ground[i] + ROOF, Math.max(cTop[a], cTop[b])), cb = Math.min(cBot[a], cBot[b]); if (cb > ct + 3) { cTop[i] = ct; cBot[i] = cb; airC[i] = airC[a] || airC[b] ? 1 : 0; } }
            continue;
          }
        }
        a = b = -1;   // dünne Spitze: abtragen bis zum höheren Rand
        for (let k = 1; k <= SW; k++) if (ground[i - k] > g + 8) { a = i - k; break; }
        if (a >= 0) for (let k = 1; i + k - a - 1 <= SW; k++) if (ground[i + k] > g + 8) { b = i + k; break; }
        if (a >= 0 && b >= 0 && !hasCave(a) && !hasCave(b)) ground[i] = Math.min(ground[a], ground[b]);
      }
    }
    // ---------- Felsbrocken: Erde ohne Halt stürzt ein, beschädigte Überhänge und Kanten bröckeln Zug für Zug ab ----------
    // sup[i] = 1: die Erdplatte über der Höhle von Spalte i hängt (über Nachbarspalten) am Boden
    let flo = null, clpDirty = false, bould = [];
    const crb = new Uint8Array(TW), pin = new Uint8Array(TW);   // pin: Brückenende liegt auf dem Hang auf (Karte), hält bis es getroffen wird
    const ROCK_W = { id: 'rock', name: 'Felsbrocken', dmg: 10, r: 0, c: '#8a7a66', boss: true };
    const hsh = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    function slabSup() {
      const sup = new Uint8Array(TW);
      for (let i = 0; i < TW; i++) if (!hasCave(i) || i === 0 || i === TW - 1 || pin[i]) sup[i] = 1;
      const link = (i, j) => { const b = cTop[i]; if (!hasCave(j)) return ground[j] < b - 2; return cBot[j] < b - 2 || (sup[j] && Math.max(ground[i], ground[j]) < Math.min(b, cTop[j]) - 2); };
      for (let it = 0; it < 8; it++) {
        let ch = 0;
        for (let i = 1; i < TW; i++) if (!sup[i] && link(i, i - 1)) { sup[i] = 1; ch = 1; }
        for (let i = TW - 2; i >= 0; i--) if (!sup[i] && link(i, i + 1)) { sup[i] = 1; ch = 1; }
        if (!ch) break;
      }
      return sup;
    }
    function clpInit() {
      let sup = slabSup();
      for (let i = 1; i < TW - 1; i++) { if (sup[i] || !hasCave(i)) continue; let b = i; while (b + 1 < TW - 1 && hasCave(b + 1) && !sup[b + 1]) b++;
        if (!hasCave(i - 1) && ground[i - 1] - cTop[i] < 30) for (let q = i; q < Math.min(b + 1, i + 3); q++) pin[q] = 1;
        if (!hasCave(b + 1) && ground[b + 1] - cTop[b] < 30) for (let q = Math.max(i, b - 2); q <= b; q++) pin[q] = 1;
        i = b; }
      sup = slabSup(); flo = new Uint8Array(TW); for (let i = 0; i < TW; i++) if (!sup[i]) flo[i] = 1; }   // schwebende Inseln der Karte/des Editors bleiben
    // Platte a..b (über der Höhle) bricht ab und wird zu fallenden Brocken
    function dropSlab(a, b, big) {
      const o = cur(); let x0 = a, n = 0;
      while (x0 <= b) {
        const w = Math.min(b - x0 + 1, Math.round((big ? 14 : 9) + hsh(x0 + turnsDone) * (big ? 14 : 8)));
        let top = Infinity, bot = -Infinity; for (let i = x0; i < x0 + w; i++) { top = Math.min(top, ground[i]); bot = Math.max(bot, cTop[i]); }
        const H = bot - top, nv = Math.max(1, Math.ceil(H / 28));
        if (H >= 3) for (let v = 0; v < nv && bould.length < 90; v++) {
          const h = H / nv, cx = x0 + w / 2, cy = top + h * (v + 0.5), r1 = hsh(cx * 3.1 + v), r2 = hsh(cx * 7.3 + v);
          bould.push({ x: cx, y: cy, w: w + 2, h: h + 2, vx: (r1 - 0.5) * (big ? 140 : 60), vy: big ? -r2 * 120 : 20, rot: 0, vr: (r2 - 0.5) * (big ? 5 : 3), o, hit: new Set(), sd: (cx * 13 + v * 7) | 0, gen: 0 });
          n++;
        }
        for (let i = x0; i < x0 + w; i++) { ground[i] = cBot[i]; cTop[i] = cBot[i] = 0; airC[i] = 0; if (flo) flo[i] = 0; if (grainsOn) gWakeCol(Math.floor(i / GC)); }
        x0 += w;
      }
      if (n) { for (let i = 0; i < 5 + n; i++) parts.push({ x: a + R() * (b - a), y: ground[a] - 10, vx: (R() - 0.5) * 120, vy: -40 - R() * 60, t: 0, life: 1 + R(), kind: 'smoke', r: 6 + R() * 8 });
        shake = Math.max(shake, big ? 12 : 4); if (big) { msg = 'Einsturz!'; msgT = 1.1; } }
      for (let k = Math.max(0, a - 8); k <= Math.min(TW - 1, b + 8); k++) dmgC[k] = 1; spkDirty = true; clpDirty = true;
    }
    const NO_COLLAPSE = true;   // Wunsch 14.12.: Gelände stürzt nicht mehr ein (kein Einsturz, kein Abbröckeln)
    function collapseCheck() {
      clpDirty = false; if (!flo || NO_COLLAPSE) return;
      const sup = slabSup();
      for (let i = 1; i < TW - 1; i++) {
        if (sup[i] || !hasCave(i) || flo[i]) continue;
        let b = i; while (b + 1 < TW - 1 && hasCave(b + 1) && !sup[b + 1]) b++;
        let fl = 0; for (let q = i; q <= b; q++) fl += flo[q];
        if (fl * 2 <= b - i + 1) dropSlab(i, b, true);
        i = b;
      }
    }
    // jeden Zug: höchstens 3 Stellen bröckeln (Überhang-Spitze, lange dünne Brücke, beschädigte Kliffkante)
    function crumbleTurn() {
      if (!flo || mode.id === 'ink' || NO_COLLAPSE) return;
      const cand = [];
      for (let i = 1; i < TW - 1; i++) {
        if (!hasCave(i) || !airC[i] || flo[i]) continue;
        let b = i; while (b + 1 < TW - 1 && hasCave(b + 1) && airC[b + 1] && !flo[b + 1]) b++;
        let dm = 0, th = 0; for (let q = i; q <= b; q++) { dm |= dmgC[q]; th += cTop[q] - ground[q]; }
        const L = b - i + 1; th /= L;
        if (dm && L >= 12) {
          const sL = pin[i] || (!hasCave(i - 1) && ground[i - 1] < cTop[i] - 2), sR = pin[b] || (!hasCave(b + 1) && ground[b + 1] < cTop[b] - 2);
          if (sL && !sR && L > th * 1.3 + 16) cand.push(['tip', b - Math.min(L - 4, 8 + ((hsh(b) * 8) | 0)), b]);
          else if (sR && !sL && L > th * 1.3 + 16) cand.push(['tip', i, i + Math.min(L - 4, 8 + ((hsh(i) * 8) | 0))]);
          else if (L > th * 4 + 40) { const m = (i + b) >> 1; cand.push(['mid', m - 6, m + 6]); }
        }
        i = b;
      }
      for (let i = 4; i < TW - 6; i++) {   // Kliffkante oben: rechts oder links fällt es steil ab
        if (!dmgC[i] || hasCave(i) || crb[i] >= 2) continue;
        for (const d of [1, -1]) { const j = i + d * 4; if (j < 0 || j >= TW || hasCave(j)) continue; if (ground[j] > ground[i] + 40 && Math.abs(ground[i - d] - ground[i]) < 6) { cand.push(['edge', i, d]); i += 10; break; } }
      }
      let k = 0;
      while (cand.length && k < 3) {
        const c = cand.splice((R() * cand.length) | 0, 1)[0]; if (R() < 0.45) continue; k++;
        if (c[0] !== 'edge') { dropSlab(c[1], c[2], false); continue; }
        const e = c[1], d = c[2], wd = 8 + ((R() * 8) | 0), dep = 9 + R() * 10, o = cur();
        for (let q = 0; q < wd; q++) { const i = e - d * q; if (i < 1 || i >= TW - 1 || hasCave(i)) continue; ground[i] += dep * (1 - q / wd); crb[i]++; if (grainsOn) gWakeCol(Math.floor(i / GC)); }
        bould.push({ x: e - d * wd * 0.35, y: ground[e] - dep * 0.4, w: wd * 0.8 + 3, h: dep + 2, vx: d * (60 + R() * 50), vy: -30, rot: 0, vr: d * (1 + R() * 2), o, hit: new Set(), sd: (e * 17) | 0, gen: 1 });
        parts.push({ x: e, y: ground[e] - 6, vx: d * 40, vy: -30, t: 0, life: 1.2, kind: 'smoke', r: 6 });
      }
    }
    function rockEvict(a, b) {   // Körner/Wasser, die jetzt im Fels stecken, nach oben schieben
      if (!grainsOn) return;
      for (let gx = Math.max(0, Math.floor(a / GC)); gx <= Math.min(GW - 1, Math.ceil(b / GC)); gx++) {
        const px = gx * GC + 1.5;
        for (let gy = GH - 1; gy >= 0; gy--) { const id = gy * GW + gx; if (!G[id] || !rockAt(px, gy * GC + 1.5)) continue;
          let up = gy - 1; while (up > 0 && (G[up * GW + gx] || rockAt(px, up * GC + 1.5))) up--;
          const v = G[id], c = GV[id]; G[id] = 0; GV[id] = 0; if (up > 0) { G[up * GW + gx] = v; GV[up * GW + gx] = c; } gMark(gx, gy); }
        gTopCol(gx); gWakeCol(gx);
      }
    }
    function boulderLand(q) {
      let sy = q.y + q.h * 0.5; for (let k = 0; k < 60 && solidAt(q.x, sy - 1); k++) sy--;
      const v = q.vy, M = q.w * q.h;
      if (v > 520 && M > 260 && q.gen < 2) {   // großer Brocken zerplatzt beim Aufprall
        const n = 2 + ((hsh(q.sd) * 2) | 0);
        for (let k = 0; k < n; k++) { const f = 1 / Math.sqrt(n), r1 = hsh(q.sd + k * 5.7); bould.push({ x: q.x + (k - (n - 1) / 2) * q.w * 0.4, y: sy - q.h * f * 0.6 - 2, w: q.w * f + 2, h: q.h * f + 2, vx: (k - (n - 1) / 2) * 140 + (r1 - 0.5) * 80 + q.vx * 0.3, vy: -v * (0.22 + r1 * 0.15), rot: q.rot, vr: (r1 - 0.5) * 10, o: q.o, hit: new Set(q.hit), sd: q.sd * 3 + k, gen: q.gen + 1 }); }
        debris(q.x, sy, 10, 0.8); smoke(q.x, sy, 3); shake = Math.max(shake, 10);
        return;
      }
      // bleibt stecken: ragt schräg aus dem Boden
      const hw = q.w * 0.55, tilt = Math.sin(q.rot) * 0.35;
      for (let i = Math.max(1, Math.floor(q.x - hw)); i <= Math.min(TW - 2, Math.ceil(q.x + hw)); i++) {
        const rel = (i - q.x) / hw, top = sy - q.h * 0.6 * (1 - 0.5 * rel * rel) + rel * tilt * q.h - hsh(i + q.sd) * 2.5;
        const bot = floorAt(i, top); if (bot - top < 1) continue; fillCol(i, top, bot + 1);
      }
      rockEvict(q.x - hw, q.x + hw);
      for (const t of T) { if (t.dead || q.hit.has(t) || Math.abs(t.x - q.x) > hw + 18 * t.scale || Math.abs(t.y - sy) > 34) continue; q.hit.add(t); dealDamage(t, Math.max(2, Math.round(Math.min(26, M / 60) * 0.5)), q.o, ROCK_W); }
      debris(q.x, sy, Math.round(4 + M / 80), 0.5); smoke(q.x, sy, M > 200 ? 2 : 1); shake = Math.max(shake, Math.min(9, M / 60));
      liftTanks(); dirty = true;
    }
    function boulderStep(dt) {
      for (const q of bould) {
        q.vy = Math.min(q.vy + 900 * dt, 900); q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
        if (q.x < 0) q.x += TW; else if (q.x >= TW) q.x -= TW;   // Kartenrand-Teleporter
        if (q.vy > 140) for (const t of T) {
          if (t.dead || q.hit.has(t)) continue;
          if (Math.abs(q.x - t.x) < q.w / 2 + 16 * t.scale && q.y + q.h / 2 > t.y - 26 * t.scale && q.y - q.h / 2 < t.y + 4) {
            q.hit.add(t); dealDamage(t, Math.max(3, Math.min(35, Math.round(q.w * q.h / 40 * Math.min(1, q.vy / 500)))), q.o, ROCK_W);
            q.vy *= 0.4; q.vx += (q.x < t.x ? -1 : 1) * 90; debris(q.x, q.y + q.h / 2, 6, 0.5); shake = Math.max(shake, 8);
          }
        }
        if (q.vy > 0 && solidAt(q.x, q.y + q.h * 0.5)) { q.gone = true; boulderLand(q); }
        else if (q.y > TH + 80) q.gone = true;
      }
      if (bould.some((q) => q.gone)) bould = bould.filter((q) => !q.gone);
    }
    function drawBoulders() {
      if (!bould.length) return;
      const c0 = soilCols[0], c1 = soilCols[1];
      for (const q of bould) {
        x.save(); x.translate(q.x, q.y); x.rotate(q.rot); const a = q.w / 2, b = q.h / 2;
        x.beginPath();
        for (let k = 0; k < 7; k++) { const an = (k / 7) * Math.PI * 2, j = 0.78 + hsh(q.sd + k) * 0.3; const px = Math.cos(an) * a * j, py = Math.sin(an) * b * j; k ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.closePath(); x.fillStyle = c0; x.fill(); x.lineWidth = 1.5; x.strokeStyle = c1; x.stroke();
        x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(-a * 0.5, -b * 0.6, a * 0.7, Math.max(1.5, b * 0.25));
        x.restore();
      }
    }
    function carveCol(i, top, bot) {
      {
        bot = Math.min(FLOOR, bot);
        if (bot <= ground[i]) return;
        for (let k = Math.max(0, i - 8); k <= Math.min(TW - 1, i + 8); k++) dmgC[k] = 1; spkDirty = true; pin[i] = 0;
        const cave = hasCave(i);
        if (top - ground[i] < ROOF) {   // offen
          ground[i] = Math.max(ground[i], bot);
          if (cave && ground[i] >= cTop[i] - ROOF) { ground[i] = Math.max(ground[i], cBot[i]); cTop[i] = cBot[i] = 0; }
        } else if (cave) {   // Höhle vergrößern
          // neues Loch liegt getrennt über/unter der Höhle (z. B. Tunnel in den Höhlenboden): nur EIN Hohlraum je Spalte möglich,
          // also die Erde dazwischen als Erd-Zellen behalten, sonst wäre alles zwischen Höhle und Tunnel weg
          const gap = top > cBot[i] + 3 ? [cBot[i], top] : bot < cTop[i] - 3 ? [bot, cTop[i]] : null;
          cTop[i] = Math.min(cTop[i], top); cBot[i] = Math.max(cBot[i], bot);
          if (gap && cTop[i] - ground[i] >= ROOF) gridSolid(i, i, gap[0], gap[1], true);
          if (cTop[i] - ground[i] < ROOF) { ground[i] = cBot[i]; cTop[i] = cBot[i] = 0; }
        } else { cTop[i] = top; cBot[i] = bot; }
        ground[i] = Math.min(FLOOR, ground[i]);
      }
    }
    // ---------- Sand ----------
    // Sand ohne Halt darunter fällt als Block nach unten (Panzer darauf fahren mit)
    function sandSupport(a, b) {
      for (let i = a; i <= b; i++) {
        if (sBot[i] <= ground[i] + 0.5 || !hasCave(i) || cTop[i] >= sBot[i] - 0.5) continue;
        const top = ground[i], h = cTop[i] - ground[i], rest = sBot[i] > cBot[i] ? sBot[i] : 0;
        ground[i] = cBot[i]; cTop[i] = cBot[i] = 0; sBot[i] = rest;
        if (h > 0.5) startFall(i, top, h, 0);
        for (const t of T) if (!t.dead && Math.abs(t.x - i) < 20 * t.scale && Math.abs(t.y - top) < 8) t.sandRide = true;
      }
    }
    function startFall(i, top, h, v0) {
      if (fH[i] > 0) { fH[i] += h; fY[i] = Math.min(fY[i], top); return; }
      fH[i] = h; fY[i] = top; fV[i] = v0; fS[i] = 0; fallCols.add(i);
    }
    // Sand rutscht, bis die Hänge flach genug sind; an Abbruchkanten rieselt er herunter
    function slumpPass(rate, live) {
      let moved = 0; const fw = (sandFlip ^= 1);
      for (let n = 0; n < TW - 1; n++) {
        const i0 = fw ? n : TW - 2 - n, i1 = i0 + 1;
        const h = ground[i0] < ground[i1] ? i0 : i1, l = h === i0 ? i1 : i0, diff = ground[l] - ground[h];
        if (diff <= REP) continue;
        const av = sBot[h] - ground[h]; if (av <= 0.05 || fH[h] > 0) continue;
        if (diff > 40) {
          if (!live) continue;
          const a = Math.min(av, rate * 0.6, 3); ground[h] += a; startFall(l, ground[h] - a, a, 40); moved += a;
          if (R() < 0.08) parts.push({ x: l, y: ground[h], vx: (l - h) * 30, vy: 20, t: 0, life: 0.9, kind: 'chunk', r: 1.2 + R() * 1.5, rot: R() * 6, c: sandCol()[0] });
          continue;
        }
        const a = Math.min((diff - REP) / 2, av, rate);
        ground[h] += a; if (sBot[l] <= ground[l] + 0.05) sBot[l] = ground[l]; ground[l] -= a; moved += a;
      }
      return moved;
    }
    const sandCol = () => (dark ? ['#a8925e', '#8a7444', '#c2ab74'] : ['#f0d991', '#dcbd6e', '#e6c97a']);
    function sandStep(dt) {
      if (grainsOn) grainStep(dt);
      if (!sandOn) return;
      sandMoved = slumpPass(90 * dt, true) + slumpPass(90 * dt, true);
      if (!fallCols.size) return;
      let disp = 0;
      for (const i of fallCols) {
        fV[i] += 900 * dt; fY[i] += fV[i] * dt;
        if (!fS[i] && waterY < TH && fY[i] + fH[i] > waterY) {   // taucht ins Wasser: spritzt und verdrängt Wasser
          fS[i] = 1; disp += fH[i];
          if (i % 7 === 0) { splashW(i, Math.min(6, 1 + fH[i] / 8)); for (let k = 0; k < 2; k++) parts.push({ x: i, y: waterY, vx: (R() - 0.5) * 140, vy: -80 - R() * 200, t: 0, life: 0.8, kind: 'drop', c: '#7fc0ff', r: 2.2 }); }
          if (i % 9 === 0) parts.push({ x: i, y: waterY + 10, vx: (R() - 0.5) * 10, vy: 14 + R() * 10, t: 0, life: 2.2, kind: 'murk', r: 6 + R() * 6 });
        }
        if (fY[i] + fH[i] >= ground[i]) {
          if (ground[i] < FLOOR - 1) { if (sBot[i] <= ground[i] + 0.05) sBot[i] = ground[i]; ground[i] -= fH[i]; if (i % 6 === 0 && fV[i] > 220) parts.push({ x: i, y: ground[i], vx: (R() - 0.5) * 60, vy: -20, t: 0, life: 0.6, kind: 'dust', r: 4 }); }
          fH[i] = 0; fallCols.delete(i);
        }
      }
      if (disp > 0 && waterY < TH) { waterY = Math.max(OFF + THL * 0.35, waterY - disp * 2.5 / TW); }
    }
    function drawSandLayer() {
      const a0 = Math.max(0, Math.floor(camX) - 4), b0 = Math.min(TW - 1, Math.ceil(camX + VW) + 4), runs = []; let a = -1;
      for (let i = a0; i <= b0 + 1; i++) { const on = i <= b0 && sBot[i] > ground[i] + 0.6; if (on && a < 0) a = i; else if (!on && a >= 0) { runs.push([a, i - 1]); a = -1; } }
      if (!runs.length) return;
      const sc = sandCol();
      x.beginPath(); for (const [p, q] of runs) { x.moveTo(p, ground[p] - 2); for (let i = p; i <= q; i += 2) x.lineTo(i, ground[i] - 2); x.lineTo(q + 1, ground[q] - 2); x.lineTo(q + 1, sBot[q]); for (let i = q; i >= p; i -= 2) x.lineTo(i, sBot[i]); x.lineTo(p, sBot[p]); x.closePath(); }
      x.fillStyle = sc[0]; x.fill();
      x.fillStyle = dark ? 'rgba(255,240,200,.13)' : 'rgba(150,110,40,.22)';
      for (const [p, q] of runs) for (let i = p - (p % 5); i <= q; i += 5) { if (i < p) continue; const d = sBot[i] - ground[i]; for (let k = 3; k < d; k += 8) { const h = ((i * 92821 + k * 1237) % 997) / 997; x.fillRect(i + h * 4, ground[i] + k + h * 6, 1.6, 1.6); } }
      x.strokeStyle = dark ? 'rgba(255,240,200,.08)' : 'rgba(170,130,50,.22)'; x.lineWidth = 1.2; x.beginPath();
      for (const [p, q] of runs) for (const off of [12, 26]) { let pen = false; for (let i = p; i <= q; i += 3) { const y = ground[i] + off + Math.sin(i / 23) * 2; if (y < sBot[i] - 3) { pen ? x.lineTo(i, y) : x.moveTo(i, y); pen = true; } else pen = false; } }
      x.stroke();
      x.strokeStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(120,85,30,.4)'; x.lineWidth = 1.5; x.beginPath();
      for (const [p, q] of runs) { x.moveTo(p, sBot[p]); for (let i = p; i <= q; i += 2) x.lineTo(i, sBot[i]); } x.stroke();
    }
    function sandRunsLine(dy) { let pen = false; for (let i = Math.max(0, Math.floor(camX) - 4); i < Math.min(TW, camX + VW + 4); i += 3) { if (sBot[i] > ground[i] + 0.6 && fH[i] === 0) { pen ? x.lineTo(i, ground[i] + dy) : x.moveTo(i, ground[i] + dy); pen = true; } else pen = false; } }
    function drawFallingSand() {
      if (!fallCols.size) return;
      const cols = [...fallCols].sort((p, q) => p - q), sc = sandCol(); let run = [];
      x.save(); x.fillStyle = sc[0]; x.strokeStyle = ink; x.lineWidth = 1.3; x.lineJoin = 'round';
      const flush = () => {
        if (!run.length) return; const e = run[run.length - 1];
        x.beginPath(); x.moveTo(run[0], fY[run[0]]); for (const i of run) x.lineTo(i, fY[i]); x.lineTo(e + 1.5, fY[e]); x.lineTo(e + 1.5, fY[e] + fH[e]); for (let k = run.length - 1; k >= 0; k--) x.lineTo(run[k], fY[run[k]] + fH[run[k]]); x.closePath(); x.fill();
        if (run.length > 4) { x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1; }
        run = [];
      };
      for (const i of cols) { const lst = run[run.length - 1]; if (run.length && (i !== lst + 1 || Math.abs(fY[i] - fY[lst]) > 10)) flush(); run.push(i); }
      flush(); x.restore();
    }
    // ---------- Körner-Sand: Simulation ----------
    function gFree(gx, gy) { if (gx < 0 || gx >= GW || gy >= GH) return false; const v = G[gy * GW + gx]; return (!v || v === WAT || v === LAV || v === PLANT) && !rockAt(gx * GC + 1.5, gy * GC + 1.5); }   // Sand begräbt Pflanzen
    function wFree(gx, gy) { gx = (gx % GW + GW) % GW;   // Kartenrand: Wasser fließt auf der anderen Seite weiter
      return gy < GH && !G[gy * GW + gx] && !crMask[gy * GW + gx] && !rockAt(gx * GC + 1.5, gy * GC + 1.5); }
    function gWakeCol(gx) { const c = Math.floor(gx / CHK); for (let k = c - 1; k <= c + 1; k++) if (k >= 0 && k < NCH) gNext[k] = 1; };
    function gWake(px0, px1) { for (let c = Math.max(0, Math.floor(px0 / GC / CHK) - 1); c <= Math.min(NCH - 1, Math.floor(px1 / GC / CHK) + 1); c++) gNext[c] = gAct[c] = Math.max(gAct[c], 1); }
    function gMark(gx, gy) { const d = gDirty; if (!d) gDirty = [gx, gx, gy, gy]; else { if (gx < d[0]) d[0] = gx; if (gx > d[1]) d[1] = gx; if (gy < d[2]) d[2] = gy; if (gy > d[3]) d[3] = gy; } }
    function gTopCol(gx) { let w = GH, gy = 0; for (; gy < GH; gy++) { const v = G[gy * GW + gx]; if (!v) continue; if (v === PLANT) continue; if (v === WAT || v === LAV) { if (w === GH) w = gy; } else break; } gTop[gx] = gy; wTop[gx] = w; }
    function gHash(gx, gy) { let h = Math.imul(gx, 374761393) + Math.imul(gy, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return ((h >>> 0) % 4) + 1; }
    // Sand aus der alten Schicht (ground..sBot) in Körner umwandeln; der Fels beginnt dann bei sBot
    function convertSand() {
      let any = false;
      for (let gx = 0; gx < GW; gx++) {
        const i = Math.min(TW - 1, gx * GC + 1); if (!(sBot[i] > ground[i] + 1)) continue;
        for (let gy = Math.ceil(ground[i] / GC); gy * GC + 1.5 < sBot[i] && gy < GH; gy++) { G[gy * GW + gx] = gHash(gx, gy); any = true; }
      }
      for (let i = 0; i < TW; i++) if (sBot[i] > ground[i]) ground[i] = sBot[i];
      sBot.fill(0); sandOn = false;
      if (any) grainsOn = true;
      return any;
    }
    function grainTick() {
      gMoves = 0; gFlip ^= 1;
      const wy = waterY, flt = !!map.float;
      for (let c = 0; c < NCH;) {
        if (!gAct[c]) { c++; continue; }
        let c1 = c; while (c1 + 1 < NCH && gAct[c1 + 1]) c1++;
        const x0 = c * CHK, x1 = Math.min(GW - 1, (c1 + 1) * CHK - 1); let top = GH;
        for (let gx = x0; gx <= x1; gx++) { if (gTop[gx] < top) top = gTop[gx]; if (wTop[gx] < top) top = wTop[gx]; }
        for (let gy = GH - 1; gy >= top; gy--) {
          const row = gy * GW, fw = (gy + gFlip) & 1, py = gy * GC + 1.5;
          for (let n = 0; n <= x1 - x0; n++) {
            const gx = fw ? x0 + n : x1 - n, id = row + gx, v = G[id]; if (!v || (v >= DIRT && v !== LAV && !(v === STONE && GV[id] === 1))) continue;
            const px = gx * GC + 1.5;
            if (rockAt(px, py)) {   // in Fels geraten (Bau): nach oben schieben
              let ny = gy - 1; while (ny >= 0 && (G[ny * GW + gx] || rockAt(px, ny * GC + 1.5))) ny--;
              G[id] = 0; GV[id] = 0; if (ny >= 0) { G[ny * GW + gx] = v; gMark(gx, ny); }
              gMark(gx, gy); gWakeCol(gx); gMoves++; gSolid++; continue;
            }
            if (v === WAT) {   // Wasser: fällt, fließt schräg ab, breitet sich unter Druck seitlich aus
              if (GV[id] === wTick) continue;
              if (py > wy || (!seaOn && gy + 1 >= GH)) { G[id] = 0; gMark(gx, gy); gWakeCol(gx); if (py > lavaY && Math.random() < 0.2) parts.push({ x: px, y: lavaY - 4, vx: 0, vy: -60, t: 0, life: 0.9, kind: 'smoke', r: 4 }); else if (py > wy) gDisp += 0.5; continue; }
              if (lavaOn && lavaTouch(gx, gy)) { G[id] = 0; GV[id] = 0; gMark(gx, gy); gWakeCol(gx); continue; }   // Wasser trifft Lava: verdampft, Lava erstarrt zu Stein
              // kann fallen oder schräg abfließen → wird ein echtes Wasser-Teilchen (solange Platz ist)
              if (WP.length < WPMAX && !gQuiet && (wFree(gx, gy + 1) || (wFree(gx - 1, gy + 1) && wFree(gx - 1, gy)) || (wFree(gx + 1, gy + 1) && wFree(gx + 1, gy)))) {
                G[id] = 0; GV[id] = 0; gMark(gx, gy); gWakeCol(gx); WP.push({ x: px, y: py, px, py, vx: (Math.random() - 0.5) * 0.2, vy: 0.3, st: 0 }); wpOn = true; continue;
              }
              let nx = gx, ny = gy;
              if (wFree(gx, gy + 1)) { ny = gy + 1; if (wFree(gx, gy + 2)) ny = gy + 2; }
              else {
                const d = Math.random() < 0.5 ? -1 : 1;
                if (wFree(gx + d, gy + 1) && wFree(gx + d, gy)) { nx = gx + d; ny = gy + 1; }
                else if (wFree(gx - d, gy + 1) && wFree(gx - d, gy)) { nx = gx - d; ny = gy + 1; }
                else if (gy > 0 && G[id - GW]) { if (wFree(gx + d, gy)) nx = gx + d; else if (wFree(gx - d, gy)) nx = gx - d; else continue; }   // Druck von oben
                else {   // flacher Hang: fließt zur Seite, wenn es in ein paar Zellen bergab geht
                  let go = 0;
                  for (const dd of [d, -d]) { for (let k = 1; k <= 24 && wFree(gx + k * dd, gy); k++) if (wFree(gx + k * dd, gy + 1)) { go = dd; break; } if (go) break; }
                  if (!go) continue; nx = gx + go;
                }
              }
              nx = (nx % GW + GW) % GW; const nid = ny * GW + nx; G[nid] = WAT; GV[nid] = wTick; G[id] = 0; GV[id] = 0;
              gMark(gx, gy); gMark(nx, ny); gWakeCol(nx); gWakeCol(gx); continue;
            }
            if (v === STONE) {   // erstarrte Lava: fällt wie ein Stein (sinkt durch Wasser), rutscht selten schräg ab; auf Lava/Boden bleibt sie liegen
              if (gy + 1 >= GH) continue;
              const fr = (k, xx, yy) => (G[k] === 0 || G[k] === WAT) && !crMask[k] && !rockAt(xx * GC + 1.5, yy * GC + 1.5);
              let nid = -1, nx = gx;
              if (fr(id + GW, gx, gy + 1)) nid = id + GW;
              else if (Math.random() < 0.2) { const d = Math.random() < 0.5 ? -1 : 1; if (gx + d >= 0 && gx + d < GW && G[id + d] === 0 && fr(id + GW + d, gx + d, gy + 1)) { nid = id + GW + d; nx = gx + d; } }
              if (nid < 0) continue;
              const nv = G[nid]; G[nid] = STONE; GV[nid] = 1; G[id] = nv; GV[id] = 0;
              gMark(gx, gy); gMark(nx, gy + 1); gWakeCol(gx); gWakeCol(nx); gMoves++; continue;
            }
            if (v === LAV) {   // Lava: dieselbe Logik wie Wasser, aber zäh – bewegt sich selten und nur ein Feld weit
              if (GV[id] === wTick || gy + 1 >= GH || gx === 0 || gx === GW - 1) continue;
              let nx = gx, ny = gy; const d = Math.random() < 0.5 ? -1 : 1;
              let fall = false;
              if (wFree(gx, gy + 1)) { ny = gy + 1; fall = !(gy + 2 < GH) || wFree(gx, gy + 2); if (fall && wFree(gx, gy + 2)) ny = gy + 2; }   // freier Fall: Lava fällt normal schnell
              else if (wFree(gx + d, gy + 1) && wFree(gx + d, gy)) { nx = gx + d; ny = gy + 1; }
              else if (wFree(gx - d, gy + 1) && wFree(gx - d, gy)) { nx = gx - d; ny = gy + 1; }
              else if (gy > 0 && G[id - GW] === LAV) { if (wFree(gx + d, gy)) nx = gx + d; else if (wFree(gx - d, gy)) nx = gx - d; else continue; }   // Druck von oben
              else {   // flacher Hang: kriecht zur Seite, wenn es in ein paar Zellen bergab geht
                let go = 0;
                for (const dd of [d, -d]) { for (let k = 1; k <= 8 && wFree(gx + k * dd, gy); k++) if (wFree(gx + k * dd, gy + 1)) { go = dd; break; } if (go) break; }
                if (!go) continue; nx = gx + go;
              }
              if (!fall && Math.random() > LSLOW) { gNext[Math.floor(gx / CHK)] = 1; continue; }   // zäh: wartet, bleibt aber wach
              const nid = ny * GW + nx; G[nid] = LAV; GV[nid] = wTick; G[id] = 0; GV[id] = 0;
              gMark(gx, gy); gMark(nx, ny); gWakeCol(nx); gMoves++; continue;
            }
            const wet = py > wy;
            if (gy + 1 >= GH) { if (flt) { G[id] = 0; GV[id] = 0; gMark(gx, gy); gWakeCol(gx); gMoves++; gSolid++; } continue; }
            if (wet && Math.random() < 0.5) { if (gFree(gx, gy + 1)) gNext[Math.floor(gx / CHK)] = 1; continue; }
            const steps = wet ? 1 : 1 + (GV[id] >> 4); let ny = gy;
            for (let k = 0; k < steps; k++) { if (ny + 1 < GH && gFree(gx, ny + 1)) ny++; else break; }
            let nx = gx;
            if (ny === gy) {
              GV[id] = 0;
              const d = Math.random() < 0.5 ? -1 : 1;
              if (gFree(gx + d, gy + 1) && gFree(gx + d, gy)) { nx = gx + d; ny = gy + 1; }
              else if (gFree(gx - d, gy + 1) && gFree(gx - d, gy)) { nx = gx - d; ny = gy + 1; }
              else continue;
            }
            if (G[ny * GW + nx] === PLANT) plantBreak(ny * GW + nx, 0.4); const nid = ny * GW + nx, liq = G[nid], wasW = liq === WAT || liq === LAV;   // Korn sinkt durchs Wasser: Wasser rückt nach oben
            if (wasW && Math.random() < 0.5) { gNext[Math.floor(gx / CHK)] = 1; continue; }
            G[nid] = v; GV[nid] = Math.min(63, wasW ? 2 : GV[id] + 1); G[id] = wasW ? liq : 0; GV[id] = 0;
            if (!wet && ny * GC + 1.5 > wy && !gQuiet) { gDisp++; if (Math.random() < 0.06) { splashW(nx * GC, 1.5); parts.push({ x: nx * GC, y: wy, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 140, t: 0, life: 0.7, kind: 'drop', c: '#7fc0ff', r: 1.8 }); } if (Math.random() < 0.02) parts.push({ x: nx * GC, y: wy + 8, vx: (Math.random() - 0.5) * 10, vy: 12, t: 0, life: 2, kind: 'murk', r: 5 + Math.random() * 5 }); }
            gMark(gx, gy); gMark(nx, ny); gWakeCol(nx); gMoves++; gSolid++;
          }
        }
        for (let gx = Math.max(0, x0 - 1); gx <= Math.min(GW - 1, x1 + 1); gx++) gTopCol(gx);
        c = c1 + 1;
      }
      for (let k = 0; k < NCH; k++) { gAct[k] = gNext[k] ? 3 : gAct[k] > 0 ? gAct[k] - 1 : 0; gNext[k] = 0; }
      wTick = wTick >= 250 ? 1 : wTick + 1;
      if (gDisp > 0 && waterY < TH) { waterY = Math.max(OFF + THL * 0.35, waterY - gDisp * GC * GC * 2 / TW); gDisp = 0; }
    }
    // ---------- Wasser-Teilchen: fließendes Wasser wie in der Tintenbahn (Clavet-Flüssigkeit) ----------
    // Ruhiges Wasser liegt als Pixel-Zellen im Raster. Sobald Wasser fällt, fließt oder wegspritzt, wird es zu Teilchen,
    // die echt fließen. Kommt ein Teilchen zur Ruhe, wird es wieder eine Wasserzelle. So bleiben Pfützen und Meere schnell.
    const wSolid = (px, py) => { if (px < 0) px += TW; else if (px >= TW) px -= TW; if (py >= TH + 30) return true; if (py < 0) return false; const gx = (px / GC) | 0, gy = (py / GC) | 0; const v = gy < GH ? G[gy * GW + gx] : 0; if (v && v !== LAV) return true; if (gy < GH && crMask[gy * GW + gx]) return true; return rockAt(px, py); };
    function wpAdd(px, py, vx = 0, vy = 0) { if (WP.length >= WPMAX || wSolid(px, py)) return false; WP.push({ x: px, y: py, px, py, vx, vy, st: 0 }); wpOn = true; grainsOn = true; return true; }
    function wpNear(i, fn) {
      const a = WP[i], kx = Math.floor(a.x / WH), ky = Math.floor((a.y + 200) / WH);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const l = wHash.get((kx + ox) * 4096 + ky + oy); if (l) for (const j of l) if (j !== i) fn(j); }
    }
    function wpBuild() { wHash.clear(); for (let i = 0; i < WP.length; i++) { const a = WP[i], k = Math.floor(a.x / WH) * 4096 + Math.floor((a.y + 200) / WH); let l = wHash.get(k); if (!l) wHash.set(k, (l = [])); l.push(i); } }
    // Teilchen wird wieder Wasserzelle (am Ruheort oder knapp darüber)
    function wpSettle(a) {
      const gx = clamp((a.x / GC) | 0, 0, GW - 1); let gy = clamp((a.y / GC) | 0, 0, GH - 1);
      for (let k = 0; k < 4 && gy >= 0 && (G[gy * GW + gx] || rockAt(gx * GC + 1.5, gy * GC + 1.5)); k++) gy--;
      if (gy < 0 || G[gy * GW + gx] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) return false;
      G[gy * GW + gx] = WAT; GV[gy * GW + gx] = wTick; grainsOn = true; if (gy < wTop[gx]) wTop[gx] = gy; gMark(gx, gy); gWakeCol(gx); return true;
    }
    function wpStep() {
      if (!WP.length) { wpOn = false; return; }
      for (const a of WP) a.vy += WG;
      if (windV) for (const a of WP) { const f = windF(a.x, a.y - 6); if (f > 0.05) a.vx += windV * 0.012 * f; }   // Wind treibt Wasser an der Oberfläche
      wpBuild();
      for (let i = 0; i < WP.length; i++) {   // Zähigkeit + Glättung (XSPH)
        const a = WP[i];
        wpNear(i, (j) => { if (j < i) return; const b = WP[j], dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy); if (r >= WH || r === 0) return;
          const q = 1 - r / WH, nx = dx / r, ny = dy / r, u = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (u > 0) { const I = q * WVISC * u * 0.5; a.vx -= I * nx; a.vy -= I * ny; b.vx += I * nx; b.vy += I * ny; }
          const xs = WPXS * q, ex = (b.vx - a.vx) * xs, ey = (b.vy - a.vy) * xs; a.vx += ex; a.vy += ey; b.vx -= ex; b.vy -= ey; });
      }
      for (const a of WP) { a.px = a.x; a.py = a.y; a.x += a.vx; a.y += a.vy; }
      wpBuild();
      for (let i = 0; i < WP.length; i++) {   // Dichte ausgleichen
        const a = WP[i]; let rho = 0, rhoN = 0; const nb = [];
        wpNear(i, (j) => { const b = WP[j], dx = b.x - a.x, dy = b.y - a.y, r = Math.hypot(dx, dy); if (r >= WH || r === 0) return; const q = 1 - r / WH; rho += q * q; rhoN += q * q * q; nb.push(b, dx / r, dy / r, q); });
        const pr = WK * Math.max(rho - WRHO0, -WNEG), prN = WKN * rhoN; let mx = 0, my = 0;
        for (let k = 0; k < nb.length; k += 4) { const b = nb[k], nx = nb[k + 1], ny = nb[k + 2], q = nb[k + 3], D = (pr * q + prN * q * q) * 0.5; b.x += nx * D; b.y += ny * D; mx -= nx * D; my -= ny * D; }
        a.x += mx; a.y += my;
      }
      let w = 0;
      for (let i = 0; i < WP.length; i++) {
        const a = WP[i];
        if (a.x < 0) { a.x += TW; a.px += TW; } else if (a.x >= TW) { a.x -= TW; a.px -= TW; }   // Kartenrand: auf der anderen Seite weiter
        // Gelände und Körner: zuerst nur waagerecht/senkrecht zurück, sonst ganz zurück (kein Durchrutschen)
        if (wSolid(a.x, a.y)) { if (!wSolid(a.x, a.py)) a.y = a.py; else if (!wSolid(a.px, a.y)) a.x = a.px; else { a.x = a.px; a.y = a.py; } }
        a.vx = a.x - a.px; a.vy = a.y - a.py; const sp = Math.hypot(a.vx, a.vy); if (sp > WVMAX) { a.vx *= WVMAX / sp; a.vy *= WVMAX / sp; }
        // Lava: Wasser verdampft, Lava wird Stein
        const gx = clamp((a.x / GC) | 0, 0, GW - 1), gy = (a.y / GC) | 0;
        if (lavaOn && gy >= 0 && gy + 1 < GH) { const id = gy * GW + gx, b = G[id + GW] === LAV ? id + GW : G[id] === LAV ? id : -1; if (b >= 0) { G[b] = STONE; GV[b] = 1; gMark(gx, (b / GW) | 0); gWakeCol(gx); if (Math.random() < 0.4) parts.push({ x: a.x, y: a.y - 2, vx: (Math.random() - 0.5) * 20, vy: -50 - Math.random() * 40, t: 0, life: 1.1, kind: 'steam', r: 3 + Math.random() * 3 }); continue; } }
        if (a.y > TH + 20 || a.y > waterY + 4) { if (a.y > waterY + 4) gDisp += 0.5; continue; }
        // zur Ruhe gekommen und unten fest → wieder Pixel-Wasserzelle
        a.st = sp < 0.12 ? a.st + 1 / 120 : 0;
        if (a.st > 0.25 && wSolid(a.x, a.y + GC) && wpSettle(a)) continue;
        WP[w++] = a;
      }
      WP.length = w;
    }
    // alle Teilchen sofort als Zellen ablegen (vor dem Speichern)
    function wpFlush() { for (const a of WP) wpSettle(a); WP.length = 0; wpOn = false; }
    // Teilchen als zusammenhängende Pixel-Wassermasse zeichnen: jedes Teilchen färbt seine Zelle und die Nachbarn an,
    // Zellen mit genug Anteil werden Wasser → keine einzelnen Punkte, sondern eine geschlossene Fläche (gleiche Farben wie Pfützen)
    let wpGrid = null, wpCov = null, wLay = null, wLayCtx = null, wpUse = false; const wpCells = [];
    function drawWP() {
      wpUse = false; if (!WP.length) { if (wpCov) wpCov.fill(-1); return; }
      if (!wpGrid) { wpGrid = new Float32Array(GW * GH); wpCov = new Int16Array(GW).fill(-1); }
      for (const k of wpCells) wpGrid[k] = 0; wpCells.length = 0; wpCov.fill(-1);
      for (const a of WP) {
        const gx = (a.x / GC) | 0, gy = (a.y / GC) | 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const cx = gx + ox, cy = gy + oy; if (cx < 0 || cx >= GW || cy < 0 || cy >= GH) continue;
          const k = cy * GW + cx, w = ox === 0 && oy === 0 ? 1 : ox === 0 || oy === 0 ? 0.45 : 0.25;
          if (!wpGrid[k]) wpCells.push(k); wpGrid[k] += w;
        }
      }
      if (!wCan) return;
      if (!wLay) { wLay = document.createElement('canvas'); wLay.width = GW; wLay.height = GH; wLayCtx = wLay.getContext('2d'); }
      const va = clamp(Math.floor(camX / GC) - 1, 0, GW - 1), vb = clamp(Math.ceil((camX + VW) / GC) + 1, va + 1, GW);
      const c = wLayCtx; c.clearRect(va, 0, vb - va, GH); c.drawImage(wCan, va, 0, vb - va, GH, va, 0, vb - va, GH);
      const pB = new Path2D(), pT = new Path2D(), pG = new Path2D(), colHas = new Int16Array(GW).fill(GH);   // höchste Teilchen-Zelle je Spalte
      for (const k of wpCells) {
        if (wpGrid[k] < 0.9) continue; const gx = k % GW, gy = (k / GW) | 0;
        if (G[k] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue;
        if (gy < colHas[gx]) colHas[gx] = gy;
        const upW = gy > 0 && (wpGrid[k - GW] >= 0.9 || G[k - GW] === WAT);
        (upW ? pB : (gx + gy) % 11 === 0 ? pG : pT).rect(gx, gy, 1, 1);
      }
      // bewegtes Wasser über einer Pfütze: die alte Pfützen-Oberfläche wird zu normalem Wasser → nur EINE Oberfläche
      for (let gx = 0; gx < GW; gx++) { const w = wTop[gx]; if (colHas[gx] < GH && w < GH && w > colHas[gx] && w - colHas[gx] < 30) { c.clearRect(gx, w, 1, 1); pB.rect(gx, w, 1, 1); wpCov[gx] = w; } }
      c.fillStyle = dark ? 'rgba(44,122,200,.85)' : 'rgba(58,144,224,.85)'; c.fill(pB);
      c.fillStyle = dark ? 'rgba(79,159,232,.88)' : 'rgba(92,180,244,.82)'; c.fill(pT);
      c.fillStyle = dark ? 'rgba(168,217,255,.94)' : 'rgba(196,238,255,.94)'; c.fill(pG);
      wpUse = true;
    }
    function grainStep(dt) {
      gParts = 0; for (const q of parts) if (q.kind === 'grain') gParts++;
      gAcc = Math.min(gAcc + dt, 0.1); let ticks = 0, mv = 0;
      // Zug wartet nur auf rieselnden Sand/Steine, nicht auf fließendes Wasser oder Lava (die fließen im nächsten Zug weiter)
      while (gAcc >= 1 / 60) { gAcc -= 1 / 60; gSolid = 0; grainTick(); if (wpOn) { wpStep(); wpStep(); } mv += gSolid; ticks++; }
      if (ticks) sandMoved = mv > 2 || gParts > 0 ? mv + gParts + 1 : 0;
    }
    // Explosion: Körner im Kreis fliegen weg, darüber liegender Sand rutscht nach
    // Bunkersprenger: zerstört im Umkreis auch gebauten Stein und Stahl komplett
    function bustCells(cx, cy, r) {
      if (!grainsOn) return; const a = Math.max(0, Math.floor((cx - r) / GC)), b = Math.min(GW - 1, Math.floor((cx + r) / GC)), y0 = Math.max(0, Math.floor((cy - r) / GC)), y1 = Math.min(GH - 1, Math.floor((cy + r) / GC));
      for (let gx = a; gx <= b; gx++) { let ch = false; for (let gy = y0; gy <= y1; gy++) { const id = gy * GW + gx, v = G[id]; if (!v || v === WAT || v === LAV) continue; const dx = gx * GC + 1.5 - cx, dy = gy * GC + 1.5 - cy; if (dx * dx + dy * dy > r * r) continue; G[id] = 0; GV[id] = 0; gMark(gx, gy); ch = true; if ((v === STONE || v === STEEL) && Math.random() < 0.2) parts.push({ x: gx * GC, y: gy * GC, vx: (Math.random() - 0.5) * 220, vy: -100 - Math.random() * 200, t: 0, life: 0.8, kind: 'chunk', r: 2, rot: 0, c: v === STEEL ? '#b09888' : '#8c8880' }); } if (ch) { gTopCol(gx); gWakeCol(gx); } }
    }
    function grainCarve(cx, cy, r) {
      const a = Math.max(0, Math.floor((cx - r) / GC)), b = Math.min(GW - 1, Math.floor((cx + r) / GC)), y0 = Math.max(0, Math.floor((cy - r) / GC)), y1 = Math.min(GH - 1, Math.floor((cy + r) / GC));
      let cap = Math.min(170, 30 + r * 3);
      for (let gx = a; gx <= b; gx++) {
        const tp = Math.min(gTop[gx], wTop[gx]); if (tp > y1) continue;
        for (let gy = Math.max(y0, tp); gy <= y1; gy++) {
          const id = gy * GW + gx, v = G[id]; if (!v) continue;
          const px = gx * GC + 1.5, py = gy * GC + 1.5, dx = px - cx, dy = py - cy, d2 = dx * dx + dy * dy; if (d2 > r * r) continue;
          if (v === STONE || v === STEEL) { const k = v === STONE ? 0.55 : 0.28; if (d2 > r * r * k * k) continue; }   // Stein/Stahl: nur nahe der Mitte kaputt
          G[id] = 0; GV[id] = 0; gMark(gx, gy);
          if (v === WAT && WP.length < WPMAX) { const d = Math.sqrt(d2) || 1, sp = 1.2 + Math.random() * 2; WP.push({ x: px, y: py, px, py, vx: dx / d * sp, vy: Math.min(-0.6, dy / d * sp) - Math.random(), st: 0 }); wpOn = true; continue; }
          if (v >= DIRT) { if (cap > 0 && Math.random() < 0.15) { cap--; parts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 200, vy: -120 - Math.random() * 160, t: 0, life: 0.8, kind: 'chunk', r: 1.5 + Math.random() * 2, rot: Math.random() * 6, c: map.soil[1] }); } continue; }
          if (cap > 0 && Math.random() < 0.7) { cap--; gParts++; const d = Math.sqrt(d2) || 1, sp = 160 + Math.random() * 300; parts.push({ x: px, y: py, vx: dx / d * sp * 0.8 + (Math.random() - 0.5) * 60, vy: Math.min(-80, dy / d * sp) - 120 - Math.random() * 160, t: 0, life: 6, kind: 'grain', v }); }
        }
        gTopCol(gx);
      }
      gWake(cx - r - 12, cx + r + 12);
      plantLoose(a - 6, b + 6);
    }
    // gelandetes Korn wieder ablegen (auf dem nächsten freien Platz darüber)
    function placeGrain(px, py, v) {
      const gx = clamp(Math.floor(px / GC), 0, GW - 1); let gy = clamp(Math.floor(py / GC), 0, GH - 1);
      while (gy >= 0 && (G[gy * GW + gx] || rockAt(gx * GC + 1.5, gy * GC + 1.5))) gy--;
      if (gy < 0) return;
      grainsOn = true; G[gy * GW + gx] = v; gTopCol(gx); gMark(gx, gy); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
    }
    // Sand aus Sturm/Tornado: fliegt als Korn und bleibt als echter Sand liegen
    function sandSpray(px, py, vx, vy) { if (gParts > 1400) return; gParts++; parts.push({ x: px, y: py, vx, vy, t: 0, life: 6, kind: 'grain', v: 1 + ((Math.random() * 4) | 0) }); }
    function grainSuck(cx, r, n, tw) {
      if (!grainsOn) return; const a = Math.max(0, Math.floor((cx - r) / GC)), b = Math.min(GW - 1, Math.floor((cx + r) / GC));
      for (let k = 0; k < n; k++) {
        const gx = a + ((Math.random() * (b - a + 1)) | 0), gy = gTop[gx]; if (gy >= GH) continue;
        const id = gy * GW + gx, v = G[id]; if (!v || v === WAT || v >= DIRT) { gTopCol(gx); continue; }
        G[id] = 0; GV[id] = 0; gMark(gx, gy); gTopCol(gx); gParts++;
        const sp = Math.random() < 0.5 ? -1 : 1; parts.push({ x: gx * GC + 1.5, y: gy * GC - 2, vx: sp * (60 + Math.random() * 220) + tw.vx, vy: -380 - Math.random() * 420, t: 0, life: 6, kind: 'grain', v });
      }
      gWake(cx - r - 12, cx + r + 12);
    }
    // ---------- Körner-Sand: Zeichnen (ein Pixel je Korn, scharf hochskaliert) ----------
    function gPalette() {
      const base = dark ? ['#b49a62', '#a88d55', '#bfa56c', '#9c834d'] : ['#f0d68e', '#e7c97c', '#f5dfa0', '#ddbd6c'];
      const sh = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
      const toU = ([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
      const out = new Uint32Array(24);
      base.forEach((c, k) => { out[k] = toU(sh(c, 0)); out[4 + k] = toU(sh(c, dark ? 0.14 : 0.3)); out[8 + k] = toU(sh(c, -0.12)); out[12 + k] = toU(sh(c, -0.08)); out[16 + k] = toU(sh(c, -0.22)); out[20 + k] = toU(sh(c, -0.36)); });
      return out;
    }
    function gPaint(a0, a1, b0, b1) {
      if (!gCan) { gCan = document.createElement('canvas'); gCan.width = GW; gCan.height = GH; gCtx = gCan.getContext('2d'); gPal = gPalette(); }
      a0 = Math.max(0, a0); a1 = Math.min(GW - 1, a1); b0 = Math.max(0, b0); b1 = Math.min(GH - 1, b1); if (a1 < a0 || b1 < b0) return;
      if (!wCan) { wCan = document.createElement('canvas'); wCan.width = GW; wCan.height = GH; wCtx = wCan.getContext('2d'); }
      const w = a1 - a0 + 1, h = b1 - b0 + 1, img = gCtx.createImageData(w, h), u = new Uint32Array(img.data.buffer), wy = waterY;
      const wimg = wCtx.createImageData(w, h), wu = new Uint32Array(wimg.data.buffer), WC = dark ? [0xe0e8a24f, 0xd8c87a2c, 0xe0a0581c, 0xf0ffd9a8, 0xe8884816, 0xf0703a10] : [0xd0f4b45c, 0xd8e0903a, 0xe0c0742a, 0xf0ffeec4, 0xe8a85a1e, 0xf0904814];   // ABGR: Oberfläche, flach, tief, Glanz, sehr tief, Meeresgrund
      for (let gy = b0; gy <= b1; gy++) {
        const row = gy * GW, o = (gy - b0) * w, wet = gy * GC > wy ? 16 : 0;
        for (let gx = a0; gx <= a1; gx++) {
          const v = G[row + gx];
          if (!v) {
            // einzelne Lücke mitten in der Lava (fließt gerade): wie Lava zeichnen, damit keine Löcher aufblitzen
            if (lavaOn && gx > 0 && gx < GW - 1 && gy > 0 && gy < GH - 1 && ((G[row + gx - 1] === LAV && G[row + gx + 1] === LAV) || (G[row - GW + gx] === LAV && G[row + GW + gx] === LAV))) u[o + gx - a0] = 0xff1e6af0;
            continue;
          }
          if (v === WAT) { const upw = gy > 0 && G[row - GW + gx]; let dd = 0; while (dd < 61 && gy - dd - 1 >= 0 && G[(gy - dd - 1) * GW + gx] === WAT) dd++; /* Tiefe = Wasser direkt darüber, nicht die Pfütze ganz oben in der Spalte → keine dunklen Streifen in Höhlen */ wu[o + gx - a0] = !upw ? WC[(gx + (gy >> 1)) % 11 === 0 ? 3 : 0] : dd > 60 ? WC[5] : dd > 24 ? WC[4] : gy > 6 && G[row - 6 * GW + gx] === WAT ? WC[2] : WC[1]; continue; }
          if (v === PLANT) continue;   // unsichtbare Form der Pflanze: verdrängt Wasser, gemalt wird das Pflanzenbild davor
          if (v === LAV) {   // Pixel-Lava: oben hell glühend, darunter orange, tiefer gleichmäßig rot (keine dunklen Flecken); oben flackert sie
            let dd = 0; while (dd < 11 && gy - dd - 1 >= 0 && G[(gy - dd - 1) * GW + gx] === LAV) dd++;   /* Tiefe = Lava direkt darüber (unter Wasser/Kruste nicht hell) */ const hq = gHash(gx * 3 + (dd < 6 ? lavaPh : 0), gy);
            u[o + gx - a0] = dd <= 0 ? (hq === 1 ? 0xff3ab0ff : 0xff66d1ff) : dd <= 3 ? (hq === 1 ? 0xff3aa0ff : 0xff1e8aff) : dd <= 10 ? (hq === 1 ? 0xff1e8aff : 0xff1e74f4) : (hq === 1 ? 0xff1e6af0 : 0xff1a5ae4);
            continue;
          }
          if (v === STONE && lavaOn && ((gx > 0 && G[row + gx - 1] === LAV) || (gx < GW - 1 && G[row + gx + 1] === LAV) || (gy + 1 < GH && G[row + GW + gx] === LAV) || (gy > 0 && G[row - GW + gx] === LAV))) { u[o + gx - a0] = gHash(gx, gy) === 1 ? 0xff1a2a6a : 0xff1c2030; continue; }   // erkaltete Kruste auf Lava: dunkles Gestein
          if (v === STONE && GV[row + gx] === 1) { const hh = gHash(gx, gy), upd = gy > 0 && G[row - GW + gx] === STONE; u[o + gx - a0] = !upd ? (hh === 1 ? 0xff5c5a62 : 0xff56545c) : hh === 1 ? 0xff2e2c33 : hh === 2 ? 0xff3a383f : hh === 3 ? 0xff34323a : 0xff403e46; continue; }   // erstarrte Lava: dunkler Basalt
          if (v === STONE || v === STEEL) { const hh = (gx * 7 + gy * 13) & 3, upd = gy > 0 && G[row - GW + gx] === v, st = v === STEEL; u[o + gx - a0] = st ? (!upd ? 0xffe8d8c8 : (gx + gy * 3) % 9 === 0 ? 0xff5a4a40 : [0xffb09888, 0xffa89080, 0xffb8a090, 0xffa08878][hh]) : (!upd ? 0xffc8c4bc : [0xff8c8880, 0xff96928a, 0xff827e78, 0xff9a968e][hh]); continue; }
          if (v === DIRT) {   // gebaute Erde sieht aus wie das Gelände in derselben Höhe (Gras oben, Schichtfarbe nach Höhe, Rand-Licht)
            const P = ePal || (ePal = ePalette()), hh = eHash(gx, gy) & 3, py = gy * GC + 1.5; let n = 0;
            if (GV[row + gx] === 2) {   // stehengebliebenes Gelände (Erde zwischen Höhle und Tunnel): gleiche Farben wie das Gelände in ePaintCol
              let m = 0; while (m < 200 && gy - m - 1 >= 0 && G[row - (m + 1) * GW + gx] === DIRT) m++;
              const i = clamp(Math.round(gx * GC + 1.5), 0, TW - 1), d = gy - m - 1 >= 0 && !rockAt(gx * GC + 1.5, (gy - m - 1) * GC + 1.5) ? m * GC + 1.5 : py - ground[i], k = clamp(Math.round((py - eTop) / Math.max(1, TH - eTop) * (P.N - 1)), 0, P.N - 1);
              const bd = (d + Math.sin(i / 47 + Math.floor(d / 36) * 2) * 6) % 36; let c = bd < 2.5 && d < 200 ? P.band[k] : P.soil[k][hh];
              if (d > 40 && d < 90) { const f = 1 - 0.09 * Math.sin((d - 40) / 50 * Math.PI); c = eU32([(c & 255) * f, ((c >> 8) & 255) * f, ((c >> 16) & 255) * f].map(Math.round)); }
              u[o + gx - a0] = c; continue;
            }
            while (n < 9 && gy - n - 1 >= 0 && G[row - (n + 1) * GW + gx] === DIRT) n++;
            const d = n < 9 && gy - n - 1 >= 0 && rockAt(gx * GC + 1.5, (gy - n - 1) * GC + 1.5) ? 30 : n * GC;
            let c;
            if (d < 6) c = P.top[hh]; else if (d < 9) c = P.topD[hh];
            else { const k = clamp(Math.round((py - eTop) / Math.max(1, TH - eTop) * (P.N - 1)), 0, P.N - 1); c = P.soil[k][hh]; if (d < 26) { const f = 0.16 * (1 - d / 26), r0 = c & 255, g0 = (c >> 8) & 255, b0 = (c >> 16) & 255; c = eU32([r0 + (P.rim[0] - r0) * f, g0 + (P.rim[1] - g0) * f, b0 + (P.rim[2] - b0) * f].map(Math.round)); } }
            u[o + gx - a0] = c; continue;
          }
          const up = gy > 0 && G[row - GW + gx], side = (gx > 0 && !G[row + gx - 1] && gy > 0 && !G[row - GW + gx - 1]) || (gx < GW - 1 && !G[row + gx + 1] && gy > 0 && !G[row - GW + gx + 1]);
          const deep = up && gy > 3 && G[row - 3 * GW + gx];
          const k = !up ? 4 : side ? 8 : deep && gHash(gy, gx) === 1 ? 12 : 0;
          const wt = wet || (gy > 0 && G[row - GW + gx] === WAT) || (gy > 1 && G[row - 2 * GW + gx] === WAT);   // nasser Sand unter Wasser
          u[o + gx - a0] = gPal[(wt ? (k === 8 ? 20 : 16) : k) + v - 1];
        }
      }
      gCtx.putImageData(img, a0, b0); wCtx.putImageData(wimg, a0, b0);
    }
    function drawGrains() {
      if (!grainsOn) return;
      if (!gCan || (waterY < TH && Math.abs(waterY - (gPaintWY ?? waterY)) > GC)) { gDirty = null; gPaintWY = waterY; gPaint(0, GW - 1, 0, GH - 1); }
      if (gDirty) { const d = gDirty; gDirty = null; gPaint(d[0] - 1, d[1] + 1, d[2] - 1, d[3] + 3); }
      const a = clamp(Math.floor(camX / GC) - 1, 0, GW - 1), b = clamp(Math.ceil((camX + VW) / GC) + 1, a + 1, GW);
      x.save(); x.imageSmoothingEnabled = false; x.drawImage(gCan, a, 0, b - a, GH, a * GC, 0, (b - a) * GC, GH * GC); x.restore();   // gleiches Raster wie die Pixel-Erde: keine Kante
      // Leuchtkante oben auf dem Sand (wie beim Gelände)
      x.save(); x.globalCompositeOperation = 'lighter'; x.lineJoin = 'round'; x.strokeStyle = rgba(mix('#ffe2a0', mood.rim, 0.3), 0.16); x.lineWidth = 9; x.beginPath(); let pen = false;
      let lt = -99; for (let gx = a; gx < b; gx++) { const tp = gTop[gx]; if (tp < GH && tp * GC < ground[Math.min(TW - 1, gx * GC + 1)] - 1) { if (Math.abs(tp - lt) > 3) pen = false; lt = tp; pen ? x.lineTo(gx * GC + 1.5, tp * GC + 1) : x.moveTo(gx * GC + 1.5, tp * GC + 1); pen = true; } else pen = false; }
      x.stroke(); x.restore();
    }
    function grainsEncode() { wpFlush(); const out = []; let v = G[0], n = 0; for (let k = 0; k < G.length; k++) { if (G[k] === v) n++; else { out.push(v, n); v = G[k]; n = 1; } } out.push(v, n); return out; }
    function grainsDecode(a, dy) { G.fill(0); GV.fill(0); const sh = Math.round(dy / GC) * GW; let k = 0; for (let j = 0; j + 1 < a.length; j += 2) { const v = a[j], n = a[j + 1]; if (v) for (let q = 0; q < n; q++) { const id = k + q + sh; if (id >= 0 && id < G.length) G[id] = v; } k += n; } }
    function grainsInit(settle) {
      for (let gx = 0; gx < GW; gx++) gTopCol(gx);
      grainsOn = G.some((v) => v > 0); if (!grainsOn) return;
      if (settle) { gQuiet = true; gAct.fill(3); for (let k = 0; k < 400; k++) { grainTick(); if (!gMoves) break; } gDisp = 0; gQuiet = false; }
      gAct.fill(0); gDirty = null; gCan = null;
    }
    // ---------- Wellen auf dem Wasser (Federkette) ----------
    const WS = 10, WN = Math.ceil(TW / WS) + 2, wH = new Float32Array(WN), wV = new Float32Array(WN); let wAcc = 0;
    function splashW(px, p) { if (waterY === Infinity) return; const k = clamp(Math.round(px / WS), 1, WN - 2); wV[k] += p; wV[k - 1] += p * 0.5; wV[k + 1] += p * 0.5; }
    const waveAt = (i) => { const u = clamp(i / WS, 0, WN - 1.001), k = Math.floor(u), f = u - k; return wH[k] * (1 - f) + wH[k + 1] * f; };
    function waveStep(dt) {
      if (waterY === Infinity) return;
      if (waterVis == null) waterVis = waterY;
      waterVis += (waterY - waterVis) * Math.min(1, dt * 2.2);
      if (wx === 'storm' && R() < 0.4) splashW(R() * TW, (R() - 0.5) * 1.6);
      wAcc = Math.min(wAcc + dt, 0.1);
      while (wAcc >= 1 / 60) {
        wAcc -= 1 / 60;
        for (let k = 0; k < WN; k++) { wV[k] += -0.022 * wH[k] - 0.03 * wV[k]; wH[k] = clamp(wH[k] + wV[k], -26, 26); }
        for (let pss = 0; pss < 3; pss++) for (let k = 1; k < WN; k++) { const d = 0.09 * (wH[k] - wH[k - 1]); wV[k - 1] += d; wV[k] -= d; }
      }
    }
    function waterBurst(cx, r) {
      splashW(cx, Math.min(14, 3 + r / 6)); const y = waterVis ?? waterY;
      for (let k = 0; k < Math.min(40, 10 + r / 2); k++) parts.push({ x: cx + (R() - 0.5) * r * 0.8, y, vx: (R() - 0.5) * 240, vy: -160 - R() * 360, t: 0, life: 1.1, kind: 'drop', c: k % 3 ? '#7fc0ff' : '#d8eeff', r: 2 + R() * 2.2 });
      ripples.push({ x: cx, y, t: 0, big: 1 });
    }
    function debris(cx, cy, n, sp = 1) { for (let k = 0; k < n; k++) parts.push({ x: cx, y: cy, vx: (R() - 0.5) * 420 * sp, vy: -R() * 360 * sp - 60, t: 0, life: 1.2, kind: 'chunk', r: 2 + R() * 4, rot: R() * 6, c: k % 3 ? map.soil[1] : map.top }); }
    function smoke(cx, cy, n) { for (let k = 0; k < n; k++) parts.push({ x: cx + (R() - 0.5) * 30, y: cy + (R() - 0.5) * 20, vx: (R() - 0.5) * 40 + windV * 12, vy: -30 - R() * 40, t: 0, life: 1.4 + R() * 0.8, kind: 'smoke', r: 8 + R() * 10 }); }
    function explode(cx, cy, w, o, opt = {}) {
      // Riesenpanzer: doppelter Schaden, größerer Krater, richtig fette Explosion
      if (o && o.boss && !w.heal && w.r > 0 && !w.boss) w = { ...w, r: Math.round(w.r * 1.45), dmg: w.dmg * 1.7, boss: true };
      const r = w.r; vineHit(cx, cy, r);
      if (w.boss || w.fat) bossBoom(cx, cy, r, w.swarm, o);
      if (w.boom) { const M = w.mega ? 1.6 : 1; shake = Math.max(shake, 14 * M); flash = Math.max(flash, 0.18 * M); booms.push({ x: cx, y: cy, r: r * 1.35, t: 0, c: '#ffd25a', ring: true, big: true }); if (w.mega) fxLater(() => booms.push({ x: cx, y: cy - r * 0.4, r: r * 1.1, t: 0, c: '#ff8a3c', ring: true, big: true }), 160);
        for (let k = 0; k < 40 * M; k++) { const a = R() * Math.PI * 2, sp = 300 + R() * 500 * M; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.4 + R() * 0.4, kind: 'spark', c: k % 2 ? '#fff1a8' : '#ff8a3c', r: 2 + R() * 1.5 }); }
        for (let k = 0; k < 30 * M; k++) { const a = -Math.PI * R(), sp = 250 + R() * 500 * M; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, t: 0, life: 0.8 + R() * 0.8, kind: 'chunk', r: 2 + R() * 4, rot: R() * 6, c: k % 3 ? map.soil[k % 2] : '#3a3f4b' }); }
        smoke(cx, cy - 10, Math.round(8 * M)); }   // Rakete/Fette Rakete: fetter Knall, gleicher Schaden
      if (w.fat || w.boom) { shake = Math.max(shake, 10); flash = Math.max(flash, 0.12); for (let k = 0; k < 3; k++) fxLater(() => booms.push({ x: cx + (R() - 0.5) * r * 1.4, y: cy - R() * r * 0.8, r: r * (0.45 + R() * 0.35), t: 0 }), 70 + k * 90); for (let k = 0; k < 14; k++) parts.push({ x: cx, y: cy - 6, vx: (R() - 0.5) * 520, vy: -180 - R() * 420, t: 0, life: 0.6 + R() * 0.5, kind: 'ember', r: 2 + R() * 2.5 }); }   // Bombenteppich: extra fette Explosionen
      if (r > 0 && flags.length) flags = flags.filter((f) => { if (Math.hypot(f.x - cx, f.y - 14 - cy) > r + 12) return true; for (let k = 0; k < 8; k++) parts.push({ x: f.x, y: f.y - 14, vx: (R() - 0.5) * 260, vy: -120 - R() * 200, t: 0, life: 0.7, kind: 'spark', c: k % 2 ? '#c8102e' : '#ffffff', r: 2 }); return false; });   // Fahne wird weggesprengt
      if (waterY < TH && r > 0 && cy > waterY - r && cy < waterY + 70) waterBurst(cx, r);
      if (!opt.noCarve && r > 0) carve(cx, cy, r);
      if (w.deep) carve(cx, cy + r * 0.6, r * 0.9);
      if (w.flood) addWater(cx, w.flood, Math.min(cy, floorAt(cx, cy - 4)) - 4);   // am Einschlagort (auch in Höhlen), nicht oben auf der Oberfläche
      if (w.lava) addLava(cx, w.lava, Math.min(cy, floorAt(cx, cy - 4)) - 4);
      if (r > 0) wetBlast(cx, cy, r);
      const leg = legT > 0 && r > 0 && !w.heal;
      booms.push({ x: cx, y: cy, r: leg ? r * 1.35 : r, t: 0, c: w.c, ring: w.k === 'ring', big: r > 70 || leg, leg: leg ? legC : null });
      if (leg) legBlast(cx, cy, r, opt);
      if (leg) { shake = Math.max(shake, 24); if (!legHit) { legHit = true; flash = Math.max(flash, 0.55); legSlow = 0.45; } for (let k = 0; k < 30; k++) { const q = R() * Math.PI * 2, sp = 300 + R() * 600; parts.push({ x: cx, y: cy, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp - 150, t: 0, life: 0.5 + R() * 0.5, kind: 'spark', c: k % 3 ? legC : '#ffffff', r: 2.4 }); } }
      if (r > 0) { for (let k = 0; k < 8 + r / 5; k++) { const a = -Math.PI * R(), sp = 120 + R() * 380 * Math.min(1.6, r / 50); parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.7 + R() * 0.8, kind: 'ember', r: 1.5 + R() * 2 }); } for (let k = 0; k < 2 + r / 25; k++) parts.push({ x: cx + (R() - 0.5) * r * 0.6, y: cy - R() * r * 0.4, vx: wind * 14 + (R() - 0.5) * 20, vy: -18 - R() * 26, t: 0, life: 2.4 + R() * 1.4, kind: 'smoke', r: r * 0.18 + R() * 10 }); if (!opt.noCarve) { scorches.push({ x: cx, y: cy, r }); if (scorches.length > 40) scorches.shift(); } }
      debris(cx, cy, Math.round(6 + r / 6)); smoke(cx, cy, Math.round(3 + r / 14));
      for (let k = 0; k < 12 + r / 5; k++) { const a = R() * Math.PI * 2, sp = 250 + R() * 500; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.3 + R() * 0.35, kind: 'spark', c: k % 3 ? '#ffcf5a' : (w.c && w.c.length === 7 ? w.c : '#ff8a3c'), r: 1.6 + R() * 1.2 }); }
      shake = Math.max(shake, Math.min(18, r / 6)); if (r > 100) flash = 0.5;
      for (const t of T) {
        if (t.dead) continue;
        const d = Math.hypot(t.x - cx, t.y - 12 * t.scale - cy), rr = r + 20 * t.scale;
        if (w.k === 'ring') { if (d > w.inner && d < rr) dealDamage(t, w.dmg * (0.6 + 0.4 * (1 - Math.abs(d - (w.inner + rr) / 2) / ((rr - w.inner) / 2))), o, w); continue; }
        if (d >= rr) continue;
        let dmg = w.dmg * (1 - d / rr) ** 0.7 + 3;
        if (opt.direct === t) { dmg = Math.max(dmg, w.dmg * 0.95) + (w.bonus || 0); if (w.far && o) { const f = Math.min(0.8, Math.abs(t.x - o.x) / 1500); dmg *= 1 + f; if (f > 0.25) pop(t.x, t.y - 110, `Weitschuss +${Math.round(f * 100)} %`, '#26262b'); } }
        dealDamage(t, dmg, o, w);
        if (w.spring && !t.dead && !t.boss && !t.castle) { const dir = Math.sign(t.x - cx) || (R() < 0.5 ? -1 : 1); t.fallFrom = t.y - 2; t.y -= 2; t.vy = -w.spring; t.slide = dir * 300 * (1 - d / rr * 0.5); pop(t.x, t.y - 80, 'Hui!', w.c); }
      }
      if (r > 0 && !w.heal) blastProps(cx, cy, r);
      bugBlast(cx, cy, r, w);
      for (const q of turrets) { const d = Math.hypot(q.x - cx, q.y - 10 - cy); if (d < r + 16 && !w.heal && w.dmg > 0) { q.hp -= w.dmg * (1 - d / (r + 16)) + 6; if (q.hp <= 0 && !q.blown) { q.blown = true; debris(q.x, q.y - 8, 10, 0.7); pop(q.x, q.y - 50, q.dw ? 'Zwerg erwischt!' : 'Mörser kaputt', ink); miniBoom(q.x, q.y - 12, q.dw ? 0.8 : 1.2); } } }
      crates = crates.filter((c) => { const hit = !c.fall && Math.hypot(c.x - cx, c.y - 12 - cy) < r + 10; if (hit) { debris(c.x, c.y - 12, 8, 0.6); pop(c.x, c.y - 40, 'Kiste fliegt in die Luft!', '#e0483e'); if (!w.crateBoom) fxLater(() => explode(c.x, c.y - 12, CRATE_W, o), 110 + R() * 90); } return !hit; });
      if (r > 0 && !w.heal) for (const b of barrels) if (!b.gone && Math.hypot(b.x - cx, b.y - 14 - cy) < r + 16) { b.gone = true; fxLater(() => barrelBoom(b, o), 80 + R() * 140); }
      if (barrels.some((b) => b.gone)) barrels = barrels.filter((b) => !b.gone);
      if (solo) for (const q of targets) if (!q.hit && Math.hypot(q.x - cx, q.y - (q.air ? 0 : 30) - cy) < r + 22) { q.hit = true; pop(q.x, q.y - 60, 'Treffer!', '#2f9e5b'); sparkle(q.x, q.y - 30, '#f2b632'); }
      for (const m of mines) if (!m.gone && Math.abs(m.x - cx) < r + 10 && Math.abs(m.y - cy) < r + 10) { m.gone = true; later(() => explode(m.x, m.y - 4, W.mine, m.o), 120); }
      mines = mines.filter((m) => !m.gone || m.wait);
    }
    // Knallfässer: rote Fässer auf der Karte, gehen bei jeder Explosion hoch (Kettenreaktion!), Kisten explodieren klein
    const BARREL_W = { id: 'barrel', name: 'Knallfass', k: 'std', r: 62, dmg: 24, c: '#ff5a3c', boom: true };
    const CRATE_W = { id: 'crateboom', name: 'Kiste', k: 'std', r: 34, dmg: 8, c: '#ffb347', crateBoom: true };
    let bpT = -1e9, bpN = 0;
    function barrelBoom(b, o) {
      const now = performance.now();   // Texte nicht übereinander: in einer Kette nur einmal „Kettenreaktion!“
      if (now - bpT > 700) { bpN = 0; pop(b.x, b.y - 80, 'KNALLFASS!', '#e0483e'); } else if (++bpN === 1) { pop(b.x, b.y - 130, 'KETTENREAKTION!', '#ff8a3c'); shake = Math.max(shake, 22); flash = Math.max(flash, 0.25); }
      bpT = now;
      explode(b.x, b.y - 12, BARREL_W, o);
      const grp = { cap: 14, hit: new Map() };
      for (let j = 0; j < 7; j++) flames.push({ x: clamp(b.x + (j - 3) * 9, 2, TW - 2), y: gAt(clamp(b.x, 0, TW - 1)), life: (1.6 + R()) * (wx === 'rain' || wx === 'thunder' ? 0.55 : 1), o, w: BARREL_W, t: 0, dir: j < 3 ? -1 : 1, grp });
      parts.push({ x: b.x, y: b.y - 28, vx: (R() - 0.5) * 240, vy: -700, t: 0, life: 2.4, kind: 'chunk', r: 9, rot: 0, c: '#c0392b' });   // Deckel fliegt
      for (let k = 0; k < 3; k++) fxLater(() => booms.push({ x: b.x + (R() - 0.5) * 90, y: b.y - 30 - R() * 70, r: 26 + R() * 22, t: 0, c: k % 2 ? '#ff8a3c' : '#ffd25a' }), 140 + k * 110);
    }
    // Burg/Festung fällt: Explosionen laufen über die ganzen Mauern, Steine fliegen, Mauern brechen ein
    function castleCollapse(t) {
      const cx = t.x; msg = 'DIE FESTUNG FÄLLT!'; msgT = 2.4; flash = Math.max(flash, 0.5); shake = Math.max(shake, 30);
      for (let k = 0; k < 11; k++) fxLater(() => {
        const px = clamp(cx + (k % 2 ? 1 : -1) * (20 + Math.floor(k / 2) * 34), 4, TW - 4), py = gAt(px);
        booms.push({ x: px, y: py - 20, r: 50 + R() * 30, t: 0, c: k % 2 ? '#ff8a3c' : '#ffd25a', big: true, ring: k % 3 === 0 });
        carve(px, py + 6, 26 + R() * 10); dirty = true; shake = Math.max(shake, 16);
        for (let j = 0; j < 12; j++) parts.push({ x: px, y: py - 10, vx: (R() - 0.5) * 520, vy: -200 - R() * 460, t: 0, life: 1.4, kind: 'chunk', r: 3 + R() * 5, rot: R() * 6, c: j % 3 ? '#9aa0a8' : '#5d6470' });
        smoke(px, py - 20, 4);
      }, 300 + k * 140);
      fxLater(() => { booms.push({ x: cx, y: gAt(cx) - 60, r: 190, t: 0, c: '#ffd25a', ring: true, big: true }); flash = Math.max(flash, 0.6); shake = Math.max(shake, 34); liftTanks(); }, 300 + 11 * 140 + 120);
    }
    // kleine Explosion ohne Schaden (Mörser/Zwerg kaputt, Munition im Wrack)
    function miniBoom(cx, cy, k = 1) {
      booms.push({ x: cx, y: cy, r: 30 * k, t: 0, c: '#ff8a3c' }); shake = Math.max(shake, 6 * k);
      for (let j = 0; j < 16 * k; j++) { const a = R() * Math.PI * 2, sp = 160 + R() * 360; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.3 + R() * 0.35, kind: 'spark', c: j % 2 ? '#ffe27a' : '#ff7a1a', r: 2 }); }
      smoke(cx, cy - 6, Math.round(3 * k));
    }
    function placeBarrels() {
      if (solo) return;
      const n = clamp(Math.round(TW / 560), 2, 7);
      for (let tries = 0; tries < 200 && barrels.length < n; tries++) {
        const bx = 60 + R() * (TW - 120);
        if (!dryAt(bx, 24) || (fk && Math.abs(bx - TW / 2) > TW * 0.18)) continue;
        if (T.some((t) => !t.off && Math.abs(t.x - bx) < (t.castle ? 230 : 130))) continue;
        if (barrels.some((b) => Math.abs(b.x - bx) < 170)) continue;
        if (ctf && ctf.f.some((f) => Math.abs(f.x - bx) < 120)) continue;
        barrels.push({ x: bx, y: gAt(bx) });
      }
    }
    function drawBarrel(b, tm) {
      x.save(); x.translate(b.x, b.y); x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = 2;
      x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(0, 1, 14, 3, 0, 0, Math.PI * 2); x.fill();
      const g = x.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#9e2a22'); g.addColorStop(0.45, '#e0483e'); g.addColorStop(1, '#8a241d');
      x.fillStyle = g; prect(x, -12, -30, 24, 30, 4, 0.3); x.fill(); x.stroke();
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-12, -21); x.lineTo(12, -21); x.moveTo(-12, -9); x.lineTo(12, -9); x.stroke();
      x.fillStyle = '#ffd84d'; x.beginPath(); x.moveTo(0, -19.5); x.lineTo(5, -10.5); x.lineTo(-5, -10.5); x.closePath(); x.fill();   // Warnzeichen
      x.fillStyle = '#26262b'; x.fillRect(-0.8, -17.5, 1.6, 4); x.fillRect(-0.8, -12.6, 1.6, 1.4);
      const on = Math.sin(tm / 260 + b.x) > 0.6; if (on) { x.fillStyle = 'rgba(255,240,200,.55)'; x.fillRect(-9, -28, 3, 5); }
      x.restore();
    }
    // Boss-Explosion: Druckwelle, Blitz, starkes Wackeln, viele Pixel-Splitter, Nachbeben-Explosionen drumherum
    function bossBoom(cx, cy, r, light, o) {
      // echte Brocken: fliegen, machen beim Treffen Schaden und bleiben im Boden stecken
      for (let k = 0; k < (light ? 2 : 7); k++) { const a = -Math.PI * (0.15 + 0.7 * R()), sp = 280 + R() * 380; shards.push({ x: cx, y: cy - 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, s: 6 + R() * 5, rot: R() * 6, vr: (R() - 0.5) * 16, o, hit: new Set(), stuck: false, c: k % 3 ? map.soil[1] : '#5d6470' }); }
      if (shards.length > 70) shards.splice(0, shards.length - 70);
      if (light) { shake = Math.max(shake, 16); booms.push({ x: cx, y: cy, r: r * 1.3, t: 0, c: '#ffd25a', ring: true, big: true }); debris(cx, cy, 10, 1.2); return; }
      shake = Math.max(shake, 30); flash = Math.max(flash, 0.45);
      booms.push({ x: cx, y: cy, r: r * 1.5, t: 0, c: '#ffd25a', ring: true, big: true });
      for (let k = 0; k < 60; k++) { const a = -Math.PI * R(), sp = 300 + R() * 700; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 100, t: 0, life: 0.8 + R() * 0.9, kind: 'chunk', r: 2 + R() * 4, rot: R() * 6, c: k % 4 ? map.soil[k % 2] : '#3a3f4b' }); }
      for (let k = 0; k < 40; k++) { const a = R() * Math.PI * 2, sp = 400 + R() * 600; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.4 + R() * 0.4, kind: 'spark', c: k % 2 ? '#fff1a8' : '#ff8a3c', r: 2 + R() * 1.5 }); }
      smoke(cx, cy - 10, 10);
      pendingFx++;
      for (let k = 0; k < 3; k++) later(() => {
        const ax = cx + (R() - 0.5) * r * 2.2, ay = Math.min(floorAt(ax, cy - r), cy + 20);
        booms.push({ x: ax, y: ay, r: r * 0.45, t: 0, c: '#ff8a3c', big: false }); shake = Math.max(shake, 14); debris(ax, ay, 8, 0.8); smoke(ax, ay, 3);
        if (k === 2) pendingFx--;
      }, 160 + k * 170);
    }
    let shards = [];
    const SHARD_W = { id: 'shard', name: 'Brocken', dmg: 8, r: 0, c: '#8a6a45', boss: true };
    function shardStep(dt) {
      for (const q of shards) {
        if (q.stuck) { if (!solidAt(q.x, q.y + 2)) { q.stuck = false; q.vx = 0; q.vy = 0; } continue; }   // Boden darunter weg: fällt wieder
        q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
        for (const t of T) {
          if (t.dead || t.boss || q.hit.has(t)) continue;
          if (Math.abs(q.x - t.x) < 26 * t.scale && q.y > t.y - 26 * t.scale && q.y < t.y + 4) { q.hit.add(t); dealDamage(t, SHARD_W.dmg, q.o, SHARD_W); q.vx *= -0.35; q.vy = Math.min(q.vy, -80); sparkle(q.x, q.y, '#ffcf5a'); }
        }
        if (q.vy > 0 && solidAt(q.x, q.y + q.s * 0.4)) { q.stuck = true; q.y += q.s * 0.35; debris(q.x, q.y, 3, 0.4); }
        if (q.x < -40 || q.x > TW + 40 || q.y > TH + 60) q.gone = true;
      }
      if (shards.some((q) => q.gone)) shards = shards.filter((q) => !q.gone);
    }
    function drawShards() {
      for (const q of shards) {
        x.save(); x.translate(q.x, q.y); x.rotate(q.rot); const z = q.s;
        x.fillStyle = q.c; x.beginPath(); x.moveTo(-z, -z * 0.4); x.lineTo(-z * 0.3, -z); x.lineTo(z, -z * 0.5); x.lineTo(z * 0.8, z * 0.7); x.lineTo(-z * 0.6, z); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-z * 0.4, -z * 0.7, z * 0.8, z * 0.35);
        x.restore();
      }
    }
    // Spezialangriff des Riesenpanzers (jeder dritte Zug): 20 Raketen steigen auf und regnen auf die Gegner
    function bossSwarm(t) {
      if (over || cur() !== t) return;
      const w = { ...W.big, id: 'swarm', name: 'Schwarm-Rakete', r: 34, dmg: 14, c: '#ff5a3c', swarm: true };
      const foes = T.filter((q) => !q.dead && isFoe(t, q) && !(q.cloak > 0)); if (!foes.length) { endActs(); return; }
      const [mx, my] = muzzle(t);
      shotHits = new Map(); shells = []; t.kick = 1;
      msg = 'SCHWARM-ANGRIFF!'; msgT = 1.8; shake = Math.max(shake, 12); pop(t.x, t.y - 120, 'Schwarm-Angriff!', '#e0483e');
      for (let k = 0; k < 20; k++) {
        shells.push(mk(mx, my, (R() - 0.5) * 260, -1150 - R() * 250, w, t, { wait: k * 0.08, up: true }));
        const f = foes[k % foes.length], tx = clamp(f.x + (R() - 0.5) * 340, 20, TW - 20);
        shells.push(mk(tx, -60, (R() - 0.5) * 80, 260 + R() * 140, w, t, { wait: 1.3 + k * 0.11 }));
      }
      phase = 'fly'; settleT = 0; flyT = 0; softT = 0; syncCtrl();
    }
    // Boss-Rush: Spezialangriff je Boss (Sand: Sandstürme + Tornado vom Himmel, Sturm: Sintflut-Wolkenbrüche, Lava: Lava-Brocken mit Feuer)
    function bossSpecial(t) {
      if (over || cur() !== t) return;
      const foes = T.filter((q) => !q.dead && isFoe(t, q) && !(q.cloak > 0)); if (!foes.length) { endActs(); return; }
      shotHits = new Map(); shells = []; t.kick = 1; shake = Math.max(shake, 14);
      const at = (k, sp) => clamp(foes[k % foes.length].x + (R() - 0.5) * sp, 20, TW - 20);
      if (t.bk === 'sand') {
        msg = 'SANDSTURM-HAGEL!'; msgT = 1.8; pop(t.x, t.y - 120, 'Sandsturm-Hagel!', '#d9a441');
        for (let k = 0; k < 2; k++) shells.push(mk(at(k, 260), -60, (R() - 0.5) * 60, 320, { ...W.sandstorm, cap: 55 }, t, { wait: 0.3 + k * 0.6 }));
        shells.push(mk(at(0, 120), -60, 0, 320, { ...W.tornado, cap: 55 }, t, { wait: 2 }));
      } else if (t.bk === 'rain') {
        msg = 'SINTFLUT!'; msgT = 1.8; pop(t.x, t.y - 120, 'Sintflut!', '#3d7fd6');
        const w = { ...W.rain, mild: true, cap: 40, dmg: 2, sub: Math.round(W.rain.sub * 1.3) };
        for (let k = 0; k < 3; k++) shells.push(mk(at(k, 300), -80, (R() - 0.5) * 40, 260, w, t, { wait: 0.3 + k * 0.6 }));
      } else {
        msg = 'LAVA-REGEN!'; msgT = 1.8; pop(t.x, t.y - 120, 'Lava-Regen!', '#ff5a1a');
        const w = { ...W.big, id: 'meteor', k: 'fire', name: 'Lava-Brocken', r: 30, dmg: 8, drops: 7, burnCap: 7, c: '#ff5a1a', boom: true, cap: 45, grp: { cap: 18, hit: new Map() } };
        for (let k = 0; k < 10; k++) shells.push(mk(at(k, 380), -60 - R() * 80, (R() - 0.5) * 120, 300 + R() * 160, w, t, { wait: 0.2 + k * 0.14 }));
      }
      phase = 'fly'; settleT = 0; flyT = 0; softT = 0; syncCtrl();
    }
    // Riesenkanone: ein riesiges Geschoss auf die dichteste Gruppe, großer Krater (lädt kurz auf)
    function bossCannon(t) {
      if (over || cur() !== t) return;
      const foes = T.filter((q) => !q.dead && isFoe(t, q) && !(q.cloak > 0)); if (!foes.length) { endActs(); return; }
      const f = foes.map((q) => ({ q, n: foes.filter((p) => Math.abs(p.x - q.x) < 160).length * 100 - Math.abs(q.x - t.x) * 0.05 })).sort((a, b) => b.n - a.n)[0].q;
      const w = { ...W.big, id: 'bigcan', name: 'Riesenkanone', r: 120, dmg: 55, c: '#3a3a44', boss: true, nowind: true };
      const [mx, my] = muzzle(t), v = lob(mx, my, f.x + (R() - 0.5) * 30, f.y - 10, 50) || lob(mx, my, f.x, f.y - 10, 62);
      msg = 'RIESENKANONE!'; msgT = 1.6; pop(t.x, t.y - 130, 'Riesenkanone lädt ...', '#e0483e');
      pendingFx++; phase = 'fly'; settleT = 0; flyT = 0; softT = 0; shells = []; syncCtrl();   // während des Aufladens nichts anderes tun
      for (let k = 0; k < 16; k++) parts.push({ x: mx + (R() - 0.5) * 40, y: my + (R() - 0.5) * 40, vx: (mx - (mx + (R() - 0.5) * 120)) * 0.8, vy: (R() - 0.5) * 60, t: 0, life: 0.7, kind: 'spark', c: '#ffd84d', r: 2.5 });
      later(() => {
        pendingFx = Math.max(0, pendingFx - 1);
        if (over || cur() !== t) return;
        shotHits = new Map(); shells = []; t.kick = 2; shake = Math.max(shake, 16); flash = Math.max(flash, 0.25);
        booms.push({ x: mx, y: my, r: 46, t: 0, muzzle: true, ang: Math.atan2(-(v ? v[1] : -1), v ? v[0] : 1) });
        shells.push(mk(mx, my, v ? v[0] : 300, v ? v[1] : -600, w, t));
        phase = 'fly'; settleT = 0; flyT = 0; softT = 0; syncCtrl();
      }, 800);
    }
    // Riesen-Regenwolke: zieht über die dichteste Gegnergruppe und schüttet massiv Wasser aus
    function bossCloud(t) {
      if (over || cur() !== t) return;
      const foes = T.filter((q) => !q.dead && isFoe(t, q) && !(q.cloak > 0)); if (!foes.length) { endActs(); return; }
      const f = foes.map((q) => ({ q, n: foes.filter((p) => Math.abs(p.x - q.x) < 300).length })).sort((a, b) => b.n - a.n)[0].q;
      wclouds.push({ x: t.x, tx: clamp(f.x, 300, TW - 300), y: Math.max(140, Math.min(...foes.map((q) => q.y)) - 420), t: 0, life: 6, acc: 0, cd: 0, o: t, w: { id: 'bcloud', name: 'Riesen-Regenwolke', dmg: 3, r: 0, c: '#21b8c9' }, hit: new Map() });
      msg = 'RIESEN-REGENWOLKE!'; msgT = 1.8; shake = Math.max(shake, 8); pop(t.x, t.y - 130, 'Riesen-Regenwolke!', '#21b8c9');
      shells = []; phase = 'fly'; settleT = 0; flyT = 0; softT = 0; syncCtrl();
    }
    // Rammstoß: der Boss rast auf den nächsten Gegner zu, schiebt ihn weg und macht Schaden
    function bossDash(t, f) {
      if (over || cur() !== t) return;
      const dir = Math.sign(f.x - t.x) || 1, goal = clamp(f.x + dir * 60, 40, TW - 40), hit = new Set();
      const w = { id: 'ram', name: 'Rammstoß', dmg: 20, r: 0, boss: true, c: '#e0483e' };
      msg = 'RAMMSTOSS!'; msgT = 1.3; pop(t.x, t.y - 130, 'Rammstoß!', '#e0483e'); phase = 'fly'; shells = []; shotHits = new Map(); settleT = 0; flyT = 0; softT = 0; syncCtrl();
      let n = 0;
      const step = () => {
        if (over) return;
        const nx = t.x + dir * 26; n++;
        const ny = tgAt(t, nx);
        if (n > 40 || (dir > 0 ? nx >= goal : nx <= goal) || ny < t.y - 60 || !dryAt(nx, 4)) { shake = Math.max(shake, 8); phase = 'fly'; settleT = 0.3; return; }
        t.x = nx; t.y = ny; t.kick = 0.6;
        if (R() < 0.8) parts.push({ x: t.x - dir * 40, y: t.y - 4, vx: -dir * (60 + R() * 120), vy: -40 - R() * 80, t: 0, life: 0.5, kind: 'dust', r: 4 });
        for (const q of T) {
          if (q.dead || q === t || !isFoe(t, q) || hit.has(q) || Math.abs(q.x - t.x) > 40 * t.scale) continue;
          hit.add(q); dealDamage(q, w.dmg, t, w); shake = Math.max(shake, 12);
          const px = clamp(q.x + dir * 80, 30, TW - 30); q.x = px; q.y = tgAt(q, px); pop(q.x, q.y - 80, 'Weggerammt!', '#e0483e');
        }
        later(step, 28);
      };
      later(step, 450);
    }
    function checkMines() {
      for (const m of mines) {
        if (m.gone || !m.armed) continue;
        const t = T.find((q) => !q.dead && Math.abs(q.x - m.x) < 24 * q.scale && Math.abs(q.y - m.y) < 30);
        if (t) { m.gone = true; pop(m.x, m.y - 40, 'Mine!', '#e0483e'); explode(m.x, m.y - 4, W.mine, m.o); }
      }
      mines = mines.filter((m) => !m.gone);
    }
    const HEALK = mode.coop ? 1.4 : 1;   // Bosskampf: Heilen wirkt 40 % stärker
    function heal(cx, cy, w, o) {
      booms.push({ x: cx, y: cy, r: w.r, t: 0, heal: true });
      for (const t of T) { if (t.dead || (w.team && o && isFoe(o, t))) continue; const d = Math.hypot(t.x - cx, t.y - 12 - cy); if (d < w.r + 20) { const add = Math.min(t.hpMax - t.hp, Math.round(-w.dmg * HEALK)); if (add > 0) { t.hp += add; dirty = true; pop(t.x, t.y - 70, `+${add}`, '#2f9e5b'); } sparkle(t.x, t.y - 20, '#2fbf71'); } }
    }
    function lightning(px, o, w, py = null) {   // py: Einschlaghöhe (Ziel in einer Höhle wird dort getroffen, nicht oben auf der Oberfläche)
      const gy = py ?? gAt(px), pts = [[px + (R() - 0.5) * 80, -10]];
      for (let k = 1; k <= 9; k++) pts.push([px + (R() - 0.5) * 50 * (1 - k / 10), -10 + (gy + 10) * k / 9]);
      pts[pts.length - 1] = [px, gy];
      bolts.push({ pts, t: 0 }); flash = Math.max(flash, 0.7);
      explode(px, gy, w, o);
    }

    // ---------- Schüsse ----------
    const speedK = (w) => (w.spd || (w.k === 'snipe' ? 1.45 : w.k === 'shot' ? 1.5 : 1));
    const fxLater = (fn, ms) => { pendingFx++; later(() => { pendingFx--; fn(); }, ms); };
    const mk = (x0, y0, vx, vy, w, o, ex = {}) => ({ x: x0, y: y0, vx, vy, w, o, trail: [], age: 0, mode: 'fly', hops: w.hops || 0, ...ex });
    // Legendäre Waffen: Wucht beim Abschuss und Einschlag (Zeitlupe, Wackeln, Lichtblitz in Waffenfarbe)
    let legT = 0, legC = '#ffd84d', legHit = false, legSlow = 0;
    // Legendärer Einschlag: Druckwellen, Feuerpilz, Nachbeben-Explosionen, Erdbrocken (nur Optik + etwas größerer Krater, Schaden bleibt gleich)
    function legBlast(cx, cy, r, opt) {
      const first = !legHit, rr = Math.min(r, 160);
      shake = Math.max(shake, first ? 36 : 22); flash = Math.max(flash, first ? 0.8 : 0.35); if (first) legSlow = 0.75;
      const M = first ? 1 : 0.35;   // weitere Einschläge derselben Waffe (z. B. Kometen) etwas kleiner, damit es nicht ruckelt
      for (let k = 0; k < (first ? 3 : 1); k++) fxLater(() => booms.push({ x: cx, y: cy, r: rr * (1.7 + k * 0.75), t: 0, c: legC, ring: true, big: true, leg: k ? legC : '#ffffff' }), k * 110);
      if (!opt.noCarve && r > 20) carve(cx, cy, r * 1.15);
      gasBlob(cx, cy - rr * 0.2, rr * 0.75, GASF, 0.55, 26, 40);   // Feuerball
      if (first) for (let k = 0; k < 5; k++) gasBlob(cx + (R() - 0.5) * rr * 0.4, cy - rr * (0.5 + k * 0.28), rr * 0.28, GASF, 0.5, 20, 30);   // Feuersäule
      if (first) gasBlob(cx, cy - rr * 1.9, rr * 0.75, GASS, 0.6, 260, 200);   // Pilz-Wolke oben
      for (let k = 0; k < (first ? 6 : 2); k++) fxLater(() => { const a = R() * Math.PI * 2, d = rr * (0.6 + R() * 0.9), bx = cx + Math.cos(a) * d, by = cy - Math.abs(Math.sin(a)) * d * 0.8;
        booms.push({ x: bx, y: by, r: rr * (0.3 + R() * 0.2), t: 0, c: k % 2 ? legC : '#ffd25a', big: true }); shake = Math.max(shake, 12); debris(bx, by, 6, 0.6);
        for (let j = 0; j < 10; j++) { const q = R() * Math.PI * 2, sp = 200 + R() * 400; parts.push({ x: bx, y: by, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp - 100, t: 0, life: 0.4 + R() * 0.3, kind: 'spark', c: j % 2 ? legC : '#fff1a8', r: 2 }); } }, 160 + k * 120 + R() * 80);
      for (let k = 0; k < 46 * M; k++) { const a = -Math.PI * (0.08 + 0.84 * R()), sp = 380 + R() * 700; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160, t: 0, life: 1.1 + R() * 0.9, kind: 'chunk', r: 2.5 + R() * 4.5, rot: R() * 6, c: k % 3 ? soilCols[0] : soilCols[1] }); }
      for (let k = 0; k < 40 * M; k++) { const a = R() * Math.PI * 2, sp = 500 + R() * 700; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.35 + R() * 0.3, kind: 'spark', c: k % 3 ? legC : '#ffffff', r: 3 }); }
    }
    function shoot() {
      const t = cur(), w = W[t.w];
      if ((!(t.ammo[t.w] > 0) || dashGone(t, t.w)) && mode.id !== 'lotto') return;
      togglePanel(false); keyL = keyR = 0; driving = null; dragX = null;
      if (w.dash) t.dashT = turnsDone;
      if (mode.id !== 'lotto' && t.ammo[t.w] !== Infinity) { t.ammo[t.w]--; if (!t.ammo[t.w]) t.w = t.base; }
      if (w.dash || (w.k !== 'tele' && t.w !== t.base && !(t.ammo[t.w] > 0))) t.w = t.base;
      if (solo) shots++;
      if (w.k === 'bswarm' || w.k === 'bcannon' || w.k === 'bcloud') { t.swarmNow = true; if (w.k === 'bswarm') bossSwarm(t); else if (w.k === 'bcloud') bossCloud(t); else bossCannon(t); return; }
      if (w.k === 'bdash') { const dir = Math.cos(t.ang * Math.PI / 180) >= 0 ? 1 : -1, fs = T.filter((q) => !q.dead && isFoe(t, q) && Math.abs(q.x - t.x) < 700).sort((p1, p2) => (Math.sign(p2.x - t.x) === dir) - (Math.sign(p1.x - t.x) === dir) || Math.abs(p1.x - t.x) - Math.abs(p2.x - t.x));
        if (!fs.length) { t.ammo.bdash++; pop(t.x, t.y - 120, 'Kein Gegner in Reichweite', '#e0483e'); syncCtrl(); return; } bossDash(t, fs[0]); return; }
      let a = t.ang * Math.PI / 180, v = t.pow * 8.4 * speedK(w) * (t.egg ? Math.SQRT2 : 1); const [mx, my] = muzzle(t);
      if (w.home && !t.cpu) { msg = 'Finger aufs Feld: Rakete lenken!'; msgT = 1.6; }
      if (w.mega) { a += (R() - 0.5) * 0.24; v *= 0.88 + R() * 0.24; shake = Math.max(shake, 8); pop(t.x, t.y - 110, 'Fette Rakete!', w.c); }   // ungenau
      shotHits = new Map();
      t.kick = 1; smoke(mx, my, 3); booms.push({ x: mx, y: my, r: w.op ? 30 : 16, t: 0, muzzle: true, ang: a });
      if (w.op && !w.heal) { legT = 3; legC = w.c.length === 7 ? w.c : '#ffd84d'; legHit = false; shake = Math.max(shake, 10); pop(t.x, t.y - 110, `LEGENDÄR: ${w.name}!`, legC); for (let k = 0; k < 26; k++) { const q = R() * Math.PI * 2, sp = 120 + R() * 260; parts.push({ x: mx, y: my, vx: Math.cos(q) * sp, vy: Math.sin(q) * sp, t: 0, life: 0.5 + R() * 0.4, kind: 'spark', c: k % 2 ? legC : '#ffffff', r: 2 }); } }
      shells = [];
      if (w.k === 'beam') { fireBeam(t, mx, my, a, w); }
      else if (w.k === 'stab') { stab(t, a, w); }
      else if (w.k === 'flamer') { jets.push({ t: 0, life: 1.5, o: t, w, acc: 0, tick: 0, ps: [], hit: new Map(), grp: { cap: w.burnCap || 12, hit: new Map() } }); pop(t.x, t.y - 80, 'Feuer frei!', '#ff7a1a'); }
      else if (w.k === 'volley') { for (let k = 0; k < w.shots; k++) { const vv = v * (w.jit ? 1 + (R() - 0.5) * w.jit : 1), aa = a + (w.jit ? (R() - 0.5) * w.jit : 0); shells.push(mk(mx, my, Math.cos(aa) * vv, -Math.sin(aa) * vv, w, t, { wait: k * (w.gap || 0.2), spin: R() * 6 })); } }
      else if (w.k === 'adren') { t.rage = 1; t.actN = Math.max(-2, (t.actN || 0) - 2); sparkle(t.x, t.y - 20, '#e0483e'); for (let k = 0; k < 20; k++) parts.push({ x: t.x + (R() - 0.5) * 50, y: t.y - 10, vx: (R() - 0.5) * 120, vy: -80 - R() * 160, t: 0, life: 0.7, kind: 'spark', c: k % 2 ? '#ff5a3c' : '#ffd84d', r: 2 }); shake = Math.max(shake, 5); pop(t.x, t.y - 90, 'Adrenalin! +1 Aktion', '#e0483e'); }
      else if (w.k === 'turbo') { t.turbo = 1; for (const q of turrets) if (q.o === t) { q.hp = 40; sparkle(q.x, q.y - 14, '#ffd84d'); } pop(t.x, t.y - 90, 'Mörser-Turbo!', '#ffd84d'); }
      else if (w.k === 'shadow') { shadowStrike(t, w); }
      else if (w.k === 'cry') { for (const q of T) if (!q.dead && !isFoe(t, q) && Math.abs(q.x - t.x) < 600) { q.cryR = 2; sparkle(q.x, q.y - 20, '#e0483e'); } shake = Math.max(shake, 6); pop(t.x, t.y - 90, 'Kriegsschrei! Team +20 %', '#e0483e'); }
      else if (w.k === 'smoke') { let n = 0; for (const q of T) if (!q.dead && !isFoe(t, q) && Math.abs(q.x - t.x) < 260) { q.smokeR = 1; q.cloak = 1; n++; for (let k = 0; k < 12; k++) parts.push({ x: q.x + (R() - 0.5) * 60, y: q.y - 10 - R() * 30, vx: (R() - 0.5) * 50, vy: -20 - R() * 40, t: 0, life: 1.1, kind: 'smoke', r: 6 + R() * 7 }); } pop(t.x, t.y - 90, `Rauchbombe! ${n} getarnt`, '#9aa0c8'); }
      else if (w.k === 'repair') { for (const q of T) if (!q.dead && !isFoe(t, q) && !q.boss && Math.abs(q.x - t.x) < 600) { const add = Math.min(q.hpMax - q.hp, Math.round(20 * HEALK)); if (add > 0) { q.hp += add; dirty = true; pop(q.x, q.y - 70, `+${add}`, '#2f9e5b'); } sparkle(q.x, q.y - 20, '#2f9e5b'); } for (const q of turrets) if (q.o === t) q.hp = 40; pop(t.x, t.y - 100, 'Reparatur-Drohnen!', '#2f9e5b'); }
      else if (w.k === 'fort') { t.bt = -1; t.fort = 1; sparkle(t.x, t.y - 20, '#8a8f98'); pop(t.x, t.y - 90, 'Festungsbau: nochmal bauen, aus Stein!', '#8a8f98'); }
      else if (w.k === 'cloak') { t.cloak = 1; sparkle(t.x, t.y - 20, '#9aa0c8'); for (let k = 0; k < 18; k++) parts.push({ x: t.x + (R() - 0.5) * 60, y: t.y - 10 - R() * 30, vx: (R() - 0.5) * 40, vy: -30 - R() * 40, t: 0, life: 0.9, kind: 'smoke', r: 5 + R() * 6 }); pop(t.x, t.y - 80, 'Getarnt!', '#9aa0c8'); }
      else if (w.split) { for (let k = 0; k < w.split; k++) { const d = (k - (w.split - 1) / 2) * w.spread, vv = v * (w.pows ? w.pows[k] : 1); shells.push(mk(mx, my, Math.cos(a + d) * vv, -Math.sin(a + d) * vv, w, t, { wait: w.pows ? k * 0.12 : 0 })); } }
      else shells.push(mk(mx, my, Math.cos(a) * v, -Math.sin(a) * v, w, t));
      phase = 'fly'; settleT = 0; flyT = 0; softT = 0; syncCtrl();
    }
    // Tintenfeuer = Flammenwerfer: Reichweite hängt von der Kraft ab (ca. 100 bis 320 px)
    function flameRange(t, pow = t.pow) { return (100 + pow * 2.2) * Math.max(1, t.scale * 0.9); }
    const FL_G = 950, FL_LIFE = 0.55;   // brennende Tinte ist flüssig: der Strahl biegt sich nach unten
    function flamePath(t, ang = t.ang, pow = t.pow) {
      const a = ang * Math.PI / 180, [mx, my] = muzzle(t, ang), sp = flameRange(t, pow) / 0.42; let x0 = mx, y0 = my, vx = Math.cos(a) * sp, vy = -Math.sin(a) * sp; const pts = [];
      for (let k = 0; k < FL_LIFE * 60; k++) { const dt = 1 / 60; vx *= Math.pow(0.35, dt); vy = vy * Math.pow(0.35, dt) + FL_G * dt; x0 += vx * dt; y0 += vy * dt; pts.push([x0, y0]); if (solidAt(x0, y0)) break; }
      return pts;
    }
    // Klinge (Assassine): Nahkampf-Hieb auf den nächsten Gegner in Zielrichtung
    function stab(t, a, w) {
      const dir = Math.cos(a) >= 0 ? 1 : -1, [px, py] = pivot(t), reach = w.reach * Math.max(1, t.scale);
      const q = T.filter((o) => !o.dead && isFoe(t, o) && (o.x - t.x) * dir > -20 && (o.x - t.x) * dir < reach + 24 * o.scale && Math.abs(o.y - t.y) < 90).sort((p1, p2) => Math.abs(p1.x - t.x) - Math.abs(p2.x - t.x))[0];
      t.slide = dir * 120;
      if (q) {
        const hy = q.y - 14 * q.scale; beams.push({ x0: px, y0: py, x1: q.x, y1: hy, t: 0.15, c: '#ffffff' });
        explode(q.x, hy, w, t, { direct: q, noCarve: true }); if (!q.boss) q.slide = dir * 260; shake = Math.max(shake, 6);
        for (let k = 0; k < 16; k++) { const an = a + (R() - 0.5) * 1.6, sp = 120 + R() * 220; parts.push({ x: q.x, y: hy, vx: Math.cos(an) * sp, vy: -Math.sin(an) * sp, t: 0, life: 0.4, kind: 'spark', c: k % 2 ? '#ffffff' : w.c, r: 1.8 }); }
        pop(q.x, q.y - 90, 'Zack!', t.p.color);
      } else { beams.push({ x0: px, y0: py, x1: px + dir * reach, y1: py - 10, t: 0.2, c: '#ffffff' }); pop(t.x + dir * 80, t.y - 90, 'Zu weit weg', ink); }
    }
    // restliche Aktionen des Zugs auslassen
    // Zeit abgelaufen: fragen, ob der Zug-Timer an bleiben soll (Antwort gilt auch für das nächste Spiel)
    let timerAsked = false;
    function askTimer() {
      if (timerAsked) return; timerAsked = true;
      sheet('Zeit ist um', (body, close) => body.append(h('p.dlgtext', { text: `Dein Zug ist vorbei, weil die ${O.timer} Sekunden abgelaufen sind. Soll der Zug-Timer an bleiben?` }), h('div.dlgactions', null,
        h('button.btn', { text: 'Timer aus', on: { click: () => close(false) } }), h('button.btn.primary', { text: 'An lassen', on: { click: () => close(true) } })))).then((keep) => {
        if (keep !== false) return;
        O.timer = 0; timeLeft = 0; timerEl.hidden = true;
        try { const L = JSON.parse(localStorage.getItem('tkLobby') || 'null'); if (L) { L.opts = { ...(L.opts || {}), timer: 0 }; localStorage.setItem('tkLobby', JSON.stringify(L)); } } catch (e) { /* egal */ }
        toast('Zug-Timer ist aus');
      });
    }
    function endActs() { const t = cur(); t.actN = t.shots; t.swarmNow = false; togglePanel(false); phase = 'fly'; settleT = 0.5; flyT = 0; softT = 0; shells = []; syncCtrl(); }   // Rest auslassen (Mörser schießen trotzdem)
    function fireBeam(t, mx, my, a, w) {
      // Lineal-Laser: geht durch jedes Gelände und trifft jeden Panzer auf seiner Linie
      const dx = Math.cos(a), dy = -Math.sin(a); let px = mx, py = my; const hit = new Set();
      for (let s = 0; s < 3000; s++) {
        px += dx * 3; py += dy * 3;
        if (px < -20 || px >= TW + 20 || py < -400 || py > TH + 20) break;
        const q = T.find((q2) => q2 !== t && !q2.dead && !hit.has(q2) && Math.abs(px - q2.x) < 26 * q2.scale && py > q2.y - 24 * q2.scale && py < q2.y + 6);
        if (q) { hit.add(q); explode(px, py, { ...w, r: 14 }, t, { direct: q }); }
        if (s % 6 === 0 && solidAt(px, py) && R() < 0.5) parts.push({ x: px, y: py, vx: (R() - 0.5) * 90, vy: -40 - R() * 90, t: 0, life: 0.6, kind: 'spark', c: w.c, r: 1.6 });
      }
      beams.push({ x0: mx, y0: my, x1: px, y1: py, t: 0, c: w.c });
      if (!hit.size) pop(mx + dx * 120, my + dy * 120 - 30, 'Daneben', ink);
      settleT = 0;
    }
    function spawnSubs(s, n, opts) {
      const sw = { ...s.w, k: 'std', split: 0, sub: 0, n: 0 };
      if (opts.r) sw.r = opts.r; if (opts.dmg) sw.dmg = opts.dmg; if (opts.flood) sw.flood = opts.flood;
      for (let k = 0; k < n; k++) {
        const f = n > 1 ? k / (n - 1) - 0.5 : 0;
        shells.push(mk(s.x, s.y, opts.vx ? opts.vx(f, k) : s.vx, opts.vy ? opts.vy(f, k) : s.vy, sw, s.o, { sub: true, wait: opts.wait ? opts.wait(k) : 0, x: opts.x ? opts.x(f, k) : s.x, y: opts.y ? opts.y(f, k) : s.y }));
      }
    }
    function impact(s, direct) {
      const w = s.w, o = s.o; s.dead = true;
      if (typeof window !== 'undefined' && window.__shotLog && o && !o.boss) { const b = T.find((q) => q.boss); if (b) window.__shotLog.push([o.p.name + '/' + o.cls, w.id, Math.round(Math.hypot(s.x - b.x, s.y - b.y + 20 * b.scale))]); }   // nur für Tests
      switch (w.k) {
        case 'cluster': { explode(s.x, s.y, w, o, { direct }); for (let k = 1; k <= w.steps; k++) for (const dir of [-1, 1]) { const px = clamp(s.x + dir * k * w.gap, 10, TW - 10); fxLater(() => explode(px, gAt(px) - 4, { ...w, r: w.r - k * 2 }, o), 170 * k); } break; }   // Dominoknall: läuft links und rechts über den Boden
        case 'airstrike': {
          shotHits = new Map(); const dir = o ? Math.sign(s.x - o.x) || 1 : 1, tx = s.x; let top = TH; for (let i = Math.max(0, tx - 520); i < Math.min(TW, tx + 520); i += 8) top = Math.min(top, gAt(i));
          planes.push({ x: tx - dir * 940, y: Math.max(70, top - 230), dir, tx, o, sp: 560, ang: 0, drop: tx - dir * 440, flag: false, turn: 0, done: false });
          booms.push({ x: s.x, y: s.y, r: 18, t: 0, c: '#e0483e' }); pop(s.x, s.y - 50, 'Luftangriff angefordert!', '#e0483e'); msg = 'LUFTANGRIFF!'; msgT = 1.6;
          break;
        }
        case 'vulkan': {   // Mini-Vulkan: Kegel wächst aus dem Boden, Krater oben = Lava-Quelle mit begrenzter Menge, spuckt Lavabrocken
          explode(s.x, s.y, w, o, { direct });
          const bx = clamp(s.x, 70, TW - 70), bi = clamp(Math.round(bx), 0, TW - 1), RV = 66, HV = 56, CR = 13;
          const inCave = hasCave(bi) && s.y > cTop[bi] + 2 && s.y < cBot[bi] + 8, hb = inCave ? cBot[bi] : floorAt(bx, s.y - 6);
          const prof = (dx) => { const u = Math.abs(dx) / RV; if (u >= 1) return 0; let hh = HV * Math.pow(1 - u, 1.15) + 3 * Math.sin(dx * 0.31); if (Math.abs(dx) < CR) hh -= 13 * (1 - Math.abs(dx) / CR); return Math.max(0, hh); };
          for (let i = Math.max(0, Math.floor(bx - RV)); i < Math.min(TW, Math.ceil(bx + RV)); i++) {
            const hh = prof(i - bx); if (hh <= 0) continue; const tgt = Math.max(OFF + 50, hb - hh);
            if (hasCave(i) && Math.abs(cBot[i] - hb) < 50) { cBot[i] = Math.min(cBot[i], tgt); if (cBot[i] - cTop[i] < 3) { ground[i] = Math.min(ground[i], cTop[i]); cTop[i] = cBot[i] = 0; airC[i] = 0; } continue; }   // Höhle: Kegel wächst vom Höhlenboden, Decke bleibt
            if (Math.abs(ground[i] - hb) < 80) ground[i] = Math.min(ground[i], tgt);
          }
          const cy = hb - HV + 12, src = { x: bx, y: cy - 2, k: 'lava', r: 15, acc: 0, left: 230 };
          srcs.push(src); volcs.push({ x: bx, y: cy, src, t: 0, o, hb, RV, prof });
          debris(bx, hb - 20, 14, 0.7); liftTanks(); dirty = true; shake = Math.max(shake, 10);
          pop(bx, cy - 60, 'Vulkan!', w.c);
          const CH = { ...W.lavab, k: 'std', r: 9, dmg: 8, lava: 45, n: 0, split: 0, sub: 0 };
          for (let k = 0; k < 6; k++) fxLater(() => { if (over) return; const v = volcs.find((q) => q.src === src); if (!v || v.dead) return; const sp = (R() - 0.5) * 2; shells.push(mk(v.x + sp * 6, v.y - 8, sp * 190 + wind * 6, -330 - R() * 190, CH, o, { sub: true })); for (let j = 0; j < 8; j++) parts.push({ x: v.x + (R() - 0.5) * 12, y: v.y - 6, vx: (R() - 0.5) * 120, vy: -120 - R() * 160, t: 0, life: 0.5 + R() * 0.4, kind: 'spark', c: R() < 0.5 ? '#ffb02e' : '#ff5a14', r: 2 }); smoke(v.x, v.y - 12, 3); }, 500 + k * 700 + R() * 250);
          break;
        }
        case 'raupen': {   // Raupen-Kommando: Transportflieger wirft 5 Raupen ab
          const dir = s.o ? (Math.sign(s.x - s.o.x) || 1) : 1, tx = clamp(s.x, 60, TW - 60); let top = TH;
          for (let i = Math.max(0, tx - 300); i < Math.min(TW, tx + 300); i += 8) top = Math.min(top, gAt(i));
          planes.push({ trans: true, x: tx - dir * 1000, y: Math.max(70, top - 260), dir, tx, o: s.o, sp: 520, n: 0, dropT: 0, done: false, ramp: 0 });
          booms.push({ x: s.x, y: s.y, r: 18, t: 0, c: w.c }); pop(s.x, s.y - 50, 'Wurminfanterie im Anflug!', w.c);
          break;
        }
        case 'air': {
          booms.push({ x: s.x, y: s.y, r: 18, t: 0, c: w.c }); pop(s.x, s.y - 40, w.op ? `${w.name}!` : 'Luftpost!', w.c);
          spawnSubs(s, w.sub, { x: (f) => s.x + f * (w.wide || 230) - wind * 20, y: () => -40, vx: () => wind * 30, vy: () => 60, wait: (k) => 0.5 + k * 0.16 });
          break;
        }
        case 'bolt': lightning(s.x, o, w); waterShock(s.x, o, w); break;
        case 'tele': { if (o && !o.dead) { sparkle(o.x, o.y - 20, '#a46bff'); o.x = clamp(s.x, 30, TW - 30); o.fallFrom = null; o.vy = 0; { const up = (s.vy < 0 || solidAt(o.x, s.y - 5)) && !solidAt(o.x, s.y + 8); if (up) { const fl = floorAt(o.x, s.y + 10); o.y = Math.min(fl, s.y + 30 * o.scale); o.teleFall = true; } else o.y = floorAt(o.x, s.y - 6); }   /* Einschlag an einer Decke (Höhle von unten): Panzer erscheint darunter und fällt runter, statt oben auf der Oberfläche zu landen */ sparkle(o.x, o.y - 20, '#a46bff'); pop(o.x, o.y - 70, 'Hops!', '#a46bff'); } break; }
        case 'erase': {   // Radierer radiert im Zickzack Linie für Linie, Panzer im Weg bekommen Schaden
          const pts = [], rows = w.rows || 4, half = w.r, y0 = s.y - 14;
          for (let k = 0; k < rows; k++) { const y = y0 + k * 22, l = k % 2 ? s.x + half : s.x - half, r2 = k % 2 ? s.x - half : s.x + half; pts.push([l, y], [r2, y + 8]); }
          erasers.push({ pts, k: 0, x: pts[0][0], y: pts[0][1], o, w, hit: new Map(), cd: new Map(), ang: 0 }); break;
        }
        case 'gerase': {   // Riesen-Radierer: radiert alles Gelände oberhalb der Einschlaghöhe glatt, 10 Schaden für alle auf dieser Höhe
          const hy = clamp(Math.min(s.y, gAt(s.x)), OFF + 40, TH - 10);
          booms.push({ x: s.x, y: hy, r: 30, t: 0, c: w.c }); shake = Math.max(shake, 10); pop(s.x, hy - 70, 'Riesen-Radierer!', '#e0577a');
          giants.push({ x: s.x, h: hy, t: 0, l: s.x, r: s.x, o, w, done: false }); break;
        }
        case 'sandstorm': {   // Sandsturm: kleiner Knall, dann weht eine Sandwolke über die Stelle und schüttet echten Sand aus
          explode(s.x, s.y, w, o, { direct }); pop(s.x, s.y - 60, 'Sandsturm!', '#d9a441');
          { const bz = o && o.boss; storms.push({ x: s.x, t: 0, life: bz ? 3.6 : 3, o, w, acc: 0, hit: new Map(), cd: 0, z: bz ? 4 : 2, k: bz ? 16 : 8 }); if (bz) { shake = Math.max(shake, 14); pop(s.x, s.y - 110, 'RIESEN-SANDSTURM!', '#d9a441'); } } break;
        }
        case 'tornado': {   // Sandtornado: wandert zum nächsten Gegner, saugt Sand und Panzer hoch, wirft Sand aus
          booms.push({ x: s.x, y: s.y, r: 40, t: 0, c: w.c }); shake = Math.max(shake, 12);
          twisters.push({ x: s.x, y: floorAt(s.x, s.y - 6), t: 0, life: o && o.boss ? 7 : 4.6, o, w, acc: 0, dig: 0, cd: new Map(), vx: s.vx >= 0 ? 60 : -60, ang: 0 }); break;
        }
        case 'dirt': {
          const sxi = clamp(Math.round(s.x), 0, TW - 1), inTun = hasCave(sxi) && cBot[sxi] < FLOOR - 1 && s.y > cTop[sxi] + 2 && s.y < cBot[sxi] + 8;
          for (let i = Math.max(0, Math.floor(s.x - w.r)); i < Math.min(TW, Math.ceil(s.x + w.r)); i++) {
            const d = Math.sqrt(Math.max(0, w.r * w.r - (i - s.x) ** 2)) * 0.85;
            if (inTun) { if (hasCave(i)) { cBot[i] = (cBot[sxi] - cTop[sxi] > 110 && s.y < cBot[sxi] - 40 ? cBot[i] : Math.min(cBot[i], s.y + 6)) - d;   /* große Höhle: Erde fällt auf den Höhlenboden statt die Höhle bis zur Decke zu füllen */ if (cBot[i] - cTop[i] < 6) cTop[i] = cBot[i] = 0; } continue; }   // im Tunnel: Erde füllt den Tunnel auf
            ground[i] = Math.max(OFF + 60, Math.min(ground[i], s.y + 6) - d);
          }
          debris(s.x, s.y, 12, 0.6); liftTanks(); break;
        }
        case 'wall': {
          const sxi = clamp(Math.round(s.x), 0, TW - 1), inTun = hasCave(sxi) && cBot[sxi] < FLOOR - 1 && s.y > cTop[sxi] + 2 && s.y < cBot[sxi] + 8;
          if (inTun && cBot[sxi] - cTop[sxi] > 110) { const fb = cBot[sxi]; for (let i = Math.max(0, Math.floor(s.x - 22)); i < Math.min(TW, Math.ceil(s.x + 22)); i++) { const u = Math.abs(i - s.x) / 22, hh = 160 * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); if (!hasCave(i)) { if (Math.abs(ground[i] - fb) < 60) ground[i] = Math.max(OFF + 50, Math.min(ground[i], fb - hh)); continue; } cBot[i] = Math.min(cBot[i], fb - hh); if (cBot[i] - cTop[i] < 3) { ground[i] = Math.min(ground[i], cTop[i]); cTop[i] = cBot[i] = 0; airC[i] = 0; } } }   // große Höhle: Mauer wächst vom Höhlenboden hoch (vorher: Höhle weg → Säule von der Decke bis zum Boden)
          else if (inTun) { for (let i = Math.max(0, Math.floor(s.x - 22)); i < Math.min(TW, Math.ceil(s.x + 22)); i++) if (hasCave(i)) cTop[i] = cBot[i] = 0; }   // im Tunnel: Mauer verschließt den Tunnel
          else for (let i = Math.max(0, Math.floor(s.x - 22)); i < Math.min(TW, Math.ceil(s.x + 22)); i++) { const u = Math.abs(i - s.x) / 22, hh = 160 * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3); ground[i] = Math.max(OFF + 50, Math.min(ground[i], gAt(s.x) - hh)); }
          debris(s.x, s.y, 12, 0.6); liftTanks(); break;
        }
        case 'fire': { explode(s.x, s.y, { ...w, dmg: w.id === 'meteor' ? w.dmg : 10 }, o, { direct }); const grp = w.grp || { cap: w.burnCap || 28, hit: new Map() }; for (let k = 0; k < w.drops; k++) flames.push({ x: s.x + (k - w.drops / 2) * 5, y: floorAt(s.x, s.y - 4), life: (2.6 + R()) * (wx === 'rain' || wx === 'thunder' ? 0.55 : 1), o, t: 0, dir: k < w.drops / 2 ? -1 : 1, grp }); break; }
        case 'heal': heal(s.x, s.y, w, o); break;
        case 'turret': placeTurret(s); break;
        case 'angel': { const q = T.filter((q2) => !q2.dead && o && !isFoe(o, q2) && !q2.boss && Math.hypot(q2.x - s.x, q2.y - 12 - s.y) < 90).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]; if (q) { q.angel = 1; sparkle(q.x, q.y - 20, '#f5d76e'); pop(q.x, q.y - 100, 'Schutzengel', '#f5d76e'); } else pop(s.x, s.y - 50, 'Kein Freund da', ink); break; }
        case 'regen': { const fy = floorAt(s.x, s.y - 4); fields.push({ x: s.x, y: fy, r: w.r, o, left: 3 }); booms.push({ x: s.x, y: fy - 10, r: w.r * 0.7, t: 0, heal: true }); pop(s.x, fy - 70, 'Heilfeld (3 Runden)', '#2fbf71'); break; }
        case 'mark': { const q = direct && isFoe(o, direct) ? direct : T.filter((q2) => !q2.dead && o && isFoe(o, q2) && Math.hypot(q2.x - s.x, q2.y - 12 * q2.scale - s.y) < 70 * q2.scale).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]; if (q) { q.marked = 2; pop(q.x, q.y - 110 * Math.max(1, q.scale * 0.6), 'Markiert! +50 % Schaden', '#e0483e'); sparkle(q.x, q.y - 20, '#e0483e'); } else pop(s.x, s.y - 50, 'Daneben', ink); break; }
        case 'bulwark': bulwark(s.x, o, s.y); break;
        case 'pass': {   // Medic wirft dem Engineer eine Heil-Granate zu
          const eng = T.filter((q) => !q.dead && q.cls === 'engineer' && o && !isFoe(o, q) && q !== o && Math.hypot(q.x - s.x, q.y - 12 - s.y) < 110).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
          if (eng) { eng.ammo.mshot = (eng.ammo.mshot || 0) + 1; sparkle(eng.x, eng.y - 20, '#2fbf71'); booms.push({ x: eng.x, y: eng.y - 20, r: 50, t: 0, heal: true }); pop(eng.x, eng.y - 80, 'Heil-Granate gefangen!', '#2fbf71'); }
          else heal(s.x, s.y, w, o);
          break;
        }
        case 'mshot': {   // Engineer schießt die Heil-Granate in seinen Mörser: der feuert 3 Medic-Packs zum entferntesten Mitspieler
          const q = s.tq && s.tq.hp > 0 ? s.tq : null;
          if (!q || Math.hypot(s.x - q.x, s.y - q.y) > 60) { heal(s.x, s.y, { ...MEDPACK, r: 70 }, o); pop(s.x, s.y - 60, q ? 'Mörser verfehlt' : 'Kein Mörser da', ink); break; }
          q.kick = 1; sparkle(q.x, q.y - 16, '#2fbf71'); pop(q.x, q.y - 60, 'Medic-Mörser!', '#2fbf71');
          const mate = T.filter((m) => !m.dead && o && !isFoe(o, m)).sort((a, b) => Math.abs(b.x - q.x) - Math.abs(a.x - q.x))[0];
          if (!mate) break;
          for (let k = 0; k < 3; k++) fxLater(() => { if (q.hp <= 0 || mate.dead) return; const v2 = lob(q.x, q.y - 22, mate.x + (k - 1) * 14, mate.y - 14, 66) || lob(q.x, q.y - 22, mate.x, mate.y - 14, 75); if (!v2) return; q.ang = v2[0] >= 0 ? 66 : 114; q.kick = 1; booms.push({ x: q.x, y: q.y - 20, r: 12, t: 0, muzzle: true, ang: Math.atan2(-v2[1], v2[0]) }); shells.push(mk(q.x, q.y - 22, v2[0], v2[1], MEDPACK, o, { sub: true })); phase = 'fly'; }, 300 + 380 * k);
          break;
        }
        case 'smooth': case 'fortify': {
          booms.push({ x: s.x, y: s.y, r: 30, t: 0, c: w.c }); const a0 = Math.max(0, Math.floor(s.x - w.r)), a1 = Math.min(TW, Math.ceil(s.x + w.r));
          if (w.k === 'smooth') { for (let pass = 0; pass < 4; pass++) { const src = ground.slice(); for (let i = a0; i < a1; i++) { if (hasCave(i)) continue; const f = 1 - Math.abs(i - s.x) / w.r; let m = 0, n = 0; for (let j = i - 44; j <= i + 44; j += 4) { m += src[clamp(j, 0, TW - 1)]; n++; } ground[i] = clamp(src[i] + (m / n - src[i]) * 0.7 * Math.min(1, f * 1.6), OFF + 50, TH - 6); } } if (grainsOn) gWake(a0, a1); liftTanks(); pop(s.x, s.y - 60, 'Geglättet', w.c); }
          else { for (let i = a0; i < a1; i += GC) fortifyCol(i, 14); pop(s.x, s.y - 60, 'Boden aus Stein', w.c); }
          for (let k = 0; k < 18; k++) { const px = s.x + (R() - 0.5) * w.r * 1.6; parts.push({ x: px, y: gAt(px), vx: (R() - 0.5) * 50, vy: -R() * 120, t: 0, life: 0.8, kind: 'chunk', r: 2 + R() * 2, rot: 0, c: w.k === 'smooth' ? map.soil[1] : '#8a8f98' }); }
          break;
        }
        case 'revive': {   // Medic: ausgeschiedenen Mitspieler neben sich zurückholen
          const q = o && T.find((m) => m.dead && !m.boss && !isFoe(o, m) && !m.liqGone);
          if (!q) { pop(o.x, o.y - 80, 'Niemand zum Hochholen', ink); if (o.ammo.revive !== Infinity) o.ammo.revive++; break; }
          let nx = o.x; for (const dd of [70, -70, 120, -120, 170, -170]) { const xx = clamp(o.x + dd, 40, TW - 40); if (dryAt(xx, 30) && T.every((m) => m === q || m.dead || Math.abs(m.x - xx) > 50)) { nx = xx; break; } }
          q.dead = false; q.liq = null; q.sinkK = 0; q.burn = 0; q.poison = 0; q.hp = Math.min(q.hpMax, 50); q.x = nx; q.y = gAt(nx); q.fallFrom = null; q.vy = 0; q.slide = 0;
          booms.push({ x: q.x, y: q.y - 20, r: 80, t: 0, heal: true }); sparkle(q.x, q.y - 20, '#2fbf71'); sparkle(q.x, q.y - 40, '#ffffff'); pop(q.x, q.y - 90, `${q.p.name} ist zurück!`, q.p.color); dirty = true;
          break;
        }
        case 'shieldz': {   // Schildwolke: Team im Umkreis bekommt einen 45er-Schild
          booms.push({ x: s.x, y: s.y, r: w.r, t: 0, heal: true }); let n = 0;
          for (const t of T) { if (t.dead || (o && isFoe(o, t))) continue; if (Math.hypot(t.x - s.x, t.y - 12 - s.y) < w.r + 20) { t.shield = Math.max(t.shield, 45); pop(t.x, t.y - 70, 'Schild 45', '#4f7cff'); sparkle(t.x, t.y - 20, '#4f7cff'); n++; } }
          if (!n) pop(s.x, s.y - 50, 'Keiner im Kreis', ink); dirty = true; break;
        }
        case 'quake': {
          booms.push({ x: s.x, y: s.y, r: 40, t: 0, c: w.c }); shake = 24; carve(s.x, s.y, 26); if (grainsOn) gWake(s.x - w.r, s.x + w.r);
          { const a0 = Math.max(0, Math.floor(s.x - w.r)), a1 = Math.min(TW, Math.ceil(s.x + w.r)); for (let pass = 0; pass < 3; pass++) { const src = ground.slice(); for (let i = a0; i < a1; i++) { const f = 1 - Math.abs(i - s.x) / w.r; let m = 0, n = 0; for (let j = i - 40; j <= i + 40; j += 4) { m += src[clamp(j, 0, TW - 1)]; n++; } ground[i] = clamp(src[i] + (m / n - src[i]) * 0.55 * f + 3 * f, OFF + 50, TH - 6); } } liftTanks(); }
          { const a0 = Math.max(0, Math.floor(s.x - w.r)), a1 = Math.min(TW, Math.ceil(s.x + w.r)); for (let i = a0; i < a1; i++) { dmgC[i] = 1; if (hasCave(i) && cTop[i] - ground[i] < 4) { ground[i] = Math.max(ground[i], cBot[i]); cTop[i] = cBot[i] = 0; airC[i] = 0; } } spkDirty = true; }   // Beben: hauchdünne Decken über Höhlen brechen ein (keine 1-Pixel-Striche)
          for (const t of T) { if (t.dead) continue; const d = Math.abs(t.x - s.x); if (d < w.r) dealDamage(t, w.dmg * (1 - d / w.r) + 4, o, w); }
          for (let k = 0; k < 30; k++) { const px = s.x + (R() - 0.5) * w.r * 2; parts.push({ x: px, y: gAt(px), vx: (R() - 0.5) * 60, vy: -R() * 200, t: 0, life: 1, kind: 'chunk', r: 2 + R() * 3, rot: 0, c: map.soil[1] }); }
          break;
        }
        case 'push': {
          explode(s.x, s.y, w, o, { direct });
          for (const t of T) { if (t.dead) continue; const d = Math.hypot(t.x - s.x, t.y - 12 - s.y); if (d < w.r + 40) { const dir = Math.sign(t.x - s.x) || (R() < 0.5 ? -1 : 1); t.slide = dir * (1 - d / (w.r + 40)) * 420; } }
          break;
        }
        case 'drill': s.dead = false; s.mode = 'drill'; s.depth = 0; break;
        case 'buster': { s.dead = false; s.mode = 'buster'; s.pen = 0; s.solid = 0; const L = Math.hypot(s.vx, s.vy) || 1; let dx = s.vx / L, dy = s.vy / L; if (dy < 0.35) { dy = 0.35; const k = Math.sqrt(1 - dy * dy); dx = Math.sign(dx || 1) * k; } s.bdx = dx; s.bdy = dy; shake = Math.max(shake, 6); s.cov = T.filter((t) => !t.dead && o && isFoe(o, t) && Math.abs(t.x - s.x) < 90 && (inCave(t) || solidAt(t.x, t.y - 34 * t.scale) || solidAt(t.x, t.y - 50 * t.scale))); /* wer sitzt beim Einschlag unter einem Dach? */ pop(s.x, s.y - 40, 'Bohrt sich rein …', w.c); break; }
        case 'mole': { s.dead = false; s.mode = 'mole'; s.dist = 0; s.dir = s.vx >= 0 ? 1 : -1; const fy = floorAt(s.x, s.y - 4); s.bur = 0; s.by0 = fy - 6; s.by1 = fy + 36; s.y = s.by0; s.trail = []; pop(s.x, fy - 50, 'Buddel!', w.c); break; }   // landet, gräbt sich ein
        case 'saw': s.dead = false; s.mode = 'saw'; s.dist = 0; s.dir = s.vx >= 0 ? 1 : -1; s.hit = new Set(); break;
        case 'roll': s.dead = false; s.mode = 'roll'; s.rt = 0; s.dir = s.vx >= 0 ? 1 : -1; s.sp = clamp(Math.abs(s.vx), 90, 260); s.y = floorAt(s.x, s.y - 4) - 6; break;
        case 'magnet': if (direct) { explode(s.x, s.y, w, o, { direct }); pullTanks(s.x, s.y, 190, 300); break; } s.dead = false; s.mode = 'mag'; s.mt = 0; s.y = Math.min(s.y, floorAt(s.x, s.y - 4)) - 4; pop(s.x, s.y - 50, 'Magnet!', w.c); break;
        case 'shot': explode(s.x, s.y, { ...w, dmg: w.dmg * clamp(1.45 - s.age * 1.3, 0.3, 1.45) }, o, { direct }); break;
        case 'hole': {
          booms.push({ x: s.x, y: s.y, r: w.r * 1.3, t: 0, ring: true }); carve(s.x, s.y + 30, w.r * 0.9);
          pullTanks(s.x, s.y, 280, 520); explode(s.x, s.y, w, o, { direct });
          for (let k = 0; k < 40; k++) { const a = R() * Math.PI * 2, d = 60 + R() * 140; parts.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, vx: -Math.cos(a) * 260, vy: -Math.sin(a) * 260, t: 0, life: 0.45, kind: 'spark', c: '#a46bff', r: 2 }); }
          break;
        }
        case 'chain': {
          lightning(s.x, o, w, floorAt(s.x, s.y - 4)); let k = 1;
          for (const t of T) if (!t.dead && o && isFoe(o, t)) { const tt = t; fxLater(() => { if (!tt.dead) { lightning(tt.x, o, w, tt.y); pop(tt.x, tt.y - 60, 'Zack!', '#e0a106'); } }, 220 * k++); }
          break;
        }
        case 'dragon': {
          explode(s.x, s.y, { ...w, dmg: 14 }, o, { direct }); let k = 0;
          for (const t of T) if (!t.dead && o && isFoe(o, t)) { const tt = t; fxLater(() => { if (tt.dead) return; explode(tt.x, tt.y - 10, w, o, { noCarve: true }); for (let j = 0; j < 8; j++) flames.push({ x: tt.x + (j - 4) * 7, y: gAt(tt.x), life: 2.2 + R(), o, w, t: 0, dir: j < 4 ? -1 : 1 }); for (let j = 0; j < 26; j++) parts.push({ x: tt.x + (R() - 0.5) * 30, y: tt.y - R() * 140, vx: (R() - 0.5) * 60, vy: -80 - R() * 120, t: 0, life: 0.7, kind: 'spark', c: j % 2 ? '#ff7a1a' : '#ffd166', r: 3 }); }, 300 * k++); }
          break;
        }
        case 'rift': {
          shake = 26; booms.push({ x: s.x, y: s.y, r: 40, t: 0, c: w.c });
          for (let i = Math.max(0, Math.floor(s.x - w.r)); i < Math.min(TW, Math.ceil(s.x + w.r)); i++) { const u = Math.abs(i - s.x) / w.r, dep = 150 * (1 - u * u) * (0.94 + 0.06 * Math.sin(i / 23)); ground[i] = clamp(ground[i] + dep, OFF + 50, TH - 8); dmgC[i] = 1; if (hasCave(i) && ground[i] > cTop[i] - ROOF) { ground[i] = Math.max(ground[i], cBot[i]); cTop[i] = cBot[i] = 0; airC[i] = 0; } } spkDirty = true; {   // Spalte reißt die Decke einer Höhle darunter ganz auf (keine hauchdünnen Decken)
          }
          if (grainsOn) gWake(s.x - w.r - 20, s.x + w.r + 20);   // Sand darüber rutscht in die Spalte
          for (const t of T) if (!t.dead && Math.abs(t.x - s.x) < w.r) dealDamage(t, w.dmg, o, w);
          for (let k = 0; k < 40; k++) { const px = s.x + (R() - 0.5) * w.r * 2; parts.push({ x: px, y: gAt(px), vx: (R() - 0.5) * 80, vy: -R() * 260, t: 0, life: 1.1, kind: 'chunk', r: 2 + R() * 4, rot: 0, c: map.soil[1] }); }
          break;
        }
        case 'swarm': {
          booms.push({ x: s.x, y: s.y, r: 20, t: 0, c: w.c }); pop(s.x, s.y - 40, 'Raketenschwarm!', w.c); let k = 0;
          for (const t of T) if (!t.dead && o && isFoe(o, t)) shells.push(mk(t.x + (R() - 0.5) * 120, -30, (R() - 0.5) * 40, 120, { ...W.seek, r: w.r, dmg: w.dmg, op: true, c: w.c }, o, { sub: true, wait: 0.3 + k++ * 0.25 }));
          break;
        }
        case 'orbital': {
          const gy = gAt(s.x); beams.push({ x0: s.x, y0: -20, x1: s.x, y1: gy, t: 0, c: w.c, wide: 1 }); flash = 0.9; shake = 22;
          carve(s.x, gy, w.r * 0.8); explode(s.x, gy, w, o, { noCarve: true }); break;
        }
        case 'healall': {
          let n = 0;
          for (const t of T) if (!t.dead && o && !isFoe(o, t)) { const add = Math.min(t.hpMax - t.hp, Math.round(-w.dmg * HEALK)); if (add > 0) { t.hp += add; pop(t.x, t.y - 70, `+${add}`, '#2f9e5b'); } t.shield = Math.max(t.shield, 15); sparkle(t.x, t.y - 20, '#2fbf71'); booms.push({ x: t.x, y: t.y - 20, r: 70, t: 0, heal: true }); n++; }
          for (let k = 0; k < 60; k++) parts.push({ x: R() * TW, y: -10 - R() * 200, vx: 0, vy: 200 + R() * 100, t: 0, life: 1.6, kind: 'drop', c: '#5fd38d', r: 2.2 });
          dirty = true; break;
        }
        case 'tree': {
          const tx = clamp(s.x, 30, TW - 30); trees.push({ x: tx, o, left: 3, grow: 0 }); pop(tx, gAt(tx) - 60, 'Lebensbaum!', '#2f9e5b');
          treeHeal(trees[trees.length - 1], -w.dmg); break;
        }
        case 'keg': { const ky = floorAt(s.x, s.y - 4); barrels.push({ x: clamp(s.x, 14, TW - 14), y: ky }); pop(s.x, ky - 50, 'Knallfass steht!', '#e0483e'); debris(s.x, ky, 4, 0.4); break; }
        case 'mine': { const my = floorAt(s.x, s.y - 4); mines.push({ x: s.x, y: my, o, armed: false }); pop(s.x, my - 40, 'Mine liegt', ink); break; }
        default: explode(s.x, s.y, w, o, { direct });
      }
    }
    function pullTanks(cx, cy, rad, power) { for (const t of T) { if (t.dead) continue; const d = Math.abs(t.x - cx); if (d < rad && d > 6) t.slide = -Math.sign(t.x - cx) * Math.min(power * (1 - d / rad) + 80, d * 3.2); } }
    function waterShock(px, o, w) {
      const inWater = (q) => poolDepth(q.x) > 2 || q.y > waterY - 2;
      if (!(poolDepth(px) > 1 || gAt(px) > waterY - 2)) return;
      for (const t of T) if (!t.dead && inWater(t)) { dealDamage(t, 20, o, w); pop(t.x, t.y - 60, 'Strom!', '#e0a106'); for (let k = 0; k < 10; k++) parts.push({ x: t.x + (R() - 0.5) * 40, y: t.y - 10, vx: (R() - 0.5) * 300, vy: -R() * 200, t: 0, life: 0.3, kind: 'spark', c: '#ffe27a', r: 2 }); }
    }
    function addWater(px, amount, py = null) { const n = Math.round(amount * 4 / (GC * GC) * 1.4); const y0 = py ?? gAt(px) - 8; for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 14; if (!wpAdd(px + Math.cos(a) * rr, y0 - Math.abs(Math.sin(a) * rr), (Math.random() - 0.5) * 2.2, -0.6 - Math.random() * 1.6) && py == null) placeWater(px + (R() - 0.5) * 30); } }
    // Lava ausschütten (Lavabrocken): Zellen oben auf die Spalten legen, fließt dann langsam
    function addLava(px, amount, py = null) {
      const n = Math.round(amount * 4 / (GC * GC) * 1.4);
      if (py != null) {   // am Einschlagort: freie Zellen rund um den Punkt füllen (wächst, bis genug Lava da ist) → auch in Höhlen richtig
        const cx0 = Math.floor(px / GC), cy0 = Math.floor(py / GC); let placed = 0;
        for (let rad = 1; rad <= 12 && placed < n; rad++) for (let oy = -rad; oy <= rad && placed < n; oy++) for (let ox = -rad; ox <= rad && placed < n; ox++) {
          if (ox * ox + oy * oy > rad * rad) continue; const gx = cx0 + ox, gy = cy0 + oy; if (gx < 1 || gx >= GW - 1 || gy < 0 || gy >= GH) continue;
          const id = gy * GW + gx; if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue;
          G[id] = LAV; GV[id] = 0; placed++; gMark(gx, gy); gTopCol(gx); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
        }
        lavaOn = true; grainsOn = true; return;
      }
      for (let k = 0; k < n; k++) {
        const gx = clamp(Math.floor((px + (R() - 0.5) * 30) / GC), 1, GW - 2), cx = gx * GC + 1.5, top = Math.min(gAt(cx), wTop[gx] < GH ? wTop[gx] * GC : Infinity);
        if (top >= TH) continue; const gy = Math.floor(top / GC) - 1; if (gy < 0 || G[gy * GW + gx]) continue;
        G[gy * GW + gx] = LAV; if (gy < wTop[gx]) wTop[gx] = gy; gMark(gx, gy); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
      }
      lavaOn = true; grainsOn = true;
    }
    // Lava über der Lavalinie (aus Waffen/Cheats) erkaltet nach und nach von oben zu Stein
    let coolT = 0;
    // Wasser, das auf Lava liegt (auch ruhig): Lava wird sofort Stein, das Wasser verdampft
    let contT = 0;
    function lavaContact(dt) {
      if ((contT += dt) < 0.15) return; contT = 0;
      for (let k = GW; k < G.length - GW; k++) {
        if (G[k] !== LAV) continue; const gx = k % GW;
        if (G[k - GW] === PLANT) plantBreak(k - GW, 0.3); else if (gx > 0 && G[k - 1] === PLANT) plantBreak(k - 1, 0.3); else if (gx < GW - 1 && G[k + 1] === PLANT) plantBreak(k + 1, 0.3);   // Lava verbrennt Pflanzen
        if (k + 2 * GW < G.length && G[k + GW] === STONE && GV[k + GW] === 1 && G[k + 2 * GW] === LAV && Math.random() < 0.3) { G[k + GW] = LAV; GV[k + GW] = 0; gMark(gx, ((k / GW) | 0) + 1); gWakeCol(gx); }   // überflossene Kruste schmilzt wieder
        const w = G[k - GW] === WAT ? k - GW : gx > 0 && G[k - 1] === WAT ? k - 1 : gx < GW - 1 && G[k + 1] === WAT ? k + 1 : G[k + GW] === WAT ? k + GW : -1;
        if (w < 0) continue;
        G[k] = STONE; GV[k] = 1; G[w] = 0; GV[w] = 0; gMark(gx, (k / GW) | 0); gMark(w % GW, (w / GW) | 0); gWakeCol(gx); gTopCol(gx); gTopCol(w % GW);
        if (Math.random() < 0.3) parts.push({ x: gx * GC + 1.5, y: ((k / GW) | 0) * GC - 2, vx: (Math.random() - 0.5) * 20, vy: -50 - Math.random() * 40, t: 0, life: 1.1, kind: 'steam', r: 3 + Math.random() * 3 });
      }
    }
    function lavaCool(dt) {
      if ((coolT += dt) < 1) return; coolT = 0;
      const lim = Math.floor((lavaY - GC) / GC);
      const turn = [];   // erkaltet von oben: nur Zellen an der Oberfläche (darüber Luft oder schon Stein) werden zu Stein → Kruste statt Löcher
      for (let k = GW; k < G.length; k++) { if (G[k] !== LAV) continue; const gy = (k / GW) | 0; if (gy >= lim) continue; const up = G[k - GW]; if ((up === 0 || up === STONE) && Math.random() < 0.03) turn.push(k); /* erkaltet langsam: Lava bleibt ~4× länger flüssig */ }
      for (const k of turn) { G[k] = STONE; GV[k] = 1; gMark(k % GW, (k / GW) | 0); gWakeCol(k % GW); }
    }
    // eine Wasserzelle oben auf die Spalte legen (Regen, Schmelzwasser, Wolkenbruch)
    function placeWater(px) {
      const gx = clamp(Math.floor(px / GC), 1, GW - 2), cx = gx * GC + 1.5, top = Math.min(gAt(cx), wTop[gx] < GH ? wTop[gx] * GC : Infinity);
      if (top >= hazardY() - 2 || top >= TH) return; const gy = Math.floor(top / GC) - 1; if (gy < 0 || G[gy * GW + gx]) return;
      G[gy * GW + gx] = WAT; grainsOn = true; if (gy < wTop[gx]) wTop[gx] = gy; gMark(gx, gy); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
    }
    // Sand direkt aufs Gelände legen (Sandsturm: viel Sand, ohne die Flug-Körner-Grenze)
    function placeSand(px) {
      const gx = clamp(Math.floor(px / GC), 1, GW - 2), cx = gx * GC + 1.5, top = Math.min(gAt(cx), wTop[gx] < GH ? wTop[gx] * GC : Infinity);
      if (top >= TH) return; const gy = Math.floor(top / GC) - 1; if (gy < 1 || G[gy * GW + gx]) return;
      G[gy * GW + gx] = 1 + ((Math.random() * 4) | 0); grainsOn = true; gMark(gx, gy); gTopCol(gx); gWakeCol(gx); gAct[Math.floor(gx / CHK)] = 3;
    }
    function treeHeal(tr, amt) {
      for (const t of T) if (!t.dead && tr.o && !isFoe(tr.o, t) && Math.abs(t.x - tr.x) < W.tree.r) { const add = Math.min(t.hpMax - t.hp, amt); if (add > 0) { t.hp += add; dirty = true; pop(t.x, t.y - 70, `+${add}`, '#2f9e5b'); sparkle(t.x, t.y - 20, '#2fbf71'); } }
    }
    // Boden einer Spalte oben zu Stein machen (dep Pixel tief)
    function fortifyCol(i, dep) {
      const gx = clamp(Math.floor(i / GC), 0, GW - 1), top = Math.floor(Math.min(ground[i], gTop[gx] * GC) / GC);
      grainsOn = true;
      for (let gy = Math.max(0, top); gy < Math.min(GH, top + Math.ceil(dep / GC)); gy++) { const id = gy * GW + gx; if (G[id] === WAT) continue; if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) { G[id] = STONE; GV[id] = 0; gMark(gx, gy); } }
      gTopCol(gx);
    }
    // ---------- Mörser des Engineers ----------
    const RPG = { id: 'rpg', name: 'Zwergen-Rakete', k: 'std', r: 30, dmg: 11, nowind: true, c: '#e0483e', g: 'rocket' };
    const MORTAR = { id: 'mortarshot', name: 'Mörser', k: 'std', r: 34, dmg: 16, nowind: true, c: '#5b6475', g: 'ball' };
    const MEDPACK = { id: 'medpack', name: 'Medic-Pack', k: 'heal', team: true, r: 80, dmg: -25, c: '#2fbf71', g: 'cross' };
    // Wurfbahn mit festem Winkel (Grad) von (x0,y0) nach (x1,y1): Geschwindigkeit [vx, vy] oder null
    function lob(x0, y0, x1, y1, deg) {
      const dx = x1 - x0, dy = y0 - y1, th = deg * Math.PI / 180, c0 = Math.cos(th), den = 2 * c0 * c0 * (Math.abs(dx) * Math.tan(th) - dy);
      if (den <= 0) return null; const v = Math.sqrt(grav * dx * dx / den), dir = Math.sign(dx) || 1; return [dir * c0 * v, -Math.sin(th) * v];
    }
    // Assassine: hinter dem nächsten Gegner auftauchen und zustechen
    function shadowStrike(t, w) {
      const q = T.filter((o) => !o.dead && isFoe(t, o) && Math.abs(o.x - t.x) < w.reach).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0];
      if (!q) { pop(t.x, t.y - 90, 'Kein Gegner in Reichweite', ink); return; }
      const from = Math.sign(t.x - q.x) || 1, off = 34 * q.scale + 22; let nx = clamp(q.x - from * off, 30, TW - 30);
      if (!dryAt(nx, 10)) nx = clamp(q.x + from * off, 30, TW - 30);
      for (let k = 0; k < 16; k++) parts.push({ x: t.x + (R() - 0.5) * 40, y: t.y - 10 - R() * 30, vx: (R() - 0.5) * 40, vy: -20 - R() * 30, t: 0, life: 0.8, kind: 'smoke', r: 5 + R() * 6 });
      beams.push({ x0: t.x, y0: t.y - 16, x1: nx, y1: gAt(nx) - 16, t: 0.25, c: '#6b4fd6' });
      t.x = nx; t.y = trackAt(t); t.fallFrom = null; t.vy = 0; t.slide = 0;
      const face = q.x > t.x ? 0.15 : Math.PI - 0.15; t.ang = face * 180 / Math.PI;
      stab(t, face, { ...w, reach: 150 }); pop(t.x, t.y - 110, 'Schattenstoß!', '#6b4fd6');
    }
    // Zwerg: Steinmauer an der Einschlagstelle hochmauern
    function bulwark(cx, o, cy = null) {   // cy: Einschlaghöhe (in Höhlen am Höhlenboden mauern, nicht oben auf der Oberfläche)
      grainsOn = true; const gx0 = Math.floor((cx - 15) / GC), gx1 = Math.floor((cx + 15) / GC);
      for (let gx = Math.max(0, gx0); gx <= Math.min(GW - 1, gx1); gx++) {
        const px = gx * GC + 1.5; if (T.some((q) => !q.dead && Math.abs(px - q.x) < 28 * q.scale)) continue;
        const top = Math.floor(Math.min(cy == null ? gAt(px) : floorAt(px, cy - 6), TH) / GC), hgt = 22 - Math.round(Math.abs(gx - (gx0 + gx1) / 2) * 0.6);
        for (let gy = top - hgt; gy < top + 3; gy++) { if (gy < 0 || gy >= GH) continue; const id = gy * GW + gx; if (G[id] === WAT) continue; G[id] = STONE; GV[id] = 0; gMark(gx, gy); }
        gTopCol(gx);
      }
      { const by = cy == null ? gAt(cx) : floorAt(cx, cy - 6); liftTanks(); debris(cx, by, 10, 0.6); pop(cx, by - 90, 'Bollwerk!', '#8a8f98'); }
    }
    function placeTurret(s) {
      const o = s.o; if (!o) return;
      if (turrets.filter((q) => q.o === o && !q.dw).length >= (fk ? 5 : 3)) { pop(s.x, s.y - 60, fk ? 'Höchstens 5 Mörser' : 'Höchstens 3 Mörser', ink); if (o.ammo.mortar !== Infinity) o.ammo.mortar++; return; }
      const x0 = clamp(s.x, 20, TW - 20), y0 = floorAt(x0, s.y - 4);
      if (y0 > hazardY() - 4) { pop(x0, y0 - 60, 'Nicht ins Wasser', ink); if (o.ammo.mortar !== Infinity) o.ammo.mortar++; return; }
      turrets.push({ x: x0, y: y0, o, hp: 40, ang: o.x < x0 ? 60 : 120, kick: 0 }); debris(x0, y0, 8, 0.5); pop(x0, y0 - 60, 'Mörser steht!', o.p.color);
    }
    function fireTurrets(t) {
      let k = 0; const reps = t.turbo ? 2 : 1; t.turbo = 0;
      for (let rep = 0; rep < reps; rep++) for (const q of turrets) {
        if (q.o !== t || q.hp <= 0) continue;
        const foe = T.filter((f) => !f.dead && !f.off && isFoe(t, f)).sort((a, b) => Math.abs(a.x - q.x) - Math.abs(b.x - q.x))[0]; if (!foe) continue;
        if (q.dw && rep === 0 && Math.abs(foe.x - q.x) > 240) { const nx = clamp(q.x + Math.sign(foe.x - q.x) * (30 + R() * 25), 20, TW - 20); if (dryAt(nx, 6)) { q.x = nx; q.y = floorAt(nx, q.y - 40); q.face = Math.sign(foe.x - q.x) || 1; } }   // Zwerge laufen ein Stück vor
        const dx = foe.x - q.x, dy = (q.y - 16) - (foe.y - 12 * foe.scale), th = (q.dw ? 38 + R() * 8 : 62) * Math.PI / 180, c0 = Math.cos(th), den = 2 * c0 * c0 * (Math.abs(dx) * Math.tan(th) - dy);
        if (den <= 0) continue;
        const v = Math.sqrt(grav * dx * dx / den) * (0.97 + R() * 0.06), dir = Math.sign(dx) || 1;
        q.ang = dir > 0 ? th * 180 / Math.PI : 180 - th * 180 / Math.PI; q.face = dir;
        const qq = q; fxLater(() => { if (qq.hp <= 0) return; qq.kick = 1; booms.push({ x: qq.x + dir * 8, y: qq.y - 20, r: 12, t: 0, muzzle: true, ang: th }); shells.push(mk(qq.x + dir * 8, qq.y - 22, dir * c0 * v, -Math.sin(th) * v, qq.dw ? RPG : MORTAR, t, { sub: true })); phase = 'fly'; }, 250 + 450 * k++);
      }
      if (k) pop(t.x, t.y - 110, turrets.some((q) => q.o === t && q.dw) ? (k > 1 ? `${k} Zwerge feuern!` : 'Zwerg feuert!') : k > 1 ? `${k} Mörser feuern!` : 'Mörser feuert!', t.p.color);
      return k;
    }
    function turretStep() {
      for (const q of turrets) { if (q.hp <= 0) continue; if (q.dw && q.o.dead) { const nt = T.find((o2) => !o2.dead && !o2.castle && !o2.off && o2.team === q.o.team); if (nt) q.o = nt; } const f = floorAt(q.x, q.y - 4); if (f > q.y) q.y = Math.min(f, q.y + 6); if (q.y > hazardY() + 4) { q.hp = 0; pop(q.x, q.y - 40, 'Mörser versunken', ink); } q.kick = Math.max(0, q.kick - 0.06); }
      turrets = turrets.filter((q) => q.hp > 0);
    }
    // Fußsoldat: Pixel-Zwerg mit Raketenrohr, Mütze in Teamfarbe
    function drawDwarfTroop(q) {
      const P = 4, f = q.face || 1, col = q.o.p.color, X0 = Math.round(q.x), Y0 = Math.round(q.y);
      const px = (cx, cy, c, w = 1, hh = 1) => { x.fillStyle = c; x.fillRect(X0 + (f > 0 ? cx : -cx - w) * P, Y0 - cy * P, w * P, hh * P); };
      px(-2, 2, '#3a2a1e', 2, 2); px(1, 2, '#3a2a1e', 2, 2);   // Stiefel
      px(-2, 6, '#6b4a2e', 5, 4);   // Körper
      px(-1, 8, '#f1c9a5', 3, 2);   // Gesicht
      px(-2, 6, '#e8e2d6', 4, 2);   // Bart
      px(-2, 10, col, 5, 2); px(-1, 12, col, 3, 1); px(0, 13, col, 1, 1);   // Mütze
      px(1, 8, '#1d1d1d', 1, 1);   // Auge
      x.save(); x.translate(X0, Y0 - 7 * P); x.rotate(-(q.ang || (f > 0 ? 40 : 140)) * Math.PI / 180);
      x.fillStyle = '#3d4a2e'; x.fillRect(-4 - q.kick * 3, -3, 20, 6); x.fillStyle = '#e0483e'; x.fillRect(14 - q.kick * 3, -3, 3, 6); x.restore();
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(X0 - 10, Y0 - 64, 20, 3); x.fillStyle = q.hp > q.hp0 * 0.5 ? '#3f9d58' : '#e0483e'; x.fillRect(X0 - 10, Y0 - 64, 20 * Math.max(0, q.hp) / q.hp0, 3);
    }
    function spawnSquads() {
      for (const sq of cfg.squads || []) {
        const lead = T.find((t) => t.team === sq.team && !t.castle && !t.off && !t.dead); if (!lead) continue;
        for (let k = 0; k < (sq.n | 0); k++) {
          let xx = lead.x; for (let s2 = 0; s2 < 30; s2++) { xx = clamp(lead.x + (k % 2 ? 1 : -1) * (45 + 26 * (k >> 1)) + (R() - 0.5) * 14 * s2, 20, TW - 20); if (dryAt(xx, 6) && !T.some((o) => !o.off && Math.abs(o.x - xx) < 26)) break; }
          turrets.push({ x: xx, y: floorAt(xx, 0), o: lead, hp: 18, hp0: 18, ang: 40, kick: 0, dw: true, face: lead.x < TW / 2 ? 1 : -1 });
        }
      }
    }
    function drawTurrets() {
      for (const q of turrets) {
        if (q.dw) { drawDwarfTroop(q); continue; }
        x.save(); x.translate(q.x, q.y); const col = q.o.p.color;
        x.fillStyle = '#4a4f5a'; x.fillRect(-14, -9, 28, 9); x.fillStyle = '#6b717c'; x.fillRect(-12, -8, 24, 3);
        x.fillStyle = col; x.fillRect(-14, -4, 28, 3);
        x.save(); x.translate(0, -10); x.rotate(-q.ang * Math.PI / 180); x.fillStyle = '#3a3f4b'; x.fillRect(-2 - q.kick * 3, -4, 18, 8); x.fillStyle = '#7a808c'; x.fillRect(-2 - q.kick * 3, -4, 18, 2); x.restore();
        x.fillStyle = '#2a2f3a'; x.beginPath(); x.arc(0, -10, 6, 0, Math.PI * 2); x.fill();
        x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(-12, -18 - 8, 24, 4); x.fillStyle = q.hp > 20 ? '#3f9d58' : '#e0483e'; x.fillRect(-12, -26, 24 * q.hp / 40, 4);
        x.restore();
      }
    }
    // Panzer dürfen nicht ineinander stecken (vor allem nicht im Riesenpanzer): der kleinere wird sanft herausgeschoben
    function separateTanks() {
      if (ctf && phase === 'aim') return;   // Flaggen-Klau: Panzer fahren aneinander vorbei (sonst Stau in der Mitte)
      for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) {
        const p = T[a], q = T[b]; if (p.dead || q.dead || p.fallFrom != null || q.fallFrom != null) continue;
        const need = 26 * (p.scale + q.scale), dx = q.x - p.x; if (Math.abs(dx) >= need || Math.abs(q.y - p.y) > 40 * Math.max(p.scale, q.scale)) continue;
        const mv = p.scale > q.scale || p.boss ? q : q.scale > p.scale || q.boss ? p : (a + b + turnsDone) % 2 ? q : p, other = mv === q ? p : q;
        let dir = Math.sign(mv.x - other.x) || (mv.x < TW / 2 ? 1 : -1);
        const step = Math.min(6, need - Math.abs(dx) + 0.5);
        let nx = clamp(mv.x + dir * step, 30, TW - 30);
        if (!dryAt(nx, 10) || nx === mv.x) { dir = -dir; nx = clamp(other.x + dir * (need + 1), 30, TW - 30); }
        mv.x = nx; const g = trackAt(mv); if (mv.y > g || g - mv.y < 30) mv.y = g; else { mv.fallFrom = mv.y; mv.vy = 0; }
      }
    }
    function liftTanks() { if (grainsOn) gWake(0, TW); T.forEach((t) => { const g = trackAt(t); if (t.y > g) t.y = g; }); crates.forEach((c) => { if (!c.fall) c.y = floorAt(c.x, c.y - 3); }); }
    // Schild hält? Dann prallt das Geschoss an der Kuppel ab und fliegt woanders hin
    function ricochet(s, w) {
      if (!(w.dmg > 0) || w.heal || w.team || w.k === 'tele' || w.k === 'stab' || (s.mode && s.mode !== 'fly')) return false;
      for (const t of T) {
        if (t.dead || !(t.shield > 0) || t === s.o || (s.o && !isFoe(s.o, t))) continue;
        const R0 = 46 * t.scale, cx = t.x, cy = t.y - 12 * t.scale, dx = s.x - cx, dy = s.y - cy, dd = Math.hypot(dx, dy);
        if (dd > R0 || s.y > t.y + 4) { if (s.rico === t && dd > R0 + 4) s.rico = null; continue; }
        if (s.rico === t) continue;
        let need = w.dmg * (s.o ? s.o.dmgMul || 1 : 1); need = Math.min(need, (w.op ? OP_MAX : SHOT_MAX) * (w.boss ? 2 : 1));
        if (t.shield < need) { t.shHit = 1; t.shPt = [dx, dy]; continue; }   // Schild zu schwach: Geschoss bricht durch
        t.shield -= Math.round(need); s.rico = t; s.bounced = (s.bounced || 0) + 1;
        const nx = dd > 0.1 ? dx / dd : 0, ny = dd > 0.1 ? dy / dd : -1, dot = s.vx * nx + s.vy * ny;
        let vx = s.vx - 2 * Math.min(0, dot) * nx, vy = s.vy - 2 * Math.min(0, dot) * ny;
        const a = Math.atan2(vy, vx) + (R() - 0.5) * 0.7, sp = Math.max(260, Math.hypot(vx, vy) * 0.8);
        s.vx = Math.cos(a) * sp; s.vy = Math.min(Math.sin(a) * sp, -120);
        s.x = cx + nx * (R0 + 3); s.y = Math.min(cy + ny * (R0 + 3), t.y - 4); s.age = Math.max(s.age, 0.3); s.dive = s.dive === 'go' ? 'free' : s.dive; s.seeking = false;
        t.shHit = 1; t.shPt = [nx * R0, ny * R0];
        for (let k = 0; k < 26; k++) { const b = Math.atan2(ny, nx) + (R() - 0.5) * 2.4, v = 120 + R() * 320; parts.push({ x: s.x, y: s.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v - 40, t: 0, life: 0.5 + R() * 0.4, kind: 'spark', c: k % 3 ? '#bfe6ff' : t.p.color, r: 1.5 + R() * 2 }); }
        booms.push({ x: s.x, y: s.y, r: 18, t: 0, c: '#bfe6ff' });
        flash = Math.max(flash, 0.12); shake = Math.max(shake, 7);
        pop(t.x, t.y - 100 * Math.max(1, t.scale * 0.8), t.shield > 0 ? 'Abgeprallt!' : 'Abgeprallt! Schild weg', '#7fc8ff');
        return true;
      }
      return false;
    }
    const hitTank = (s) => { const m = s.w.pierce ? 12 : 0; return T.find((t) => !t.dead && (t !== s.o || s.age > 0.25) && !(s.w.pierce && s.o && t !== s.o && !isFoe(s.o, t)) && Math.abs(s.x - t.x) < 26 * t.scale + m && s.y > t.y - 32 * t.scale - m && s.y < t.y + 6 + m); };   // Präzisionsgewehr: etwas größere Trefferzone
    function stepShell(s, d) {
      if (s.dead) return;
      if (s.wait > 0) { s.wait -= d; return; }
      if (s.up && s.y < -60) { s.dead = true; return; }   // Schwarm-Rakete fliegt oben aus dem Bild
      s.age += d; const w = s.w;
      if (s.mode === 'roll') {
        s.rt += d; const nx = s.x + s.dir * s.sp * d, fNow = floorAt(s.x, s.y - 2), fNext = floorAt(nx, s.y - 2), up = fNow - fNext;
        const air = s.y + 6 < fNow - 3;   // gerade in der Luft (über eine Kante gerollt)
        if (!air) {
          if (up > 0) s.sp = Math.max(0, s.sp - up * 14); else s.sp = Math.min(520, s.sp + Math.min(-up, 10) * 10);   // bergauf bremst, bergab schneller (mit Höchsttempo)
          s.sp = Math.max(0, s.sp - 40 * d);
          if (up > 0 && up / Math.max(0.01, Math.abs(nx - s.x)) > 2.5) s.sp = 0;
        }
        // Treffer nur, wenn der Panzer auch auf der Höhe der Kugel ist (nicht durch Decken/Hänge hindurch)
        const hitT = T.find((t) => !t.dead && t !== s.o && Math.abs(nx - t.x) < 28 * t.scale && s.y > t.y - 40 * t.scale && s.y < t.y + 14);
        s.x = nx; s.spin = (s.spin || 0) + s.dir * s.sp * d / 8;
        const fl = floorAt(s.x, s.y - 2) - 6;
        if (fl > s.y + 4) { s.vy = Math.min(900, (s.vy || 0) + grav * d); s.y = Math.min(fl, s.y + s.vy * d); }   // über die Kante: richtig runterfallen statt springen
        else { if ((s.vy || 0) > 260) { s.sp = Math.min(520, s.sp + s.vy * 0.15); booms.push({ x: s.x, y: fl + 6, r: 8, t: 0, c: w.c }); } s.vy = 0; s.y = fl; }
        if (!hitT && (s.x < 4 || s.x > TW - 4)) { s.x = s.x < 4 ? TW - 6 : 6; s.y = Math.min(s.y, gAt(s.x) - 2); s.trail = []; }   // rollt durch den Rand
        if (hitT || s.sp < 12 || s.rt > 2.4) { s.dead = true; explode(s.x, s.y, w, s.o, { direct: hitT }); }
        return;
      }
      if (s.mode === 'saw') {   // Kreissäge: sägt am Boden entlang, schneidet sich durch Wände (Tunnel), trifft jeden Panzer auf dem Weg einmal und schleudert ihn weg
        const nx = s.x + s.dir * 300 * d; s.dist += 300 * d; s.spin = (s.spin || 0) + d * 34;
        const wall = gAt(nx + s.dir * 8) < s.y - 12 && solidAt(nx + s.dir * 10, s.y - 2);   // Hang/Wand voraus, höher als das Sägeblatt
        if (wall) { carve(nx + s.dir * 6, s.y, 13); s.cut = 1; shake = Math.max(shake, 3); }   // durchsägen statt hochspringen
        const surf = !wall && Math.abs(s.y + 8 - gAt(s.x)) < 14;   // an der Oberfläche: Rille in den Boden sägen
        if (surf) { for (let i = Math.round(Math.min(s.x, nx)) - 10; i <= Math.round(Math.max(s.x, nx)) + 10; i++) if (i >= 0 && i < TW) ground[i] = Math.min(TH - 6, ground[i] + 0.9); }
        s.x = nx; const fl = floorAt(s.x, s.y - 2) - 8;
        if (fl > s.y + 3) { s.vy = Math.min(700, (s.vy || 0) + grav * d); s.y = Math.min(fl, s.y + s.vy * d); } else { s.vy = 0; s.y = fl; }   // über Kanten fällt sie runter
        const cutting = wall || surf || s.y >= fl - 1;
        if (cutting) for (let k = 0; k < 2; k++) { if (R() < 0.8) parts.push({ x: s.x + s.dir * 6, y: s.y + 8, vx: -s.dir * (80 + R() * 200), vy: -80 - R() * 200, t: 0, life: 0.45, kind: 'spark', c: R() < 0.5 ? '#fff2a8' : '#ffb02e', r: 1.5 }); if (R() < 0.5) parts.push({ x: s.x, y: s.y + 8, vx: -s.dir * (40 + R() * 120), vy: -60 - R() * 120, t: 0, life: 0.7, kind: 'chunk', r: 1.2 + R() * 1.6, rot: R() * 6, c: R() < 0.5 ? map.soil[0] : map.soil[1] }); }   // Funken + Sägestaub
        for (const t of T) if (!t.dead && !s.hit.has(t) && Math.abs(t.x - s.x) < 28 * t.scale && s.y > t.y - 40 * t.scale && s.y < t.y + 16) { s.hit.add(t); dealDamage(t, w.dmg, s.o, w); pop(t.x, t.y - 60, 'Ritsch!', ink); if (!t.boss && !t.castle) { t.slide = s.dir * 220; if (t.fallFrom == null) { t.fallFrom = t.y - 2; t.y -= 2; t.vy = -160; } } for (let k = 0; k < 10; k++) parts.push({ x: t.x, y: t.y - 10, vx: (R() - 0.5) * 260, vy: -100 - R() * 200, t: 0, life: 0.5, kind: 'spark', c: '#ffe27a', r: 1.6 }); }
        for (const b of barrels) if (!b.gone && Math.abs(b.x - s.x) < 14 && Math.abs(b.y - 10 - s.y) < 24) { b.gone = true; fxLater(() => barrelBoom(b, s.o), 30); }   // sägt Knallfässer an
        liftTanks();
        if (s.dist > w.len || s.x < 4 || s.x > TW - 4) { s.dead = true; explode(s.x, s.y, { ...w, r: 26, dmg: 10 }, s.o); }
        return;
      }
      if (s.mode === 'mole' && s.bur < MOLE_BUR) {   // Maulwurf gräbt sich mit dem Kopf voran in den Boden
        s.bur += d; const q = Math.min(1, s.bur / MOLE_BUR); s.y = s.by0 + (s.by1 - s.by0) * q; s.x += s.dir * 30 * d;
        carve(s.x, s.y, 11); shake = Math.max(shake, 2);
        for (let k = 0; k < 3; k++) parts.push({ x: s.x + (R() - 0.5) * 10, y: s.by0 + 4, vx: -s.dir * (40 + R() * 120) + (R() - 0.5) * 60, vy: -120 - R() * 200, t: 0, life: 0.8, kind: 'chunk', r: 1.5 + R() * 2.5, rot: R() * 6, c: R() < 0.5 ? map.soil[0] : map.soil[1] });   // Erde fliegt weg
        return;
      }
      if (s.mode === 'mole') {   // gräbt einen Tunnel unter der Oberfläche, taucht unter dem ersten Panzer auf und schleudert ihn hoch
        const nx = s.x + s.dir * 230 * d; s.dist += 230 * d;
        const hitT = T.find((t) => !t.dead && t !== s.o && (!s.o || isFoe(s.o, t)) && Math.abs(t.x - nx) < 12 * t.scale);   // nur Gegner (Teamkollegen werden untergraben)
        s.wob = (s.wob || 0) + d * 9; const sf = surfAbove(nx, s.y), sfa = surfAbove(nx + s.dir * 16, s.y), ty = sf == null ? s.y : sf + 36 + Math.sin(s.wob) * 4, ax = nx + s.dir * 16, blocked = nx < 4 || nx > TW - 4 || sfa == null || sfa >= FLOOR - 1 || !solidAt(ax, sfa + 30);   // Oberfläche direkt über dem Maulwurf (in Höhlen: Höhlenboden, nicht die Oberfläche ganz oben)
        if (hitT || blocked || s.dist > w.len) {
          s.dead = true; const gx = surfAbove(s.x, s.y) ?? gAt(s.x);
          carve(s.x, s.y - 18, 20);
          explode(s.x, Math.min(s.y, gx + 4), w, s.o, { direct: hitT });
          if (hitT && !hitT.dead && !hitT.boss) { hitT.fallFrom = hitT.y - 2; hitT.y -= 2; hitT.vy = -470; hitT.sandRide = true; hitT.slide = s.dir * 60; pop(hitT.x, hitT.y - 80, 'Von unten!', w.c); }
          moleFx.push({ x: s.x, y: gx, t: 0, vx: s.dir * 60, vy: -420, rot: 0, dir: s.dir }); shake = Math.max(shake, 10);   // Maulwurf springt raus
          for (let k = 0; k < 26; k++) parts.push({ x: s.x + (R() - 0.5) * 20, y: gx, vx: (R() - 0.5) * 120, vy: -240 - R() * 320, t: 0, life: 1.1, kind: 'chunk', r: 2 + R() * 3, rot: R() * 6, c: R() < 0.5 ? map.soil[0] : map.soil[1] });   // Erdfontäne
          for (let k = 0; k < 16; k++) parts.push({ x: s.x + (R() - 0.5) * 30, y: gx, vx: (R() - 0.5) * 160, vy: -180 - R() * 260, t: 0, life: 1, kind: 'chunk', r: 2 + R() * 3, rot: R() * 6, c: map.soil[1] });
          return;
        }
        s.x = nx; s.y += clamp(ty - s.y, -120 * d, 120 * d);   // sanft der Oberfläche folgen, nie hochschießen
        carve(s.x, s.y, 12); shake = Math.max(shake, 1.5);   // Boden bebt leicht
        if (R() < 0.6) parts.push({ x: s.x + s.dir * 10, y: s.y, vx: -s.dir * (40 + R() * 80), vy: -20 - R() * 60, t: 0, life: 0.5, kind: 'chunk', r: 1.2 + R() * 1.5, rot: 0, c: map.soil[1] });   // Erdbrocken im Tunnel
        if (R() < 0.35) parts.push({ x: s.x, y: surfAbove(s.x, s.y) ?? gAt(s.x), vx: (R() - 0.5) * 50, vy: -50 - R() * 60, t: 0, life: 0.6, kind: 'chunk', r: 1.5 + R() * 2, rot: 0, c: map.soil[1] });
        return;
      }
      if (s.mode === 'mag') {   // Magnetkugel liegt und zieht alle Panzer zu sich, dann knallt sie
        s.mt += d; s.pull = 1;
        for (const t of T) { if (t.dead || t.boss) continue; const dx = t.x - s.x; if (Math.abs(dx) < 280 && Math.abs(dx) > 8 && t.fallFrom == null) t.slide = -Math.sign(dx) * Math.min(170, Math.abs(dx) * 2.6 + 40); }
        if (s.mt > 1.3) { s.dead = true; explode(s.x, s.y, w, s.o); }
        return;
      }
      if (s.mode === 'buster') {   // Bunkersprenger: bohrt sich durch alles (auch Stein/Stahl), knallt erst im Hohlraum, am Panzer oder nach w.len
        const st = 190 * d; s.x += s.bdx * st; s.y += s.bdy * st; s.pen += st; s.spin = (s.spin || 0) + d * 40;
        const sol = solidAt(s.x, s.y); if (sol) s.solid += st;
        carve(s.x, s.y, 6); bustCells(s.x, s.y, 7);
        if (R() < 0.7) parts.push({ x: s.x - s.bdx * 8, y: s.y - s.bdy * 8, vx: -s.bdx * 80 + (R() - 0.5) * 90, vy: -s.bdy * 80 - 40 - R() * 60, t: 0, life: 0.5, kind: R() < 0.5 ? 'spark' : 'chunk', c: R() < 0.5 ? '#ffcf5a' : map.soil[1], r: 1.4, rot: 0 });
        const tk = T.find((t) => !t.dead && t !== s.o && Math.abs(t.x - s.x) < 22 * t.scale && s.y > t.y - 16 * t.scale && s.y < t.y + 10);   // erst durchs Dach, dann am Panzer
        if (tk || (s.solid > 10 && !sol) || s.pen > w.len || s.y > TH - 8 || s.x < 4 || s.x > TW - 4) {   // Hohlraum erreicht (Bunker/Höhle), Panzer getroffen oder tief genug
          s.dead = true; const roofed = (s.cov || []).filter((t) => !t.dead && Math.hypot(t.x - s.x, t.y - 12 - s.y) < w.r * 1.3);   // saß beim Einschlag unter einem Dach
          bustCells(s.x, s.y, w.r * 0.85); explode(s.x, s.y, roofed.length ? { ...w, dmg: w.dmg + 18 } : w, s.o, { direct: tk });   // unter einem Dach: Extra-Schaden
          for (const t of roofed) pop(t.x, t.y - 100, 'Bunker geknackt!', w.c);
          shake = Math.max(shake, 18);
        }
        return;
      }
      if (s.mode === 'drill') {
        s.depth += 140 * d; s.y += 140 * d;
        for (let i = Math.round(s.x) - 6; i <= Math.round(s.x) + 6; i++) if (i >= 0 && i < TW) ground[i] = Math.max(ground[i], Math.min(TH - 6, s.y));
        if (s.depth > 48 || s.y > TH - 10) { s.dead = true; explode(s.x, s.y, { ...w, r: 62 }, s.o); }
        return;
      }
      // Flug
      if (w.k === 'seek' && !s.dive && s.age > 0.3 && s.vy > 0) { s.dive = 'hover'; s.hov = 0; }
      if (s.dive === 'hover') {   // bleibt kurz stehen und peilt den nächsten Gegner an
        s.hov += d; s.vx *= Math.pow(0.02, d); s.vy *= Math.pow(0.02, d);
        const foe = T.filter((t) => !t.dead && s.o && isFoe(s.o, t)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
        s.tgt = foe ? [foe.x, foe.y - 12 * foe.scale] : null;
        if (s.hov > 0.5) { if (s.tgt) { const dx = s.tgt[0] - s.x, dy = s.tgt[1] - s.y, L = Math.hypot(dx, dy) || 1; s.vx = dx / L * 760; s.vy = dy / L * 760; s.dive = 'go'; s.seeking = true; } else s.dive = 'free'; }
      }
      if (false) {
        for (const t of T) { if (t.dead || (t === s.o && s.age < 0.6)) continue; const dx = t.x - s.x, dy = t.y - 14 - s.y, dd = Math.hypot(dx, dy); if (dd < 240 && dd > 1) { const f = 900 * (1 - dd / 240); s.vx += dx / dd * f * d; s.vy += dy / dd * f * d; s.pull = 1; } }
      }
      if (w.k === 'shot') s.vy += grav * 0.3 * d; else if (s.dive !== 'hover' && s.dive !== 'go') { if (!w.nowind) s.vx += wind * 60 * d; if (!w.nograv) s.vy += grav * d * (w.lowg ? 0.35 : 1); }
      if (w.k === 'mshot' && !s.aimed) { s.aimed = true; const q = turrets.filter((u) => u.o === s.o && u.hp > 0).sort((u1, u2) => Math.abs(u1.x - s.x) - Math.abs(u2.x - s.x))[0]; if (q) { s.tq = q; const v2 = lob(s.x, s.y, q.x, q.y - 12, 58); if (v2) { s.vx = v2[0]; s.vy = v2[1]; } } }
      if (s.tq && Math.hypot(s.x - s.tq.x, s.y - (s.tq.y - 12)) < 18) { impact(s); return; }
      if (w.home && ((steer && s.o && !s.o.cpu && s.age > 0.12) || (s.age > 0.35 && s.vy > -60))) { const man = steer && s.o && !s.o.cpu, f = man ? null : T.filter((q) => !q.dead && s.o && isFoe(s.o, q) && !(q.cloak > 0)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (f || man) { const sp = Math.hypot(s.vx, s.vy), want = man ? Math.atan2(steer.p[1] - s.y, steer.p[0] - s.x) : Math.atan2(f.y - 14 * f.scale - s.y, f.x - s.x), cur0 = Math.atan2(s.vy, s.vx); let da = want - cur0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; const na = cur0 + clamp(da, -(man ? 4.5 : 2.4) * d, (man ? 4.5 : 2.4) * d); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; if (R() < 0.5) parts.push({ x: s.x, y: s.y, vx: -s.vx * 0.1, vy: -s.vy * 0.1, t: 0, life: 0.5, kind: 'smoke', r: 3 + R() * 3 }); } }
      if ((w.k === 'apex' || w.k === 'rain') && !s.sub && s.vy > 0 && s.age > 0.2) {
        s.dead = true; booms.push({ x: s.x, y: s.y, r: w.fat ? 34 : 16, t: 0, c: w.c });
        if (w.k === 'apex') spawnSubs(s, w.sub, { vx: (f) => s.vx + f * (w.fat ? 420 : 300), vy: w.fat ? () => -40 - R() * 60 : null });
        else { const bz = s.o && s.o.boss && !w.mild; if (bz) pop(s.x, s.y - 60, 'SINTFLUT!', '#21b8c9'); spawnSubs(s, w.sub * (bz ? 3 : 1), { vx: (f) => s.vx * 0.4 + f * 380 * (bz ? 2.4 : 1) + (R() - 0.5) * 60, vy: () => 20 + R() * 60, r: w.r, dmg: w.dmg, flood: bz ? w.flood * 4 : w.mild ? w.flood * 0.6 : 0 }); }
        return;
      }
      s.x += s.vx * d; s.y += s.vy * d;
      if (s.x < 0 || s.x >= TW) { s.wrapN = (s.wrapN || 0) + 1; if (s.wrapN > 4) { s.dead = true; return; } sparkle(s.x < 0 ? 4 : TW - 4, s.y, '#a46bff'); s.x += s.x < 0 ? TW : -TW; s.trail = []; sparkle(s.x < TW / 2 ? 4 : TW - 4, s.y, '#a46bff'); }   // Kartenrand: auf der anderen Seite wieder rein
      if (w.k === 'timer' && s.age >= w.fuse) { s.dead = true; explode(s.x, Math.min(s.y, floorAt(s.x, s.y - 4)), w, s.o); return; }
      if (s.y > TH + 60) { s.dead = true; if (w.k === 'ghost' && s.x > 0 && s.x < TW) explode(s.x, gAt(s.x), w, s.o); return; }
      if (s.y < TH && s.y > Math.min(waterY, lavaY, inkY) && !s.splash && s.x > 0 && s.x < TW) { s.splash = true; if (hazardY() === waterY) { splashW(s.x, 6); ripples.push({ x: s.x, y: waterY, t: 0, big: 1 }); } for (let k = 0; k < 10; k++) parts.push({ x: s.x, y: hazardY(), vx: (R() - 0.5) * 160, vy: -R() * 220, t: 0, life: 0.8, kind: 'drop', c: lavaY < waterY ? '#ff7a1a' : inkY < waterY ? '#3d3dbd' : '#4fa3ff', r: 2.5 }); }
      if (!s.psplash && s.vy > 0 && s.y > poolTop(s.x) && s.y < gAt(s.x)) { s.psplash = true; const py = poolTop(s.x); for (let k = 0; k < 12; k++) parts.push({ x: s.x, y: py, vx: (R() - 0.5) * 180, vy: -R() * 240, t: 0, life: 0.8, kind: 'drop', c: '#6fb0ff', r: 2.3 }); ripples.push({ x: s.x, y: py, t: 0, big: 1 }); }
      if (solo) { const q = targets.find((q2) => !q2.hit && Math.abs(q2.x - s.x) < 22 && (q2.air ? Math.abs(q2.y - s.y) < 22 : s.y > q2.y - 60 && s.y < q2.y)); if (q) { impact(s); return; } }
      if (ricochet(s, w)) return;
      const hitT = hitTank(s);
      if (hitT) { impact(s, hitT); return; }
      const gx = Math.round(s.x);
      if (w.pierce && gx >= 0 && gx < TW && solidAt(s.x, s.y) && (s.dug = (s.dug || 0) + Math.hypot(s.vx, s.vy) * d) < w.pierce) { carve(s.x, s.y, 5); parts.push({ x: s.x, y: s.y, vx: -s.vx * 0.05 + (R() - 0.5) * 80, vy: -60 - R() * 80, t: 0, life: 0.5, kind: 'spark', c: '#8a6a45', r: 2 }); }   // Präzisionsgewehr schlägt durch dünne Erde
      else if (w.k !== 'ghost' && gx >= 0 && gx < TW && solidAt(s.x, s.y)) {
        const fy = floorAt(s.x, s.y - 4);
        if (w.k === 'bounce' || w.k === 'timer') {
          if (w.every) explode(s.x, fy, { ...w, r: w.r, dmg: w.dmg }, s.o);
          s.hops--;
          if (w.k === 'bounce' && s.hops <= 0) { s.dead = true; if (!w.every) explode(s.x, fy, w, s.o); return; }
          const sl = Math.atan2(floorAt(s.x + 4, s.y - 4) - floorAt(s.x - 4, s.y - 4), 8), nx = Math.sin(sl), ny = -Math.cos(sl), dot = s.vx * nx + s.vy * ny;
          const rest = w.k === 'timer' ? 0.45 : 0.65;
          s.vx = (s.vx - 2 * dot * nx) * rest; s.vy = (s.vy - 2 * dot * ny) * rest; s.y = fy - 2;
          if (Math.hypot(s.vx, s.vy) < 40) { s.vx = 0; s.vy = 0; if (w.k === 'bounce') { s.dead = true; explode(s.x, s.y, w, s.o); } }
          return;
        }
        impact(s);
      }
    }

    // ---------- Zugwechsel ----------
    function alive() { return T.filter((t) => !t.dead); }
    // ---------- Wellen-Überleben ----------
    function waveTick(t0) {
      if (waveBreak > 0) { if (t0.team === 0) waveBreak--; if (waveBreak <= 0) { waveBreak = 0; spawnWave(); } return; }
      const team = T.filter((t) => t.team === 0 && !t.dead);
      if (wave >= WAVES || !team.length || T.some((t) => t.team === 1 && !t.dead)) return;
      // Welle geschafft: Bau-Pause, alle heilen, Gefallene kommen zurück, Kisten fallen, Feuerwerk
      for (const q of T) {
        if (q.team !== 0) continue;
        if (q.dead) { let nx = q.x; const near = team[(R() * team.length) | 0]; for (let s = 0; s < 60; s++) { nx = clamp(near.x + (R() - 0.5) * 400, 60, TW - 60); if (dryAt(nx, 30)) break; } Object.assign(q, { dead: false, hp: Math.round(q.hpMax * 0.5), poison: 0, liq: null, sinkK: 0, burn: 0, fallFrom: null, vy: 0, slide: 0 }); q.x = flatSpot(nx, 60, q); q.y = gAt(q.x); pop(q.x, q.y - 80, 'Wieder da!', q.p.color); sparkle(q.x, q.y - 20, q.p.color); }
        else { const add = Math.min(q.hpMax - q.hp, Math.round(q.hpMax * 0.35)); if (add > 0) { q.hp += add; pop(q.x, q.y - 80, `+${add} Leben`, '#2f9e5b'); } sparkle(q.x, q.y - 20, '#2fbf71'); }
        q.fuel = Math.max(q.fuel, q.fuelMax);
      }
      waveBreak = T.filter((t) => t.team === 0 && !t.dead).length;
      msg = mode.rush ? `Boss ${wave} besiegt! Bau-Pause: Bunker und Wälle bauen!` : `Welle ${wave} geschafft! Bau-Pause: Bunker und Wälle bauen!`; msgT = 3; dirty = true;
      for (let k = 0; k < 2; k++) later(() => { if (!over) dropCrate(); }, 300 + k * 500);
      for (let k = 0; k < 6; k++) fxLater(() => { const t = team[k % team.length]; if (!t) return; const fx0 = t.x + (R() - 0.5) * 300, fy = t.y - 220 - R() * 160; booms.push({ x: fx0, y: fy, r: 40 + R() * 30, t: 0, c: ['#ffd25a', '#4f7cff', '#2fbf71', '#ff5a3c'][k % 4], ring: true, big: true }); for (let j = 0; j < 12; j++) parts.push({ x: fx0, y: fy, vx: (R() - 0.5) * 420, vy: (R() - 0.5) * 420, t: 0, life: 0.9, kind: 'ember', r: 2 + R() * 2 }); }, 150 + k * 220);
    }
    function spawnWave() {
      wave++;
      const last = wave >= WAVES, team = T.filter((t) => t.team === 0 && !t.dead), nh = T.filter((t) => t.team === 0).length;
      const pool = T.filter((t) => t.foe && !t.boss), bossT = T.find((t) => t.foe && t.boss);
      const cnt = Math.min(pool.length, last ? 2 : [2, 3, 3, 4][wave - 1] + ((nh - 1) >> 1));
      const list = mode.rush ? [T.filter((t) => t.foe)[wave - 1]].filter(Boolean) : pool.slice(0, cnt); if (last && bossT && !mode.rush) list.push(bossT);
      const used = [];
      list.forEach((t, k) => {
        let bx = null, bs = -Infinity;
        for (let s = 0; s < 300; s++) {
          const xx = 60 + R() * (TW - 120);
          if (!dryAt(xx, 30) || used.some((u) => Math.abs(u - xx) < 120)) continue;
          const dMin = team.length ? Math.min(...team.map((q) => Math.abs(q.x - xx))) : 600;
          const sc = -Math.abs(dMin - (t.boss ? 760 : 480 + k * 60)) + R() * 60;
          if (sc > bs) { bs = sc; bx = xx; }
        }
        if (bx == null) bx = 60 + R() * (TW - 120);
        used.push(bx);
        if (t.hpMax0 == null) { t.hpMax0 = t.hpMax; t.cpu0 = t.cpu; }
        const hpM = t.boss ? Math.round(t.hpMax0 * (mode.rush ? [0.8, 1, 1.25][wave - 1] : 1)) : Math.round(O.hp * (0.5 + 0.14 * wave));
        t.cpu = clamp(t.cpu0 - (t.boss ? 0 : 1) + Math.floor(wave / 2), 1, 4);
        t.dmgMul = 1 + 0.08 * (wave - 1);
        t.ammo = { ...t.ammo0 };
        Object.assign(t, { dead: false, off: false, hpMax: hpM, hp: hpM, shield: t.boss ? 0 : Math.max(0, 8 * (wave - 2)), fuel: t.fuelMax, poison: 0, liq: null, sinkK: 0, burn: 0, fallFrom: null, vy: 0, slide: 0, hurt: 0, lost: 0, cloak: 0, marked: 0 });
        t.x = flatSpot(clamp(bx, 70, TW - 70), 60, t); t.y = gAt(t.x);
        const foe = team.slice().sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0]; t.ang = foe && foe.x < t.x ? 135 : 45;
        fxLater(() => { booms.push({ x: t.x, y: t.y - 10, r: t.boss ? 140 : 75, t: 0, c: '#ff8a3c', ring: true, big: true }); booms.push({ x: t.x, y: t.y - 30, r: t.boss ? 90 : 45, t: 0 }); debris(t.x, t.y, t.boss ? 24 : 12, t.boss ? 1.4 : 1); sparkle(t.x, t.y - 20, t.p.color); pop(t.x, t.y - 90 * t.scale, t.bk ? t.p.name.toUpperCase() + '!' : t.boss ? 'DER RIESENPANZER!' : 'Angriff!', t.p.color); shake = Math.max(shake, t.boss ? 22 : 10); }, 120 + k * 260);
      });
      msg = mode.rush ? `Boss ${wave} von ${WAVES}: ${list[0] ? list[0].p.name : ''}!` : last ? 'Letzte Welle: Der Riesenpanzer kommt!' : `Welle ${wave} von ${WAVES}!`; msgT = 2.6; dirty = true;
    }
    function teamsAlive() { return [...new Set(alive().map((t) => t.team))]; }
    function endCheck() {
      if (solo) return targets.every((q) => q.hit) || shots >= totalTurns;
      if (scoreMode) return turnsDone >= totalTurns;
      if (mode.castle || fk) return T.some((t) => t.castle && t.dead) || turnsDone >= totalTurns;
      if (ctf) return ctf.caps.some((c) => c >= CTF_WIN) || turnsDone >= totalTurns;
      if (mode.waves) return !T.some((t) => t.team === 0 && !t.dead) || (wave >= WAVES && !waveBreak && !T.some((t) => t.team === 1 && !t.dead));
      return teamsAlive().length <= 1 || turnsDone >= totalTurns;
    }
    function nextTurn() {
      if (over) return;
      T.forEach((t) => { t.lost = 0; });
      mines.forEach((m) => { m.armed = true; });
      // Hügelkönig: wer im Feld steht, bekommt Punkte
      const t0 = cur();
      if (hill && !t0.dead && Math.abs(t0.x - hill.x) < hill.w / 2) { addScore(t0, 40); pop(t0.x, t0.y - 80, '+40 Hügel', t0.p.color); }
      turnsDone++; t0.turns++;
      crumbleTurn();
      if (mode.waves && !over) waveTick(t0);
      if (endCheck()) return finish();
      // nächster Spieler
      let k = turn;
      for (let s = 0; s < N; s++) { k = (k + 1) % N; if (T[k].castle) continue; if (!T[k].dead || scoreMode || mode.castle || mode.ctf || fk) break; }
      turn = k;
      const newRound = turnsDone % NA === 0;
      if (fk) fortCoins(newRound);
      if (newRound) {
        for (const f of fields) { f.left--; for (const q of T) { if (q.dead || isFoe(f.o, q) || Math.abs(q.x - f.x) > f.r || Math.abs(q.y - f.y) > 90) continue; const add = Math.min(q.hpMax - q.hp, Math.round(12 * HEALK)); if (add > 0) { q.hp += add; dirty = true; pop(q.x, q.y - 70, `+${add} Heilfeld`, '#2f9e5b'); sparkle(q.x, q.y - 20, '#2fbf71'); } } }
        fields = fields.filter((f) => f.left > 0);
        T.forEach((q) => { if (q.marked > 0) q.marked--; if (q.cryR > 0) q.cryR--; if (q.smokeR > 0) q.smokeR--; });
        if (mode.id === 'ink') { inkY -= TH * 0.05; msg = 'Die Tinte steigt!'; msgT = 1.3; }
        if (map.rise && seaOn && seaRef < Infinity) { seaRise(THL * map.rise); msg = 'Das Wasser steigt!'; msgT = 1.3; }
        else if (map.rise && waterY < Infinity) { waterY = Math.max(OFF + THL * 0.35, waterY - THL * map.rise); msg = 'Das Wasser steigt!'; msgT = 1.3; }
        if (hill && (turnsDone / N) % 2 === 0) { moveHill(); msg = 'Der Hügel wandert!'; msgT = 1.2; }
        if (mixed && (turnsDone / N) % 2 === 0) { wx = WXS[(R() * WXS.length) | 0]; msg = `Wetter: ${wxName()}`; msgT = 1.2; }
      }
      const t = cur();
      // Wiedereinstieg in Punkte-Modi
      if (t.dead && ctf) { let nx = ctf.base[t.team]; for (let s = 0; s < 60; s++) { nx = clamp(ctf.base[t.team] + (R() - 0.5) * 260, 60, TW - 60); if (dryAt(nx, 30)) break; } t.dead = false; t.hp = t.hpMax; t.x = flatSpot(nx, 60, t); t.y = gAt(t.x); t.fallFrom = null; t.vy = 0; pop(t.x, t.y - 70, 'Zurück in der Basis!', t.p.color); sparkle(t.x, t.y - 20, t.p.color); }
      if (t.dead && fk) { const f = fortOf(t.team); if (f && !f.dead) { t.dead = false; t.hp = t.hpMax; t.x = clamp(f.cx0 + (R() < 0.5 ? -1 : 1) * (70 + R() * 30), 40, TW - 40); t.y = gAt(t.x); t.fallFrom = null; t.vy = 0; pop(t.x, t.y - 70, 'Zurück in der Festung!', t.p.color); sparkle(t.x, t.y - 20, t.p.color); } }
      if (t.dead && (scoreMode || mode.castle)) {
        const cT = mode.castle && T.find((q) => q.castle);
        let nx = t.x; for (let s = 0; s < 80; s++) { nx = !cT ? 60 + R() * (TW - 120) : t.team === 0 ? cT.cx0 + (R() < 0.5 ? -1 : 1) * (75 + R() * 60) : clamp(cT.cx0 - cT.side * (450 + R() * 500), 60, TW - 60); if (cT && t.team === 0 && dryAt(nx, 30)) break; if (dryAt(nx, 30) && T.every((o) => o === t || o.dead || Math.abs(o.x - nx) > 120)) break; }
        t.dead = false; t.hp = t.hpMax; t.x = flatSpot(nx, 60, t); t.y = gAt(t.x); { const ci = Math.round(t.x); if (map.spawnCave && hasCave(ci) && cBot[ci] - cTop[ci] > 90) t.y = cBot[ci]; } t.fallFrom = null; t.vy = 0;
        pop(t.x, t.y - 70, 'Wieder da!', t.p.color); sparkle(t.x, t.y - 20, t.p.color);
      }
      newWind(); phase = 'aim'; camHold = 0; netL = netR = 0;
      t.fuel = Math.max(t.fuel, t.fuelMax); t.cloak = t.smokeR > 0 ? 1 : 0; t.rage = 0; t.dashed = false; { const cr = t.cls && CLS[t.cls]; if (cr && cr.shReg && !t.dead) t.shield = Math.max(t.shield, Math.min(cr.shield || 30, t.shield + cr.shReg)); } t.usedEx = false; t.scope = false; t.chute = false; t.actN = 0; t.turFired = false;
      if (t.cls === 'rocket' && !t.dead && (t.turns + 1) % 2 === 0 && !(t.ammo.mega > 0)) { t.ammo.mega = 1; later(() => pop(t.x, t.y - 100, 'Fette Rakete bereit!', '#ff5a3c'), 600); }
      if (mode.id === 'lotto') { const pool = arsenal.filter((id) => !['tele', 'heal'].includes(id)); t.lotto = pool[(R() * pool.length) | 0]; t.w = t.lotto; }
      for (const tr of trees) if (tr.o === t && tr.left > 0 && !t.dead) { tr.left--; treeHeal(tr, 10); }
      trees = trees.filter((tr) => tr.left > 0 || tr.grow < 1);
      // Gift, Wasser, Lava, Tinte
      if (t.poison > 0) { t.poison--; pop(t.x, t.y - 90, 'Tinte brennt', '#3d3dbd'); dealDamage(t, 8, t.lastBy && t.lastBy !== t ? t.lastBy : null); }
      if (!t.dead && (t.y > Math.min(waterY, inkY) + 4 || wDepthAt(t.x, t.y) > 6)) { const dm = t.y > inkY ? 20 : 15; pop(t.x, t.y - 90, t.y > inkY ? 'In der Tinte!' : 'Wasser!', '#e0483e'); dealDamage(t, dm, t.lastBy && t.lastBy !== t ? t.lastBy : null); }
      if (t.dead) { syncCtrl(); later(nextTurn, 900); return; }
      if (!msgT || msgT < 0.3) { msg = `${t.p.name} ist dran`; msgT = 1.1; }
      const cr = O.crates, every = mode.id === 'crates' ? 1 : cr === 2 ? 2 : mode.coop ? 3 : 4, maxC = mode.id === 'crates' ? 6 : 2 + (N >> 1);
      if (cr && turnsDone % every === every - 1 && crates.length < maxC) dropCrate();
      if (mode.id === 'crates' && cr === 0 && crates.length < 4) dropCrate();
      if (wx === 'thunder' && R() < 0.3) later(() => { const bb = barrels.length && R() < 0.5 ? barrels[(R() * barrels.length) | 0] : null, px = bb ? bb.x : 60 + R() * (TW - 120); pop(px, gAt(px) - 80, bb ? 'Blitz ins Fass!' : 'Gewitter!', '#e0a106'); lightning(px, null, { ...W.bolt, dmg: 18, r: 34 }); }, 500);
      timeLeft = O.timer;
      syncCtrl();
      saveGame(false);
      if (!human()) later(cpuTurn, 800);
    }
    function finish() {
      over = true; phase = 'over';
      if (canSave) try { localStorage.removeItem('tkSave'); } catch (e) { /* egal */ }
      const rank = ranking();
      const w0 = rank[0];
      msg = solo ? (targets.every((q) => q.hit) ? `Alle Scheiben mit ${shots} Schüssen!` : 'Keine Schüsse mehr') : ctf && !w0.tie ? `Team ${w0.team ? 'Rot' : 'Blau'} gewinnt ${ctf.caps[w0.team]} zu ${ctf.caps[1 - w0.team]}!` : fk ? (T.some((q) => q.castle && q.dead) ? `Festung ${w0.team ? 'Blau' : 'Rot'} ist gefallen! Team ${w0.team ? 'Rot' : 'Blau'} gewinnt!` : `Team ${w0.team ? 'Rot' : 'Blau'} hat die stärkere Festung!`) : mode.castle ? (w0.team === 0 ? 'Die Burg hält!' : 'Die Burg ist gefallen!') : mode.rush ? (w0.team === 0 ? 'Alle Bosse besiegt!' : 'Die Bosse gewinnen!') : mode.waves ? (w0.team === 0 ? 'Alle Wellen überlebt!' : `Welle ${wave} war zu stark`) : w0.tie ? 'Unentschieden' : mode.teams || mode.coop ? `${teamLabel(w0.team, w0)} gewinnt!` : `${w0.name} gewinnt!`; msgT = 9;
      syncCtrl();
      if (!solo && w0 && !w0.tie) victoryFireworks(w0);
      later(() => {
        cleanup(); resultSent = true;
        let winner = null; if (N === 2 && !w0.tie) winner = w0.i;
        const detail = N === 2 ? (scoreMode ? `Punkte: ${Math.round(T[0].score)} zu ${Math.round(T[1].score)}` : `Leben: ${Math.max(0, Math.round(T[0].hp))} zu ${Math.max(0, Math.round(T[1].hp))}`) : '';
        resolve({ ranking: rank, winner, detail, solo: solo ? { shots, all: targets.every((q) => q.hit), hit: targets.filter((q) => q.hit).length } : null, mode: mode.id, map: map.id, wave, caps: ctf ? ctf.caps.slice() : null });
      }, solo ? 1700 : 2600);
    }
    // Sieger-Feuerwerk: Raketen steigen über den Gewinnern auf und platzen in ihrer Farbe
    function victoryFireworks(w0) {
      const tm = !!(mode.teams || mode.coop || mode.castle || fk || ctf);
      let win = T.filter((t) => !t.castle && !t.off && (tm ? t.team === w0.team : t.i === w0.i));
      if (!win.length) win = [T[w0.i] || T[0]];
      for (let k = 0; k < 14; k++) later(() => {
        if (!raf) return;
        const t = win[k % win.length], c = k % 3 === 2 ? '#ffd84d' : t.p.color, fx0 = clamp(t.x + (R() - 0.5) * 300, 30, TW - 30), fy = Math.max(60, t.y - 170 - R() * 180);
        parts.push({ x: fx0, y: t.y - 20, vx: (fx0 - t.x) * 0.4, vy: -900, t: 0, life: 0.25, kind: 'spark', c: '#ffffff', r: 3 });
        later(() => {
          booms.push({ x: fx0, y: fy, r: 46 + R() * 34, t: 0, c, ring: true, big: true }); shake = Math.max(shake, 5);
          for (let j = 0; j < 34; j++) { const a = j / 34 * Math.PI * 2, sp = 220 + R() * 160; parts.push({ x: fx0, y: fy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.8 + R() * 0.5, kind: 'spark', c: j % 4 ? c : '#ffffff', r: 2.4 }); }
        }, 260);
      }, 150 + k * 150);
    }
    function teamLabel(team, row) { if (fk) return team === 0 ? 'Festung Blau' : 'Festung Rot'; if (mode.rush) return team === 0 ? 'Das Team' : 'Die Bosse'; if (mode.castle) return team === 0 ? 'Die Burg-Wache (Blau)' : 'Die Angreifer (Rot)'; if (mode.waves) return team === 0 ? 'Das Team' : `Welle ${wave}`; if (mode.coop) return team === 0 ? 'Das Team' : 'Der Riesenpanzer'; return `Team ${['Blau', 'Rot', 'Grün', 'Gelb'][team] || team + 1}`; }
    function ranking() {
      const rows = T.map((t) => ({ i: t.i, name: t.p.name, color: t.p.color, cpu: t.cpu, team: t.team, score: Math.round(t.score), kills: t.kills, dmg: Math.round(t.dmg), hp: Math.max(0, Math.round(t.hp)), dead: t.dead, dt: t.dead ? t.deathTurn : 1e9 }));
      const tm = !!(mode.teams || mode.coop);
      const agg = {}; rows.forEach((r) => { const a = agg[r.team] || (agg[r.team] = { score: 0, hp: 0, last: -1 }); a.score += r.score; if (!r.dead) a.hp += r.hp; a.last = Math.max(a.last, r.dt); });
      const cW = mode.castle ? (T.some((t) => t.castle && t.dead) ? 1 : 0) : 0;
      const fW = fk ? (() => { const f0 = fortOf(0), f1 = fortOf(1); if (f0 && f0.dead) return 1; if (f1 && f1.dead) return 0; const p0 = f0 ? f0.hp / f0.hpMax : 0, p1 = f1 ? f1.hp / f1.hpMax : 0; return Math.abs(p0 - p1) < 0.005 ? -1 : p0 > p1 ? 0 : 1; })() : -1;
      const key = (r) => {
        if (mode.castle) return [r.team === cW ? 1 : 0, 0, r.kills, r.dmg];
        if (fk) return [r.team === fW ? 1 : 0, 0, r.kills, r.dmg];
        if (ctf) return [ctf.caps[r.team], 0, r.score, r.kills];
        if (scoreMode) return tm ? [agg[r.team].score, 0, r.score, r.kills] : [r.score, 0, r.kills, r.dmg];
        if (tm) return [agg[r.team].hp > 0 ? 1 : 0, agg[r.team].hp > 0 ? agg[r.team].hp : agg[r.team].last, r.hp, r.dmg];
        return [r.dead ? 0 : 1, r.dead ? r.dt : r.hp, r.dmg, 0];
      };
      rows.sort((a, b) => { const ka = key(a), kb = key(b); for (let k = 0; k < ka.length; k++) if (kb[k] !== ka[k]) return kb[k] - ka[k]; return a.team - b.team; });
      const same = (a, b) => { const ka = key(a), kb = key(b); return ka[0] === kb[0] && ka[1] === kb[1]; };
      let teamRank = 0;
      rows.forEach((r, k) => {
        if (!k) { r.place = 1; teamRank = 1; return; }
        const p = rows[k - 1];
        if (tm) { if (p.team !== r.team && !same(p, r)) teamRank++; r.place = p.team === r.team || same(p, r) ? p.place : teamRank; }
        else r.place = same(p, r) ? p.place : k + 1;
      });
      if (rows.length > 1 && rows[1].place === 1 && (!tm || rows[1].team !== rows[0].team)) rows[0].tie = true;
      return rows;
    }

    // ---------- Computer ----------
    function sim(t, ang, pow, w) {
      const a = ang * Math.PI / 180, v = pow * 8.4 * speedK(w) * (t.egg ? Math.SQRT2 : 1); let [px, py] = muzzle(t, ang); let vx = Math.cos(a) * v, vy = -Math.sin(a) * v;
      const d = 1 / 60, path = []; let dug = 0, wr = 0;
      for (let k = 0; k < 900; k++) {
        if (w.k === 'shot') vy += grav * 0.3 * d; else { if (!w.nowind) vx += wind * 60 * d; if (!w.nograv) vy += grav * d * (w.lowg ? 0.35 : 1); } px += vx * d; py += vy * d; if (k % 2 === 0) path.push([px, py]);
        if (px < 0 || px >= TW) { if (++wr > 2) return { x: px, y: py, path, out: true }; px += px < 0 ? TW : -TW; }   // Rand = Teleporter
        if (py > TH) return { x: px, y: py, path, out: true };
        if (w.k !== 'ghost' && solidAt(px, py) && !(w.pierce && (dug += Math.hypot(vx, vy) * d) < w.pierce)) return { x: px, y: py, path };
        const hitT = T.find((q) => !q.dead && (q !== t || k > 15) && !(w.pierce && q !== t && !isFoe(t, q)) && Math.abs(px - q.x) < 26 * q.scale + (w.pierce ? 12 : 0) && py > q.y - 32 * q.scale - (w.pierce ? 12 : 0) && py < q.y + 6 + (w.pierce ? 12 : 0));
        if (hitT) return { x: px, y: py, path, tank: hitT };
      }
      return { x: px, y: py, path };
    }
    function cpuTurn() {
      if (over) return;
      const t = cur(), reach = t.fuel * FUEL_PX * 0.8;
      // Bau-Zwerge: Weg zu einer Kiste, die man sonst schlecht erreicht; angeschlagen lieber Bunker oder Mauer
      if (t.bt !== turnsDone && !solo && !t.boss && turnsDone - (t.cbt ?? -99) >= (t.cls === 'engineer' || t.cls === 'medic' || t.cls === 'dwarf' ? 1 : mode.coop ? 2 : 3) * N) {   // Computer baut höchstens alle drei Runden
        const cr = nearCrate(t), far = cr && Math.abs(cr.x - t.x) > reach;
        let gap = false; if (cr) { const dir = Math.sign(cr.x - t.x) || 1; for (let i = Math.round(t.x); dir > 0 ? i < cr.x : i > cr.x; i += dir * 6) if (gAt(i) > hazardY() - 4 || Math.abs(gAt(i) - gAt(i - dir * 6)) > 30) { gap = true; break; } }
        if (cr && Math.abs(cr.x - t.x) < 800 && (far || gap) && R() < 0.45 && startBuild(t, 'path', cpuTurn)) { t.cbt = turnsDone; return; }
        if (t.hp < t.hpMax * 0.5 && R() < 0.25 && startBuild(t, R() < 0.5 ? 'bunker' : 'wall', cpuAim)) { t.cbt = turnsDone; return; }
        // Bosskampf: Bauen ist wichtig. Ohne Deckung zum Boss hin eine Mauer oder einen Bunker bauen
        if (mode.coop && t.team === 0 && t.cls !== 'assassin') { const bs = T.find((q) => q.boss && !q.dead); if (bs && Math.abs(bs.x - t.x) < 700 && !coverTo(t, bs) && R() < (t.cls === 'dwarf' || t.cls === 'engineer' ? 0.75 : 0.45) && startBuild(t, t.hp < t.hpMax * 0.6 || R() < 0.4 ? 'bunker' : 'wall', cpuAim)) { t.cbt = turnsDone; return; } }
      }
      // Test-/Trainingsmodus „Zwerge bauen immer“: jede Runde das Sinnvollste bauen
      if (O.buildAll && t.bt !== turnsDone && !t.boss) { const k0 = cpuBuildChoice(t); if (k0) for (const k of [k0, ...['wall', 'bunker', 'path'].filter((q) => q !== k0)]) { if (k === 'path' && !nearCrate(t)) continue; t.lastBuild = k; if (k === 'goal' || k === 'path' ? startBuild(t, k, cpuTurn) : startBuild(t, k, cpuAim)) { t.cbt = turnsDone; return; } t.lastBuild = 'fehlgeschlagen:' + k; } }
      if (t.cls === 'dwarf' && t.bt !== turnsDone && R() < 0.5) { const bs = T.find((q) => q.boss && !q.dead); if (bs && Math.abs(bs.x - t.x) > 320 && startBuild(t, 'boss', cpuTurn)) return; }
      {
      }
      if (fk && fk.coins[t.team] >= MCOST && R() < 0.75) { const f = fortOf(t.team); if (f && !f.dead) { fk.coins[t.team] -= MCOST; placeTurret({ o: t, x: clamp(f.cx0 + (R() - 0.5) * 200, 20, TW - 20), y: f.y - 30 }); } }   // Festungskrieg: Computer kauft Mörser für die eigene Festung
      if (t.hp < t.hpMax * 0.45 && t.ex[0] && !t.usedEx) applyExtra(t, 0);
      else if (t.ex[1] && !t.usedEx && R() < 0.3) applyExtra(t, 1);
      syncCtrl();
      let goal = null, cB = null;
      const bf = t.boss ? nearFoe(t) : null;
      if (bf && Math.abs(bf.x - t.x) > 420) goal = t.x + (Math.sign(bf.x - t.x) || 1) * Math.max(reach, 60);   // Riesenpanzer rückt vor
      else if (t.y > hazardY() - 10 || poolDepth(t.x) > 5) { let best = null; for (let xx = Math.max(30, t.x - reach); xx < Math.min(TW - 30, t.x + reach); xx += 8) if (!best || (dryAt(xx, 10) && !dryAt(best, 10)) || (dryAt(xx, 10) === dryAt(best, 10) && gAt(xx) < gAt(best))) best = xx; goal = best; }
      else if (ctf && (cB = ctfGoal(t)) != null && Math.abs(cB - t.x) > 20) goal = Math.abs(cB - t.x) <= reach ? cB : t.x + (Math.sign(cB - t.x) || 1) * Math.max(reach, 60);   // Flaggen-Klau: zur Flagge, nach Hause, Träger jagen
      else if (mode.castle && t.team === 1 && (cB = T.find((q) => q.castle && !q.dead)) && Math.abs(cB.x - t.x) > 560) goal = t.x + (Math.sign(cB.x - t.x) || 1) * Math.max(reach, 60);   // Angreifer rücken auf die Burg vor
      else if (hill && Math.abs(t.x - hill.x) > hill.w / 2 - 10 && Math.abs(t.x - hill.x) < reach + 60) goal = hill.x + (R() - 0.5) * 40;
      else if (mode.coop && t.cls && !t.boss && (goal = classGoal(t)) != null) { if (Math.abs(goal - t.x) < 25) goal = null; }
      else {
        const box = crates.filter((c) => !c.fall && Math.abs(c.x - t.x) < reach).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0];
        if (box) goal = box.x; else if (R() < 0.45) goal = clamp(t.x + (R() < 0.5 ? -1 : 1) * (30 + R() * 90), 40, TW - 40);
      }
      // nie ins Wasser (Meer, Pfütze, Tinte, Lava): am letzten trockenen Punkt vor dem Wasser anhalten
      if (ctf && goal != null && t.bt !== turnsDone && dryAt(t.x, 10)) {   // Flaggen-Klau: Wasser oder Steilwand im Weg → Zwerge bauen einen Weg Richtung Ziel
        const dir = Math.sign(goal - t.x) || 1; let blk = false; for (let i = t.x + dir * 12; Math.abs(i - t.x) < Math.min(Math.abs(goal - t.x), 260); i += dir * 6) { if (!dryAt(i, 10) || gAt(i) < gAt(i - dir * 12) - 30) { blk = true; break; } }
        if (blk && R() < 0.8) { t.bGoal = clamp(t.x + dir * 420, 40, TW - 40); if (startBuild(t, 'goal', cpuTurn)) return; }   // nach dem Bauen gleich losfahren (vorher: nur geschossen, nie gefahren)
      }
      if (goal != null && fk && R() < 0.75) { const f = fortOf(t.team); if (f && !f.dead) goal = clamp(goal, f.cx0 - 105, f.cx0 + 105); }   // Festungskrieg: meist in der eigenen Festung bleiben
      if (goal != null && mode.castle && t.team === 0) { const cH = T.find((q) => q.castle); if (cH) goal = clamp(goal, cH.cx0 - 140, cH.cx0 + 140); }   // Verteidiger bleiben hinter den Mauern
      if (goal != null && dryAt(t.x, 10)) { const dir = Math.sign(goal - t.x) || 1; let last = t.x; for (let i = t.x; dir > 0 ? i <= goal : i >= goal; i += dir * 6) { if (!dryAt(i, 10)) { goal = last - dir * 14; break; } last = i; } if (Math.abs(goal - t.x) < 8) goal = null; }
      if (t.boss && goal != null && dryAt(t.x, 10)) { const dir = Math.sign(goal - t.x) || 1; if (!dryAt(t.x + dir * 40 * t.scale, 10)) { t.bGoal = clamp(t.x + dir * 420, 40, TW - 40); if (startBuild(t, 'goal', cpuAim)) return; } }
      if (goal == null) { later(cpuAim, 300); return; }
      cpuDrive = { goal, until: performance.now() + (ctf ? 11000 : 3500), safe: dryAt(t.x, 10) };
    }
    // Computer mit Klasse: Ziel suchen (Landepunkt nahe tx/ty) und dann wie gewohnt zielen und feuern
    // Bosskampf: Team-Computer zielen mindestens wie „Schwer“
    const aimLv = (t) => (mode.coop && !t.boss && t.team === 0 ? Math.max(t.cpu, 3) : t.cpu);
    // Bosskampf: Wunschplatz je Klasse (Abstand zum Boss, Medic hinter dem Team, Sniper oben)
    function classGoal(t) {
      const bs = T.find((q) => q.boss && !q.dead); if (!bs) return null;
      const side = Math.sign(t.x - bs.x) || 1, team = T.filter((q) => !q.dead && !q.boss && !isFoe(t, q)), reach = t.fuel * FUEL_PX * 0.8;
      const box = crates.find((c) => !c.fall && Math.abs(c.x - t.x) < Math.min(reach, 160)); if (box) return box.x;
      const band = { medic: [520, 760], engineer: [420, 640], sniper: [650, 950], rocket: [380, 600], assault: [330, 540], dwarf: [380, 620], assassin: [0, 220] }[t.cls] || [380, 600];
      let want = null;
      if (t.cls === 'medic') { const mates = team.filter((q) => q !== t); if (mates.length) { const cx = mates.reduce((a, q) => a + q.x, 0) / mates.length; want = cx + side * 110; } }
      if (want == null) { const d = Math.abs(t.x - bs.x); if (d < band[0]) want = bs.x + side * band[0]; else if (d > band[1]) want = bs.x + side * band[1]; else if (t.cls !== 'sniper') return null; else want = t.x; }
      want = clamp(want, 40, TW - 40);
      // Sniper: im erlaubten Band die höchste Stelle suchen (freie Schusslinie)
      if (t.cls === 'sniper') { let best = want; for (let xx = Math.max(40, t.x - reach); xx <= Math.min(TW - 40, t.x + reach); xx += 10) { const d = Math.abs(xx - bs.x); if (d < band[0] || d > band[1] || !dryAt(xx, 10)) continue; if (gAt(xx) < gAt(best) - 6) best = xx; } want = best; }
      const g = t.x + clamp(want - t.x, -reach, reach);
      if (Math.abs(g - t.x) > 25) pop(t.x, t.y - 90, t.cls === 'medic' ? 'Zum Team!' : Math.abs(want - bs.x) > Math.abs(t.x - bs.x) ? 'Abstand halten!' : 'Ran an den Boss!', t.p.color);
      return g;
    }
    function cpuBest(t, w, tx, ty, q) {
      let best = null;
      for (let ang = 4; ang <= 176; ang += 3) for (let pow = 12; pow <= 100; pow += 3) {
        const r = sim(t, ang, pow, w); let d = Math.hypot(r.x - tx, r.y - ty); if (r.out) d += 400; if (q && r.tank === q) d = 0;
        if (!best || d < best.d) best = { d, ang, pow };
      }
      return best;
    }
    function cpuShot(t, wid, tx, ty) { cpuFire(t, wid, cpuBest(t, W[wid], tx, ty)); }
    // Computer fährt zuerst näher ran (einmal pro Aktion), statt ins Leere zu schießen. true = fährt los
    // Liegt zwischen Panzer und Boss ein Hügel oder eine Mauer, die höher als der Panzer ist? (= Deckung)
    // Was bauen die Zwerge jetzt am sinnvollsten? (Computer)
    function cpuBuildChoice(t) {
      const foe = nearFoe(t); if (!foe) return null;
      const cr = nearCrate(t), reach = t.fuel * FUEL_PX * 0.8, dist = Math.abs(foe.x - t.x);
      const inB = inCave(t), covered = coverTo(t, foe);
      if (t.hp < t.hpMax * 0.45 && !inB) return 'bunker';                          // angeschlagen: eingraben
      if (cr && Math.abs(cr.x - t.x) > reach && Math.abs(cr.x - t.x) < 700) {        // Kiste außer Reichweite oder hinter Lücke: Weg bauen
        let gap = false; const dir = Math.sign(cr.x - t.x) || 1; for (let i = Math.round(t.x); dir > 0 ? i < cr.x : i > cr.x; i += dir * 6) if (!dryAt(i, 4) || Math.abs(gAt(i) - gAt(i - dir * 6)) > 30) { gap = true; break; }
        if (gap) return 'path';
      }
      if (!covered && dist < 900 && !inB) return 'wall';                            // keine Deckung zum Gegner: Mauer dazwischen
      if (inB) return t.hp < t.hpMax * 0.7 ? 'bunker' : null;                       // schon im Bunker: tiefer, wenn nötig
      if (dist > 700) { t.bGoal = clamp(t.x + Math.sign(foe.x - t.x) * 300, 40, TW - 40); return 'goal'; }   // weit weg: Weg nach vorn
      return t.hp < t.hpMax * 0.8 ? 'bunker' : 'wall';
    }
    function coverTo(t, q) { const dir = Math.sign(q.x - t.x) || 1; for (let i = t.x + dir * 30; dir > 0 ? i < Math.min(q.x - 40, t.x + 200) : i > Math.max(q.x + 40, t.x - 200); i += dir * 6) if (gAt(i) < t.y - 34 * t.scale) return true; return false; }
    function cpuApproach(t, gx) {
      const key = turnsDone + ':' + (t.actN || 0); if (t.cMv === key || t.fuel < 4) return false;
      const reach = t.fuel * FUEL_PX * 0.8, dir = Math.sign(gx - t.x) || 1; let goal = t.x + dir * Math.min(reach, Math.abs(gx - t.x));
      if (dryAt(t.x, 10)) { let last = t.x; for (let i = t.x; dir > 0 ? i <= goal : i >= goal; i += dir * 6) { if (!dryAt(i, 10)) { goal = last - dir * 14; break; } last = i; } }
      goal = clamp(goal, 30, TW - 30); if (Math.abs(goal - t.x) < 12) return false;
      t.cMv = key; cpuDrive = { goal, until: performance.now() + 3500, safe: dryAt(t.x, 10) }; return true;
    }
    // Riesenpanzer: Gelände vor sich wegradieren (Hügel abtragen, hohe Wände durchtunneln, Löcher zuschieben)
    function bossBreak(t, dir) {
      const S = t.scale, a = t.x + dir * 20 * S, b = t.x + dir * 300, y0 = t.y; let n = 0;
      for (let i = Math.round(a); dir > 0 ? i <= b : i >= b; i += dir) {
        if (i < 4 || i >= TW - 4) break;
        const g = ground[i];
        if (g < y0 - 4) { if (y0 - g <= 150) { ground[i] = y0 - 2; n++; } }
        else if (g > y0 + 6 && dryAt(i, 10) && !hasCave(i)) { ground[i] = Math.min(g, y0 + 2); n++; }
      }
      for (let i = Math.round(a); dir > 0 ? i <= b : i >= b; i += dir * 14) if (i >= 4 && i < TW - 4 && ground[i] < y0 - 150) { carve(i, y0 - 30 * S, 36 * S); n++; }
      if (!n) return false;
      if (grainsOn) gWake(Math.round(Math.min(a, b)) - 4, Math.round(Math.max(a, b)) + 4); liftTanks(); dirty = true;
      for (let k = 0; k < 30; k++) { const px = t.x + dir * (40 + R() * 240); parts.push({ x: px, y: gAt(px) - 4, vx: dir * (60 + R() * 160), vy: -100 - R() * 220, t: 0, life: 0.9, kind: 'chunk', r: 2 + R() * 4, rot: R() * 6, c: map.soil[1] }); }
      shake = Math.max(shake, 10); pop(t.x, t.y - 120 * Math.max(1, S * 0.6), 'Radiert sich den Weg frei!', '#e0483e');
      return true;
    }
    // Stellung: vor einen Mitspieler (zwischen ihn und den Gegner) fahren und einen Wall bauen
    function cpuGuard(t, m) {
      if (t.bt === turnsDone || build) return false;
      const f = nearFoe(m || t); if (!f) return false;
      const dir = Math.sign(f.x - (m || t).x) || 1, spot = m ? m.x + dir * 70 * Math.max(1, m.scale) : t.x;
      if (m && Math.abs(spot - t.x) > 40 && cpuApproach(t, spot)) return true;
      if (Math.abs(f.x - t.x) < 160) return false;
      return startBuild(t, 'wall', cpuAim);
    }
    function cpuFire(t, wid, best, ek = 1) {
      if (O.only && W[O.only]) wid = O.only;
      t.w = wid; const err = [0, 16, 8, 3.5, 1.2][aimLv(t)] * 0.6 * ek;
      const goalA = clamp(best.ang + (R() - 0.5) * err * 0.6, 0, 180), goalP = clamp(best.pow + (R() - 0.5) * err, 10, 100), a0 = t.ang, p0 = t.pow; let k = 0;
      const anim = () => { if (over) return; k = Math.min(1, k + 0.07); t.ang = a0 + (goalA - a0) * k; t.pow = p0 + (goalP - p0) * k; syncCtrl(); if (k < 1) later(anim, 30); else later(shoot, 350); };
      anim();
    }
    function cpuMedic(t, mates) {
      if (t.ammo.revive > 0 && T.some((m) => m.dead && !m.boss && !isFoe(t, m))) { cpuFire(t, 'revive', { ang: 90, pow: 16 }); return; }
      const team = [t, ...mates], hurt = team.filter((q) => q.hp < q.hpMax * 0.85).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
      if (hurt.length >= 2 && t.ammo.mheal > 0) { cpuFire(t, 'mheal', { ang: 90, pow: 18 }); return; }
      // Combo: Heil-Granate zum Engineer, der hat einen Mörser
      const eng = mates.find((m) => m.cls === 'engineer' && !(m.ammo.mshot > 0) && turrets.some((u) => u.o === m && u.hp > 0));
      if (eng && t.ammo.mpass > 0 && (hurt.some((m) => Math.abs(m.x - t.x) > 500) || R() < 0.3)) {
        const bp = cpuBest(t, W.mpass, eng.x, eng.y - 10, eng);
        if (bp.d < 70) { cpuFire(t, 'mpass', bp, 0.4); return; }
      }
      let q = hurt[0], wid = 'pflaster';
      if (!q && t.ammo.shieldw > 0) { q = team.filter((m) => !(m.shield > 0)).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0]; wid = 'shieldw'; }
      if (q && q !== t) {
        const rr = (W[wid].r || 60) * 0.6, best = cpuBest(t, W[wid], q.x, q.y - 10, q);
        if (best.d > rr && wid === 'pflaster' && t.ammo.longheal > 0) { const bl = cpuBest(t, W.longheal, q.x, q.y - 10, q); if (bl.d < W.longheal.r * 0.6) { cpuFire(t, 'longheal', bl, 0.4); return; } }
        if (best.d > rr) { if (cpuApproach(t, q.x - (Math.sign(q.x - t.x) || 1) * 120)) return; q = hurt.includes(t) ? t : null; if (!q && wid === 'pflaster' && t.ammo.shieldw > 0 && !(t.shield > 0)) { q = t; wid = 'shieldw'; } }
        else { cpuFire(t, wid, best, 0.4); return; }
      }
      if (q === t) { cpuFire(t, wid, { ang: 90, pow: 16 }, 0.4); return; }
      // Heilfeld unter das Team legen, wenn dort noch keins liegt
      { const grp = team.filter((m) => !m.boss); const cx = grp.reduce((a, m) => a + m.x, 0) / Math.max(1, grp.length);
        if (t.ammo.regen > 0 && grp.length >= 2 && !fields.some((f) => Math.abs(f.x - cx) < 200) && R() < 0.7) { const gx = clamp(cx, 30, TW - 30), bp = cpuBest(t, W.regen, gx, gAt(gx) - 4); if (bp.d < 80) { cpuFire(t, 'regen', bp, 0.4); return; } } }
      // niemand braucht Hilfe: Stellung bauen (Wall vor dem schwächsten Mitspieler oder sich selbst)
      const weak = mates.filter((m) => !m.boss).sort((a, b) => a.hp - b.hp)[0];
      if (cpuGuard(t, weak && R() < 0.5 ? weak : null)) return;
      endActs();
    }
    function cpuAssassin(t, foes) {
      const f = foes.slice().sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0], dist = Math.abs(f.x - t.x), side = Math.sign(f.x - t.x) || 1;
      if (dist < W.stab.reach * Math.max(1, t.scale) + 10 && Math.abs(f.y - t.y) < 90) { cpuFire(t, 'stab', { ang: side > 0 ? 15 : 165, pow: 50 }); return 'done'; }
      if (!(t.cloak > 0) && t.ammo.cloak > 0 && t.hp < t.hpMax * 0.55 && (t.actN || 0) >= t.shots - 1) { cpuFire(t, 'cloak', { ang: 90, pow: 20 }); return 'done'; }
      if (t.ammo.shadow > 0 && dist > 160 && dist < W.shadow.reach && R() < 0.6) { cpuFire(t, 'shadow', { ang: side > 0 ? 15 : 165, pow: 50 }); return 'done'; }
      if (t.ammo.shuri > 0 && dist < 650 && R() < 0.6) return 'shuri';
      if (t.dashT !== turnsDone && t.ammo.dash > 0) { const gx = clamp(f.x - side * 90, 30, TW - 30); cpuShot(t, 'dash', gx, gAt(gx) - 6); return 'done'; }
      if (dist < 300 && t.ammo.fire > 0) return 'fire';
      if (dist < 700 && t.ammo.saw > 0) return 'saw';
      return 'end';
    }
    function cpuAim() {
      if (over) return;
      const t = cur(), foes = T.filter((q) => !q.dead && isFoe(t, q) && !(q.cloak > 0)), mates = T.filter((q) => !q.dead && q !== t && !isFoe(t, q));
      if (!solo && !foes.length && T.some((q) => !q.dead && isFoe(t, q))) { pop(t.x, t.y - 110 * Math.max(1, t.scale * 0.6), 'Wo seid ihr?', ink); endActs(); return; }
      if (solo || !foes.length) { later(shoot, 300); return; }
      if (t.boss && !t.actN && t.bk) { t.swarmC = (t.swarmC || 0) + 1; if (t.swarmC % 2 === 0) { t.swarmNow = true; later(() => bossSpecial(t), 450); return; } if (t.swarmC % 4 === 1 && R() < 0.6) { t.swarmNow = true; later(() => (t.bk === 'rain' ? bossCloud(t) : bossCannon(t)), 400); return; } }   // Boss-Rush: jede 2. Runde eigener Spezialangriff
      else if (t.boss && !t.actN) { t.swarmC = (t.swarmC || 0) + 1; if (t.swarmC % 3 === 0) { t.swarmNow = true; later(() => bossSwarm(t), 500); return; } if (t.swarmC % 3 === 2) { t.swarmNow = true; later(() => bossCannon(t), 400); return; } if (t.swarmC % 3 === 1 && R() < 0.45) { t.swarmNow = true; later(() => bossCloud(t), 400); return; } }   // jede 3. Runde Schwarm, eine Runde davor Riesenkanone
      if (t.boss && t.actN > 0 && !t.dashed) { const f = foes.filter((q) => Math.abs(q.x - t.x) < 380 && Math.abs(q.y - t.y) < 70).sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0]; if (f && R() < 0.6) { t.dashed = true; bossDash(t, f); return; } }
      if (t.cls === 'medic') { cpuMedic(t, mates); return; }
      { const team = T.filter((q) => !q.dead && !isFoe(t, q) && !q.boss), bs = T.find((q) => q.boss && !q.dead);   // zweite Spezialfähigkeiten
        if (t.cls === 'medic' && t.ammo.angel > 0 && R() < 0.6) { const m = team.filter((q) => !q.angel && q.hp < q.hpMax * 0.5).sort((a2, b2) => a2.hp - b2.hp)[0]; if (m) { const bp = m === t ? { ang: 90, pow: 12, d: 0 } : cpuBest(t, W.angel, m.x, m.y - 12); if (bp.d < 60) { cpuFire(t, 'angel', bp, 0.3); return; } } }
        if (t.cls === 'assault' && t.ammo.cry > 0 && !(t.cryR > 0) && team.filter((q) => Math.abs(q.x - t.x) < 600).length >= 2 && !(t.actN > 0) && R() < 0.5) { cpuFire(t, 'cry', { ang: t.ang, pow: t.pow }); return; }
        if (t.cls === 'assassin' && t.ammo.smoke > 0 && team.filter((q) => q !== t && Math.abs(q.x - t.x) < 260 && q.hp < q.hpMax * 0.7).length >= 1 && R() < 0.5) { cpuFire(t, 'smoke', { ang: t.ang, pow: t.pow }); return; }
        if (t.cls === 'engineer' && t.ammo.repair > 0 && team.filter((q) => Math.abs(q.x - t.x) < 600).reduce((a2, q) => a2 + Math.min(20, q.hpMax - q.hp), 0) >= 45 && R() < 0.75) { cpuFire(t, 'repair', { ang: t.ang, pow: t.pow }); return; }
        if (t.cls === 'dwarf' && t.ammo.fort > 0 && t.bt === turnsDone && !t.fort && bs && R() < 0.5) { cpuFire(t, 'fort', { ang: t.ang, pow: t.pow }); return; }
        if (t.fort && t.bt !== turnsDone && !build && bs) { const k = Math.abs(bs.x - t.x) < 450 ? (R() < 0.5 ? 'bunker' : 'wall') : 'boss'; if (startBuild(t, k, cpuAim)) return; }
      }
      if (t.cls === 'assault' && t.ammo.adren > 0 && !t.rage && !(t.actN > 0) && R() < 0.6) { cpuFire(t, 'adren', { ang: t.ang, pow: t.pow }); return; }
      if (t.cls === 'engineer' && t.ammo.turbo > 0 && turrets.filter((u) => u.o === t && u.hp > 0).length >= 2 && R() < 0.6) { cpuFire(t, 'turbo', { ang: t.ang, pow: t.pow }); return; }
      if (t.cls === 'dwarf' && t.ammo.bulwark > 0 && foes[0] && R() < 0.35) { const dir = Math.sign(foes[0].x - t.x) || 1, gx = clamp(t.x + dir * 110, 30, TW - 30); cpuShot(t, 'bulwark', gx, gAt(gx) - 4); return; }
      if (t.cls === 'engineer' && t.ammo.mshot > 0 && turrets.some((u) => u.o === t && u.hp > 0) && mates.some((m) => m.hp < m.hpMax * 0.85)) { cpuFire(t, 'mshot', { ang: t.ang, pow: 50 }); return; }
      if (t.cls === 'engineer' && t.bt !== turnsDone && R() < 0.75) { const med = mates.find((m) => m.cls === 'medic') || mates.filter((m) => !m.boss).sort((a, b) => a.hp - b.hp)[0]; if (cpuGuard(t, med)) return; }
      if (t.cls === 'engineer' && t.ammo.mortar > 0 && turrets.filter((q) => q.o === t).length < 3 && R() < 0.7) { const f = foes[0], back = -(Math.sign(f.x - t.x) || 1), gx = clamp(t.x + back * (50 + R() * 60), 30, TW - 30); cpuShot(t, 'mortar', gx, gAt(gx) - 4); return; }
      let force = null;
      if (t.cls === 'assassin') { force = cpuAssassin(t, foes); if (force === 'done') return; if (force === 'end') { endActs(); return; } }
      const tgt = foes.map((q) => ({ q, v: Math.abs(q.x - t.x) * 0.6 + q.hp * 1.2 + (mode.id === 'bounty' && leader() === q ? -120 : 0) + (q.castle ? -800 : 0) + (ctf && ctf.f.some((f) => f.by === q) ? -700 : 0) + R() * 120 })).sort((a, b) => a.v - b.v)[0].q;
      // Waffe wählen
      const attack = avail(t).filter((id) => W[id].k !== 'tele' && !['dirt', 'wall', 'erase', 'tele', 'heal', 'mine', 'keg', 'stab', 'dash'].includes(id) && !W[id].heal && W[id].k !== 'heal' && W[id].k !== 'shieldz' && !['turret', 'smooth', 'fortify', 'revive', 'pass', 'mshot', 'cloak', 'regen', 'bulwark', 'shadow', 'turbo', 'adren', 'mark', 'angel', 'cry', 'smoke', 'repair', 'fort'].includes(W[id].k) && !(W[id].k === 'flamer' && Math.abs(tgt.x - t.x) > 300));
      if (!force && t.cls === 'sniper' && t.ammo.mark > 0 && !(tgt.marked > 0) && R() < 0.7) force = 'mark';
      if (!force && t.cls === 'rocket' && t.ammo.airstrike > 0 && R() < 0.35) force = 'airstrike';
      let wid = t.base;
      if (force) wid = force;
      else if (mode.id === 'lotto') wid = t.lotto;
      else {
        const nice = attack.filter((id) => id !== 'ball' && t.ammo[id] !== Infinity);
        if (t.ammo.mega > 0 && R() < 0.85) nice.length = 0, nice.push('mega');
        if (nice.length && R() < (t.cpu >= 3 ? 0.75 : 0.55)) { nice.sort((a, b) => (W[b].dmg * (W[b].split || W[b].sub || W[b].shots || 1) ** 0.5) - (W[a].dmg * (W[a].split || W[a].sub || W[a].shots || 1) ** 0.5)); wid = nice[(R() * Math.min(4, nice.length)) | 0]; }
        const ops = attack.filter((id) => W[id].op); if (ops.length && R() < 0.8) wid = ops[(R() * ops.length) | 0];
        if (t.hp < t.hpMax * 0.4 && t.ammo.heal > 0 && R() < 0.4) wid = 'heal';
        const hops = avail(t).filter((id) => W[id].heal); if (hops.length && t.hp < t.hpMax * 0.5) wid = hops[0];
      }
      if (!t.ammo[wid] && mode.id !== 'lotto') wid = t.base;
      if (wid === 'mark') { const [px, py] = pivot(t), ma = clamp(Math.atan2(py - tgt.y + 14 * tgt.scale, tgt.x - px) * 180 / Math.PI, 0, 180), r = sim(t, ma, 60, W.mark); if (r.tank !== tgt && Math.hypot(r.x - tgt.x, r.y - tgt.y + 14 * tgt.scale) > 30 * tgt.scale) wid = t.base; else t.markA = ma; }   // Markierung nur bei freier Sicht
      let w = W[wid];
      let best = null;
      let tx = tgt.x, ty = tgt.y - 12 * tgt.scale;   // Mitte des Panzers, nicht die Ketten (sonst trifft gerader Schuss den Boden)
      if (w.k === 'heal' || w.heal) best = { ang: 90, pow: 18, d: 0 };
      else if (w.k === 'flamer') {   // Flammenwerfer: Winkel und Kraft so wählen, dass der Strahl den Gegner trifft
        best = { ang: tx > t.x ? 30 : 150, pow: 50, d: 1e9 };
        for (let ang = tx > t.x ? 0 : 92; ang <= (tx > t.x ? 88 : 180); ang += 4) for (let pow = 10; pow <= 100; pow += 6) { let d = 1e9; for (const [px, py] of flamePath(t, ang, pow)) d = Math.min(d, Math.hypot(px - tx, py - ty)); if (d < best.d) best = { ang, pow, d }; }
      }
      else if (w.k === 'mark') best = { ang: t.markA, pow: 60, d: 0 };
      else if (w.k === 'beam') { const [px, py] = pivot(t); best = { ang: clamp(Math.atan2(py - ty, tx - px) * 180 / Math.PI, 0, 180), pow: 60, d: 0 }; }
      else {
        const bar = !w.nograv && ['std', 'bounce', 'roll', 'timer'].includes(w.k) && barrels.find((b) => Math.abs(b.x - tgt.x) < 75 && Math.abs(b.y - tgt.y) < 70 && Math.abs(b.x - t.x) > 170 && !mates.some((m) => Math.abs(m.x - b.x) < 110));
        if (bar && R() < 0.65) { tx = bar.x; ty = bar.y - 14; pop(t.x, t.y - 100, 'Ziel: Knallfass!', '#e0483e'); }
        best = arcBest(w);
      }
      function arcBest(w) {
        let best = null; const left = tx < t.x;
        const [qx, qy] = pivot(t), da0 = Math.atan2(qy - ty, tx - qx) * 180 / Math.PI, da = da0 < -90 ? da0 + 360 : da0;   // gerade Schüsse (Präzisionsgewehr): fein um die direkte Linie suchen, auch flach (0–8°)
        const A0 = w.nograv ? clamp(da - 10, angLo(t), angHi(t)) : left ? 92 : 8, A1 = w.nograv ? clamp(da + 10, angLo(t), angHi(t)) : left ? 172 : 88, AS = w.nograv ? 0.5 : 2, P0 = w.nograv ? 60 : 16;
        for (let ang = A0; ang <= A1; ang += AS) for (let pow = P0; pow <= 100; pow += w.nograv ? 100 : 2) {
          const r = sim(t, ang, pow, w); let d = Math.hypot(r.x - tx, r.y - ty);
          if (r.tank === tgt) d = 0; else if (r.out) d += 200;
          for (const m of [...mates, t]) if (Math.hypot(r.x - m.x, r.y - m.y + 10) < w.r + 30) d += 600;
          if (!best || d < best.d) best = { d, ang, pow };
        }
        return best;
      }
      if (t.cls === 'sniper' && w.nograv && best.d > 60 && t.fuel >= 4) { const reach = t.fuel * FUEL_PX * 0.8, ey = tgt.y - 12 * tgt.scale; let gx = null; for (let d = 40; d <= reach && gx == null; d += 40) for (const sx of [t.x + d, t.x - d]) { if (sx < 30 || sx > TW - 30 || !dryAt(sx, 10)) continue; const sy = gAt(sx) - 26; let ok = true; for (let k = 0.1; k < 0.95 && ok; k += 0.02) if (solidAt(sx + (tgt.x - sx) * k, sy + (ey - sy) * k)) ok = false; if (ok) { gx = sx; break; } } if (gx != null && cpuApproach(t, gx)) return; }   // Sniper: Stelle mit freier Sicht suchen
      if (best.d > 150 && (t.cls || t.boss) && !force && w.k !== 'heal' && cpuApproach(t, tgt.x - (Math.sign(tgt.x - t.x) || 1) * 260)) return;
      // Bosskampf: nie ins Leere schießen. Geht kein Treffer, lieber bauen oder den Zug beenden
      if (mode.coop && !t.boss && w.k !== 'heal' && !w.heal && best.d > Math.max(60, (w.r || 20) * 1.2)) {   // andere Waffe mit Bogen probieren (z. B. Sniper hinter Hügel)
        for (const alt of attack.filter((id) => id !== wid && t.ammo[id] > 0 && !W[id].nograv && ['std', 'snipe', 'bounce', 'roll', 'timer'].includes(W[id].k)).slice(0, 3)) { const b2 = arcBest(W[alt]); if (b2 && b2.d <= Math.max(60, (W[alt].r || 20) * 1.2)) { wid = alt; w = W[alt]; best = b2; break; } }
      }
      if (mode.coop && !t.boss && w.k !== 'heal' && !w.heal && best.d > Math.max(60, (w.r || 20) * 1.2)) {
        pop(t.x, t.y - 90, 'Kein freier Schuss', t.p.color);
        if (t.bt !== turnsDone && !build && (t.cls === 'dwarf' ? startBuild(t, 'boss', cpuAim) : cpuGuard(t, null))) return;
        endActs(); return;
      }
      if (best.d > 400 && w.k !== 'heal' && !force) wid = t.base;
      t.w = wid;
      const err = [0, 16, 8, 3.5, 1.2][aimLv(t)] * (best.d > 80 ? 1.4 : 1);
      const goalA = clamp(best.ang + (R() - 0.5) * err * 0.6, angLo(t), angHi(t)), goalP = clamp(best.pow + (R() - 0.5) * err, 10, 100);
      const a0 = t.ang, p0 = t.pow; let k = 0;
      const anim = () => { if (over) return; k = Math.min(1, k + 0.07); t.ang = a0 + (goalA - a0) * k; t.pow = p0 + (goalP - p0) * k; syncCtrl(); if (k < 1) later(anim, 30); else later(shoot, 350); };
      anim();
    }

    // ---------- Zeichnen ----------
    // ---------- Himmel: Abendlicht, Sonne/Mond, Bergketten mit Parallaxe, weiche Wolken ----------
    const mood = moodOf(map), HOR = OFF + THL * 0.5, skySeed = Math.floor(R() * 1e6);
    let skyCan = null, skyKey = '', cloudSp = null;
    const soilCols = [mix(map.soil[0], mood.sky[2], 0.22), mix(mix(map.soil[1], mood.sky[1], 0.35), '#000000', 0.3), mix(map.soil[1], mood.sky[0], 0.75)];
    function drawSky(tm) {
      const cloudy = raining() || wx === 'storm' || wx === 'fog' || wx === 'thunder', dpr = C.dpr * U, key = `${VW}|${TH}|${dpr.toFixed(2)}|${cloudy}`;
      // hohe Karten: Himmel hängt am Bildschirm (leichte Parallaxe) statt über die ganze Kartenhöhe gezogen zu werden
      const SH = KT > 1 ? Math.round(VH * 1.25) : TH, hz = KT > 1 ? VH * 0.6 : HOR, sy0 = KT > 1 ? camY - (SH - VH) * clamp(camY / Math.max(1, TH - VH), 0, 1) : 0;
      if (key !== skyKey) { skyKey = key; skyCan = makeSky(mood, VW, SH, hz, Math.min(dpr, 2), skySeed, { cloudy }); }
      x.save(); x.translate(0, sy0);
      x.drawImage(skyCan, camX, 0, VW, SH);
      if (wx === 'thunder' && flash > 0) { x.fillStyle = `rgba(220,230,255,${flash * 0.3})`; x.fillRect(camX, 0, VW, SH); }
      drawMountains(x, mood, camX, VW, SH, hz, skySeed % 1000);
      if (cloudy) { x.fillStyle = wx === 'storm' ? 'rgba(120,80,40,.18)' : rgba(mix(mood.sky[0], '#000000', 0.3), 0.32); x.fillRect(camX - 20, -40, VW + 40, SH + 80); }
      x.restore();
      // Wolken (Bild-Sprites, ziehen mit dem Wind)
      if (!cloudSp) cloudSp = [0, 1, 2].map((k) => cloudSprite(mood, skySeed + k * 77, dark));
      x.globalAlpha = cloudy ? 0.95 : 0.8;
      for (const c of clouds) {
        const cx = ((c.x + tm / 1000 * wind * 30 * (0.5 + c.s)) % (TW + 400) + TW + 400) % (TW + 400) - 200, s = c.s * (cloudy ? 1.5 : 1.1);
        if (cx + 320 * s < camX || cx > camX + VW) continue;
        x.drawImage(cloudSp[c.k % 3], cx, c.y - 40 * s, 320 * s, 90 * s);
      }
      x.globalAlpha = 1;
    }
    const vA = (st) => Math.max(0, Math.floor((camX - 60) / st) * st), vB = () => Math.min(TW, Math.ceil(camX + VW + 60));
    function groundPath() { const a = vA(2), b = vB(); x.beginPath(); x.moveTo(a ? a : -40, TH + 40); x.lineTo(a ? a : -40, ground[a]); for (let i = a; i < b; i += 2) x.lineTo(i, ground[i]); const e = b >= TW ? TW + 40 : b; x.lineTo(e, ground[Math.min(TW - 1, b)]); x.lineTo(e, TH + 40); x.closePath(); }
    // Höhlen als Teilpfade (mit evenodd werden sie zu Löchern)
    function caveRuns() { const out = []; let a = -1; for (let i = 0; i <= TW; i++) { const c = i < TW && hasCave(i); if (c && a < 0) a = i; else if (!c && a >= 0) { out.push([a, i - 1]); a = -1; } } return out; }
    const cT = (i) => Math.max(cTop[i], ground[i]);
    function cavePath(runs = caveRuns()) { const e = map.float ? 2.5 : 0; for (const [a, b] of runs) { x.moveTo(a - e, cT(a)); for (let i = a; i <= b; i += 2) x.lineTo(i, cT(i)); x.lineTo(b + e, cT(b)); x.lineTo(b + e, cBot[b] + e * 4); for (let i = b; i >= a; i -= 2) x.lineTo(i, cBot[i] + e * 4); x.lineTo(a - e, cBot[a] + e * 4); x.closePath(); } }
    // Oberflächenlinie; bei schwebenden Inseln keine senkrechten Striche an den Inselkanten
    // Kante mit Höhle daneben (Inselrand, Bunker-Scharte): Linie unterbrechen, die festen Teile zeichnet drawGround extra
    const brk = (a, b) => { if (Math.abs(ground[a] - ground[b]) <= (map.float ? 50 : 20)) return false; if (map.float) return true; const lo = Math.max(ground[a], ground[b]) + 2; return (hasCave(a) && cTop[a] < lo) || (hasCave(b) && cTop[b] < lo); };
    function sline(dy, step = 3) { const i0 = Math.max(0, Math.floor((camX - 60) / step) * step), i1 = Math.min(TW, camX + VW + 60); let pen = false; for (let i = i0; i < i1; i += step) { const y = ground[i] + dy, gx = Math.floor(i / GC); if (grainsOn && gTop[gx] < GH && gTop[gx] * GC < ground[i] - 1) { pen = false; continue; } if (!pen || brk(i - step, i)) x.moveTo(i, y); else x.lineTo(i, y); pen = true; } }
    function drawCaves() {
      const runs = caveRuns(); if (!runs.length) return;
      if (!map.float) return;   // Höhlen-Rückwand ist jetzt im Pixel-Bild
      x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
      if (!map.float) {
        // Rückwand der Höhle: dunkle Erde mit weichem Schatten an der Decke
        x.beginPath(); cavePath(runs); x.fillStyle = mix(soilCols[2], '#000000', 0.45); x.fill();
        x.save(); x.beginPath(); cavePath(runs); x.clip();
        x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 16; x.beginPath(); for (const [a, b] of runs) { x.moveTo(a, cT(a) + 3); for (let i = a; i <= b; i += 3) x.lineTo(i, cT(i) + 3); } x.stroke();
        x.strokeStyle = dark ? 'rgba(255,255,255,.05)' : 'rgba(255,240,220,.12)'; x.lineWidth = 1.2; x.beginPath(); for (let d = -TH; d < TW; d += 13) { x.moveTo(d, TH); x.lineTo(d + TH, 0); } x.stroke();
        x.restore();
        x.strokeStyle = rgba(mood.rim, 0.35); x.lineWidth = 1.6; x.beginPath(); cavePath(runs); x.stroke();
      } else {
        // schwebende Inseln: Unterseite mit Kante und Wurzeln
        x.strokeStyle = ink; x.lineWidth = 2.4; x.beginPath(); for (const [a, b] of runs) { x.moveTo(a, cTop[a]); for (let i = a; i <= b; i += 3) x.lineTo(i, cTop[i]); } x.stroke();
        x.strokeStyle = dark ? 'rgba(160,200,140,.5)' : 'rgba(70,110,50,.55)'; x.lineWidth = 1.6; x.beginPath();
        for (const [a, b] of runs) for (let i = a + 8; i < b - 8; i += 23) { if (cTop[i] - ground[i] < 30) continue; const l = 10 + (i * 7 % 13); x.moveTo(i, cTop[i] - 1); x.quadraticCurveTo(i + 4, cTop[i] + l * 0.6, i - 2, cTop[i] + l); } x.stroke();
      }
      x.restore();
    }

    // ---------- Erde als Pixel: Gelände im gleichen Zellen-Raster wie Sand und Wasser (GC px je Zelle) ----------
    let eCan = null, eCtx = null, eImg = null, eU = null, ePal = null, eSG = null, eST = null, eSB = null, eSC = null;
    const eSteep = (i) => { const g = ground[i], l = ground[Math.max(0, i - GC * 2)], r = ground[Math.min(TW - 1, i + GC * 2)]; return Math.max(l - g, r - g, g - l, g - r) > GC * 4.5; };   // steile Wand: kein Gras/Schnee drauf
    const eCov = (gx, i) => grainsOn && ((gTop[gx] < GH && gTop[gx] * GC < ground[i] - 1) || (lavaOn && wTop[gx] < GH && wTop[gx] * GC < ground[i] - 1 && G[clamp(Math.floor((ground[i] - 2) / GC), 0, GH - 1) * GW + gx] === LAV));   // Sand liegt auf der Erde: kein Gras darunter
    const eHex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const eU32 = ([r, g, b], a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    const eMixA = (p, q, t) => p.map((v, k) => Math.round(v + (q[k] - v) * t));
    function ePalette() {
      const s0 = eHex(soilCols[0]), s1 = eHex(soilCols[1]), s2 = eHex(soilCols[2]), top = eHex(mix(map.top, mood.rim, 0.25)), rim = eHex(mood.rim), cave = eHex(map.spawnCave ? mix(soilCols[2], '#06070d', 0.78) : mix(soilCols[2], '#000000', 0.45));   // Riesenhöhle: Rückwand deutlich dunkler als der Boden
      const N = 48, soil = [], shades = [0, 0.05, -0.05, 0.09];
      for (let k = 0; k < N; k++) { const t = k / (N - 1), c = t < 0.45 ? eMixA(s0, s1, t / 0.45) : eMixA(s1, s2, (t - 0.45) / 0.55); soil.push(c); }
      const sh = (c, f) => (f >= 0 ? eMixA(c, [255, 255, 255], f) : eMixA(c, [0, 0, 0], -f));
      return { N, soil: soil.map((c) => shades.map((f) => eU32(sh(c, f)))), band: soil.map((c) => eU32(sh(c, 0.07))), stone: soil.map((c) => eU32(sh(c, -0.16))),
        top: [0, 0.08, -0.08, 0.14].map((f) => eU32(sh(top, f))), topD: [0, 0.06, -0.06, 0.1].map((f) => eU32(sh(eMixA(top, s0, 0.5), f))),
        rim, cave: [0, 0.04, -0.06, 0.02].map((f) => eU32(sh(cave, f))), caveTop: eU32(sh(cave, -0.25)) };
    }
    function eHash(a, b) { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
    // ---------- Riesenhöhle: Tropfsteine, Lianen, Leuchtpilze (nur Aussehen, gehören zur Höhlenwand) ----------
    // Sie hängen an der ursprünglichen Decke bzw. stehen auf dem ursprünglichen Boden; wird die Stelle weggesprengt, sind sie weg.
    let deco = null, cT0 = null, cB0 = null, DC = null;
    // Lianen: Seil aus Punkten (Verlet), hängt an der Decke, schwingt, wird von Explosionen zerrissen und fällt ab; Tropfsteine tropfen
    const VSEG = 6; let vines = [], stals = [], drips = [], lifeT = 0, moleFx = [];
    function caveLifeStep(dt) {
      if (!vines.length && !stals.length) return;
      dt = Math.min(dt, 1 / 30); lifeT += dt; const G2 = 520 * dt * dt;
      for (const v of vines) {
        if (v.on && !(hasCave(v.ai) && Math.abs(cTop[v.ai] - cT0[v.ai]) < 6)) v.on = false;   // Decke weg: Liane fällt ab
        const P = v.pts, wo = windV ? windF(P[P.length >> 1].x, P[P.length >> 1].y) : 0, sway = v.on ? (Math.sin(lifeT * 1.2 + v.ph) * (6 + Math.abs(windV) * 14 * wo) + windV * 40 * wo) * dt * dt : 0;   // Wind (mit Böen) drückt die Liane, in der Höhle schwächer
        let moving = false;
        for (let k = 0; k < P.length; k++) {
          const p = P[k]; if (k === 0 && v.on) { p.x = p.px = v.ax; p.y = p.py = cTop[v.ai]; continue; }
          const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985; p.px = p.x; p.py = p.y; p.x += vx + sway; p.y += vy + G2;
          if (Math.abs(vx) + Math.abs(vy) > 0.15) moving = true;
        }
        for (let it = 0; it < 4; it++) for (let k = 1; k < P.length; k++) {
          const a = P[k - 1], b = P[k], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, f = (d - VSEG) / d;
          if (k === 1 && v.on) { b.x -= dx * f; b.y -= dy * f; } else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; }
        }
        for (let k = v.on ? 1 : 0; k < P.length; k++) {
          const p = P[k];
          for (const t of T) if (!t.dead && Math.abs(p.x - t.x) < 24 * t.scale && p.y > t.y - 30 * t.scale && p.y < t.y + 2) { p.x = t.x + Math.sign(p.x - t.x || 1) * 24 * t.scale; }   // Panzer schiebt die Liane zur Seite
          for (const sh of shells) if (!sh.dead && Math.abs(p.x - sh.x) < 10 && Math.abs(p.y - sh.y) < 10) { p.px -= (sh.vx || 0) * 0.004; p.py -= (sh.vy || 0) * 0.004; }   // Geschoss streift die Liane
          if (solidAt(p.x, p.y)) { const f = floorAt(p.x, p.y - 8); if (p.y > f - 1) { p.y = f - 1; p.px = p.x - (p.x - p.px) * 0.4; p.py = p.y; } }
        }
        if (!v.on) { v.rest = moving ? 0 : v.rest + dt; }
      }
      vines = vines.filter((v) => (v.on || v.rest < 9) && v.pts.length >= 2 && v.pts[0].y < TH + 40);
      for (const q of stals) { if (!(hasCave(q.i) && Math.abs(cTop[q.i] - cT0[q.i]) < 6)) continue; q.cd -= dt; if (q.cd <= 0 && drips.length < 80) { q.cd = 1.4 + Math.random() * 2.8; drips.push({ x: q.x + (Math.random() - 0.5) * 2, y: q.tip, vy: 0 }); } }   // Tropfstein tropft
      for (const d of drips) { d.vy += 700 * dt; d.y += d.vy * dt; const f = floorAt(d.x, d.y - 4); if (d.y >= f) { d.dead = true; for (let k = 0; k < 3; k++) parts.push({ x: d.x, y: f - 1, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 60, t: 0, life: 0.35, kind: 'drop', c: '#8fc4ee', r: 1.1 }); } }
      if (drips.some((d) => d.dead)) drips = drips.filter((d) => !d.dead);
    }
    // Explosion: Lianen im Umkreis reißen (Stücke darunter fallen ab), Nachbarn werden weggeschleudert
    function vineHit(cx, cy, r) {
      if (!vines.length || !(r > 0)) return; const out = [];
      for (const v of vines) {
        const P = v.pts, hit = P.map((p) => Math.hypot(p.x - cx, p.y - cy) < r + 4);
        for (const p of P) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1; if (d < r * 2.2) { const im = 5 * (1 - d / (r * 2.2)); p.px -= dx / d * im; p.py -= dy / d * im; } }
        if (!hit.some(Boolean)) { out.push(v); continue; }
        P.forEach((p, k) => { if (hit[k] && Math.random() < 0.5) parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 120, t: 0, life: 0.7, kind: 'chunk', r: 1.5, rot: 0, c: '#3f8a48' }); });
        let run = [], first = true;
        const flush = () => { if (run.length >= 2) out.push(first && v.on ? { ...v, pts: run } : { ...v, on: false, rest: 0, fl: false, pts: run }); else if (run.length && !(first && v.on)) {} run = []; };
        for (let k = 0; k < P.length; k++) { if (hit[k]) { flush(); first = false; continue; } run.push(P[k]); }
        if (run.length >= 2) out.push(first && v.on ? { ...v, pts: run } : { ...v, on: false, rest: 0, pts: run });
      }
      vines = out;
    }
    function drawCaveLife() {
      if (!vines.length && !drips.length) return;
      const x0 = camX - 20, x1 = camX + VW + 20, sn = (v) => Math.floor(v / 3) * 3;
      for (const v of vines) {
        const P = v.pts; if (P[0].x < x0 - 40 || P[0].x > x1 + 40) continue;
        const a = v.on ? 1 : Math.max(0, 1 - Math.max(0, v.rest - 6) / 3); x.globalAlpha = a;
        for (let k = 1; k < P.length; k++) {
          const p = P[k - 1], q = P[k];
          for (let s2 = 0; s2 <= 2; s2++) { const px = p.x + (q.x - p.x) * s2 / 2, py = p.y + (q.y - p.y) * s2 / 2; x.fillStyle = (k + s2) & 2 ? '#2f6b3a' : '#3f8a48'; x.fillRect(sn(px), sn(py), 3, 3); }
          if (k % 2 === 0) { const side = (k >> 1) & 1 ? 1 : -1; x.fillStyle = '#5fae55'; x.fillRect(sn(q.x + side * 4), sn(q.y), 3, 3); x.fillStyle = '#7fcf63'; x.fillRect(sn(q.x + side * 7), sn(q.y - 2), 3, 3); }
        }
        if (v.fl) { const e = P[P.length - 1]; x.fillStyle = '#e46aa8'; x.fillRect(sn(e.x) - 3, sn(e.y) + 3, 3, 3); x.fillRect(sn(e.x) + 3, sn(e.y) + 3, 3, 3); x.fillRect(sn(e.x), sn(e.y) + 6, 3, 3); x.fillStyle = '#ffd36a'; x.fillRect(sn(e.x), sn(e.y) + 3, 3, 3); }
      }
      x.globalAlpha = 1; x.fillStyle = '#8fc4ee';
      for (const d of drips) if (d.x > x0 && d.x < x1) x.fillRect(Math.round(d.x) - 1, Math.round(d.y) - 2, 2, 4);
    }
    function decoInit() {
      deco = new Map(); cT0 = Float32Array.from(cTop); cB0 = Float32Array.from(cBot);
      const add = (f, a, b) => { for (let gx = Math.max(0, Math.floor(a / GC)); gx <= Math.min(GW - 1, Math.floor(b / GC)); gx++) { let l = deco.get(gx); if (!l) deco.set(gx, l = []); l.push(f); } };
      const big = (i) => i > 2 && i < TW - 3 && darkC[i] && cB0[i] - cT0[i] > 120;
      const hs = (n, k) => (eHash(n * 31 + k, 9173) % 10000) / 10000;
      const col = (h) => eU32(eHex(h));
      DC = { st: [col('#b8ad98'), col('#9c927f'), col('#7d7464'), col('#d6ccb6'), col('#5f584c')], vine: [col('#2f6b3a'), col('#3f8a48'), col('#5fae55'), col('#7fcf63')], fl: col('#e46aa8'), stem: col('#cfd8d2'), cap: [col('#3fe0d0'), col('#8ff5ea'), col('#1fa89c')] };
      for (let x = 24, n = 0; x < TW - 24; n++) {
        x += 30 + hs(n, 1) * 62; const i = Math.round(x); if (!big(i) || !big(i - 14) || !big(i + 14)) continue;
        const k = hs(n, 2), H = cB0[i] - cT0[i];
        if (k < 0.38) { const w = 6 + hs(n, 3) * 11, len = Math.min(H * 0.38, 22 + hs(n, 4) * 75); add({ t: 'ct', x, w, len, tip: cT0[i] + len }, x - w, x + w); stals.push({ x, i, tip: cT0[i] + len, cd: hs(n, 12) * 3 }); }   // Tropfstein von der Decke
        else if (k < 0.66) { const len = Math.min(H * 0.6, 45 + hs(n, 5) * 160), np = Math.max(4, Math.round(len / VSEG)), ay = cT0[i]; vines.push({ ax: x, ai: i, on: true, ph: hs(n, 6) * 6, fl: hs(n, 7) < 0.5, rest: 0, pts: Array.from({ length: np }, (_, q) => ({ x, y: ay + q * VSEG, px: x, py: ay + q * VSEG })) }); }   // Liane (mit Physik)
        else if (k < 0.86) { const w = 7 + hs(n, 8) * 12, len = Math.min(H * 0.3, 14 + hs(n, 9) * 46); add({ t: 'cm', x, w, len, tip: cB0[i] - len }, x - w, x + w); }   // Tropfstein vom Boden
        else for (let q = 0; q < 2 + (hs(n, 10) * 3 | 0); q++) { const mx = x + (q - 1) * (7 + hs(n, 11 + q) * 5), h = 4 + hs(n, 15 + q) * 7, cw = 4 + hs(n, 20 + q) * 3; add({ t: 'm', x: mx, h, cw }, mx - cw - 1, mx + cw + 1); }   // Leuchtpilze
      }
    }
    function decoPix(gx, py, i) {
      const l = deco.get(gx); if (!l) return 0;
      const px = gx * GC + 1.5, okT = Math.abs(cTop[i] - cT0[i]) < 6, okB = Math.abs(cBot[i] - cB0[i]) < 6;
      for (const f of l) {
        const dx = px - f.x, ax = Math.abs(dx);
        if (f.t === 'ct' && okT) { const u = ax / f.w; if (u >= 1) continue; const bot = f.tip - f.len * Math.pow(u, 0.65); if (py > bot) continue; const nb = bot - py < GC * 1.5; return u > 0.72 ? DC.st[4] : nb ? DC.st[3] : dx < -f.w * 0.25 ? DC.st[0] : dx > f.w * 0.3 ? DC.st[2] : DC.st[1]; }
        if (f.t === 'cm' && okB) { const u = ax / f.w; if (u >= 1) continue; const top = f.tip + f.len * Math.pow(u, 0.65); if (py < top) continue; return u > 0.72 ? DC.st[4] : py - top < GC * 1.5 ? DC.st[3] : dx < -f.w * 0.25 ? DC.st[0] : dx > f.w * 0.3 ? DC.st[2] : DC.st[1]; }
        if (f.t === 'v' && okT) { const dy = py - cTop[i]; if (dy < 0 || dy > f.len) continue; const vx = f.x + Math.sin(dy / 17 + f.ph) * 4;
          if (Math.abs(px - vx) < 1.8) return dy > f.len - 4 && f.fl ? DC.fl : DC.vine[(Math.floor(dy / 6) & 1)];
          const side = Math.floor(dy / 13) & 1 ? 1 : -1, ly = dy % 13; if (ly < 5 && dy > 8 && Math.abs(px - (vx + side * (3 + ly * 0.8))) < 2.2) return DC.vine[ly < 2 ? 2 : 3]; }
        if (f.t === 'm' && okB) { const rel = cBot[i] - py; if (rel < 0) continue; if (ax < 1.6 && rel < f.h) return DC.stem; if (rel >= f.h && rel < f.h + 5 && ax < f.cw * (1 - (rel - f.h) / 6)) return rel > f.h + 3 ? DC.cap[1] : ax > f.cw * 0.6 ? DC.cap[2] : DC.cap[0]; }
      }
      return 0;
    }
    let eTop = 0;
    function ePaintCol(gx) {
      const i = clamp(Math.round(gx * GC + 1.5), 0, TW - 1), g = ground[i], cv = hasCave(i), P = ePal, fl = !!map.float, cov = eCov(gx, i), stp = eSteep(i);
      const st = stones.filter((q) => Math.abs(q.x - (gx * GC + 1.5)) < 9);
      for (let gy = 0; gy < GH; gy++) {
        const py = gy * GC + 1.5, id = gy * GW + gx; let c = 0;
        if (py < g && bgTop && py > bgTop[i]) c = py < bgTop[i] + GC * 2 && hasCave(i) ? P.caveTop : P.cave[eHash(gx, gy) & 3];   // Loch/Schacht unter der Höhlendecke: Höhlenwand
        if (py >= g) {
          if (cv && py > cTop[i] && py < cBot[i]) { const nA = (j) => j >= 0 && j < TW && airC[j]; if (!fl && ((bgTop && py > bgTop[i]) || (!airC[i] && !(nA(i - GC) && nA(i + GC))))) { c = py < cTop[i] + GC * 2 ? P.caveTop : P.cave[eHash(gx, gy) & 3]; if (deco) { const dc = decoPix(gx, py, i); if (dc) c = dc; } } }   // Höhle: dunkle Rückwand
          else {
            const hh = eHash(gx, gy), v = hh & 3, fly = cv && airC[i];   // fly: schwebende Plattform (Zwerge): Gras bleibt unten am alten Boden
            const below = cv && py >= cBot[i], d = below ? py - cBot[i] : py - g;
            if (fly && !below) { const k = clamp(Math.round((py - eTop) / Math.max(1, TH - eTop) * (P.N - 1)), 0, P.N - 1); c = P.soil[k][v]; if (py - g < 4) { const r0 = c & 255, g0 = (c >> 8) & 255, b0 = (c >> 16) & 255; c = eU32([r0 + (P.rim[0] - r0) * 0.3, g0 + (P.rim[1] - g0) * 0.3, b0 + (P.rim[2] - b0) * 0.3].map(Math.round)); } }
            else if (d < 6 && !cov && !(bgTop && g > bgTop[i] + 4) && (below ? airC[i] : !stp)) c = P.top[v]; else if (d < 9 && !cov && !(bgTop && g > bgTop[i] + 4) && (below ? airC[i] : !stp)) c = P.topD[v];
            else {
              const k = clamp(Math.round((py - eTop) / Math.max(1, TH - eTop) * (P.N - 1)), 0, P.N - 1);
              const bd = (d + Math.sin(i / 47 + Math.floor(d / 36) * 2) * 6) % 36;
              c = bd < 2.5 && d < 200 ? P.band[k] : P.soil[k][v];
              if (bgTop && d < 3 && (below || g > bgTop[i] + 4)) c = P.top[v] === undefined ? c : P.band[Math.max(0, k - 8)];   // Höhlenboden: helle Kante
              for (const q of st) { const dx = (gx * GC + 1.5 - q.x) / (q.r * 1.4), dy = (py - (g + q.d)) / q.r; if (dx * dx + dy * dy < 1) { c = P.stone[k]; break; } }
              if (d < 26) { const f = 0.16 * (1 - d / 26), r0 = c & 255, g0 = (c >> 8) & 255, b0 = (c >> 16) & 255; c = eU32([r0 + (P.rim[0] - r0) * f, g0 + (P.rim[1] - g0) * f, b0 + (P.rim[2] - b0) * f].map(Math.round)); }
              else if (d > 40 && d < 90) { const f = 1 - 0.09 * Math.sin((d - 40) / 50 * Math.PI), r0 = c & 255, g0 = (c >> 8) & 255, b0 = (c >> 16) & 255; c = eU32([r0 * f, g0 * f, b0 * f].map(Math.round)); }
            }
          }
        }
        eU[id] = c;
      }
    }
    // jedes Bild: geänderte Spalten neu malen (Krater, Bauen, Beben ...)
    function eSync() {
      if (!eCan) {
        eCan = document.createElement('canvas'); eCan.width = GW; eCan.height = GH; eCtx = eCan.getContext('2d'); eImg = eCtx.createImageData(GW, GH); eU = new Uint32Array(eImg.data.buffer);
        ePal = ePalette(); if (bgTop && !deco) decoInit(); eSG = new Float32Array(GW).fill(-1); eST = new Float32Array(GW); eSB = new Float32Array(GW); eSC = new Uint8Array(GW);
        eTop = TH; for (let i = 0; i < TW; i += 8) eTop = Math.min(eTop, ground[i]);
      }
      let a = -1, b = -1;
      for (let gx = 0; gx < GW; gx++) {
        const i = clamp(Math.round(gx * GC + 1.5), 0, TW - 1);
        const cov = (eCov(gx, i) ? 1 : 0) | (eSteep(i) ? 2 : 0);
        if (eSG[gx] !== ground[i] || eST[gx] !== cTop[i] || eSB[gx] !== cBot[i] || eSC[gx] !== cov) { eSG[gx] = ground[i]; eST[gx] = cTop[i]; eSB[gx] = cBot[i]; eSC[gx] = cov; ePaintCol(gx); if (a < 0) a = gx; b = gx; }
      }
      if (a >= 0) eCtx.putImageData(eImg, 0, 0, a, 0, b - a + 1, GH);
    }
    function drawGround() {
      const soil = soilCols;
      eSync();
      { const a0 = clamp(Math.floor(camX / GC) - 1, 0, GW - 1), b0 = clamp(Math.ceil((camX + VW) / GC) + 1, a0 + 1, GW); x.save(); x.imageSmoothingEnabled = false; x.drawImage(eCan, a0, 0, b0 - a0, GH, a0 * GC, 0, (b0 - a0) * GC, GH * GC); x.restore(); }
      x.save(); x.beginPath(); x.rect(-60, -60, TW + 120, TH + 120); cavePath(); x.clip('evenodd');
      x.save(); groundPath(); x.clip();
      // Brandflecken an Einschlägen
      if (sandOn) drawSandLayer();
      for (const q of scorches) { const g2 = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * 1.35); g2.addColorStop(0, dark ? 'rgba(0,0,0,.45)' : 'rgba(45,28,12,.38)'); g2.addColorStop(0.7, dark ? 'rgba(0,0,0,.18)' : 'rgba(45,28,12,.14)'); g2.addColorStop(1, 'rgba(45,28,12,0)'); x.fillStyle = g2; x.fillRect(q.x - q.r * 1.4, q.y - q.r * 1.4, q.r * 2.8, q.r * 2.8); }
      // Tiefe: weicher Schatten unter der Oberfläche
      x.lineJoin = 'round';
      // nasser Boden bei Regen
      if (wetK > 0.01) { x.fillStyle = `rgba(20,35,60,${0.2 * wetK})`; x.fillRect(-40, 0, TW + 80, TH + 40); }
      x.restore(); x.restore();
      drawCaves();
      // Oberfläche
      const topC = mix(map.top, mood.rim, 0.35);
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.globalCompositeOperation = 'lighter'; x.strokeStyle = rgba(mood.rim, 0.1); x.lineWidth = 22; x.beginPath(); sline(0); x.stroke(); x.strokeStyle = rgba(mood.rim, 0.16); x.lineWidth = 9; x.beginPath(); sline(0); x.stroke(); x.globalCompositeOperation = 'source-over';
      if (sandOn) { x.strokeStyle = sandCol()[2]; x.lineWidth = 9; x.beginPath(); sandRunsLine(4); x.stroke(); }
      // Grashalme
      if (['meadow', 'twin', 'steps'].includes(map.id)) { x.strokeStyle = topC; x.lineWidth = 1.6; x.beginPath(); for (let i = 4; i < TW; i += 13) { const g = hasCave(i) && airC[i] ? cBot[i] : ground[i], gx = clamp(Math.floor(i / GC), 0, GW - 1); if (eCov(gx, i) || eSteep(i)) continue; x.moveTo(i, g + 2); x.lineTo(i - 2, g - 6 - (i * 7 % 5)); x.moveTo(i + 3, g + 2); x.lineTo(i + 5, g - 5 - (i * 3 % 4)); } x.stroke(); }
      if (wetK > 0.05) { x.strokeStyle = `rgba(200,230,255,${0.55 * wetK})`; x.lineWidth = 1.4; x.beginPath(); sline(1.5); x.stroke(); }
    }
    function drawProps(tm) {
      x.lineCap = 'round'; x.lineJoin = 'round';
      for (const q of props) {
        if (q.gone) continue;
        // fest im Boden: tiefster Punkt unter dem Fuß, fällt nur nach unten, wird zugeschüttet, wenn Erde drüber kommt
        const hw = 8 * q.s, nb = Math.max(gAt(q.x - hw), gAt(q.x), gAt(q.x + hw));
        if (q.y == null) q.y = nb; else if (nb > q.y) q.y = Math.min(nb, q.y + 5); else if (nb < q.y - 18) { if (q.cells) plantKill(q, 0.3); q.gone = true; continue; } else q.y = nb;
        const g = q.y; if (g > hazardY() - 4 || (!q.cells && poolDepth(q.x) > 3)) continue;
        if (T.some((t) => !t.dead && Math.abs(t.x - q.x) < 34 * t.scale)) continue;   // nie hinter einem Panzer
        const sl = (gAt(q.x + 6) - gAt(q.x - 6)) / 12; if (Math.abs(sl) > 1.4) continue;
        const sw = Math.sin(tm / 1100 + q.x) * (wx === 'storm' ? 3 : wx === 'rain' || wx === 'thunder' ? 1.6 : 0.8);
        x.save(); x.translate(q.x, g + 4); x.scale(q.s * q.f, q.s); x.strokeStyle = ink; x.lineWidth = 1.6; x.globalAlpha = dark ? 0.85 : 1;
        const blob = (cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); x.stroke(); };
        const k = q.k;
        if (k === 'tree') { x.fillStyle = '#a87a4a'; x.fillRect(-2.5, -18, 5, 18); x.strokeRect(-2.5, -18, 5, 18); blob(sw, -26, 11, '#4fae5a'); blob(-7 + sw, -20, 7, '#3f9a4b'); blob(7 + sw, -21, 7, '#5cbf63'); }
        else if (k === 'bush') { blob(-6, -5, 7, '#3f9a4b'); blob(5, -6, 8, '#4fae5a'); blob(0, -10, 6, '#5cbf63'); }
        else if (k === 'flower') { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(sw, -8, sw, -14); x.stroke(); blob(sw, -16, 3.5, ['#ff6b8a', '#f2b632', '#a46bff'][Math.round(q.x) % 3]); }
        else if (k === 'pine') { x.fillStyle = '#7a5a35'; x.fillRect(-2, -8, 4, 8); [[-13, -8, -24], [-10, -18, -34], [-7, -28, -42]].forEach(([w0, y0, y1]) => { x.fillStyle = '#2f7a4b'; x.beginPath(); x.moveTo(w0 + sw * 0.3, y0); x.lineTo(sw, y1); x.lineTo(-w0 + sw * 0.3, y0); x.closePath(); x.fill(); x.stroke(); }); if (wx === 'snow' || map.id === 'glacier' || map.id === 'peaks') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-4 + sw, -38); x.lineTo(sw, -42); x.lineTo(4 + sw, -38); x.closePath(); x.fill(); } }
        else if (k === 'cactus') { x.fillStyle = '#5c9e3f'; x.beginPath(); x.roundRect(-4, -30, 8, 30, 4); x.fill(); x.stroke(); x.beginPath(); x.roundRect(-13, -22, 6, 12, 3); x.fill(); x.stroke(); x.beginPath(); x.roundRect(7, -26, 6, 10, 3); x.fill(); x.stroke(); }
        else if (k === 'rock') { x.fillStyle = dark ? '#6b6f7a' : '#a7a29a'; x.beginPath(); x.moveTo(-12, 0); x.lineTo(-9, -9); x.lineTo(-2, -13); x.lineTo(7, -10); x.lineTo(11, 0); x.closePath(); x.fill(); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.moveTo(-6, -9); x.lineTo(-1, -11); x.stroke(); }
        else if (k === 'dead') { x.strokeStyle = '#3a2f2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.moveTo(0, -16); x.lineTo(-8, -24); x.moveTo(0, -20); x.lineTo(7, -28); x.stroke(); }
        else if (k === 'flag') { x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -30); x.stroke(); x.fillStyle = '#e0483e'; x.beginPath(); x.moveTo(0, -30); x.lineTo(13 + sw, -26); x.lineTo(0, -22); x.closePath(); x.fill(); }
        else if (k === 'lamp') { x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -34); x.quadraticCurveTo(0, -38, 6, -38); x.stroke(); const on = dark || night || wx === 'fog' || wx === 'rain' || wx === 'thunder'; if (on) { x.fillStyle = 'rgba(255,220,120,.25)'; x.beginPath(); x.arc(7, -34, 14, 0, Math.PI * 2); x.fill(); } blob(7, -35, 3.5, on ? '#ffd84d' : '#f3eed9'); }
        else if (k === 'palm') { x.strokeStyle = '#8a6a3a'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(4, -18, 2 + sw, -36); x.stroke(); x.strokeStyle = '#2f9e5b'; x.lineWidth = 3; for (const a of [-2.6, -2, -1.2, -0.5]) { x.beginPath(); x.moveTo(2 + sw, -36); x.quadraticCurveTo(2 + sw + Math.cos(a) * 12, -36 + Math.sin(a) * 12 - 4, 2 + sw + Math.cos(a) * 20, -36 + Math.sin(a) * 6 + 6); x.stroke(); } }
        // Erdkragen: der Fuß steckt im Boden
        if (k !== 'flower') { x.globalAlpha = 1; x.fillStyle = shade(map.soil[1], dark ? -0.35 : -0.18); x.beginPath(); x.ellipse(0, -1, k === 'rock' || k === 'bush' ? 13 : 7, 3.2, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = shade(map.top, dark ? -0.2 : 0); x.fillRect(-6, -4, 2, 2); x.fillRect(4, -4, 2, 2); }
        x.restore();
      }
      x.globalAlpha = 1;
    }
    // Deko wird von Explosionen weggesprengt
    function blastProps(cx, cy, r) {
      for (const q of props) {
        if (q.gone || q.y == null) continue; const d = Math.hypot(q.x - cx, q.y - 14 * q.s - cy); if (d > r + 14 * q.s) continue;
        q.gone = true; const c = { tree: '#4fae5a', bush: '#3f9a4b', pine: '#2f7a4b', cactus: '#5c9e3f', palm: '#2f9e5b', rock: '#a7a29a', dead: '#3a2f2a' }[q.k] || '#8a6a3a';
        for (let k = 0; k < 10; k++) parts.push({ x: q.x + (R() - 0.5) * 16, y: q.y - R() * 24 * q.s, vx: (q.x - cx >= 0 ? 1 : -1) * (40 + R() * 160) + (R() - 0.5) * 60, vy: -100 - R() * 200, t: 0, life: 0.9, kind: 'chunk', r: 1.5 + R() * 2.5, rot: R() * 6, c: k % 3 ? c : '#7a5a35' });
      }
    }
    // Schnee als Pixel-Zellen im selben Raster wie Erde und Sand: pro Spalte ein Stapel weißer Zellen auf dem Boden
    function drawSnow(tm) {
      let any = false; for (let i = 0; i < TW; i += 6) if (snow[i] > 0.6) { any = true; break; }
      if (!any) return;
      const g0 = Math.max(0, Math.floor((camX - 6) / GC)), g1 = Math.min(GW - 1, Math.ceil((camX + VW + 6) / GC));
      const cTopC = dark ? '#f1f5fb' : '#ffffff', cMid = dark ? '#d4deec' : '#eef4fb', cLow = dark ? '#a9b8cf' : '#cfdcee', cRim = dark ? '#7f90ab' : '#9fb3cf';
      for (let gx = g0; gx <= g1; gx++) {
        const i = clamp(gx * GC + 1, 0, TW - 1), d = snow[i]; if (d < 1.2) continue;
        const h = Math.max(1, Math.round(d / GC)), gy0 = Math.floor(gAt(i) / GC), px = gx * GC;
        if (gy0 >= GH) continue;
        x.fillStyle = cRim; x.fillRect(px, gy0 * GC, GC, GC);   // Schatten am Übergang zum Boden
        x.fillStyle = cLow; x.fillRect(px, (gy0 - 1) * GC, GC, GC);
        if (h > 1) { x.fillStyle = cMid; x.fillRect(px, (gy0 - h) * GC, GC, (h - 1) * GC); }
        x.fillStyle = cTopC; x.fillRect(px, (gy0 - h) * GC, GC, GC);
      }
      // Glitzern: einzelne helle Zellen
      for (let k = 0; k < 26; k++) {
        const i = (k * 131 + 17) % TW; if (snow[i] < 3 || i < camX || i > camX + VW) continue; const a = Math.sin(tm / 380 + k * 2.1); if (a < 0.75) continue;
        const gx = Math.floor(i / GC), h = Math.max(1, Math.round(snow[i] / GC)), gy = Math.floor(gAt(i) / GC) - h;
        x.fillStyle = '#ffffff'; x.globalAlpha = 0.95; x.fillRect(gx * GC - GC, gy * GC, GC * 3, GC); x.fillRect(gx * GC, gy * GC - GC, GC, GC * 3); x.globalAlpha = 1;
      }
    }
    // ---------- Wasser & Lava: Wellen, Glanz, Schaum, Glühen, Blasen, Funken (jedes Bild, nur sichtbare Oberflächen) ----------
    let lBub = [], liqAcc = 0;
    function liqFxStep(dt) {
      if (!grainsOn) return;
      lBub = lBub.filter((b) => { b.t += dt; if (b.t >= b.life) { for (let k = 0; k < 4; k++) parts.push({ x: b.x, y: b.y - 2, vx: (Math.random() - 0.5) * 70, vy: -60 - Math.random() * 90, t: 0, life: 0.6, kind: 'ember', c: k & 1 ? '#ffd36a' : '#ff7a1e', r: 1.4 }); return false; } return G[Math.floor(b.y / GC) * GW + Math.floor(b.x / GC)] === LAV || G[(Math.floor(b.y / GC) + 1) * GW + Math.floor(b.x / GC)] === LAV; });
      liqAcc += dt; if (liqAcc < 0.05) return; liqAcc = 0;
      const a = clamp(Math.floor(camX / GC), 0, GW - 1), b = clamp(Math.ceil((camX + VW) / GC), a + 1, GW);
      for (let n = 0; n < 6; n++) {
        const gx = a + ((Math.random() * (b - a)) | 0), w = wTop[gx]; if (w >= GH) continue; const v = G[w * GW + gx], px = gx * GC + 1.5, py = w * GC;
        if (v === LAV) {
          if (Math.random() < 0.35 && lBub.length < 25) lBub.push({ x: px, y: py, t: 0, life: 0.5 + Math.random() * 0.7, r: 2 + Math.random() * 3 });   // Lava blubbert
          if (Math.random() < 0.5) parts.push({ x: px, y: py - 2, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 50, t: 0, life: 1 + Math.random(), kind: 'ember', c: Math.random() < 0.5 ? '#ffb02e' : '#ff6a1e', r: 1.2 });   // Funken steigen auf (Wind nimmt sie mit)
        } else if (v === WAT && Math.random() < 0.3) { let d = 0; while (d < 30 && G[(w + d + 1) * GW + gx] === WAT) d++; if (d > 8) parts.push({ x: px, y: (w + d) * GC, vx: 0, vy: -28 - Math.random() * 20, t: 0, life: Math.min(2.5, d * GC / 35), kind: 'bubble', r: 1 + Math.random() * 1.6 }); }   // Luftblasen aus der Tiefe
      }
    }
    function drawLiqFx(tm) {
      if (!grainsOn || !wCan) return;
      const a = clamp(Math.floor(camX / GC) - 1, 0, GW - 1), b = clamp(Math.ceil((camX + VW) / GC) + 1, a + 1, GW), T2 = tm / 1000;
      const amp = 0.6 + Math.min(3.2, Math.abs(windV) * 1.1), dir = windV >= 0 ? 1 : -1, cap = Math.abs(windV) > 1.3;
      x.save();
      for (let gx = a; gx < b; gx++) {
        const w = wTop[gx]; if (w >= GH || w < 1) continue; const v = G[w * GW + gx]; if (v !== WAT && v !== LAV) continue;
        const px = gx * GC, py = w * GC;
        if (v === WAT) {
          const f = windF(px + 1.5, py - 4), ph = gx * 0.42 - T2 * (1.8 + Math.abs(windV) * 1.2) * dir, h = Math.sin(ph) * amp * (0.35 + 0.65 * f) + Math.sin(ph * 2.3 + 1.7) * 0.5;
          x.fillStyle = dark ? 'rgba(150,205,255,.42)' : 'rgba(235,248,255,.6)'; x.fillRect(px, py - 1 - Math.max(0, h), GC, 2 + Math.abs(h));   // bewegte Oberfläche (mit Wind höhere Wellen)
          if (cap && f > 0.5 && Math.sin(ph) > 0.82) { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(px, py - 2 - h, GC, 2); }   // Schaumkronen bei Sturm
          else if (((gx * 7 + Math.floor(T2 * 3)) % 23) === 0) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(px, py, GC, 1.5); }   // Glitzern
        } else {
          const fl = 0.55 + 0.45 * Math.sin(T2 * 5 + gx * 1.7) * Math.sin(T2 * 2.3 + gx * 0.6);
          x.fillStyle = `rgba(255,140,40,${0.08 + 0.07 * fl})`; x.fillRect(px, py - 14, GC, 14);   // Hitze-Glühen über der Lava
          x.fillStyle = `rgba(255,${200 + 40 * fl | 0},90,${0.35 + 0.4 * fl})`; x.fillRect(px, py, GC, 2);   // flackernde, glühende Oberkante
        }
      }
      for (const q of lBub) { const k = q.t / q.life, r = q.r * (0.4 + k); x.fillStyle = 'rgba(255,90,20,.9)'; x.fillRect(Math.round(q.x - r), Math.round(q.y - r * 0.9), Math.round(r * 2), Math.round(r * 0.9)); x.fillStyle = 'rgba(255,220,120,.9)'; x.fillRect(Math.round(q.x - r * 0.4), Math.round(q.y - r * 0.8), Math.max(1, Math.round(r * 0.6)), 1.5); }
      x.restore();
    }
    function drawPools(tm) {
      if (wCan && grainsOn) {   // Wasserzellen (halb durchsichtig) + leuchtende Oberfläche
        const a = clamp(Math.floor(camX / GC) - 1, 0, GW - 1), b = clamp(Math.ceil((camX + VW) / GC) + 1, a + 1, GW);
        x.save(); x.imageSmoothingEnabled = false; x.drawImage(wpUse ? wLay : wCan, a, 0, b - a, GH, a * GC, 0, (b - a) * GC, GH * GC);
        x.globalCompositeOperation = 'lighter'; x.strokeStyle = dark ? 'rgba(120,190,255,.35)' : 'rgba(220,240,255,.55)'; x.lineWidth = 2; x.lineCap = 'round'; x.beginPath(); let pen = false;
        for (let gx = a; gx < b; gx++) { const w = wTop[gx]; const nr = (j) => j >= 0 && j < GW && wTop[j] < GH && Math.abs(wTop[j] - w) <= 2; if (w < GH && G[w * GW + gx] !== LAV && !(wpCov && wpCov[gx] === w) && ((nr(gx - 1) && nr(gx + 1)) || (nr(gx - 1) && nr(gx - 2)) || (nr(gx + 1) && nr(gx + 2)))) { const y = w * GC + 0.5 + Math.sin(gx * 0.5 + tm / 300) * 0.6; pen && Math.abs(w - wTop[gx - 1]) <= 2 ? x.lineTo(gx * GC + 1.5, y) : x.moveTo(gx * GC + 1.5, y); pen = true; } else pen = false; }
        x.stroke(); x.restore();
      }
      for (const q of ripples) { const k = q.t / (q.big ? 1.1 : 0.6), rr = (q.big ? 26 : 9) * (0.3 + k); x.strokeStyle = dark ? 'rgba(200,225,255,.7)' : 'rgba(255,255,255,.85)'; x.globalAlpha = 1 - k; x.lineWidth = q.big ? 2 : 1.2; x.beginPath(); x.ellipse(q.x, q.y, rr, rr * 0.28, 0, 0, Math.PI * 2); x.stroke(); }
      x.globalAlpha = 1;
    }
    function drawHazard(tm) {
      const surf = (y0, amp, sp) => (i) => y0 + Math.sin(i / 40 + tm / sp) * amp + Math.sin(i / 17 - tm / (sp * 0.7)) * amp * 0.35;
      const body = (f) => { x.beginPath(); x.moveTo(-40, TH + 40); for (let i = -40; i <= TW + 40; i += 8) x.lineTo(i, f(i)); x.lineTo(TW + 40, TH + 40); x.closePath(); };
      const line = (f) => { x.beginPath(); for (let i = -40; i <= TW + 40; i += 8) (i > -40 ? x.lineTo(i, f(i)) : x.moveTo(i, f(i))); };
      // Wasser (Meer)
      if (waterY < TH) {
        const wy = waterVis ?? waterY, amb = wx === 'storm' ? 6 : wx === 'rain' || wx === 'thunder' ? 4.5 : 3, wd = clamp(windV / 6, -1.5, 1.5);
        const f = (i) => wy + Math.sin(i / 40 + tm / 520 * (1 + wd * 0.3)) * amb + Math.sin(i / 17 - tm / 364) * amb * 0.35 + Math.sin(i / 93 + tm / 1300) * amb * 0.6 + waveAt(i);
        const v0 = Math.floor(camX) - 40, v1 = Math.ceil(camX + VW) + 40;
        const wbody = () => { x.beginPath(); x.moveTo(v0, TH + 40); for (let i = v0; i <= v1; i += 6) x.lineTo(i, f(i)); x.lineTo(v1, TH + 40); x.closePath(); };
        const wline = (dy) => { x.beginPath(); for (let i = v0; i <= v1; i += 6) (i > v0 ? x.lineTo(i, f(i) + dy) : x.moveTo(i, f(i) + dy)); };
        const gr = x.createLinearGradient(0, wy - 8, 0, TH);
        gr.addColorStop(0, 'rgba(90,210,255,.6)'); gr.addColorStop(0.08, 'rgba(30,130,210,.74)'); gr.addColorStop(1, rgba(mix(mood.sky[0], '#020c24', 0.4), 0.96));
        wbody(); x.fillStyle = gr; x.fill();
        x.save(); wbody(); x.clip();
        // Lichtstrahlen unter Wasser
        for (let k = 0; k < 6; k++) { const bx = camX + ((k * 263 + tm * 0.012 * (k % 2 ? 1 : -0.6)) % (VW + 240) + VW + 240) % (VW + 240) - 120, al = 0.05 + 0.03 * Math.sin(tm / 900 + k * 1.7); x.fillStyle = `rgba(255,255,255,${al})`; x.beginPath(); x.moveTo(bx, wy - 5); x.lineTo(bx + 34, wy - 5); x.lineTo(bx + 120, TH); x.lineTo(bx + 50, TH); x.closePath(); x.fill(); }
        x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2;
        for (let k = 0; k < 5; k++) { const yy = wy + 18 + k * 22; x.beginPath(); for (let i = v0; i <= v1; i += 12) { const y = yy + Math.sin(i / (28 + k * 5) + tm / (700 + k * 90) + k) * 4 + waveAt(i) * (0.5 - k * 0.08); i > v0 ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); }
        x.restore();
        x.globalCompositeOperation = 'lighter'; wline(0); x.strokeStyle = 'rgba(120,220,255,.28)'; x.lineWidth = 14; x.stroke(); x.globalCompositeOperation = 'source-over'; wline(0); x.strokeStyle = '#d8f6ff'; x.lineWidth = 2.6; x.stroke(); wline(3); x.strokeStyle = 'rgba(47,127,214,.6)'; x.lineWidth = 1.5; x.stroke();
        // Schaumkronen auf hohen Wellen + Glitzern
        x.fillStyle = 'rgba(255,255,255,.85)';
        for (let i = v0 - (v0 % 6); i <= v1; i += 6) { const sl = Math.abs(waveAt(i + 6) - waveAt(i - 6)); if (sl > 1.4 || waveAt(i) < -4) { x.globalAlpha = Math.min(1, sl / 4 + 0.2); x.beginPath(); x.arc(i + Math.sin(i + tm / 200) * 2, f(i) - 1, 1.6 + Math.min(2, sl / 3), 0, Math.PI * 2); x.fill(); } }
        x.globalAlpha = 1; x.strokeStyle = '#ffffff'; x.lineWidth = 1.6; x.lineCap = 'round';
        for (let k = 0; k < 14; k++) { const gx = camX + ((k * 137 + tm * 0.025 * (wd >= 0 ? 1 : -1)) % VW + VW) % VW, al = 0.45 * Math.max(0, Math.sin(tm / 380 + k * 2.3)); if (al < 0.05) continue; const gy = f(gx) + 6 + (k % 3) * 7; x.globalAlpha = al; x.beginPath(); x.moveTo(gx - 5, gy); x.lineTo(gx + 5, gy); x.stroke(); }
        x.globalAlpha = 1;
        // Schaum, wo Land ins Wasser geht
        x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 2; i < TW - 2; i += 6) { const g = ground[i]; if ((ground[i - 2] < waterY) !== (ground[i + 2] < waterY) && Math.abs(g - waterY) < 30) { for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(i + (k - 1) * 5, f(i) + Math.sin(tm / 300 + k + i) * 1.5, 2.2, 0, Math.PI * 2); x.fill(); } } }
      }
      // Lava: Glühen darüber, helle Oberfläche, dunkle Kruste, Blasen
      if (lavaY < TH && !lavaOn) {
        const f = surf(lavaY, 2.5, 900);
        const glow = x.createLinearGradient(0, lavaY - 90, 0, lavaY); glow.addColorStop(0, 'rgba(255,120,30,0)'); glow.addColorStop(1, `rgba(255,120,30,${0.32 + 0.06 * Math.sin(tm / 400)})`); x.fillStyle = glow; x.fillRect(-40, lavaY - 90, TW + 80, 92);
        const gr = x.createLinearGradient(0, lavaY - 4, 0, TH); gr.addColorStop(0, '#ffd166'); gr.addColorStop(0.12, '#ff8a1e'); gr.addColorStop(0.5, '#e0401a'); gr.addColorStop(1, '#7a1408');
        body(f); x.fillStyle = gr; x.fill();
        x.save(); body(f); x.clip(); x.strokeStyle = 'rgba(80,15,5,.55)'; x.lineWidth = 2.2; x.lineJoin = 'round';
        for (let k = 0; k < 14; k++) { const cx0 = ((k * 173 + tm / 60) % (TW + 200)) - 100, cy0 = lavaY + 14 + (k * 37) % 50; x.beginPath(); x.moveTo(cx0, cy0); x.lineTo(cx0 + 14, cy0 - 4); x.lineTo(cx0 + 26, cy0 + 3); x.lineTo(cx0 + 40, cy0 - 2); x.stroke(); }
        x.restore();
        line(f); x.strokeStyle = '#fff1a8'; x.lineWidth = 3; x.stroke();
        for (let k = 0; k < 10; k++) { const ph = (tm / 900 + k * 0.37) % 1, bx = (k * 211 + 60) % TW; if (gAt(bx) < lavaY) continue; x.fillStyle = `rgba(255,214,102,${1 - ph})`; x.strokeStyle = `rgba(120,20,5,${0.6 * (1 - ph)})`; x.lineWidth = 1.2; x.beginPath(); x.arc(bx, f(bx) - ph * 6, 3 + ph * 5, 0, Math.PI * 2); x.fill(); x.stroke(); }
        if (R() < 0.15) { const px = R() * TW; if (gAt(px) > lavaY) parts.push({ x: px, y: lavaY - 4, vx: wind * 8, vy: -25, t: 0, life: 1.8, kind: 'smoke', r: 5 + R() * 5 }); }
      }
      // Tinte
      if (inkY < TH) {
        const f = surf(inkY, 3, 700), gr = x.createLinearGradient(0, inkY, 0, TH); gr.addColorStop(0, 'rgba(70,70,200,.8)'); gr.addColorStop(1, 'rgba(20,20,90,.94)');
        body(f); x.fillStyle = gr; x.fill(); line(f); x.strokeStyle = '#9a9aff'; x.lineWidth = 3; x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 1.5; x.beginPath(); for (let i = 20; i < TW; i += 70) { const y = f(i) + 6; x.moveTo(i, y); x.lineTo(i + 18, y); } x.stroke();
      }
    }
    function drawTank(t, tm) {
      // versunkene Panzer gleiten nach unten und verschwinden (Lava) oder bleiben als Schatten (Wasser)
      if (t.dead && t.liq) { t.sinkK = Math.min(1, (t.sinkK || 0) + 0.008); if (t.liq === 'lava' && t.sinkK >= 1) return; }
      const lt = Math.min(poolTop(t.x), waterY, inkY);
      if (!t.dead && lt < t.y - 2 && R() < 0.05) ripples.push({ x: t.x + (R() - 0.5) * 30, y: lt, t: 0, big: 1 });
      if (t.dead && t.liq && t.liq !== 'lava' && R() < 0.08) parts.push({ x: t.x + (R() - 0.5) * 24, y: t.y - 10, vx: 0, vy: -50, t: 0, life: 1.2, kind: 'bubble', r: 2 + R() * 3 });
      if (t.dead && t.liq === 'lava' && R() < 0.2) parts.push({ x: t.x + (R() - 0.5) * 30, y: lavaY - 4, vx: wind * 8, vy: -40, t: 0, life: 1.4, kind: 'smoke', r: 6 + R() * 6 });
      x.save(); if (t.sinkK) { if (t.liq === 'lava') x.translate(0, t.sinkK * 46 * t.scale); x.globalAlpha = 1 - t.sinkK * (t.liq === 'lava' ? 1 : 0.55); }
      x.save(); x.translate(t.x, t.y);
      if (t.hurt > 0) x.translate(Math.sin(t.hurt * 40) * 3 * t.hurt, 0);
      // Fallschirm
      if (t.fallFrom != null && t.chute) { x.strokeStyle = ink; x.lineWidth = 1.5; x.fillStyle = t.p.color; x.globalAlpha = 0.85; x.beginPath(); x.arc(0, -90, 40, Math.PI, 0); x.closePath(); x.fill(); x.globalAlpha = 1; x.stroke(); x.beginPath(); x.moveTo(-40, -90); x.lineTo(-14, -26); x.moveTo(40, -90); x.lineTo(14, -26); x.stroke(); }
      x.scale(t.scale, t.scale);
      // Schatten
      x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(0, 4, 32, 5, 0, 0, Math.PI * 2); x.fill();
      if (t.castle) { paintCastle(t, tm); x.restore(); x.restore(); return; }
      x.rotate(tilt(t) + (t.pitch || 0) * 0.02 + (t.hurt > 0 ? Math.sin(t.hurt * 30) * 0.05 * t.hurt : 0)); x.translate(0, (t.bob || 0) * 0.7);
      t.angS = t.angS == null ? t.ang : t.angS + (t.ang - t.angS) * 0.25;   // Rohr schwenkt weich nach
      { const k2 = t.kick || 0, ra = t.angS * Math.PI / 180; if (k2 > 0) x.translate(-Math.cos(ra) * k2 * k2 * 5, Math.sin(ra) * k2 * k2 * 1.5); }   // Rückstoß: Wanne ruckt nach hinten
      paintTank(x, { snork: t.boss ? (t.egg ? 4 : 1.1) : 0, cls: t.boss ? '' : t.cls, color: t.dead ? '#6b6b6b' : t.p.color, body: t.body, pat: t.dead ? 'hatch' : t.pat, ang: t.angS - tilt(t) * -180 / Math.PI, roll: t.roll, kick: t.kick || 0, wind: windV, tm, dead: t.dead }, dark, ink);
      if (t.hurt > 0.5 && !t.dead) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgba(255,240,220,${(t.hurt - 0.5) * 0.9})`; x.beginPath(); x.ellipse(0, -10, 30, 16, 0, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }   // Treffer-Blitz
      if (t.snowCap > 0.6) { const h2 = t.snowCap, tr = t.body === 'dome' ? 15 : t.body === 'heavy' ? 13 : 11, hw = t.body === 'heavy' ? 28 : 25; x.fillStyle = '#ffffff'; x.strokeStyle = 'rgba(120,150,190,.8)'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(0, -13 - tr + 1, tr * 0.8, h2 * 0.55, 0, Math.PI, 0); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.ellipse(-hw + 9, -13, 7, h2 * 0.4, 0, Math.PI, 0); x.ellipse(hw - 9, -13, 7, h2 * 0.4, 0, Math.PI, 0); x.fill(); }
      x.restore(); x.restore();
      if (t.poison > 0 && !t.dead) { x.fillStyle = '#3d3dbd'; for (let k = 0; k < 3; k++) { x.globalAlpha = 0.5; x.beginPath(); x.arc(t.x - 14 + k * 14, t.y - 34 - ((tm / 15 + k * 20) % 30), 3, 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
      if (t.dead && !t.liq) { if (t.burn > 0) { t.burn -= 1 / 60; if (R() < 0.5) parts.push({ x: t.x + (R() - 0.5) * 26, y: t.y - 16, vx: wind * 6 + (R() - 0.5) * 30, vy: -60 - R() * 70, t: 0, life: 0.5 + R() * 0.4, kind: 'ember', r: 1.5 + R() * 2 }); } if (R() < (t.burn > 0 ? 0.3 : 0.12)) parts.push({ x: t.x + (R() - 0.5) * 20, y: t.y - 18, vx: wind * 10, vy: -30, t: 0, life: 1.6, kind: 'smoke', r: 6 + R() * 6 }); }
    }
    // Pixel-Ebene: Dinge werden in ein kleines Bild (1 Pixel = PXL Weltpunkte, wie Erde und Sand) gezeichnet
    // und hart vergrößert. So sehen Panzer, Zwerge, Bäume, Kisten im selben Pixel-Look aus wie das Gelände.
    // Pixel-Ebene: Dinge werden in ein kleines Bild gezeichnet und hart vergrößert (1 Pixel = sc Weltpunkte).
    // Gelände-Dinge wie Erde/Sand (3), Panzer und Zwerge feiner (1,5) für mehr Details.
    const PXL = GC, PXT = 1.5, pxC = {};
    let pxCam = -1, pxCamY = -1, pxN = 0;
    // Deko muss jedes Bild neu: fliegende Splitter, fallende Kisten, wachsende Bäume
    const propsBusy = () => bould.length > 0 || shards.some((q) => !q.stuck) || crates.some((c) => c.vy || c.fall || c.para) || trees.some((t) => t.grow < 1) || turrets.some((q) => q.kick > 0);
    // Explosionen/Rauch: Deckkraft in Stufen und Farben grob gerastert (Pixel-Feuerringe statt weicher Verläufe)
    function pixBand(c, w, hh) {
      const img = c.ctx.getImageData(0, 0, w, hh), u = new Uint32Array(img.data.buffer);
      for (let i = 0; i < u.length; i++) {
        const v = u[i]; if (!v) continue; const a = v >>> 24;
        if (a < 36) { u[i] = 0; continue; }
        const na = a < 110 ? 0x70 : a < 190 ? 0xb8 : 0xff;
        u[i] = (na << 24 | (v & 0xe0e0e0) | 0x101010) >>> 0;
      }
      c.ctx.putImageData(img, 0, 0);
    }
    // harte Kanten: halb durchsichtige Randpixel weg oder ganz deckend, dazu ein dunkler 1-Pixel-Umriss (nur im Rechteck r)
    function pixCrisp(c, r) {
      const [x0, y0, w, hh] = r; if (w < 3 || hh < 3) return;
      const img = c.ctx.getImageData(x0, y0, w, hh), u = new Uint32Array(img.data.buffer), OL = dark ? 0xff120f0b : 0xff2a211b;
      if (!c.m || c.m.length < u.length) c.m = new Uint8Array(u.length * 2); const m = c.m;
      let any = false;
      for (let i = 0; i < u.length; i++) { const a = u[i] >>> 24; if (a < 80) { m[i] = 0; u[i] = 0; } else { m[i] = 1; u[i] |= 0xff000000; any = true; } }
      if (!any) return;
      for (let yy = 1; yy < hh - 1; yy++) { const rr = yy * w; for (let xx = 1; xx < w - 1; xx++) { const i = rr + xx; if (m[i]) continue; if (m[i - 1] || m[i + 1] || m[i - w] || m[i + w]) u[i] = OL; } }
      c.ctx.putImageData(img, x0, y0);
    }
    // box = Weltrechteck [x0, y0, x1, y1]: die Zwischen-Leinwand ist nur so groß wie dieser Bereich (spart viel Rechenzeit).
    // slot = eigener Speicherplatz; reuse = true → altes Bild nehmen, nicht neu zeichnen (Himmel/Deko zwischendurch).
    function pix(fn, crisp = true, sc = PXL, box = null, slot = '', reuse = false) {
      const key = sc + ':' + (slot || crisp);
      let c = pxC[key];
      if (reuse && c && c.ok) { x.save(); x.imageSmoothingEnabled = false; x.drawImage(c.can, 0, 0, c.w, c.hh, c.ox * sc, c.oy * sc, c.w * sc, c.hh * sc); x.restore(); return; }
      let ox, oy, w, hh;
      if (box) { ox = Math.floor(box[0] / sc) - 2; oy = Math.floor(box[1] / sc) - 2; w = Math.ceil(box[2] / sc) + 2 - ox; hh = Math.ceil(box[3] / sc) + 2 - oy; if (w < 3 || hh < 3) return; }
      else { ox = Math.floor(camX / sc); oy = Math.floor(camY / sc); w = Math.ceil(VW / sc) + 2; hh = Math.ceil(VH / sc) + 2; }
      const rd = !!crisp;
      if (!c || c.can.width < w || c.can.height < hh || c.rd !== rd) {
        const can = document.createElement('canvas'); can.width = Math.ceil(w / 64) * 64; can.height = Math.ceil(hh / 64) * 64;
        c = pxC[key] = { can, ctx: can.getContext('2d', rd ? { willReadFrequently: true } : undefined), m: null, rd };
      }
      const main = x, ctx = c.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, Math.max(w, c.w || 0), Math.max(hh, c.hh || 0));
      ctx.setTransform(1 / sc, 0, 0, 1 / sc, -ox, -oy);
      x = ctx; try { fn(); } finally { x = main; }
      c.ox = ox; c.oy = oy; c.w = w; c.hh = hh; c.ok = true;
      if (crisp === 'band') pixBand(c, w, hh);
      else if (crisp === 'post') { const img = ctx.getImageData(0, 0, w, hh), u = new Uint32Array(img.data.buffer); for (let i = 0; i < u.length; i++) u[i] = (u[i] & 0x00f0f0f0) | 0xff000000; ctx.putImageData(img, 0, 0); }   // Hintergrund: Farbstufen
      else if (crisp) pixCrisp(c, [0, 0, w, hh]);
      x.save(); x.imageSmoothingEnabled = false; x.drawImage(c.can, 0, 0, w, hh, ox * sc, oy * sc, w * sc, hh * sc); x.restore();
    }
    // Weltrechteck um Panzer t (oder null, wenn nicht im Bild)
    // Schild: Pixel-Kuppel aus Waben, leuchtender Rand, wandernder Glanz, Treffer-Welle (auf der Hauptleinwand, damit Halbtransparenz bleibt)
    function drawShield(t, tm) {
      if (t.dead || !(t.shield > 0) && !(t.shHit > 0)) return;
      const k = t.scale, R0 = 46 * k, cx = t.x, cy = t.y - 12 * k, base = t.y + 2, g = 3, hs = 8 * k, S3 = Math.sqrt(3);
      const hit = t.shHit || 0, hp = t.shPt || [0, -R0], wave = (1 - hit) * R0 * 2.2, sweep = ((tm / 900) % 2) * Math.PI - Math.PI * 0.25;
      const life = t.shield > 0 ? Math.min(1, 0.45 + t.shield / 90) : 0.5;
      x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = t.p.color.length === 7 ? t.p.color : '#4f7cff';
      const lite = '#d8f0ff';
      for (let py = Math.floor((cy - R0) / g) * g; py < cy + R0; py += g) {
        for (let px = Math.floor((cx - R0) / g) * g; px < cx + R0; px += g) {
          const dx = px + 1.5 - cx, dy = py + 1.5 - cy, dd = Math.hypot(dx, dy); if (dd > R0 || solidAt(px + 1.5, py + 1.5)) continue;
          const e = dd / R0;
          // Waben
          const q = (S3 / 3 * dx - dy / 3) / hs, r = (2 / 3 * dy) / hs, sx = -q - r;
          let rq = Math.round(q), rr = Math.round(r), rs = Math.round(sx); const aq = Math.abs(rq - q), ar = Math.abs(rr - r), as = Math.abs(rs - sx);
          if (aq > ar && aq > as) rq = -rr - rs; else if (ar > as) rr = -rq - rs; else rs = -rq - rr;
          const hx = Math.max(Math.abs(rq - q), Math.abs(rr - r), Math.abs(rs - sx)) * 2;
          let a = 0.03 + e * e * e * 0.26;
          if (hx > 0.74) a += 0.16 + e * 0.26;
          if (e > 0.88) a += 0.9 * (e - 0.88) * 8.4;
          const ang = Math.atan2(dy, dx), sw = Math.cos(ang - sweep); if (sw > 0.93 && e > 0.55) a += (sw - 0.93) * 4;
          if (hit > 0) { const wd = Math.abs(Math.hypot(dx - hp[0], dy - hp[1]) - wave); if (wd < 7) a += hit * (1 - wd / 7) * 0.9; a += hit * 0.12; }
          a *= life * (0.92 + Math.sin(tm / 160 + px * 0.05 + py * 0.03) * 0.08);
          if (a < 0.03) continue;
          x.globalAlpha = Math.min(1, a); x.fillStyle = a > 0.5 ? lite : (t.p.color.length === 7 ? t.p.color : '#4f7cff'); x.fillRect(px, py, g, g);
        }
      }
      x.restore();
    }
    // Leuchten um die Panzer (Hauptleinwand, nur in der Luft, damit kein Kreis im Boden entsteht)
    // Papierflieger mit Zwerg am Steuer + Fahnen am Fallschirm (Luftangriff)
    // ===== Raupen-Kommando: ein Transportflieger wirft 5 Raupen ab (1 Captain mit Pistole), die als Spezialeinheit über die Map kriechen,
    // sich absprechen (Sprechblasen) und dauerhaft Gegner angreifen – auch während andere zielen. Die Raupen sind zerbrechlich.
    function bugSay(b, txt, t = 2.2) { if (!b || b.dead) return; b.say = { txt, t, t0: t }; }
    function volcStep(dt) {   // Mini-Vulkan: raucht und glüht, solange die Quelle Lava hat; weggeschossen → Quelle versiegt
      for (const v of volcs) {
        v.t += dt; const gi = clamp(Math.round(v.x), 0, TW - 1), top = hasCave(gi) && cBot[gi] < v.y + 40 && cBot[gi] > v.y - 40 ? cBot[gi] : gAt(v.x);
        if (top > v.y + 34) { v.dead = true; v.src.left = 0; continue; }   // Kegel zerstört
        if (v.src.left <= 0) v.fade = (v.fade || 0) + dt;   // erloschen: Kegel bleibt als Vulkangestein stehen
        const on = v.src.left > 0 ? 1 : Math.max(0, 1 - (v.fade || 0) / 4);
        if (R() < dt * 5 * on) parts.push({ x: v.x + (R() - 0.5) * 10, y: v.y - 10, vx: wind * 10 + (R() - 0.5) * 8, vy: -30 - R() * 20, t: 0, life: 1.8, kind: 'smoke', r: 4 + R() * 4 });
        if (R() < dt * 4 * on) parts.push({ x: v.x + (R() - 0.5) * 10, y: v.y - 6, vx: (R() - 0.5) * 50, vy: -60 - R() * 70, t: 0, life: 0.5, kind: 'spark', c: R() < 0.5 ? '#ffb02e' : '#ff5a14', r: 2 });
      }
      if (volcs.some((v) => v.dead)) { const gone = volcs.filter((v) => v.dead); volcs = volcs.filter((v) => !v.dead); for (const v of gone) { const k = srcs.indexOf(v.src); if (k >= 0) srcs.splice(k, 1); } }
    }
    function drawVolcs() {   // Glühen im Krater (Pixel-Look)
      for (const v of volcs) {   // Vulkangestein: dunkler Kegel über dem Gelände (nur Aussehen, folgt Kratern)
        for (let i = Math.floor(v.x - v.RV); i < v.x + v.RV; i += 3) {
          const ii = clamp(i, 0, TW - 1); if (hasCave(ii) && Math.abs(cBot[ii] - v.hb) < 50) continue; const top = ground[ii], hh = v.prof(i + 1.5 - v.x); if (hh <= 2 || top > v.hb - 1) continue;
          const bot = Math.min(v.hb, top + hh + 4), fade = Math.min(1, hh / 14);
          x.globalAlpha = 0.9 * fade; x.fillStyle = ((i / 3) | 0) % 4 === 0 ? '#3f3230' : '#35292a'; x.fillRect(i, Math.round(top), 3, Math.round(bot - top));
          x.globalAlpha = 0.95 * fade; x.fillStyle = '#5a4844'; x.fillRect(i, Math.round(top), 3, 3);
        }
        x.globalAlpha = 1;
      }
      for (const v of volcs) {
        const on = v.src.left > 0 ? 1 : Math.max(0, 1 - (v.fade || 0) / 4); if (on <= 0) continue;
        const fl = 0.75 + 0.25 * Math.sin(v.t * 7) * Math.sin(v.t * 3.1);
        x.save(); x.globalAlpha = 0.35 * on * fl; x.fillStyle = '#ff7a1a';
        for (let k = 0; k < 4; k++) { const r = 6 + k * 5; x.fillRect(Math.round(v.x - r), Math.round(v.y - 6 - r * 0.5), r * 2, r); }
        x.globalAlpha = 0.9 * on; x.fillStyle = '#ffcf4a'; x.fillRect(Math.round(v.x - 6), Math.round(v.y - 3), 12, 3); x.fillStyle = '#ff5a14'; x.fillRect(Math.round(v.x - 9), Math.round(v.y), 18, 3);
        x.restore();
      }
    }
    function transStep(pl, dt) {
      pl.x += pl.dir * pl.sp * dt; pl.prop = (pl.prop || 0) + dt * 40;
      const past = (pl.x - pl.tx) * pl.dir;
      if (past > -260 && pl.n < 5) pl.ramp = Math.min(1, pl.ramp + dt * 2.5);
      if (pl.n < 5 && past > -110) { pl.dropT -= dt; if (pl.dropT <= 0) { pl.dropT = 0.17; spawnBug(pl, pl.n++); } }
      if (pl.n >= 5) pl.ramp = Math.max(0, pl.ramp - dt * 1.5);
      if (pl.n >= 5 && (pl.x < -420 || pl.x > TW + 420)) pl.done = true;
      if (R() < 0.5) parts.push({ x: pl.x - pl.dir * 60, y: pl.y - 30, vx: -pl.dir * 60, vy: -8, t: 0, life: 0.7, kind: 'smoke', r: 3 + R() * 3 });
    }
    function spawnBug(pl, k) {
      let sq = squads.find((q) => q.pl === pl);
      if (!sq) { sq = { pl, o: pl.o, tg: null, talkT: 2.5, fireT: 1.5, volley: 0, cover: 0, dir: pl.dir, order: [], cap: null }; squads.push(sq); }
      const W0 = BUG_W[k];
      bugs.push({ sq, o: pl.o, role: k, cap: k === 0, name: BUG_NAMES[k], hp: W0.hp, hpMax: W0.hp, x: clamp(pl.x - pl.dir * 50, 8, TW - 8), y: pl.y + 8, vx: pl.dir * 25, vy: 30, para: true, face: pl.dir, cd: 0.5 + R() * 1.5, burst: 0, bT: 0, ph: R() * 6, aim: 0, say: null, climb: 0, kick: 0, hurtT: 0 });
      const b = bugs[bugs.length - 1];
      if (k === 0) bugSay(b, 'Wurminfanterie, los los los!', 2.4); else if (k === 4) later(() => bugSay(b, pickT(BUG_TALK.ok)), 500);
    }
    function restoreBugs(L, dy) {
      const sqs = new Map();
      for (const q of L) {
        const o = T[q.o] || null; let sq = sqs.get(q.sq);
        if (!sq) { sq = { pl: null, o, tg: null, talkT: 2.5, fireT: 2, volley: 0, cover: 0, dir: 1, order: [], cap: null }; sqs.set(q.sq, sq); squads.push(sq); }
        const W0 = BUG_W[q.role] || BUG_W[1];
        bugs.push({ sq, o, role: q.role, cap: !!q.cap, name: BUG_NAMES[q.role] || 'Raupe', hp: q.hp, hpMax: W0.hp, x: q.x, y: q.y + dy, vx: 0, vy: 0, para: false, face: 1, cd: 1 + R() * 2, burst: 0, bT: 0, ph: R() * 6, aim: 0, say: null, climb: 0, kick: 0, hurtT: 0 });
      }
    }
    function bugLos(b, tg) {
      const x0 = b.x + (b.face || 1) * 8, y0 = b.y - 9, x1 = tg.x, y1 = tg.y - 14 * tg.scale, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
      for (let k = 1; k < n - 2; k++) { const f = k / n; if (solidAt(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f)) return false; }
      return true;
    }
    function bugAfterHit() {   // trifft die Truppe den Panzer, der gerade zielt, tödlich (oder ist das Spiel entschieden): Zug weiter wie bei der Lava
      if (phase === 'aim' && !over && (cur().dead || endCheck())) { phase = 'settle'; cpuDrive = null; syncCtrl(); later(nextTurn, 1000); }
    }
    function bugHurt(b, dmg, fx, fy, why) { if (b.dead) return; b.hp -= dmg; b.hurtT = 0.3; if (b.hp <= 0) bugDie(b, fx, fy, why); }
    function bugDie(b, fx, fy, why) {
      if (b.dead) return;
      b.dead = true; b.deadT = 0; b.rot = 0; b.spin = (R() - 0.5) * 14; b.say = null; b.climb = 0;
      b.vx = why ? 0 : (Math.sign(b.x - fx) || 1) * (80 + R() * 120); b.vy = why ? 25 : -220 - R() * 120;
      for (let k = 0; k < 8; k++) parts.push({ x: b.x, y: b.y - 6, vx: (R() - 0.5) * 200, vy: -R() * 200, t: 0, life: 0.6, kind: 'chunk', r: 2 + R() * 2, rot: R() * 6, c: k % 2 ? '#7cc443' : '#4e8a2a' });
      pop(b.x, b.y - 34, why === 'lava' ? `${b.name} geschmolzen!` : why === 'wet' ? `${b.name} abgesoffen!` : why === 'flat' ? `${b.name}: Platt!` : `${b.name} erwischt!`, '#4e8a2a');
      const mate = bugs.find((q) => !q.dead && q.sq === b.sq && !q.para);
      if (mate) later(() => bugSay(mate, pickT(BUG_TALK.down(b.name)), 2), 350);
    }
    function bugBlast(cx, cy, r, w) {   // Explosionen der Panzer treffen die Raupen; knapp daneben → Deckung!
      if (!bugs.length || w.heal || !(r > 0)) return;
      for (const b of bugs) {
        if (b.dead) continue; const d = Math.hypot(b.x - cx, b.y - 6 - cy);
        if (w.dmg > 0 && d < r + 12) bugHurt(b, w.dmg * (1 - d / (r + 12)) + 8, cx, cy);
        else if (d < r + 110 && b.sq.cover <= 0) { b.sq.cover = 1.6; const c = b.sq.cap; if (c && !c.dead && !c.para) bugSay(c, pickT(BUG_TALK.cover), 1.4); }
      }
    }
    function bugFire(b, tg, W0) {
      const gx = b.x + (b.face || 1) * 12 + Math.cos(b.aim) * W0.len * 0.6, gy = b.y - 6 + Math.sin(b.aim) * W0.len * 0.6, tx = tg.x + (R() - 0.5) * 10, ty = tg.y - 14 * tg.scale;
      let vx, vy;
      if (W0.kind === 'gr') { const dx = tx - gx, dy = ty - gy, Tf = clamp(Math.abs(dx) / 240, 0.7, 1.7); vx = dx / Tf; vy = (dy - 0.5 * W0.g * Tf * Tf) / Tf; b.aim = Math.atan2(vy, vx); }
      else { const dx = tx - gx, dy0 = ty - gy, Tf = Math.hypot(dx, dy0) / W0.sp, a = Math.atan2(dy0 - 0.5 * W0.g * Tf * Tf, dx) + (R() - 0.5) * W0.spread; vx = Math.cos(a) * W0.sp; vy = Math.sin(a) * W0.sp; }
      bugShots.push({ x: gx, y: gy, vx, vy, g: W0.g, kind: W0.kind, dmg: W0.dmg, r: W0.r || 0, o: b.o, life: 0 });
      b.kick = 1; parts.push({ x: gx, y: gy, vx: 0, vy: -10, t: 0, life: 0.12, kind: 'spark', c: '#ffd84d', r: W0.kind === 'b' ? 2.5 : 4 });   // Mündungsfeuer
      if (W0.kind === 'rk') smoke(b.x - (b.face || 1) * 12, b.y - 10, 2);
    }
    function bugHit(s, tk, bb) {
      const foe = (t) => s.o && isFoe(s.o, t);
      if (s.r > 0) {   // Rakete / Granate: kleine Explosion mit Krater
        carve(s.x, s.y, s.r * 0.5); miniBoom(s.x, s.y, 0.45);
        for (const t of T) { if (t.dead || t.off || !foe(t)) continue; const rr = s.r + 18 * t.scale, d = Math.hypot(t.x - s.x, t.y - 12 * t.scale - s.y); if (d < rr) dealDamage(t, s.dmg * (1 - 0.5 * d / rr), s.o, null); }
        for (const q of bugs) if (!q.dead && q.o && foe(q.o) && Math.hypot(q.x - s.x, q.y - 6 - s.y) < s.r + 6) bugHurt(q, s.dmg + 4, s.x, s.y);
      } else {
        if (tk) dealDamage(tk, s.dmg, s.o, null);
        if (bb) bugHurt(bb, s.dmg + 2, s.x, s.y);
        for (let k = 0; k < 4; k++) parts.push({ x: s.x, y: s.y, vx: (R() - 0.5) * 160, vy: -R() * 140, t: 0, life: 0.25, kind: 'spark', c: tk ? '#ffd84d' : '#c9b48a', r: 2 });
      }
      bugAfterHit();
    }
    function bugStep(dt) {
      for (const b of bugs) { if (b.say) { b.say.t -= dt; if (b.say.t <= 0) b.say = null; } b.kick = Math.max(0, b.kick - dt * 6); b.hurtT = Math.max(0, b.hurtT - dt); }
      if (over) return;
      // Trupp-Logik: Captain wählt das Ziel, gibt Befehle, ruft Salven aus; fällt er, übernimmt der Nächste
      for (const sq of squads) {
        const m = bugs.filter((b) => b.sq === sq && !b.dead);
        if (!m.length) { sq.gone = true; continue; }
        let cap = m.find((b) => b.cap);
        if (!cap) { cap = m.find((b) => !b.para); if (cap) { cap.cap = true; bugSay(cap, pickT(BUG_TALK.lead), 2.6); } }
        sq.cap = cap || null; if (!cap) continue;
        sq.order = m.filter((b) => b !== cap).sort((a, b2) => a.role - b2.role);
        if (sq.tg && (sq.tg.dead || sq.tg.off)) { if (sq.tg.dead && !cap.para) bugSay(cap, pickT(BUG_TALK.win)); sq.tg = null; }
        const fs = T.filter((t) => !t.dead && !t.off && !(t.cloak > 0) && sq.o && isFoe(sq.o, t));
        if (!sq.tg && fs.length && !cap.para) {
          sq.tg = fs.slice().sort((a, b2) => Math.hypot(a.x - cap.x, a.y - cap.y) - Math.hypot(b2.x - cap.x, b2.y - cap.y))[0];
          bugSay(cap, pickT(BUG_TALK.tgt(sq.tg.p.name))); const r = sq.order[(R() * sq.order.length) | 0]; if (r) later(() => bugSay(r, pickT(BUG_TALK.ok)), 700 + R() * 500);
        }
        const tg = sq.tg; if (tg) sq.dir = Math.sign(tg.x - cap.x) || sq.dir;
        sq.cover = Math.max(0, sq.cover - dt); sq.volley = Math.max(0, sq.volley - dt); sq.fireT -= dt; sq.talkT -= dt;
        sq.inRange = !!tg && !cap.para && Math.abs(tg.x - cap.x) < 280 && bugLos(cap, tg);
        if (sq.inRange && sq.fireT <= 0 && sq.cover <= 0) { sq.fireT = 13 + R() * 3; sq.volley = 1.6; bugSay(cap, pickT(BUG_TALK.fire), 1.6); sq.talkT = Math.max(sq.talkT, 3); }
        if (sq.talkT <= 0 && !cap.para) { sq.talkT = 6 + R() * 5; if (sq.cover <= 0) { bugSay(cap, pickT(sq.inRange ? BUG_TALK.hold : BUG_TALK.go)); const r = sq.order[(R() * sq.order.length) | 0]; if (r && R() < 0.6) later(() => bugSay(r, pickT(BUG_TALK.ok)), 900 + R() * 600); } }
      }
      if (squads.some((q) => q.gone)) squads = squads.filter((q) => !q.gone);
      for (const b of bugs) {
        if (b.dead) { b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt; b.deadT += dt; continue; }
        const sq = b.sq;
        if (b.para) {   // am Fallschirm, treibt mit dem Wind
          b.vy = Math.min(55, b.vy + 200 * dt); b.y += b.vy * dt; b.x = clamp(b.x + (b.vx + wind * 14) * dt, 8, TW - 8); b.vx *= 1 - dt;
          const f = floorAt(b.x, b.y - 6); if (b.y >= f) { b.y = f; b.para = false; b.vy = 0; for (let k = 0; k < 4; k++) parts.push({ x: b.x, y: b.y, vx: (R() - 0.5) * 80, vy: -R() * 40, t: 0, life: 0.4, kind: 'smoke', r: 2 }); }
        } else {
          if (solidAt(b.x, b.y - 4)) { let k = 0; while (k < 40 && solidAt(b.x, b.y - 4)) { b.y -= 1; k++; } if (k >= 40) { bugDie(b, b.x, b.y - 20); continue; } }   // verschüttet → rauskrabbeln
          const f = floorAt(b.x, b.y - 4), onWall = b.climb && solidAt(b.x + b.face * 6, b.y - 6);
          if (f > b.y + 1.5 && !onWall) { b.climb = 0; b.moving = false; b.vy += 700 * dt; b.y = Math.min(f, b.y + b.vy * dt); if (b.y >= f) b.vy = 0; }
          else {
            b.vy = 0; if (!onWall && f < b.y) b.y = f;
            const cap = sq.cap, tg = sq.tg; let want = b.x;
            if (sq.cover > 0 || !cap || cap.para) want = b.x;
            else if (b === cap) { if (tg) { const d = Math.abs(tg.x - b.x); if (!sq.inRange || d > 250) want = tg.x - Math.sign(tg.x - b.x) * 210; if (d < 130) want = b.x - Math.sign(tg.x - b.x) * 40; } }
            else want = cap.x - sq.dir * (sq.order.indexOf(b) * 15 + 16);
            const dx = want - b.x; b.moving = Math.abs(dx) > 3;
            if (b.moving) {
              const s1 = Math.sign(dx), nx = clamp(b.x + s1 * Math.min((b === cap ? 30 : 44) * dt, Math.abs(dx)), 8, TW - 8); b.face = s1;
              if (solidAt(nx, b.y - 10)) {   // Wand: Raupen klettern hoch
                if (solidAt(b.x, b.y - 18)) b.moving = false;
                else { b.y -= 34 * dt; if (!b.climb && b === cap && R() < 0.5) bugSay(b, pickT(BUG_TALK.wall), 1.4); b.climb = 1; }
              } else {
                const nf = floorAt(nx, b.y - 10);
                if (wDepthAt(nx, nf) > 3 || nf > waterY - 2 || nf > lavaY - 2 || nf - b.y > 140) b.moving = false;   // nicht ins Wasser/Lava/in tiefe Löcher
                else { b.x = nx; b.climb = 0; if (nf < b.y) b.y = nf; }
              }
            } else b.climb = 0;
            if (!b.moving && tg) b.face = Math.sign(tg.x - b.x) || b.face;
          }
          for (const t of T) if (!t.dead && !t.off && t.driveT > 0 && b.o && isFoe(t, b.o) && Math.abs(t.x - b.x) < 18 * t.scale && Math.abs(t.y - b.y) < 10) bugDie(b, t.x, t.y, 'flat');   // überrollt
          if (b.dead) continue;
        }
        const dep = Math.max(wDepthAt(b.x, b.y), b.y - waterY, b.y - inkY);
        if (b.y > lavaY + 2) { bugDie(b, b.x, b.y, 'lava'); continue; }
        if (dep > 5 || b.y > TH + 30) { bugDie(b, b.x, b.y, 'wet'); continue; }
        // Schießen: leichte Waffen dauernd, schwere nur bei der Salve des Captains
        const tg = sq.tg; if (b.para || !tg || sq.cover > 0) continue;
        const W0 = BUG_W[b.role], gx = b.x + b.face * 12, gy = b.y - 6, tx = tg.x, ty = tg.y - 14 * tg.scale;
        if (W0.kind !== 'gr') b.aim = Math.atan2(ty - gy, tx - gx); else if (!b.kick) b.aim = Math.atan2(-0.8, Math.sign(tx - gx) || 1);
        b.cd -= dt;
        if (b.burst > 0) { b.bT -= dt; if (b.bT <= 0) { b.burst--; b.bT = W0.bcd; bugFire(b, tg, W0); } continue; }
        const heavy = b.role === 1 || b.role === 3 || b.role === 4;
        if (b.cd <= 0 && Math.hypot(tx - gx, ty - gy) < W0.range && (!heavy || sq.volley > 0) && (W0.kind === 'gr' || bugLos(b, tg))) {
          b.cd = W0.cd * (0.85 + R() * 0.3); if (W0.burst) { b.burst = W0.burst; b.bT = 0; } else bugFire(b, tg, W0);
          if (R() < 0.3) bugSay(b, BUG_TALK.role[b.role], 1.2);
        }
      }
      if (bugs.some((b) => b.dead && (b.deadT > 1.6 || b.y > TH + 200))) bugs = bugs.filter((b) => !(b.dead && (b.deadT > 1.6 || b.y > TH + 200)));
      // Geschosse der Raupen
      for (const s of bugShots) {
        for (let k = 0; k < 3 && !s.done; k++) {
          const h = dt / 3; s.vy += s.g * h; s.x += s.vx * h; s.y += s.vy * h; s.life += h;
          if (s.x < -50 || s.x > TW + 50 || s.y > TH + 50 || s.life > 4) { s.done = true; break; }
          const tk = T.find((t) => !t.dead && !t.off && s.o && isFoe(s.o, t) && Math.abs(t.x - s.x) < 22 * t.scale && s.y > t.y - 28 * t.scale && s.y < t.y + 4);
          const bb = tk ? null : bugs.find((q) => !q.dead && q.o && s.o && isFoe(s.o, q.o) && Math.abs(q.x - s.x) < 12 && s.y > q.y - 18 && s.y < q.y + 3);
          if (tk || bb || solidAt(s.x, s.y) || s.y > waterY || s.y > lavaY) { s.done = true; bugHit(s, tk, bb); }
        }
        if (s.kind === 'rk' && !s.done && R() < 0.7) parts.push({ x: s.x, y: s.y, vx: (R() - 0.5) * 10, vy: -8, t: 0, life: 0.5, kind: 'smoke', r: 2.5 });
      }
      if (bugShots.some((s) => s.done)) bugShots = bugShots.filter((s) => !s.done);
    }
    // --- Zeichnen ---
    function drawTransport(pl, tm) {
      x.save(); x.translate(pl.x, pl.y); x.scale(pl.dir * 1.25, 1.25);
      const body = '#7d8a6a', dk = '#55604a', lt = '#a3ae8e';
      const hull = () => { x.beginPath(); x.moveTo(-88, -10); x.quadraticCurveTo(-60, -22, 40, -20); x.quadraticCurveTo(78, -18, 84, -2); x.quadraticCurveTo(78, 14, 40, 16); x.lineTo(-40, 16); x.quadraticCurveTo(-70, 12, -88, -2); x.closePath(); };
      x.fillStyle = dk; x.beginPath(); x.moveTo(-70, -8); x.lineTo(-94, -44); x.lineTo(-80, -44); x.lineTo(-50, -12); x.closePath(); x.fill();   // Seitenleitwerk
      x.save(); x.translate(-60, 13); x.rotate(pl.ramp * 0.75); x.fillStyle = dk; x.fillRect(-26, -2, 28, 4); x.restore();   // Heckrampe
      x.fillStyle = body; hull(); x.fill();
      x.fillStyle = dk; x.fillRect(-40, 9, 82, 7);
      x.fillStyle = pl.o ? pl.o.p.color : '#e0483e'; x.fillRect(-34, -3, 76, 4);   // Teamstreifen
      if (pl.ramp > 0.25) { x.fillStyle = '#1c1f18'; x.fillRect(-66, 5, 18, 9); }
      x.fillStyle = '#bfe3f2'; x.fillRect(58, -14, 8, 6); x.fillRect(68, -12, 7, 5);   // Cockpit
      x.fillStyle = '#d8e8ee'; for (let k = 0; k < 5; k++) x.fillRect(-24 + k * 14, -13, 4, 4);   // Bullaugen
      x.strokeStyle = ink; x.lineWidth = 1.4; hull(); x.stroke();
      x.fillStyle = lt; x.fillRect(-96, -12, 26, 4);   // Höhenleitwerk
      x.fillStyle = lt; x.fillRect(-16, -27, 60, 6); x.fillStyle = dk; x.fillRect(-16, -22, 60, 2);   // Hochdecker-Flügel
      for (const ex of [2, 28]) { x.fillStyle = dk; x.fillRect(ex, -28, 14, 9); x.fillStyle = '#2b2b2b'; x.fillRect(ex + 14, -25, 2, 3); const pp = Math.abs(Math.sin(pl.prop || 0)); x.fillStyle = 'rgba(40,40,40,0.55)'; x.fillRect(ex + 16, -24 - 12 * pp, 2, 24 * pp + 2); }   // Motoren mit Propellern
      x.restore();
    }
    function drawBugGun(r) {
      const F = (a, b2, w2, h2, c) => { x.fillStyle = c; x.fillRect(a, b2, w2, h2); };
      if (r === 0) { F(-1, -1.5, 8, 2.6, '#9aa0a6'); F(-1, 0.6, 2.4, 3.4, '#3b3b3b'); F(5.6, -2.3, 1.2, 1, '#3b3b3b'); }   // Pistole des Captains (winzig)
      else if (r === 1) { F(-11, -3, 25, 5, '#5c6b3a'); F(14, -3.6, 3, 6.2, '#3d4727'); F(-13, -2.4, 2.4, 3.8, '#2b2b2b'); F(1, -6, 3, 3, '#2b2b2b'); F(0, 2, 2.2, 3.4, '#3b3b3b'); F(16, -2, 2.4, 2.8, '#c0392b'); }   // Bazooka
      else if (r === 2) { F(-5, -3.4, 9, 6.6, '#3c3f44'); for (let k = 0; k < 3; k++) F(4, -2.6 + k * 2, 15, 1.2, '#6b7078'); F(18, -3, 2, 6, '#2b2b2b'); F(-3, 3, 5, 3, '#2b2b2b'); for (let k = 0; k < 4; k++) F(-6 - k * 1.6, 3 + k * 1.4, 1.6, 1.6, '#d4a017'); }   // Minigun mit Patronengurt
      else if (r === 3) { F(-6, -2, 8, 4, '#6b4f2a'); x.fillStyle = '#3c3f44'; x.beginPath(); x.arc(3, 0, 4.2, 0, Math.PI * 2); x.fill(); F(5, -2.2, 11, 4.4, '#4a4f55'); F(15, -2.6, 2, 5.2, '#2b2b2b'); }   // Granatwerfer mit Trommel
      else { F(-8, -1.4, 10, 3.6, '#6b4f2a'); F(2, -1, 22, 1.8, '#3c3f44'); F(4, -4.4, 9, 2.4, '#2b2b2b'); F(5, -2.2, 1.2, 1.6, '#2b2b2b'); F(12.4, -4, 0.8, 2, '#8fd3ff'); F(22, -1.6, 3, 3, '#2b2b2b'); }   // Scharfschützengewehr mit Zielfernrohr
    }
    function drawBug(b, tm) {
      const tc = b.o ? b.o.p.color : '#e0483e', f = b.face || 1;
      x.save(); x.translate(b.x, b.y);
      if (b.dead) { x.globalAlpha = Math.max(0, 1 - b.deadT / 1.6); x.translate(0, -6); x.rotate(b.rot); x.translate(0, 6); }
      if (b.para) {   // Fallschirm in Teamfarbe
        x.strokeStyle = ink; x.lineWidth = 0.8; x.beginPath(); x.moveTo(-13, -30); x.lineTo(-3, -8); x.moveTo(13, -30); x.lineTo(3, -8); x.moveTo(0, -30); x.lineTo(0, -9); x.stroke();
        x.fillStyle = tc; x.beginPath(); x.arc(0, -30, 14, Math.PI, 0); x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(-9, -40, 5, 9);
        x.strokeStyle = ink; x.lineWidth = 1; x.beginPath(); x.arc(0, -30, 14, Math.PI, 0); x.closePath(); x.stroke();
      }
      x.scale(f * 1.35, 1.35);   // Raupen etwas größer, damit man sie neben den Panzern gut sieht
      if (b.climb && !b.dead) { x.translate(2, -6); x.rotate(-1.2); }
      const low = b.sq && b.sq.cover > 0 && !b.para && !b.dead, mv = b.moving && !b.dead ? 1 : 0, wv = tm / 110 + b.ph;
      x.fillStyle = '#2f4f1c'; for (let k = 0; k < 5; k++) x.fillRect(-11 + k * 4.4, -1.8 + (mv && (k + Math.floor(wv)) % 2 ? -0.8 : 0), 1.6, 1.8);   // Füßchen
      for (let k = 0; k < 5; k++) {   // Körper: 5 Segmente, beim Kriechen läuft ein Buckel durch
        const hump = low ? 0 : mv ? Math.max(0, Math.sin(wv * 1.6 - k * 0.9)) * 3 : Math.sin(tm / 600 + k) * 0.4, sx = -10 + k * 4.4, sy = -4 - hump;
        x.fillStyle = b.hurtT > 0 ? '#ffffff' : k % 2 ? '#6fb83b' : '#82cc49'; x.beginPath(); x.arc(sx, sy, 3.6, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#4e8a2a'; x.fillRect(sx - 0.6, sy - 3.4, 1.2, 2.2);
      }
      const hy = low ? -4.5 : -7;
      x.fillStyle = b.hurtT > 0 ? '#ffffff' : '#93d65a'; x.beginPath(); x.arc(10, hy, 4.8, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#3c6e1f'; x.lineWidth = 0.8; x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(11.8, hy + 0.6, 2, 0, Math.PI * 2); x.fill(); x.fillStyle = '#111'; x.fillRect(12.4, hy, 1.2, 1.4);   // Comic-Auge
      if (b.dead) { x.strokeStyle = '#111'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(10.8, hy - 0.6); x.lineTo(13, hy + 1.6); x.moveTo(13, hy - 0.6); x.lineTo(10.8, hy + 1.6); x.stroke(); }
      if (b.cap) { x.fillStyle = '#b3261e'; x.beginPath(); x.ellipse(9.4, hy - 4, 5.6, 2.5, -0.15, 0, Math.PI * 2); x.fill(); x.fillRect(4.8, hy - 5, 4, 2); x.fillStyle = '#ffd84d'; x.fillRect(10.2, hy - 5.2, 2, 2); }   // Captain: rotes Barett mit Stern
      else { x.fillStyle = '#4d5a33'; x.beginPath(); x.arc(10, hy - 1, 5.3, Math.PI, 0); x.closePath(); x.fill(); x.fillStyle = tc; x.fillRect(4.7, hy - 2.2, 10.6, 1.5); }   // Helm mit Teamband
      if (!b.dead) { x.save(); x.translate(11, hy + 3); x.rotate(clamp(Math.atan2(Math.sin(b.aim), Math.cos(b.aim) * f), -1.3, 0.9)); x.translate(-b.kick * 2.5, 0); drawBugGun(b.role); x.restore(); }
      x.restore();
      if (!b.dead && b.hp < b.hpMax) { x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(b.x - 9, b.y - 28, 18, 3); x.fillStyle = b.hp / b.hpMax > 0.4 ? '#2fbf71' : '#e0483e'; x.fillRect(b.x - 9, b.y - 28, 18 * Math.max(0, b.hp / b.hpMax), 3); }
    }
    function drawBugs(tm) { for (const b of bugs) drawBug(b, tm); }
    function drawBugShots() {
      for (const s of bugShots) {
        if (s.kind === 'b' || s.kind === 'sn') { const L = s.kind === 'sn' ? 0.03 : 0.018; x.strokeStyle = s.kind === 'sn' ? '#fff6c8' : '#ffd84d'; x.lineWidth = 2; x.beginPath(); x.moveTo(s.x - s.vx * L, s.y - s.vy * L); x.lineTo(s.x, s.y); x.stroke(); }
        else if (s.kind === 'rk') { x.save(); x.translate(s.x, s.y); x.rotate(Math.atan2(s.vy, s.vx)); x.fillStyle = '#ff9a2e'; x.fillRect(-10, -2, 4, 4); x.fillStyle = '#5c6b3a'; x.fillRect(-6, -2.5, 9, 5); x.fillStyle = '#c0392b'; x.fillRect(3, -2, 3, 4); x.restore(); }
        else { x.fillStyle = '#3b4230'; x.beginPath(); x.arc(s.x, s.y, 3, 0, Math.PI * 2); x.fill(); x.fillStyle = '#9aa36a'; x.fillRect(s.x - 1, s.y - 4, 2, 1.5); }
      }
    }
    function bugBox() {
      let a = Infinity, b2 = Infinity, c2 = -Infinity, d = -Infinity;
      for (const b of bugs) { a = Math.min(a, b.x - 40); b2 = Math.min(b2, b.y - (b.para ? 50 : 40)); c2 = Math.max(c2, b.x + 40); d = Math.max(d, b.y + 14); }
      if (a === Infinity) return null;
      a = Math.max(camX, a); c2 = Math.min(camX + VW, c2); if (c2 <= a) return null;
      if ((c2 - a) * (d - b2) > 900 * 500) return null;   // Trupp weit verstreut → ohne Pixel-Raster zeichnen
      return [a, Math.max(0, b2), c2, Math.min(TH, d)];
    }
    function drawBugTalk() {   // Sprechblasen (scharf, damit man sie lesen kann); überlappende rutschen nach oben
      const list = bugs.filter((b) => b.say && !b.dead && b.x > camX - 100 && b.x < camX + VW + 100); if (!list.length) return;
      x.save(); x.font = `700 11px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; const placed = [];
      for (const b of list.sort((p, q) => p.x - q.x)) {
        const s = b.say, tw = x.measureText(s.txt).width + 12, bx = b.x; let by = b.y - (b.para ? 66 : 46);
        for (let k = 0; k < 6; k++) { const hit = placed.find((r) => Math.abs(r[0] - bx) < (r[2] + tw) / 2 && Math.abs(r[1] - by) < 19); if (!hit) break; by = hit[1] - 20; }
        placed.push([bx, by, tw]);
        x.globalAlpha = clamp(Math.min(s.t / 0.3, (s.t0 - s.t) / 0.12 + 0.3), 0, 1);
        const l = bx - tw / 2, t2 = by - 9, rr = 6;
        x.beginPath(); x.moveTo(l + rr, t2); x.lineTo(l + tw - rr, t2); x.arcTo(l + tw, t2, l + tw, t2 + rr, rr); x.lineTo(l + tw, t2 + 18 - rr); x.arcTo(l + tw, t2 + 18, l + tw - rr, t2 + 18, rr);
        x.lineTo(bx + 4, t2 + 18); x.lineTo(b.x + 2, b.y - (b.para ? 44 : 22)); x.lineTo(bx - 3, t2 + 18); x.lineTo(l + rr, t2 + 18); x.arcTo(l, t2 + 18, l, t2 + 18 - rr, rr); x.lineTo(l, t2 + rr); x.arcTo(l, t2, l + rr, t2, rr); x.closePath();
        x.fillStyle = '#fffdf6'; x.fill(); x.strokeStyle = b.cap ? '#b3261e' : ink; x.lineWidth = b.cap ? 1.6 : 1.1; x.stroke();
        x.fillStyle = b.cap ? '#8f1d16' : '#1b1f28'; x.fillText(s.txt, bx, by + 0.5);
      }
      x.restore();
    }

    function drawPlanes(tm) {
      for (const f of flags) {
        const a = 1;
        x.save(); x.globalAlpha = a; x.translate(f.x, f.y);
        if (!f.land) { x.strokeStyle = ink; x.lineWidth = 1; x.fillStyle = '#f4f1ea'; x.beginPath(); x.arc(0, -52, 18, Math.PI, 0); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-18, -52); x.lineTo(0, -26); x.lineTo(18, -52); x.stroke(); }
        x.strokeStyle = '#5a4630'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -26); x.stroke();
        const wv = Math.sin(tm / 200) * 1.5, fw = 22, fh = 14, fx0 = 1, fy0 = -26;
        for (let k = 0; k < 7; k++) { x.fillStyle = k % 2 ? '#ffffff' : '#c8102e'; x.fillRect(fx0, fy0 + k * fh / 7 + (k % 2 ? wv * 0.2 : 0), fw, fh / 7 + 0.4); }
        x.fillStyle = '#0a3161'; x.fillRect(fx0, fy0, fw * 0.45, fh * 0.55);
        x.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) x.fillRect(fx0 + 1.6 + i * 3.1, fy0 + 1.6 + j * 3.4, 1.1, 1.1);
        x.strokeStyle = ink; x.lineWidth = 0.8; x.strokeRect(fx0, fy0, fw, fh);
        x.restore();
      }
      for (const pl of planes) {
        if (pl.trans) { drawTransport(pl, tm); continue; }
        x.save(); x.translate(pl.x, pl.y); x.scale(pl.dir * 1.9, 1.9); x.rotate(pl.ang);
        // Zwerg im Cockpit: rote Zipfelmütze, Gesicht, weißer Bart
        x.fillStyle = '#e8b48a'; x.beginPath(); x.arc(-4, -9, 4.2, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#f4f4f4'; x.beginPath(); x.moveTo(-8, -8); x.quadraticCurveTo(-4, 0, 0, -8); x.fill();
        x.fillStyle = '#d33b2c'; x.beginPath(); x.moveTo(-8.5, -11); x.lineTo(0.5, -11); x.lineTo(-9 - Math.sin(tm / 90) * 2, -21); x.closePath(); x.fill();
        // Papierflieger: zwei Flügel, Falz in der Mitte
        x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = 1.3;
        x.fillStyle = '#e6e2d8'; x.beginPath(); x.moveTo(30, 0); x.lineTo(-30, -6); x.lineTo(-22, 2); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(30, 0); x.lineTo(-30, 10); x.lineTo(-22, 2); x.closePath(); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(30, 0); x.lineTo(-22, 2); x.stroke();
        x.restore();
      }
    }
    function drawFields(tm) {
      for (const f of fields) {
        if (f.x + f.r < camX || f.x - f.r > camX + VW) continue;
        x.save(); x.globalCompositeOperation = 'lighter'; const pu = 0.75 + Math.sin(tm / 300) * 0.25;
        const gg = x.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r); gg.addColorStop(0, `rgba(47,191,113,${0.28 * pu})`); gg.addColorStop(1, 'rgba(47,191,113,0)'); x.fillStyle = gg; x.beginPath(); x.ellipse(f.x, f.y - 6, f.r, f.r * 0.35, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#7dffb0'; for (let k = 0; k < 7; k++) { const q = ((tm / 1400 + k / 7) % 1), px = f.x + Math.sin(k * 2.3) * f.r * 0.8; x.globalAlpha = (1 - q) * 0.8; x.fillRect(Math.round(px) - 1, Math.round(f.y - 8 - q * 60) - 4, 3, 9); x.fillRect(Math.round(px) - 4, Math.round(f.y - 8 - q * 60) - 1, 9, 3); }
        x.restore();
      }
    }
    function drawMarks(tm) {
      for (const t of T) {   // Schutzengel: goldener Heiligenschein; Kriegsschrei: rote Funken über dem Panzer
        if (t.dead) continue;
        if (t.angel) { const k = t.scale, cy = t.y - 44 * k + Math.sin(tm / 300) * 2; x.save(); x.strokeStyle = '#f5d76e'; x.lineWidth = 3; x.globalAlpha = 0.9; x.beginPath(); x.ellipse(t.x, cy, 14 * k, 4 * k, 0, 0, Math.PI * 2); x.stroke(); x.restore(); }
        if (t.cryR > 0 && R() < 0.15) parts.push({ x: t.x + (R() - 0.5) * 30, y: t.y - 30 * t.scale, vx: (R() - 0.5) * 30, vy: -50 - R() * 40, t: 0, life: 0.6, kind: 'spark', c: '#ff5a3c', r: 2 });
      }
      for (const t of T) {
        if (t.dead || !(t.marked > 0)) continue;
        const k = t.scale, cx = t.x, cy = t.y - 14 * k, r = (30 + Math.sin(tm / 150) * 4) * k;
        x.save(); x.strokeStyle = '#ff3b30'; x.lineWidth = 3; x.globalAlpha = 0.9; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
        x.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(cx + a * r * 0.6, cy + b * r * 0.6); x.lineTo(cx + a * r * 1.35, cy + b * r * 1.35); } x.stroke(); x.restore();
      }
    }
    // Burg (Burg erobern): Mauer mit zwei Türmen, Tor, Bergfried mit Fahne; Risse je nach Schaden, zerstört = Trümmerhaufen
    function paintCastle(t, tm) {
      const st = dark ? '#8f8a80' : '#bdb6a6', st2 = dark ? '#6f6a61' : '#a19a89', ln = 'rgba(40,34,28,.55)';
      x.lineWidth = 0.9; x.strokeStyle = ink;
      if (t.dead) {
        x.fillStyle = st2; x.beginPath(); x.moveTo(-34, 0); x.lineTo(-24, -9); x.lineTo(-14, -6); x.lineTo(-6, -14); x.lineTo(4, -8); x.lineTo(14, -12); x.lineTo(24, -5); x.lineTo(34, 0); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = st; for (let k = 0; k < 7; k++) { const bx = -26 + k * 8.5, by = -5 - ((k * 37) % 7); x.fillRect(bx, by, 6, 4); x.strokeRect(bx, by, 6, 4); }
        if (R() < 0.25) parts.push({ x: t.x + (R() - 0.5) * 60, y: t.y - 20, vx: wind * 6, vy: -40 - R() * 30, t: 0, life: 1.4, kind: 'smoke', r: 6 + R() * 6 });
        return;
      }
      const tower = (x0) => { x.fillStyle = st; x.beginPath(); x.rect(x0, -42, 12, 42); x.fill(); x.stroke(); for (let k = 0; k < 3; k++) { x.fillStyle = st; x.fillRect(x0 - 1 + k * 5, -46, 3, 4); x.strokeRect(x0 - 1 + k * 5, -46, 3, 4); } x.fillStyle = '#2b2520'; x.fillRect(x0 + 4.5, -34, 3, 6); };
      x.fillStyle = st; x.beginPath(); x.rect(-26, -26, 52, 26); x.fill(); x.stroke();
      for (let k = 0; k < 8; k++) { x.fillRect(-25 + k * 6.6, -30, 3.6, 4); x.strokeRect(-25 + k * 6.6, -30, 3.6, 4); }
      x.strokeStyle = ln; x.lineWidth = 0.5; for (let r2 = 1; r2 < 5; r2++) { x.beginPath(); x.moveTo(-26, -r2 * 5.2); x.lineTo(26, -r2 * 5.2); x.stroke(); for (let c = -26 + (r2 % 2) * 4; c < 26; c += 8) { x.beginPath(); x.moveTo(c, -r2 * 5.2); x.lineTo(c, -r2 * 5.2 + 5.2); x.stroke(); } }
      x.fillStyle = st2; x.strokeStyle = ink; x.lineWidth = 0.9; x.beginPath(); x.rect(-9, -40, 18, 14); x.fill(); x.stroke();
      for (let k = 0; k < 3; k++) { x.fillRect(-9 + k * 7, -43, 4, 3); x.strokeRect(-9 + k * 7, -43, 4, 3); }
      tower(-30); tower(18);
      x.fillStyle = '#3a2a1c'; x.beginPath(); x.moveTo(-6, 0); x.lineTo(-6, -10); x.arc(0, -10, 6, Math.PI, 0); x.lineTo(6, 0); x.closePath(); x.fill(); x.stroke();
      x.strokeStyle = 'rgba(200,170,110,.7)'; x.lineWidth = 0.5; for (let k = -4; k <= 4; k += 2.6) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, -14); x.stroke(); }
      const wv = Math.sin(tm / 220) * 1.6;
      x.strokeStyle = ink; x.lineWidth = 0.9; x.beginPath(); x.moveTo(0, -43); x.lineTo(0, -60); x.stroke();
      x.fillStyle = t.p.color; x.beginPath(); x.moveTo(0, -60); x.quadraticCurveTo(7, -59 + wv, 13, -57 + wv * 0.5); x.lineTo(0, -52); x.closePath(); x.fill(); x.stroke();
      const dmg = 1 - clamp(t.hp / t.hpMax, 0, 1);
      if (dmg > 0.2) { x.strokeStyle = '#2b2520'; x.lineWidth = 0.8; const n = Math.floor(dmg * 9); for (let k = 0; k < n; k++) { const sx = -24 + ((k * 29) % 48), sy = -4 - ((k * 13) % 20); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 3, sy - 4); x.lineTo(sx + 1, sy - 7); x.lineTo(sx + 4, sy - 11); x.stroke(); } }
      if (dmg > 0.5 && R() < dmg * 0.25) parts.push({ x: t.x + (R() - 0.5) * 90, y: t.y - 60 - R() * 30, vx: wind * 6, vy: -40, t: 0, life: 1.2, kind: 'smoke', r: 5 + R() * 5 });
      if (dmg > 0.7 && R() < 0.3) parts.push({ x: t.x + (R() - 0.5) * 80, y: t.y - 50, vx: (R() - 0.5) * 30, vy: -60 - R() * 40, t: 0, life: 0.5, kind: 'ember', r: 1.5 + R() * 2 });
    }
    function drawTankGlow() {
      x.save(); x.beginPath(); x.rect(camX - 10, -40, VW + 20, TH + 80); groundPath(); x.clip('evenodd'); x.globalCompositeOperation = 'lighter';
      for (const t of T) { if (t.dead || t.x < camX - 80 * t.scale || t.x > camX + VW + 80 * t.scale) continue; const k = t.scale, c = t.p.color.length === 7 ? t.p.color : '#4f7cff', tg = x.createRadialGradient(t.x, t.y - 8 * k, 4 * k, t.x, t.y - 8 * k, 46 * k); tg.addColorStop(0, rgba(c, t === cur() ? 0.42 : 0.24)); tg.addColorStop(1, rgba(c, 0)); x.fillStyle = tg; x.beginPath(); x.arc(t.x, t.y - 8 * k, 46 * k, 0, Math.PI * 2); x.fill(); }
      x.restore();
    }
    // Tarnung: Panzer wird zu einem flimmernden Gitter aus Pixeln (Löcher ausstanzen, Rest blass einfärben)
    let cloakPat = null;
    function cloakOut(t, tm) {
      if (!cloakPat) { const cv = document.createElement('canvas'); cv.width = cv.height = 4; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 2, 2); c.fillRect(2, 2, 2, 2); cloakPat = x.createPattern(cv, 'repeat'); }
      const k = t.scale, sh = Math.floor(tm / 120) % 2 * 2;
      x.save(); x.translate(sh, 0); x.globalCompositeOperation = 'destination-out'; x.fillStyle = cloakPat; x.fillRect(t.x - 60 * k - sh, t.y - 80 * k, 120 * k, 100 * k);
      x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.55; x.fillStyle = '#b8bfe0'; x.fillRect(t.x - 60 * k - sh, t.y - 80 * k, 120 * k, 100 * k); x.restore();
    }
    function oneTankBox(t) {
      const k = t.scale || 1, a = Math.max(camX, t.x - 110 * k), c2 = Math.min(camX + VW, t.x + 110 * k);
      if (c2 <= a) return null; return [a, Math.max(0, t.y - 150 * k), c2, Math.min(TH, t.y + 60 * k)];
    }
    function dwarfBox() {
      let a = Infinity, b = Infinity, c2 = -Infinity, d = -Infinity;
      const add = (px, py, l, t2, r2, bt) => { if (px - l < a) a = px - l; if (py - t2 < b) b = py - t2; if (px + r2 > c2) c2 = px + r2; if (py + bt > d) d = py + bt; };
      if (build) { for (const dw of build.dw) add(dw.x, dw.y, 20, 40, 20, 10); for (const L of build.lad || []) add(L.x, L.y1, 20, 10, 20, L.y0 - L.y1 + 10); for (const q of build.plats || []) add(q.x, q.y, 20, 10, 20, 14); }
      if (ladFx) { for (const L of ladFx.lad) add(L.x, L.y1, 20, 10, 20, L.y0 - L.y1 + 10); for (const q of ladFx.plats) add(q.x, q.y, 20, 10, 20, 14); }
      if (a === Infinity) return null;
      a = Math.max(camX, a); c2 = Math.min(camX + VW, c2); if (c2 <= a) return null;
      return [a, Math.max(0, b), c2, Math.min(TH, d)];
    }
    function drawTag(t, tm) {
      if (t.off) return;
      if (t.dead && ((t.liq && t.sinkK > 0.6) || t.burn > 5.6)) return;
      if (wx === 'fog' && t !== cur() && Math.abs(t.x - cur().x) > 420) return;
      const y0 = t.tagY;
      x.font = `700 15px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const name = (t.p.name.length > 12 ? t.p.name.slice(0, 11) + '…' : t.p.name) + (t.cls ? ` · ${CLS[t.cls].short}` : ''), w = Math.max(64, x.measureText(name).width + 18);
      x.fillStyle = 'rgba(12,14,28,.72)'; x.strokeStyle = rgba(t.p.color.length === 7 ? t.p.color : '#4f7cff', 0.9); x.lineWidth = 1.6;
      x.beginPath(); x.roundRect(t.x - w / 2, y0 - 22, w, 30, 9); x.fill(); x.stroke();
      x.fillStyle = t.dead ? '#8a8f98' : '#ffffff'; x.fillText(name, t.x, y0 - 12);
      x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(t.x - w / 2 + 6, y0 - 2, w - 12, 4);
      x.fillStyle = t.hp / t.hpMax > 0.5 ? '#2fbf71' : t.hp / t.hpMax > 0.25 ? '#f2b632' : '#e0483e'; x.fillRect(t.x - w / 2 + 6, y0 - 2, (w - 12) * clamp(t.hp / t.hpMax, 0, 1), 4);
      if (t === cur() && !over && phase === 'aim') { const b = Math.sin(tm / 180) * 4; x.fillStyle = t.p.color; x.beginPath(); x.moveTo(t.x - 9, y0 - 34 + b); x.lineTo(t.x + 9, y0 - 34 + b); x.lineTo(t.x, y0 - 24 + b); x.closePath(); x.fill(); }
    }
    // Kisten/Fässer schwimmen: Wasserspiegel neben dem Körper (darunter ist das Wasser verdrängt), knapp eingetaucht und leicht wippend
    function floatOn(c, hgt, tm, dt) {
      let ws = Infinity;
      if (grainsOn) {
        for (const dx of [-20, 20, -26, 26]) { const q = clamp(Math.floor((c.x + dx) / GC), 0, GW - 1); if (wTop[q] < GH && wTop[q] < gTop[q] + 1) ws = Math.min(ws, wTop[q] * GC); }
        if (WP.length) {   // bewegtes Wasser (Teilchen) neben der Kiste: Oberfläche = 4. höchstes Teilchen (einzelne Spritzer zählen nicht)
          const ys = []; for (const q of WP) { const ax = Math.abs(q.x - c.x); if (ax > 19 && ax < 36 && q.y > c.y - hgt - 60 && q.y < c.y + 60) ys.push(q.y); }
          if (ys.length >= 6) { ys.sort((u, v) => u - v); ws = Math.min(ws, ys[3]); }
        }
      }
      if (waterY < TH) ws = Math.min(ws, waterY);
      if (ws === Infinity || ws < c.y - hgt - 30) { if (c.swim && (c.wsMiss = (c.wsMiss || 0) + dt) < 0.5) ws = c.ws; else { c.swim = false; return false; } } else c.wsMiss = 0;
      if (!c.swim && ws > c.y + 3) return false;
      if (rockFloor(c.x, ws - 2) < ws + hgt * 0.45) { c.swim = false; return false; }   // zu flach: liegt auf dem Grund
      c.ws = c.swim && c.ws != null ? c.ws + (ws - c.ws) * Math.min(1, dt * 2.5) : ws;
      const target = c.ws + hgt * 0.32 + Math.sin(tm / 520 + (c.sway || 0)) * 1.3;
      c.y = c.swim ? c.y + (target - c.y) * Math.min(1, dt * 4) : Math.min(c.y, target); c.swim = true; c.tilt = Math.sin(tm / 700 + (c.sway || 0) * 2) * 0.06;
      const f = floorAt(c.x, c.ws - 2); if (c.y > f) c.y = f;
      return true;
    }
    function drawCrate(c, tm) {
      x.save(); x.translate(c.x, c.y); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = ink; x.lineWidth = 2;
      if (c.fall) {
        const sw = Math.sin(tm / 400 + c.sway) * 0.12; x.rotate(sw);
        const cg2 = x.createLinearGradient(-28, 0, 28, 0); cg2.addColorStop(0, dark ? '#3b4252' : '#ffffff'); cg2.addColorStop(1, dark ? '#4b5468' : '#ffe9c2');
        x.fillStyle = cg2; x.beginPath(); x.arc(0, -54, 28, Math.PI, 0); x.quadraticCurveTo(14, -48, 0, -52); x.quadraticCurveTo(-14, -48, -28, -54); x.closePath(); x.fill(); x.stroke();
        x.lineWidth = 1.2; x.beginPath(); x.moveTo(-9, -80); x.quadraticCurveTo(-12, -64, -14, -51); x.moveTo(9, -80); x.quadraticCurveTo(12, -64, 14, -51); x.stroke();
        x.lineWidth = 1.4; x.beginPath(); x.moveTo(-27, -54); x.lineTo(-12, -26); x.moveTo(27, -54); x.lineTo(12, -26); x.moveTo(-1, -52); x.lineTo(0, -26); x.stroke();
      } else if (c.swim) x.rotate(c.tilt || 0); else { x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(0, 1, 18, 3.5, 0, 0, Math.PI * 2); x.fill(); }
      // Holzkiste mit Brettern und Eckbeschlägen (episch = lila, golden = Gold)
      const tier = c.tier || 'normal';
      if (tier !== 'normal') { x.scale(1.15, 1.15); if (!c.fall) { x.save(); x.globalAlpha = 0.35 + 0.15 * Math.sin(tm / 250); x.fillStyle = tier === 'gold' ? '#ffd84d' : '#b48cff'; x.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + tm / 2000, r1 = k % 2 ? 22 : 34; x.lineTo(Math.cos(a) * r1, -14 + Math.sin(a) * r1); } x.closePath(); x.fill(); x.restore(); } }
      const TC = { normal: dark ? ['#8a7048', '#5e4a2e'] : ['#f3d9a2', '#d3a75f'], epic: ['#c9a8ff', '#7b4fd6'], gold: ['#fff0a8', '#e0a106'] }[tier];
      const gr = x.createLinearGradient(0, -28, 0, 0); gr.addColorStop(0, TC[0]); gr.addColorStop(1, TC[1]);
      x.fillStyle = gr; prect(x, -15, -28, 30, 28, 7, 0.5); x.fill();
      x.strokeStyle = dark ? 'rgba(255,230,180,.25)' : 'rgba(120,70,20,.35)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-13, -19); x.lineTo(13, -19); x.moveTo(-13, -10); x.lineTo(13, -10); x.stroke();
      x.strokeStyle = tier === 'gold' ? '#b07800' : tier === 'epic' ? '#5a35a8' : dark ? '#c9a46a' : '#8a5a22'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(-12, -25); x.lineTo(12, -3); x.stroke();
      x.fillStyle = dark ? '#aab2c0' : '#7b8494'; [[-15, -28], [11, -28], [-15, -4], [11, -4]].forEach(([qx, qy]) => x.fillRect(qx, qy, 4, 4));
      x.strokeStyle = ink; x.lineWidth = 2; prect(x, -15, -28, 30, 28, 7, 0.5); x.stroke();
      // Etikett: Leben = Kreuz, Waffe = Granate, Extra = Stern
      const kc = tier === 'gold' ? '#e0a106' : tier === 'epic' ? '#7b4fd6' : c.kind === 'hp' ? '#2fbf71' : c.kind.startsWith('b:') ? '#13a8a8' : c.kind.startsWith('w:') ? '#e0483e' : '#4f7cff';
      x.fillStyle = dark ? '#1b1f28' : '#ffffff'; x.beginPath(); x.arc(0, -14, 8.5, 0, Math.PI * 2); x.fill(); x.strokeStyle = kc; x.lineWidth = 2; x.stroke();
      x.fillStyle = kc;
      if (tier === 'gold') { x.beginPath(); x.moveTo(-5.5, -10); x.lineTo(-5.5, -17); x.lineTo(-2.8, -13.5); x.lineTo(0, -18.5); x.lineTo(2.8, -13.5); x.lineTo(5.5, -17); x.lineTo(5.5, -10); x.closePath(); x.fill(); }
      else if (tier === 'epic') { x.beginPath(); x.moveTo(0, -20); x.lineTo(5.5, -14); x.lineTo(0, -8); x.lineTo(-5.5, -14); x.closePath(); x.fill(); }
      else if (c.kind === 'hp') { x.fillRect(-1.8, -19, 3.6, 10); x.fillRect(-5, -15.8, 10, 3.6); }
      else if (c.kind.startsWith('b:')) { x.beginPath(); x.moveTo(0, -20.5); x.lineTo(5.5, -18); x.lineTo(5, -12.5); x.quadraticCurveTo(3.5, -8.8, 0, -7.5); x.quadraticCurveTo(-3.5, -8.8, -5, -12.5); x.lineTo(-5.5, -18); x.closePath(); x.fill(); }   // Buff: Wappenschild
      else if (c.kind.startsWith('w:')) { x.beginPath(); x.arc(0, -13, 4, 0, Math.PI * 2); x.fill(); x.fillRect(-1.2, -19.5, 2.4, 3.5); }
      else { x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 2.4 : 5.6; x.lineTo(Math.cos(a) * rr, -14 + Math.sin(a) * rr); } x.closePath(); x.fill(); }
      if (!c.fall) { const g = 0.5 + 0.5 * Math.sin(tm / 300 + c.sway); x.globalAlpha = 0.35 * g; x.strokeStyle = kc; x.lineWidth = 3; prect(x, -19, -32, 38, 36, 9, 0.3); x.stroke(); x.globalAlpha = 1; }
      x.restore();
    }
    // Pixel-Maulwurf mit Bohrer-Nase (Wühler): unter der Erde im Tunnel sichtbar, springt beim Auftauchen raus
    // erste Luft direkt über (px, py) innerhalb von 140 px (Oberfläche bzw. Höhlenboden über einem Tunnel); null = tief im Fels
    const MOLE_BUR = 0.45;   // so lange gräbt sich der Wühler ein
    function surfAbove(px, py) { for (let y = py - 14; y > py - 140; y -= 3) if (!solidAt(px, y)) { let z = y; while (z < py && !solidAt(px, z + 1)) z++; return z + 1; } return null; }
    function drawMole(px, py, dir, tm, dig) {
      x.save(); x.translate(px, py); x.scale(dir, 1); const P = (a, b, w, h, c) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
      P(-10, -7, 18, 13, '#6b4a2f'); P(-8, -9, 14, 3, '#7d5838'); P(-10, 4, 18, 2, '#4e3420');   // Körper
      P(-12, -3, 3, 5, '#5a3d26');   // Schwanz
      P(4, -5, 3, 3, '#1b1b1b'); P(5, -5, 1, 1, '#ffffff');   // Auge
      P(8, -4, 4, 4, '#f29bb0');   // Nase
      const sp = dig ? Math.floor(tm / 40) % 2 : 0; P(-6, 5 + sp, 4, 3, '#f2c9a0'); P(2, 5 - sp, 4, 3, '#f2c9a0');   // Schaufelpfoten
      if (dig) { const ph = Math.floor(tm / 30) % 3; P(12, -6, 5, 8, '#9aa1ad'); P(17, -4, 3, 4, '#c9ccd6'); P(12, -6 + ph * 2, 5, 2, '#5a5f6b'); }   // Bohrer
      x.restore();
    }
    function drawShell(s, tm) {
      if (s.wait > 0) return;
      if (!s.dead && s.mode === 'mag') { x.save(); x.strokeStyle = s.w.c; x.lineWidth = 2.5; for (let k = 0; k < 3; k++) { const q = ((tm / 600 + k / 3) % 1); x.globalAlpha = q * 0.7; x.beginPath(); x.arc(s.x, s.y, 20 + (1 - q) * 220, 0, Math.PI * 2); x.stroke(); } x.restore(); }
      if (!s.dead && s.dive === 'hover' && s.tgt) { x.save(); x.strokeStyle = s.w.c; x.globalAlpha = 0.5 + 0.4 * Math.sin(tm / 60); x.lineWidth = 2; x.setLineDash([6, 6]); x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.tgt[0], s.tgt[1]); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(s.tgt[0], s.tgt[1], 16, 0, Math.PI * 2); x.stroke(); x.restore(); }
      if (s.trail.length > 1) {   // leuchtender Schweif
        x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; const n = s.trail.length;
        const bw = s.o && s.o.boss ? 2 : 1; for (let k = 1; k < n; k++) { const q = k / n; x.strokeStyle = s.o && s.o.boss ? '#ff5a3c' : s.w.c; x.globalAlpha = q * q * 0.35; x.lineWidth = (2 + q * 9) * bw; x.beginPath(); x.moveTo(...s.trail[k - 1]); x.lineTo(...s.trail[k]); x.stroke(); }
        x.strokeStyle = '#ffffff'; for (let k = Math.floor(n / 2); k < n; k++) { const q = k / n; x.globalAlpha = q * q * 0.55; x.lineWidth = 1 + q * 2; x.beginPath(); x.moveTo(...s.trail[k - 1]); x.lineTo(...s.trail[k]); x.stroke(); }
        x.restore();
      }
      if (s.dead) return;
      if (s.w.id === 'keg' && !s.dead) { x.save(); x.translate(s.x, s.y); x.rotate(tm / 110); x.translate(0, 15); drawBarrel({ x: 0, y: 0 }, tm); x.restore(); return; }
      if (s.w.id === 'shuri') { x.save(); x.translate(s.x, s.y); x.rotate(tm / 35 + (s.spin || 0)); x.fillStyle = '#a7afc2'; x.strokeStyle = '#1d2130'; x.lineWidth = 2; x.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? 2.6 : 8, a = k * Math.PI / 4; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke(); x.fillStyle = ink; x.beginPath(); x.arc(0, 0, 1.2, 0, Math.PI * 2); x.fill(); x.restore(); return; }
      x.save(); x.translate(s.x, s.y);
      if (s.w.k === 'buster') { const ang = s.mode === 'buster' ? Math.atan2(s.bdy, s.bdx) : Math.atan2(s.vy, s.vx); x.rotate(ang); const P = (a, b, w2, h2, c) => { x.fillStyle = c; x.fillRect(a, b, w2, h2); };
        P(-14, -4, 18, 8, '#5d6b7a'); P(-14, -4, 18, 2, '#8796a6'); P(-12, -1, 3, 2, '#e0483e'); P(-7, -1, 3, 2, '#ffd36a');   // Körper mit Warnstreifen
        P(-17, -6, 4, 3, '#3d4652'); P(-17, 3, 4, 3, '#3d4652');   // Flossen
        const sp = Math.floor((s.spin || tm / 30)) % 2; P(4, -3, 4, 6, '#c9ccd6'); P(8, -2, 3, 4, sp ? '#9aa1ad' : '#e6e8ee'); P(11, -1, 2, 2, '#ffffff');   // Bohrspitze
        x.restore(); return; }
      if (s.mode === 'mole') { if (s.bur != null && s.bur < MOLE_BUR) { x.rotate(s.dir * (0.6 + 0.9 * s.bur / MOLE_BUR)); } drawMole(0, 0, s.dir, tm, true); x.restore(); return; }
      if (s.w.k === 'mole') { const dr = s.vx >= 0 ? 1 : -1; x.rotate(Math.atan2(s.vy, Math.abs(s.vx)) * dr * 0.8); x.scale(1.5, 1.5); drawMole(0, 0, dr, tm, Math.floor(tm / 90) % 2 === 0); x.restore(); return; }   // fliegender Maulwurf (zappelt)
      const bossS = s.o && s.o.boss && !s.w.heal, big = (['big', 'nuke'].includes(s.w.id) ? (s.w.id === 'nuke' ? 11 : 8) : s.w.mega ? 10 : s.sub ? 4 : 6) * (bossS ? 1.9 : 1);
      if (bossS) {   // Boss-Geschoss: dunkelrote, pulsierende Hülle mit Funken
        x.save(); x.globalCompositeOperation = 'lighter'; const pu = 0.6 + 0.4 * Math.sin(tm / 70 + s.x * 0.01);
        x.strokeStyle = rgba('#ff3a1a', 0.55 * pu); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, big * 1.9 + pu * 3, 0, Math.PI * 2); x.stroke();
        x.fillStyle = rgba('#ff7a1a', 0.18); x.beginPath(); x.arc(0, 0, big * 2.6, 0, Math.PI * 2); x.fill(); x.restore();
        if (R() < 0.5) parts.push({ x: s.x + (R() - 0.5) * big, y: s.y + (R() - 0.5) * big, vx: -s.vx * 0.08 + (R() - 0.5) * 50, vy: -s.vy * 0.08 + (R() - 0.5) * 50, t: 0, life: 0.45, kind: 'ember', r: 1.6 + R() * 1.6 });
      }
      { x.globalCompositeOperation = 'lighter'; const hg = x.createRadialGradient(0, 0, 0, 0, 0, big * 3.4); hg.addColorStop(0, rgba(s.w.c.length === 7 ? s.w.c : '#ffcc66', 0.75)); hg.addColorStop(1, rgba(s.w.c.length === 7 ? s.w.c : '#ffcc66', 0)); x.fillStyle = hg; x.beginPath(); x.arc(0, 0, big * 3.4, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; }
      if (s.mode === 'saw') { x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,220,140,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 14, 0, Math.PI * 2); x.stroke(); x.restore(); x.rotate(s.spin); x.fillStyle = '#5a5f6b'; x.beginPath(); x.arc(0, 0, 4, 0, Math.PI * 2); x.fill(); x.fillStyle = '#c9ccd6'; x.strokeStyle = ink; x.lineWidth = 1.5; x.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr = k % 2 ? 9 : 13; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.stroke(); }
      else if (s.w.k === 'ghost') { x.fillStyle = 'rgba(200,215,240,.85)'; x.beginPath(); x.arc(0, -2, 9, Math.PI, 0); x.lineTo(9, 8); x.lineTo(4, 5); x.lineTo(0, 8); x.lineTo(-4, 5); x.lineTo(-9, 8); x.closePath(); x.fill(); x.strokeStyle = ink; x.lineWidth = 1.2; x.stroke(); x.fillStyle = ink; x.fillRect(-4, -4, 2, 3); x.fillRect(2, -4, 2, 3); }
      else { x.fillStyle = s.w.k === 'timer' ? '#26262b' : mix(s.w.c.length === 7 ? s.w.c : '#ffcc66', '#ffffff', 0.55); x.beginPath(); x.arc(0, 0, big, 0, Math.PI * 2); x.fill(); x.strokeStyle = s.w.c; x.lineWidth = 2; x.stroke(); if (s.w.k !== 'timer') { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(-big * 0.25, -big * 0.25, big * 0.45, 0, Math.PI * 2); x.fill(); } if (s.w.k === 'timer') { x.fillStyle = '#fff'; x.font = `800 9px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.max(0, Math.ceil(s.w.fuse - s.age))), 0, 0.5); } }
      x.restore();
    }
    function drawBoom(b) {
      const k = b.t / (b.big ? 0.9 : 0.6);
      if (b.heal) { x.strokeStyle = '#2fbf71'; x.globalAlpha = 1 - k; x.lineWidth = 4; x.beginPath(); x.arc(b.x, b.y, b.r * (0.3 + k), 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1; return; }
      if (b.erase) { x.fillStyle = dark ? 'rgba(255,160,190,.25)' : 'rgba(255,140,170,.35)'; x.globalAlpha = 1 - k; pcirc(x, b.x, b.y, b.r * (0.6 + k * 0.4), 5, 0.2); x.fill(); x.globalAlpha = 1; return; }
      if (b.muzzle) {   // Mündungsfeuer
        if (k > 0.35) return; const q = 1 - k / 0.35; x.save(); x.translate(b.x, b.y); x.rotate(-b.ang); x.globalCompositeOperation = 'lighter';
        x.fillStyle = `rgba(255,200,90,${0.9 * q})`; x.beginPath(); x.moveTo(0, -7 * q); x.lineTo(26 * q, 0); x.lineTo(0, 7 * q); x.lineTo(8 * q, 0); x.closePath(); x.fill();
        x.fillStyle = `rgba(255,250,220,${q})`; x.beginPath(); x.arc(2, 0, 6 * q, 0, Math.PI * 2); x.fill(); x.restore(); return;
      }
      const r = Math.max(10, b.r);
      if (!b.puffs) b.puffs = Array.from({ length: 7 + Math.min(8, r / 12 | 0) }, () => { const a = R() * Math.PI * 2, d = R() * 0.55; return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.8 - 0.15, s: 0.35 + R() * 0.3, up: 0.2 + R() * 0.4 }; });
      x.save();
      if (b.leg && k < 0.8) { x.save(); x.globalCompositeOperation = 'lighter'; const q = k / 0.8; x.strokeStyle = rgba(b.leg, 0.9 * (1 - q)); x.lineWidth = 14 * (1 - q) + 2; x.beginPath(); x.arc(b.x, b.y, r * (0.5 + q * 2.6), 0, Math.PI * 2); x.stroke(); x.lineWidth = 3; for (let j = 0; j < 14; j++) { const an = j / 14 * Math.PI * 2 + b.x * 0.01, r0 = r * (0.4 + q), r1 = r * (1 + q * 2.4); x.beginPath(); x.moveTo(b.x + Math.cos(an) * r0, b.y + Math.sin(an) * r0); x.lineTo(b.x + Math.cos(an) * r1, b.y + Math.sin(an) * r1); x.stroke(); } x.restore(); }
      // Pixel-Explosion aus Einzelteilen: beim ersten Bild Feuerfetzen losschicken, jeder mit eigener Richtung, Größe und Windempfindlichkeit
      if (!b.fs) { b.fs = 1; gasBlob(b.x, b.y - r * 0.15, r * 0.6, GASF, 0.95, 18, 26); gasBlob(b.x, b.y - r * 0.35, r * 0.9, GASS, 0.5, 260, 240); const n = Math.min(30, 8 + (r / 4) | 0);
        for (let m = 0; m < n; m++) { const a = Math.random() * Math.PI * 2, sp = (25 + Math.random() * Math.random() * 190) * Math.min(1.9, r / 42);
          parts.push({ x: b.x + Math.cos(a) * r * 0.15, y: b.y + Math.sin(a) * r * 0.15, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 30, t: 0, life: 0.5 + Math.random() * 0.6, kind: 'fire', sz: 1 + ((Math.random() * 3) | 0) }); } }
      // Zusatz: Funkenschauer, Staubwalze am Boden (beim ersten Bild)
      if (!b.fs2) { b.fs2 = 1; const n = Math.min(26, 8 + (r / 5) | 0);
        for (let m = 0; m < n; m++) { const a = -Math.PI * (0.05 + Math.random() * 0.9), sp = 260 + Math.random() * 420 * Math.min(1.6, r / 45); parts.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.35 + Math.random() * 0.45, kind: 'spark', c: Math.random() < 0.5 ? '#fff2a8' : '#ffb02e', r: 1.6 }); }
        const gy = gAt(b.x); if (Math.abs(gy - b.y) < r * 1.2) for (const sd of [-1, 1]) for (let m = 0; m < Math.min(12, 3 + r / 10); m++) parts.push({ x: b.x + sd * r * 0.4, y: gy - 3 - Math.random() * 6, vx: sd * (70 + Math.random() * 130) * Math.min(1.5, r / 50), vy: -10 - Math.random() * 30, t: 0, life: 0.6 + Math.random() * 0.5, kind: 'dust', r: 3 + Math.random() * 4 });   // Staubwalze
      }
      const px = (cx, cy) => x.fillRect(Math.floor(cx / GC) * GC, Math.floor(cy / GC) * GC, GC, GC);
      // warmes Licht auf der Umgebung
      if (k < 0.7) { x.save(); x.globalCompositeOperation = 'lighter'; const q = 1 - k / 0.7, gr = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * 2.4); gr.addColorStop(0, `rgba(255,170,60,${0.2 * q * q})`); gr.addColorStop(0.5, `rgba(255,110,30,${0.06 * q * q})`); gr.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = gr; x.fillRect(b.x - r * 2.4, b.y - r * 2.4, r * 4.8, r * 4.8); x.restore(); }
      // Pixel-Feuerball: wächst schnell, glüht von weiß über gelb/orange nach rot, Rand ausgefranst
      if (k < 0.55) { const q = k / 0.55, rr = r * (0.35 + 0.55 * Math.sqrt(q)) * (1 - q * 0.35), n0 = Math.ceil(rr / GC) + 1, ox0 = Math.floor(b.x / GC), oy0 = Math.floor((b.y - r * 0.15 * q) / GC);
        for (let oy = -n0; oy <= n0; oy++) for (let ox = -n0; ox <= n0; ox++) { const d = Math.sqrt(ox * ox + oy * oy) * GC, h = eHash(ox0 + ox + b.r, oy0 + oy) & 15, edge = rr * (0.82 + h / 15 * 0.3); if (d > edge) continue;
          const u = d / edge + q * 0.7 + (h & 3) * 0.04; x.fillStyle = u < 0.3 ? '#fffbe6' : u < 0.55 ? '#ffe27a' : u < 0.8 ? '#ffa531' : u < 1.05 ? '#f0602a' : '#a8321e'; x.fillRect((ox0 + ox) * GC, (oy0 + oy) * GC, GC, GC); } }
      // glühender Kraterrand
      if (k > 0.15 && b.r > 14) { const q = (k - 0.15) / 0.85, rr = b.r, n = Math.round(rr * 2 * Math.PI / GC); x.fillStyle = `rgba(255,${120 + (70 * (1 - q)) | 0},40,${0.75 * (1 - q)})`;
        for (let m = 0; m < n; m++) { const a = m / n * Math.PI * 2, cx = b.x + Math.cos(a) * (rr + 1), cy = b.y + Math.sin(a) * (rr + 1); if (solidAt(cx, cy) && !solidAt(b.x + Math.cos(a) * (rr - 4), b.y + Math.sin(a) * (rr - 4))) px(cx, cy); } }
      // zweite, dünnere Druckwelle (etwas später)
      if (k > 0.08 && k < 0.6) { const q = (k - 0.08) / 0.52, rr = r * (0.3 + q * 2.1), al = 0.45 * (1 - q) ** 1.5; x.fillStyle = `rgba(255,230,180,${al})`; const n = Math.max(12, Math.round(rr * 2 * Math.PI / GC / 2)); for (let m = 0; m < n; m++) { const a = m / n * Math.PI * 2 + 0.1; px(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr); } }
      // kurzer heller Blitz in der Mitte (Pixel)
      if (k < 0.12) { const q = 1 - k / 0.12, rr = r * 0.45, n0 = Math.ceil(rr / GC); x.fillStyle = `rgba(255,250,225,${q > 0.5 ? 1 : 0.66})`;
        for (let oy = -n0; oy <= n0; oy++) for (let ox = -n0; ox <= n0; ox++) if ((ox * ox + oy * oy) * GC * GC <= rr * rr) x.fillRect(Math.floor(b.x / GC + ox) * GC, Math.floor(b.y / GC + oy) * GC, GC, GC); }
      // Druckwelle als Pixel-Ring
      if (k < 0.5) { const q = k / 0.5, rr = r * (0.4 + q * 1.5), al = 0.8 * (1 - q) ** 2; x.fillStyle = b.ring ? `rgba(255,107,90,${al})` : `rgba(255,255,255,${al})`;
        const n = Math.max(12, Math.round(rr * 2 * Math.PI / GC)); for (let m = 0; m < n; m++) { const a = m / n * Math.PI * 2; x.fillRect(Math.floor((b.x + Math.cos(a) * rr) / GC) * GC, Math.floor((b.y + Math.sin(a) * rr) / GC) * GC, GC, GC); } }
      x.restore();
    }
    // ---------- Gas wie in Sandbox-Spielen: Feuer, Rauch und Dampf als Pixel-Zellen im Raster ----------
    // Jede Zelle steigt auf (Feuer schnell, Dampf mittel, Rauch langsam), weicht schräg und seitlich aus, wenn oben etwas ist,
    // wird im Freien vom Wind verweht und löst sich langsam auf. Feuer brennt kurz und wird zu Rauch. Fels, Erde und Wasser
    // sind fest → Gas staut sich unter Höhlendecken und kriecht an ihnen entlang, nichts glitcht durch.
    const GASF = 1, GASS = 2, GASD = 3;   // Feuer, Rauch, Dampf
    const gasT = new Uint8Array(GW * GH), gasL = new Uint16Array(GW * GH); let gasA = [], gasAcc = 0;
    const gasBlocked = (gx, gy) => gx < 0 || gx >= GW || gy >= GH || (gy >= 0 && (G[gy * GW + gx] || gasT[gy * GW + gx] || rockAt(gx * GC + 1.5, gy * GC + 1.5)));
    function gasAdd(px, py, type, life) {
      const gx = Math.floor(px / GC), gy = Math.floor(py / GC); if (gy < 0 || gasA.length > 5000 || gasBlocked(gx, gy)) return false;
      const k = gy * GW + gx; gasT[k] = type; gasL[k] = life; gasA.push(k); return true;
    }
    function gasBlob(px, py, rad, type, fill, lifeMin, lifeVar) {
      const n = Math.ceil(rad / GC), cx = Math.floor(px / GC), cy = Math.floor(py / GC);
      for (let oy = -n; oy <= n; oy++) for (let ox = -n; ox <= n; ox++) { if ((ox * ox + oy * oy) * GC * GC > rad * rad || Math.random() > fill) continue; gasAdd((cx + ox) * GC + 1.5, (cy + oy) * GC + 1.5, type, lifeMin + ((Math.random() * lifeVar) | 0)); }
    }
    function gasTick() {
      const next = [], wdir = windV > 0.08 ? 1 : windV < -0.08 ? -1 : 0, wp = Math.min(0.62, Math.abs(windV) * 0.14);   // Rauch/Dampf treiben spürbar mit dem Wind (Wind 2 ≈ 50 px/s)
      // von oben nach unten abarbeiten, damit eine Zelle pro Takt nur einmal zieht
      gasA.sort((a, b) => a - b);
      for (const k of gasA) {
        const t = gasT[k]; if (!t) continue;
        let L = gasL[k] - 1; const gx = k % GW, gy = (k / GW) | 0;
        if (L <= 0) { if (t === GASF && Math.random() < 0.7) { gasT[k] = GASS; gasL[k] = 240 + ((Math.random() * 240) | 0); next.push(k); } else gasT[k] = 0; continue; }
        if (t !== GASF && L < 60 && Math.random() < 0.03) { gasT[k] = 0; continue; }   // löst sich auf (Löcher am Rand)
        gasL[k] = L;
        const up = t === GASF ? 0.75 : t === GASD ? 0.6 : 0.35; let nx = gx, ny = gy;
        let wr; if (wdir && (wr = Math.random()) < wp && wr < wp * windF(gx * GC + 1.5, gy * GC + 1.5) && !gasBlocked(gx + wdir, gy)) nx = gx + wdir;   // Wind je nach Ort: im Freien voll, in der Höhle nur Luftzug nahe an Öffnungen
        else if (Math.random() < up) {
          const d = Math.random() < 0.5 ? -1 : 1;
          if (gy - 1 < 0) { gasT[k] = 0; continue; }
          if (!gasBlocked(gx, gy - 1) && Math.random() > 0.1) ny = gy - 1;
          else if (!gasBlocked(gx + d, gy - 1)) { nx = gx + d; ny = gy - 1; }
          else if (!gasBlocked(gx - d, gy - 1)) { nx = gx - d; ny = gy - 1; }
          else if (!gasBlocked(gx + d, gy)) nx = gx + d;   // unter einer Decke: seitlich weiterkriechen
          else if (!gasBlocked(gx - d, gy)) nx = gx - d;
        } else if (Math.random() < 0.12) { const d = Math.random() < 0.5 ? -1 : 1; if (!gasBlocked(gx + d, gy)) nx = gx + d; }   // wabern
        if (nx !== gx || ny !== gy) { const nk = ny * GW + nx; gasT[nk] = t; gasL[nk] = L; gasT[k] = 0; next.push(nk); } else next.push(k);
      }
      gasA = next;
    }
    function gasStep(dt) { if (!gasA.length) return; gasAcc = Math.min(gasAcc + dt, 0.1); while (gasAcc >= 1 / 60) { gasAcc -= 1 / 60; gasTick(); } }
    function drawGas() {
      if (!gasA.length) return;
      const P = {}, E = 0.3, tick = (performance.now() / 70) | 0;
      for (const k of gasA) {
        const t = gasT[k]; if (!t) continue; const L = gasL[k], gx = k % GW, gy = (k / GW) | 0; let c;
        if (t === GASF) { const f = (L + gHash(gx + tick, gy)) % 7; c = L > 22 ? (f < 2 ? '255,248,214,1' : '255,209,102,1') : L > 12 ? (f < 2 ? '255,209,102,1' : '255,138,30,1') : L > 5 ? '224,64,26,1' : '120,36,20,.9'; }
        else if (t === GASD) c = L > 90 ? (dark ? '232,238,246,.75' : '255,255,255,.8') : L > 40 ? (dark ? '200,210,224,.55' : '236,242,248,.6') : (dark ? '170,180,196,.35' : '220,228,238,.38');
        else { const hq = gHash(gx, gy) === 1; c = L > 160 ? (hq ? (dark ? '86,88,98,.8' : '70,70,76,.78') : dark ? '104,108,120,.78' : '92,92,98,.75') : L > 70 ? (hq ? (dark ? '120,124,138,.6' : '110,110,116,.58') : dark ? '138,142,156,.55' : '128,128,134,.55') : (dark ? '150,154,168,.32' : '150,150,156,.32'); }
        (P[c] || (P[c] = new Path2D())).rect(gx * GC - E, gy * GC - E, GC + 2 * E, GC + 2 * E);
      }
      for (const c in P) { x.fillStyle = `rgba(${c})`; x.fill(P[c]); }
    }
    // ---------- Einzelteile der Explosion: jedes Stück hat eigene Physik ----------
    // Wind wirkt nur im Freien (in Höhlen und unter Überhängen kaum), jedes Teil reagiert etwas anders darauf (q.wk).
    // Bewegung in kleinen Schritten mit Kollision gegen Fels und Körner → nichts glitcht durch Höhlendecken oder Wände.
    // Wie viel Wind kommt an (px, py) an? Im Freien 1. In Höhlen/Tunneln berechnet: je weiter weg vom nächsten Schacht/Loch nach draußen, desto weniger (nur Luftzug)
    let wfMemo = new Map(), wfT = -1;
    function windF(px, py) {
      if (wfT !== gustT) { wfMemo = new Map(); wfT = gustT; }   // jedes Bild neu (Gelände ändert sich)
      const key = Math.floor(px / 24) * 8192 + Math.floor(py / 24); let v = wfMemo.get(key); if (v !== undefined) return v;
      if (openAir(px, py)) v = 1; else { v = 0; for (let d = 12; d <= 320; d += 12) if (openAir(px - d, py) || openAir(px + d, py)) { v = 0.4 * (1 - d / 320) ** 2; break; } }
      wfMemo.set(key, v); return v;
    }
    const openAir = (px, py) => py < gAt(px) && !(py > 0 && solidAt(px, py - 40));
    function pMove(q, dt, bounce, fric = 1) {
      const dx = q.vx * dt, dy = q.vy * dt, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / GC)); let hit = false;
      for (let k = 0; k < n; k++) {
        const nx = q.x + dx / n, ny = q.y + dy / n;
        if (!solidAt(nx, ny)) { q.x = nx; q.y = ny; continue; }
        hit = true;
        if (!solidAt(nx, q.y)) { q.x = nx; q.vy *= -bounce; q.vx *= fric; }
        else if (!solidAt(q.x, ny)) { q.y = ny; q.vx *= -bounce; q.vy *= fric; }
        else { q.vx *= -bounce; q.vy *= -bounce; }
        break;
      }
      return hit;
    }
    function partStep(q, dt) {
      q.t += dt; const K = q.kind;
      if (q.wk == null) q.wk = 0.6 + Math.random() * 0.8;
      if (K === 'smoke' || K === 'steam') {
        // Rauch/Dampf wird zu Gas-Zellen im Raster (Sandbox-Gas)
        if (!q.kid) { const rr = Math.max(GC, (q.r || 4) * 0.9); gasBlob(q.x, q.y, rr, K === 'steam' ? GASD : GASS, 0.9, K === 'steam' ? 120 : 240, K === 'steam' ? 100 : 240); q.t = q.life; return; }
        if (!q.lv) {
          q.lv = 1; q.life *= K === 'steam' ? 1.2 : 1.7;
          // große Wolke → viele einzelne Rauch-Fetzen, jeder mit eigener Bahn, eigenem Auftrieb und Windgefühl
          if (q.r > 5 && !q.kid) { const n = Math.min(16, Math.round(q.r / 1.4)); for (let m = 0; m < n; m++) { const a = Math.random() * Math.PI * 2, d = Math.random() * q.r;
            parts.push({ x: q.x + Math.cos(a) * d, y: q.y + Math.sin(a) * d * 0.7, vx: q.vx + Math.cos(a) * (8 + Math.random() * 22), vy: q.vy * (0.6 + Math.random() * 0.6) + Math.sin(a) * 10, t: Math.random() * 0.2, life: q.life * (0.6 + Math.random() * 0.7), kind: K, r: 1, kid: 1, up: 0.6 + Math.random() * 0.9 }); }
            q.t = q.life; return; }
        }
        const k = Math.max(0, 1 - dt * 0.9), wf = windV ? windF(q.x, q.y) : 0;
        q.vy = (q.vy - (K === 'steam' ? 70 : 38) * (q.up || 1) * dt) * k; q.vx = (q.vx + windV * 26 * q.wk * wf * dt) * k + Math.sin(q.t * 2.3 + (q.sd || 0)) * 6 * dt;
        pMove(q, dt, 0, 0.6);   // unter Decken staut sich Rauch und kriecht entlang
        return;
      }
      if (K === 'fire') {   // Feuerfetzen: fliegen raus, bremsen stark, steigen auf, kühlen ab und werden zu Rauch
        const k = Math.max(0, 1 - dt * 4.2), wf = windV ? windF(q.x, q.y) : 0;
        q.vx = (q.vx + windV * 30 * q.wk * wf * dt) * k; q.vy = (q.vy - 90 * dt) * k;
        pMove(q, dt, 0.15, 0.5);
        if (q.t >= q.life && Math.random() < 0.45) parts.push({ x: q.x, y: q.y, vx: q.vx * 0.3, vy: -20 - Math.random() * 20, t: 0, life: 1.1 + Math.random() * 0.8, kind: 'smoke', r: 4 + Math.random() * 5 });
        return;
      }
      if (K === 'dust' || K === 'bubble' || K === 'murk') { q.x += q.vx * dt + (K === 'bubble' ? Math.sin(q.t * 9 + q.r) * 0.4 : 0); q.y += q.vy * dt; return; }
      if (K === 'grain') {
        q.vy += 700 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.x < 0 || q.x >= TW || q.y > GH * GC) { q.t = q.life; gParts--; } else if (solidAt(q.x, q.y)) { placeGrain(q.x, q.y - 1, q.v); q.t = q.life; gParts--; } else if (q.t > q.life - 0.05) { placeGrain(q.x, q.y, q.v); gParts--; }
        return;
      }
      // Brocken, Funken, Tropfen, Glut: Schwerkraft + Luftwiderstand + Wind (je nach Teil verschieden)
      const wf = windV ? windF(q.x, q.y) : 0, drag = K === 'spark' || K === 'ember' ? 1.6 : K === 'drop' ? 0.5 : 0.25;
      q.vy += (K === 'ember' ? 120 : 700) * dt; q.vx += windV * (K === 'chunk' ? 3 : 12) * q.wk * wf * dt;
      const dk = Math.max(0, 1 - dt * drag); q.vx *= dk; q.vy *= dk;
      const hit = pMove(q, dt, K === 'chunk' ? 0.35 : K === 'spark' ? 0.4 : 0.1, K === 'chunk' ? 0.6 : 0.7);
      if (K === 'chunk') q.rot += dt * (hit ? 2 : 6) * (q.vx >= 0 ? 1 : -1);
      if (hit && K === 'drop') q.t = q.life;
      if (hit && K === 'spark') q.t += 0.15;
    }
    const smG = new Map();
    function drawParts() {
      smG.clear();
      for (const q of parts) {
        const a = 1 - q.t / q.life;
        if (q.kind === 'smoke' || q.kind === 'steam') {   // jeder Rauch-/Dampffetzen einzeln als Pixel: wächst etwas, wird in Stufen durchsichtiger
          if (q.t >= q.life || q.t < 0) continue; const st = q.kind === 'steam', h2 = q.t / q.life, sz = (h2 < 0.35 ? 1 : 2) * GC, al = h2 < 0.4 ? 0.68 : h2 < 0.75 ? 0.45 : 0.22;
          const tone = (q.sd || (q.sd = 1 + ((Math.random() * 997) | 0))) & 1;
          const c = st ? (tone ? (dark ? '226,232,240' : '252,253,255') : dark ? '182,192,208' : '222,228,236') : tone ? (dark ? '150,156,172' : '140,140,146') : dark ? '104,108,122' : '100,100,106';
          x.fillStyle = `rgba(${c},${st ? Math.min(0.7, al + 0.1) : al})`; x.fillRect(Math.floor(q.x / GC) * GC - (sz > GC ? GC / 2 : 0), Math.floor(q.y / GC) * GC - (sz > GC ? GC / 2 : 0), sz, sz);
          continue;
        }
        else if (q.kind === 'fire') {   // Feuerfetzen als Pixel: heiß weiß-gelb, dann orange, rot, dunkelrot
          const h2 = q.t / q.life, c = h2 < 0.15 ? '255,248,214' : h2 < 0.35 ? '255,209,102' : h2 < 0.6 ? '255,138,30' : h2 < 0.85 ? '224,64,26' : '120,36,20';
          const sz = (q.sz || 1) * GC * (h2 < 0.5 ? 1 : 0.67); x.fillStyle = `rgba(${c},${h2 < 0.85 ? 1 : 0.66})`; x.fillRect(Math.floor(q.x / GC) * GC - (sz > GC ? GC / 2 : 0), Math.floor(q.y / GC) * GC - (sz > GC ? GC / 2 : 0), sz, sz);
        }
        else if (q.kind === 'murk') { x.fillStyle = dark ? `rgba(170,150,100,${0.3 * a})` : `rgba(190,160,90,${0.32 * a})`; x.beginPath(); x.arc(q.x, q.y, q.r * (1 + q.t * 1.2), 0, Math.PI * 2); x.fill(); }
        else if (q.kind === 'dust') { x.fillStyle = dark ? `rgba(200,190,160,${0.4 * a})` : `rgba(150,120,80,${0.35 * a})`; x.beginPath(); x.arc(q.x, q.y, q.r * (1 + q.t), 0, Math.PI * 2); x.fill(); }
        else if (q.kind === 'spark') { x.globalCompositeOperation = 'lighter'; x.strokeStyle = q.c; x.globalAlpha = a; x.lineWidth = q.r; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); x.stroke(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
        else if (q.kind === 'ember') { x.globalCompositeOperation = 'lighter'; const h2 = 1 - a; x.fillStyle = `rgb(255,${220 - 150 * h2 | 0},${90 - 80 * h2 | 0})`; x.globalAlpha = a; x.beginPath(); x.arc(q.x, q.y, q.r * (0.6 + a * 0.6), 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
        else if (q.kind === 'bubble') { x.strokeStyle = dark ? `rgba(200,230,255,${a})` : `rgba(255,255,255,${a})`; x.lineWidth = 1.4; x.beginPath(); x.arc(q.x, q.y, q.r, 0, Math.PI * 2); x.stroke(); }
        else if (q.kind === 'grain' && q.v === WAT) { x.fillStyle = dark ? '#4f9fe8' : '#5cb4f4'; x.fillRect(q.x - GC / 2, q.y - GC / 2, GC, GC); }
        else if (q.kind === 'grain') { if (!gPal) gPal = gPalette(); const c = gPal[4 + q.v - 1]; x.fillStyle = `rgb(${c & 255},${(c >> 8) & 255},${(c >> 16) & 255})`; x.fillRect(q.x - GC / 2, q.y - GC / 2, GC, GC); }
        else if (q.kind === 'drop') { x.fillStyle = q.c; x.globalAlpha = a; x.beginPath(); x.arc(q.x, q.y, q.r, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1; }
        else { x.save(); x.translate(q.x, q.y); x.rotate(q.rot); x.globalAlpha = Math.min(1, a * 2); x.fillStyle = dark ? shade(q.c.startsWith('#') ? q.c : '#888888', -0.4) : q.c; x.fillRect(-q.r, -q.r, q.r * 2, q.r * 2); x.strokeStyle = ink; x.lineWidth = 0.8; x.strokeRect(-q.r, -q.r, q.r * 2, q.r * 2); x.restore(); }
      }
      // Rauch-Raster zeichnen: jede Zelle einmal, Deckkraft in 3 Stufen, oben links heller → klarer Pixel-Look ohne Verschwimmen
      if (smG.size) { const SC = GC * 2;
        for (const [k, c] of smG) { const lv = c.d > 0.9 ? 3 : c.d > 0.45 ? 2 : c.d > 0.12 ? 1 : 0; if (!lv) continue;
          const st = c.s > c.d * 0.5, lit = c.l > c.d * 0.35, al = [0, 0.22, 0.42, 0.62][lv];
          const col = st ? (lit ? (dark ? '226,232,240' : '252,253,255') : dark ? '178,188,204' : '222,228,236') : lit ? (dark ? '150,156,172' : '146,146,152') : dark ? '98,102,116' : '96,96,102';
          x.fillStyle = `rgba(${col},${al})`; x.fillRect(Math.floor(k / 8192) * SC, ((k % 8192) - 4096) * SC, SC, SC); } }
    }
    function drawWeather(tm, dt) {
      if (wx === 'rain' || wx === 'thunder' || wx === 'snow' || wx === 'storm') {
        const want = wx === 'snow' ? 140 : wx === 'storm' ? 70 : 220;
        while (rainP.length < want) rainP.push({ x: R() * (TW + 400) - 200, y: R() * TH, s: 0.6 + R() * 0.8 });
        if (rainP.length > want) rainP.length = want;
        for (const p of rainP) {
          if (wx === 'snow') { p.y += 50 * p.s * dt; p.x += (windV * 30 + Math.sin(tm / 700 + p.s * 9) * 15) * dt; }
          else if (wx === 'storm') { p.x += (windV * 260 + 200 * Math.sign(wind || 1)) * dt * p.s; p.y += 40 * dt; }
          else { p.y += 620 * p.s * dt; p.x += windV * 80 * dt; }
          const pt = poolTop(p.x), land = Math.min(gAt(p.x) - (wx === 'snow' ? snowAt(p.x) : 0), pt);
          if (p.y > land || p.y > TH) {
            if (wx === 'snow') { const i0 = Math.round(p.x); for (let i = i0 - 3; i <= i0 + 3; i++) if (i >= 0 && i < TW && pt === Infinity) snow[i] = Math.min(SNOW_MAX, snow[i] + 0.25 * (1 - Math.abs(i - i0) / 4)); }
            else if (wx !== 'storm' && pt < Infinity && R() < 0.35) ripples.push({ x: p.x, y: pt, t: 0 });
            else if (wx !== 'storm' && R() < 0.15) parts.push({ x: p.x, y: land, vx: (R() - 0.5) * 40, vy: -40 - R() * 40, t: 0, life: 0.3, kind: 'drop', c: dark ? '#7fb2ff' : '#5b8fd6', r: 1.3 });
            p.y = -10 - R() * 60; p.x = R() * (TW + 400) - 200;
          }
          if (p.x > TW + 220) p.x = -200; if (p.x < -220) p.x = TW + 200;
        }
        if (wx === 'snow') {   // Pixel-Flocken: am Raster ausgerichtet, große Flocken als kleines Kreuz
          const c0 = dark ? '#e6eefa' : '#ffffff', c1 = dark ? '#9fb0c8' : '#c4d3e6';
          for (const p of rainP) { const gx = Math.floor(p.x / GC) * GC, gy = Math.floor(p.y / GC) * GC; x.fillStyle = c1; x.fillRect(gx + 1, gy + 1, GC, GC); x.fillStyle = c0; x.fillRect(gx, gy, GC, GC); if (p.s > 0.6) { x.fillRect(gx - GC, gy, GC, GC); x.fillRect(gx + GC, gy, GC, GC); x.fillRect(gx, gy - GC, GC, GC); x.fillRect(gx, gy + GC, GC, GC); } }
        }
        else if (wx === 'storm') { x.strokeStyle = dark ? 'rgba(220,200,150,.4)' : 'rgba(150,120,70,.4)'; x.lineWidth = GC; x.beginPath(); for (const p of rainP) { x.moveTo(p.x, p.y); x.lineTo(p.x - Math.sign(wind || 1) * 30 * p.s, p.y - 2); } x.stroke(); }
        else { x.strokeStyle = dark ? 'rgba(150,190,255,.55)' : 'rgba(70,110,180,.5)'; x.lineWidth = GC;   /* Pixel-Regen: ein Pixel breit */ x.beginPath(); for (const p of rainP) { x.moveTo(p.x, p.y); x.lineTo(p.x - wind * 4, p.y - 14 * p.s); } x.stroke(); }
      }
      if (wx === 'fog') {
        const c = cur(), gr = x.createRadialGradient(c.x, c.y - 40, 140, c.x, c.y - 40, 520);
        gr.addColorStop(0, 'rgba(230,234,240,0)'); gr.addColorStop(1, dark ? 'rgba(40,44,55,.88)' : 'rgba(232,236,242,.88)');
        x.fillStyle = gr; x.fillRect(-40, -40, TW + 80, TH + 80);
      }
    }
    function drawAim(tm) {
      const t = cur(); if (!human() || over || phase !== 'aim') return;
      if (t.fuel > 0 && O.fuel < 99) {
        const span = t.fuel * FUEL_PX / fuelCost(t); x.strokeStyle = t.p.color; x.globalAlpha = 0.45; x.lineWidth = 4; x.setLineDash([2, 9]);
        const reach = (dir) => { let ly = tgAt(t, t.x) + 14; x.moveTo(t.x, ly); for (let i = Math.round(t.x) + dir * 4; dir > 0 ? i <= Math.min(TW - 1, t.x + span) : i >= Math.max(0, t.x - span); i += dir * 4) { const gy = tgAt(t, i) + 14; if (Math.abs(gy - ly) > 50) break; x.lineTo(i, gy); ly = gy; } };
        x.beginPath(); reach(1); reach(-1); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
      }
      const a = t.ang * Math.PI / 180, [mx, my] = muzzle(t), L = 30 + t.pow * 1.1;
      x.strokeStyle = t.p.color; x.lineWidth = 3; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + Math.cos(a) * L, my - Math.sin(a) * L); x.stroke(); x.setLineDash([]);
      const w = W[t.w];
      let n = t.scope || (w.pierce && wx !== 'fog') ? 9999 : (wx === 'fog' ? 0 : [0, 22, 55][O.aim] + [0, 18, 40, 110][t.scopeLv]);
      if (mode.coop && n < 9999) n = Math.round(n * 1.6);   // Bosskampf: längere Zielhilfe (mehr Reichweite)   // Präzisionsgewehr: Zielfernrohr bis zum Einschlag
      if (w.k === 'flamer') { const pts = flamePath(t); x.strokeStyle = '#ff7a1a'; x.globalAlpha = 0.18; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(mx, my); pts.forEach(([px, py]) => x.lineTo(px, py)); x.stroke(); x.globalAlpha = 0.6; x.lineWidth = 2; x.setLineDash([4, 6]); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; return; }
      if (w.k === 'beam') { x.strokeStyle = w.c; x.globalAlpha = 0.3; x.lineWidth = 2; x.setLineDash([4, 6]); x.beginPath(); x.moveTo(mx, my); x.lineTo(mx + Math.cos(a) * 1600, my - Math.sin(a) * 1600); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; return; }
      if (n > 0) {
        const r = sim(t, t.ang, t.pow, w); const pts = r.path.slice(0, n);
        x.fillStyle = t.p.color; pts.forEach(([px, py], k) => { if (k % 2) return; x.globalAlpha = 0.75 * (1 - k / Math.max(pts.length, 1) * 0.7); x.beginPath(); x.arc(px, py, 2.6, 0, Math.PI * 2); x.fill(); }); x.globalAlpha = 1;
        if ((t.scope || w.pierce) && r.path.length) { x.strokeStyle = t.p.color; x.lineWidth = 2; x.beginPath(); x.arc(r.x, r.y, 12, 0, Math.PI * 2); x.stroke(); }
      }
    }
    function frame(tm) {
      if (fx.signal.aborted) return;
      if (spkDirty) { spikeFix(); clpDirty = true; }
      if (!flo && plantsDone) clpInit();
      if (clpDirty && flo) collapseCheck();
      // wer im eigenen Zug stirbt (z. B. in Lava verbrannt) oder wenn nur noch einer übrig ist: Zug sauber beenden, Spielende prüfen
      if (phase === 'aim' && !over && !solo && T.length) { const c = cur(); if ((c && c.dead) || (!scoreMode && !mode.waves && !mode.castle && !fk && !ctf && teamsAlive().length <= 1)) { phase = 'settle'; cpuDrive = null; syncCtrl(); later(nextTurn, 1000); } }
      if (grainsOn && typeof NCH !== 'undefined') { wakeRR = (wakeRR + 1) % (NCH * 8); if (wakeRR % 8 === 0) gNext[wakeRR / 8] = 1; }   // ab und zu jeden Abschnitt kurz wecken: liegengebliebene Sandtürmchen rutschen ab
      if (!plantsDone && cellsF && !S0) {   // eigene Karte: frei gemalte Erde (Inseln, zweite Höhlen …) und Wasser/Lava als Zellen
        const { dirt, liq, sx: csx, sy: csy } = cellsF; let any = false;
        for (let gx = 1; gx < GW - 1; gx++) { const px = gx * GC + 1.5, mx = px * csx;
          for (let gy = 1; gy < GH - 1; gy++) { const id = gy * GW + gx, py = gy * GC + 1.5; if (G[id] || rockAt(px, py)) continue; const my = (py - OFF) / csy;
            if (dirt && dirt(mx, my)) { G[id] = DIRT; GV[id] = 0; any = true; } else if (liq) { const l = liq(mx, my); if (l) { G[id] = l === 2 ? LAV : WAT; GV[id] = 0; if (l === 2) lavaOn = true; any = true; } } } }
        if (any) { grainsOn = true; for (let gx = 0; gx < GW; gx++) { gTopCol(gx); gWakeCol(gx); } gMark(0, 0); gMark(GW - 1, GH - 1); }
        cellsF = null;
      }
      if (!plantsDone) { plantsDone = true; if (!S0) for (const q of pools0) { const lav = q.k === 'lava', r = Math.max(2, Math.round(q.r / GC)), cx = Math.floor(q.x / GC), cy = Math.floor(q.y / GC); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const gx = cx + dx, gy = cy + dy; if (gx < 1 || gx > GW - 2 || gy < 1 || gy > GH - 2) continue; const id = gy * GW + gx; if (G[id] || rockAt(gx * GC + 1.5, gy * GC + 1.5)) continue; G[id] = lav ? LAV : WAT; GV[id] = 0; grainsOn = true; if (lav) lavaOn = true; gWakeCol(gx); } gMark(cx - r, cy - r); gMark(cx + r, cy + r); for (let gx = Math.max(0, cx - r); gx <= Math.min(GW - 1, cx + r); gx++) gTopCol(gx); } for (let id = 0; id < G.length; id++) if (G[id] === PLANT) G[id] = 0; plantsToCells(); }
      const rdt = Math.min(0.033, last ? (tm - last) / 1000 : 0); last = tm;
      if (legSlow > 0) legSlow -= rdt; if (legT > 0) legT -= rdt;
      const dt = legSlow > 0 ? rdt * 0.35 : rdt;
      gustT += dt; windV = wind * (1 + 0.32 * Math.sin(gustT * 0.63) + 0.18 * Math.sin(gustT * 1.71 + 1.3) + 0.09 * Math.sin(gustT * 4.1 + 0.7));   // Böen: mal stärker, mal fast still
      caveLifeStep(dt); liqFxStep(dt);
      if (bgTop) for (let i = 0; i < TW; i++) if (ground[i] < bgTop[i] && !(airC[i] && hasCave(i))) bgTop[i] = ground[i];   // wo einmal Erde war, ist nach dem Wegsprengen Höhlen-Rückwand
      for (const m of moleFx) { m.t += dt; m.vy += 1100 * dt; m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.dir * dt * 9; if (m.t > 0.25 && m.y >= gAt(m.x) - 2) { m.done = true; for (let k = 0; k < 8; k++) parts.push({ x: m.x, y: m.y - 4, vx: (R() - 0.5) * 80, vy: -30 - R() * 40, t: 0, life: 0.6, kind: 'dust', r: 4 }); } }   // Maulwurf fliegt raus und verschwindet im Staub
      if (moleFx.some((m) => m.done)) moleFx = moleFx.filter((m) => !m.done);
      // Fahren
      if (phase === 'aim' && !over) {
        const t = cur();
        if (human()) {
          let dir = t.p.net ? netR - netL : keyR - keyL;
          if (dragX != null && Math.abs(dragX - t.x) > 3) dir = Math.sign(dragX - t.x);
          if (dir) { const f0 = t.fuel; drive(t, dir, dt); if (Math.round(f0) !== Math.round(t.fuel)) syncCtrl(); }
          if (O.timer && timeLeft > 0) { const t0 = timeLeft; timeLeft -= dt; timerEl.textContent = `${Math.max(0, Math.ceil(timeLeft))} s`; timerEl.classList.toggle('low', timeLeft < 10); if (O.timer > 10 && t0 > 10 && timeLeft <= 10 && human()) { msg = 'Noch 10 Sekunden!'; msgT = 1; } if (timeLeft <= 0) { if (human()) { msg = 'Zeit um! Zug vorbei'; msgT = 1.4; endActs(); askTimer(); } else shoot(); } }   // Zeit um: Mensch verliert den Zug (kein Zufallsschuss)
        } else if (cpuDrive) {
          const dir = Math.sign(cpuDrive.goal - t.x);
          const wet = cpuDrive.safe && !dryAt(t.x + dir * 18 * t.scale, 10);
          if (Math.abs(cpuDrive.goal - t.x) < 4 || wet || !drive(t, dir, dt) || tm > cpuDrive.until) {
            const cd = cpuDrive; cpuDrive = null; syncCtrl();
            // Riesenpanzer kommt nicht weiter: radiert sich den Weg frei oder lässt eine Brücke bauen, dann weiter
            let goOn = false;
            if ((t.boss || ctf) && !cd.broke && Math.abs(cd.goal - t.x) > 30 && t.fuel > 4) {
              if (wet || ctf) { t.bGoal = cd.goal; goOn = startBuild(t, 'goal', () => { cpuDrive = { goal: cd.goal, until: performance.now() + 3500, safe: false, broke: true }; }); }
              else if (t.boss && bossBreak(t, dir)) { cpuDrive = { ...cd, broke: true, until: performance.now() + 3500 }; goOn = true; }
            }
            if (!goOn) later(cpuAim, 350);
          }
        }
      }
      if (shards.length) shardStep(dt);
      if (bould.length) boulderStep(dt);
      if (turrets.length) turretStep();
      if (bugs.length || bugShots.length) bugStep(dt);
      separateTanks();
      // Schüsse
      if (phase === 'fly') {
        for (const s of shells) { for (let k = 0; k < 4; k++) stepShell(s, dt / 4); if (!s.dead && !(s.wait > 0) && R() < 0.3) parts.push({ x: s.x, y: s.y, vx: (R() - 0.5) * 10, vy: -8, t: 0, life: 0.7, kind: 'smoke', r: s.sub ? 2.5 : 4 }); if (!s.dead && !(s.wait > 0) && R() < 0.45) parts.push({ x: s.x, y: s.y, vx: (R() - 0.5) * 70 - s.vx * 0.05, vy: (R() - 0.5) * 70 - s.vy * 0.05, t: 0, life: 0.35 + R() * 0.35, kind: 'spark', c: s.w.c, r: 1.4 }); if (!s.dead && !(s.wait > 0)) { s.trail.push([s.x, s.y]); if (s.trail.length > 36) s.trail.shift(); } }
        shells = shells.filter((s) => !s.dead || s.trail.length > 1);
        shells.forEach((s) => { if (s.dead) s.trail.shift(); });
        // Warten, bis alles ruhig ist. Rieselnder Sand, fliegende Körner und rutschende Panzer halten den Zug höchstens 2,5 s auf
        // (Sand läuft danach einfach weiter), alles zusammen höchstens 15 s.
        flyT += dt;
        const hard = shells.some((s) => !s.dead) || bould.length > 0 || shards.some((q) => !q.stuck) || pendingFx > 0 || flames.length || erasers.length || storms.length || wclouds.length || twisters.length || jets.length || giants.length || planes.length || T.some((t) => t.fallFrom != null) || beams.some((b) => b.t < 0.4);
        const soft = fallCols.size > 0 || sandMoved > 0.4 || T.some((t) => Math.abs(t.slide) > 1);
        if (hard) softT = 0; else softT += dt;
        const busy = flyT < 15 && (hard || (soft && softT < 2.5));
        if (!busy) { settleT += dt; if (settleT > 0.55) {
          const ct = cur();
          // mehrere Aktionen pro Zug: Riesenpanzer 3 (nicht nach dem Schwarm-Angriff), Klassen je nach Klasse
          if (ct.shots > 1 && !ct.dead && !over && !ct.swarmNow && (ct.actN = (ct.actN || 0) + 1) < ct.shots) { if (ct.cls === 'dwarf') ct.bt = -1; phase = 'aim'; shells = []; timeLeft = O.timer; syncCtrl(); pop(ct.x, ct.y - 120, `Noch ${ct.shots - ct.actN}×!`, ct.boss ? '#e0483e' : ct.p.color); if (!human()) later(cpuAim, 700); }
          else if (!ct.turFired && !over && turrets.some((q) => q.o === ct) && (ct.turFired = true) && fireTurrets(ct)) { ct.actN = ct.shots; settleT = 0; flyT = 0; softT = 0; }   // Mörser schießen am Zugende
          else { ct.actN = 0; ct.swarmNow = false; phase = 'settle'; shells = []; later(nextTurn, 350); }
        } } else settleT = 0;
      }
      // Panzer fallen / rutschen
      T.forEach((t) => {
        t.tiltS = t.tiltS == null ? tiltRaw(t) : t.tiltS + (tiltRaw(t) - t.tiltS) * Math.min(1, dt * 11);
        if (t.driveT > 0) { t.driveT -= dt; if (t.driveT <= 0) { if (t.spd > 50) t.pitchV = (t.pitchV || 0) + t.spdDir * 2.4; t.spd = 0; t.spdDir = 0; } }
        t.bobV = ((t.bobV || 0) + (-170 * (t.bob || 0) - 11 * (t.bobV || 0)) * dt); t.bob = clamp((t.bob || 0) + t.bobV * dt, -5, 5);
        t.pitchV = ((t.pitchV || 0) + (-140 * (t.pitch || 0) - 10 * (t.pitchV || 0)) * dt); t.pitch = clamp((t.pitch || 0) + t.pitchV * dt, -3, 3);
        if (Math.abs(t.slide) > 1) { const nx = clamp(t.x + t.slide * dt, 26, TW - 26), up = tgAt(t, t.x) - driveAt(t, nx); if (up > 14) t.slide = 0; else { t.x = nx; t.roll += t.slide * dt * 0.3; } t.slide *= Math.pow(0.04, dt); if (R() < 0.5) parts.push({ x: t.x, y: t.y, vx: -t.slide * 0.1, vy: -20, t: 0, life: 0.5, kind: 'dust', r: 4 }); }
        const g = trackAt(t);
        if (t.y < g - 1) { if (t.fallFrom == null) { t.fallFrom = t.y; t.vy = 0; if (grainsOn) for (let d = 2; d < 16; d += GC) if (grainAt(t.x, t.y + d)) { t.sandRide = true; break; } } t.fallFrom = Math.min(t.fallFrom, t.y); t.vy += (t.chute ? 260 : 900) * dt; if (t.chute) t.vy = Math.min(t.vy, 90); t.y = Math.min(g, t.y + t.vy * dt); }
        else {
          if (t.fallFrom != null) { const drop = g - t.fallFrom; if (drop > 50 && O.fall && !t.chute && !t.dead && !t.sandRide && !t.teleFall) { const dm = Math.round((drop - 50) / 5); pop(t.x, t.y - 80, 'Aua!', '#e0483e'); dealDamage(t, dm, t.lastBy && t.lastBy !== t ? t.lastBy : null, shotHits.has(t) ? { fall: true } : null); } t.bobV = (t.bobV || 0) + Math.min(60, (t.vy || 0) * 0.08); t.fallFrom = null; t.vy = 0; t.sandRide = false; t.teleFall = false; }
          t.y = g;
        }
        t.hurt = Math.max(0, t.hurt - dt * 1.5); if (t.shHit) t.shHit = Math.max(0, t.shHit - dt * 1.4); t.kick = Math.max(0, (t.kick || 0) - dt * 4);
        if (!t.dead && !t.liq && R() < dt * (t.driveT > 0 ? 9 : 0.8)) { const back = Math.cos((t.angS ?? t.ang) * Math.PI / 180) >= 0 ? -1 : 1; parts.push({ x: t.x + back * 22 * t.scale, y: t.y - 12 * t.scale, vx: back * (10 + R() * 20) + wind * 3, vy: -18 - R() * 14, t: 0, life: 0.9 + R() * 0.5, kind: 'smoke', r: t.driveT > 0 ? 3.5 : 2.5 }); }   // Auspuff
      });
      // Radierer
      for (const e of erasers) {
        let left = 520 * dt;
        while (left > 0 && e.k < e.pts.length - 1) {
          const [tx, ty] = e.pts[e.k + 1], dx = tx - e.x, dy = ty - e.y, L = Math.hypot(dx, dy);
          if (L < 0.5) { e.k++; continue; }
          const st = Math.min(left, L, 6); e.x += dx / L * st; e.y += dy / L * st; left -= st; e.ang = Math.atan2(dy, dx);
          carve(e.x, e.y, e.w.bw || 15);
        }
        if (R() < 0.7) parts.push({ x: e.x, y: e.y + 6, vx: (R() - 0.5) * 120, vy: -60 - R() * 100, t: 0, life: 0.8, kind: 'chunk', r: 1.5 + R() * 2, rot: R() * 6, c: R() < 0.5 ? '#ff9fb0' : map.soil[1] });
        for (const t of T) {
          if (t.dead || Math.abs(t.x - e.x) > 30 * t.scale || Math.abs(t.y - 12 * t.scale - e.y) > 28 * t.scale) continue;
          const cd = e.cd.get(t) || 0; if (cd > 0) continue;
          const u = e.hit.get(t) || 0; if (u >= e.w.dmgMax) continue;
          const d = Math.min(e.w.dmgHit, e.w.dmgMax - u); e.hit.set(t, u + d); e.cd.set(t, 0.18); dealDamage(t, d, e.o, e.w); if (!u) pop(t.x, t.y - 70, 'Radiert!', '#e0577a');
        }
        e.cd.forEach((v, t) => e.cd.set(t, v - dt));
        if (e.k >= e.pts.length - 1) e.done = true;
      }
      if (erasers.some((e) => e.done)) { erasers = erasers.filter((e) => !e.done); liftTanks(); }
      // Sandsturm und Sandtornado
      for (const st of storms) {
        st.t += dt; const blow = st.t < st.life - 0.5;
        const z = st.z || 1; if (blow) { st.dep = (st.dep || 0) + dt * 330 * (st.k || 1) * 0.9; while (st.dep >= 1) { st.dep--; placeSand(st.x + (R() - 0.5) * 340 * z * (0.6 + 0.4 * R())); } st.acc += dt * 330 * z; while (st.acc >= 1) { st.acc--; const px = st.x + (R() - 0.5) * 340 * z - wind * 14; sandSpray(px, Math.min(gAt(px), TH) - 150 - R() * 170, wind * 26 + (R() - 0.5) * 140, 60 + R() * 90); } }
        st.cd -= dt;
        if (blow && st.t > 0.35 && st.cd <= 0) { st.cd = 0.3; for (const t of T) { if (t.dead || Math.abs(t.x - st.x) > 175 * z || t.y < gAt(st.x) - 260 * z) continue; const cap = (st.z || 1) >= 4 ? 40 : 26, u = st.hit.get(t) || 0; if (u >= cap) continue; const d = Math.min(4, cap - u); st.hit.set(t, u + d); dealDamage(t, d, st.o, st.w); t.hurt = Math.max(t.hurt, 0.4); if (!u) pop(t.x, t.y - 70, 'Sand im Getriebe!', '#c08a2e'); } }
      }
      if (storms.some((st) => st.t >= st.life)) storms = storms.filter((st) => st.t < st.life);
      for (const c of wclouds) {   // Riesen-Regenwolke: schüttet massiv Wasser aus
        c.t += dt; c.x += (c.tx - c.x) * Math.min(1, dt * 1.5); const pour = c.t > 0.9 && c.t < c.life - 0.6;
        if (pour) { c.acc += dt; while (c.acc >= 0.06) { c.acc -= 0.06; addWater(c.x + (R() - 0.5) * 520, 55); } for (let k = 0; k < 6; k++) parts.push({ x: c.x + (R() - 0.5) * 560, y: c.y + 40, vx: wind * 20, vy: 700 + R() * 300, t: 0, life: 0.5, kind: 'drop', c: '#5aa9e6', r: 2 }); }
        c.cd -= dt; if (pour && c.cd <= 0) { c.cd = 0.4; for (const t of T) if (!t.dead && isFoe(c.o, t) && Math.abs(t.x - c.x) < 280) { const u = c.hit.get(t) || 0; if (u < 15) { c.hit.set(t, u + 3); dealDamage(t, 3, c.o, c.w); } } }
      }
      if (wclouds.some((c) => c.t >= c.life)) wclouds = wclouds.filter((c) => c.t < c.life);
      for (const tw of twisters) {
        tw.t += dt; tw.ang += dt * 9;
        const foe = T.filter((q) => !q.dead && tw.o && isFoe(tw.o, q)).sort((a, b) => Math.abs(a.x - tw.x) - Math.abs(b.x - tw.x))[0];
        if (foe) tw.vx += clamp((foe.x - tw.x) * 3, -420, 420) * dt; tw.vx = clamp(tw.vx * Math.pow(0.6, dt), -150, 150);
        tw.x = clamp(tw.x + tw.vx * dt, 20, TW - 20); tw.y = Math.min(floorAt(tw.x, tw.y - 8), poolTop(tw.x), waterY < TH ? Math.max(waterY, -1e9) : TH);
        shake = Math.max(shake, 3);
        // Sand und Erde hochsaugen, Sand oben herausschleudern
        tw.acc += dt * 110 * (tw.o && tw.o.boss ? 3 : 1); while (tw.acc >= 1) { tw.acc--; const sp = (R() < 0.5 ? -1 : 1); sandSpray(tw.x + sp * (30 + R() * 40), tw.y - 220 - R() * 70, sp * (120 + R() * 260) + tw.vx, -120 - R() * 200); }
        grainSuck(tw.x, 26, Math.ceil(dt * 260), tw);
        tw.dig -= dt; const dk = Math.round(tw.x / 24); if (tw.dig <= 0) { tw.dig = 0.3; tw.dug = tw.dug || new Map(); if (tw.y < TH - 20 && (tw.dug.get(dk) || 0) < 2) { tw.dug.set(dk, (tw.dug.get(dk) || 0) + 1); carve(tw.x, tw.y + 6, 13); for (let k = 0; k < 6; k++) parts.push({ x: tw.x + (R() - 0.5) * 20, y: tw.y, vx: (R() - 0.5) * 200, vy: -200 - R() * 300, t: 0, life: 1.1, kind: 'chunk', r: 2 + R() * 3, rot: 0, c: map.soil[1] }); } }
        tw.cd.forEach((v, t) => tw.cd.set(t, v - dt));
        for (const t of T) {
          if (t.dead || t.boss) continue; const dx = t.x - tw.x; if (Math.abs(dx) > 58 || t.y < tw.y - 300 || t.y > tw.y + 40) continue;
          if (!((tw.cd.get(t) || 0) > 0)) { tw.cd.set(t, 0.35); dealDamage(t, 11, tw.o, tw.w); if (!tw.cd.has('p' + t.p.name)) { tw.cd.set('p' + t.p.name, 1e9); pop(t.x, t.y - 80, 'Wirbel!', '#e0a106'); } }
          t.fallFrom = t.fallFrom == null ? t.y - 2 : t.fallFrom; t.y -= 1; t.vy = Math.min(t.vy || 0, -240 - R() * 120); t.slide = tw.vx * 1.4 + (dx > 0 ? -1 : 1) * 160;
        }
        if (tw.t >= tw.life) { tw.done = true; explode(tw.x, tw.y - 10, { ...tw.w, k: 'std', r: 46, dmg: tw.w.dmg }, tw.o); for (let k = 0; k < 120; k++) { const a = R() * Math.PI * 2, sp = 150 + R() * 350; sandSpray(tw.x + Math.cos(a) * 20, tw.y - 40 - R() * 200, Math.cos(a) * sp, -Math.abs(Math.sin(a)) * sp); } }
      }
      if (twisters.some((tw) => tw.done)) twisters = twisters.filter((tw) => !tw.done);
      for (const ge of giants) {
        ge.t += dt; const sp = 900, nl = Math.max(0, ge.x - ge.t * sp), nr = Math.min(TW - 1, ge.x + ge.t * sp), h = ge.h;
        const flat = (i) => {
          if (ground[i] >= h) return;
          if (hasCave(i) && cTop[i] < h + ROOF) { if (cBot[i] > h) ground[i] = Math.min(cBot[i], FLOOR); else ground[i] = h; cTop[i] = cBot[i] = 0; }
          else ground[i] = h;
          if (R() < 0.05) parts.push({ x: i, y: h - 2, vx: (R() - 0.5) * 160, vy: -60 - R() * 140, t: 0, life: 0.8, kind: 'chunk', r: 1.5 + R() * 2.5, rot: 0, c: R() < 0.5 ? '#ff9fb0' : map.soil[1] });
        };
        for (let i = Math.floor(nl); i < ge.l; i++) flat(i);
        for (let i = Math.floor(ge.r); i <= nr; i++) flat(i);
        if (grainsOn) {   // Sand und Wasser oberhalb der Linie wegradieren
          const gy1 = Math.floor(h / GC) - 1;
          for (const [p0, p1] of [[nl, ge.l], [ge.r, nr]]) for (let gx = Math.max(0, Math.floor(p0 / GC)); gx <= Math.min(GW - 1, Math.ceil(p1 / GC)); gx++) { let any = false; for (let gy = 0; gy <= gy1 && gy < GH; gy++) { const id = gy * GW + gx; if (G[id]) { G[id] = 0; GV[id] = 0; any = true; } } if (any) { gMark(gx, 0); gMark(gx, gy1); gTopCol(gx); } }
          gWake(nl, nr);
        }
        ge.l = nl; ge.r = nr;
        for (const t of T) if (!t.dead && t.x >= nl - 30 && t.x <= nr + 30 && t.y < h - 2) t.sandRide = true;   // sanft absenken, kein Fallschaden
        if (nl <= 0 && nr >= TW - 1 && !ge.done) {
          ge.done = true; liftTanks();
          for (const t of T) { if (t.dead) continue; if (t.y > h - 50 * t.scale && t.y < h + 30) { dealDamage(t, 10, ge.o, ge.w); pop(t.x, t.y - 80, 'Wegradiert!', '#e0577a'); } }
        }
      }
      if (giants.some((ge) => ge.done)) giants = giants.filter((ge) => !ge.done);
      for (const pl of planes) { if (pl.trans) transStep(pl, dt); }
      if (volcs.length) volcStep(dt);
      for (const pl of planes) {   // Luftangriff: anfliegen, Bombenteppich, Fahne abwerfen, hochziehen und davondüsen
        if (pl.trans) continue;
        if (pl.turn > 0) { pl.turn += dt; pl.ang = Math.max(-1.25, pl.ang - dt * 2.2); pl.sp = Math.min(1300, pl.sp + dt * 900); }
        pl.x += Math.cos(pl.ang) * pl.sp * pl.dir * dt; pl.y += Math.sin(pl.ang) * pl.sp * dt;
        const past = (pl.x - pl.tx) * pl.dir;
        if (!pl.turn && past > -440 && past < 440 && (pl.x - pl.drop) * pl.dir >= 0) { pl.drop += pl.dir * 44; const sw = { id: 'abomb', name: 'Bombe', k: 'std', r: 62, dmg: 32, cap: 160, fat: true, c: '#3a3a44', g: 'big' }; shells.push(mk(pl.x, pl.y + 12, pl.dir * 150, 60, sw, pl.o)); }
        if (!pl.flag && past > 470) { pl.flag = true; flags.push({ x: pl.x - pl.dir * 20, y: pl.y + 10, vy: 30, t: 0, land: false }); pl.turn = 0.001; pop(pl.x, pl.y - 30, 'Auftrag erledigt!', ink); }
        if (pl.turn > 0 && (pl.y < -200 || pl.x < -300 || pl.x > TW + 300)) pl.done = true;
        if (!pl.turn && R() < 0.6) parts.push({ x: pl.x - pl.dir * 30, y: pl.y + 2, vx: -pl.dir * 40, vy: -10, t: 0, life: 0.6, kind: 'smoke', r: 3 + R() * 3 });
      }
      if (planes.some((pl) => pl.done)) planes = planes.filter((pl) => !pl.done);
      for (const f of flags) { f.t += dt; if (!f.land) { f.x += windV * 14 * dt + Math.sin(f.t * 2) * 12 * dt; f.y += f.vy * dt; const g = floorAt(f.x, f.y - 30); if (f.y >= g) { f.y = g; f.land = true; f.lt = f.t; } } }
      if (flags.length) flags = flags.filter((f) => { if (!f.land) return true; if (f.land && Math.abs(floorAt(f.x, f.y - 30) - f.y) > 3) { f.land = false; f.vy = 60; } const q = T.find((q2) => !q2.dead && Math.abs(q2.x - f.x) < 22 * q2.scale && Math.abs(q2.y - f.y) < 30); if (q) { pop(f.x, f.y - 40, 'Fahne überfahren!', ink); for (let k = 0; k < 6; k++) parts.push({ x: f.x, y: f.y - 10, vx: (R() - 0.5) * 120, vy: -60 - R() * 80, t: 0, life: 0.6, kind: 'dust', r: 3 }); return false; } return true; });   // Fahne bleibt stehen, bis sie weggesprengt oder überfahren wird
      // Feuer
      for (const f of flames) {
        f.t += dt; f.life -= dt;
        const l = floorAt(f.x - 3, f.y - 3), r = floorAt(f.x + 3, f.y - 3); f.x = clamp(f.x + (l > r ? -1 : r > l ? 1 : f.dir * 0.3) * 40 * dt, 2, TW - 2); f.y = floorAt(f.x, f.y - 3);
        if (R() < 0.2) parts.push({ x: f.x, y: f.y - 6, vx: wind * 10, vy: -40, t: 0, life: 0.7, kind: 'smoke', r: 3 });
        for (const t of T) if (!t.dead && Math.abs(t.x - f.x) < 24 * t.scale && Math.abs(t.y - f.y) < 30) { f.acc = (f.acc || 0) + 10 * dt; if (f.acc >= 1) { let d = Math.floor(f.acc); f.acc -= d; if (f.grp) { const u = f.grp.hit.get(t) || 0; d = Math.min(d, f.grp.cap - u); if (d <= 0) continue; f.grp.hit.set(t, u + d); } dealDamage(t, d, f.o, f.w || null); } }   // Feuer einer Salve: höchstens grp.cap Schaden je Panzer
      }
      flames = flames.filter((f) => f.life > 0);
      // Flammenwerfer: Flammenstrahl aus dem Rohr, Flammen bleiben am Boden liegen und kriechen den Hang hinunter
      for (const j of jets) {
        const t = j.o; j.t += dt; const on = j.t < j.life && !t.dead, R0 = flameRange(t), a = t.ang * Math.PI / 180, [mx, my] = muzzle(t);
        if (on) { t.kick = Math.max(t.kick || 0, 0.25); j.acc += dt * 110; while (j.acc >= 1) { j.acc--; const d = a + (R() - 0.5) * 0.24, sp = R0 / 0.42 * (0.85 + R() * 0.3); j.ps.push({ x: mx, y: my, vx: Math.cos(d) * sp + wind * 4, vy: -Math.sin(d) * sp, t: 0, life: FL_LIFE - 0.04 + R() * 0.08, s: R() }); } }
        for (const q of j.ps) {
          q.t += dt; q.vx *= Math.pow(0.35, dt); q.vy = q.vy * Math.pow(0.35, dt) + FL_G * dt; q.x += q.vx * dt; q.y += q.vy * dt;
          if (q.y > waterY + 2) { q.t = q.life; parts.push({ x: q.x, y: waterY - 4, vx: 0, vy: -50, t: 0, life: 0.8, kind: 'smoke', r: 5 }); continue; }
          if (solidAt(q.x, q.y)) { q.t = q.life; if (R() < 0.12 && flames.length < 90) flames.push({ x: q.x, y: floorAt(q.x, q.y - 4), life: (1.6 + R() * 0.8) * (wx === 'rain' || wx === 'thunder' ? 0.55 : 1), o: t, w: j.w, t: 0, dir: q.vx > 0 ? 1 : -1, grp: j.grp }); }
        }
        j.ps = j.ps.filter((q) => q.t < q.life);
        j.tick -= dt;
        if (j.tick <= 0 && j.ps.length) {
          j.tick = 0.1;
          for (const q2 of T) {
            if (q2 === t || q2.dead) continue; const cx = q2.x, cy = q2.y - 12 * q2.scale, rr = 22 * q2.scale;
            if (!j.ps.some((q) => Math.abs(q.x - cx) < rr + 4 && q.y > cy - rr - 8 && q.y < q2.y + 10)) continue;
            const dist = Math.hypot(cx - mx, cy - my), per = dist < 140 ? 4.5 : 4.5 - 3 * Math.min(1, (dist - 140) / 200), u = j.hit.get(q2) || 0, d = Math.min(per, j.w.dmg - u);
            if (d <= 0) continue; j.hit.set(q2, u + d); const done = dealDamage(q2, d, t, j.w); q2.hurt = Math.max(q2.hurt, 0.5);
            if (!u && done) pop(q2.x, q2.y - 80, 'Brennt!', '#ff7a1a');
          }
        }
        if (!on && !j.ps.length) j.done = true;
      }
      if (jets.some((j) => j.done)) jets = jets.filter((j) => !j.done);
      checkMines();
      if (!over) waterStep(dt);
      sandStep(dt); waveStep(dt); buildStep(dt);
      ripples.forEach((q) => { q.t += dt; }); ripples = ripples.filter((q) => q.t < (q.big ? 1.1 : 0.6));
      for (const b of barrels) { if (!floatOn(b, 26, tm, dt)) b.y = floorAt(b.x, b.y - 3); }
      for (const c of crates) { if (c.fall) { c.y += 70 * dt; if (floatOn(c, 28, tm, dt)) { if (c.fall) { c.fall = false; ripples.push({ x: c.x, y: c.y - 8, t: 0, big: true }); } continue; } const g = floorAt(c.x, c.y - 3); if (c.y >= g) { c.y = g; c.fall = false; } } else if (!floatOn(c, 28, tm, dt)) c.y = floorAt(c.x, c.y - 3); }
      // Kisten verdrängen Wasser: Wasserzellen im Kistenkörper werden zu Teilchen über der Kiste (fließen dann zur Seite ab)
      for (const k of crMaskL) crMask[k] = 0; crMaskL.length = 0;
      if (grainsOn) for (const c of crates) { if (c.gone) continue;
        const x0 = Math.floor((c.x - 15) / GC), x1 = Math.floor((c.x + 15) / GC), y0 = Math.floor((c.y - 28) / GC), y1 = Math.floor((c.y - 1) / GC);
        for (let gy = Math.max(0, y0); gy <= Math.min(GH - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(GW - 1, x1); gx++) { const id = gy * GW + gx; crMask[id] = 1; crMaskL.push(id);
          if (G[id] === WAT) { G[id] = 0; GV[id] = 0; gMark(gx, gy); gWakeCol(gx); gTopCol(gx); { const sd = gx * GC < c.x ? -1 : 1; if (!wpAdd(c.x + sd * (19 + Math.random() * 4), Math.min(gy * GC, c.y - 6), sd * (0.5 + Math.random() * 0.5), -0.15)) placeWater(c.x + sd * 22); } }
          else if (G[id] === PLANT) plantBreak(id, 0.5); } }
      if (grainsOn) for (const c of barrels) { if (c.gone || c.dead) continue;
        const x0 = Math.floor((c.x - 12) / GC), x1 = Math.floor((c.x + 12) / GC), y0 = Math.floor((c.y - 26) / GC), y1 = Math.floor((c.y - 1) / GC);
        for (let gy = Math.max(0, y0); gy <= Math.min(GH - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(GW - 1, x1); gx++) { const id = gy * GW + gx; crMask[id] = 1; crMaskL.push(id);
          if (G[id] === WAT) { G[id] = 0; GV[id] = 0; gMark(gx, gy); gWakeCol(gx); gTopCol(gx); { const sd = gx * GC < c.x ? -1 : 1; if (!wpAdd(c.x + sd * (16 + Math.random() * 4), Math.min(gy * GC, c.y - 6), sd * (0.5 + Math.random() * 0.5), -0.15)) placeWater(c.x + sd * 20); } } } }
      if (phase === 'aim' && !over) T.forEach((t) => { if (t.y >= Math.min(tgAt(t, t.x), trackAt(t)) - 2) pickCrates(t); /* auch wenn der Panzer auf einer Kante steht */ });
      booms.forEach((b) => { b.t += dt; }); booms = booms.filter((b) => b.t < (b.big ? 0.9 : 0.6));
      for (const q of parts) partStep(q, dt);
      gasStep(dt);
      parts = parts.filter((q) => q.t < q.life); if (parts.length > 1400) parts.splice(0, parts.length - 1400);
      pops.forEach((q) => { q.t += dt; }); pops = pops.filter((q) => q.t < 1.6);
      beams.forEach((b) => { b.t += dt; }); beams = beams.filter((b) => b.t < 0.6);
      bolts.forEach((b) => { b.t += dt; }); bolts = bolts.filter((b) => b.t < 0.5);
      feed.forEach((f) => { f.t += dt; }); feed = feed.filter((f) => f.t < 5);
      if (hill) hill.t += dt;
      if (dirty) { dirty = false; syncCtrl(); }
      msgT = Math.max(0, msgT - dt); shake = Math.max(0, shake - dt * 30); flash = Math.max(0, flash - dt * 2);
      // Zeichnen
      x.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
      U = Math.min(C.cw / VW, C.ch / VH); ox = (C.cw - VW * U) / 2; oy = (C.ch - VH * U) / 2;
      if (bigMap) {
        // Ziel der Kamera: fliegendes Geschoss, sonst der Panzer, der dran ist
        const sh = shells.find((q) => !q.dead && !(q.wait > 0));
        if (sh) camHold = 0;
        if (!camHold) { const fx2 = sh ? sh.x : erasers.length ? erasers[0].x : twisters.length ? twisters[0].x : wclouds.length ? wclouds[0].x : storms.length ? storms[0].x : build ? build.fx : cur().x; camGoal = camClamp(fx2 - VW / 2); }
        camX += (camGoal - camX) * Math.min(1, dt * (sh ? 5 : 3));
      }
      if (KT > 1) {   // hohe Karte: Kamera folgt auch nach oben/unten (Geschoss, Bau, sonst der Panzer am Zug)
        const sh = shells.find((q) => !q.dead && !(q.wait > 0)), fy = sh ? sh.y : build ? floorAt(build.fx, build.t.y - 40) : cur() ? cur().y : TH;
        if (!camHoldY) camGoalY = camClampY(fy - VH * (sh ? 0.5 : 0.6)); camY += (camGoalY - camY) * Math.min(1, dt * (sh ? 4 : 2.5)); if (Math.abs(camGoalY - camY) < 0.3) camY = camGoalY;
        if (camHoldY > 0) camHoldY = Math.max(0, camHoldY - dt);
      }
      x.fillStyle = dark ? '#151821' : '#f1efe8'; x.fillRect(0, 0, C.cw, C.ch);
      const sx = shake ? (R() - 0.5) * shake : 0, sy = shake ? (R() - 0.5) * shake : 0;
      x.setTransform(C.dpr * U, 0, 0, C.dpr * U, C.dpr * (ox + sx - camX * U), C.dpr * (oy + sy - camY * U));
      x.save(); x.beginPath(); x.rect(camX, camY, VW, VH); x.clip();
      // Himmel und Deko ändern sich langsam: nur alle paar Bilder neu pixeln (oder wenn die Kamera wandert)
      const camMoved = Math.abs(camX - pxCam) > 0.5 || Math.abs(camY - pxCamY) > 0.5; pxCam = camX; pxCamY = camY; pxN++;
      pix(() => drawSky(tm), 'post', 4, null, 'sky', !camMoved && pxN % 6 !== 0);   // Himmel, Berge, Wolken im Pixel-Look
      if (hill) { const hy = gAt(hill.x); x.fillStyle = 'rgba(242,182,50,.16)'; x.fillRect(hill.x - hill.w / 2, 0, hill.w, TH); x.strokeStyle = '#e0a106'; x.lineWidth = 2; x.setLineDash([8, 8]); x.beginPath(); x.moveTo(hill.x - hill.w / 2, 0); x.lineTo(hill.x - hill.w / 2, TH); x.moveTo(hill.x + hill.w / 2, 0); x.lineTo(hill.x + hill.w / 2, TH); x.stroke(); x.setLineDash([]); drawCrown(x, hill.x, hy - 110 + Math.sin(hill.t * 2) * 6, 1.2); }
      drawGround();
      drawFallingSand();
      drawGrains();
      drawCaveLife();
      if (volcs.length) drawVolcs();
      drawWP(); drawPools(tm); drawLiqFx(tm);   // Wasser hinter Pflanzen, Kisten, Fässern und Panzern: die stehen davor und verdrängen es
      pix(() => {
        drawProps(tm);
      for (const m of mines) {
        x.save(); x.translate(m.x, m.y); x.lineCap = 'round';
        x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.ellipse(0, 1, 13, 3, 0, 0, Math.PI * 2); x.fill();
        x.strokeStyle = ink; x.lineWidth = 2.4; x.beginPath(); for (let k = 0; k < 5; k++) { const a = Math.PI * (1.08 + k * 0.21); x.moveTo(Math.cos(a) * 9, -3 + Math.sin(a) * 9); x.lineTo(Math.cos(a) * 14, -3 + Math.sin(a) * 14); } x.stroke();
        const mg = x.createLinearGradient(0, -12, 0, 0); mg.addColorStop(0, dark ? '#7a808c' : '#6b717c'); mg.addColorStop(1, dark ? '#3a3f4b' : '#2e323a');
        x.fillStyle = mg; x.beginPath(); x.arc(0, -2, 10, Math.PI, 0); x.lineTo(11, 0); x.lineTo(-11, 0); x.closePath(); x.fill(); x.lineWidth = 1.6; x.stroke();
        x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.ellipse(-4, -7, 3, 1.6, -0.5, 0, Math.PI * 2); x.fill();
        const on = m.armed && Math.sin(tm / 200) > 0;
        if (on) { x.fillStyle = 'rgba(255,80,60,.35)'; x.beginPath(); x.arc(0, -13, 7, 0, Math.PI * 2); x.fill(); }
        x.fillStyle = on ? '#ff4d3d' : m.armed ? '#a33' : '#8a8f98'; x.beginPath(); x.arc(0, -13, 2.8, 0, Math.PI * 2); x.fill(); x.lineWidth = 1; x.stroke();
        x.restore();
      }
      for (const tr of trees) {
        tr.grow = Math.min(1, tr.grow + 0.02); const g = gAt(tr.x), k = tr.grow, sw = Math.sin(tm / 900 + tr.x) * 2;
        x.save(); x.translate(tr.x, g); x.scale(k, k); x.lineCap = 'round'; x.strokeStyle = ink;
        x.fillStyle = dark ? '#8a6a45' : '#a87a4a'; x.lineWidth = 2; x.beginPath(); x.moveTo(-6, 0); x.quadraticCurveTo(-3, -30, -4, -58); x.lineTo(4, -58); x.quadraticCurveTo(3, -30, 6, 0); x.closePath(); x.fill(); x.stroke();
        [[0, -78, 26], [-20, -62, 18], [20, -62, 18], [-10, -92, 16], [12, -90, 15]].forEach(([qx, qy, qr], j) => { x.fillStyle = j % 2 ? '#3f9a4b' : '#5cbf63'; x.beginPath(); x.arc(qx + sw, qy, qr, 0, Math.PI * 2); x.fill(); x.lineWidth = 1.6; x.stroke(); });
        x.fillStyle = '#ff6b8a'; for (let j = 0; j < tr.left; j++) { x.beginPath(); x.arc(-12 + j * 12 + sw, -70 - (j % 2) * 12, 4, 0, Math.PI * 2); x.fill(); }
        x.restore();
      }
        crates.forEach((c) => drawCrate(c, tm));
        barrels.forEach((b) => drawBarrel(b, tm));
        drawTurrets();
        drawShards(); drawBoulders();
      }, true, PXL, null, 'props', !camMoved && pxN % 3 !== 0 && !propsBusy());
      pix(() => { drawSnow(tm); drawFields(tm); drawPlanes(tm); drawBugShots(); drawTankGlow(); }, false, PXL, null, 'fx1');
      if (bugs.length) { const bx = bugBox(); if (bx) pix(() => drawBugs(tm), true, PXT, bx, 'bug'); else drawBugs(tm); }   // Pixel-Look wie Boden und Sand
      T.forEach((t, i) => { if (t.off) return; const bx = oneTankBox(t), fn = () => { drawTank(t, tm); if (t.cloak > 0 && !t.dead) cloakOut(t, tm); }; if (bx) pix(fn, true, PXT, bx, 't' + i); else fn(); });
      if (T.some((t) => !t.dead && (t.shield > 0 || t.shHit > 0))) pix(() => T.forEach((t) => drawShield(t, tm)), false, PXL, null, 'shd');
      if (ctf) drawCtf(tm);
      if (fk && phase === 'place') drawPlace();
      if (typeof window !== 'undefined' && window.__hb) { x.strokeStyle = '#ff00ff'; x.lineWidth = 1; for (const t of T) if (!t.dead) x.strokeRect(t.x - 26 * t.scale, t.y - 32 * t.scale, 52 * t.scale, 6 + 32 * t.scale); }   // nur für Tests: Trefferzonen
      drawMarks(tm);
      if (bugs.length) drawBugTalk();
      { const bx = dwarfBox(); if (bx) pix(() => drawDwarves(tm), true, PXT, bx, 'dw'); else drawDwarves(tm); }
      if (flames.length || jets.length) pix(() => {
      for (const f of flames) { const a = Math.min(1, f.life); x.fillStyle = `rgba(255,${120 + Math.round(Math.sin(f.t * 20) * 40)},30,${0.85 * a})`; x.beginPath(); x.moveTo(f.x - 6, f.y); x.quadraticCurveTo(f.x - 7, f.y - 12, f.x, f.y - 20 - Math.sin(f.t * 15) * 5); x.quadraticCurveTo(f.x + 7, f.y - 12, f.x + 6, f.y); x.closePath(); x.fill(); }
      if (jets.length) {   // Flammenstrahl: leuchtende Flammenzungen, innen hell, außen rot
        x.save(); x.globalCompositeOperation = 'lighter';
        for (const j of jets) for (const q of j.ps) {
          const k = q.t / q.life, r = 4 + k * 16 + q.s * 4, al = (1 - k) * 0.55;
          x.fillStyle = k < 0.25 ? `rgba(255,214,110,${al})` : k < 0.6 ? `rgba(255,${150 - Math.round(k * 80)},40,${al})` : `rgba(220,60,30,${al * 0.8})`;
          x.beginPath(); x.arc(q.x, q.y, r, 0, Math.PI * 2); x.fill();
        }
        x.restore();
      }
      }, false, PXL, null, 'fl');
      if (solo) for (const q of targets) if (!q.hit) drawTarget(q, tm);
      drawAim(tm);
      drawPaint(tm);
      drawHazard(tm);
      if (shells.length || moleFx.length) { let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity; const ad = (px, py) => { if (px < a0) a0 = px; if (px > a1) a1 = px; if (py < b0) b0 = py; if (py > b1) b1 = py; };
        for (const q of shells) { ad(q.x, q.y); for (const tp of q.trail || []) ad(tp[0], tp[1]); } for (const m of moleFx) ad(m.x, m.y);
        a0 = Math.max(camX, a0 - 50); a1 = Math.min(camX + VW, a1 + 50); b0 = Math.max(camY, b0 - 50); b1 = Math.min(camY + VH, b1 + 50);
        const small = (a1 - a0) * (b1 - b0) < VW * VH * 0.35 && a1 > a0 && b1 > b0;   // kleiner Bereich: scharfe Pixel (wie Boden), sonst billiger weicher Pixel-Look
        pix(() => { shells.forEach((s) => drawShell(s, tm)); for (const m of moleFx) { x.save(); x.translate(m.x, m.y - 8); x.rotate(m.rot); drawMole(0, 0, m.dir, tm, false); x.restore(); } }, small ? true : false, PXL, small ? [a0, b0, a1, b1] : null, small ? 'shc' : 'sh'); }
      pix(() => {   // Sandsturm, Wolken, Tornados, Strahlen, Blitze im Pixel-Look
      for (const st of storms) {   // Sandsturm: Staubwolke mit Schlieren
        const a = Math.min(1, st.t / 0.4, (st.life - st.t) / 0.6), z = st.z || 1, gy = Math.min(gAt(st.x), TH) - 120 * z;
        x.save(); if (z !== 1) { x.translate(st.x, gy); x.scale(z, z); x.translate(-st.x, -gy); } x.globalAlpha = Math.max(0, a) * 0.55; const gr = x.createRadialGradient(st.x, gy, 20, st.x, gy, 260); gr.addColorStop(0, dark ? 'rgba(200,160,90,.9)' : 'rgba(226,184,96,.85)'); gr.addColorStop(1, 'rgba(226,184,96,0)'); x.fillStyle = gr; x.fillRect(st.x - 260, gy - 260, 520, 520);
        x.globalAlpha = Math.max(0, a) * 0.5; x.strokeStyle = '#f5dfa0'; x.lineWidth = 1.6; x.beginPath();
        for (let k = 0; k < 22; k++) { const ph = (st.t * (160 + k * 9) + k * 53) % 380, sx = st.x - 190 + ph + wind * 4, sy = gy - 140 + ((k * 37) % 260); x.moveTo(sx, sy); x.lineTo(sx + 26 + (k % 3) * 10, sy + 5); }
        x.stroke(); x.restore();
      }
      for (const c of wclouds) {   // Riesen-Regenwolke
        const a = Math.max(0, Math.min(1, c.t / 0.6, (c.life - c.t) / 0.6)); x.save(); x.globalAlpha = a * 0.95;
        if (c.t > 0.9 && c.t < c.life - 0.6) { x.globalAlpha = a * 0.25; x.fillStyle = '#5aa9e6'; x.fillRect(c.x - 280, c.y + 30, 560, Math.max(0, Math.min(TH, gAt(c.x) + 40) - c.y - 30)); x.globalAlpha = a * 0.95; }
        for (const [ox, oy, r, col] of [[-210, 20, 90, '#4b5566'], [210, 20, 90, '#4b5566'], [-110, -20, 120, '#5b6576'], [110, -10, 125, '#5b6576'], [0, -50, 140, '#6b7586'], [0, 30, 120, '#3d4655']]) { x.fillStyle = col; x.beginPath(); x.arc(c.x + ox, c.y + oy, r, 0, Math.PI * 2); x.fill(); }
        if ((c.t * 3) % 1 < 0.08) { x.strokeStyle = '#fff6b0'; x.lineWidth = 4; x.beginPath(); x.moveTo(c.x - 40, c.y + 60); x.lineTo(c.x - 10, c.y + 130); x.lineTo(c.x - 30, c.y + 130); x.lineTo(c.x + 10, c.y + 220); x.stroke(); }
        x.restore();
      }
      for (const tw of twisters) {   // Sandtornado: drehender Trichter mit Leuchten
        const a = Math.min(1, tw.t / 0.4, (tw.life - tw.t) / 0.4), H = 300;
        x.save(); x.globalAlpha = Math.max(0, a) * 0.32; const gr = x.createRadialGradient(tw.x, tw.y - 140, 10, tw.x, tw.y - 140, 200); gr.addColorStop(0, 'rgba(240,192,96,.9)'); gr.addColorStop(1, 'rgba(240,192,96,0)'); x.fillStyle = gr; x.fillRect(tw.x - 200, tw.y - 340, 400, 400);
        for (let k = 0; k <= 18; k++) {
          const h = k / 18, yy = tw.y - h * H, rw = 10 + h * h * 95 + Math.sin(tw.t * 7 + k) * 3, xx = tw.x + Math.sin(tw.t * 2.6 + h * 4) * h * 26;
          x.globalAlpha = Math.max(0, a) * (0.35 + 0.4 * (1 - h)); x.strokeStyle = k % 3 ? (dark ? '#c9a35c' : '#d9a441') : '#f5dfa0'; x.lineWidth = 3 + h * 3;
          x.beginPath(); x.ellipse(xx, yy, rw, 5 + rw * 0.16, 0, tw.ang + k, tw.ang + k + Math.PI * 1.3); x.stroke();
        }
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.max(0, a) * 0.5; x.strokeStyle = '#ffd84d'; x.lineWidth = 2;
        for (let k = 0; k < 6; k++) { const h = ((tw.t * 0.9 + k / 6) % 1), yy = tw.y - h * H, rw = 10 + h * h * 95; x.beginPath(); x.ellipse(tw.x + Math.sin(tw.t * 2.6 + h * 4) * h * 26, yy, rw, 4 + rw * 0.15, 0, tw.ang * 1.4 + k, tw.ang * 1.4 + k + 2); x.stroke(); }
        x.restore();
      }
      for (const ge of giants) for (const [ex, dir] of [[ge.l, -1], [ge.r, 1]]) {   // Riesen-Radierer: zwei große Radiergummis laufen nach außen
        if ((dir < 0 && ge.l <= 0) || (dir > 0 && ge.r >= TW - 1)) continue;
        x.save(); x.translate(ex, ge.h - 30); x.rotate(dir * 0.12 + Math.sin(ge.t * 30) * 0.03); x.scale(dir * 3, 3);
        x.fillStyle = '#ff9fb0'; x.strokeStyle = ink; x.lineWidth = 1.2; x.beginPath(); x.roundRect(-26, -16, 52, 26, 6); x.fill(); x.stroke();
        x.fillStyle = '#4f7cff'; x.beginPath(); x.roundRect(-26, -16, 20, 26, [6, 0, 0, 6]); x.fill(); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-2, -11); x.lineTo(20, -11); x.stroke();
        x.restore();
      }
      for (const e of erasers) {   // Radiergummi zeichnen
        x.save(); x.translate(e.x, e.y - 6); x.rotate(e.ang * 0.15 - 0.35); x.scale(1.5, 1.5);
        x.fillStyle = '#ff9fb0'; x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.roundRect(-26, -16, 52, 26, 6); x.fill(); x.stroke();
        x.fillStyle = '#4f7cff'; x.beginPath(); x.roundRect(-26, -16, 20, 26, [6, 0, 0, 6]); x.fill(); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-2, -11); x.lineTo(20, -11); x.stroke();
        x.restore();
      }
      for (const b of beams) { const a = 1 - b.t / 0.6; x.strokeStyle = b.c; x.globalAlpha = a * 0.35; x.lineWidth = b.wide ? 90 : 12; x.beginPath(); x.moveTo(b.x0, b.y0); x.lineTo(b.x1, b.y1); x.stroke(); x.globalAlpha = a; x.lineWidth = b.wide ? 26 : 3; x.strokeStyle = '#fff'; x.stroke(); x.globalAlpha = 1; }
      for (const b of bolts) { const a = 1 - b.t / 0.5; x.strokeStyle = '#ffe27a'; x.globalAlpha = a * 0.4; x.lineWidth = 12; x.beginPath(); b.pts.forEach(([px, py], k) => (k ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke(); x.globalAlpha = a; x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); x.globalAlpha = 1; }
      }, false, PXL, null, 'fx2');
      drawGas();
      if (booms.length || parts.length) pix(() => { booms.forEach(drawBoom); drawParts(); }, booms.length ? 'band' : false);   // Pixel-Explosionen
      pix(() => drawWeather(tm, dt), false, PXL, null, 'wx');   // Regen/Schnee als Pixel
      drawVignette(x, camX, camY, VW, VH, mood);
      if (legT > 0) { x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = rgba(legC, Math.min(0.14, legT * 0.06)); x.fillRect(camX, 0, VW, TH); x.restore(); }
      // Namensschilder: liegen zwei Panzer dicht beieinander, wird ein Schild nach oben geschoben
      { const placed = []; T.slice().sort((a, b) => (a === cur() ? -1 : b === cur() ? 1 : a.x - b.x)).forEach((t) => { let y0 = t.y - 58 * t.scale - (t === cur() && !over ? 6 : 0); for (let k = 0; k < 8; k++) { const hit = placed.find((q) => Math.abs(q.x - t.x) < 96 && Math.abs(q.y - y0) < 34); if (!hit) break; y0 = hit.y - 36; } t.tagY = y0; placed.push({ x: t.x, y: y0 }); }); }
      T.forEach((t) => drawTag(t, tm));
      x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      T.forEach((t) => { if (t.hurt > 0 && t.lost) { x.globalAlpha = t.hurt; x.font = `800 28px ${FONT}`; x.lineWidth = 4; x.strokeStyle = dark ? '#1b1f28' : '#fff'; const dy = (t.tagY ?? t.y - 58 * t.scale) - 30 - (t === cur() && phase === 'aim' ? 16 : 0) - (1 - t.hurt) * 24; x.strokeText(`-${t.lost}`, t.x, dy); x.fillStyle = '#e0483e'; x.fillText(`-${t.lost}`, t.x, dy); x.globalAlpha = 1; } });
      pops.forEach((q) => { x.globalAlpha = Math.min(1, (1.6 - q.t) * 2); x.font = `800 22px ${FONT}`; x.lineWidth = 4; x.strokeStyle = dark ? '#1b1f28' : '#fbfaf5'; x.strokeText(q.text, q.x, q.y - q.t * 30); x.fillStyle = q.color; x.fillText(q.text, q.x, q.y - q.t * 30); x.globalAlpha = 1; });
      x.restore();
      x.strokeStyle = ink; x.lineWidth = 2; x.strokeRect(camX, camY, VW, VH);
      if (flash > 0) { x.fillStyle = `rgba(255,255,255,${flash * 0.6})`; x.fillRect(camX, 0, VW, TH); }
      // Meldungen (Bildschirm-Koordinaten)
      x.setTransform(C.dpr, 0, 0, C.dpr, 0, 0);
      if (feed.length) {
        x.font = `700 13px ${UIF}`; x.textAlign = 'right'; x.textBaseline = 'middle';
        feed.forEach((f, k) => { const tw = Math.min(C.cw * 0.45, x.measureText(f.txt).width + 20), yy = oy + 14 + k * 28, xx = ox + VW * U - 10; x.globalAlpha = Math.min(1, (5 - f.t) * 2); x.fillStyle = dark ? 'rgba(27,31,40,.85)' : 'rgba(255,255,255,.88)'; x.beginPath(); x.roundRect(xx - tw, yy - 11, tw, 22, 11); x.fill(); x.fillStyle = f.c; x.fillRect(xx - tw + 8, yy - 4, 8, 8); x.fillStyle = ink; x.fillText(f.txt, xx - 8, yy + 1, tw - 28); x.globalAlpha = 1; });
      }
      if (bigMap) drawMiniMap();
      if (msgT > 0) {
        x.save(); x.globalAlpha = Math.min(1, msgT * 3); const fs = Math.round(Math.min(32, C.cw / 18)); x.font = `800 ${fs}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        const w = Math.min(C.cw - 20, x.measureText(msg).width + 44), hh = fs + 22, yy = oy + 12 + (feed.length && C.cw < 900 ? feed.length * 28 : 0);
        x.fillStyle = dark ? 'rgba(27,31,40,.94)' : 'rgba(251,250,245,.96)'; x.strokeStyle = ink; x.lineWidth = 2; prect(x, C.cw / 2 - w / 2, yy, w, hh, 8, 1); x.fill(); x.stroke();
        x.fillStyle = ink; x.fillText(msg, C.cw / 2, yy + hh / 2 + 1, w - 24); x.restore();
      }
      if (netCv && (netF++ & 1) === 0) { try { const d = C.dpr || 1; netCx.drawImage(C.cv, ox * d, oy * d, VW * U * d, VH * U * d, 0, 0, netCv.width, netCv.height); } catch (e) { /* egal */ } }
      raf = requestAnimationFrame(frame);
    }
    function drawMiniMap() {
      const m = mmRect(), k = m.w / TW, sk = m.h / TH;
      x.save();
      x.fillStyle = dark ? 'rgba(27,31,40,.82)' : 'rgba(251,250,245,.88)'; x.strokeStyle = ink; x.lineWidth = 1.5; prect(x, m.x - 4, m.y - 4, m.w + 8, m.h + 8, 8, 1); x.fill(); x.stroke();
      x.beginPath(); x.rect(m.x, m.y, m.w, m.h); x.clip();
      const step = Math.max(2, Math.round(TW / m.w));
      x.fillStyle = dark ? shade(map.soil[1], -0.4) : map.soil[1];
      for (let i = 0; i < TW; i += step) { const g = Math.min(TH, ground[i]), cv = hasCave(i), b = cv ? Math.min(TH, cTop[i]) : TH; if (b > g) x.fillRect(m.x + i * k, m.y + g * sk, step * k + 0.6, (b - g) * sk); if (cv && cBot[i] < TH) x.fillRect(m.x + i * k, m.y + cBot[i] * sk, step * k + 0.6, (TH - cBot[i]) * sk); }
      if (grainsOn) { x.fillStyle = dark ? '#a88d55' : '#e7c97c'; for (let i = 0; i < TW; i += step) { const tp = gTop[Math.floor(i / GC)] * GC, g = ground[i]; if (tp < g && tp < TH) x.fillRect(m.x + i * k, m.y + tp * sk, step * k + 0.6, (Math.min(g, TH) - tp) * sk); } }
      if (hazardY() < TH) { x.fillStyle = lavaY < TH ? 'rgba(255,90,20,.7)' : 'rgba(70,150,235,.6)'; x.fillRect(m.x, m.y + hazardY() * sk, m.w, m.h); }
      T.forEach((t) => { if (t.dead) return; x.fillStyle = t.p.color; x.strokeStyle = ink; x.lineWidth = 1; x.beginPath(); x.arc(m.x + t.x * k, m.y + Math.min(t.y, TH - 4) * sk - 2, t === cur() ? 4.5 : 3.2, 0, Math.PI * 2); x.fill(); x.stroke(); });
      for (const q of shells) if (!q.dead) { x.fillStyle = ink; x.fillRect(m.x + q.x * k - 1.5, m.y + clamp(q.y, 0, TH) * sk - 1.5, 3, 3); }
      x.strokeStyle = '#4f7cff'; x.lineWidth = 2; x.strokeRect(m.x + camX * k, m.y + 1, VW * k, m.h - 2);
      x.restore();
    }
    function drawTarget(q, tm) {
      x.save(); x.translate(q.x, q.y + (q.air ? Math.sin(tm / 500 + q.bob) * 6 : 0)); x.strokeStyle = ink; x.lineWidth = 2;
      if (q.air) { x.beginPath(); x.moveTo(0, 18); x.quadraticCurveTo(6, 40, -2, 60); x.stroke(); }
      else { x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -34); x.stroke(); x.translate(0, -50); }
      [['#fff', 18], ['#e0483e', 14], ['#fff', 9], ['#e0483e', 4]].forEach(([c, r]) => { x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); });
      x.beginPath(); x.arc(0, 0, 18, 0, Math.PI * 2); x.stroke(); x.restore();
    }

    // Start (beim Fortsetzen bleibt jeder Panzer, wo er war, auch im Tunnel)
    if (!S0) T.forEach((t) => { t.y = t.inCaveSp && hasCave(Math.round(t.x)) ? cBot[Math.round(t.x)] : gAt(t.x); });   // Riesenhöhle: unten in der Höhle
    if (mode.id === 'lotto' && !S0) { const pool = arsenal.filter((id) => !['tele', 'heal'].includes(id)); const t = cur(); t.lotto = pool[(R() * pool.length) | 0]; t.w = t.lotto; }
    msg = S0 ? `Weiter geht's: ${cur().p.name} ist dran` : solo ? 'Triff alle Zielscheiben!' : `${cur().p.name} fängt an`; msgT = 1.5;
    timeLeft = O.timer;
    if (!cfg.resume && O.barrels !== false) placeBarrels();
    if (mode.waves && !cfg.resume && !wave) spawnWave();
    if (cfg.squads && !cfg.resume) { if (!(fk && fk.queue.length)) later(spawnSquads, 0); }
    if (fk && !cfg.resume) { castleWalls.forEach(([i, dep]) => fortifyCol(i, dep)); dirty = true; }
    if (mode.castle && !cfg.resume) { castleWalls.forEach(([i, dep]) => fortifyCol(i, dep)); dirty = true; msg = 'Rot greift an, Blau verteidigt die Burg!'; msgT = 2.2; }
    if (ctf && !cfg.resume) { msg = 'Hol die Flagge der anderen und bring sie heim!'; msgT = 2.2; }
    syncCtrl();
    if (fk && fk.queue.length) later(placeAsk, 400);
    else if (fk && cfg.resume && T.some((q) => q.castle && q.off)) { for (const q of T) if (q.castle && q.off) fortPlace(q.team, q.team ? TW * 0.8 : TW * 0.2, true); saveGame(false); if (!human()) later(cpuTurn, 1300); }
    else { if (fk && !cfg.resume) { msg = 'Haltet eure Festung! Treffer und Halten bringen Münzen für Mörser.'; msgT = 2.4; } saveGame(false); if (!human()) later(cpuTurn, 1300); }
    // ---------- Online (Gäste per Code) ----------
    function netState() {
      const t = cur(), lot = mode.id === 'lotto';
      return {
        crop: netCv ? [0, 0, 1, 1] : [ox / C.cw, oy / C.ch, Math.min(1, VW * U / C.cw), Math.min(1, VH * U / C.ch)].map((v) => Math.round(v * 1000) / 1000),
        turn: t.p.name, turnNet: phase === 'place' ? (placeLeader() || {}).p?.net || null : t.p.net || null, buy: fk ? [fk.coins[t.team], MCOST] : null, color: t.p.color, phase, over, msg: msgT > 0.05 ? msg : '',
        info: `${infoTop.textContent} · ${infoSub.textContent}`, ang: Math.round(t.ang), pow: Math.round(t.pow), lo: angLo(t), hi: angHi(t), w: t.w, wn: W[t.w].name,
        weps: (lot ? [t.w] : armOf(t)).map((id) => [id, W[id].name, dashGone(t, id) ? 0 : t.ammo[id] === Infinity ? -1 : t.ammo[id] ?? 0]),
        ex: EXTRAS.map((e, k) => [e.name, t.ex[k], !t.ex[k] || t.usedEx || (e.id === 'fuel' && O.fuel >= 99) ? 1 : 0]),
        dw: t.bt !== turnsDone && !t.boss ? 1 : 0, fuel: O.fuel >= 99 ? -1 : Math.max(0, Math.round(t.fuel)), fuelMax: Math.round(t.fuelMax),
        act: t.shots > 1 ? `Aktion ${t.actN + 1} von ${t.shots}` : '', canEnd: t.shots > 1 && t.actN > 0 ? 1 : 0, timer: O.timer && phase === 'aim' ? Math.max(0, Math.ceil(timeLeft)) : 0,
        pl: T.filter((q) => !q.off).map((q) => [q.p.name, q.p.color, Math.round(clamp(q.hp / q.hpMax, 0, 1) * 100), q.dead ? 1 : 0, q === t ? 1 : 0, Math.round(clamp((q.x - camX) / VW, -1, 2) * 1000) / 1000, Math.round(clamp((q.y - 25 * q.scale) / TH, 0, 1) * 1000) / 1000]),
      };
    }
    function netAct(id, a) {
      if (phase === 'place' && a && a.t === 'aim') { const L = placeLeader(); if (L && L.p.net === id) placeAt(netCv ? clamp(+a.x, 0, 1) * VW + camX : (clamp(+a.x, 0, 1) * C.cw - ox) / U + camX); return; }
      const t = cur(); if (over || !a || t.p.net !== id) return;
      if (a.t === 'drive') { netL = a.d < 0 ? 1 : 0; netR = a.d > 0 ? 1 : 0; return; }
      netNow = id;
      try {
        if (!canAct()) return;
        if (a.t === 'ang') t.ang = clamp(+a.v || 0, angLo(t), angHi(t));
        else if (a.t === 'pow') t.pow = clamp(+a.v || 10, 10, 100);
        else if (a.t === 'w') { if (avail(t).includes(a.id)) t.w = a.id; }
        else if (a.t === 'buy') buyMortar(cur());
        else if (a.t === 'aim') aimAt(netCv ? [clamp(+a.x, 0, 1) * VW + camX, clamp(+a.y, 0, 1) * TH] : [(clamp(+a.x, 0, 1) * C.cw - ox) / U + camX, (clamp(+a.y, 0, 1) * C.ch - oy) / U]);
        else if (a.t === 'fire') { netL = netR = 0; shoot(); return; }
        else if (a.t === 'ex') { useExtra(t, a.k | 0); return; }
        else if (a.t === 'end') { if (t.shots > 1 && t.actN > 0) endActs(); return; }
        else if (a.t === 'dw') { if (t.bt !== turnsDone && ['path', 'bunker', 'wall'].includes(a.kind)) startBuild(t, a.kind); return; }
        syncCtrl();
      } finally { netNow = null; }
    }
    function netLeave(id) {
      for (const q of T) if (q.p.net === id) { q.p = { ...q.p, net: null }; q.cpu = 2; pop(q.x, q.y - 90, 'Verbindung weg: Computer übernimmt', q.p.color); if (q === cur() && phase === 'aim' && !over) { netL = netR = 0; later(cpuTurn, 700); } }
      syncCtrl();
    }
    if (cfg.net) { let st = null; try { netCv = document.createElement('canvas'); netCv.width = 1280; netCv.height = Math.round(1280 * TH / VW / 2) * 2; netCx = netCv.getContext('2d'); st = netCv.captureStream ? netCv.captureStream(30) : null; } catch (e) { st = null; netCv = null; } cfg.net.attach({ stream: st, state: netState, act: netAct, leave: netLeave }); }
    if (typeof window !== 'undefined') window.__tk = { get fk() { return fk; }, get volcs() { return volcs; }, cheatBlob, fillCol, carveCol, get vines() { return vines; }, get bugs() { return bugs; }, get squads() { return squads; }, get planes() { return planes; }, get shellsDbg() { return shells.map((q) => [q.w.id, q.mode || '', q.x | 0, q.y | 0, q.dead]); }, get drips() { return drips; }, get bN() { return bould.length; }, sup: () => Array.from(slabSup()), crumble: () => crumbleTurn(), colX: (i) => [ground[i], cTop[i], cBot[i], airC[i], flo ? flo[i] : -1], hp: () => T.map((t) => t.hp), wCount: (a, b) => { let n = 0; for (let gx = Math.floor(a / GC); gx < Math.min(GW, Math.ceil(b / GC)); gx++) for (let gy = 0; gy < GH; gy++) if (G[gy * GW + gx] === WAT) n++; for (const q of WP) if (q.x >= a && q.x < b) n++; return n; }, srcInfo: () => [srcCnt, srcs.map((q) => [q.x | 0, q.y | 0, Math.round(gAt(q.x))])], colInfo: (i) => ({ g: ground[i], ct: cTop[i], cb: cBot[i], gt: gTop[Math.floor(i / GC)] * GC, wt: wTop[Math.floor(i / GC)] * GC, dm: dmgC[i], gat: gAt(i), sb: typeof sBot !== 'undefined' ? sBot[i] : -1 }), stoneN: () => { let n = 0, air = 0; for (let k = GW; k < G.length - GW; k++) if (G[k] === STONE && GV[k] === 1) { n++; const gx = k % GW, gy = (k / GW | 0) + 1; if (!G[k + GW] && !rockAt(gx * GC + 1.5, gy * GC + 1.5) && !crMask[k + GW]) air++; } return n + "/" + air; }, get barrels() { return barrels; }, barrelBoom, bossSpecial, spawnWave, setTurn: (i) => { turn = i; }, get ctf() { return ctf; }, ctfInfo: () => (ctf ? `${ctf.caps.join(":")} ${ctf.f.map((f) => (f.by ? "by" + f.by.p.name : f.home ? "home" : "drop@" + Math.round(f.x))).join(",")}` : ""), get wave() { return wave; }, get waveBreak() { return waveBreak; }, bossSwarm, bossCannon, bossCloud, get wclouds() { return wclouds; }, bossDash, cpuTurn, startBuild, sim, pivot, muzzle, gMark, gOn: () => { grainsOn = true; for (let gx = 0; gx < GW; gx++) gTopCol(gx); }, drive, trackAt, tgAt, driveAt, get cpuDrive() { return cpuDrive; }, get build() { return build && build.kind; }, get shards() { return shards; }, get busyWhy() { return JSON.stringify({ sh: shells.filter((s) => !s.dead).length, fx: pendingFx, fl: flames.length, er: erasers.length, st: storms.length, tw: twisters.length, jt: jets.length, gi: giants.length, fall: T.filter((t) => t.fallFrom != null).map((t) => Math.round(t.y)), bm: beams.filter((b) => b.t < 0.4).length, fc: fallCols.size, sm: Math.round(sandMoved), sl: T.filter((t) => Math.abs(t.slide) > 1).length, flyT: Math.round(flyT) }); }, carve, w2s: (a, b) => { const r = C.cv.getBoundingClientRect(); return [r.left + ox + (a - camX) * U, r.top + oy + b * U]; }, flamePath, wDepthAt, poolDepth, wTop, launch: (id, px, py, vx, vy, oi) => { shotHits = new Map(); shells.push(mk(px, py, vx, vy, W[id], oi != null ? T[oi] : cur())); phase = 'fly'; settleT = 0; }, fireAt: (id, px) => { shotHits = new Map(); const s = mk(px, gAt(px) - 2, 0, 50, W[id], cur()); shells.push(s); impact(s); phase = 'fly'; settleT = 0; }, get trees() { return trees; }, gAt, T, get crates() { return crates; }, dropCrate, get phase() { return phase; }, ground, shoot, get turn() { return turn; }, set wind(v) { wind = v; }, finish, map, mode, get wx() { return wx; }, pool, snow, cg, CS, poolDepth, explode: (px, py, id) => explode(px, py, W[id], cur()), nextTurn, targets, saveGame, snapshot, get camX() { return camX; }, TW, VW, get booms() { return booms; }, cTop, cBot, rockAt, sBot, fallCols, G, GW, GH, gTop, get grainsOn() { return grainsOn; }, get sandMoved() { return sandMoved; }, get waterY() { return waterY; }, carve, get shells() { return shells.map((q) => [q.w.id, q.mode || q.dive || "", Math.round(q.x), Math.round(q.y), q.dead]); } };
    raf = requestAnimationFrame(frame);
  });
}
const UIF = 'system-ui,-apple-system,sans-serif';

// ---------- Panzer zeichnen (auch für die Garage) ----------
// s: { color, body, pat, ang (Rohrwinkel relativ), roll, kick, wind, tm, dead }
export function paintTank(x, s, dark, ink) {
  const c = s.color, light = dark ? shade(c, -0.25) : shade(c, 0.5), mid = dark ? shade(c, -0.05) : shade(c, 0.15), deep = shade(c, dark ? -0.45 : -0.3);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = ink;
  const body = s.body || 'classic';
  const hullW = body === 'heavy' ? 56 : body === 'racer' ? 50 : 50, hullH = body === 'heavy' ? 15 : body === 'racer' ? 10 : 13;
  // Rohr (Winkel in Grad, 0 = rechts)
  const a = (s.ang || 45) * Math.PI / 180, kick = (s.kick || 0) * 6;
  const barrel = (oy, len, wd) => { x.save(); x.translate(0, -16 + oy); x.lineWidth = wd + 4; x.strokeStyle = ink; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * (len - kick), -Math.sin(a) * (len - kick)); x.stroke(); x.lineWidth = wd; x.strokeStyle = deep; x.stroke(); x.lineWidth = 2; x.strokeStyle = light; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(Math.cos(a) * 6, -Math.sin(a) * 6 - 1); x.lineTo(Math.cos(a) * (len - kick - 4), -Math.sin(a) * (len - kick - 4) - 1); x.stroke(); x.globalAlpha = 1; x.restore(); };
  const cls = s.cls || '';
  if (cls === 'rocket') {
    // Raketenwerfer: richtig dickes Raketenrohr mit Warnringen und Raketenspitze
    x.save(); x.translate(0, -16); x.rotate(-a); const L = 34 - kick;
    x.fillStyle = deep; x.strokeStyle = ink; x.lineWidth = 2.2; x.beginPath(); x.roundRect(-6, -8, L + 6, 16, 4); x.fill(); x.stroke();
    x.fillStyle = light; x.fillRect(-2, -6, L - 4, 3);
    x.fillStyle = '#f2b632'; x.fillRect(8, -8, 5, 16); x.fillRect(20, -8, 5, 16); x.fillStyle = '#26262b'; x.fillRect(10, -8, 1.6, 16); x.fillRect(22, -8, 1.6, 16);
    x.fillStyle = shade(c, -0.55); x.beginPath(); x.roundRect(L - 4, -10, 7, 20, 2.5); x.fill(); x.stroke();
    if (!s.dead) { x.fillStyle = '#e0483e'; x.beginPath(); x.moveTo(L + 3, -5); x.lineTo(L + 10, 0); x.lineTo(L + 3, 5); x.closePath(); x.fill(); x.lineWidth = 1.4; x.stroke(); }
    x.restore();
  } else if (cls === 'sniper') {
    // Sniper: langes dünnes Rohr mit Zielfernrohr und Mündungsbremse
    barrel(0, 46, 3.6);
    x.save(); x.translate(0, -16); x.rotate(-a); const L = 46 - kick; x.strokeStyle = ink; x.lineWidth = 1.6;
    x.fillStyle = '#3a3f4a'; x.beginPath(); x.roundRect(8, -10, 16, 5, 2); x.fill(); x.stroke(); x.beginPath(); x.moveTo(12, -5); x.lineTo(12, -2); x.moveTo(20, -5); x.lineTo(20, -2); x.stroke();
    x.fillStyle = '#7fd3ff'; x.beginPath(); x.arc(24, -7.5, 2.2, 0, Math.PI * 2); x.fill(); x.stroke();
    x.fillStyle = deep; x.beginPath(); x.roundRect(L - 6, -3.5, 7, 7, 1.5); x.fill(); x.stroke();
    x.restore();
  } else if (cls === 'assault') { barrel(-3.5, 33, 4.5); barrel(3.5, 33, 4.5); }
  else if (cls === 'assassin') {
    // Assassine: schmales Rohr mit Klinge darunter
    barrel(0, 30, 4);
    x.save(); x.translate(0, -16); x.rotate(-a); const L = 30 - kick; x.fillStyle = '#e8ebf2'; x.strokeStyle = ink; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(L - 14, 3); x.lineTo(L + 10, 5); x.lineTo(L - 14, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  else if (body === 'twin') { barrel(-3, 32, 4); barrel(3, 32, 4); } else barrel(0, body === 'heavy' ? 34 : body === 'racer' ? 30 : 32, body === 'heavy' ? 7 : 5);
  // Turm
  const tr = body === 'dome' ? 15 : body === 'heavy' ? 13 : 11;
  const tg = x.createLinearGradient(0, -16 - tr, 0, -12); tg.addColorStop(0, light); tg.addColorStop(1, mid);
  x.fillStyle = tg; x.beginPath();
  if (body === 'racer') { x.moveTo(-14, -12); x.lineTo(-8, -22); x.lineTo(10, -22); x.lineTo(16, -12); x.closePath(); }
  else { x.arc(0, -13, tr, Math.PI, 0); x.closePath(); }
  x.fill(); x.lineWidth = 2.2; x.stroke();
  if (body === 'dome') { x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(-5, -20, 4, 0, Math.PI * 2); x.fill(); }
  // Wanne
  const hg = x.createLinearGradient(0, -12, 0, 0); hg.addColorStop(0, light); hg.addColorStop(1, mid);
  x.fillStyle = hg; x.beginPath();
  if (body === 'racer') { x.moveTo(-hullW / 2, -2); x.lineTo(-hullW / 2 + 6, -hullH); x.lineTo(hullW / 2 - 2, -hullH); x.lineTo(hullW / 2 + 4, -2); x.closePath(); }
  else { x.moveTo(-hullW / 2, -1); x.lineTo(-hullW / 2 + 4, -hullH); x.lineTo(hullW / 2 - 4, -hullH); x.lineTo(hullW / 2, -1); x.closePath(); }
  x.fill();
  // Muster
  x.save(); x.clip();
  const pat = s.pat || 'hatch';
  if (pat === 'hatch') { x.strokeStyle = c; x.globalAlpha = 0.55; x.lineWidth = 1.3; x.beginPath(); for (let d = -30; d < 40; d += 5) { x.moveTo(d - 6, 0); x.lineTo(d + 8, -16); } x.stroke(); }
  else if (pat === 'stripes') { x.fillStyle = deep; x.globalAlpha = 0.6; for (let d = -28; d < 30; d += 12) x.fillRect(d, -16, 5, 16); }
  else if (pat === 'dots') { x.fillStyle = deep; x.globalAlpha = 0.6; for (let d = -24; d < 28; d += 9) { x.beginPath(); x.arc(d, -6 - (d / 9 % 2 ? 3 : 0), 2.2, 0, Math.PI * 2); x.fill(); } }
  else if (pat === 'camo') { x.globalAlpha = 0.7; [[-16, -7, '#5b6b3a'], [2, -9, '#3f4a28'], [16, -5, '#7a6a40'], [-4, -3, '#2f3a20']].forEach(([px, py, cc]) => { x.fillStyle = cc; x.beginPath(); x.ellipse(px, py, 8, 4, 0.3, 0, Math.PI * 2); x.fill(); }); }
  else if (pat === 'stars') { x.fillStyle = '#ffd84d'; for (let d = -20; d < 26; d += 14) star(x, d, -7, 3.5); }
  else if (pat === 'gold') { const gg = x.createLinearGradient(-25, -14, 25, 0); gg.addColorStop(0, '#ffe58a'); gg.addColorStop(0.5, '#e0a106'); gg.addColorStop(1, '#ffe58a'); x.fillStyle = gg; x.globalAlpha = 0.8; x.fillRect(-30, -16, 60, 16); }
  x.restore();
  x.lineWidth = 2.2; x.strokeStyle = ink; x.beginPath();
  if (body === 'racer') { x.moveTo(-hullW / 2, -2); x.lineTo(-hullW / 2 + 6, -hullH); x.lineTo(hullW / 2 - 2, -hullH); x.lineTo(hullW / 2 + 4, -2); x.closePath(); }
  else { x.moveTo(-hullW / 2, -1); x.lineTo(-hullW / 2 + 4, -hullH); x.lineTo(hullW / 2 - 4, -hullH); x.lineTo(hullW / 2, -1); x.closePath(); }
  x.stroke();
  // Ketten
  const kw = hullW + 6;
  x.fillStyle = dark ? '#2a2e37' : '#4a4d55'; x.beginPath(); x.roundRect(-kw / 2, -3, kw, 11, 5.5); x.fill(); x.stroke();
  // Kettenglieder laufen mit der Fahrt mit (oben vorwärts, unten rückwärts)
  { const off = (((s.roll || 0) * 1.2) % 5 + 5) % 5; x.save(); x.beginPath(); x.roundRect(-kw / 2, -3, kw, 11, 5.5); x.clip(); x.strokeStyle = dark ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.35)'; x.lineWidth = 1.4; x.beginPath();
    for (let k = -kw / 2 - 5 + off; k < kw / 2 + 5; k += 5) { x.moveTo(k, -3); x.lineTo(k, -0.6); x.moveTo(-k, 5.6); x.lineTo(-k, 8); } x.stroke(); x.restore(); }
  x.fillStyle = dark ? '#8a8f98' : '#c9ccd6'; x.lineWidth = 1.3;
  const rr = (s.roll || 0) / 3;
  for (let k = -kw / 2 + 7; k <= kw / 2 - 6; k += (kw - 13) / 4) { x.beginPath(); x.arc(k, 2.5, 3.6, 0, Math.PI * 2); x.fill(); x.stroke(); x.beginPath(); x.moveTo(k, 2.5); x.lineTo(k + Math.cos(rr) * 3.6, 2.5 + Math.sin(rr) * 3.6); x.stroke(); }
  // Klassen-Ausrüstung
  if (cls) { x.save(); x.strokeStyle = ink; x.lineWidth = 1.6; const top = -hullH, tt = s.tm || 0;
    if (cls === 'medic') { x.fillStyle = '#fff'; x.beginPath(); x.arc(0, top / 2, 6.5, 0, Math.PI * 2); x.fill(); x.stroke(); x.fillStyle = '#e0483e'; x.fillRect(-1.6, top / 2 - 4.5, 3.2, 9); x.fillRect(-4.5, top / 2 - 1.6, 9, 3.2);
      x.fillStyle = s.dead ? '#888' : (Math.floor(tt / 300) % 2 ? '#e0483e' : '#4f7cff'); x.beginPath(); x.roundRect(-3.5, -13 - 11 - 6, 7, 6, 2); x.fill(); x.stroke(); }
    else if (cls === 'engineer') { x.save(); x.beginPath(); x.rect(-hullW / 2, top, hullW, 4); x.clip(); x.fillStyle = '#f2b632'; x.fillRect(-hullW / 2, top, hullW, 4); x.fillStyle = '#26262b'; for (let d = -hullW / 2 - 4; d < hullW / 2; d += 7) { x.beginPath(); x.moveTo(d, top + 4); x.lineTo(d + 3.5, top + 4); x.lineTo(d + 7.5, top); x.lineTo(d + 4, top); x.closePath(); x.fill(); } x.restore();
      x.fillStyle = '#c0392b'; x.beginPath(); x.roundRect(hullW / 2 - 16, top - 7, 11, 7, 1.5); x.fill(); x.stroke(); x.beginPath(); x.moveTo(hullW / 2 - 13, top - 7); x.lineTo(hullW / 2 - 13, top - 9); x.lineTo(hullW / 2 - 8, top - 9); x.lineTo(hullW / 2 - 8, top - 7); x.stroke();
      x.fillStyle = s.dead ? '#888' : (Math.floor(tt / 250) % 2 ? '#ffb02e' : '#ffd84d'); x.beginPath(); x.arc(0, -13 - 11 - 2, 3.5, Math.PI, 0); x.closePath(); x.fill(); x.stroke();
      x.save(); x.translate(-6, -16); x.rotate(-0.6); x.fillStyle = '#c9ccd6'; x.fillRect(-1.2, -5, 2.4, 9); x.beginPath(); x.arc(0, -6, 2.8, 0, Math.PI * 2); x.fill(); x.stroke(); x.restore(); }
    else if (cls === 'assault') { x.fillStyle = shade(c, -0.35); x.beginPath(); x.roundRect(-hullW / 2 - 2, -4, hullW + 4, 5, 2); x.fill(); x.stroke(); x.fillStyle = '#c9ccd6'; for (let d = -hullW / 2 + 3; d < hullW / 2; d += 8) { x.beginPath(); x.arc(d, -1.5, 1.2, 0, Math.PI * 2); x.fill(); } x.fillStyle = '#ffd84d'; star(x, 0, top / 2, 4); }
    else if (cls === 'assassin') { x.fillStyle = '#1e1f26'; for (const d of [-14, -4, 6]) { x.beginPath(); x.moveTo(d, top); x.lineTo(d + 3, top - 6); x.lineTo(d + 6, top); x.closePath(); x.fill(); x.stroke(); }
      x.fillStyle = '#1e1f26'; x.beginPath(); x.roundRect(-8, -21, 16, 4.5, 2); x.fill(); x.fillStyle = s.dead ? '#666' : '#ff3b3b'; x.fillRect(-6, -19.8, 12, 2); }
    else if (cls === 'rocket') { x.fillStyle = shade(c, -0.4); x.beginPath(); x.roundRect(-hullW / 2 + 12, top - 9, 14, 9, 2); x.fill(); x.stroke(); x.fillStyle = '#e0483e'; for (const [px, py] of [[-hullW / 2 + 16, top - 6.5], [-hullW / 2 + 22, top - 6.5], [-hullW / 2 + 16, top - 2.5], [-hullW / 2 + 22, top - 2.5]]) { x.beginPath(); x.arc(px, py, 1.8, 0, Math.PI * 2); x.fill(); } }
    else if (cls === 'sniper') { x.fillStyle = '#5b6b3a'; for (const [px, r0] of [[-9, 4], [-3, 5], [4, 4.5], [10, 3.5]]) { x.beginPath(); x.arc(px, -13 - 8 + Math.abs(px) * 0.35, r0, Math.PI, 0); x.fill(); } x.strokeStyle = '#3f4a28'; x.lineWidth = 1.2; x.beginPath(); for (const px of [-11, -5, 2, 8, 12]) { x.moveTo(px, -22 + Math.abs(px) * 0.35); x.lineTo(px + 1.5, -27 + Math.abs(px) * 0.35); } x.stroke(); }
    else if (cls === 'dwarf') { x.fillStyle = '#e9dcb8'; x.lineWidth = 1.8; for (const sg of [-1, 1]) { x.beginPath(); x.moveTo(sg * 7, -19); x.quadraticCurveTo(sg * 22, -19, sg * 21, -36); x.quadraticCurveTo(sg * 16, -27, sg * 5, -26); x.closePath(); x.fill(); x.stroke(); }
      x.fillStyle = '#9aa0aa'; x.beginPath(); x.arc(0, -15, 12.5, Math.PI, 0); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#c0c5cd'; x.fillRect(-12.5, -17.5, 25, 3); x.strokeRect(-12.5, -17.5, 25, 3); x.fillStyle = '#d9a43a'; x.beginPath(); x.arc(0, -26, 2.2, 0, Math.PI * 2); x.fill(); x.stroke(); x.lineWidth = 1.6;
      x.save(); x.translate(hullW / 2 - 12, top); x.rotate(0.35); x.strokeStyle = '#7a5230'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -15); x.stroke(); x.strokeStyle = ink; x.lineWidth = 1.4; x.fillStyle = '#c9ccd6'; x.beginPath(); x.moveTo(-8, -12); x.quadraticCurveTo(0, -19, 8, -12); x.quadraticCurveTo(0, -16, -8, -12); x.fill(); x.stroke(); x.restore(); }
    x.restore(); }
  // Schnorchel (Riesenpanzer; beim Joel-Easter-Egg riesig)
  if (s.snork) { const k = s.snork, bx = -hullW / 2 + 8, top = -hullH, H = 26 * k, wdt = 4 + k * 1.4; x.save(); x.lineCap = 'round';
    x.strokeStyle = ink; x.lineWidth = wdt + 3.5; x.beginPath(); x.moveTo(bx, top); x.lineTo(bx, top - H); x.quadraticCurveTo(bx, top - H - 8 * k, bx + 8 * k, top - H - 8 * k); x.stroke();
    x.strokeStyle = '#ff7a1a'; x.lineWidth = wdt; x.stroke();
    x.strokeStyle = '#ffd84d'; x.lineWidth = wdt * 0.45; x.beginPath(); for (let yy = top - 6 * k; yy > top - H + 2; yy -= 9 * k) { x.moveTo(bx - wdt / 2 + 0.5, yy); x.lineTo(bx + wdt / 2 - 0.5, yy); } x.stroke();
    x.fillStyle = '#26262b'; x.beginPath(); x.ellipse(bx + 8 * k + 1, top - H - 8 * k, 2 + k * 0.8, 3 + k, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
  // Antenne mit Fähnchen
  if (!s.dead && !s.snork) {
    const fl = Math.sin((s.tm || 0) / 160) * 2, wv = clamp(s.wind || 0, -2.6, 2.6);
    x.strokeStyle = ink; x.lineWidth = 1.4; x.beginPath(); x.moveTo(-hullW / 2 + 8, -hullH); x.lineTo(-hullW / 2 + 8, -hullH - 22); x.stroke();
    x.fillStyle = c; x.beginPath(); x.moveTo(-hullW / 2 + 8, -hullH - 22); x.quadraticCurveTo(-hullW / 2 + 8 + 6 + wv * 2, -hullH - 22 + fl, -hullW / 2 + 8 + 12 + wv * 3, -hullH - 18 + fl); x.lineTo(-hullW / 2 + 8, -hullH - 14); x.closePath(); x.fill(); x.lineWidth = 1; x.stroke();
  }
  if (body === 'crown') drawCrown(x, 0, -30, 0.7);
}
function star(x, cx, cy, r) { x.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); x.fill(); }
function drawCrown(x, cx, cy, s) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = '#ffd84d'; x.strokeStyle = '#a87400'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(-16, 8); x.lineTo(-18, -8); x.lineTo(-8, 0); x.lineTo(0, -12); x.lineTo(8, 0); x.lineTo(18, -8); x.lineTo(16, 8); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#e0483e'; x.beginPath(); x.arc(0, 3, 2.5, 0, Math.PI * 2); x.fill(); x.restore();
}

// ---------- Kleine Waffen-Bilder ----------
// Waffen-Symbol im Pixel-Look: klein (24×24) zeichnen, harte Kanten, dann scharf hochskalieren
export function glyph(c, w, S = 64, dark = isDark()) {
  const P = 24, off = document.createElement('canvas'); off.width = off.height = P; const oc = off.getContext('2d', { willReadFrequently: true });
  glyphRaw(oc, w, P, dark);
  const img = oc.getImageData(0, 0, P, P), d = img.data; for (let k = 3; k < d.length; k += 4) d[k] = d[k] < 90 ? 0 : 255; oc.putImageData(img, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.imageSmoothingEnabled = false; c.drawImage(off, 0, 0, S, S); c.imageSmoothingEnabled = true;
}
function glyphRaw(c, w, S = 64, dark = isDark()) {
  const ink = inkOf(dark);
  c.setTransform(S / 32, 0, 0, S / 32, 0, 0); c.clearRect(0, 0, 32, 32);
  if (w.op) { const gg = c.createRadialGradient(16, 16, 4, 16, 16, 16); gg.addColorStop(0, 'rgba(255,216,77,.55)'); gg.addColorStop(1, 'rgba(255,216,77,0)'); c.fillStyle = gg; c.fillRect(0, 0, 32, 32); }
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = ink; c.lineWidth = 1.6;
  const col = w.c;
  const ball = (x0, y0, r, f = col) => { c.fillStyle = f; c.beginPath(); c.arc(x0, y0, r, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x0 - r * 0.35, y0 - r * 0.35, r * 0.3, 0, Math.PI * 2); c.fill(); };
  const g = w.g;
  if (g === 'ball') ball(16, 16, 8);
  else if (g === 'multi3') { ball(9, 20, 5); ball(16, 12, 5); ball(23, 20, 5); }
  else if (g === 'multi5') { [[6, 22], [11, 13], [16, 9], [21, 13], [26, 22]].forEach(([a, b]) => ball(a, b, 3.6)); }
  else if (g === 'big') { ball(16, 17, 11); c.beginPath(); c.moveTo(22, 8); c.quadraticCurveTo(26, 3, 29, 5); c.stroke(); c.fillStyle = '#ffcf5a'; c.beginPath(); c.arc(29, 5, 2, 0, Math.PI * 2); c.fill(); }
  else if (g === 'nuke') { c.fillStyle = col; c.beginPath(); c.roundRect(8, 9, 16, 18, 3); c.fill(); c.stroke(); c.fillStyle = ink; c.fillRect(11, 5, 10, 5); c.strokeRect(11, 5, 10, 5); c.fillStyle = '#fff'; c.font = '800 10px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 16, 19); }
  else if (g === 'roll') { ball(16, 18, 8); c.beginPath(); c.moveTo(3, 27); c.lineTo(29, 27); c.stroke(); c.beginPath(); c.arc(16, 18, 4, 0, 4); c.stroke(); }
  else if (g === 'bounce' || g === 'bounce2') { c.setLineDash([2, 3]); c.beginPath(); c.moveTo(3, 26); c.quadraticCurveTo(8, 6, 13, 26); c.quadraticCurveTo(18, 12, 22, 26); c.stroke(); c.setLineDash([]); ball(26, 21, 4.5); }
  else if (g === 'cluster') { ball(16, 14, 7); [[6, 26], [16, 28], [26, 26]].forEach(([a, b]) => ball(a, b, 2.6)); }
  else if (g === 'star') { c.fillStyle = col; star(c, 16, 10, 6); c.stroke(); [[7, 24], [16, 27], [25, 24]].forEach(([a, b]) => { c.fillStyle = col; star(c, a, b, 3.5); }); }
  else if (g === 'confetti') { ['#ff6b5a', '#4f7cff', '#2fbf71', '#f2b632', '#a46bff', '#ff7ac8'].forEach((cc, k) => { c.fillStyle = cc; c.save(); c.translate(6 + (k % 3) * 10, 9 + Math.floor(k / 3) * 12); c.rotate(k); c.fillRect(-3, -1.5, 6, 3); c.restore(); }); }
  else if (g === 'volley') { [6, 13, 20, 27].forEach((a, k) => ball(a, 24 - k * 5, 3.2)); }
  else if (g === 'raupen') {   // Raupen-Kommando: Raupe mit Helm und viel zu großer Bazooka am Fallschirm
    const R2 = (a, b, w2, h2, f) => { c.fillStyle = f; c.fillRect(a, b, w2, h2); };
    c.fillStyle = '#6fbf3a'; c.beginPath(); c.arc(16, 9, 8, Math.PI, 0); c.closePath(); c.fill(); R2(8, 8, 16, 1.4, '#3c6e1f');
    c.strokeStyle = '#333'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(9, 9); c.lineTo(13, 18); c.moveTo(23, 9); c.lineTo(19, 18); c.stroke();
    [[6, 26], [10, 25], [14, 26], [18, 25]].forEach(([a, b], k) => { c.fillStyle = k % 2 ? '#6fb83b' : '#82cc49'; c.beginPath(); c.arc(a, b, 3.4, 0, Math.PI * 2); c.fill(); });
    c.fillStyle = '#93d65a'; c.beginPath(); c.arc(22, 23, 4.2, 0, Math.PI * 2); c.fill(); R2(23, 23, 2, 2, '#fff'); R2(24, 23.6, 1, 1, '#111');
    c.fillStyle = '#4d5a33'; c.beginPath(); c.arc(22, 22, 4.4, Math.PI, 0); c.closePath(); c.fill();
    R2(9, 18, 22, 4, '#5c6b3a'); R2(28, 17.4, 3, 5.2, '#3d4727'); R2(29.4, 18.6, 2, 2.6, '#c0392b');
  }
  else if (g === 'buster') {   // Bunkersprenger: Bombe mit Bohrspitze, bricht durch ein Steindach
    const R2 = (a, b, w2, h2, f) => { c.fillStyle = f; c.fillRect(a, b, w2, h2); };
    R2(2, 22, 28, 6, '#8c8880'); R2(2, 22, 28, 2, '#c8c4bc'); R2(12, 22, 8, 6, '#3a3a3a');   // Steindach mit Loch
    c.save(); c.translate(16, 13); c.rotate(Math.PI / 2); c.lineWidth = 1.3;
    c.fillStyle = '#5d6b7a'; c.fillRect(-10, -5, 16, 10); c.strokeRect(-10, -5, 16, 10); c.fillStyle = '#e0483e'; c.fillRect(-7, -5, 3, 10); c.fillStyle = '#ffd36a'; c.fillRect(-3, -5, 3, 10);
    c.fillStyle = '#c9ccd6'; c.beginPath(); c.moveTo(6, -5); c.lineTo(14, 0); c.lineTo(6, 5); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3d4652'; c.fillRect(-14, -7, 4, 4); c.fillRect(-14, 3, 4, 4); c.restore();
    c.fillStyle = '#ffcf5a'; for (const [px, py] of [[8, 20], [24, 20], [11, 18], [21, 18]]) c.fillRect(px, py, 2, 2);   // Funken
  }
  else if (g === 'mole') {   // Wühler-Symbol: Maulwurf mit Grabkrallen und Bohrerhelm, halb im Erdhügel
    const R2 = (a, b, w2, h2, f) => { c.fillStyle = f; c.fillRect(a, b, w2, h2); };
    c.fillStyle = '#8a5a32'; c.beginPath(); c.moveTo(1, 31); c.quadraticCurveTo(16, 17, 31, 31); c.closePath(); c.fill(); c.lineWidth = 1.2; c.stroke();   // Erdhügel
    R2(5, 26, 3, 2, '#6b4424'); R2(22, 27, 3, 2, '#6b4424'); R2(14, 29, 2, 2, '#a8743f');
    c.fillStyle = '#5a3b26'; c.beginPath(); c.ellipse(15, 15, 9, 8, 0, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.4; c.stroke();   // Körper
    c.fillStyle = '#7a5236'; c.beginPath(); c.ellipse(13, 12, 5, 3.5, -0.3, 0, Math.PI * 2); c.fill();   // Glanz
    c.fillStyle = '#e7a84a'; c.beginPath(); c.moveTo(6, 9); c.lineTo(15, 3); c.lineTo(24, 9); c.closePath(); c.fill(); c.stroke(); R2(14, 1, 2, 3, '#c9ccd6');   // Bohrerhelm
    c.fillStyle = '#ff9fb0'; c.beginPath(); c.arc(24, 16, 2.6, 0, Math.PI * 2); c.fill(); c.stroke();   // Nase
    R2(18, 12, 2, 2, '#111'); R2(19, 12, 1, 1, '#fff');   // Auge
    c.fillStyle = '#f2c9a0'; for (const [px, py] of [[5, 20], [21, 21]]) { c.beginPath(); c.ellipse(px, py, 3.4, 2.4, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }   // Grabpfoten
    c.strokeStyle = '#fff6dc'; c.lineWidth = 1; for (const [px, py] of [[3, 21], [5, 22], [7, 21], [19, 22], [21, 23], [23, 22]]) { c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + 2); c.stroke(); }   // Krallen
  }
  else if (g === 'erase') { c.save(); c.translate(16, 16); c.rotate(-0.6); c.fillStyle = col; c.fillRect(-10, -5, 12, 10); c.fillStyle = '#4f7cff'; c.fillRect(2, -5, 8, 10); c.strokeRect(-10, -5, 20, 10); c.restore(); }
  else if (g === 'dirt') { c.fillStyle = col; c.beginPath(); c.moveTo(3, 27); c.quadraticCurveTo(16, 2, 29, 27); c.closePath(); c.fill(); c.stroke(); }
  else if (g === 'wall') { c.fillStyle = col; c.fillRect(11, 4, 10, 23); c.strokeRect(11, 4, 10, 23); c.beginPath(); c.moveTo(11, 11); c.lineTo(21, 11); c.moveTo(11, 19); c.lineTo(21, 19); c.moveTo(16, 4); c.lineTo(16, 11); c.moveTo(16, 19); c.lineTo(16, 27); c.stroke(); }
  else if (g === 'fire') { c.fillStyle = col; c.beginPath(); c.moveTo(16, 3); c.quadraticCurveTo(27, 14, 24, 22); c.quadraticCurveTo(21, 29, 16, 29); c.quadraticCurveTo(9, 29, 8, 22); c.quadraticCurveTo(7, 14, 16, 3); c.fill(); c.stroke(); c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(16, 22, 4, 0, Math.PI * 2); c.fill(); }
  else if (g === 'laser') { c.strokeStyle = col; c.lineWidth = 4; c.globalAlpha = 0.35; c.beginPath(); c.moveTo(3, 26); c.lineTo(29, 6); c.stroke(); c.globalAlpha = 1; c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke(); c.fillStyle = '#f2d16b'; c.save(); c.translate(9, 22); c.rotate(-0.65); c.fillRect(-6, -2, 12, 4); c.strokeRect(-6, -2, 12, 4); c.restore(); }
  else if (g === 'seek') { ball(12, 18, 6); c.beginPath(); c.moveTo(19, 18); c.quadraticCurveTo(25, 10, 28, 20); c.stroke(); c.beginPath(); c.arc(27, 24, 3.5, 0, Math.PI * 2); c.stroke(); }
  else if (g === 'air') { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, 9); c.lineTo(28, 6); c.lineTo(10, 14); c.closePath(); c.fill(); c.stroke(); [10, 17, 24].forEach((a, k) => ball(a, 20 + k * 2, 2.6)); }
  else if (g === 'gerase') { c.save(); c.translate(16, 13); c.rotate(-0.25); c.fillStyle = col; c.fillRect(-13, -6, 16, 12); c.fillStyle = '#4f7cff'; c.fillRect(3, -6, 10, 12); c.strokeRect(-13, -6, 26, 12); c.restore(); c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); c.moveTo(2, 27); c.lineTo(30, 27); c.stroke(); }
  else if (g === 'sandstorm') { c.fillStyle = col; c.globalAlpha = 0.35; c.beginPath(); c.ellipse(16, 15, 13, 9, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); [[4, 9, 22], [8, 15, 26], [3, 21, 20]].forEach(([a, b, e]) => { c.moveTo(a, b); c.lineTo(e, b); }); c.stroke(); c.fillStyle = '#b8862e'; [[25, 9], [28, 15], [23, 21], [12, 26], [19, 27]].forEach(([a, b]) => c.fillRect(a, b, 2, 2)); }
  else if (g === 'tornado') { c.strokeStyle = col; c.lineWidth = 2.6; [[5, 27, 6], [8, 21, 9], [11, 15, 11], [15, 9, 13], [20, 5, 0]].forEach(([y0, yy, rw], k) => { if (!rw) return; c.beginPath(); c.ellipse(16 + (4 - k) * 0.8 - 2, yy, rw, 2.6, 0, 0, Math.PI * 2); c.stroke(); }); c.beginPath(); c.moveTo(16, 24); c.lineTo(14, 29); c.stroke(); c.fillStyle = '#b8862e'; [[4, 26], [27, 24], [6, 12], [28, 10]].forEach(([a, b]) => c.fillRect(a, b, 2, 2)); }
  else if (g === 'quake') { c.beginPath(); c.moveTo(2, 20); for (let k = 0; k < 7; k++) c.lineTo(5 + k * 4, k % 2 ? 14 : 26); c.lineTo(30, 20); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke(); }
  else if (g === 'heal') { c.fillStyle = col; c.beginPath(); c.roundRect(5, 10, 22, 12, 6); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(14.5, 12, 3, 8); c.fillRect(12, 14.5, 8, 3); }
  else if (g === 'keg') { c.fillStyle = '#e0483e'; c.beginPath(); c.roundRect(9, 5, 14, 22, 3); c.fill(); c.stroke(); c.beginPath(); c.moveTo(9, 12); c.lineTo(23, 12); c.moveTo(9, 20); c.lineTo(23, 20); c.stroke(); c.fillStyle = '#ffd84d'; c.beginPath(); c.moveTo(16, 13); c.lineTo(19.5, 19); c.lineTo(12.5, 19); c.closePath(); c.fill(); }
  else if (g === 'mine') { c.fillStyle = ink; c.beginPath(); c.arc(16, 22, 9, Math.PI, 0); c.closePath(); c.fill(); c.fillStyle = '#e0483e'; c.beginPath(); c.arc(16, 11, 2.5, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(3, 22); c.lineTo(29, 22); c.stroke(); }
  else if (g === 'timer') { ball(16, 17, 10, '#fff'); c.beginPath(); c.moveTo(16, 17); c.lineTo(16, 10); c.moveTo(16, 17); c.lineTo(21, 19); c.stroke(); c.fillStyle = col; c.fillRect(13, 3, 6, 4); }
  else if (g === 'leech') { c.fillStyle = col; c.beginPath(); c.arc(16, 13, 9, Math.PI, 0); c.lineTo(20, 22); c.lineTo(12, 22); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(16, 22); c.lineTo(16, 29); c.stroke(); }
  else if (g === 'tele') { c.strokeStyle = col; c.lineWidth = 2.2; [11, 7, 3].forEach((r) => { c.beginPath(); c.arc(16, 16, r, 0, Math.PI * 1.6); c.stroke(); }); }
  else if (g === 'bolt') { c.fillStyle = col; c.beginPath(); c.moveTo(18, 2); c.lineTo(8, 18); c.lineTo(15, 18); c.lineTo(12, 30); c.lineTo(24, 12); c.lineTo(17, 12); c.closePath(); c.fill(); c.stroke(); }
  else if (g === 'wbomb') { ball(16, 18, 9); c.fillStyle = '#9fd3ff'; c.beginPath(); c.moveTo(16, 2); c.quadraticCurveTo(21, 9, 16, 11); c.quadraticCurveTo(11, 9, 16, 2); c.fill(); c.stroke(); }
  else if (g === 'vulkan') {   // Mini-Vulkan: Kegel mit glühendem Krater und Lavaspritzern
    const R2 = (a, b, w2, h2, f) => { c.fillStyle = f; c.fillRect(a, b, w2, h2); };
    R2(4, 24, 24, 3, '#4f3a33'); R2(6, 21, 20, 3, '#5e463d'); R2(8, 18, 16, 3, '#6d5248'); R2(10, 15, 12, 3, '#7a5a50');
    R2(13, 14, 6, 2, '#ffcf4a'); R2(14, 16, 3, 6, col); R2(17, 18, 2, 4, '#ff5a14');
    R2(9, 8, 3, 3, col); R2(20, 6, 3, 3, col); R2(15, 3, 2, 2, '#ffcf4a'); R2(6, 4, 2, 2, '#888'); R2(24, 10, 2, 2, '#888');
  }
  else if (g === 'lavab') { c.fillStyle = '#3a2a26'; c.beginPath(); c.moveTo(7, 20); c.lineTo(10, 10); c.lineTo(19, 7); c.lineTo(26, 13); c.lineTo(25, 23); c.lineTo(15, 27); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(11, 14); c.lineTo(16, 17); c.lineTo(14, 22); c.moveTo(16, 17); c.lineTo(22, 15); c.stroke(); c.fillStyle = '#ffd166'; c.fillRect(15, 16, 2, 2); }
  else if (g === 'rain') { c.fillStyle = '#c9d3e2'; c.beginPath(); c.arc(11, 10, 6, 0, Math.PI * 2); c.arc(19, 9, 7, 0, Math.PI * 2); c.fill(); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); [8, 14, 20, 26].forEach((a) => { c.moveTo(a, 19); c.lineTo(a - 2, 26); }); c.stroke(); }
  else if (g === 'saw') { c.fillStyle = '#c9ccd6'; c.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr = k % 2 ? 8 : 12; c.lineTo(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(16, 16, 3, 0, Math.PI * 2); c.stroke(); }
  else if (g === 'push') { c.strokeStyle = col; c.lineWidth = 2.2; [5, 9, 13].forEach((r) => { c.beginPath(); c.arc(8, 16, r, -0.9, 0.9); c.stroke(); }); ball(7, 16, 3); }
  else if (g === 'snipe') { c.beginPath(); c.arc(16, 16, 10, 0, Math.PI * 2); c.moveTo(16, 2); c.lineTo(16, 30); c.moveTo(2, 16); c.lineTo(30, 16); c.stroke(); c.fillStyle = '#e0483e'; c.beginPath(); c.arc(16, 16, 2.5, 0, Math.PI * 2); c.fill(); }
  else if (g === 'ghost') { c.fillStyle = 'rgba(200,215,240,.95)'; c.beginPath(); c.arc(16, 13, 9, Math.PI, 0); c.lineTo(25, 26); c.lineTo(21, 23); c.lineTo(16, 26); c.lineTo(11, 23); c.lineTo(7, 26); c.closePath(); c.fill(); c.stroke(); c.fillStyle = ink; c.fillRect(12, 11, 2, 3); c.fillRect(18, 11, 2, 3); }
  else if (g === 'ring') { c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(16, 16, 10, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1.4; c.strokeStyle = ink; c.beginPath(); c.arc(16, 16, 12.5, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(16, 16, 7.5, 0, Math.PI * 2); c.stroke(); }
  else if (g === 'ink') { c.fillStyle = col; c.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2, rr = k % 2 ? 7 : 11; c.lineTo(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); }
  else if (g === 'drill') { c.fillStyle = col; c.beginPath(); c.moveTo(10, 4); c.lineTo(22, 4); c.lineTo(16, 29); c.closePath(); c.fill(); c.stroke(); c.beginPath(); for (let k = 0; k < 4; k++) { c.moveTo(11 + k * 1.3, 9 + k * 5); c.lineTo(21 - k * 1.3, 7 + k * 5); } c.stroke(); }
  else if (g === 'comet') { [[10, 10, 4], [20, 14, 5], [14, 22, 3.5]].forEach(([qx, qy, qr]) => { c.strokeStyle = '#ffb02e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(qx - 7, qy - 7); c.lineTo(qx, qy); c.stroke(); c.strokeStyle = ink; c.lineWidth = 1.6; ball(qx, qy, qr); }); }
  else if (g === 'hole') { const gg = c.createRadialGradient(16, 16, 1, 16, 16, 13); gg.addColorStop(0, '#000'); gg.addColorStop(0.6, '#3a2a6b'); gg.addColorStop(1, '#a46bff'); c.fillStyle = gg; c.beginPath(); c.arc(16, 16, 12, 0, Math.PI * 2); c.fill(); c.stroke(); c.strokeStyle = '#d8c4ff'; c.beginPath(); c.arc(16, 16, 8, 0.3, 2.6); c.stroke(); c.beginPath(); c.arc(16, 16, 5, 3.4, 5.6); c.stroke(); }
  else if (g === 'chain') { c.fillStyle = col; c.beginPath(); c.moveTo(9, 4); c.lineTo(5, 14); c.lineTo(9, 14); c.lineTo(6, 22); c.lineTo(13, 11); c.lineTo(9, 11); c.lineTo(12, 4); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(21, 10); c.lineTo(17, 20); c.lineTo(21, 20); c.lineTo(18, 28); c.lineTo(25, 17); c.lineTo(21, 17); c.lineTo(24, 10); c.closePath(); c.fill(); c.stroke(); c.setLineDash([2, 2]); c.beginPath(); c.moveTo(11, 18); c.lineTo(19, 14); c.stroke(); c.setLineDash([]); }
  else if (g === 'dragon') { c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(8, 28); c.quadraticCurveTo(4, 16, 10, 8); c.quadraticCurveTo(11, 16, 14, 14); c.quadraticCurveTo(14, 6, 19, 3); c.quadraticCurveTo(18, 12, 23, 13); c.quadraticCurveTo(28, 20, 24, 28); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(12, 28); c.quadraticCurveTo(11, 20, 16, 17); c.quadraticCurveTo(22, 22, 20, 28); c.closePath(); c.fill(); }
  else if (g === 'rift') { c.fillStyle = '#c9a46a'; c.fillRect(3, 14, 26, 14); c.strokeRect(3, 14, 26, 14); c.fillStyle = '#26262b'; c.beginPath(); c.moveTo(13, 14); c.lineTo(16, 20); c.lineTo(14, 24); c.lineTo(17, 28); c.lineTo(19, 28); c.lineTo(18, 23); c.lineTo(20, 19); c.lineTo(19, 14); c.closePath(); c.fill(); c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); c.moveTo(16, 4); c.lineTo(16, 10); c.moveTo(10, 6); c.lineTo(12, 10); c.moveTo(22, 6); c.lineTo(20, 10); c.stroke(); }
  else if (g === 'swarm') { [[8, 8], [17, 5], [24, 12], [12, 17]].forEach(([qx, qy]) => { c.save(); c.translate(qx, qy); c.rotate(0.6); c.fillStyle = col; c.beginPath(); c.moveTo(0, -5); c.lineTo(2.5, 0); c.lineTo(2.5, 5); c.lineTo(-2.5, 5); c.lineTo(-2.5, 0); c.closePath(); c.fill(); c.lineWidth = 1.1; c.stroke(); c.restore(); }); c.strokeStyle = '#e0483e'; c.beginPath(); c.arc(22, 25, 4, 0, Math.PI * 2); c.stroke(); }
  else if (g === 'orbital') { const gg = c.createLinearGradient(10, 0, 22, 0); gg.addColorStop(0, 'rgba(33,184,201,.2)'); gg.addColorStop(0.5, '#bff4ff'); gg.addColorStop(1, 'rgba(33,184,201,.2)'); c.fillStyle = gg; c.fillRect(10, 2, 12, 24); c.strokeStyle = col; c.strokeRect(10, 2, 12, 24); c.fillStyle = '#ffd166'; c.beginPath(); c.ellipse(16, 27, 11, 3.5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = ink; c.stroke(); }
  else if (g === 'healrain') { c.fillStyle = '#d6f5e1'; c.beginPath(); c.arc(11, 11, 6, 0, Math.PI * 2); c.arc(20, 10, 7, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = col; [[9, 22], [16, 26], [23, 21]].forEach(([qx, qy]) => { c.fillRect(qx - 1.3, qy - 4, 2.6, 8); c.fillRect(qx - 4, qy - 1.3, 8, 2.6); }); }
  else if (g === 'tree') { c.fillStyle = '#a87a4a'; c.fillRect(14, 18, 4, 11); c.strokeRect(14, 18, 4, 11); c.fillStyle = col; c.beginPath(); c.arc(16, 12, 8, 0, Math.PI * 2); c.arc(10, 16, 5, 0, Math.PI * 2); c.arc(22, 16, 5, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = '#ff6b8a'; c.beginPath(); c.arc(13, 11, 1.8, 0, Math.PI * 2); c.arc(19, 14, 1.8, 0, Math.PI * 2); c.fill(); }
  else if (g === 'magnet') { c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(16, 14, 8, Math.PI, 0); c.lineTo(24, 24); c.moveTo(8, 14); c.lineTo(8, 24); c.stroke(); c.strokeStyle = '#c9ccd6'; c.beginPath(); c.moveTo(8, 23); c.lineTo(8, 27); c.moveTo(24, 23); c.lineTo(24, 27); c.stroke(); }
  else if (g === 'cross') { c.fillStyle = col; c.beginPath(); c.roundRect(11, 5, 10, 22, 3); c.fill(); c.stroke(); c.beginPath(); c.roundRect(5, 11, 22, 10, 3); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(14.5, 8, 3, 16); c.fillRect(8, 14.5, 16, 3); }
  else if (g === 'shieldg') { c.fillStyle = col; c.beginPath(); c.moveTo(16, 4); c.lineTo(26, 8); c.quadraticCurveTo(26, 22, 16, 29); c.quadraticCurveTo(6, 22, 6, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = '800 9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('45', 16, 16); }
  else if (g === 'blade') { c.fillStyle = '#e8ebf2'; c.beginPath(); c.moveTo(6, 26); c.lineTo(24, 4); c.lineTo(27, 7); c.lineTo(9, 28); c.closePath(); c.fill(); c.stroke(); c.fillStyle = col; c.fillRect(5, 22, 7, 3); c.strokeRect(5, 22, 7, 3); c.fillStyle = '#5b3a1e'; c.beginPath(); c.moveTo(4, 29); c.lineTo(8, 25); c.stroke(); }
  else if (g === 'dash') { c.strokeStyle = col; c.lineWidth = 2.4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(3 + k * 2, 10 + k * 6); c.lineTo(14 + k * 2, 10 + k * 6); c.stroke(); } c.strokeStyle = ink; c.lineWidth = 1.6; ball(22, 16, 6); }
  else if (g === 'rocket' || g === 'mega') { const z = g === 'mega' ? 1.25 : 1; c.save(); c.translate(16, 16); c.rotate(-0.7); c.scale(z, z); c.fillStyle = col; c.beginPath(); c.moveTo(-9, -4); c.lineTo(5, -4); c.quadraticCurveTo(11, 0, 5, 4); c.lineTo(-9, 4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = ink; c.beginPath(); c.moveTo(-9, -4); c.lineTo(-13, -8); c.lineTo(-7, -4); c.moveTo(-9, 4); c.lineTo(-13, 8); c.lineTo(-7, 4); c.fill(); c.stroke(); c.fillStyle = '#ffcf5a'; c.beginPath(); c.moveTo(-10, -2); c.lineTo(-16, 0); c.lineTo(-10, 2); c.fill(); c.restore(); }
  else if (g === 'rail') { c.fillStyle = col; c.fillRect(3, 14, 22, 4); c.strokeRect(3, 14, 22, 4); c.fillRect(8, 18, 4, 7); c.strokeRect(8, 18, 4, 7); c.beginPath(); c.arc(17, 10, 3.5, 0, Math.PI * 2); c.stroke(); c.strokeStyle = '#e0483e'; c.beginPath(); c.moveTo(25, 16); c.lineTo(31, 16); c.stroke(); }
  else if (g === 'mortar') { c.fillStyle = '#4a4f5a'; c.fillRect(5, 21, 22, 7); c.strokeRect(5, 21, 22, 7); c.save(); c.translate(16, 20); c.rotate(-1.0); c.fillStyle = col; c.fillRect(-2, -4, 15, 8); c.strokeRect(-2, -4, 15, 8); c.restore(); c.fillStyle = '#2a2f3a'; c.beginPath(); c.arc(16, 20, 4.5, 0, Math.PI * 2); c.fill(); }
  else if (g === 'smooth') { c.fillStyle = '#c9a46a'; c.beginPath(); c.moveTo(2, 28); c.lineTo(2, 20); c.lineTo(30, 20); c.lineTo(30, 28); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(2, 18); c.quadraticCurveTo(10, 6, 16, 14); c.quadraticCurveTo(22, 22, 30, 12); c.stroke(); c.setLineDash([]); }
  else if (g === 'fortify') { const cs = ['#8c8880', '#a7a29a', '#96928a']; for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 4; xx++) { c.fillStyle = cs[(xx + yy) % 3]; c.fillRect(3 + xx * 6.5 + (yy % 2) * 3, 10 + yy * 6, 6, 5); c.strokeRect(3 + xx * 6.5 + (yy % 2) * 3, 10 + yy * 6, 6, 5); } }
  else if (g === 'healfar') { c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([2.5, 3]); c.beginPath(); c.moveTo(3, 27); c.quadraticCurveTo(10, 2, 22, 12); c.stroke(); c.setLineDash([]); c.strokeStyle = ink; c.lineWidth = 1.6; c.fillStyle = col; c.beginPath(); c.roundRect(19, 12, 6, 14, 2); c.fill(); c.stroke(); c.beginPath(); c.roundRect(15, 16, 14, 6, 2); c.fill(); c.stroke(); }
  else if (g === 'medpass') { c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([2.5, 3]); c.beginPath(); c.moveTo(4, 24); c.quadraticCurveTo(16, 0, 26, 20); c.stroke(); c.setLineDash([]); c.strokeStyle = ink; c.lineWidth = 1.6; ball(24, 22, 6, col); c.fillStyle = '#fff'; c.fillRect(22.8, 19, 2.4, 6); c.fillRect(21, 20.8, 6, 2.4); }
  else if (g === 'medmortar') { c.fillStyle = '#4a4f5a'; c.fillRect(4, 22, 18, 6); c.strokeRect(4, 22, 18, 6); c.save(); c.translate(13, 21); c.rotate(-1.0); c.fillStyle = '#5b6475'; c.fillRect(-2, -3, 12, 6); c.strokeRect(-2, -3, 12, 6); c.restore(); c.fillStyle = col; for (let k = 0; k < 3; k++) { c.beginPath(); c.roundRect(18 + k * 3, 4 + k * 5, 6, 6, 1.5); c.fill(); c.stroke(); } }
  else if (g === 'shuri') { for (const [x0, y0, r0] of [[11, 20, 7], [23, 11, 5]]) { c.save(); c.translate(x0, y0); c.rotate(0.4); c.fillStyle = col; c.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r0 * 0.38 : r0, a = k * Math.PI / 4; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 1.2, 0, Math.PI * 2); c.fill(); c.restore(); } }
  else if (g === 'cloak') { c.fillStyle = col; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(16, 3); c.quadraticCurveTo(28, 8, 26, 28); c.lineTo(6, 28); c.quadraticCurveTo(4, 8, 16, 3); c.fill(); c.stroke(); c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(12, 15, 2.4, 1.4, 0, 0, Math.PI * 2); c.ellipse(20, 15, 2.4, 1.4, 0, 0, Math.PI * 2); c.fill(); }
  else ball(16, 16, 8);
}
