import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { HealthReport } from '../domain/api-status';
import { useApiStatus } from './use-api-status';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useApiStatus', () => {
  it('traduce el informe de la API a un estado de la app', async () => {
    const fetchHealth = jest
      .fn<Promise<HealthReport>, []>()
      .mockResolvedValue({ status: 'error', database: 'down' });

    const { result } = await renderHook(() => useApiStatus(fetchHealth), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.data).toBe('database-down');
    });
    expect(fetchHealth).toHaveBeenCalledTimes(1);
  });

  it('expone el error cuando no se puede consultar la API', async () => {
    const fetchHealth = jest
      .fn<Promise<HealthReport>, []>()
      .mockRejectedValue(new Error('sin red'));

    const { result } = await renderHook(() => useApiStatus(fetchHealth), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });
});
