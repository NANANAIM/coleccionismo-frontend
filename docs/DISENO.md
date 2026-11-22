# Diseño de la interfaz

Dirección visual y de interacción de Vitivo. Consultar antes de cualquier tarea de pantallas, componentes o animación. Las decisiones de color y tipografía marcadas como «por definir» se cierran en la fase 0 con el usuario.

## Idea central

La app es un álbum. Lo que el usuario tiene se ve lleno y con color; lo que le falta se ve como una silueta gris que invita a completarla. Cada pantalla debe hacer evidente el progreso.

## Principios

1. **El contenido del usuario es el protagonista.** Fotos grandes, interfaz discreta alrededor.
2. **Una acción principal por pantalla**, siempre al alcance del pulgar.
3. **Cargar debe ser rápido:** el menor número posible de toques para agregar o marcar un ítem.
4. **Recompensa inmediata y breve:** la celebración dura menos de dos segundos y nunca bloquea.
5. **Nunca una pantalla vacía sin salida:** el estado vacío explica qué hacer y trae el botón para hacerlo.

## Navegación

Pestañas inferiores en móvil, barra lateral en web ancha:

| Pestaña | Contenido |
| --- | --- |
| Inicio | Plantilla de la semana, reto activo, progreso de mis colecciones |
| Explorar | Plantillas por categoría, popularidad y país; vitrinas públicas |
| Agregar | Botón central: nuevo ítem, nueva colección, escanear |
| Mis colecciones | Galerías y álbumes adoptados |
| Perfil | Nivel, logros destacados, álbum de logros, ajustes |

En la versión 1.1 se añade Círculos dentro de Explorar y un acceso a intercambios en el perfil.

## Tokens

Definir en `src/shared/theme/` y usar siempre desde ahí; ningún color ni tamaño suelto en los componentes.

**Implementación (fase 0):** los valores están en `src/shared/theme/tokens.ts`, TypeScript puro. Tailwind (NativeWind) construye su tema desde ahí y **reemplaza** sus escalas por las nuestras: `p-5`, `text-2xl` o `bg-red-500` no existen, solo las clases de los tokens (`p-4`, `text-body`, `bg-brand`, `min-h-touch`, `rounded-card`). Los colores son variables CSS (`--color-brand`) que `ThemeProvider` pone según el esquema claro u oscuro del sistema, así que una misma clase sirve en los dos temas y no hacen falta variantes `dark:`. Para usar un color fuera de Tailwind (navegación, barra de estado) se usa `rgb(palettes[esquema].brand)`.

**Paleta provisional** hasta que se decida la definitiva: marca índigo, acento ámbar, neutros grises, tengo verde, me falta gris y repetida violeta. La tipografía usa la del sistema. Cambiarlas es tocar solo `tokens.ts`.

- **Color:** por definir. Requisitos: un color de marca, un color de acento para celebraciones, grises neutros, y colores de estado (tengo, me falta, repetida) que se distingan también por icono. Tema claro y oscuro.
- **Tipografía:** por definir. Una familia para títulos y otra para texto; respetar el tamaño de letra del sistema.
- **Espaciado:** escala de 4 puntos (4, 8, 12, 16, 24, 32).
- **Radios:** 8 para campos, 12 para tarjetas, completo para chips.
- **Objetivo táctil mínimo:** 44 puntos.

## Componentes base

Botón, campo de texto, tarjeta de colección, tarjeta de ítem, celda de cuadrícula, barra de progreso, chip de estado, estado vacío, hoja inferior, aviso breve, insignia de logro.

## La cuadrícula de plantilla

Es la pantalla más importante del MVP.

- Celdas numeradas, agrupadas por sección.
- Un toque alterna «me falta» y «tengo»; mantener pulsado abre «repetida» con cantidad.
- Modo de selección múltiple para marcar un rango arrastrando.
- La barra de progreso de la sección y la del álbum se actualizan al instante.
- Botón de escanear número siempre visible.
- Fluida con 1.000 celdas en un Android de gama media.

## Sensación de juego

| Momento | Respuesta |
| --- | --- |
| Marcar un ítem | La silueta se llena con una animación corta, vibración leve y sonido suave |
| Completar una página | Destello en la sección y vibración media |
| Completar una colección | Confeti, tarjeta para compartir y experiencia ganada |
| Ganar un logro | Aviso con la barajita del logro, que se pega en el álbum de logros |
| Subir de nivel | Pantalla breve con el nuevo nombre de nivel |

- Respetar la preferencia del sistema de reducir movimiento: sin confeti ni rebotes, solo cambios de opacidad.
- Vibración, sonido y celebraciones se apagan en ajustes.

## Pantallas vacías

| Pantalla | Mensaje y acción |
| --- | --- |
| Mis colecciones | «Tu vitrina está vacía. Adopta una plantilla o crea tu primera colección.» |
| Explorar sin resultados | «Nadie ha creado esta plantilla. Créala tú y otros podrán adoptarla.» |
| Álbum de logros | «Tu primer logro está a un ítem de distancia.» |
| Colección sin ítems | «Agrega el primero con una foto.» |

## Lista de prueba del usuario

Para las tareas de interfaz que cierran con prueba manual:

- ¿Se entiende qué hacer sin leer instrucciones?
- ¿Marcar un ítem responde al instante?
- ¿La celebración gusta o estorba?
- ¿Algún botón queda lejos del pulgar o es difícil de tocar?
- ¿Se lee bien a pleno sol y con letra grande del sistema?
