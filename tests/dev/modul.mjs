// Lädt ein Modul der App in Node: kopiert den Ordner in einen Zwischenordner, damit auch Module mit Importen gehen.
import fs from 'fs'; import os from 'os'; import path from 'path';
export async function modul(p) {
  const q = path.dirname(new URL(p, import.meta.url).pathname), z = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-')); fs.writeFileSync(path.join(z, 'package.json'), '{"type":"module"}');
  for (const f of fs.readdirSync(q)) if (f.endsWith('.js')) fs.copyFileSync(path.join(q, f), path.join(z, f)); return import('file://' + path.join(z, path.basename(p)));
}
