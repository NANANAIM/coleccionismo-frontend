---
description: Crea una pantalla con sus cuatro estados, accesibilidad y textos en dos idiomas
argument-hint: "<nombre o descripción de la pantalla>"
---

Crea la pantalla "$ARGUMENTS" siguiendo las reglas del proyecto.

1. Lee `docs/DISENO.md` y ubica la historia de usuario relacionada en `../docs/PRODUCTO.md`.
2. Dime en pocas líneas qué mostrará, cuál es su acción principal y qué endpoints usa. Si un endpoint no está en el registro de contratos de `../PLAN.md`, detente y avísame.
3. Implementa:
   - la ruta en `src/app/` (solo compone);
   - la pantalla y sus componentes en `src/features/<funcionalidad>/ui/`;
   - los datos con un hook de TanStack Query en `application/`, usando el cliente generado;
   - cualquier regla o cálculo en `domain/`, con tests.
4. La pantalla debe tener los cuatro estados: cargando, vacío con sugerencia de acción, error con reintento y con datos.
5. Accesibilidad: etiqueta y rol en cada elemento táctil, objetivos de 44 puntos o más, contraste 4,5:1, nada que dependa solo del color, y respeto a la preferencia de reducir movimiento.
6. Textos: ninguno fijo en el componente; añadir las claves en español e inglés.
7. Estilos solo con los tokens del tema.
8. Tests: uno por estado con React Native Testing Library, consultando por rol y etiqueta accesible.
9. Comprueba cómo se ve en móvil y en web ancha.
10. Dime qué quedó hecho y qué debo probar yo en el teléfono.
