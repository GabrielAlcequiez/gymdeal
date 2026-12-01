/**
 * Genera docs/SCENARIOS.md cruzando los escenarios esperados (docs/scenarios.expected.json)
 * con los tests cuyo nombre empieza por "HU-XX EYY". Con --check falla si falta alguno.
 *
 * Convención: test('HU-03 E09 duplicado con distinto formato ...', ...)
 * Los escenarios que solo se verifican a mano van en docs/scenarios.manual.json:
 *   { "HU-04 E10": "Motivo / paso del guion de demo" }
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const expected = JSON.parse(readFileSync(join(root, 'docs/scenarios.expected.json'), 'utf8')) as Record<
  string,
  { jira: string; title: string; count: number }
>;
const manualPath = join(root, 'docs/scenarios.manual.json');
const manual: Record<string, string> = existsSync(manualPath)
  ? JSON.parse(readFileSync(manualPath, 'utf8'))
  : {};

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const found = new Map<string, { title: string; file: string }>();
// Título hasta el final de la línea (puede contener comillas de otro tipo); se recorta en el cierre.
const re = /\b(?:test|it)\(\s*(['"`])(HU-(\d{2}) E(\d{2}))([^\n]*)/g;
for (const file of [...walk(join(root, 'server/src')), ...walk(join(root, 'client/src'))]) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(re)) {
    const key = `HU-${m[3]} E${m[4]}`;
    const rest = m[5];
    const close = rest.lastIndexOf(`${m[1]},`);
    const title = (close >= 0 ? rest.slice(0, close) : rest).trim();
    found.set(key, { title, file: relative(root, file).replaceAll('\\', '/') });
  }
}

let missing = 0;
let covered = 0;
const lines: string[] = [
  '# Matriz de escenarios → pruebas',
  '',
  '> Generado por `npm run scenarios`. No editar a mano.',
  '',
];
for (const [hu, info] of Object.entries(expected)) {
  const rows: string[] = [];
  let ok = 0;
  for (let i = 1; i <= info.count; i++) {
    const key = `${hu} E${String(i).padStart(2, '0')}`;
    const hit = found.get(key);
    if (hit) {
      ok++;
      rows.push(`| E${String(i).padStart(2, '0')} | ✅ | ${hit.title} | \`${hit.file}\` |`);
    } else if (manual[key]) {
      ok++;
      rows.push(`| E${String(i).padStart(2, '0')} | 🖐 manual | ${manual[key]} | guion de demo |`);
    } else {
      missing++;
      rows.push(`| E${String(i).padStart(2, '0')} | ❌ | sin cobertura | |`);
    }
  }
  covered += ok;
  lines.push(`## ${hu} · ${info.jira} · ${info.title} (${ok}/${info.count})`, '', '| # | Estado | Escenario | Prueba |', '|---|---|---|---|', ...rows, '');
}
const total = Object.values(expected).reduce((n, e) => n + e.count, 0);
lines.splice(3, 0, `**Cobertura: ${covered}/${total} escenarios.**`, '');
writeFileSync(join(root, 'docs/SCENARIOS.md'), lines.join('\n'));

console.log(`Escenarios cubiertos: ${covered}/${total}`);
if (process.argv.includes('--check') && missing > 0) {
  console.error(`Faltan ${missing} escenarios (ver docs/SCENARIOS.md)`);
  process.exit(1);
}
