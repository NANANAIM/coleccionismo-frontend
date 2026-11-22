import type { es } from './es';

type DeepStrings<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]>;
};

/** Forma de los textos: la de es.ts, con cualquier texto en cada clave. */
export type Translations = DeepStrings<typeof es>;
