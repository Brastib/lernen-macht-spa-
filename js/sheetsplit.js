// A4-Heftseite beim Verlassen in einzelne Seiten aufteilen (v121).
// Blatt 1 bleibt die Seite selbst, jedes weitere Blatt mit Inhalt wird eine neue Seite direkt dahinter.
import * as db from './db.js';
import { PAGE_W, A4_H, SHEET_P, isSheets, sheetCountOf, sheetIndex, pageHeight, layoutText, textWidthMax, lhOf, flowLines, fitText, renderPage } from './paper.js';

const r1 = (v) => Math.round(v * 10) / 10;

// Striche auf die Blätter verteilen: Ergebnis = Array (je Blatt) von Strich-Listen in Blatt-Koordinaten
export function splitStrokes(strokes, n) {
  const out = Array.from({ length: n }, () => []);
  const put = (i, st) => out[Math.max(0, Math.min(n - 1, i))].push(st);
  for (const st of strokes) {
    const p = st.pts || [];
    if (st.tool === 'text') {
      const x = p[0], y = p[1], lh = lhOf(st);
      const { lines } = layoutText(st.text, st.size, textWidthMax(x), lh);
      const { ys } = flowLines(y, lines.length, lh, st.flow);
      const groups = new Map();
      lines.forEach((l, k) => { const i = Math.min(n - 1, sheetIndex(ys[k])); if (!groups.has(i)) groups.set(i, { y: ys[k], lines: [] }); groups.get(i).lines.push(l); });
      for (const [i, g] of groups) {
        const t = { ...st, text: g.lines.join('\n'), pts: [x, r1(g.y - i * SHEET_P), 0, x, r1(g.y - i * SHEET_P + lh), 0] };
        t.flow = 1; fitText(t);
        put(i, t);
      }
    } else if (st.tool === 'fill') {
      const [ox, oy] = st.off || [0, 0], sp = st.spans || [], groups = new Map();
      for (let k = 0; k < sp.length; k += 3) { const i = Math.min(n - 1, sheetIndex(sp[k] + oy)); if (!groups.has(i)) groups.set(i, []); groups.get(i).push(sp[k], sp[k + 1], sp[k + 2]); }
      for (const [i, s] of groups) put(i, { ...st, spans: s, off: [ox, oy - i * SHEET_P], pts: (st.pts || []).map((v, k) => (k % 3 === 1 ? v - i * SHEET_P : v)) });
    } else if (st.tool === 'axes') {
      const i = Math.min(n - 1, sheetIndex(p[1] || 0));
      put(i, { ...st, pts: p.map((v, k) => (k % 3 === 1 ? r1(v - i * SHEET_P) : v)) });
    } else {
      // Stift/Marker: an den Blattgrenzen in Stücke teilen
      let cur = null, ci = -1;
      for (let k = 0; k < p.length; k += 3) {
        const i = Math.min(n - 1, sheetIndex(p[k + 1]));
        if (i !== ci) { if (cur) put(ci, cur); cur = { ...st, pts: [] }; ci = i; }
        cur.pts.push(p[k], r1(p[k + 1] - i * SHEET_P), p[k + 2]);
      }
      if (cur && cur.pts.length) put(ci, cur);
    }
  }
  return out;
}

// Gibt zurück, wie viele neue Seiten entstanden sind.
export async function splitPage(page, strokes) {
  if (!page || !isSheets(page)) return 0;
  const n = sheetCountOf(pageHeight(page));
  if (n < 2) return 0;
  const parts = splitStrokes(strokes, n);
  const thumbOf = (pg, list) => new Promise((r) => renderPage(pg, null, list, 260).toBlob(r, 'image/jpeg', 0.7));
  const first = { ...page, h: A4_H, flow: 'a4' };
  await db.updatePage(page.id, { h: A4_H, flow: 'a4' });
  await db.saveInk(page.id, parts[0], await thumbOf(first, parts[0]));
  const created = [];
  for (let i = 1; i < n; i++) {
    if (!parts[i].length) continue;            // leere Blätter fallen weg
    const np = await db.addBlankPage({ bookId: page.bookId, paper: page.paper || 'blank', thumb: null });
    await db.updatePage(np.id, { flow: 'a4' });
    await db.saveInk(np.id, parts[i], await thumbOf({ ...np, flow: 'a4' }, parts[i]));
    created.push(np.id);
  }
  // neue Seiten direkt hinter die Seite einsortieren
  const list = (await db.listPages(page.bookId)).map((p) => p.id).filter((id) => !created.includes(id));
  const at = list.indexOf(page.id);
  list.splice(at + 1, 0, ...created);
  await db.setOrder(page.bookId, list);
  page.h = A4_H; page.flow = 'a4';
  return created.length;
}
