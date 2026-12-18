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
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import os from 'node:os';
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
  env: /(^|[\s"'`=:/\\({,])\.env(\.(?!example\b)[\w-]+)*[. ]*(:[^\s"'`;|&)<>]*)?(?=$|[\s"'`;|&)<>,*{[])/,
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

function sinCambios(raiz, rutaAbs) {
  const rel = path.relative(rutaReal(raiz), rutaReal(rutaAbs)).split(path.sep).join('/');
  try {
    git(raiz, ['diff', '--quiet', 'HEAD', '--', rel]);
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
  if (RE.claude.test(ruta) || bajoClaude(ruta)) {
    return 'los archivos de .claude/ (ajustes, hooks, subagentes y comandos) los cambia el usuario, no el agente';
  }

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

// --- .env en carpetas ----------------------------------------------------------

const IGNORAR_AL_BUSCAR = new Set(['node_modules', '.git', 'dist', 'coverage', '.expo', '.stryker-tmp', 'reports']);

// ¿Hay algún .env (que no sea .env.example) en la carpeta o hasta tres niveles
// más abajo? Sirve para decidir si una búsqueda recursiva podría leerlo.
export function contieneEnv(dir, nivel = 0) {
  let entradas;
  try {
    entradas = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const e of entradas) {
    if (!e.isDirectory() && RE.env.test(normalizar(`/${e.name}`))) return true;
  }
  if (nivel >= 3) return false;
  return entradas.some((e) => e.isDirectory() && !IGNORAR_AL_BUSCAR.has(e.name) && contieneEnv(path.join(dir, e.name), nivel + 1));
}

function esCarpeta(ruta) {
  try {
    return statSync(ruta).isDirectory();
  } catch {
    return false;
  }
}

// Un filtro de archivos que no puede incluir un .env: termina en una extensión
// concreta («*.ts», «**/*.{ts,tsx}») y no empieza por punto.
function filtroSeguro(glob) {
  const ultimo = String(glob).split('/').pop() ?? '';
  return !ultimo.startsWith('.') && /\*?\.(\w+|\{[\w,]+\})$/.test(ultimo) && !/^\*\.\*$/.test(ultimo);
}

// --- Grep y Glob ---------------------------------------------------------------

export function revisarBusqueda(herramienta, entrada, cwd) {
  for (const campo of [entrada.path, entrada.glob, entrada.pattern]) {
    if (typeof campo !== 'string') continue;
    if (RE.env.test(canonica(campo, cwd)) || MENCION.env.test(normalizar(campo))) {
      return 'la búsqueda apunta a archivos .env. El agente no lee secretos; usa .env.example';
    }
  }
  if (herramienta !== 'Grep') return null;
  const carpeta = path.resolve(cwd, typeof entrada.path === 'string' && entrada.path ? entrada.path : '.');
  if (!esCarpeta(carpeta) || !contieneEnv(carpeta)) return null;
  if (typeof entrada.type === 'string' && entrada.type) return null;
  if (typeof entrada.glob === 'string' && filtroSeguro(entrada.glob)) return null;
  return 'esa búsqueda recorre una carpeta con un .env y podría leerlo. Limítala con glob (por ejemplo «*.ts» o «**/*.{ts,tsx}») o type, o busca en una subcarpeta sin .env';
}

// --- Comandos (Bash y PowerShell) -------------------------------------------
//
// Principio: lo que no se puede analizar se bloquea. Un comando se separa en
// tramos (; && || | & y saltos de línea), cada tramo se revisa en la carpeta
// donde corre (siguiendo cd), los envoltorios (env, timeout, npx, bash -c...)
// se abren y se revisa el comando de adentro, y las construcciones que esconden
// otro comando ($(...), comillas invertidas, <(...), eval, xargs con escritura)
// se bloquean.

// El mensaje de commit con heredoc entre comillas no expande nada: se permite.
const HEREDOC_COMMIT = /\$\(\s*cat\s+<<-?\s*'([A-Za-z_]\w*)'\s*\n[\s\S]*?\n\s*\1\s*\n?\s*\)/g;

// Quita el cuerpo de los heredocs (no son comandos). Si el heredoc no lleva el
// delimitador entre comillas, su cuerpo expande $(...): eso se bloquea.
function quitarHeredocs(comando) {
  const lineas = comando.split('\n');
  const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    salida.push(linea);
    const m = /<<-?\s*(['"]?)([A-Za-z_]\w*)\1/.exec(sinComillas(linea).includes('<<') ? linea : '');
    if (!m) continue;
    const cuerpo = [];
    i++;
    while (i < lineas.length && lineas[i].trim() !== m[2]) cuerpo.push(lineas[i++]);
    if (!m[1] && /\$\(|`/.test(cuerpo.join('\n'))) throw new Bloqueo('el heredoc sin comillas ejecuta $(...) o comillas invertidas');
  }
  return salida.join('\n');
}

class Bloqueo extends Error {}

// Separa en tramos por ; && || | |& & y saltos de línea, fuera de comillas.
// El & de las redirecciones (2>&1, &>, >&2) no separa.
function tramos(comando) {
  const partes = [];
  let actual = '';
  let comilla = null;
  for (let i = 0; i < comando.length; i++) {
    const c = comando[i];
    const sig = comando[i + 1];
    if (comilla) {
      if (c === comilla && comando[i - 1] !== '\\') comilla = null;
      actual += c;
    } else if (c === '"' || c === "'") {
      comilla = c;
      actual += c;
    } else if (c === '&' && (comando[i - 1] === '>' || sig === '>')) {
      actual += c;
    } else if (c === ';' || c === '\n' || c === '|' || c === '&') {
      if (actual.trim()) partes.push(actual.trim());
      actual = '';
      if ((c === '|' || c === '&') && (sig === '|' || sig === '&')) i++;
    } else {
      actual += c;
    }
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

// Palabras de un tramo, sin comillas. Las comillas que parten un nombre
// («.e""nv») se juntan, como hace el shell.
function palabras(tramo) {
  return (tramo.match(/(?:'[^']*'|"(?:[^"\\]|\\.)*"|[^\s'"])+/g) ?? []).map((p) =>
    p.replace(/'([^']*)'|"((?:[^"\\]|\\.)*)"/g, (_, simple, doble) => simple ?? doble.replace(/\\(["\\$`])/g, '$1')),
  );
}

// Quita lo entrecomillado: el «>» de «<noreply@anthropic.com>» no es una redirección.
function sinComillas(texto) {
  return texto.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, '""');
}

// Quita solo lo que va entre comillas simples (ahí no se expande nada).
function sinComillasSimples(texto) {
  return texto.replace(/'[^']*'/g, "''");
}

// Redirección de salida real (>, >>, 1>, *>, &>); 2>&1 y >&2 no cuentan.
const REDIRECCION = /(^|[^<>=\w-])(\d|\*|&)?>>?(?!&)\s*[^\s&|;]/;

const INTERPRETE = /^(node|nodejs|deno|bun|tsx|ts-node|zx|python\d*(\.\d+)?|py|perl|ruby|php|awk|gawk|mawk|nawk)$/;
const SHELL = /^(bash|sh|zsh|dash|ksh|fish)$/;
const POWERSHELL = /^(powershell|pwsh)$/;
// Opciones de los intérpretes que ejecutan código suelto.
const CODIGO_SUELTO = /^(-e|-c|-p|-E|-r|--eval|--print|-pe|-ne|-pi|-i)$/;
// Código suelto que ejecuta comandos o escribe archivos.
const CODIGO_PELIGROSO =
  /child_process|\bexec(sync|file|filesync)?\s*\(|\bspawn(sync)?\s*\(|\bfork\s*\(|subprocess|os\.(system|popen|remove|unlink|rename|replace|rmdir|makedirs|mkdir|chmod)|\bsystem\s*\(|\bpopen|shutil|writefile|appendfile|createwritestream|\brmsync\b|\bunlink|\brename(sync)?\s*\(|copyfile|\bcpsync\b|\bmkdir|symlink|truncate|chmod|\.write_text|\.write_bytes|open\s*\([^)]*['"][wax+]|fs\.promises|deno\.(run|command|write|remove)|bun\.(spawn|write)|\$\.(spawn|exec)|\bprint\s*>|printf\s*>|\|\s*getline|\|&|`/i;

const BORRA = /^(rm|rmdir|del|erase|unlink|mv|move|remove-item|ri|move-item|mi)$/;
const ESCRIBE =
  /^(rm|rmdir|del|erase|unlink|mv|move|cp|copy|xcopy|robocopy|tee|touch|truncate|dd|chmod|chown|attrib|icacls|ln|mklink|ren|rename|install|set-content|add-content|out-file|new-item|remove-item|move-item|copy-item|rename-item|clear-content|set-itemproperty|sc|ac|ni|ri|mi|cpi|curl|wget|invoke-webrequest|iwr)$/;
const LEE =
  /^(cat|type|head|tail|less|more|ls|dir|wc|grep|egrep|fgrep|rg|findstr|diff|stat|file|get-content|gc|get-childitem|gci|select-string|sls|test-path|echo|pwd|which|where|get-location|sort|uniq|cut|tr|jq|basename|dirname|realpath|true|false)$/;
const GIT_LEE = /^(status|diff|log|show|ls-files|ls-tree|blame|rev-parse|add|commit|grep|cat-file|remote|fetch|branch|describe|shortlog|rev-list|reflog|show-ref|for-each-ref)$/;
const GIT_ESCRIBE = /^(checkout|restore|reset|rm|mv|stash|clean|switch|merge|rebase|cherry-pick|pull|format-patch|archive|worktree|submodule|notes|update-index|read-tree|checkout-index)$/;

// Comandos que esconden otro comando o escriben donde no se puede ver.
const SIEMPRE_BLOQUEADOS = {
  eval: 'eval ejecuta texto como comando',
  source: 'source ejecuta un script en este shell',
  '.': '«.» ejecuta un script en este shell',
  'invoke-expression': 'Invoke-Expression ejecuta texto como comando',
  iex: 'iex ejecuta texto como comando',
  'start-process': 'Start-Process lanza un proceso que la guardia no ve',
  saps: 'Start-Process lanza un proceso que la guardia no ve',
  start: 'start lanza un proceso que la guardia no ve',
  watch: 'watch repite un comando',
  parallel: 'parallel ejecuta comandos que la guardia no ve',
  at: 'at programa comandos',
  schtasks: 'schtasks programa comandos',
  crontab: 'crontab programa comandos',
  sudo: 'sudo eleva permisos',
  doas: 'doas eleva permisos',
  runas: 'runas cambia de usuario',
  su: 'su cambia de usuario',
  patch: 'patch escribe archivos desde un parche',
  unzip: 'descomprimir escribe archivos que la guardia no ve',
  '7z': 'descomprimir escribe archivos que la guardia no ve',
  '7za': 'descomprimir escribe archivos que la guardia no ve',
  'expand-archive': 'descomprimir escribe archivos que la guardia no ve',
  shopt: 'shopt cambia cómo el shell expande comodines',
  setopt: 'setopt cambia cómo el shell expande comodines',
};

// Envoltorios que se abren para revisar el comando de adentro. Devuelven el
// índice donde empieza el comando real.
function saltarEnvoltorio(p) {
  const cmd = nombre(p[0]);
  let i = 1;
  if (cmd === 'env') {
    while (i < p.length && (p[i].startsWith('-') || /^\w+=/.test(p[i]))) {
      if (/^\w+=/.test(p[i])) revisarAsignacion(p[i]);
      i += p[i] === '-u' || p[i] === '-C' || p[i] === '-S' ? 2 : 1;
    }
    return i;
  }
  if (cmd === 'command' || cmd === 'builtin' || cmd === 'exec' || cmd === 'nohup' || cmd === 'time' || cmd === 'stdbuf') {
    while (i < p.length && p[i].startsWith('-')) i++;
    return i;
  }
  if (cmd === 'nice' || cmd === 'ionice') {
    while (i < p.length && p[i].startsWith('-')) i += /^-n$|^-c$/.test(p[i]) ? 2 : 1;
    return i;
  }
  if (cmd === 'timeout') {
    while (i < p.length && p[i].startsWith('-')) i += /^-[sk]$/.test(p[i]) ? 2 : 1;
    return i + 1; // la duración
  }
  if (cmd === 'npx' || cmd === 'bunx' || (cmd === 'npm' && p[1] === 'exec') || (cmd === 'pnpm' && p[1] === 'dlx')) {
    i = cmd === 'npm' || cmd === 'pnpm' ? 2 : 1;
    while (i < p.length && p[i].startsWith('-')) i += /^(-p|--package)$/.test(p[i]) ? 2 : 1;
    if (p[i] === '--') i++;
    return i;
  }
  return 0;
}

function nombre(palabra) {
  return String(palabra ?? '')
    .toLowerCase()
    .replace(/\.exe$/, '')
    .replace(/@[\w.^~-]+$/, '') // npx paquete@versión
    .replace(/^.*[\\/]/, '') // /usr/bin/git → git
    .replace(/^\\+/, ''); // \git (salta alias) → git
}

function revisarAsignacion(asignacion) {
  const variable = asignacion.split('=')[0];
  if (/^git_/i.test(variable)) throw new Bloqueo(`la variable ${variable} cambia cómo funciona git (puede saltarse los hooks)`);
  if (/^(bash_env|env|ld_preload|node_options|pythonstartup)$/i.test(variable)) {
    throw new Bloqueo(`la variable ${variable} ejecuta código al arrancar un programa`);
  }
}

// --- Git ---------------------------------------------------------------------

// Claves de configuración que se pueden pasar con -c (no ejecutan nada).
const CONFIG_INOFENSIVA = /^(core\.pager|core\.quotepath|color\..+|i18n\..+|log\.\w+|diff\.(noprefix|renames|algorithm|mnemonicprefix)|column\.ui)$/i;

// git [-C dir] [-c clave=valor] [--opción] <subcomando> <resto>
function partesGit(p) {
  let i = 1;
  let dirC = null;
  const configs = [];
  while (i < p.length) {
    const x = p[i];
    if (x === '-C') {
      dirC = p[i + 1];
      i += 2;
    } else if (x === '-c') {
      configs.push(String(p[i + 1] ?? '').split('=')[0]);
      i += 2;
    } else if (/^--config-env(=|$)/.test(x)) {
      const valor = x.includes('=') ? x.slice(x.indexOf('=') + 1) : p[++i];
      configs.push(String(valor ?? '').split('=')[0]);
      i += 1;
    } else if (/^--(git-dir|work-tree|exec-path|namespace|super-prefix)(=|$)/.test(x)) {
      throw new Bloqueo(`la opción ${x.split('=')[0]} hace que git actúe sobre otra carpeta o con otro programa`);
    } else if (x.startsWith('-')) i += 1;
    else break;
  }
  return { sub: (p[i] ?? '').toLowerCase(), resto: p.slice(i + 1), dirC, configs };
}

// Opciones de git que escriben un archivo (diff --output, log -o, format-patch -o).
function salidasGit(resto) {
  const salidas = [];
  for (let i = 0; i < resto.length; i++) {
    const x = resto[i];
    if (/^--output(-directory)?=/.test(x) || /^-o./.test(x)) salidas.push(x.replace(/^--output(-directory)?=|^-o/, ''));
    else if (x === '-o' || x === '--output' || x === '--output-directory') salidas.push(resto[i + 1] ?? '');
  }
  return salidas;
}

function destinoMain(refspec, ramaHead) {
  let r = String(refspec).replace(/^\+/, '');
  if (r.includes(':')) r = r.slice(r.lastIndexOf(':') + 1);
  r = r.replace(/^refs\/heads\//i, '');
  if (/^head$/i.test(r)) r = ramaHead;
  return /^main$/i.test(r);
}

function reglasGit(p, cwd) {
  const { sub, resto, dirC, configs } = partesGit(p);
  const raiz = raizDe(dirC ? path.resolve(cwd, dirC) : cwd);
  const nombreRepo = raiz ? path.basename(raiz) : 'este repo';
  const permisoMain = tieneMarca(raiz, MARCA_PERMISO_MAIN);

  for (const clave of configs) {
    if (!CONFIG_INOFENSIVA.test(clave)) return `pasar la configuración ${clave} con -c o --config-env (solo se permiten core.pager, color.* y parecidas)`;
  }
  if (resto.some((x) => /^--no-v(e(r(i(fy?)?)?)?)?$/i.test(x))) return 'saltarse los hooks de git con --no-verify';
  if (sub === 'commit' && resto.some((x) => /^-[a-z]*n[a-z]*$/i.test(x) && !x.startsWith('--'))) {
    return 'saltarse los hooks de git (-n en commit equivale a --no-verify)';
  }
  if (sub === 'config') {
    const opciones = resto.filter((x) => x.startsWith('-'));
    const posicionales = resto.filter((x) => !x.startsWith('-'));
    const lee = opciones.some((x) => /^(--get|--get-all|--get-regexp|--list|-l|--show-origin|--show-scope|--name-only)$/.test(x)) || posicionales.length <= 1;
    if (!lee) {
      if (opciones.some((x) => /^--(global|system|file|blob|worktree)$|^-f$/.test(x))) return 'cambiar la configuración global o de otro archivo de git';
      const [clave, valor] = posicionales;
      const permitida = /^user\.(email|name)$/i.test(clave) || (/^core\.hookspath$/i.test(clave) && valor === '.githooks');
      if (!permitida) return `cambiar la configuración ${clave} de git (solo user.email, user.name y core.hooksPath .githooks)`;
    }
  }
  if (sub === 'apply' || sub === 'am') return `usar git ${sub} (escribe archivos desde un parche que la guardia no ve)`;
  if (sub === 'push' && resto.some((x) => /^(-f|--force|--force-with-lease|--force-if-includes)(=|$)/.test(x) || /^\+/.test(x))) return 'hacer force push';
  if (sub === 'reset' && resto.includes('--hard')) return 'usar git reset --hard (borra trabajo sin dejar rastro)';
  if (sub === 'clean' && resto.some((x) => /^-\w*f/.test(x))) return 'usar git clean -f (borra archivos sin dejar rastro)';
  if (sub === 'branch' && resto.some((x) => /^(-f|--force|-D)$/.test(x))) return 'mover o borrar ramas a la fuerza';
  if (sub === 'update-ref' || sub === 'symbolic-ref') return 'mover ramas a mano';

  // Lo de main solo aplica a los repos de código; coleccionismoApp/ trabaja en main.
  if (!esRepoCodigo(raiz)) return null;
  const rama = ramaActual(raiz);
  const sinPermiso = `El paso a main lo hace el usuario, o crea .claude/${MARCA_PERMISO_MAIN} para permitirlo (docs/BUCLE.md)`;

  if (sub === 'checkout' || sub === 'switch') {
    const hasta = resto.indexOf('--');
    const args = hasta === -1 ? resto : resto.slice(0, hasta);
    if (args.some((x) => x === '-' || x.startsWith('@{'))) return `volver a «la rama anterior» en ${nombreRepo}: nombra la rama`;
    const nombraMain = args.some((x) => /^(refs\/heads\/)?main$/i.test(x));
    if (nombraMain && args.some((x) => /^-[bBcC]$|^--(orphan|force-create)$/.test(x))) return `crear o reiniciar main en ${nombreRepo}`;
    if (nombraMain && !permisoMain) return `cambiarse a main en ${nombreRepo}. ${sinPermiso}`;
  }
  if (sub === 'push' && !permisoMain) {
    if (resto.some((x) => /^--(all|mirror|branches)$/.test(x))) return `subir todas las ramas de ${nombreRepo} (incluye main)`;
    const posicionales = [];
    for (let i = 0; i < resto.length; i++) {
      const x = resto[i];
      if (/^(-o|--push-option|--repo|--receive-pack|--exec)$/.test(x)) i++;
      else if (!x.startsWith('-')) posicionales.push(x);
    }
    const refspecs = posicionales.slice(1);
    if (refspecs.length === 0 && rama === 'main') return `subir main en ${nombreRepo} (estás en main). ${sinPermiso}`;
    if (refspecs.some((r) => destinoMain(r, rama))) return `subir a main en ${nombreRepo}. ${sinPermiso}`;
  }
  if (rama === 'main') {
    if (sub === 'merge' && permisoMain && resto.includes('--ff-only')) return null;
    if (/^(commit|merge|rebase|cherry-pick|am|revert|pull|reset|stash)$/.test(sub)) {
      return `hacer ${sub} estando en main en ${nombreRepo}. Se commitea solo en desarrollo; a main se pasa con merge --ff-only y el permiso del usuario`;
    }
  }
  return null;
}

// --- sed, find y xargs -------------------------------------------------------------

function analizarSed(p) {
  const args = p.slice(1);
  const enSitio = args.some((x) => /^--in-place/.test(x) || (/^-[a-zA-Z]*i/.test(x) && !x.startsWith('--')));
  const guiones = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-e' || args[i] === '--expression') guiones.push(args[++i] ?? '');
    else if (args[i] === '-f' || args[i] === '--file') throw new Bloqueo('sed -f ejecuta un guion de un archivo que la guardia no ve');
  }
  if (guiones.length === 0) {
    const primero = args.find((x) => !x.startsWith('-'));
    if (primero !== undefined) guiones.push(primero);
  }
  const guion = guiones.join('\n');
  if (/(^|[;{}\n])\s*[\d,$/!]*\s*e(\s|;|$)/.test(guion) || /(^|[;{}\n])\s*s(.).*?\2.*?\2[gpiImMw0-9]*e/.test(guion)) {
    throw new Bloqueo('el guion de sed usa el comando e, que ejecuta comandos');
  }
  const salidas = [];
  for (const m of guion.matchAll(/(?:^|[;{}\n])\s*[\d,$/!]*\s*[wW]\s+(\S+)/g)) salidas.push(m[1]);
  for (const m of guion.matchAll(/(?:^|[;{}\n])\s*s(.).*?\1.*?\1[gpiImMe0-9]*w\s*(\S+)/g)) salidas.push(m[2]);
  return { escribe: enSitio || salidas.length > 0, salidas };
}

function revisarFind(p) {
  if (p.some((x) => /^-(delete|fprint0?|fprintf|fls)$/.test(x))) return 'find con -delete o -fprint escribe o borra sin que la guardia vea qué';
  for (let i = 0; i < p.length; i++) {
    if (/^-(exec|execdir|ok|okdir)$/.test(p[i])) {
      const interno = nombre(p[i + 1]);
      if (!LEE.test(interno)) return `find -exec con ${interno} ejecuta un comando que la guardia no revisa (solo se permiten lecturas como grep o cat)`;
    }
  }
  return null;
}

function revisarXargs(p) {
  let i = 1;
  while (i < p.length && p[i].startsWith('-')) i += /^-[IdEnLPsa]$/.test(p[i]) ? 2 : 1;
  const interno = nombre(p[i]);
  if (!interno || !LEE.test(interno)) return `xargs con ${interno || 'su comando por defecto'} ejecuta algo que la guardia no revisa (solo se permiten lecturas como grep o cat)`;
  return null;
}

// --- Búsquedas recursivas en el shell ------------------------------------------------

function revisarBusquedaShell(cmd, p, cwd) {
  const args = p.slice(1);
  const excluyeEnv = args.some((x) => /^--exclude(-dir)?=.*\.env/.test(x) || /^!.*\.env/.test(x) || /^--glob=!.*\.env/.test(x)) || args.join(' ').includes('--exclude .env');
  let recursiva = false;
  if (/^(grep|egrep|fgrep)$/.test(cmd)) recursiva = args.some((x) => /^--(recursive|dereference-recursive)$|^-d$|^--directories=recurse$/.test(x) || (/^-[a-zA-Z]*[rR]/.test(x) && !x.startsWith('--')));
  else if (cmd === 'rg') recursiva = args.some((x) => /^--(hidden|no-ignore|no-ignore-vcs|no-ignore-dot|unrestricted)$|^-u+$|^-\.$/.test(x));
  else if (/^(get-childitem|gci|ls|dir)$/.test(cmd)) recursiva = args.some((x) => /^-r(ecurse)?$/i.test(x)) && args.some((x) => /^-(force|hidden)$/i.test(x));
  else if (cmd === 'findstr') recursiva = args.some((x) => /^\/s$/i.test(x));
  if (!recursiva || excluyeEnv) return null;
  const carpetas = args.filter((x) => !x.startsWith('-') && esCarpeta(path.resolve(cwd, x)));
  const revisar = carpetas.length ? carpetas : [cwd];
  if (revisar.some((d) => contieneEnv(path.resolve(cwd, d)))) {
    return `esa búsqueda recursiva recorre una carpeta con un .env. Agrega --exclude='.env*' (grep) o -g '!.env*' (rg), o busca en una subcarpeta sin .env`;
  }
  return null;
}

// --- Rutas en los argumentos -----------------------------------------------------

const ESPECIAL = /[*?[\]{}]/;
const VARIABLE = /\$|%\w+%/;

// Un argumento con comodines o llaves que podría alcanzar un archivo oculto
// (.env, .claude): el comodín está en una parte que empieza por punto o en la
// primera parte de la ruta, o hay llaves con una opción que empieza por punto.
function comodinPeligroso(arg) {
  if (!ESPECIAL.test(arg)) return false;
  if (/\{([^}]*,)?\.[^}]*\}/.test(arg)) return true;
  const partes = arg.replace(/\\/g, '/').split('/');
  const conComodin = partes.findIndex((parte) => ESPECIAL.test(parte));
  if (partes.slice(0, conComodin + 1).some((parte) => parte.startsWith('.') && parte !== '.' && parte !== '..')) return true;
  return conComodin === 0 || (conComodin === 1 && partes[0] === '');
}

// Para leer: el shell no expande * a archivos ocultos, así que solo preocupa
// un comodín en una parte que empieza por punto (.en*, .*) o llaves con una
// opción que empieza por punto ({.env,x}).
function comodinOculto(arg) {
  if (!ESPECIAL.test(arg)) return false;
  if (/\{([^}]*,)?\.[^}]*\}/.test(arg)) return true;
  return arg
    .replace(/\\/g, '/')
    .split('/')
    .some((parte) => ESPECIAL.test(parte) && parte.startsWith('.') && parte !== '.' && parte !== '..');
}

// --exclude=.env*, --exclude-dir=..., -g '!.env*', --glob=!.env*
const EXCLUSION_ENV = /^(--exclude(-dir)?=.*|--glob=!.*|!.*)$/;

function expandirHome(arg) {
  return arg.replace(/^~(?=$|[\\/])/, os.homedir());
}

function bajoClaude(rutaCanonica) {
  return /(^|\/)\.claude(\/|$)/.test(rutaCanonica);
}

// Revisa un tramo ya separado en palabras. ctx lleva el cwd, que siguen los cd.
function revisarTramo(p, tramo, ctx, profundidad) {
  // Asignaciones al inicio (VAR=valor comando).
  while (p.length && /^\w+=/.test(p[0])) {
    revisarAsignacion(p[0]);
    p = p.slice(1);
  }
  if (p.length === 0) return null;

  const salto = saltarEnvoltorio(p);
  if (salto > 0) {
    const interno = p.slice(salto);
    if (interno.length === 0) return null;
    return revisarTramo(interno, interno.join(' '), ctx, profundidad);
  }

  const cmd = nombre(p[0]);
  const sinCom = sinComillas(tramo);
  const tramoBajo = tramo.toLowerCase();

  if (SIEMPRE_BLOQUEADOS[cmd]) return `el agente no puede usar ${cmd}: ${SIEMPRE_BLOQUEADOS[cmd]}`;
  if (cmd === 'tar' && p.slice(1).some((x) => /^-?[a-z]*x/i.test(x) || x === '--extract' || x === '--get')) return 'el agente no puede descomprimir con tar: escribe archivos que la guardia no ve';
  if (cmd === '7z' || /^(x|e)$/.test(p[1] ?? '') && /^7z/.test(cmd)) return 'el agente no puede descomprimir';

  // Shells con -c y PowerShell -Command: se revisa el comando de adentro.
  if (SHELL.test(cmd) || POWERSHELL.test(cmd) || cmd === 'cmd') {
    const i = p.findIndex((x, k) => k > 0 && (/^-(c|command)$/i.test(x) || /^\/[ck]$/i.test(x)));
    if (p.some((x) => /^-(encodedcommand|enc|e|ec|file|f)$/i.test(x) && POWERSHELL.test(cmd))) return 'el agente no puede pasar a PowerShell código codificado o un archivo de script';
    if (i === -1) return `el agente no puede ejecutar un script con ${cmd}: la guardia no puede revisarlo. Ejecuta los comandos directamente o usa npm run`;
    return revisarComando(p.slice(i + 1).join(' '), ctx.cwd, profundidad + 1, ctx);
  }

  // Intérpretes: con un archivo se permiten (como npm run); con código suelto,
  // solo si el código no ejecuta comandos ni escribe archivos.
  if (INTERPRETE.test(cmd)) {
    if (cmd === 'node' && p[1] === '--test' && p.length > 2 && p.slice(2).every((x) => /\.test\.mjs$/i.test(x))) return null;
    const suelto = p.slice(1).some((x) => CODIGO_SUELTO.test(x)) || /^(awk|gawk|mawk|nawk)$/.test(cmd);
    // Un script del proyecto se ejecuta solo si está commiteado y sin cambios:
    // así lo que hace queda en el historial y se puede revisar.
    const script = suelto ? null : p.slice(1).find((x) => !x.startsWith('-'));
    if (script && /\.(m?js|cjs|ts|mts|py|rb|pl|php)$/i.test(script)) {
      const abs = path.resolve(ctx.cwd ?? process.cwd(), script);
      const r = raizRepo(abs);
      if (r && !(estaEnHead(r, abs) && sinCambios(r, abs))) {
        return `el agente no puede ejecutar ${script}: es nuevo o tiene cambios sin commitear. Si de verdad hace falta, commitea el script antes de ejecutarlo para que quede en el historial`;
      }
    }
    if (suelto) {
      const codigo = p.slice(1).join(' ');
      if (CODIGO_PELIGROSO.test(codigo)) return `el agente no puede ejecutar código suelto con ${cmd} que lanza comandos o escribe archivos. Usa comandos directos, que la guardia puede revisar`;
      if (MENCION.claude.test(codigo.toLowerCase()) || MENCION.marca.test(codigo.toLowerCase())) return 'el agente no puede tocar la configuración de Claude Code desde código suelto';
    }
  }

  if (cmd === 'find') {
    const motivo = revisarFind(p);
    if (motivo) return `el agente no puede usar ${motivo}`;
  }
  if (cmd === 'xargs') {
    const motivo = revisarXargs(p);
    if (motivo) return `el agente no puede usar ${motivo}`;
  }
  {
    const motivo = revisarBusquedaShell(cmd, p, ctx.cwd);
    if (motivo) return `el agente no puede hacer ${motivo}`;
  }

  // .env por comodines, llaves o comillas partidas (ya juntadas en palabras()).
  // Los patrones de exclusión (--exclude=.env*, -g '!.env*') sí se permiten.
  for (const x of p.slice(1)) {
    if (EXCLUSION_ENV.test(x)) continue;
    const limpio = x.replace(/\\/g, '');
    if (RE.env.test(normalizar(`/${limpio}`)) || MENCION.env.test(` ${limpio.toLowerCase()}`)) return 'el agente no puede nombrar un archivo .env; usa .env.example';
    if (comodinOculto(x)) {
      return `el agente no puede usar el comodín ${x}: podría alcanzar un .env o la configuración de Claude Code. Nombra los archivos`;
    }
  }

  // Configuración de Claude Code y permisos temporales nombrados en el texto.
  const lee = soloLee(cmd, p, sinCom);
  if ((MENCION.claude.test(tramoBajo) || MENCION.marca.test(tramoBajo)) && !lee) {
    return 'el agente no puede tocar la configuración de Claude Code, sus hooks ni los permisos temporales (.claude/permitir-*): los cambia el usuario';
  }

  if (/^(cd|pushd|set-location|sl|chdir)$/.test(cmd)) {
    const destino = p[1];
    if (destino === undefined || destino === '-') ctx.cwd = destino === '-' ? null : os.homedir();
    else if (VARIABLE.test(destino) || ESPECIAL.test(destino)) ctx.cwd = null;
    else ctx.cwd = path.resolve(ctx.cwd ?? '.', expandirHome(destino));
    return null;
  }

  let salidasSed = [];
  let escribeSed = false;
  if (cmd === 'sed') ({ escribe: escribeSed, salidas: salidasSed } = analizarSed(p));

  if (cmd === 'git') {
    const motivo = reglasGit(p, ctx.cwd ?? process.cwd());
    if (motivo) return `el agente no puede ${motivo}`;
  }

  const salidasGitArch = cmd === 'git' ? salidasGit(partesGit(p).resto) : [];
  const escribe = REDIRECCION.test(sinCom) || escribeSed || salidasGitArch.length > 0 || escribeComando(cmd, p);
  if (!escribe) return null;

  if (ctx.cwd === null) return 'el agente no puede escribir después de un cd a una carpeta que la guardia no conoce (variable, comodín o «cd -»). Usa rutas explícitas';
  if (bajoClaude(normalizar(rutaReal(ctx.cwd)))) return 'el agente no puede escribir dentro de .claude/: lo cambia el usuario';

  const borra = BORRA.test(cmd) || (cmd === 'git' && /^(rm|mv)$/.test(partesGit(p).sub));
  const candidatas = [
    ...p.slice(1).flatMap((x) => {
      if (/^-/.test(x)) return x.includes('=') ? [x.slice(x.indexOf('=') + 1)] : [];
      if (/^\w+=/.test(x)) return [x.slice(x.indexOf('=') + 1)]; // dd of=archivo
      return [x.replace(/^(\d|\*|&)?>>?/, '')];
    }),
    ...salidasSed,
    ...salidasGitArch,
  ].filter(Boolean);
  if (INTERPRETE.test(cmd)) candidatas.push(...(tramo.match(/[\w./\\~-]+\.\w+/g) ?? []));

  for (const o of candidatas) {
    if (VARIABLE.test(o)) return `el agente no puede escribir en ${o}: tiene una variable que la guardia no puede resolver. Escribe la ruta`;
    if (comodinPeligroso(o)) return `el agente no puede escribir con el comodín ${o}: podría alcanzar archivos ocultos o protegidos. Nombra los archivos`;
    const abs = path.resolve(ctx.cwd, expandirHome(o));
    const ruta = canonica(abs, ctx.cwd);
    if (RE.claude.test(ruta) || RE.marca.test(ruta) || bajoClaude(ruta)) {
      return 'el agente no puede escribir en .claude/ (configuración, hooks o permisos temporales): lo cambia el usuario';
    }
    const esTest = RE.test.test(ruta);
    const esMigracion = RE.migracion.test(ruta);
    if (borra && (esTest || esMigracion || RE.carpetaTests.test(ruta) || RE.carpetaMigraciones.test(ruta))) {
      return `el agente no puede borrar ni mover ${o} (tests o migraciones)`;
    }
    if (!(esTest || esMigracion || RE.configCalidad.test(ruta))) continue;
    const r = raizRepo(abs);
    if (r && estaEnHead(r, abs) && !(esTest && tieneMarca(r, MARCA_PERMISO_TESTS))) {
      return `el agente no puede escribir en ${o}: ya está commiteado (test, migración o configuración de calidad)`;
    }
  }
  return null;
}

function soloLee(cmd, p, sinCom) {
  if (REDIRECCION.test(sinCom)) return false;
  if (cmd === 'sed') {
    try {
      return !analizarSed(p).escribe;
    } catch {
      return false;
    }
  }
  if (LEE.test(cmd)) return !p.some((x) => /^(-o|--output)(=|$)/.test(x));
  if (cmd === 'node' && p[1] === '--test') return p.length > 2 && p.slice(2).every((x) => /\.test\.mjs$/i.test(x));
  if (cmd === 'git') {
    const { sub, resto } = partesGit(p);
    if (salidasGit(resto).length > 0) return false;
    if (sub === 'branch') return !resto.some((x) => /^-[dDmMfcC]$|^--(delete|move|force|copy)/.test(x));
    return GIT_LEE.test(sub);
  }
  return false;
}

function escribeComando(cmd, p) {
  if (ESCRIBE.test(cmd) || INTERPRETE.test(cmd)) return true;
  if (cmd === 'git') return GIT_ESCRIBE.test(partesGit(p).sub);
  if (cmd === 'cat' || cmd === 'echo' || LEE.test(cmd)) return p.some((x) => /^(-o|--output)(=|$)/.test(x));
  return false;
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
  { re: /\b(dotglob|globdots|nocaseglob)\b/, motivo: 'cambiar cómo el shell expande comodines' },
];

const PROFUNDIDAD_MAXIMA = 3;

export function revisarComando(comando, cwdInicial, profundidad = 0, ctxPadre = null) {
  if (typeof comando !== 'string') throw new Error('comando que no es texto');
  if (profundidad > PROFUNDIDAD_MAXIMA) return 'el agente no puede anidar tantos shells (bash -c dentro de bash -c...)';
  try {
    let texto = comando.replace(HEREDOC_COMMIT, '"mensaje"');
    texto = quitarHeredocs(texto);
    // Los patrones que excluyen .env de una búsqueda no cuentan como mención.
    const bajo = texto
      .toLowerCase()
      .replace(/--exclude(-dir)?=("[^"]*"|'[^']*'|\S+)/g, '')
      .replace(/(-g|--glob)(\s+|=)("!?[^"]*"|'!?[^']*'|!\S+)/g, '');

    if (/\$\(|`|<\(|>\(/.test(sinComillasSimples(texto))) {
      return 'el agente no puede usar $(...), comillas invertidas ni <(...): esconden otro comando. Para mensajes de commit usa el heredoc $(cat <<\'EOF\' ... EOF) o git commit -F archivo';
    }
    if (MENCION.env.test(bajo)) return 'el comando nombra un archivo .env. El agente no toca secretos; usa .env.example';
    for (const { re, motivo } of PROHIBIDOS) if (re.test(bajo)) return `el agente no puede ${motivo}`;

    const ctx = ctxPadre ?? { cwd: cwdInicial };
    for (const tramo of tramos(texto)) {
      const p = palabras(tramo);
      if (p.length === 0) continue;
      const motivo = revisarTramo(p, tramo, ctx, profundidad);
      if (motivo) return motivo;
    }
    return null;
  } catch (error) {
    if (error instanceof Bloqueo) return `el agente no puede seguir: ${error.message}`;
    throw error;
  }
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
  if (herramienta === 'Grep' || herramienta === 'Glob') return revisarBusqueda(herramienta, entrada, cwd);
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
