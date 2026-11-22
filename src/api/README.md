# Cliente de la API

- `generated/`: cliente tipado generado con `@hey-api/openapi-ts` desde `openapi.json` (en la raíz del repo, copia exacta del contrato del backend). **No se edita a mano.**
- `client-config.ts`: configuración del cliente (URL de la API desde `EXPO_PUBLIC_API_URL`). Es lo único escrito a mano aquí, y no contiene tipos de la API.

Cuando el backend cambia un contrato: `npm run api:generate` (copia `../coleccionismo-backend/openapi.json` y regenera) y se suben `openapi.json` y `src/api/generated/` en el mismo commit.

Las funciones del SDK (`healthControllerCheck`, …) se usan desde la capa `infrastructure` de cada funcionalidad, nunca directamente desde las pantallas.
