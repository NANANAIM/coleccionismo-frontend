// Protección local de main (../BITACORA.md, 2026-12-16).
//
// GitHub no permite proteger ramas en repos privados con cuenta gratuita, así
// que este script lo hace desde el hook pre-push (.githooks/pre-push): si el
// push actualiza main, exige que cada commit que se sube tenga una ejecución
// del CI (workflow ci.yml) terminada en verde en GitHub. El CI corre al subir
// a desarrollo, por eso el paso a main es un merge con avance rápido del mismo
// commit.
//
// Se activa una vez por clon con: npm run hooks:install
// Se puede saltar con git push --no-verify, solo en una emergencia y anotándolo
// en la bitácora.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAIN_REF = 'refs/heads/main';
const ZERO_SHA = /^0+$/;
const CI_WORKFLOW = 'ci.yml';

/** Lee las líneas que git pasa al hook: «ref-local sha-local ref-remota sha-remoto». */
export function parsePushUpdates(stdin) {
  return stdin
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [localRef, localSha, remoteRef, remoteSha] = line.split(/\s+/);
      return { localRef, localSha, remoteRef, remoteSha };
    });
}

/** Decide si las ejecuciones del CI de un commit permiten subirlo a main. */
export function evaluateRuns(runs) {
  if (runs.some((run) => run.conclusion === 'success')) {
    return { ok: true, reason: 'CI en verde' };
  }
  if (runs.length === 0) {
    return {
      ok: false,
      reason:
        'no tiene ejecuciones del CI. Súbelo primero a desarrollo y espera a que el CI termine en verde',
    };
  }
  if (runs.some((run) => run.status !== 'completed')) {
    return {
      ok: false,
      reason: 'tiene el CI en curso. Espera a que termine en verde',
    };
  }
  return {
    ok: false,
    reason: 'no pasó el CI. Corrígelo en desarrollo antes de pasarlo a main',
  };
}

/**
 * Revisa todo el push. getRuns(sha) devuelve las ejecuciones del CI de ese
 * commit y puede lanzar un error si no se pueden consultar.
 */
export function checkPush(stdin, getRuns) {
  const messages = [];
  let ok = true;

  for (const update of parsePushUpdates(stdin)) {
    if (update.remoteRef !== MAIN_REF) continue;

    if (ZERO_SHA.test(update.localSha)) {
      ok = false;
      messages.push('No se permite borrar main.');
      continue;
    }

    const shortSha = update.localSha.slice(0, 7);
    try {
      const result = evaluateRuns(getRuns(update.localSha));
      if (!result.ok) {
        ok = false;
        messages.push(`El commit ${shortSha} ${result.reason}.`);
      }
    } catch (error) {
      ok = false;
      const detail = error instanceof Error ? error.message : String(error);
      messages.push(
        `No se pudo consultar el CI del commit ${shortSha} con gh (${detail.trim()}). Comprueba la conexión y gh auth status.`,
      );
    }
  }

  return { ok, messages };
}

/** Ejecuciones del workflow de CI para un commit, consultadas con GitHub CLI. */
function getRunsWithGh(sha) {
  const output = execFileSync(
    'gh',
    [
      'run',
      'list',
      '--workflow',
      CI_WORKFLOW,
      '--commit',
      sha,
      '--limit',
      '20',
      '--json',
      'status,conclusion',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return JSON.parse(output);
}

if (import.meta.main) {
  const result = checkPush(readFileSync(0, 'utf8'), getRunsWithGh);
  if (!result.ok) {
    console.error('\nPush a main bloqueado (protección local de main):');
    for (const message of result.messages) console.error(`  - ${message}`);
    console.error('');
    process.exit(1);
  }
}
