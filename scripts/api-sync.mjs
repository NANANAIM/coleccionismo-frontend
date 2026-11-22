// Copia el contrato del backend (../coleccionismo-backend/openapi.json) a este
// repo. La copia va a git: el CI de la app no tiene el backend y genera el
// cliente desde ella (npm run api:build).
import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(
  new URL('../../coleccionismo-backend/openapi.json', import.meta.url),
);
const target = fileURLToPath(new URL('../openapi.json', import.meta.url));

if (!existsSync(source)) {
  console.error(
    `No se encontró ${source}. Clona coleccionismo-backend al lado de este repo o copia openapi.json a mano.`,
  );
  process.exit(1);
}

copyFileSync(source, target);
console.log(`openapi.json actualizado desde ${source}`);
