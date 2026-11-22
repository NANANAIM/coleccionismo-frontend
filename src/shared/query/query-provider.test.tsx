import { focusManager, useQueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { QueryProvider } from './query-provider';

function UsesClient() {
  const client = useQueryClient();
  const isAppClient = client.getDefaultOptions().queries?.staleTime === 30_000;
  return <Text>{isAppClient ? 'cliente de la app' : 'otro cliente'}</Text>;
}

describe('QueryProvider', () => {
  let listener: ((status: AppStateStatus) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    listener = undefined;
    remove.mockClear();
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        listener = handler;
        return { remove };
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('da acceso al cliente de la app a sus hijos', async () => {
    await render(
      <QueryProvider>
        <UsesClient />
      </QueryProvider>,
    );
    expect(screen.getByText('cliente de la app')).toBeOnTheScreen();
  });

  it('avisa a TanStack Query cuando la app pasa a primer o segundo plano', async () => {
    const setFocused = jest.spyOn(focusManager, 'setFocused');
    await render(
      <QueryProvider>
        <UsesClient />
      </QueryProvider>,
    );

    await act(() => {
      listener?.('background');
    });
    expect(setFocused).toHaveBeenLastCalledWith(false);

    await act(() => {
      listener?.('active');
    });
    expect(setFocused).toHaveBeenLastCalledWith(true);
  });

  it('deja de escuchar al desmontarse', async () => {
    const { unmount } = await render(
      <QueryProvider>
        <UsesClient />
      </QueryProvider>,
    );
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
