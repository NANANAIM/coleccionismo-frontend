---
description: Toma la siguiente tarea [front] pendiente de PLAN.md y la ejecuta de principio a fin
argument-hint: "[opcional: texto de una tarea específica]"
---

Ejecuta la siguiente tarea de la app (coleccionismo-frontend) siguiendo el flujo del proyecto.

## 1. Elegir la tarea

- Lee `../PLAN.md`.
- Si se indicó una tarea en los argumentos ("$ARGUMENTS"), usa esa. Si no, toma la **primera tarea sin marcar (`- [ ]`) con la etiqueta `[front]`** en la fase abierta más temprana (la primera fase que tenga tareas sin marcar).
- Si la tarea necesita un endpoint, comprueba que su contrato está en el registro de contratos de `../PLAN.md` y que el backend ya lo implementó. Si falta, **detente** y avísame: primero va la tarea `[general]` o `[back]` correspondiente.
- Si la tarea pertenece a la versión 1.1 o 2.0 y el MVP tiene tareas abiertas, avísame antes de seguir.
- Si no quedan tareas `[front]` en la fase abierta, avísame y no continúes.
- Dime qué tarea vas a hacer y espera mi confirmación antes de empezar.

## 2. Preparar

- Verifica que estás en la rama `desarrollo` (`git branch --show-current`). Si no, cámbiate con `git checkout desarrollo`. Nunca trabajes sobre `main`.
- Revisa `BITACORA.md` por observaciones previas relacionadas con la tarea.
- Si el backend cambió un contrato, regenera el cliente tipado antes de empezar.
- Lee `docs/DISENO.md` para tareas de interfaz y `../docs/JUEGO.md` para tareas de experiencia, logros o celebraciones.

## 3. Implementar

- Planifica brevemente la implementación antes de escribir código.
- Escribe primero los tests de `domain` y de componentes, luego la implementación, cuando aplique.
- Para una pantalla nueva usa `/pantalla`.
- Mantén la tarea pequeña: si resulta más grande de lo esperado, propón dividirla en `../PLAN.md` antes de seguir.

## 4. Verificar (definición de terminado)

- Sin errores de tipos, lint sin errores, tests pasando.
- Probado en Android, iOS y web (lo que esté disponible; dime qué no pudiste probar).
- Pantallas nuevas con sus cuatro estados, etiquetas de accesibilidad y textos en español e inglés.
- Si la tarea es de animación, celebración, cuadrícula o escaneo, prepárame el build y la lista de prueba de `docs/DISENO.md`, y espera mi opinión antes de cerrarla.
- Si algo falla, corrígelo antes de continuar.

## 5. Cerrar

- Registra en `BITACORA.md` cualquier problema encontrado y su solución (bugs, errores de entorno, comportamientos inesperados de Expo o de una librería, dependencias nuevas, decisiones). Si no hubo nada relevante, no agregues entrada.
- Marca la tarea como `- [x]` en `../PLAN.md`.
- Si tomaste una decisión de diseño nueva, anótala en `docs/DISENO.md` o en `CLAUDE.md`.
- Haz commit en `desarrollo` con formato Conventional Commits y `git push origin desarrollo`.

## 6. Reportar

- Resume en pocas líneas qué hiciste, qué se probó y qué quedó registrado en la bitácora.
- Pregúntame si quiero pasar la tarea a `main`. Solo si confirmo: `git checkout main`, `git merge desarrollo`, `git push origin main` y `git checkout desarrollo`.
- Indica cuál sería la siguiente tarea.
