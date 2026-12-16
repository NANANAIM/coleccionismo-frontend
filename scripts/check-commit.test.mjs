// Tests del hook pre-commit que evita publicar datos sensibles (node --test).
// Se ejecutan con: npm run test:scripts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkAuthorEmail,
  checkCommit,
  checkPaths,
  scanAddedLines,
} from './check-commit.mjs';

const NOREPLY = '154558990+NANANAIM@users.noreply.github.com';

/** Diff mínimo de git (git diff --cached -U0) con líneas añadidas a un archivo. */
const diffFor = (file, lines) =>
  [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    '@@ -0,0 +1 @@',
    ...lines.map((line) => `+${line}`),
  ].join('\n');

describe('checkAuthorEmail', () => {
  it('acepta el correo privado de GitHub', () => {
    assert.deepEqual(checkAuthorEmail(NOREPLY), []);
  });

  it('rechaza un correo personal o institucional', () => {
    const problems = checkAuthorEmail('persona@universidad.example');
    assert.equal(problems.length, 1);
    assert.match(problems[0], /users\.noreply\.github\.com/);
  });

  it('rechaza un correo vacío', () => {
    assert.equal(checkAuthorEmail('').length, 1);
  });
});

describe('checkPaths', () => {
  it('acepta archivos normales y los .env.example', () => {
    assert.deepEqual(
      checkPaths(['src/main.ts', '.env.example', 'docs/MODELO_DATOS.md']),
      [],
    );
  });

  it('rechaza archivos de entorno reales', () => {
    for (const file of ['.env', '.env.local', 'apps/api/.env.production']) {
      assert.equal(checkPaths([file]).length, 1, file);
    }
  });

  it('rechaza certificados, claves y keystores', () => {
    const files = [
      'AuthKey_ABC123.p8',
      'certs/server.pem',
      'private.key',
      'ios/dist.p12',
      'android/app/release.keystore',
      'android/app/upload.jks',
      'ios/profile.mobileprovision',
      '.ssh/id_rsa',
      'id_ed25519',
    ];
    for (const file of files) assert.equal(checkPaths([file]).length, 1, file);
  });

  it('rechaza credenciales de Google y cuentas de servicio', () => {
    const files = [
      'google-services.json',
      'ios/GoogleService-Info.plist',
      'service-account.json',
      'keys/my-project-service-account-1234.json',
      'credentials.json',
    ];
    for (const file of files) assert.equal(checkPaths([file]).length, 1, file);
  });
});

describe('scanAddedLines', () => {
  it('no ve nada en código y valores de desarrollo local', () => {
    const diff = diffFor('.env.example', [
      'DATABASE_URL=postgres://vitivo:vitivo@localhost:5433/vitivo',
      'S3_SECRET_ACCESS_KEY=vitivo-dev-secret',
      'BETTER_AUTH_SECRET=',
    ]);
    assert.deepEqual(scanAddedLines(diff), []);
  });

  it('encuentra claves con formato conocido y dice archivo y tipo', () => {
    const cases = [
      // Armadas por partes para que este archivo no parezca contener una clave.
      [`-----BEGIN ${'PRIVATE'} KEY-----`, /clave privada/],
      [`-----BEGIN RSA ${'PRIVATE'} KEY-----`, /clave privada/],
      [`aws = "AKIA${'A'.repeat(16)}"`, /AWS/],
      [`token: ghp_${'a'.repeat(36)}`, /GitHub/],
      [`github_pat_${'a'.repeat(40)}`, /GitHub/],
      [`ANTHROPIC_API_KEY=sk-ant-api03-${'a'.repeat(40)}`, /Anthropic/],
      [`OPENAI_API_KEY=sk-proj-${'a'.repeat(40)}`, /OpenAI/],
      [`key: AIza${'a'.repeat(35)}`, /Google/],
      [`xoxb-${'1'.repeat(12)}-${'a'.repeat(24)}`, /Slack/],
      [`EXPO_TOKEN=${'a'.repeat(40)}`, /Expo/],
      [`STRIPE=sk_live_${'a'.repeat(24)}`, /Stripe/],
    ];
    for (const [line, kind] of cases) {
      const findings = scanAddedLines(diffFor('src/config.ts', [line]));
      assert.equal(findings.length, 1, line);
      assert.match(findings[0], /src\/config\.ts/);
      assert.match(findings[0], kind);
    }
  });

  it('no muestra el valor encontrado en el mensaje', () => {
    const secret = `ghp_${'z'.repeat(36)}`;
    const [finding] = scanAddedLines(diffFor('a.ts', [`t = '${secret}'`]));
    assert.doesNotMatch(finding, new RegExp(secret));
  });

  it('ignora las líneas quitadas y las de contexto', () => {
    const secret = `ghp_${'a'.repeat(36)}`;
    const diff = [
      'diff --git a/a.ts b/a.ts',
      '--- a/a.ts',
      '+++ b/a.ts',
      '@@ -1 +1 @@',
      `-old = '${secret}'`,
      ` context = '${secret}'`,
    ].join('\n');
    assert.deepEqual(scanAddedLines(diff), []);
  });

  it('no revisa package-lock.json (hashes de integridad)', () => {
    const diff = diffFor('package-lock.json', [
      `"integrity": "sha512-AKIA${'A'.repeat(16)}"`,
    ]);
    assert.deepEqual(scanAddedLines(diff), []);
  });
});

describe('checkCommit', () => {
  it('aprueba un commit limpio con el correo privado', () => {
    const result = checkCommit({
      email: NOREPLY,
      paths: ['src/a.ts'],
      diff: diffFor('src/a.ts', ['export const a = 1;']),
    });
    assert.deepEqual(result, { ok: true, problems: [] });
  });

  it('junta todos los problemas en una sola respuesta', () => {
    const result = checkCommit({
      email: 'persona@gmail.com',
      paths: ['.env', 'src/a.ts'],
      diff: diffFor('src/a.ts', [`k = 'ghp_${'a'.repeat(36)}'`]),
    });
    assert.equal(result.ok, false);
    assert.equal(result.problems.length, 3);
  });
});
