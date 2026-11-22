import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { useEffect } from 'react';
import { initReactI18next } from 'react-i18next';
import { Platform } from 'react-native';

import { defaultLanguage, resolveLanguage, type Language } from './language';
import { useLanguageStore } from './language-store';
import { en } from './locales/en';
import { es } from './locales/es';

export const resources = {
  es: { translation: es },
  en: { translation: en },
} as const;

export function deviceLanguage(): Language {
  return resolveLanguage(getLocales().map((locale) => locale.languageCode));
}

function currentLanguage(): Language {
  return useLanguageStore.getState().chosen ?? deviceLanguage();
}

export const i18next = createInstance();

void i18next.use(initReactI18next).init({
  resources,
  // En web la página se genera en el servidor, que no conoce el idioma del
  // navegador: el primer render usa el idioma por defecto en los dos lados
  // (si no, React da error de hidratación) y useDeviceLanguage aplica el del
  // dispositivo al montar. En iOS y Android se usa directamente.
  lng: Platform.OS === 'web' ? defaultLanguage : currentLanguage(),
  fallbackLng: defaultLanguage,
  // React ya escapa los textos.
  interpolation: { escapeValue: false },
  // Recursos en el paquete: se inicializa de forma síncrona.
  initAsync: false,
});

/** Aplica el idioma elegido por la persona o, si no eligió, el del dispositivo. */
export function applyCurrentLanguage(): Promise<unknown> {
  return i18next.changeLanguage(currentLanguage());
}

useLanguageStore.subscribe(() => {
  void applyCurrentLanguage();
});

/** Aplica el idioma elegido o el del dispositivo después de montar (necesario en web). */
export function useDeviceLanguage(): void {
  useEffect(() => {
    void applyCurrentLanguage();
  }, []);
}
