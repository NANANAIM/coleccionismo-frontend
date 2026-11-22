// Comprueba que src/api/generated coincide con openapi.json: regenera el
// cliente y falla si git ve algún cambio o archivo nuevo. Si falla: ejecutar
// npm run api:build (o api:generate) y subir el resultado.
import { execFileSync, execSync } from 'node:child_process';

const paths = ['openapi.json', 'src/api/generated'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

// Los dos tienen que estar en git: un cliente nunca subido pasaría la comparación.
try {
  git(
    'ls-files',
    '--error-unmatch',
    'openapi.json',
    'src/api/generated/index.ts',
  );
} catch {
  console.error('openapi.json o src/api/generated no están en git.');
  process.exit(1);
}

execSync('npm run api:build', { stdio: 'inherit' });

const changes = git('status', '--porcelain', '--', ...paths).trim();
if (changes) {
  console.error(
    '\nEl cliente generado no coincide con openapi.json. Ejecuta npm run api:build y sube los cambios:\n',
  );
  console.error(changes);
  console.error(git('diff', '--', ...paths));
  process.exit(1);
}
console.log('El cliente generado coincide con openapi.json.');
