import 'i18next';

import type { es } from './locales/es';

// Claves de traducción con tipos: t('home.title') se comprueba al compilar.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof es };
  }
}
