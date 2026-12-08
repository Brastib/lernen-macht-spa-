// Karten-Editor für die Papierpanzer-Arena: Bodenlinie mit Stift oder Finger malen, Hügel/Gräben formen,
// Thema, Wasser/Lava und Wetter wählen, speichern. Höhen im 1200×696-Raum, alle 4 px ein Wert (MYMAP_N = 301).
import { h, icon, toast, confirmSheet } from './ui.js';
import { isDark, inkOf } from './sketch.js';
import { MAP, MAP_THEMES, LIQUIDS, WEATHER, MYMAP_N, MAP_WIDE, flatHeights, loadMyMaps, saveMyMaps, shapeTerrain } from './tankdata.js';

const SPAWN_MAX = 8, MW = 1200, MH = 696, STEP = MW / (MYMAP_N - 1), YMIN = 110, YMAX = 672;
const TOOLS = [
  { id: 'pen', name: 'Stift', ic: 'pen', d: 'Erde frei hinmalen: Hügel, Brücken, schwebende Inseln' },
  { id: 'eraser', name: 'Radierer', ic: 'eraser', d: 'Erde wegradieren: Löcher, Höhlen, Tunnel, Überhänge' },
  { id: 'draw', name: 'Linie', ic: 'marker', d: 'Bodenlinie direkt malen' },
  { id: 'raise', name: 'Hügel', ic: 'up', d: 'Boden anheben' },
  { id: 'dig', name: 'Graben', ic: 'down', d: 'Boden absenken' },
  { id: 'smooth', name: 'Glätten', ic: 'wind', d: 'Kanten weicher machen' },
  { id: 'wpool', name: 'Wasser', ic: 'drop', d: 'Wasser hinmalen: liegt beim Start da und fließt dann' },
  { id: 'lpool', name: 'Lava', ic: 'lava', d: 'Lava hinmalen: liegt beim Start da und fließt langsam' },
  { id: 'wsrc', name: 'Wasserquelle', ic: 'bucket', d: 'Antippen: hier sprudelt endlos Wasser, nochmal antippen: entfernen' },
  { id: 'lsrc', name: 'Lavaquelle', ic: 'bomb', d: 'Antippen: hier quillt endlos Lava, nochmal antippen: entfernen' },
  { id: 'spawn', name: 'Startplatz', ic: 'tank', d: 'Antippen: Startplatz für einen Panzer setzen, nochmal antippen: entfernen (bis 8)' },
  { id: 'boss', name: 'Boss', ic: 'star', d: 'Antippen: hier startet der Riesenpanzer im Bosskampf', boss: true },
];
// breiteres Gelände anhängen: gespiegelt weiterlaufen lassen, damit es natürlich aussieht
function widen(h, n) { const L = h.length, out = h.slice(0, n); for (let k = L; k < n; k++) { const p = 2 * (L - 1), m = k % p; out.push(h[m < L ? m : p - m]); } return out; }

// Gibt die id der gespeicherten Karte zurück, oder null bei Abbruch
export function editMap(fx, data) {
  return new Promise((resolve) => {
    const all = loadMyMaps();
    const d = data ? JSON.parse(JSON.stringify(data)) : { id: null, name: `Meine Karte ${all.length + 1}`, theme: 'meadow', liquid: 'none', weather: 'clear', h: flatHeights() };
    if (!Array.isArray(d.spawns)) d.spawns = []; if (!Array.isArray(d.src)) d.src = []; if (!Array.isArray(d.pools)) d.pools = []; if (!Array.isArray(d.strokes)) d.strokes = [];
    let wide = (d.h.length - 1) / (MYMAP_N - 1), MWW = MW * wide, HN = d.h.length;
    let tool = 'pen', size = 40, undo = [], dirty = false, last = null, down = false;
    const dark = isDark(), ink = inkOf(dark);

    const cv = h('canvas.tkedcv', { width: MW, height: MH, 'aria-label': 'Karte malen' });
    const x = cv.getContext('2d');
    const nameIn = h('input.tkedname', { type: 'text', maxlength: 24, value: d.name, 'aria-label': 'Name der Karte', on: { input: () => { d.name = nameIn.value; dirty = true; } } });
    const back = h('button.tkedbtn', { 'aria-label': 'Zurück', title: 'Zurück', on: { click: () => leave() } }, icon('left'));
    const save = h('button.tkedsave', { on: { click: () => doSave() } }, icon('check'), h('span', { text: 'Speichern' }));
    const toolSeg = h('div.gseg.tkedtools');
    const sizeIn = h('input.tkrange', { type: 'range', min: 20, max: 160, step: 5, value: size, 'aria-label': 'Pinselgröße', on: { input: () => { size = +sizeIn.value; } } });
    const sizeBox = h('label.tkedsize', null, h('small', { text: 'Pinsel' }), sizeIn);
    const undoB = h('button.tkedbtn', { 'aria-label': 'Rückgängig', title: 'Rückgängig', on: { click: () => { if (!undo.length) return; const u = undo.pop(); d.h = u.h; d.spawns = u.sp; d.src = JSON.parse(u.src || '[]'); d.pools = JSON.parse(u.pools || '[]'); d.strokes = JSON.parse(u.strokes || '[]'); d.bossX = u.bx; dirty = true; setWide(); draw(); syncUndo(); } } }, icon('undo'));
    const clearB = h('button.tkedbtn', { 'aria-label': 'Neu anfangen', title: 'Neu anfangen', on: { click: () => { pushUndo(); d.h = widen(flatHeights(), HN); d.spawns = []; d.src = []; d.pools = []; d.strokes = []; d.bossX = null; dirty = true; draw(); } } }, icon('trash'));
    const chipRow = (list, key, label) => h('div.tkedopt', null, h('small', { text: label }), h('div.tkchips', null, ...list.map((o) => {
      const b = h('button.tkchip' + (d[key] === o.id ? '.on' : ''), { on: { click: () => { d[key] = o.id; dirty = true; b.parentNode.querySelectorAll('.tkchip').forEach((q) => q.classList.toggle('on', q === b)); draw(); } } }, h('b', { text: o.name }));
      return b;
    })));
    const wideRow = h('div.tkedopt', null, h('small', { text: 'Breite (übergroß für den Bosskampf)' }), h('div.tkchips.tkwide'));
    function syncWide() { wideRow.lastChild.replaceChildren(...MAP_WIDE.map((v) => h('button.tkchip' + (v === wide ? '.on' : ''), { on: { click: () => changeWide(v) } }, h('b', { text: v === 1 ? 'Normal' : `${v}×` })))); }
    async function changeWide(v) {
      if (v === wide) return;
      if (v < wide && !(await confirmSheet('Karte schmaler machen?', 'Der rechte Teil der Karte wird abgeschnitten.', 'Schmaler'))) return;
      pushUndo(); const n = (MYMAP_N - 1) * v + 1;
      d.h = widen(d.h, n); d.spawns = d.spawns.filter((sx) => sx < MW * v - 30); if (d.bossX != null && d.bossX > MW * v - 30) d.bossX = null;
      dirty = true; setWide(); draw(); cvWrap.scrollLeft = v > 1 ? cvWrap.scrollWidth : 0;
    }
    const bossRow = h('div.tkedopt', null, h('small', { text: 'Für den Bosskampf' }), h('div.tkchips'));
    function syncBoss() { bossRow.lastChild.replaceChildren(...[[false, 'Normale Karte'], [true, 'Bosskarte']].map(([v, l]) => h('button.tkchip' + (!!d.boss === v ? '.on' : ''), { on: { click: () => { d.boss = v; dirty = true; if (!v && tool === 'boss') tool = 'draw'; syncBoss(); syncTools(); draw(); } } }, h('b', { text: l })))); }
    const opts = h('div.tkedopts', null,
      bossRow, wideRow,
      chipRow(MAP_THEMES, 'theme', 'Aussehen'),
      chipRow(LIQUIDS, 'liquid', 'Unten'),
      chipRow(WEATHER.filter((w) => w.id !== 'map' && w.id !== 'mixed'), 'weather', 'Wetter auf dieser Karte'));
    function syncTools() { toolSeg.replaceChildren(...TOOLS.filter((t) => !t.boss || d.boss).map((t) => h('button' + (t.id === tool ? '.on' : ''), { title: t.d, on: { click: () => { tool = t.id; syncTools(); } } }, icon(t.ic), h('span', { text: t.name })))); sizeBox.classList.toggle('off', ['draw', 'spawn', 'boss', 'wsrc', 'lsrc'].includes(tool)); cv.style.cursor = tool === 'eraser' ? 'cell' : 'crosshair'; }
    function syncUndo() { undoB.disabled = !undo.length; }
    syncTools(); syncUndo(); syncBoss();

    const cvWrap = h('div.tkedcvwrap', null, cv);
    // Übersicht der ganzen Karte: antippen oder ziehen springt dorthin
    const ov = h('canvas.tkedov', { width: 1200, height: 70, 'aria-label': 'Übersicht' }), ox = ov.getContext('2d');
    const ovGo = (e) => { const r = ov.getBoundingClientRect(), f = (e.clientX - r.left) / r.width; cvWrap.scrollLeft = f * cvWrap.scrollWidth - cvWrap.clientWidth / 2; };
    let ovDown = false;
    ov.addEventListener('pointerdown', (e) => { e.preventDefault(); ovDown = true; ov.setPointerCapture(e.pointerId); ovGo(e); });
    ov.addEventListener('pointermove', (e) => { if (ovDown) ovGo(e); });
    ov.addEventListener('pointerup', () => { ovDown = false; }); ov.addEventListener('pointercancel', () => { ovDown = false; });
    cvWrap.addEventListener('scroll', () => drawOv());
    function setWide() { HN = d.h.length; wide = (HN - 1) / (MYMAP_N - 1); MWW = MW * wide; cv.width = MWW; cv.style.width = wide > 1 ? `calc(min(100%, ${(64 * MW / MH).toFixed(2)}vh) * ${wide})` : ""; cv.style.aspectRatio = `${MWW} / ${MH}`; cvWrap.classList.toggle('wide', wide > 1); ov.style.display = wide > 1 ? '' : 'none'; syncWide(); }
    const wrap = h('div.tked', null,
      h('div.tkedbar', null, back, nameIn, save),
      h('div.tkedrow', null, toolSeg, sizeBox, h('div.tkedgap'), undoB, clearB),
      cvWrap, ov,
      h('p.tkedtip', { text: 'Mit Stift oder Finger von links nach rechts die Bodenlinie malen. Hügel und Graben formen den Boden, Glätten macht ihn weicher. Mit „Startplatz“ legst du fest, wo die Panzer anfangen (ohne Startplätze verteilt das Spiel sie selbst). Breite Karten: Mit der Übersicht unter dem Bild springst du nach links oder rechts. Bei einer Bosskarte setzt du mit „Boss“, wo der Riesenpanzer startet.' }),
      opts);
    fx.stage.replaceChildren(wrap);

    function pushUndo() { undo.push({ h: d.h.slice(), sp: d.spawns.slice(), bx: d.bossX, src: JSON.stringify(d.src), pools: JSON.stringify(d.pools), strokes: JSON.stringify(d.strokes) }); if (undo.length > 30) undo.shift(); syncUndo(); }
    const toMap = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * MWW, (e.clientY - r.top) / r.height * MH]; };
    const clampY = (y) => Math.max(YMIN, Math.min(YMAX, y));
    function apply(px, py) {
      if (tool === 'pen' || tool === 'eraser') {   // Stift/Radierer: runde Kleckse entlang des Strichs
        const r = Math.max(6, size * 0.5), op = tool === 'pen' ? 'add' : 'cut', lp = last;
        const n = lp ? Math.max(1, Math.ceil(Math.hypot(px - lp[0], py - lp[1]) / (r * 0.35))) : 1;
        for (let k = 1; k <= n; k++) { const qx = lp ? lp[0] + (px - lp[0]) * k / n : px, qy = lp ? lp[1] + (py - lp[1]) * k / n : py; if (d.strokes.length < 1500) d.strokes.push({ op, x: Math.round(qx), y: Math.round(qy), r: Math.round(r) }); else if (!apply.full) { apply.full = 1; toast('Die Karte ist voll gemalt – Rückgängig oder Neu anfangen'); } }
        last = [px, py]; dirty = true; return;
      }
      if (tool === 'wpool' || tool === 'lpool') {   // Wasser/Lava-Kleckse: alle paar Pixel ein Kreis
        const k = tool === 'wpool' ? 'water' : 'lava', r = Math.max(10, Math.min(70, size * 0.6)), lp = d.pools[d.pools.length - 1];
        if (!lp || !last || Math.hypot(lp.x - px, lp.y - py) > r * 0.45) { if (d.pools.length < 260) d.pools.push({ x: Math.round(px), y: Math.round(py), r: Math.round(r), k }); else if (!apply.warned) { apply.warned = 1; toast('Genug Wasser/Lava gemalt'); } }
        last = [px, py]; dirty = true; return;
      }
      if (tool === 'draw') {
        const [lx, ly] = last || [px, py];
        const a = Math.round(Math.min(lx, px) / STEP), b = Math.round(Math.max(lx, px) / STEP);
        for (let k = Math.max(0, a); k <= Math.min(HN - 1, b); k++) { const t = b === a ? 1 : (k * STEP - lx) / (px - lx || 1); d.h[k] = clampY(px === lx ? py : ly + (py - ly) * Math.max(0, Math.min(1, t))); }
      } else {
        const r = size / STEP, c = px / STEP;
        const src = tool === 'smooth' ? d.h.slice() : null;
        for (let k = Math.max(0, Math.floor(c - r)); k <= Math.min(HN - 1, Math.ceil(c + r)); k++) {
          const f = Math.max(0, 1 - Math.abs(k - c) / r) ** 2;
          if (tool === 'raise') d.h[k] = clampY(d.h[k] - 7 * f);
          else if (tool === 'dig') d.h[k] = clampY(d.h[k] + 7 * f);
          else { const n = (src[Math.max(0, k - 2)] + src[Math.max(0, k - 1)] + src[k] + src[Math.min(HN - 1, k + 1)] + src[Math.min(HN - 1, k + 2)]) / 5; d.h[k] = d.h[k] + (n - d.h[k]) * 0.5 * f; }
        }
      }
      last = [px, py]; dirty = true;
    }
    function toggleSrc(px, py) {
      pushUndo(); const k = tool === 'wsrc' ? 'water' : 'lava', i = d.src.findIndex((q) => Math.hypot(q.x - px, q.y - py) < 30);
      if (i >= 0) d.src.splice(i, 1); else if (d.src.length >= 8) toast('Höchstens 8 Quellen'); else d.src.push({ x: Math.round(px), y: Math.round(py), k });
      dirty = true; draw();
    }
    function toggleSpawn(px) {
      pushUndo();
      const k = d.spawns.findIndex((sx) => Math.abs(sx - px) < 30);
      if (k >= 0) d.spawns.splice(k, 1);
      else if (d.spawns.length >= SPAWN_MAX) toast(`Höchstens ${SPAWN_MAX} Startplätze`);
      else if (d.spawns.some((sx) => Math.abs(sx - px) < 60)) toast('Zu nah an einem anderen Startplatz');
      else d.spawns.push(Math.round(Math.max(30, Math.min(MWW - 30, px))));
      d.spawns.sort((a, b) => a - b); dirty = true; draw();
    }
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (tool === 'spawn') { toggleSpawn(toMap(e)[0]); return; } if (tool === 'wsrc' || tool === 'lsrc') { toggleSrc(...toMap(e)); return; } if (tool === 'boss') { pushUndo(); d.bossX = Math.round(Math.max(70, Math.min(MWW - 70, toMap(e)[0]))); dirty = true; draw(); return; } cv.setPointerCapture(e.pointerId); down = true; pushUndo(); last = null; const p = toMap(e); apply(...p); draw(p); });
    cv.addEventListener('pointermove', (e) => { const p = toMap(e); if (down) { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of evs.length ? evs : [e]) apply(...toMap(q)); } draw(p); });
    const up = () => { down = false; last = null; draw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!down) draw(); });

    function draw(cursor) {
      const m = MAP[d.theme] || MAP.meadow, liq = LIQUIDS.find((l) => l.id === d.liquid) || LIQUIDS[0];
      const sk = dark || m.night ? m.skyD : m.sky, gr = x.createLinearGradient(0, 0, 0, MH);
      gr.addColorStop(0, sk[0]); gr.addColorStop(1, sk[1]); x.fillStyle = gr; x.fillRect(0, 0, MWW, MH);
      x.strokeStyle = dark || m.night ? 'rgba(255,255,255,.06)' : 'rgba(60,100,170,.1)'; x.lineWidth = 1; x.beginPath();
      for (let gx = 0; gx <= MWW; gx += 30) { x.moveTo(gx, 0); x.lineTo(gx, MH); } for (let gy = 0; gy <= MH; gy += 30) { x.moveTo(0, gy); x.lineTo(MWW, gy); } x.stroke();
      // Boden im Pixel-Look wie im Spiel (Höhenlinie + gemalte Erde + Radierer)
      const lineAt = (ex) => { const f = ex / STEP, a = Math.max(0, Math.min(HN - 1, Math.floor(f))), b = Math.min(HN - 1, a + 1); return d.h[a] + (d.h[b] - d.h[a]) * (f - a); };
      sh = shapeTerrain(lineAt, MWW, d.strokes); drawPixels(m);
      x.lineJoin = 'round'; x.lineCap = 'round';
      if (liq.water || liq.lava) { const ly = MH * (liq.water || liq.lava); x.fillStyle = liq.lava ? 'rgba(255,90,20,.8)' : 'rgba(70,150,235,.55)'; x.fillRect(0, ly, MWW, MH - ly); x.strokeStyle = liq.lava ? '#ffb02e' : '#2f7fd6'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, ly); x.lineTo(MWW, ly); x.stroke(); }
      // gemaltes Wasser / Lava und Quellen
      for (const q of d.pools) { x.fillStyle = q.k === 'lava' ? 'rgba(255,100,30,.75)' : 'rgba(70,150,235,.6)'; x.beginPath(); x.arc(q.x, q.y, q.r, 0, Math.PI * 2); x.fill(); }
      for (const q of d.src) { const lv = q.k === 'lava'; x.save(); x.translate(q.x, q.y); x.fillStyle = lv ? '#ff6a1a' : '#2f8de0'; x.strokeStyle = ink; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -22); x.bezierCurveTo(12, -6, 12, 10, 0, 10); x.bezierCurveTo(-12, 10, -12, -6, 0, -22); x.fill(); x.stroke();
        x.fillStyle = '#fff'; x.font = '800 11px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('∞', 0, 0); x.restore(); }
      // Größenvergleich: ein Panzer ist so breit
      x.globalAlpha = 0.55; x.fillStyle = ink; x.font = '600 20px system-ui'; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText('Panzer-Größe', 18, 16);
      x.beginPath(); x.roundRect(18, 46, 50, 14, 4); x.arc(43, 46, 11, Math.PI, 0); x.fill(); x.lineWidth = 5; x.strokeStyle = ink; x.beginPath(); x.moveTo(43, 38); x.lineTo(66, 24); x.stroke(); x.globalAlpha = 1;
      // Startplätze
      const hAt = (px) => sh.g[Math.max(0, Math.min(MWW - 1, Math.round(px)))];
      d.spawns.forEach((sx, k) => {
        const gy = hAt(sx); x.save(); x.translate(sx, gy);
        x.fillStyle = '#4f7cff'; x.strokeStyle = ink; x.lineWidth = 2.5; x.beginPath(); x.roundRect(-22, -14, 44, 12, 4); x.fill(); x.stroke(); x.beginPath(); x.arc(0, -14, 10, Math.PI, 0); x.fill(); x.stroke();
        x.beginPath(); x.moveTo(0, -24); x.lineTo(0, -64); x.stroke(); x.fillStyle = '#e0483e'; x.beginPath(); x.moveTo(0, -64); x.lineTo(26, -56); x.lineTo(0, -48); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = '#fff'; x.font = '800 13px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(k + 1), 9, -56);
        x.restore();
      });
      // Boss-Startplatz
      if (d.boss && d.bossX != null) { const gy = hAt(d.bossX); x.save(); x.translate(d.bossX, gy); x.scale(1.7, 1.7);
        x.fillStyle = '#e0a106'; x.strokeStyle = ink; x.lineWidth = 2.5; x.beginPath(); x.roundRect(-24, -15, 48, 13, 4); x.fill(); x.stroke(); x.beginPath(); x.arc(0, -15, 11, Math.PI, 0); x.fill(); x.stroke();
        x.fillStyle = '#ffd84d'; x.beginPath(); x.moveTo(-10, -26); x.lineTo(-12, -38); x.lineTo(-5, -32); x.lineTo(0, -41); x.lineTo(5, -32); x.lineTo(12, -38); x.lineTo(10, -26); x.closePath(); x.fill(); x.stroke();
        x.fillStyle = ink; x.font = '800 11px system-ui'; x.textAlign = 'center'; x.textBaseline = 'bottom'; x.fillText('BOSS', 0, -44); x.restore(); }
      // Pinsel
      drawOv();
      if (cursor && !['draw', 'spawn', 'boss', 'wsrc', 'lsrc'].includes(tool)) { x.strokeStyle = tool === 'dig' || tool === 'lpool' || tool === 'eraser' ? '#e0483e' : tool === 'raise' || tool === 'pen' ? '#2f9e5b' : '#4f7cff'; x.lineWidth = 3; x.setLineDash([8, 8]); x.beginPath(); x.arc(cursor[0], cursor[1], tool === 'pen' || tool === 'eraser' ? Math.max(6, size * 0.5) : size, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
    }
    let sh = null, pcv = null;
    const hex = (c) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    function drawPixels(m) {
      const GC = 3, PW = Math.ceil(MWW / GC), PH = Math.ceil(MH / GC);
      if (!pcv || pcv.width !== PW) { pcv = document.createElement('canvas'); pcv.width = PW; pcv.height = PH; }
      const c = pcv.getContext('2d'), img = c.createImageData(PW, PH), u = new Uint32Array(img.data.buffer);
      const s0 = hex(m.soil[0]), s1 = hex(m.soil[1]), tp = hex(m.top), tpD = tp.map((v) => v * 0.8), mix = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
      const put = (o, rgb, j) => { const v = 1 + ((j & 3) - 1.5) * 0.04; u[o] = 0xff000000 | (Math.min(255, rgb[2] * v) << 16) | (Math.min(255, rgb[1] * v) << 8) | Math.min(255, rgb[0] * v); };
      for (let px = 0; px < PW; px++) {
        const k = Math.min(MWW - 1, Math.round(px * GC + 1.5)), g = sh.g[k], cv = sh.cb[k] > sh.ct[k] + 1;
        for (let py = 0; py < PH; py++) {
          const y = py * GC + 1.5; if (y < g) continue; if (cv && y > sh.ct[k] && y < sh.cb[k]) { if (!sh.af[k]) put(py * PW + px, mix(s1, [20, 16, 14], 0.62), 0); continue; }   // Höhle dunkel, unter schwebender Erde Himmel
          const j = Math.imul(px, 374761393) ^ Math.imul(py, 668265263), dTop = y - g, dCave = cv && y >= sh.cb[k] ? y - sh.cb[k] : 99;
          const col = dTop < 7 || dCave < 5 ? (dTop < 4 || dCave < 3 ? tp : tpD) : mix(s0, s1, Math.min(1, (y - g) / 260));
          put(py * PW + px, col, j >>> 3);
        }
      }
      c.putImageData(img, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(pcv, 0, 0, PW * GC, PH * GC); x.imageSmoothingEnabled = true;
    }
    function drawOv() {
      if (wide <= 1) return; const W0 = ov.width, H0 = ov.height, m = MAP[d.theme] || MAP.meadow;
      ox.clearRect(0, 0, W0, H0); ox.fillStyle = dark || m.night ? m.skyD[1] : m.sky[1]; ox.fillRect(0, 0, W0, H0);
      ox.beginPath(); ox.moveTo(0, H0); if (sh) for (let k = 0; k <= W0; k += 2) ox.lineTo(k, sh.g[Math.min(MWW - 1, Math.round(k / W0 * MWW))] / MH * H0); else d.h.forEach((y, k) => ox.lineTo(k / (HN - 1) * W0, y / MH * H0)); ox.lineTo(W0, H0); ox.closePath(); ox.fillStyle = m.soil[0]; ox.fill(); ox.strokeStyle = ink; ox.lineWidth = 1.5; ox.stroke();
      ox.fillStyle = '#4f7cff'; d.spawns.forEach((sx) => { ox.beginPath(); ox.arc(sx / MWW * W0, 10, 5, 0, Math.PI * 2); ox.fill(); });
      if (d.boss && d.bossX != null) { ox.fillStyle = '#e0a106'; ox.beginPath(); ox.arc(d.bossX / MWW * W0, 10, 8, 0, Math.PI * 2); ox.fill(); ox.stroke(); }
      const sw = cvWrap.scrollWidth || 1, a = cvWrap.scrollLeft / sw * W0, b = (cvWrap.scrollLeft + cvWrap.clientWidth) / sw * W0;
      ox.strokeStyle = '#4f7cff'; ox.lineWidth = 4; ox.strokeRect(a + 2, 2, Math.max(8, b - a - 4), H0 - 4);
    }
    setWide(); draw();

    function doSave() {
      d.name = (nameIn.value || '').trim() || 'Eigene Karte';
      const list = loadMyMaps();
      if (!d.id) { d.id = 'my_' + Date.now().toString(36); list.push(d); } else { const i = list.findIndex((m) => m.id === d.id); if (i >= 0) list[i] = d; else list.push(d); }
      d.h = d.h.map((v) => Math.round(v * 10) / 10);
      saveMyMaps(list); dirty = false; toast(`„${d.name}“ gespeichert`); resolve(d.id);
    }
    async function leave() {
      if (dirty && !(await confirmSheet('Ohne Speichern zurück?', 'Deine Änderungen an der Karte gehen verloren.', 'Verwerfen'))) return;
      resolve(null);
    }
    fx.signal.addEventListener('abort', () => resolve(null));
  });
}
