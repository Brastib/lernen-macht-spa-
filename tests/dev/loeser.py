# Löst in Browser-Tests die Knobel-Aufgaben (Puzzle, Sei der Computer, Detektiv) mit den Kursdaten. Gibt die Art zurück oder null, wenn es keine davon ist.
KNOBEL = '''async () => { const V = await import('./js/dev/varianten.js'), k = await (await fetch('./js/dev/kurs.json')).json(), alle = k.kapitel.flatMap((x) => x.l).flatMap((l) => l.q), L = document.querySelector('.dvlauf'), w = (ms) => new Promise((r) => setTimeout(r, ms));
  if (L.querySelector('.dvwfrage')) { const c = [...L.querySelectorAll('.dvcode .dvz > span')].map((e) => (e.textContent === ' ' ? '' : e.textContent)).join('\\n'), q = alle.find((x) => x.p && x.c === c); let p = q?.p; if (!p) return 'werte?'; for (const [, , v] of V.fragen(p)) { const f = L.querySelector('.dvwfrage .dvein'); f.value = v; L.querySelector('.dvwfrage .btn').click(); await w(20); } return 'werte'; }
  if (L.querySelector('.dvpuzzle')) { const b = () => [...L.querySelectorAll('.dvquelle .dvzeile')], da = new Set(b().map((x) => x.dataset.t)), v = alle.map((x) => V.variante(x, { typ: 'puzzle' })).find((v) => v && v.c.length + v.d.length === da.size && v.c.every((t) => da.has(t))); for (const t of v.c) b().find((x) => x.dataset.t === t).click(); L.querySelector('.dvhaupt').click(); return 'puzzle'; }
  const ta = L.querySelector('.dvedit'); if (ta && L.querySelector('.dvauftrag')) { for (const x of alle) for (const m of x.b || []) { const a = x.a === 'code' ? x.l : x.c, z = a.split('\\n'); z[m[2]] = m[3]; if (z.join('\\n') === ta.value) { ta.value = a; L.querySelector('.dvhaupt').click(); return 'detektiv'; } } }
  return null; }'''
# Beantwortet „Wie sicher bist du dir?“ von selbst: pg.add_init_script(SICHER)
# Ohne Abend-Check: der legt sich sonst je nach Uhrzeit über die Seite
RUHE = "try { localStorage.setItem('checkin', JSON.stringify({ on: false })); } catch (e) { /* leere Seite */ }"
SICHER = RUHE + " setInterval(() => document.querySelector('.dvsicher button')?.click(), 25);"
