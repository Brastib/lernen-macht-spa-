// Karten-Editor für die Papierpanzer-Arena: Bodenlinie mit Stift oder Finger malen, Hügel/Gräben formen,
// Thema, Wasser/Lava und Wetter wählen, speichern. Höhen im 1200×696-Raum, alle 4 px ein Wert (MYMAP_N = 301).
import { h, icon, toast, confirmSheet } from './ui.js';
import { isDark, inkOf } from './sketch.js';
import { MAP, MAP_THEMES, LIQUIDS, WEATHER, MYMAP_N, MAP_WIDE, flatHeights, loadMyMaps, saveMyMaps, EGC, EGH, gridEncode, gridDecode, gridFromOld, gridSky } from './tankdata.js';
import { moodOf, makeSky, drawMountains } from './tankfx.js';

const SPAWN_MAX = 8, MW = 1200, MH = 696, STEP = MW / (MYMAP_N - 1), YMIN = 110, YMAX = 672;
const TOOLS = [
  { id: 'pen', cat: 'land', name: 'Erde', ic: 'pen', d: 'Erde frei hinmalen: Hügel, Brücken, schwebende Inseln, Türme' },
  { id: 'eraser', cat: 'land', name: 'Radierer', ic: 'eraser', d: 'Erde wegradieren: Löcher, Höhlen, Tunnel, Überhänge' },
  { id: 'flat', cat: 'land', name: 'Ebene', ic: 'wall', d: 'Boden auf die Höhe ziehen, wo du ansetzt: Plattformen und flache Startplätze' },
  { id: 'raise', cat: 'land', name: 'Hügel', ic: 'up', d: 'Boden sanft anheben' },
  { id: 'dig', cat: 'land', name: 'Graben', ic: 'down', d: 'Boden sanft absenken' },
  { id: 'smooth', cat: 'land', name: 'Glätten', ic: 'wind', d: 'Kanten weicher machen' },
  { id: 'draw', cat: 'land', name: 'Linie', ic: 'marker', d: 'Bodenlinie direkt von links nach rechts malen' },
  { id: 'wpool', cat: 'liq', name: 'Wasser', ic: 'drop', d: 'Wasser hinmalen: liegt beim Start da und fließt dann' },
  { id: 'lpool', cat: 'liq', name: 'Lava', ic: 'lava', d: 'Lava hinmalen: liegt beim Start da und fließt langsam' },
  { id: 'wsrc', cat: 'liq', name: 'Wasserquelle', ic: 'bucket', d: 'Antippen: neue Quelle. Vorhandene Quelle antippen: auswählen und Stärke/Menge ändern' },
  { id: 'lsrc', cat: 'liq', name: 'Lavaquelle', ic: 'bomb', d: 'Antippen: neue Quelle. Vorhandene Quelle antippen: auswählen und Stärke/Menge ändern' },
  { id: 'unliq', cat: 'liq', name: 'Wegwischen', ic: 'trash', d: 'Gemaltes Wasser, Lava und Quellen unter dem Pinsel entfernen' },
  { id: 'spawn', cat: 'game', name: 'Startplatz', ic: 'tank', d: 'Antippen: Startplatz für einen Panzer setzen, nochmal antippen: entfernen (bis 8)' },
  { id: 'boss', cat: 'game', name: 'Boss', ic: 'star', d: 'Antippen: hier startet der Riesenpanzer im Bosskampf', boss: true },
];
const CATS = [{ id: 'land', name: 'Gelände', ic: 'pen' }, { id: 'liq', name: 'Wasser & Lava', ic: 'drop' }, { id: 'game', name: 'Spiel', ic: 'tank' }];
const NOBRUSH = ['draw', 'spawn', 'boss', 'wsrc', 'lsrc'];
const SRC_PW = [[25, 'Tröpfeln'], [50, 'Langsam'], [100, 'Normal'], [200, 'Stark']], SRC_AMTS = [['inf', 'Unendlich'], ['s', 'Wenig'], ['m', 'Mittel'], ['l', 'Viel']];
// breiteres Gelände anhängen: gespiegelt weiterlaufen lassen, damit es natürlich aussieht
function widen(h, n) { const L = h.length, out = h.slice(0, n); for (let k = L; k < n; k++) { const p = 2 * (L - 1), m = k % p; out.push(h[m < L ? m : p - m]); } return out; }

// Gibt die id der gespeicherten Karte zurück, oder null bei Abbruch
export function editMap(fx, data) {
  return new Promise((resolve) => {
    const all = loadMyMaps();
    const d = data ? JSON.parse(JSON.stringify(data)) : { id: null, name: `Meine Karte ${all.length + 1}`, theme: 'meadow', liquid: 'none', weather: 'clear', h: flatHeights() };
    if (!Array.isArray(d.spawns)) d.spawns = []; if (!Array.isArray(d.src)) d.src = []; if (!Array.isArray(d.pools)) d.pools = []; if (!Array.isArray(d.strokes)) d.strokes = [];
    let wide = (d.h.length - 1) / (MYMAP_N - 1), MWW = MW * wide, HN = d.h.length;
    // Karte als Pixel-Raster (0 Luft, 1 Erde, 2 Wasser, 3 Lava): beliebig viel malen, radieren, Höhlen, Inseln
    let GWc, eg; { if (d.grid && d.gw) { GWc = d.gw; eg = gridDecode(d.grid, GWc); } else { const r = gridFromOld(d); GWc = r.W; eg = r.g; } d.strokes = []; d.pools = []; }
    let tool = 'pen', cat = 'land', size = 40, undo = [], redo = [], dirty = false, last = null, down = false, sq = false, sym = false, grid = false, flatY = 0, selSrc = null, srcPw = 100, srcAmt = 'inf';
    const placed = [null, null];
    const dark = isDark(), ink = inkOf(dark);

    const cv = h('canvas.tkedcv', { width: MW, height: MH, 'aria-label': 'Karte malen' });
    const x = cv.getContext('2d');
    const nameIn = h('input.tkedname', { type: 'text', maxlength: 24, value: d.name, 'aria-label': 'Name der Karte', on: { input: () => { d.name = nameIn.value; dirty = true; } } });
    const back = h('button.tkedbtn', { 'aria-label': 'Zurück', title: 'Zurück', on: { click: () => leave() } }, icon('left'));
    const save = h('button.tkedsave', { on: { click: () => doSave() } }, icon('check'), h('span', { text: 'Speichern' }));
    const toolSeg = h('div.gseg.tkedtools');
    const sizeIn = h('input.tkrange', { type: 'range', min: 10, max: 240, step: 5, value: size, 'aria-label': 'Pinselgröße', on: { input: () => { size = +sizeIn.value; sizeLbl.textContent = `Pinsel ${size}`; } } });
    const sizeLbl = h('small', { text: `Pinsel ${size}` });
    const sizeBox = h('label.tkedsize', null, sizeLbl, sizeIn);
    const tog = (label, get, set, title) => { const b = h('button.tkedtog', { title, on: { click: () => { set(!get()); b.classList.toggle('on', get()); draw(); } } }, h('span', { text: label })); b.classList.toggle('on', get()); return b; };
    const shapeB = tog('Eckig', () => sq, (v) => { sq = v; }, 'Pinsel eckig statt rund (gerade Wände, Blöcke, Treppen)');
    const symB = tog('Spiegeln', () => sym, (v) => { sym = v; }, 'Alles, was du malst, passiert auch gespiegelt auf der anderen Seite (faire Karten)');
    const gridB = tog('Raster', () => grid, (v) => { grid = v; }, 'Hilfsraster und Panzer-Größe anzeigen');
    const redoB = h('button.tkedbtn', { 'aria-label': 'Wiederholen', title: 'Wiederholen', on: { click: () => { if (!redo.length) return; undo.push(snap()); restore(redo.pop()); syncUndo(); } } }, icon('redo'));
    const catSeg = h('div.gseg.tkedcats');
    const srcRow = h('div.tkedsrc');
    const tipP = h('p.tkedtip');
    const undoB = h('button.tkedbtn', { 'aria-label': 'Rückgängig', title: 'Rückgängig', on: { click: () => { if (!undo.length) return; redo.push(snap()); restore(undo.pop()); syncUndo(); } } }, icon('undo'));
    const clearB = h('button.tkedbtn', { 'aria-label': 'Neu anfangen', title: 'Neu anfangen', on: { click: () => { pushUndo(); d.h = widen(flatHeights(), HN); const r = gridFromOld({ h: d.h }); eg = r.g; GWc = r.W; d.spawns = []; d.src = []; d.bossX = null; dirty = true; draw(); } } }, icon('trash'));
    const chipRow = (list, key, label) => h('div.tkedopt', null, h('small', { text: label }), h('div.tkchips', null, ...list.map((o) => {
      const mm = key === 'theme' ? MAP[o.id] : null;
      const b = h('button.tkchip' + (d[key] === o.id ? '.on' : ''), { on: { click: () => { d[key] = o.id; dirty = true; b.parentNode.querySelectorAll('.tkchip').forEach((q) => q.classList.toggle('on', q === b)); draw(); } } }, mm ? h('i.tkswatch', { style: `background:linear-gradient(${mm.sky[0]} 0 45%, ${mm.top} 45% 58%, ${mm.soil[0]} 58%)` }) : null, h('b', { text: o.name }));
      return b;
    })));
    const wideRow = h('div.tkedopt', null, h('small', { text: 'Breite (übergroß für den Bosskampf)' }), h('div.tkchips.tkwide'));
    function syncWide() { wideRow.lastChild.replaceChildren(...MAP_WIDE.map((v) => h('button.tkchip' + (v === wide ? '.on' : ''), { on: { click: () => changeWide(v) } }, h('b', { text: v === 1 ? 'Normal' : `${v}×` })))); }
    async function changeWide(v) {
      if (v === wide) return;
      if (v < wide && !(await confirmSheet('Karte schmaler machen?', 'Der rechte Teil der Karte wird abgeschnitten.', 'Schmaler'))) return;
      pushUndo(); const n = (MYMAP_N - 1) * v + 1;
      d.h = widen(d.h, n);
      { const W2 = Math.ceil(Math.round(1200 * v) / EGC), g2 = new Uint8Array(W2 * EGH), P = 2 * (GWc - 1); for (let c = 0; c < W2; c++) { const m = c < GWc ? c : (c % P < GWc ? c % P : P - (c % P)); for (let y = 0; y < EGH; y++) g2[y * W2 + c] = eg[y * GWc + m]; } eg = g2; GWc = W2; }
      d.spawns = d.spawns.filter((sx) => sx < MW * v - 30); if (d.bossX != null && d.bossX > MW * v - 30) d.bossX = null;
      dirty = true; setWide(); draw(); cvWrap.scrollLeft = v > 1 ? cvWrap.scrollWidth : 0;
    }
    const bossRow = h('div.tkedopt', null, h('small', { text: 'Für den Bosskampf' }), h('div.tkchips'));
    function syncBoss() { bossRow.lastChild.replaceChildren(...[[false, 'Normale Karte'], [true, 'Bosskarte']].map(([v, l]) => h('button.tkchip' + (!!d.boss === v ? '.on' : ''), { on: { click: () => { d.boss = v; dirty = true; if (!v && tool === 'boss') tool = 'draw'; syncBoss(); syncTools(); draw(); } } }, h('b', { text: l })))); }
    const opts = h('div.tkedopts', null,
      bossRow, wideRow,
      chipRow(MAP_THEMES, 'theme', 'Aussehen'),
      chipRow(LIQUIDS, 'liquid', 'Unten'),
      chipRow(WEATHER.filter((w) => w.id !== 'map' && w.id !== 'mixed'), 'weather', 'Wetter auf dieser Karte'));
    function syncTools() {
      catSeg.replaceChildren(...CATS.map((c) => h('button' + (c.id === cat ? '.on' : ''), { on: { click: () => { cat = c.id; const f = TOOLS.find((t) => t.cat === cat && (!t.boss || d.boss)); if (f) tool = f.id; selSrc = null; syncTools(); draw(); } } }, icon(c.ic), h('span', { text: c.name }))));
      toolSeg.replaceChildren(...TOOLS.filter((t) => t.cat === cat && (!t.boss || d.boss)).map((t) => h('button' + (t.id === tool ? '.on' : ''), { title: t.d, on: { click: () => { tool = t.id; selSrc = null; syncTools(); draw(); } } }, icon(t.ic), h('span', { text: t.name }))));
      const isSrc = tool === 'wsrc' || tool === 'lsrc'; sizeBox.classList.toggle('off', NOBRUSH.includes(tool)); shapeB.classList.toggle('off', tool !== 'pen' && tool !== 'eraser'); sizeBox.style.display = shapeB.style.display = isSrc ? 'none' : '';
      cv.style.cursor = tool === 'eraser' || tool === 'unliq' ? 'cell' : 'crosshair';
      tipP.textContent = (TOOLS.find((t) => t.id === tool) || {}).d || '';
      syncSrc();
    }
    // Quellen: Stärke (wie schnell) und Menge (endlos oder begrenzt)
    function syncSrc() {
      const on = tool === 'wsrc' || tool === 'lsrc'; srcRow.style.display = on ? '' : 'none'; if (!on) return;
      const q = selSrc, pw = q ? q.pw || 100 : srcPw, am = q ? q.amt || 'inf' : srcAmt;
      const set = (k, v) => { if (q) { pushUndo(); q[k] = v; dirty = true; } else if (k === 'pw') srcPw = v; else srcAmt = v; syncSrc(); draw(); };
      srcRow.replaceChildren(
        h('small', { text: q ? 'Diese Quelle:' : 'Neue Quelle:' }),
        h('small', { text: 'Stärke' }), h('div.tkchips', null, ...SRC_PW.map(([v, l]) => h('button.tkchip' + (v === pw ? '.on' : ''), { on: { click: () => set('pw', v) } }, h('b', { text: l })))),
        h('small', { text: 'Menge' }), h('div.tkchips', null, ...SRC_AMTS.map(([v, l]) => h('button.tkchip' + (v === am ? '.on' : ''), { on: { click: () => set('amt', v) } }, h('b', { text: l })))),
        q ? h('button.tkchip', { on: { click: () => { pushUndo(); d.src = d.src.filter((r) => r !== q); selSrc = null; dirty = true; syncSrc(); draw(); } } }, h('b', { text: 'Entfernen' })) : null);
    }
    function syncUndo() { undoB.disabled = !undo.length; redoB.disabled = !redo.length; }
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
      h('div.tkedrow', null, catSeg, h('div.tkedgap'), undoB, redoB, clearB),
      h('div.tkedrow', null, toolSeg, sizeBox, shapeB, srcRow, symB, gridB),
      tipP,
      cvWrap, ov,
      h('details.tkedmore', null, h('summary', { text: 'Karte einstellen: Aussehen, Wasser unten, Wetter, Breite, Boss' }), opts));
    fx.stage.replaceChildren(wrap);

    const snap = () => ({ h: d.h.slice(), sp: d.spawns.slice(), bx: d.bossX, src: JSON.stringify(d.src), g: eg.slice(), gw: GWc });
    function restore(u) { d.h = u.h; d.spawns = u.sp; d.src = JSON.parse(u.src || '[]'); eg = u.g; GWc = u.gw; d.bossX = u.bx; selSrc = null; dirty = true; setWide(); syncSrc(); draw(); }
    function pushUndo() { undo.push(snap()); redo = []; if (undo.length > 40) undo.shift(); syncUndo(); }
    const toMap = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * MWW, (e.clientY - r.top) / r.height * MH]; };
    const clampY = (y) => Math.max(YMIN, Math.min(YMAX, y));
    function apply(px, py) {
      applyAt(px, py, last, 0);
      if (sym) applyAt(MWW - px, py, last && [MWW - last[0], last[1]], 1);
      last = [px, py]; dirty = true;
    }
    // Raster-Helfer
    const topCell = (c) => { for (let y = 0; y < EGH; y++) if (eg[y * GWc + c] === 1) return y; return EGH; };
    function stamp(px, py, r, fn) {   // fn(alterWert) → neuer Wert, für alle Zellen im runden/eckigen Pinsel
      const cx = px / EGC, cy = py / EGC, rr = r / EGC, box = sq && (tool === 'pen' || tool === 'eraser');
      for (let y = Math.max(0, Math.floor(cy - rr)); y <= Math.min(EGH - 1, Math.ceil(cy + rr)); y++) for (let c = Math.max(0, Math.floor(cx - rr)); c <= Math.min(GWc - 1, Math.ceil(cx + rr)); c++) {
        if (!box && (c + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > rr * rr) continue; const o = y * GWc + c; eg[o] = fn(eg[o]); }
    }
    function setTop(c, ty) {   // Oberfläche einer Spalte auf Zeile ty legen (nur die oberste Erdschicht)
      ty = Math.max(Math.round(YMIN / EGC), Math.min(EGH - 1, Math.round(ty))); const t = topCell(c);
      if (ty < t) { for (let y = ty; y < t && y < EGH; y++) eg[y * GWc + c] = 1; }
      else for (let y = t; y < ty; y++) if (eg[y * GWc + c] === 1) eg[y * GWc + c] = 0;
    }
    function applyAt(px, py, lp, side) {
      const seg = (r, fn) => { const n = lp ? Math.max(1, Math.ceil(Math.hypot(px - lp[0], py - lp[1]) / Math.max(2, r * 0.3))) : 1; for (let k = 1; k <= n; k++) stamp(lp ? lp[0] + (px - lp[0]) * k / n : px, lp ? lp[1] + (py - lp[1]) * k / n : py, r, fn); };
      if (tool === 'pen') { seg(Math.max(4, size * 0.5), () => 1); return; }
      if (tool === 'eraser') { seg(Math.max(4, size * 0.5), (v) => (v === 1 ? 0 : v)); return; }
      if (tool === 'wpool' || tool === 'lpool') { const nv = tool === 'wpool' ? 2 : 3; seg(Math.max(4, size * 0.5), (v) => (v === 1 ? 1 : nv)); return; }
      if (tool === 'unliq') { const r = Math.max(4, size * 0.5); seg(r, (v) => (v === 1 ? 1 : 0)); d.src = d.src.filter((q) => Math.hypot(q.x - px, q.y - py) > r); return; }
      const c0 = px / EGC;
      if (tool === 'draw') {
        const [lx, ly] = lp || [px, py], a = Math.floor(Math.min(lx, px) / EGC), b = Math.floor(Math.max(lx, px) / EGC);
        for (let c = Math.max(0, a); c <= Math.min(GWc - 1, b); c++) { const t = b === a ? 1 : (c * EGC - Math.min(lx, px)) / (Math.abs(px - lx) || 1), y0 = px >= lx ? ly : py, y1 = px >= lx ? py : ly; setTop(c, (y0 + (y1 - y0) * Math.max(0, Math.min(1, t))) / EGC); }
        return;
      }
      const r = size / EGC, tops = tool === 'smooth' ? Array.from({ length: GWc }, (_, c) => topCell(c)) : null;
      for (let c = Math.max(0, Math.floor(c0 - r)); c <= Math.min(GWc - 1, Math.ceil(c0 + r)); c++) {
        const f = Math.max(0, 1 - Math.abs(c - c0) / r) ** 2, t = topCell(c);
        if (tool === 'raise') { if (f > 0.05) setTop(c, t - Math.max(1, 2.4 * f)); }
        else if (tool === 'dig') { if (f > 0.05) setTop(c, t + Math.max(1, 2.4 * f)); }
        else if (tool === 'flat') { const ff = Math.abs(c - c0) < r * 0.75 ? 1 : f * 3, ty = flatY / EGC; setTop(c, t + (ty - t) * Math.min(1, 0.5 * ff)); }
        else { const n = (tops[Math.max(0, c - 2)] + tops[Math.max(0, c - 1)] + tops[c] + tops[Math.min(GWc - 1, c + 1)] + tops[Math.min(GWc - 1, c + 2)]) / 5; setTop(c, t + (n - t) * 0.5 * f); }
      }
    }
    function toggleSrc(px, py) {
      const k = tool === 'wsrc' ? 'water' : 'lava', hit = d.src.find((q) => Math.hypot(q.x - px, q.y - py) < 30);
      if (hit) { selSrc = hit; syncSrc(); draw(); return; }
      if (d.src.length >= 40) { toast('Höchstens 40 Quellen'); return; }
      pushUndo(); const mk = (xx) => ({ x: Math.round(xx), y: Math.round(py), k, pw: srcPw, amt: srcAmt });
      const q = mk(px); d.src.push(q); if (sym && Math.abs(MWW - px - px) > 40 && d.src.length < 40) d.src.push(mk(MWW - px));
      selSrc = q; dirty = true; syncSrc(); draw();
    }
    function toggleSpawn(px) {
      pushUndo();
      const k = d.spawns.findIndex((sx) => Math.abs(sx - px) < 30);
      if (k >= 0) d.spawns.splice(k, 1);
      else if (d.spawns.length >= SPAWN_MAX) toast(`Höchstens ${SPAWN_MAX} Startplätze`);
      else if (d.spawns.some((sx) => Math.abs(sx - px) < 60)) toast('Zu nah an einem anderen Startplatz');
      else { d.spawns.push(Math.round(Math.max(30, Math.min(MWW - 30, px)))); const mx = MWW - px; if (sym && d.spawns.length < SPAWN_MAX && Math.abs(mx - px) > 60 && !d.spawns.some((sx) => Math.abs(sx - mx) < 60)) d.spawns.push(Math.round(Math.max(30, Math.min(MWW - 30, mx)))); }
      d.spawns.sort((a, b) => a - b); dirty = true; draw();
    }
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (tool === 'spawn') { toggleSpawn(toMap(e)[0]); return; } if (tool === 'wsrc' || tool === 'lsrc') { toggleSrc(...toMap(e)); return; } if (tool === 'boss') { pushUndo(); d.bossX = Math.round(Math.max(70, Math.min(MWW - 70, toMap(e)[0]))); dirty = true; draw(); return; } cv.setPointerCapture(e.pointerId); down = true; pushUndo(); last = null; placed[0] = placed[1] = null; const p = toMap(e); if (tool === 'flat') { const t = topCell(Math.max(0, Math.min(GWc - 1, Math.floor(p[0] / EGC)))) * EGC; flatY = Math.abs(p[1] - t) < 60 ? t : clampY(p[1]); } apply(...p); draw(p); });
    cv.addEventListener('pointermove', (e) => { const p = toMap(e); if (down) { const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of evs.length ? evs : [e]) apply(...toMap(q)); } draw(p); });
    const up = () => { down = false; last = null; draw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!down) draw(); });

    let skyC = null, skyK = '';
    function drawBack(m) {   // Himmel + Berge wie im Spiel, grob verpixelt
      const k = `${d.theme}|${MWW}|${dark}`;
      if (k !== skyK) {
        skyK = k; const mood = moodOf(m), PX = 4, sc = 1 / PX, sky = makeSky(mood, MWW, MH, MH * 0.5, sc, 7, {});
        skyC = document.createElement('canvas'); skyC.width = Math.ceil(MWW * sc); skyC.height = Math.ceil(MH * sc);
        const c = skyC.getContext('2d'); c.drawImage(sky, 0, 0); c.save(); c.scale(sc, sc); drawMountains(c, mood, 0, MWW, MH, MH * 0.5, 7); c.restore();
      }
      x.imageSmoothingEnabled = false; x.drawImage(skyC, 0, 0, skyC.width * 4, skyC.height * 4); x.imageSmoothingEnabled = true;
    }
    function draw(cursor) {
      const m = MAP[d.theme] || MAP.meadow, liq = LIQUIDS.find((l) => l.id === d.liquid) || LIQUIDS[0];
      drawBack(m);
      if (grid) { x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); for (let gx = 0; gx <= MWW; gx += 40) { x.moveTo(gx, 0); x.lineTo(gx, MH); } for (let gy = 0; gy <= MH; gy += 40) { x.moveTo(0, gy); x.lineTo(MWW, gy); } x.stroke(); }
      // Boden + Wasser/Lava im Pixel-Look wie im Spiel
      drawPixels(m, liq);
      x.lineJoin = 'round'; x.lineCap = 'round';
      if (sym) { x.save(); x.setLineDash([10, 10]); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(MWW / 2, 0); x.lineTo(MWW / 2, MH); x.stroke(); x.restore(); }
      // Quellen: Tropfen mit Stärke-Ringen, ∞ oder Füllstand
      for (const q of d.src) { const lv = q.k === 'lava', pw = q.pw || 100, am = q.amt || 'inf'; x.save(); x.translate(q.x, q.y);
        if (q === selSrc) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.setLineDash([6, 5]); x.beginPath(); x.arc(0, -6, 26, 0, Math.PI * 2); x.stroke(); x.setLineDash([]); }
        x.fillStyle = lv ? '#ff6a1a' : '#2f8de0'; x.strokeStyle = ink; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -22); x.bezierCurveTo(12, -6, 12, 10, 0, 10); x.bezierCurveTo(-12, 10, -12, -6, 0, -22); x.fill(); x.stroke();
        x.fillStyle = '#fff'; x.font = '800 11px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(am === 'inf' ? '∞' : { s: 'S', m: 'M', l: 'L' }[am], 0, 0);
        x.fillStyle = lv ? '#ffb02e' : '#9fd3ff'; for (let k = 0; k < [25, 50, 100, 200].indexOf(pw) + 1; k++) x.fillRect(-9 + k * 5, 14, 3, 5);
        x.restore(); }
      if (grid) { x.globalAlpha = 0.6; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(18, 46, 50, 14, 4); x.arc(43, 46, 11, Math.PI, 0); x.fill(); x.lineWidth = 5; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(43, 38); x.lineTo(66, 24); x.stroke(); x.globalAlpha = 1; }
      // Startplätze
      const hAt = (px) => topCell(Math.max(0, Math.min(GWc - 1, Math.floor(px / EGC)))) * EGC;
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
      if (cursor && !NOBRUSH.includes(tool)) {
        const r = tool === 'pen' || tool === 'eraser' || tool === 'unliq' ? Math.max(5, size * 0.5) : size, box = sq && (tool === 'pen' || tool === 'eraser');
        x.strokeStyle = tool === 'dig' || tool === 'lpool' || tool === 'eraser' || tool === 'unliq' ? '#ff6b5a' : tool === 'raise' || tool === 'pen' || tool === 'flat' ? '#5fe08a' : '#7fb2ff'; x.lineWidth = 3; x.setLineDash([8, 8]);
        const ring = (cx2) => { x.beginPath(); if (box) x.rect(cx2 - r, cursor[1] - r, r * 2, r * 2); else x.arc(cx2, cursor[1], r, 0, Math.PI * 2); x.stroke(); };
        ring(cursor[0]); if (sym) { x.globalAlpha = 0.5; ring(MWW - cursor[0]); x.globalAlpha = 1; } x.setLineDash([]);
      }
    }
    let sh = null, pcv = null;
    const hex = (c) => { const v = parseInt(c.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    function drawPixels(m, liq) {
      const GC = 3, PW = Math.ceil(MWW / GC), PH = Math.ceil(MH / GC);
      if (!pcv || pcv.width !== PW) { pcv = document.createElement('canvas'); pcv.width = PW; pcv.height = PH; }
      const c = pcv.getContext('2d'), img = c.createImageData(PW, PH), u = new Uint32Array(img.data.buffer);
      const mo = moodOf(m), mx0 = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t), s0 = mx0(hex(m.soil[0]), hex(mo.sky[2]), 0.22), s1 = mx0(mx0(hex(m.soil[1]), hex(mo.sky[1]), 0.35), [0, 0, 0], 0.3), tp = hex(m.top), tpD = tp.map((v) => v * 0.78), tpL = tp.map((v) => Math.min(255, v * 1.15 + 20)), mix = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
      const cave = mix(s1, [12, 10, 16], 0.72), edge = mix(s1, [0, 0, 0], 0.45);
      const put = (o, rgb, j, a = 255) => { const v = 1 + ((j & 7) - 3.5) * 0.022; u[o] = ((a & 255) << 24 >>> 0) | (Math.min(255, rgb[2] * v) << 16) | (Math.min(255, rgb[1] * v) << 8) | Math.min(255, rgb[0] * v); };
      // feste Zellen
      const sol = new Uint8Array(PW * PH), sky = gridSky(eg, GWc);   // 1 Erde, 2 Höhle (dunkel, vom Himmel abgeschlossen), 0 Luft
      for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) { const o = py * GWc + px; if (px >= GWc) continue; sol[py * PW + px] = eg[o] === 1 ? 1 : sky[o] ? 0 : 2; }
      const S = (px, py) => (px < 0 || px >= PW ? 1 : py < 0 ? 0 : py >= PH ? 1 : sol[py * PW + px]);
      for (let px = 0; px < PW; px++) {
        let run = 0;
        for (let py = 0; py < PH; py++) {
          const o = py * PW + px, v = sol[o]; if (!v) { run = 0; continue; }
          const j = Math.imul(px, 374761393) ^ Math.imul(py, 668265263);
          if (v === 2) { put(o, S(px, py - 1) === 1 ? edge : cave, j >>> 3); run = 0; continue; }
          run++;
          const airSide = S(px - 1, py) !== 1 || S(px + 1, py) !== 1, airBelow = S(px, py + 1) !== 1;
          let col;
          if (run === 1) col = tpL; else if (run <= 3) col = tp; else if (run <= 5) col = tpD;
          else col = mix(s0, s1, Math.min(1, 0.45 + (run - 5) / 110));
          if ((airSide || airBelow) && run > 1) col = mix(col, [0, 0, 0], 0.32);
          put(o, col, j >>> 3);
        }
      }
      // Wasser/Lava: in Luft-Zellen, gemalte Kleckse und das Meer unten
      const L = new Uint8Array(PW * PH);
      for (let py = 0; py < PH; py++) for (let px = 0; px < Math.min(PW, GWc); px++) { const v = eg[py * GWc + px]; if (v >= 2) L[py * PW + px] = v - 1; }
      const lev = liq.water || liq.lava; if (lev) { const v = liq.lava ? 2 : 1, y0 = Math.floor(MH * lev / GC); for (let py = y0; py < PH; py++) for (let px = 0; px < PW; px++) if (sol[py * PW + px] !== 1 && !L[py * PW + px]) L[py * PW + px] = v; }
      const WA = [[70, 150, 235], [150, 215, 255]], LA = [[240, 90, 25], [255, 205, 90]];
      for (let o = 0; o < L.length; o++) { const v = L[o]; if (!v) continue; const top = o < PW || L[o - PW] !== v; const P = v === 2 ? LA : WA; put(o, top ? P[1] : P[0], o, v === 2 ? 255 : top ? 235 : 190); }
      c.putImageData(img, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(pcv, 0, 0, PW * GC, PH * GC); x.imageSmoothingEnabled = true;
    }
    function drawOv() {
      if (wide <= 1) return; const W0 = ov.width, H0 = ov.height, m = MAP[d.theme] || MAP.meadow;
      ox.clearRect(0, 0, W0, H0); ox.fillStyle = dark || m.night ? m.skyD[1] : m.sky[1]; ox.fillRect(0, 0, W0, H0);
      ox.beginPath(); ox.moveTo(0, H0); for (let k = 0; k <= W0; k += 2) ox.lineTo(k, topCell(Math.min(GWc - 1, Math.floor(k / W0 * GWc))) * EGC / MH * H0); ox.lineTo(W0, H0); ox.closePath(); ox.fillStyle = m.soil[0]; ox.fill(); ox.strokeStyle = ink; ox.lineWidth = 1.5; ox.stroke();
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
      d.h = d.h.map((v) => Math.round(v * 10) / 10); d.grid = gridEncode(eg, GWc); d.gw = GWc; d.strokes = []; d.pools = [];
      saveMyMaps(list); dirty = false; toast(`„${d.name}“ gespeichert`); resolve(d.id);
    }
    async function leave() {
      if (dirty && !(await confirmSheet('Ohne Speichern zurück?', 'Deine Änderungen an der Karte gehen verloren.', 'Verwerfen'))) return;
      resolve(null);
    }
    fx.signal.addEventListener('abort', () => resolve(null));
  });
}
