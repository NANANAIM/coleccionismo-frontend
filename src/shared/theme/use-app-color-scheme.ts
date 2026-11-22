import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import type { ColorScheme } from './tokens';

const subscribe = () => () => undefined;

/**
 * Esquema de color de la app. En web la página se genera en el servidor, que
 * no conoce la preferencia del navegador: el render del servidor y el de la
 * hidratación usan el claro (si no, React no corrige los estilos al hidratar)
 * y justo después se aplica el del sistema. useSyncExternalStore da false con
 * getServerSnapshot durante esos dos renders y true en el resto; en iOS y
 * Android siempre es true.
 */
export function useAppColorScheme(): ColorScheme {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return hydrated ? system : 'light';
}
