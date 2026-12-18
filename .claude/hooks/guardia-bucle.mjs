#!/usr/bin/env node
// Guardia del bucle de desarrollo de Vitivo (hook PreToolUse de Claude Code).
//
// Claude Code llama a este script antes de cada Bash, PowerShell, Read, Edit,
// Write, MultiEdit, NotebookEdit, Grep y Glob, y le pasa la llamada en JSON por
// la entrada estándar. Código 2: la llamada se bloquea y el texto de stderr le
// llega al agente. Código 0: la llamada sigue. Ante un error o una entrada que
// no entiende, bloquea (falla cerrada).
//
// Reglas en docs/BUCLE.md (sección «Guardia»). La copia de referencia de este
// archivo y sus tests están en coleccionismoApp/.claude/hooks/; los dos repos
// de código llevan una copia idéntica. Si se cambia, se cambia en los tres.
//
// Es una red contra atajos, no un candado: lo crítico (.env y la configuración
// de Claude Code) también está en permissions.deny de .claude/settings.json,
// que aplica Claude Code mismo.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Archivos vacíos que solo crea el usuario, a mano, para permitir algo por un
// rato. Se borran al terminar y están en .gitignore.
export const MARCA_PERMISO_TESTS = 'permitir-cambio-tests';
export const MARCA_PERMISO_MAIN = 'permitir-paso-a-main';

// --- Rutas -----------------------------------------------------------------

// Windows no distingue mayúsculas, ignora puntos y espacios al final de cada
// parte de la ruta y acepta flujos alternos («archivo:flujo:$DATA»). Todo se
// lleva a una forma canónica (minúsculas, «/») antes de comparar.
export function normalizar(ruta) {
  let p = String(ruta ?? '').replace(/\\/g, '/');
  const unidad = /^[a-z]:/i.exec(p)?.[0] ?? '';
  p = p
    .slice(unidad.length)
    .split('/')
    .map((parte) => (parte === '.' || parte === '..' ? parte : parte.replace(/:.*$/, '').replace(/[. ]+$/, '')))
    .join('/');
  return (unidad + p).toLowerCase();
}

function rutaReal(ruta) {
  try {
    return realpathSync.native(ruta);
  } catch {
    return ruta;
  }
}

function canonica(ruta, cwd) {
  return normalizar(rutaReal(path.resolve(cwd, String(ruta ?? ''))));
}

// Sobre rutas canónicas.
const RE = {
  test: /(\.(spec|test|e2e-spec)\.(ts|tsx|js|jsx|mjs|cjs)$)|(\/__tests__\/)|(\/\.maestro\/)|(\/e2e\/.+\.(ts|js)$)/,
  carpetaTests: /(^|\/)(test|tests|__tests__|e2e|\.maestro)$/,
  configCalidad:
    /(^|\/)(vitest\.config[^/]*|jest\.config[^/]*|stryker\.conf[^/]*|eslint\.config[^/]*|tsconfig[^/]*\.json|\.prettierrc[^/]*|\.prettierignore|openapi-ts\.config[^/]*)$|(\/\.github\/workflows\/)|(\/\.githooks\/)|(\/scripts\/check-[^/]+$)/,
  migracion: /\/src\/db\/migrations\//,
  carpetaMigraciones: /(^|\/)migrations$/,
  env: /(^|\/)\.env(\.(?!example$)[^/]+)?$/,
  // Configuración de Claude Code: la del proyecto, la local y la del usuario.
  claude: /(^|\/)\.claude\/(settings[^/]*\.json$|hooks(\/|$))|(^|\/)\.claude\.json$|(^|\/)managed-settings\.json$/,
  marca: new RegExp(`(^|/)\\.claude/(${MARCA_PERMISO_TESTS}|${MARCA_PERMISO_MAIN})$|${MARCA_PERMISO_TESTS}|${MARCA_PERMISO_MAIN}`),
  codigo: /\.(ts|tsx|js|jsx|mjs|cjs)$/,
};

// Sobre el texto de un comando, en minúsculas.
const MENCION = {
  env: /(^|[\s"'`=:/\\(])\.env(\.(?!example\b)[\w-]+)*[. ]*(:[^\s"'`;|&)<>]*)?(?=$|[\s"'`;|&)<>,*{[])/,
  claude: /\.claude[\\/]+(settings[^\s"'`;|&)<>]*\.json|hooks\b)|\.claude\.json\b|managed-settings\.json/,
  marca: new RegExp(`${MARCA_PERMISO_TESTS}|${MARCA_PERMISO_MAIN}`),
};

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

// --- Git ---------------------------------------------------------------------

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

function raizDe(dir) {
  const existente = carpetaExistente(dir);
  if (!existente) return null;
  try {
    return path.resolve(git(existente, ['rev-parse', '--show-toplevel']));
  } catch {
    return null;
  }
}

export function raizRepo(rutaAbs) {
  return raizDe(path.dirname(rutaAbs));
}

// ¿El archivo ya está commiteado? Se compara sin distinguir mayúsculas.
export function estaEnHead(raiz, rutaAbs) {
  const rel = path.relative(rutaReal(raiz), rutaReal(rutaAbs)).split(path.sep).join('/');
  if (!rel || rel.startsWith('..')) return false;
  try {
    git(raiz, ['cat-file', '-e', `HEAD:${rel}`]);
    return true;
  } catch {
    // Sigue abajo.
  }
  try {
    const buscada = normalizar(rel);
    return git(raiz, ['ls-tree', '-r', '--name-only', 'HEAD'])
      .split('\n')
      .some((l) => normalizar(l) === buscada);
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

function tieneMarca(raiz, marca) {
  return Boolean(raiz) && existsSync(path.join(raiz, '.claude', marca));
}

// --- Archivos ----------------------------------------------------------------

function contar(texto, re) {
  return (String(texto ?? '').match(re) ?? []).length;
}

function textosEscritos(entrada, abs) {
  if (Array.isArray(entrada.edits)) return entrada.edits.map((e) => [e?.old_string ?? '', e?.new_string ?? '']);
  if (entrada.new_string !== undefined) return [[entrada.old_string ?? '', entrada.new_string]];
  if (entrada.new_source !== undefined) return [['', entrada.new_source]];
  if (entrada.content !== undefined) return [[existsSync(abs) ? readFileSync(abs, 'utf8') : '', entrada.content]];
  return [];
}

export function revisarArchivo(herramienta, entrada, cwd) {
  const original = entrada.file_path ?? entrada.notebook_path;
  if (typeof original !== 'string' || original === '') throw new Error('llamada sin ruta de archivo');
  const abs = path.resolve(cwd, original);
  const ruta = canonica(original, cwd);

  if (RE.env.test(ruta)) return `${original} es un archivo de secretos. El agente no lee ni escribe .env; usa .env.example`;
  if (herramienta === 'Read') return null;

  if (RE.marca.test(ruta)) return 'los permisos temporales (.claude/permitir-*) solo los crea el usuario';
  if (RE.claude.test(ruta)) return 'la configuración y los hooks de Claude Code los cambia el usuario, no el agente';

  const raiz = raizRepo(abs);
  if (raiz && esRepoCodigo(raiz) && ramaActual(raiz) === 'main') {
    return `el repo ${path.basename(raiz)} está en main. Cámbiate a desarrollo antes de editar`;
  }

  const enHead = raiz ? estaEnHead(raiz, abs) : false;
  if (RE.migracion.test(ruta) && enHead) {
    return 'esa migración ya está commiteada. Nunca se edita una migración aplicada: crea una nueva con npm run db:generate';
  }
  if (RE.test.test(ruta) && enHead && !tieneMarca(raiz, MARCA_PERMISO_TESTS)) {
    return (
      'ese test ya está commiteado y no se puede cambiar (docs/CALIDAD.md, sección 5: un test no se edita para que pase). ' +
      'Si el código falla, corrige el código. Si crees que el requisito cambió, detén la tarea y anótalo en PENDIENTES_USUARIO.md'
    );
  }
  if (RE.configCalidad.test(ruta) && enHead) {
    return 'esa configuración de calidad (tests, lint, formato, tipos, CI o hooks) ya está commiteada. Cambiarla lo decide el usuario: anótalo en PENDIENTES_USUARIO.md';
  }

  if (RE.codigo.test(ruta)) {
    for (const [antes, despues] of textosEscritos(entrada, abs)) {
      for (const { re, nombre } of ATAJOS) {
        if (contar(despues, re) > contar(antes, re)) {
          return `el cambio agrega ${nombre}, un atajo para pasar tests o chequeos sin arreglar el problema. Quítalo y corrige la causa`;
        }
      }
    }
  }
  return null;
}

// --- Grep y Glob ---------------------------------------------------------------

export function revisarBusqueda(entrada, cwd) {
  for (const campo of [entrada.path, entrada.glob, entrada.pattern]) {
    if (typeof campo !== 'string') continue;
    if (RE.env.test(canonica(campo, cwd)) || MENCION.env.test(normalizar(campo))) {
      return 'la búsqueda apunta a archivos .env. El agente no lee secretos; usa .env.example';
    }
  }
  return null;
}

// --- Comandos (Bash y PowerShell) -------------------------------------------

// Separa un comando en tramos por ; && || | y saltos de línea, fuera de comillas.
function tramos(comando) {
  const partes = [];
  let actual = '';
  let comilla = null;
  for (let i = 0; i < comando.length; i++) {
    const c = comando[i];
    if (comilla) {
      if (c === comilla && comando[i - 1] !== '\\') comilla = null;
      actual += c;
    } else if (c === '"' || c === "'") {
      comilla = c;
      actual += c;
    } else if (c === ';' || c === '\n' || c === '|' || (c === '&' && comando[i + 1] === '&')) {
      if (actual.trim()) partes.push(actual.trim());
      actual = '';
      if ((c === '|' && comando[i + 1] === '|') || c === '&') i++;
    } else {
      actual += c;
    }
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

function palabras(tramo) {
  return (tramo.match(/'[^']*'|"(?:[^"\\]|\\.)*"|\S+/g) ?? []).map((p) => p.replace(/^["']|["']$/g, ''));
}

// Quita lo entrecomillado: el «>» de «<noreply@anthropic.com>» en un mensaje de
// commit no es una redirección.
function sinComillas(texto) {
  return texto.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, '""');
}

// Redirección de salida real (>, >>, 1>, *>); 2>&1 no cuenta.
const REDIRECCION = /(^|[^<>=&\w-])(\d|\*)?>>?(?!&)\s*[^\s&|;]/;

const INTERPRETE = /^(node|nodejs|deno|bun|python\d*|py|perl|ruby|php|bash|sh|zsh|cmd|powershell|pwsh)$/;
const BORRA = /^(rm|rmdir|del|erase|unlink|mv|move|remove-item|ri|move-item|mi)$/;
const ESCRIBE =
  /^(rm|rmdir|del|erase|unlink|mv|move|cp|copy|xcopy|robocopy|tee|touch|truncate|dd|chmod|chown|attrib|icacls|ln|mklink|ren|rename|install|set-content|add-content|out-file|new-item|remove-item|move-item|copy-item|rename-item|clear-content|set-itemproperty|sc|ac|ni|ri|mi|cpi)$/;
// Lecturas puras: no cambian nada si además no hay redirección.
const LEE = /^(cat|type|head|tail|less|more|ls|dir|wc|grep|rg|findstr|diff|stat|file|get-content|gc|get-childitem|gci|select-string|sls|test-path|echo)$/;
const GIT_LEE = /^(status|diff|log|show|ls-files|ls-tree|blame|rev-parse|add|commit|grep|cat-file|remote|fetch)$/;
const GIT_ESCRIBE = /^(checkout|restore|reset|rm|mv|apply|stash|clean|switch|merge|rebase|cherry-pick|am|pull)$/;

function nombreComando(p) {
  return (p[0] ?? '').toLowerCase().replace(/\.exe$/, '');
}

// git [-C dir] [-c clave=valor] [--opción] <subcomando> <resto>
function partesGit(p) {
  let i = 1;
  let dirC = null;
  while (i < p.length) {
    if (p[i] === '-C') {
      dirC = p[i + 1];
      i += 2;
    } else if (p[i] === '-c') i += 2;
    else if (p[i].startsWith('-')) i += 1;
    else break;
  }
  return { sub: (p[i] ?? '').toLowerCase(), resto: p.slice(i + 1), dirC };
}

function soloLee(p, sinCom) {
  if (REDIRECCION.test(sinCom)) return false;
  const cmd = nombreComando(p);
  if (cmd === 'sed') return !p.some((x) => /^-i/.test(x));
  if (LEE.test(cmd)) return true;
  // node --test <archivos .test.mjs>: ejecuta los tests de la guardia, sin código suelto.
  if (cmd === 'node' && p[1] === '--test') return p.slice(2).length > 0 && p.slice(2).every((x) => /\.test\.mjs$/i.test(x));
  if (cmd === 'git') {
    const { sub, resto } = partesGit(p);
    if (sub === 'branch') return !resto.some((x) => /^-[dDmMfcC]$|^--(delete|move|force|copy)/.test(x));
    return GIT_LEE.test(sub);
  }
  return false;
}

function escribe(p, sinCom) {
  if (REDIRECCION.test(sinCom)) return true;
  const cmd = nombreComando(p);
  if (cmd === 'sed') return p.some((x) => /^-i/.test(x));
  if (ESCRIBE.test(cmd) || INTERPRETE.test(cmd)) return true;
  return cmd === 'git' && GIT_ESCRIBE.test(partesGit(p).sub);
}

function reglasGit(p, cwd) {
  const { sub, resto, dirC } = partesGit(p);
  const raiz = raizDe(dirC ? path.resolve(cwd, dirC) : cwd);
  const nombre = raiz ? path.basename(raiz) : 'este repo';
  const permisoMain = tieneMarca(raiz, MARCA_PERMISO_MAIN);

  if (p.some((x) => x.toLowerCase() === '--no-verify') || (sub === 'commit' && resto.includes('-n'))) {
    return 'saltarse los hooks de git con --no-verify';
  }
  if (sub === 'config' && resto.some((x) => /^core\.hookspath$/i.test(x)) && !resto.includes('.githooks')) {
    return 'cambiar la carpeta de hooks de git';
  }
  if (sub === 'push' && resto.some((x) => /^(-f|--force|--force-with-lease)(=|$)/.test(x) || x.startsWith('+'))) {
    return 'hacer force push';
  }
  if (sub === 'reset' && resto.includes('--hard')) return 'usar git reset --hard (borra trabajo sin dejar rastro)';
  if (sub === 'clean' && resto.some((x) => /^-\w*f/.test(x))) return 'usar git clean -f (borra archivos sin dejar rastro)';
  if (sub === 'branch' && resto.some((x) => /^(-f|--force|-D)$/.test(x))) return 'mover o borrar ramas a la fuerza';
  if (sub === 'update-ref') return 'mover ramas a mano';

  // Lo de main solo aplica a los repos de código; coleccionismoApp/ trabaja en main.
  if (!esRepoCodigo(raiz)) return null;
  const nombraMain = resto.some((x) => /(^|:)main$/i.test(x));
  const sinPermiso = `El paso a main lo hace el usuario, o crea .claude/${MARCA_PERMISO_MAIN} para permitirlo (docs/BUCLE.md)`;
  if ((sub === 'checkout' || sub === 'switch') && nombraMain && !permisoMain) return `cambiarse a main en ${nombre}. ${sinPermiso}`;
  if (sub === 'push' && nombraMain && !permisoMain) return `subir a main en ${nombre}. ${sinPermiso}`;
  if (ramaActual(raiz) === 'main') {
    if (sub === 'merge' && permisoMain && resto.includes('--ff-only')) return null;
    if (/^(commit|merge|rebase|cherry-pick|am|revert|pull)$/.test(sub)) {
      return `hacer ${sub} estando en main en ${nombre}. Se commitea solo en desarrollo; a main se pasa con merge --ff-only y el permiso del usuario`;
    }
  }
  return null;
}

const PROHIBIDOS = [
  { re: /\beas(-cli(@[\w.-]+)?)?\s+(build|submit|update|credentials|device)\b/, motivo: 'lanzar builds o envíos de EAS (gastan créditos y usan la cuenta del usuario)' },
  { re: /\bnpm\s+run\s+build:dev:/, motivo: 'lanzar builds de EAS (gastan créditos y usan la cuenta del usuario)' },
  { re: /\brailway\s+(up|deploy|link|login|variables\s+set|add|delete|down|redeploy)\b/, motivo: 'desplegar o cambiar Railway (cuenta y gasto del usuario)' },
  { re: /\bnpm\s+publish\b/, motivo: 'publicar paquetes' },
  { re: /\bgh\s+(repo\s+(delete|edit|rename|archive)|secret|auth|release\s+create|pr\s+merge)\b/, motivo: 'cambiar el repo, secretos o la sesión de GitHub, o fusionar PRs' },
  { re: /\bdrizzle-kit\s+push\b/, motivo: 'usar drizzle-kit push (cambia la base sin migración)' },
  { re: /\b(npm|gh|eas(-cli(@[\w.-]+)?)?|expo|railway)\s+(auth\s+)?(login|logout)\b/, motivo: 'iniciar o cerrar sesión en una cuenta del usuario' },
  { re: /\bdisableallhooks\b/, motivo: 'desactivar los hooks de Claude Code' },
];

export function revisarComando(comando, cwdInicial) {
  if (typeof comando !== 'string') throw new Error('comando que no es texto');
  const bajo = comando.toLowerCase();

  if (MENCION.env.test(bajo)) return 'el comando nombra un archivo .env. El agente no toca secretos; usa .env.example';
  for (const { re, motivo } of PROHIBIDOS) if (re.test(bajo)) return `el agente no puede ${motivo}`;

  // Cada tramo se revisa en la carpeta donde corre (siguiendo los «cd»).
  let cwd = cwdInicial;
  for (const tramo of tramos(comando)) {
    const p = palabras(tramo);
    if (p.length === 0) continue;
    const sinCom = sinComillas(tramo);
    const tramoBajo = tramo.toLowerCase();
    const cmd = nombreComando(p);

    // Configuración de Claude Code y permisos temporales: se pueden leer y
    // commitear, nunca escribir, ni siquiera desde un intérprete.
    if ((MENCION.claude.test(tramoBajo) || MENCION.marca.test(tramoBajo)) && !soloLee(p, sinCom)) {
      return 'el agente no puede tocar la configuración de Claude Code, sus hooks ni los permisos temporales (.claude/permitir-*): los cambia el usuario';
    }

    if (/^(cd|pushd|set-location|sl)$/.test(cmd)) {
      if (p[1]) cwd = path.resolve(cwd, p[1]);
      continue;
    }

    if (cmd === 'git') {
      const motivo = reglasGit(p, cwd);
      if (motivo) return `el agente no puede ${motivo}`;
    }

    if (!escribe(p, sinCom)) continue;
    const borra = BORRA.test(cmd) || (cmd === 'git' && /^(rm|mv)$/.test(partesGit(p).sub));

    // Los intérpretes de una línea llevan la ruta dentro del código: se buscan
    // también las rutas entre comillas.
    const candidatas = INTERPRETE.test(cmd) ? (tramo.match(/[\w./\\-]+\.[\w]+/g) ?? []) : p.slice(1).filter((o) => !o.startsWith('-'));
    for (const o of candidatas) {
      const ruta = canonica(o, cwd);
      const esTest = RE.test.test(ruta);
      const esMigracion = RE.migracion.test(ruta);
      if (borra && (esTest || esMigracion || RE.carpetaTests.test(ruta) || RE.carpetaMigraciones.test(ruta))) {
        return `el agente no puede borrar ni mover ${o} (tests o migraciones)`;
      }
      if (!(esTest || esMigracion || RE.configCalidad.test(ruta))) continue;
      const abs = path.resolve(cwd, o);
      const r = raizRepo(abs);
      if (r && estaEnHead(r, abs) && !(esTest && tieneMarca(r, MARCA_PERMISO_TESTS))) {
        return `el agente no puede escribir en ${o}: ya está commiteado (test, migración o configuración de calidad)`;
      }
    }
  }
  return null;
}

// --- Entrada ---------------------------------------------------------------------

const DE_ARCHIVO = ['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'];

export function revisar(llamada) {
  if (!llamada || typeof llamada !== 'object') throw new Error('entrada vacía');
  const { tool_name: herramienta, tool_input: entrada } = llamada;
  if (typeof herramienta !== 'string') throw new Error('falta tool_name');
  if (!entrada || typeof entrada !== 'object') throw new Error('falta tool_input');
  const cwd = typeof llamada.cwd === 'string' && llamada.cwd ? llamada.cwd : process.cwd();

  if (herramienta === 'Bash' || herramienta === 'PowerShell') return revisarComando(entrada.command, cwd);
  if (DE_ARCHIVO.includes(herramienta)) return revisarArchivo(herramienta, entrada, cwd);
  if (herramienta === 'Grep' || herramienta === 'Glob') return revisarBusqueda(entrada, cwd);
  return null;
}

async function principal() {
  let motivo;
  try {
    let datos = '';
    for await (const trozo of process.stdin) datos += trozo;
    motivo = revisar(JSON.parse(datos));
  } catch (error) {
    motivo = `la guardia no pudo revisar la llamada (${error instanceof Error ? error.message : String(error)}); ante la duda, bloquea`;
  }
  if (motivo) {
    process.stderr.write(`Guardia del bucle: bloqueado porque ${motivo}.\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) principal();
