# Bitácora de observaciones · coleccionismo-frontend

Historial de problemas encontrados y soluciones aplicadas durante el desarrollo de la app. Las entradas nuevas van arriba. No se borran entradas anteriores.

Tipos: `bug`, `entorno`, `librería`, `decisión`, `dependencia`, `solución temporal`.

## Plantilla

```
### AAAA-MM-DD · [Tipo] Título breve
- **Tarea:** referencia en PLAN.md (fase y tarea)
- **Problema:** qué pasó y cómo se detectó
- **Causa:** por qué ocurrió
- **Solución:** qué se hizo
- **Archivos / commit:** dónde quedó el cambio
- **Pendiente:** algo por revisar más adelante (opcional)
```

## Entradas

### 2026-11-22 · [bug] El tema oscuro en web no se aplicaba completo tras la hidratación
- **Tarea:** Fase 0 · TanStack Query, Zustand e i18n (detectado al probar en Chrome; el código es de la tarea de NativeWind y tokens)
- **Problema:** con el navegador en modo oscuro, la consola mostraba «A tree hydrated but some attributes of the server rendered HTML didn't match the client properties. This won't be patched up»: el contenedor raíz se quedaba con las variables de la paleta clara y la cabecera con la oscura
- **Causa:** `app.json` usa `web.output: "server"` y la página se genera en el servidor, que no conoce la preferencia del navegador. El servidor pintaba el tema claro y el cliente, al hidratar, el oscuro. React no corrige atributos distintos al hidratar
- **Solución:** `useAppColorScheme` (`src/shared/theme/use-app-color-scheme.ts`) devuelve el claro durante el render del servidor y el de la hidratación, y el del sistema justo después. Se usa `useSyncExternalStore` con `getServerSnapshot`, porque la regla `react-hooks/set-state-in-effect` no deja hacerlo con `useState` y `useEffect`. En iOS y Android no cambia nada
- **Comprobación:** en Chrome en modo oscuro, sin errores de hidratación, fondo `rgb(9, 9, 11)` y título `rgb(244, 244, 245)`. No hay test automático todavía: Jest llega en la tarea 5 y ahí se agrega
- **Archivos / commit:** `src/shared/theme/use-app-color-scheme.ts`, `src/shared/theme/theme-provider.tsx`

### 2026-11-22 · [dependencia] TanStack Query, Zustand e i18n
- **Tarea:** Fase 0 · TanStack Query, Zustand e i18n con español e inglés
- **Dependencias nuevas y motivo:** `@tanstack/react-query` 5.108.3 (datos del servidor con caché, decidido en `CLAUDE.md`); `zustand` 5.1.0 (estado local, decidido en `CLAUDE.md`; hoy guarda el idioma elegido); `i18next` 27.2.4 y `react-i18next` 18.0.3 (textos en español e inglés, claves con tipos y un hook para React); `expo-localization` 58.0.5 (módulo de Expo para leer los idiomas del dispositivo, versión del SDK 58)
- **Solución:** `src/shared/i18n/`: textos en `locales/es.ts` y `locales/en.ts` (`en` usa `satisfies Translations`, así que si le falta una clave no compila), claves con tipos por `i18next.d.ts` (comprobado: `t('home.nope')` da error de tipos), `resolveLanguage` elige el primer idioma del dispositivo que la app tenga o español, y `useLanguageStore` (Zustand) guarda la elección de la persona; si cambia, i18next cambia de idioma. Se usa `createInstance()` en lugar de la instancia por defecto para no tener avisos de `import/no-named-as-default-member`. `src/shared/query/`: `createQueryClient` (consultas con `staleTime` de 30 s y 2 reintentos; las mutaciones no se reintentan solas) y `QueryProvider`, que avisa a TanStack Query cuando la app vuelve al primer plano en iOS y Android (en web ya escucha el foco). La pantalla provisional y el título de la cabecera ya usan i18n
- **Problema:** el servidor de la web generaba la página en inglés (el idioma de Node) y el navegador, en español, la pintaba en español: «Hydration failed because the server rendered text didn't match the client». Se resolvió como el tema: en web el primer render usa español y `useDeviceLanguage` aplica el idioma real al montar. Comprobado con `curl` (la página del servidor sale en español) y en Chrome (sin errores de hidratación)
- **Entorno:** Metro no recogió varias veces los cambios en los archivos (seguía sirviendo la versión anterior, incluida la página del servidor). Se resolvió reiniciando con `npx expo start --clear` y cerrando antes el proceso que quedaba en el puerto 8081. Si una prueba en web muestra algo viejo, reiniciar así antes de buscar el error en el código
- **Comprobación:** tipos, lint, Prettier y expo-doctor (20/20). En Chrome (idioma `es-ES`): «Inicio», «Vitivo» y «Tu colección, como un álbum que se llena.». El bundle de Android compila y lleva los textos en inglés. No se probó a mano la app en inglés ni en un teléfono; los tests de `resolveLanguage` y del cambio de idioma llegan con Jest en la tarea 5
- **Pendiente:** guardar el idioma elegido entre sesiones cuando exista la pantalla de ajustes. El estado en línea de TanStack Query (`onlineManager`) en iOS y Android necesita un paquete de red; se agrega cuando haga falta trabajar sin conexión
- **Archivos / commit:** `src/shared/i18n/`, `src/shared/query/`, `src/app/`, `CLAUDE.md`

### 2026-11-22 · [dependencia] NativeWind 4 y tokens de diseño
- **Tarea:** Fase 0 · Estructura `src/app`, `src/features`, `src/shared`, `src/api`; NativeWind y tokens de diseño
- **Dependencias nuevas y motivo:** `nativewind` 4.2.7 (estilos con clases de Tailwind en iOS, Android y web, decidido en `CLAUDE.md`; la 5 sigue en candidata, `5.0.0-rc.1`, y no se usan candidatas) y `tailwindcss` 3.4.19 de desarrollo (NativeWind 4 exige Tailwind 3; es la última 3, etiqueta `v3-lts`). Traen `react-native-css-interop` 0.2.7
- **Solución:** los tokens viven en `src/shared/theme/tokens.ts`, en TypeScript puro: paleta clara y oscura, espaciado de 4 puntos, radios, tamaños de letra y objetivo táctil de 44. `tailwind-theme.ts` arma el tema de Tailwind desde ahí y **reemplaza** las escalas de Tailwind, así que solo existen las clases de los tokens (comprobado con el CLI de Tailwind: de `p-4 p-5 text-2xl text-body bg-red-500 bg-brand min-h-touch rounded-card rounded-xl` solo salen `p-4`, `text-body`, `bg-brand`, `min-h-touch` y `rounded-card`). Los colores son variables CSS (`--color-brand`) que `ThemeProvider` pone con `vars()` según `useColorScheme`, y también alimenta el tema de la navegación. Las carpetas `src/features`, `src/shared` y `src/api` llevan un README con sus reglas; las funcionalidades se crean cuando llega su primera tarea. ESLint hace cumplir las capas como en el backend: `domain` sin paquetes ni otras capas, `application` sin React Native, `infrastructure` ni `ui` (comprobado con archivos temporales que importaban lo prohibido: 4 errores esperados)
- **Decisión pendiente del usuario:** `docs/DISENO.md` deja color y tipografía «por definir». Se puso una paleta provisional (índigo, ámbar, grises; tengo verde, me falta gris, repetida violeta) que cumple los requisitos y tipografía del sistema. Cambiarla es tocar solo `tokens.ts`
- **Problema:** NativeWind 4.2.7 declara verificado hasta Expo SDK 57, no el 58. Se comprobó a mano: `expo export` para web y Android compila, el CSS web trae las clases (`bg-brand`, `p-4` a 16 px) y el bundle de Android las incluye
- **Problema:** en web, con `darkMode: 'media'` (el de por defecto), NativeWind lanzaba `Cannot manually set color scheme, as dark mode is type 'media'` desde un `MutationObserver`. Se puso `darkMode: 'class'`: no usamos variantes `dark:`, porque el esquema lo aplica `ThemeProvider` con variables
- **Problema:** el preset `nativewind/preset` no trae tipos («is not a module» en un `tailwind.config.ts`). La configuración queda en `tailwind.config.js` y carga el tema desde TypeScript (Tailwind usa jiti). TypeScript 6 exige tipos para `import '@/global.css'`: `env.d.ts` (sí va al repo) referencia `expo/types`, porque `expo-env.d.ts` lo genera `expo start` y está en `.gitignore`. Los tipos de `className` van en `nativewind-env.d.ts`, que NativeWind crea solo al arrancar Metro y también va al repo
- **Entorno:** al detener `expo start` desde Claude Code, el proceso de Node siguió escuchando en el puerto 8081 y el siguiente arranque falló («Port 8081 is being used»). Se cerró con `Stop-Process` sobre el dueño del puerto
- **Comprobación:** tipos, lint, Prettier y expo-doctor (20/20) sin errores. En Chrome con `expo start --web`: la pastilla sale `rgb(79, 70, 229)` con radio 9999 px y el título a 34 px, y las variables `--color-*` de la paleta clara están en la raíz. No se probó el tema oscuro en pantalla (el sistema está en claro) ni en un teléfono: eso llega con la tarea de EAS
- **Archivos / commit:** `src/shared/theme/`, `src/global.css`, `src/app/`, `babel.config.js`, `metro.config.js`, `tailwind.config.js`, `env.d.ts`, `eslint.config.js`, `src/*/README.md`, `docs/DISENO.md`, `CLAUDE.md`

### 2026-11-22 · [dependencia] Proyecto Expo SDK 58 con ESLint y Prettier
- **Tarea:** Fase 0 · Crear el proyecto con `create-expo-app` (plantilla con Expo Router), TypeScript estricto, ESLint y Prettier
- **Solución:** `create-expo-app` 5.0.0 con la plantilla `default` (Expo SDK 58.0.26, Expo Router 58.0.32, React Native 0.88.1, React 19.3.0, TypeScript 6.0.3). Se creó en una carpeta temporal y se copió al repo, porque `create-expo-app` no escribe en una carpeta con archivos. La plantilla ya trae las rutas en `src/app/`. Se quitaron los componentes y recursos de demostración (pestañas, iconos animados, logos de Expo y React), el script `reset-project` y `AGENTS.md` (lo que servía pasó a `CLAUDE.md`); quedan un `Stack` y una pantalla provisional con el nombre. Todas las versiones fijadas sin `~` ni `^`, y `.npmrc` con `save-exact=true`. `tsconfig.json` suma a `strict` las mismas opciones que el backend (`noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `useUnknownInCatchVariables`). Node 26 en `.nvmrc`, igual que el backend
- **Dependencias de desarrollo nuevas y motivo:** `eslint` 9.39.5 y `eslint-config-expo` 58.0.4 (reglas de React, hooks, imports y Expo; es la base que recomienda Expo); `typescript-eslint` 8.73.0 (reglas `strictTypeChecked` y `stylisticTypeChecked` con información de tipos, como en el backend); `prettier` 3.10.1 y `eslint-config-prettier` 10.1.8 (formato, con la misma `.prettierrc` del backend, y apagar las reglas de ESLint que chocan con él)
- **Problema:** ESLint 10 (el que usa el backend) no sirve: `eslint-plugin-react` 7.37.5 y `eslint-plugin-import` 2.32.0, que trae `eslint-config-expo`, solo admiten hasta ESLint 9. Se fijó la última 9 (9.39.5)
- **Problema:** `prettier --write .` reformateó `docs/DISENO.md` y los comandos de `.claude/`. Se restauraron con git y `*.md` va a `.prettierignore`: los documentos no los formatea Prettier
- **Problema:** `__dirname` no definido en `eslint.config.js`, porque la base de Expo declara globales de navegador. Se añadió un bloque para `*.config.js` con los globales de Node que usan
- **Entorno:** la red dio `ECONNRESET` dos veces durante `npm install` (descargas de 400 s o más por paquete). Se resolvió reintentando con `--fetch-retries=8 --fetch-timeout=900000`; si vuelve a pasar, usar esos parámetros
- **Comprobación:** `npm run typecheck`, `npm run lint` y `npm run format:check` sin errores; un archivo temporal con una promesa sin manejar dio el error `no-floating-promises`, así que las reglas con tipos están activas. `npx expo-doctor`: 20 de 20. `npx expo export` para web y para Android compila. No se abrió en un teléfono ni en iOS: eso llega con la tarea de EAS
- **Pendiente:** `npm audit` da 3 avisos moderados (GHSA-g3hv-75wg-m249, `minimatch` por `@expo/fingerprint`, que trae `expo`). La única corrección que propone es bajar a Expo 52. Se acepta hasta que Expo lo actualice; el CI auditará con `--audit-level=high`. `app.json` sigue con `web.output: "server"` de la plantilla; revisarlo al decidir dónde se aloja la web (vitrinas indexables)
- **Archivos / commit:** `package.json`, `package-lock.json`, `.npmrc`, `.nvmrc`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.gitignore`, `app.json`, `src/app/`, `assets/`, `CLAUDE.md`, `README.md`
