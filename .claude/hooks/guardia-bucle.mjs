#!/usr/bin/env node
// Guardia del bucle de desarrollo de Vitivo (hook PreToolUse de Claude Code).
//
// Claude Code llama a este script antes de cada Bash, Read, Edit, Write o
// MultiEdit y le pasa la llamada en JSON por la entrada estándar. Si el script
// termina con código 2, la llamada se bloquea y el texto de stderr le llega al
// agente como explicación. Con código 0, la llamada sigue.
//
// Reglas en docs/BUCLE.md (sección «Guardia»). La copia de referencia de este
// archivo y sus tests están en coleccionismoApp/.claude/hooks/; los dos repos
// de código llevan una copia idéntica. Si se cambia, se cambia en los tres.
//
// El agente no puede modificar este archivo ni .claude/settings.json: la propia
// guardia lo impide. Los cambia el usuario a mano.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Archivo que solo crea el usuario para permitir, por un rato, cambiar tests ya
// commiteados (cuando cambia un requisito). Se borra al terminar.
export const MARCA_PERMISO_TESTS = 'permitir-cambio-tests';

const ES_TEST =
  /(\.(spec|test|e2e-spec)\.(ts|tsx|js|jsx|mjs|cjs)$)|([\\/]__tests__[\\/])|([\\/]\.maestro[\\/])|([\\/]e2e[\\/].+\.(ts|js)$)/i;

// Configuración de calidad que el agente no debe aflojar si ya está commiteada.
const ES_CONFIG_CALIDAD =
  /(^|[\\/])(vitest\.config[^\\/]*|jest\.config[^\\/]*|stryker\.conf[^\\/]*|eslint\.config[^\\/]*|tsconfig[^\\/]*\.json|\.prettierrc[^\\/]*|openapi-ts\.config[^\\/]*)$|([\\/]\.github[\\/]workflows[\\/])|([\\/]\.githooks[\\/])|([\\/]scripts[\\/]check-[^\\/]+$)/i;

const ES_MIGRACION = /[\\/]src[\\/]db[\\/]migrations[\\/]/i;
const CARPETA_PROTEGIDA = /(^|[\\/])(test|tests|__tests__|e2e|\.maestro|migrations)[\\/]?$/i;

// .env, .env.local, .env.production... pero no .env.example.
const ES_ENV = /(^|[\\/])\.env(\.(?!example$)[\w.-]+)?$/i;
const MENCIONA_ENV = /(^|[\s"'`=:/\\])\.env(\.(?!example\b)[\w-]+)?(?=$|[\s"'`;|&)<>])/i;

const ES_CODIGO = /\.(ts|tsx|js|jsx|mjs|cjs)$/i;

// Atajos que vuelven verde un test o un chequeo sin arreglar nada.
const ATAJOS = [
  { re: /\b(it|test|describe)\.only\s*\(/g, nombre: '.only' },
  { re: /\b(it|test|describe)\.skip\s*\(/g, nombre: '.skip' },
  { re: /\b(xit|xtest|xdescribe)\s*\(/g, nombre: 'xit/xdescribe' },
  { re: /expect\s*\(\s*true\s*\)/g, nombre: 'expect(true)' },
  { re: /@ts-(ignore|nocheck|expect-error)/g, nombre: '@ts-ignore / @ts-nocheck / @ts-expect-error' },
  { re: /eslint-disable/g, nombre: 'eslint-disable' },
  { re: /\bas\s+any\b/g, nombre: 'as any' },
  { re: /:\s*any\b(?!\w)/g, nombre: ': any' },
  { re: /<any>/g, nombre: '<any>' },
];

// «git» seguido de opciones globales (-C carpeta, -c clave=valor, --no-pager...).
const G = String.raw`\bgit(?:\s+(?:-C|-c)\s+\S+|\s+--[\w-]+(?:=\S+)?)*\s+`;
const g = (resto, flags = '') => new RegExp(G + resto, flags);

const COMANDOS_PROHIBIDOS = [
  { re: g(String.raw`push\b[^;&|]*(\s|:)main\b`), motivo: 'subir a main. Pasar a main lo confirma el usuario (CLAUDE.md, «Git»)', soloRepoCodigo: true },
  { re: g(String.raw`(checkout|switch)\s+(-\S+\s+)*main\b`), motivo: 'cambiarse a main. El bucle trabaja solo en desarrollo', soloRepoCodigo: true },
  { re: g(String.raw`branch\s+(-f|--force)\b`), motivo: 'mover ramas a la fuerza' },
  { re: g(String.raw`update-ref\b`), motivo: 'mover ramas a mano' },
  { re: g(String.raw`push\b[^;&|]*\s(-f|--force|--force-with-lease)\b`), motivo: 'force push' },
  { re: g(String.raw`reset\s+[^;&|]*--hard\b`), motivo: 'git reset --hard (borra trabajo sin dejar rastro)' },
  { re: g(String.raw`clean\b[^;&|]*\s-\w*f`), motivo: 'git clean -f (borra archivos sin dejar rastro)' },
  { re: /--no-verify\b/, motivo: 'saltarse los hooks de git con --no-verify' },
  { re: /\bcore\.hooksPath\b(?!\s+\.githooks)/, motivo: 'cambiar la carpeta de hooks de git' },
  { re: /\beas(-cli(@[\w.-]+)?)?\s+(build|submit|update|credentials|device)\b/, motivo: 'builds y envíos de EAS (gastan créditos y usan la cuenta del usuario)' },
  { re: /\bnpm\s+run\s+build:dev:/, motivo: 'builds de EAS (gastan créditos y usan la cuenta del usuario)' },
  { re: /\brailway\s+(up|deploy|link|login|variables\s+set|add|delete|down|redeploy)\b/, motivo: 'desplegar o cambiar Railway (cuenta y gasto del usuario)' },
  { re: /\bnpm\s+publish\b/, motivo: 'publicar paquetes' },
  { re: /\bgh\s+(repo\s+(delete|edit|rename|archive)|secret|auth|release\s+create|pr\s+merge)\b/, motivo: 'cambiar el repo, secretos, la sesión de GitHub o fusionar PRs' },
  { re: /\bdrizzle-kit\s+push\b/, motivo: 'drizzle-kit push (cambia la base sin migración)' },
  { re: /\b(npm|gh|eas(-cli(@[\w.-]+)?)?|expo|railway)\s+(auth\s+)?(login|logout)\b/, motivo: 'iniciar o cerrar sesión en una cuenta del usuario' },
  { re: new RegExp(MARCA_PERMISO_TESTS), motivo: `tocar el permiso de cambiar tests (${MARCA_PERMISO_TESTS}); solo lo crea el usuario` },
  { re: /\.claude[\\/](settings\.json|hooks)/, motivo: 'tocar la configuración o los hooks de Claude Code; los cambia el usuario', soloEscritura: true },
];

// Comandos que borran o mueven archivos: si apuntan a tests o migraciones, se bloquean.
const BORRA = /\b(rm|rmdir|del|unlink|mv|git\s+rm|git\s+mv|Remove-Item)\b/;

function git(cwd, args) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();
}

function carpetaExistente(p) {
  let dir = p;
  while (!existsSync(dir)) {
    const padre = path.dirname(dir);
    if (padre === dir) return null;
    dir = padre;
  }
  return dir;
}

export function raizRepo(rutaAbs) {
  const dir = carpetaExistente(path.dirname(rutaAbs));
  if (!dir) return null;
  try {
    return path.resolve(git(dir, ['rev-parse', '--show-toplevel']));
  } catch {
    return null;
  }
}

export function estaEnHead(raiz, rutaAbs) {
  const rel = path.relative(raiz, rutaAbs).split(path.sep).join('/');
  try {
    git(raiz, ['cat-file', '-e', `HEAD:${rel}`]);
    return true;
  } catch {
    return false;
  }
}

function ramaActual(raiz) {
  try {
    return git(raiz, ['branch', '--show-current']);
  } catch {
    return '';
  }
}

// Los repos de código tienen package.json en la raíz; coleccionismoApp/ no.
function esRepoCodigo(raiz) {
  return Boolean(raiz) && existsSync(path.join(raiz, 'package.json'));
}

function permisoTests(raiz) {
  return Boolean(raiz) && existsSync(path.join(raiz, '.claude', MARCA_PERMISO_TESTS));
}

function contar(texto, re) {
  return (String(texto ?? '').match(re) ?? []).length;
}

function textosEscritos(entrada) {
  // Devuelve pares [antes, después] de lo que la llamada escribe.
  if (entrada.edits) return entrada.edits.map((e) => [e.old_string ?? '', e.new_string ?? '']);
  if (entrada.new_string !== undefined) return [[entrada.old_string ?? '', entrada.new_string]];
  if (entrada.content !== undefined) {
    let antes = '';
    try {
      if (existsSync(entrada.__ruta)) antes = readFileSync(entrada.__ruta, 'utf8');
    } catch {
      antes = '';
    }
    return [[antes, entrada.content]];
  }
  return [];
}

export function revisarArchivo(herramienta, entrada, cwd) {
  if (!entrada.file_path) return null;
  const ruta = path.resolve(cwd, entrada.file_path);
  const escribe = herramienta !== 'Read';

  if (ES_ENV.test(ruta)) {
    return `${ruta} es un archivo de secretos. El bucle no lee ni escribe .env; usa .env.example`;
  }
  if (!escribe) return null;

  if (ruta.includes(MARCA_PERMISO_TESTS)) {
    return `el permiso de cambiar tests (${MARCA_PERMISO_TESTS}) solo lo crea el usuario`;
  }
  if (/[\\/]\.claude[\\/](settings\.json$|hooks[\\/])/.test(ruta)) {
    return 'la configuración y los hooks de Claude Code los cambia el usuario, no el agente';
  }

  const raiz = raizRepo(ruta);
  if (raiz && esRepoCodigo(raiz) && ramaActual(raiz) === 'main') {
    return `el repo ${path.basename(raiz)} está en main. Cámbiate a desarrollo antes de editar`;
  }

  const enHead = raiz ? estaEnHead(raiz, ruta) : false;

  if (ES_MIGRACION.test(ruta) && enHead) {
    return 'esa migración ya está commiteada. Nunca se edita una migración aplicada: crea una nueva con npm run db:generate';
  }
  if (ES_TEST.test(ruta) && enHead && !permisoTests(raiz)) {
    return (
      'ese test ya está commiteado y el bucle no puede cambiarlo (docs/CALIDAD.md, sección 5: un test no se edita para que pase). ' +
      'Si el código falla, corrige el código. Si crees que el requisito cambió, detén la tarea y anótalo en PENDIENTES_USUARIO.md'
    );
  }
  if (ES_CONFIG_CALIDAD.test(ruta) && enHead) {
    return 'esa configuración de calidad (tests, lint, tipos, CI o hooks) ya está commiteada. Cambiarla lo decide el usuario: anótalo en PENDIENTES_USUARIO.md';
  }

  if (ES_CODIGO.test(ruta)) {
    for (const [antes, despues] of textosEscritos({ ...entrada, __ruta: ruta })) {
      for (const { re, nombre } of ATAJOS) {
        if (contar(despues, re) > contar(antes, re)) {
          return `el cambio agrega ${nombre}, un atajo para pasar tests o chequeos sin arreglar el problema. Quítalo y corrige la causa`;
        }
      }
    }
  }
  return null;
}

function raizDe(dir) {
  try {
    return path.resolve(git(dir, ['rev-parse', '--show-toplevel']));
  } catch {
    return null;
  }
}

// Carpeta donde realmente actúa el comando: la de «git -C <dir>» o la del
// primer «cd <dir>», si existen; si no, la carpeta actual.
function carpetaEfectiva(comando, cwd) {
  const m = comando.match(/\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/) || comando.match(/^\s*cd\s+("[^"]+"|'[^']+'|\S+)/);
  if (!m) return cwd;
  const dir = path.resolve(cwd, m[1].replace(/^["']|["']$/g, ''));
  return existsSync(dir) ? dir : cwd;
}

export function revisarComando(comando, cwd) {
  const raiz = raizDe(carpetaEfectiva(comando, cwd)) ?? raizDe(cwd);
  const codigo = esRepoCodigo(raiz);

  if (MENCIONA_ENV.test(comando)) {
    return 'el comando lee o escribe un archivo .env. El bucle no toca secretos; usa .env.example';
  }

  const escribe = /(>|\btee\b|\bcp\b|\bmv\b|\brm\b|\bsed\s+-i|\bchmod\b|\btouch\b|\bdel\b|Set-Content|Out-File|New-Item|Remove-Item)/.test(comando);
  for (const regla of COMANDOS_PROHIBIDOS) {
    if (regla.soloRepoCodigo && !codigo && !/coleccionismo-(backend|frontend)/.test(comando)) continue;
    if (regla.soloEscritura && !escribe) continue;
    if (regla.re.test(comando)) return `el bucle no puede ${regla.motivo}`;
  }

  if (codigo && g(String.raw`(commit|merge|rebase|cherry-pick)\b`).test(comando) && ramaActual(raiz) === 'main') {
    return `el repo ${path.basename(raiz)} está en main. El bucle solo commitea en desarrollo`;
  }

  const objetivos = comando
    .split(/[\s;&|<>]+/)
    .map((o) => o.replace(/^["'`]|["'`]$/g, ''))
    .filter(Boolean);

  if (BORRA.test(comando)) {
    for (const o of objetivos) {
      if (ES_TEST.test(o) || ES_MIGRACION.test(`/${o}`) || CARPETA_PROTEGIDA.test(o)) {
        return `el comando borra o mueve ${o} (tests o migraciones). El bucle no hace eso`;
      }
    }
  }

  // Escribir con el shell (sed -i, >, tee...) en un test o una configuración de
  // calidad ya commiteados es lo mismo que editarlos.
  if (escribe) {
    for (const o of objetivos) {
      if (!(ES_TEST.test(o) || ES_CONFIG_CALIDAD.test(`/${o}`) || ES_MIGRACION.test(`/${o}`))) continue;
      const ruta = path.resolve(cwd, o);
      const r = raizRepo(ruta);
      if (r && estaEnHead(r, ruta) && !(ES_TEST.test(o) && permisoTests(r))) {
        return `el comando escribe en ${o}, que ya está commiteado (test, migración o configuración de calidad). El bucle no lo cambia`;
      }
    }
  }
  return null;
}

export function revisar(llamada) {
  const cwd = llamada.cwd || process.cwd();
  const herramienta = llamada.tool_name;
  const entrada = llamada.tool_input ?? {};
  if (herramienta === 'Bash') return revisarComando(String(entrada.command ?? ''), cwd);
  if (['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(herramienta)) {
    return revisarArchivo(herramienta, { ...entrada, file_path: entrada.file_path ?? entrada.notebook_path }, cwd);
  }
  return null;
}

async function principal() {
  let datos = '';
  for await (const trozo of process.stdin) datos += trozo;
  let llamada;
  try {
    llamada = JSON.parse(datos);
  } catch {
    process.exit(0);
  }
  const motivo = revisar(llamada);
  if (motivo) {
    process.stderr.write(`Guardia del bucle: bloqueado porque ${motivo}.\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) principal();
