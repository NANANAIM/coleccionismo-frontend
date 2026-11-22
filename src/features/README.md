# Funcionalidades

Una carpeta por funcionalidad (`auth`, `collections`, `templates`, `game`, `moderation`; `trades`, `circles` y `social` en la 1.1). Se crea cuando llega su primera tarea en `../../../PLAN.md`, no antes.

Cada funcionalidad tiene cuatro capas (`../../../docs/adr/ADR-001-arquitectura-general.md`):

| Capa | Contiene | Puede importar |
|---|---|---|
| `domain/` | Reglas puras en TypeScript (progreso, validaciones) con sus tests | Solo otros archivos de `domain` |
| `application/` | Casos de uso y hooks de datos (TanStack Query, Zustand) | `domain`, React y paquetes de estado; nunca React Native, `infrastructure` ni `ui` |
| `infrastructure/` | Llamadas a la API con el cliente generado (`src/api`) | Todo lo anterior |
| `ui/` | Componentes y pantallas de la funcionalidad | Todo lo anterior y `src/shared` |

ESLint hace cumplir las dos primeras filas (`no-restricted-imports` en `eslint.config.js`). Las rutas de `src/app` solo componen pantallas de `ui/`.
