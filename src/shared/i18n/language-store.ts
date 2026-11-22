import { create } from 'zustand';

import type { Language } from './language';

interface LanguageState {
  /** Idioma elegido por la persona; null sigue el idioma del dispositivo. */
  chosen: Language | null;
  choose: (language: Language | null) => void;
}

// Estado local (Zustand). Todavía no se guarda entre sesiones: se hará cuando
// exista la pantalla de ajustes.
export const useLanguageStore = create<LanguageState>()((set) => ({
  chosen: null,
  choose: (language) => {
    set({ chosen: language });
  },
}));
