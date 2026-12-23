// Voxel City – Speichern (IPersistenceService): Version prüfen, umwandeln, Prüfsumme, Sicherungskopie. Einzel- und Mehrspieler strikt getrennt.
import { VERSION, Stadt } from './sim.js';
import { packe, entpacke } from './bewohner.js';
import { rle, unrle, text, vonText, fnv } from './dag.js';
import { ausFloat } from './geld.js';
import { ARTEN } from './bauplan.js';
import { alleSlots } from './raster.js';
const rund = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v : Math.round(v * 1e4) / 1e4) : v);
export function kanonisch(v) {   // gleiche Reihenfolge der Schlüssel, Kommazahlen auf 4 Stellen
  if (Array.isArray(v)) return v.map((x) => (x === undefined ? null : kanonisch(x))); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort()) if (v[k] !== undefined) o[k] = kanonisch(v[k]); return o; } return typeof v === 'number' && !Number.isFinite(v) ? null : rund(v);
}
const eigenPacken = (m) => { if (!m || !m.size) return null; const hh = 64, a = new Uint16Array(256 * hh); for (const [i, v] of m) if (i < a.length) a[i] = v; return text(rle(a)); };
const eigenLesen = (s) => { const m = new Map(); if (s) unrle(vonText(s), 256 * 64).forEach((v, i) => { if (v) m.set(i, v); }); return m.size ? m : null; };
export function auspacken(S) { const o = { ...S, npc: packe(S.npc), haeuser: {} }; for (const k in S.haeuser) o.haeuser[k] = { ...S.haeuser[k], eigen: eigenPacken(S.haeuser[k].eigen) }; return kanonisch(o); }
export function pruefsumme(o) { const s = JSON.stringify(o); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16) + '-' + s.length; }
export const zustandsHash = (S) => pruefsumme(auspacken(S));
export function serialisiere(S) { const o = auspacken(S); return JSON.stringify({ format: 'voxel-city', schema: VERSION, modus: S.modus, hash: pruefsumme(o), daten: o }); }

// Umwandlung alter Stände. Zweimal anwenden ändert nichts mehr.
const semver = (v) => String(v || '0').split('.').map(Number), kleiner = (a, b) => { const p = semver(a), q = semver(b); for (let i = 0; i < 3; i++) if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) < (q[i] || 0); return false; };
export function migriere(d) {
  if (!d || typeof d !== 'object') throw new Error('leer');
  if (kleiner(VERSION, d.v || d.version)) throw new Error('neuer');
  if (d.v && !kleiner(d.v, '6.0.0')) return d.v === VERSION ? d : { ...d, v: VERSION };
  // 3.0: { version, money: Dollar mit Komma, day, buildings: [{ x, z, kind, condition }] }
  const Z = new Stadt({ seed: d.seed || 3, leer: true }), S = Z.S; S.geld = ausFloat(d.money); S.t += Math.max(0, (d.day || 1) - 1) * 600;
  const slots = alleSlots(1); (d.buildings || []).forEach((q, i) => { const key = q.key && slots.includes(q.key) ? q.key : slots.find((k) => !S.haeuser[k]); if (!key || S.haeuser[key]) return; const art = ARTEN[q.kind] ? q.kind : 'deko'; if (art === 'deko' && q.kind !== 'deko') Z.warne('ERR-CORE-01', 'High', `Altes Gebäude ${i + 1} ohne Unterlagen übernommen`); const b = Z.leg(key, art, q.owned ? 'du' : 'stadt'); b.ph = 8; b.zust = Math.max(5, Math.min(100, q.condition == null ? 70 : q.condition)); });
  return auspacken(S);
}
export function lade(txt, modus = 'SP') {
  if (txt == null) return { r: 'NotFound' }; let o; try { o = JSON.parse(txt); } catch (e) { return { r: 'Corrupted' }; }
  try {
    const roh = o && o.format === 'voxel-city' ? o.daten : o; if (o.format === 'voxel-city') { if (o.modus !== modus) return { r: 'NotFound', falsch: true }; if (pruefsumme(roh) !== o.hash) return { r: 'Corrupted' }; } else if (!roh || !(roh.version || roh.money != null)) return { r: 'Corrupted' };
    const alt = roh.v !== VERSION, d = migriere(roh), S = { ...d, npc: entpacke(d.npc), haeuser: {} }; for (const k in d.haeuser) S.haeuser[k] = { ...d.haeuser[k], eigen: eigenLesen(d.haeuser[k].eigen) };
    S.modus = modus; return { r: alt ? 'SchemaMigrationNeeded' : 'Success', S };
  } catch (e) { return { r: 'Corrupted', fehler: e.message }; }
}
// Ablage: SP und MP haben eigene Schlüssel. Vor jedem Überschreiben wandert der letzte gute Stand in die Sicherungskopie.
export class Ablage {
  constructor(ls, wer = 'alle') { this.ls = ls; this.wer = wer; }
  key(modus, kopie = false) { return `gCity${modus}_${this.wer}${kopie ? '_kopie' : ''}`; }
  speichere(S) { const k = this.key(S.modus), neu = serialisiere(S); try { const alt = this.ls.getItem(k); if (alt && lade(alt, S.modus).S) this.ls.setItem(this.key(S.modus, true), alt); this.ls.setItem(k, neu); return { ok: true, bytes: neu.length }; } catch (e) { try { this.ls.removeItem(this.key(S.modus, true)); this.ls.setItem(k, neu); return { ok: true, bytes: neu.length }; } catch (e2) { return { ok: false }; } } }
  lies(modus = 'SP') { const a = lade(this.ls.getItem(this.key(modus)), modus); if (a.S) return a; const b = lade(this.ls.getItem(this.key(modus, true)), modus); if (b.S) return { r: 'BackupRestored', S: b.S }; return a; }
  loesche(modus = 'SP') { this.ls.removeItem(this.key(modus)); this.ls.removeItem(this.key(modus, true)); }
}
export { fnv };
