# Compartido

- `theme/`: tokens de diseño (`tokens.ts`, única fuente de colores, espaciado, radios y letra), el tema de Tailwind que sale de ellos y `ThemeProvider`, que aplica la paleta clara u oscura con variables CSS.
- `ui/`: componentes base (botón, tarjeta, campo, estado vacío). Se agregan cuando los usa una pantalla.
- `i18n/`: textos en español e inglés, idioma del dispositivo y preferencia de idioma (Zustand).
- `query/`: cliente y proveedor de TanStack Query.
