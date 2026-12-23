// Führt alle Prüffälle aus und schreibt docs/city/REGISTRY.jsonl und docs/city/PROGRESS.md aus den echten Ergebnissen.
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const hier = new URL('.', import.meta.url), tmp = '/tmp/city-bericht.jsonl', env = { ...process.env, CITY_BERICHT: tmp }, pfad = (f) => fileURLToPath(new URL(f, hier)); if (existsSync(tmp)) rmSync(tmp);
spawnSync(process.execPath, ['--test', '--expose-gc', pfad('city.test.mjs')], { env, stdio: 'ignore' });
if (!process.argv.includes('--ohne-browser')) { const r = spawnSync(process.execPath, [pfad('browser.mjs')], { env, stdio: 'inherit' }); if (r.status) console.log('Browser-Prüfung fehlgeschlagen'); }
const l = readFileSync(tmp, 'utf8').trim().split('\n').map((z) => JSON.parse(z)), n = (s) => l.filter((x) => x.status === s).length, stand = new Date().toISOString().slice(0, 10), doc = new URL('../../docs/city/', import.meta.url);
writeFileSync(new URL('REGISTRY.jsonl', doc), l.map((x) => JSON.stringify({ ...x, stand })).join('\n') + '\n');
writeFileSync(new URL('PROGRESS.md', doc), `# Voxel City: Stand der Prüfungen (${stand})\n\nVon \`tests/city/bericht.mjs\` aus echten Läufen geschrieben, nicht von Hand ändern.\n\n**${n('BESTANDEN')} bestanden, ${n('ZIEL_VERFEHLT')} laufen, erreichen das Ziel der MASTER.md aber nicht ganz, ${n('FEHLER')} Fehler.**\n\n| Fall | Was | Ergebnis | Messwert | Einschränkung |\n|---|---|---|---|---|\n${l.map((x) => `| ${x.id} | ${x.text} | ${{ BESTANDEN: 'bestanden', ZIEL_VERFEHLT: 'Ziel nicht ganz erreicht', FEHLER: '**Fehler**' }[x.status]} | ${x.wert} | ${x.grund} |`).join('\n')}\n`);
console.log(n('BESTANDEN'), 'bestanden,', n('ZIEL_VERFEHLT'), 'Ziel nicht ganz erreicht,', n('FEHLER'), 'Fehler'); process.exitCode = n('FEHLER') ? 1 : 0;
