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
