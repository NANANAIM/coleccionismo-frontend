# coleccionismo-frontend

App de Vitivo para iOS, Android y web, con un solo código. Lee también `../CLAUDE.md` para el contexto general y `../docs/` para producto, juego y estándares.

## Stack

- Expo (React Native) con Expo Router, TypeScript estricto.
- Datos del servidor: TanStack Query. Estado local: Zustand.
- Estilos: NativeWind 4 (Tailwind 3) con los tokens de `docs/DISENO.md`, definidos en `src/shared/theme/tokens.ts`. Solo existen las clases de los tokens; los colores cambian solos entre claro y oscuro (ver «Implementación» en `docs/DISENO.md`).
- Animación y juego: Reanimated, Skia, Expo Haptics y audio de Expo.
- Cámara: Expo Camera (códigos de barras) y OCR en el dispositivo para el número de las barajitas.
- Imágenes: Expo Image y compresión en el dispositivo antes de subir.
- Sesión: cliente de Better Auth para Expo, con el token en Expo Secure Store.
- Idiomas: español e inglés desde el inicio.
- Red: cliente tipado generado desde el OpenAPI de `coleccionismo-backend`.
- Pruebas: Jest y React Native Testing Library; Maestro para flujos completos.
- Builds, envíos y actualizaciones: EAS. Errores con Sentry, analítica con PostHog.

Usar la versión estable vigente del SDK de Expo al crear el proyecto y las versiones de paquetes que recomiende `npx expo install`.

## Estructura de carpetas

```
src/
  app/                    rutas de Expo Router (solo componen pantallas)
    (auth)/ (tabs)/ admin/
  features/
    auth/ collections/ templates/ game/ moderation/   (trades/ circles/ social/ en la 1.1)
      domain/             reglas puras en TypeScript (progreso, validaciones)
      application/        casos de uso y hooks de datos
      infrastructure/     llamadas a la API con el cliente generado
      ui/                 componentes y pantallas de la funcionalidad
  shared/
    ui/                   componentes base (botón, tarjeta, campo, estado vacío)
    i18n/                 textos en español e inglés
    theme/                tokens de diseño
  api/                    cliente generado desde OpenAPI (no editar a mano)
```

## Reglas

- **Nunca escribir a mano los tipos de la API:** regenerarlos con el comando de generación cuando el backend cambie un contrato. Única excepción: las rutas de autenticación `/auth/*` son de Better Auth y quedan fuera de `openapi.json`; se usan con el cliente de Better Auth para Expo, que trae sus propios tipos. Perfil y borrado de cuenta (`/me`, `/profiles/:alias`) sí van por el cliente generado. Los errores de los endpoints propios traen `{ code }`, que se traduce con i18n.
- **Las pantallas no contienen reglas de negocio.** El cálculo de progreso y las validaciones viven en `domain`, con tests.
- **Toda pantalla tiene cuatro estados:** cargando, vacío (con una sugerencia de acción), error (con reintento) y con datos.
- **Accesibilidad en cada pantalla:** etiqueta y rol para lector de pantalla, objetivos táctiles de 44 puntos o más, contraste 4,5:1, y nada que dependa solo del color. Ver `../docs/ESTANDARES.md`.
- **Ningún texto fijo en los componentes:** todo pasa por i18n, en español e inglés. Los textos están en `src/shared/i18n/locales/es.ts` y `en.ts`; las claves tienen tipos (`t('home.title')` falla al compilar si no existe) y `en.ts` debe tener todas las de `es.ts`. Español es el idioma por defecto.
- **Web con renderizado en servidor:** lo que depende del dispositivo (idioma, tema oscuro, tamaño de pantalla) no se conoce en el servidor. El primer render en web usa un valor fijo y el real se aplica al montar (ver `useDeviceLanguage` y `useAppColorScheme`); si no, React da error de hidratación.
- **La app nunca decide permisos.** Oculta lo que no corresponde, pero el backend es quien niega. No confiar en el rol guardado en el dispositivo para nada sensible.
- **Fotos:** comprimir a 300 KB o menos en el dispositivo y subir directo al almacenamiento con la URL prefirmada que da el backend.
- **Permisos del sistema** (cámara, fotos, notificaciones): pedirlos en el momento en que hacen falta, con un texto que explique para qué.
- **Juego:** la app muestra experiencia y logros que le entrega el servidor; nunca los calcula ni los envía. Las celebraciones no bloquean y se pueden apagar. Respetar la preferencia del sistema de reducir movimiento. Ver `../docs/JUEGO.md`.
- **Cuadrícula de plantillas:** debe ser fluida con 1.000 celdas; usar listas virtualizadas y actualizaciones optimistas.
- **Web:** las vitrinas públicas deben ser indexables por buscadores y abrir sin sesión.
- **Inicio de sesión:** el botón de Apple va junto al de Google, con la misma visibilidad. «Eliminar cuenta» siempre accesible desde ajustes.
- **Panel `/admin`:** solo web. La app móvil no incluye pantallas de moderación.
- Nunca añadir una dependencia sin anotar el motivo en `BITACORA.md`. Preferir módulos de Expo antes que librerías nativas de terceros.
- Nunca guardar secretos en la app: todo lo que va en el paquete es público.

## Testing

- Unitarias de `domain` y de hooks con Jest.
- Componentes con React Native Testing Library, consultando por rol y etiqueta accesible.
- Flujos completos con Maestro: registro, crear colección, adoptar plantilla y marcar ítems.
- Probar cada pantalla nueva en Android, iOS y web.

## Comandos

Expo SDK 58 (React Native 0.88, React 19.3, TypeScript 6.0). Node 26 (`.nvmrc`). Instalar paquetes con `npx expo install <paquete>`; `.npmrc` tiene `save-exact=true` para que queden fijados.

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo de Expo (`npm run android`, `npm run ios`, `npm run web` abren cada plataforma) |
| `npm run typecheck` | Tipos con `tsc --noEmit` |
| `npm run lint` / `npm run lint:fix` | ESLint (base de Expo + `typescript-eslint` estricto con tipos) |
| `npm run format` / `npm run format:check` | Prettier (los `.md` quedan fuera) |
| `npm test` / `npm run test:watch` | Jest con `jest-expo` y React Native Testing Library |
| `npm run test:cov` | Tests con cobertura y umbrales por capa (`domain` 90 %, `application` 80 %, por archivo) |
| `npm run api:check` | Regenera el cliente y falla si no coincide con `openapi.json` (lo usa el CI) |
| `npm run test:scripts` | Tests de los scripts de Node de `scripts/` con `node:test` (los hooks de git) |
| `npm run hooks:install` | Activa los hooks de `.githooks/` en este clon (`core.hooksPath`). Hacerlo una vez en cada clon nuevo |
| `npx expo-doctor` | Revisa dependencias y configuración de Expo |
| `npm run api:generate` | Copia `../coleccionismo-backend/openapi.json` a `openapi.json` y regenera el cliente en `src/api/generated/` (`api:sync` y `api:build` por separado) |
| `npm run build:dev:android` | Build de desarrollo de Android en la nube de EAS (APK interno). Después, `npm start` y abrir la app instalada en el teléfono, en la misma red Wi-Fi que la PC |

EAS: proyecto `@nananaim/vitivo`, identificador provisional `dev.vitivo.app`, perfiles en `eas.json`. `eas-cli` no va en el proyecto (lo pide `expo-doctor`): se usa `npx eas-cli@27.11.0`. Desde Claude Code, iniciar sesión con `npx eas-cli@27.11.0 login --device --non-interactive`, porque el inicio de sesión interactivo no funciona ahí. `npx expo install` ignora `save-exact`: cambiar a mano los `~` por la versión exacta.

Los tests van junto al código (`archivo.test.ts`), salvo los de las rutas: un archivo dentro de `src/app/` sería una ruta de Expo Router, así que van en `src/__tests__/app/`. React Native Testing Library 14 tiene `render` y `act` asíncronos: siempre con `await`.

CI (`.github/workflows/ci.yml`), en cada pull request y push a `desarrollo`: `npm audit --audit-level=high`, tipos, lint, Prettier, tests con umbrales de cobertura, tests de `scripts/`, comprobación del cliente generado y gitleaks sobre todo el historial.

**Protección de `main`.** En GitHub, `main` exige en verde los dos trabajos del CI (por su nombre: no renombrarlos sin cambiar la protección), sin force push ni borrado. En local, `.githooks/pre-push` (activado con `npm run hooks:install`) ejecuta `scripts/check-main-push.mjs`: si un push actualiza `main`, consulta con `gh run list --commit` el workflow `ci.yml` de ese commit y bloquea el push si no tiene una ejecución en verde, o si no se puede consultar. Por eso el paso a `main` es un merge con avance rápido del mismo commit que ya pasó el CI en `desarrollo`. No se salta con `--no-verify` salvo emergencia anotada en la bitácora. Necesita `gh auth login` en la máquina.

**Revisión antes de cada commit.** El repo es público. `.githooks/pre-commit` ejecuta `scripts/check-commit.mjs` y bloquea el commit si el correo del autor no es el privado de GitHub (`…@users.noreply.github.com`), si se agrega un `.env`, un certificado, una keystore o credenciales de Google, o si una línea agregada tiene forma de clave conocida (AWS, GitHub, Anthropic, OpenAI, Google, Slack, Expo, Stripe, claves privadas). Detrás están gitleaks en el CI y la protección contra secretos de GitHub. `scripts/check-commit.mjs` y `scripts/check-main-push.mjs` son iguales en los dos repos.

La documentación de Expo cambia en cada SDK: consultar la versión fijada (`https://docs.expo.dev/versions/v58.0.0/`) y no `latest`.

## Comandos de Claude en este repo

- `/siguiente`: siguiente tarea `[front]` de `../PLAN.md`.
- `/pantalla <nombre>`: crea una pantalla con sus cuatro estados, accesibilidad y textos en dos idiomas.

## Flujo en este repo

- Las tareas de este repo están marcadas `[front]` en `../PLAN.md`.
- Si una pantalla necesita un endpoint que no está en el registro de contratos de `../PLAN.md`, detenerse: el contrato se define primero desde la carpeta general.
- Trabajar siempre en la rama `desarrollo`; pasar a `main` solo lo probado y con confirmación del usuario (ver `../CLAUDE.md`).
- Registrar en `BITACORA.md` (en este repo) los problemas encontrados y sus soluciones antes de cerrar cada tarea.
- El usuario valida la sensación de la interfaz: toda tarea de animación, celebración o cuadrícula termina con una prueba manual suya en un teléfono.
- El plugin `playwright` no está instalado todavía; hace falta cuando haya versión web que probar (fase 2). Al llegar, instalarlo con `/plugin install playwright@anthropic-plugin-directory`, activarlo en `.claude/settings.local.json` y reiniciar la sesión. Ver `../PLUGINS.md`.
