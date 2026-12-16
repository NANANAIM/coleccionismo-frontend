// Tests del hook pre-push que protege main (node --test).
// Se ejecutan con: npm run test:scripts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkPush,
  evaluateRuns,
  parsePushUpdates,
} from './check-main-push.mjs';

const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);
const ZERO = '0'.repeat(40);

const line = (localRef, localSha, remoteRef, remoteSha = SHA_B) =>
  `${localRef} ${localSha} ${remoteRef} ${remoteSha}`;

const success = { status: 'completed', conclusion: 'success' };
const failure = { status: 'completed', conclusion: 'failure' };
const running = { status: 'in_progress', conclusion: '' };

describe('parsePushUpdates', () => {
  it('lee una línea por referencia e ignora las vacías', () => {
    const stdin = [
      line('refs/heads/main', SHA_A, 'refs/heads/main'),
      '',
      line('refs/heads/desarrollo', SHA_B, 'refs/heads/desarrollo'),
      '',
    ].join('\n');

    assert.deepEqual(parsePushUpdates(stdin), [
      {
        localRef: 'refs/heads/main',
        localSha: SHA_A,
        remoteRef: 'refs/heads/main',
        remoteSha: SHA_B,
      },
      {
        localRef: 'refs/heads/desarrollo',
        localSha: SHA_B,
        remoteRef: 'refs/heads/desarrollo',
        remoteSha: SHA_B,
      },
    ]);
  });

  it('acepta finales de línea de Windows', () => {
    const stdin = `${line('refs/heads/main', SHA_A, 'refs/heads/main')}\r\n`;
    assert.equal(parsePushUpdates(stdin)[0]?.remoteSha, SHA_B);
  });
});

describe('evaluateRuns', () => {
  it('aprueba si alguna ejecución del CI terminó en verde', () => {
    assert.equal(evaluateRuns([failure, success]).ok, true);
  });

  it('bloquea si no hay ninguna ejecución del CI para el commit', () => {
    const result = evaluateRuns([]);
    assert.equal(result.ok, false);
    assert.match(result.reason, /no tiene ejecuciones del CI/);
  });

  it('bloquea si el CI sigue en curso', () => {
    const result = evaluateRuns([running]);
    assert.equal(result.ok, false);
    assert.match(result.reason, /en curso/);
  });

  it('bloquea si el CI falló', () => {
    const result = evaluateRuns([failure]);
    assert.equal(result.ok, false);
    assert.match(result.reason, /no pasó/);
  });
});

describe('checkPush', () => {
  const runsBySha = (table) => (sha) => table[sha] ?? [];

  it('deja pasar sin consultar el CI si el push no toca main', () => {
    const stdin = line('refs/heads/desarrollo', SHA_A, 'refs/heads/desarrollo');
    const getRuns = () => {
      throw new Error('no debería consultar el CI');
    };

    assert.deepEqual(checkPush(stdin, getRuns), { ok: true, messages: [] });
  });

  it('deja pasar a main un commit con el CI en verde', () => {
    const stdin = line('refs/heads/main', SHA_A, 'refs/heads/main');

    const result = checkPush(stdin, runsBySha({ [SHA_A]: [success] }));

    assert.equal(result.ok, true);
  });

  it('bloquea a main un commit sin CI en verde y nombra el commit', () => {
    const stdin = line('refs/heads/main', SHA_A, 'refs/heads/main');

    const result = checkPush(stdin, runsBySha({ [SHA_A]: [failure] }));

    assert.equal(result.ok, false);
    assert.match(result.messages.join('\n'), /aaaaaaa/);
  });

  it('bloquea aunque el destino main venga desde otra rama local', () => {
    const stdin = line('refs/heads/desarrollo', SHA_A, 'refs/heads/main');

    assert.equal(checkPush(stdin, runsBySha({})).ok, false);
  });

  it('bloquea el borrado de main', () => {
    const stdin = line('(delete)', ZERO, 'refs/heads/main');

    const result = checkPush(stdin, runsBySha({}));

    assert.equal(result.ok, false);
    assert.match(result.messages.join('\n'), /borrar main/);
  });

  it('bloquea si no se puede consultar el CI (gh sin sesión o sin red)', () => {
    const stdin = line('refs/heads/main', SHA_A, 'refs/heads/main');
    const getRuns = () => {
      throw new Error('gh: not logged in');
    };

    const result = checkPush(stdin, getRuns);

    assert.equal(result.ok, false);
    assert.match(result.messages.join('\n'), /No se pudo consultar el CI/);
  });

  it('bloquea todo el push si una de varias referencias a main falla', () => {
    const stdin = [
      line('refs/heads/desarrollo', SHA_B, 'refs/heads/desarrollo'),
      line('refs/heads/main', SHA_A, 'refs/heads/main'),
    ].join('\n');

    const result = checkPush(stdin, runsBySha({ [SHA_A]: [running] }));

    assert.equal(result.ok, false);
  });
});
