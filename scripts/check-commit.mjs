// Revisión previa a cada commit (hook .githooks/pre-commit).
//
// Los repos son públicos, así que todo lo que entra en un commit queda a la
// vista. Este script bloquea el commit si:
//   - el correo del autor no es el privado de GitHub (…@users.noreply.github.com);
//   - se agrega un archivo que no debe subirse nunca (.env, certificados,
//     keystores, credenciales de Google o de cuentas de servicio);
//   - una línea agregada tiene la forma de una clave conocida.
// Es una primera barrera rápida. Detrás están gitleaks en el CI y la
// protección contra secretos de GitHub (secret scanning y push protection).
//
// Se activa una vez por clon con: npm run hooks:install
// Este archivo es igual en coleccionismo-backend y coleccionismo-frontend.
import { execFileSync } from 'node:child_process';

const NOREPLY_SUFFIX = '@users.noreply.github.com';

/** Archivos que nunca se suben (se comparan con el nombre del archivo). */
const FORBIDDEN_FILES = [
  {
    test: (name) => /^\.env(\..+)?$/.test(name) && name !== '.env.example',
    reason: 'archivo de entorno con valores reales (solo se sube .env.example)',
  },
  {
    test: (name) =>
      /\.(pem|key|p8|p12|pfx|jks|keystore|mobileprovision)$/i.test(name),
    reason: 'certificado, clave o keystore',
  },
  {
    test: (name) => /^id_(rsa|dsa|ecdsa|ed25519)$/.test(name),
    reason: 'clave SSH privada',
  },
  {
    test: (name) =>
      /^(google-services\.json|GoogleService-Info\.plist|credentials\.json)$/i.test(
        name,
      ) || /service-account.*\.json$/i.test(name),
    reason: 'credenciales de Google o de una cuenta de servicio',
  },
];

/** Formas de claves conocidas. Se informa la primera que coincide en cada línea. */
const SECRET_PATTERNS = [
  { kind: 'clave privada', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { kind: 'clave de AWS', regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: 'token de GitHub', regex: /\bgh[pousr]_[A-Za-z0-9]{36,}/ },
  { kind: 'token de GitHub', regex: /\bgithub_pat_[A-Za-z0-9_]{22,}/ },
  { kind: 'clave de Anthropic', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  {
    kind: 'clave de OpenAI',
    regex: /\bsk-(?!ant-)(proj-|svcacct-)?[A-Za-z0-9_-]{20,}/,
  },
  { kind: 'clave de Google', regex: /\bAIza[0-9A-Za-z_-]{35}/ },
  { kind: 'token de Slack', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  {
    kind: 'token de Expo',
    regex: /\bEXPO_TOKEN\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/,
  },
  { kind: 'clave de Stripe', regex: /\b[sr]k_live_[A-Za-z0-9]{20,}/ },
];

/** Archivos cuyo contenido no se revisa (hashes que parecen claves). */
const SKIP_CONTENT = new Set(['package-lock.json']);

const baseName = (path) => path.split('/').pop() ?? path;

/** El autor debe usar el correo privado de GitHub. */
export function checkAuthorEmail(email) {
  if (email.endsWith(NOREPLY_SUFFIX)) return [];
  return [
    `El correo del autor (${email || 'vacío'}) quedaría público. Usa el privado de GitHub: git config user.email "<id>+<usuario>${NOREPLY_SUFFIX}"`,
  ];
}

/** Archivos agregados o cambiados que no deben subirse. */
export function checkPaths(paths) {
  const problems = [];
  for (const path of paths) {
    const rule = FORBIDDEN_FILES.find(({ test }) => test(baseName(path)));
    if (rule)
      problems.push(
        `${path}: ${rule.reason}. Sácalo del commit y agrégalo a .gitignore`,
      );
  }
  return problems;
}

/**
 * Busca claves en las líneas agregadas de un diff (git diff --cached -U0).
 * El mensaje dice archivo, línea y tipo, nunca el valor encontrado.
 */
export function scanAddedLines(diff) {
  const findings = [];
  let file = null;
  let lineNumber = 0;

  for (const line of diff.split(/\r?\n/)) {
    if (line.startsWith('+++ ')) {
      file = line.startsWith('+++ b/') ? line.slice(6) : null;
      continue;
    }
    if (line.startsWith('--- ') || line.startsWith('diff --git')) continue;

    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      lineNumber = Number(hunk[1]);
      continue;
    }

    if (line.startsWith('+')) {
      if (file && !SKIP_CONTENT.has(baseName(file))) {
        const match = SECRET_PATTERNS.find(({ regex }) => regex.test(line));
        if (match) {
          findings.push(
            `${file}:${lineNumber}: posible ${match.kind}. Si es un secreto real, sácalo del commit y cámbialo en el servicio (rotarlo)`,
          );
        }
      }
      lineNumber += 1;
    } else if (line.startsWith(' ')) {
      lineNumber += 1;
    }
  }
  return findings;
}

/** Revisión completa de un commit. */
export function checkCommit({ email, paths, diff }) {
  const problems = [
    ...checkAuthorEmail(email),
    ...checkPaths(paths),
    ...scanAddedLines(diff),
  ];
  return { ok: problems.length === 0, problems };
}

const git = (args) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

if (import.meta.main) {
  // GIT_AUTHOR_IDENT respeta git config y las variables GIT_AUTHOR_*.
  const ident = git(['var', 'GIT_AUTHOR_IDENT']);
  const email = /<([^>]*)>/.exec(ident)?.[1] ?? '';
  const paths = git([
    'diff',
    '--cached',
    '--name-only',
    '--diff-filter=ACMR',
    '-z',
  ])
    .split('\0')
    .filter((path) => path.length > 0);
  const diff = git(['diff', '--cached', '-U0', '--no-color', '--no-ext-diff']);

  const result = checkCommit({ email, paths, diff });
  if (!result.ok) {
    console.error('\nCommit bloqueado (revisión de datos sensibles):');
    for (const problem of result.problems) console.error(`  - ${problem}`);
    console.error('');
    process.exit(1);
  }
}
