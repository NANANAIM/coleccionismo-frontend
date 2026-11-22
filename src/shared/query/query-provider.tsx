import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { createQueryClient } from './query-client';

function onAppStateChange(status: AppStateStatus) {
  // En web TanStack Query ya escucha el foco de la ventana.
  if (Platform.OS !== 'web') {
    focusManager.setFocused(status === 'active');
  }
}

/** Da acceso a TanStack Query y vuelve a pedir los datos al regresar a la app. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
