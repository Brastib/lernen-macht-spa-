// Voxel City – Kommandos (ICommand): Jede Spieleraktion läuft hier durch. Die Regeln prüft immer der maßgebliche Spielstand, nie die Oberfläche.
// Damit ist der Kern für ein späteres Mehrspieler-Spiel vorbereitet: Ein Gast schickt nur Wünsche, der Gastgeber entscheidet.
import { pruefsumme, kanonisch } from './speicher.js';
const T = {
  linie: { p: ['halte'], f: (Z, c) => Z.leben.neueLinie(c.halte) }, linieweg: { p: ['id'], f: (Z, c) => Z.leben.linieWeg(c.id) }, antwort: { p: ['ja'], f: (Z, c) => Z.leben.antworte(!!c.ja) },
  zone: { p: ['keys', 'art'], f: (Z, c) => Z.plan.male(c.keys, c.art) }, steuer: { p: ['was', 'wert'], f: (Z, c) => Z.plan.setzeSteuer(c.was, c.wert) }, regel: { p: ['was', 'an'], f: (Z, c) => Z.plan.setzeRegel(c.was, c.an) }, fest: { p: [], f: (Z) => Z.plan.feiere() },
  sofort: { p: ['key'], mein: true, f: (Z, c, b) => Z.plan.sofort(b) }, platz: { p: ['key'], f: (Z, c, b) => Z.plan.raeume(b) },
  bauen: { p: ['key', 'art'], f: (Z, c) => Z.bauen(c.key, c.art), leer: true }, abbrechen: { p: ['key'], f: (Z, c, b) => Z.abbrechen(b), mein: true }, abreissen: { p: ['key'], f: (Z, c, b) => Z.abreissen(b), mein: true },
  pause: { p: ['key'], mein: true, f: (Z, c, b) => { if (b.ph >= 8) return { ok: false, grund: 'InvalidState', text: 'Schon fertig.' }; b.pause = b.pause === 'PlayerPaused' ? null : 'PlayerPaused'; return { ok: true }; } },
  kaufen: { p: ['key'], f: (Z, c, b) => Z.kaufen(b) }, renovieren: { p: ['key'], mein: true, f: (Z, c, b) => Z.renovieren(b) }, vermieten: { p: ['key'], mein: true, f: (Z, c, b) => Z.vermieten(b) }, raeumen: { p: ['key'], mein: true, f: (Z, c, b) => Z.raeumen(b) },
  preis: { p: ['key', 'cent'], mein: true, f: (Z, c, b) => Z.preis(b, c.cent) }, material: { p: ['i', 'n'], f: (Z, c) => Z.bestelle(c.i, c.n) }, leihen: { p: ['cent'], f: (Z, c) => Z.leihen(c.cent) }, tilgen: { p: ['cent'], f: (Z, c) => Z.tilgen(c.cent) }, erweitern: { p: [], f: (Z) => Z.erweitern() },
  voxel: { p: ['key', 'x', 'y', 'z', 'm'], mein: true, f: (Z, c, b) => Z.voxel(b, c.x, c.y, c.z, c.m) }, auto: { p: ['was', 'an'], f: (Z, c) => { if (!(c.was in Z.S.auto)) return { ok: false, grund: 'NotFound', text: '' }; Z.S.auto[c.was] = !!c.an; return { ok: true }; } },
};
export class Zentrale {
  constructor(Z, uhr = () => performance.now()) { this.Z = Z; this.uhr = uhr; this.zeiten = new Map(); this.audit = []; }
  pruefe(c) {
    const t = c && T[c.typ]; if (!t) return 'Unbekanntes Kommando'; for (const p of t.p) if (c[p] === undefined) return 'Angabe fehlt: ' + p;
    for (const k of ['cent', 'i', 'n', 'x', 'y', 'z', 'm']) if (k in c && !Number.isSafeInteger(c[k])) return 'Keine ganze Zahl: ' + k;
    if ('n' in c && c.n < 1) return 'Menge ungültig'; if (t.p.includes('key') && !t.leer) { const b = this.Z.S.haeuser[c.key]; if (!b) return 'Dort steht nichts'; if (t.mein && b.besitz !== 'du') return 'Das gehört dir nicht'; } return null;
  }
  sende(c, wer = 'du') {
    const jetzt = this.uhr(), z = (this.zeiten.get(wer) || []).filter((t) => jetzt - t < 1000), log = (r) => { this.audit.push({ t: Math.round(this.Z.S.t * 10) / 10, wer, typ: c && c.typ, hash: pruefsumme(kanonisch(c || {})), ok: r.ok, grund: r.grund || '' }); if (this.audit.length > 200) this.audit.shift(); return r; };
    if (z.length >= 10) return log({ ok: false, grund: 'RateLimit', text: 'Zu schnell. Kurz warten.' }); z.push(jetzt); this.zeiten.set(wer, z);
    const f = this.pruefe(c); if (f) return log({ ok: false, grund: 'Validation', text: f }); return log(T[c.typ].f(this.Z, c, this.Z.S.haeuser[c.key]));
  }
}
