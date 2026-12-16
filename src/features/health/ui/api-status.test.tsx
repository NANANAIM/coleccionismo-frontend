import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useLanguageStore } from '@/shared/i18n';

import {
  ApiUnreachableError,
  fetchApiHealth,
} from '../infrastructure/fetch-api-health';
import { ApiStatus } from './api-status';

// Se simula solo el borde de red: la consulta a GET /health.
jest.mock('../infrastructure/fetch-api-health', () => {
  const actual = jest.requireActual<
    typeof import('../infrastructure/fetch-api-health')
  >('../infrastructure/fetch-api-health');
  return { ...actual, fetchApiHealth: jest.fn() };
});
const mockedFetch = jest.mocked(fetchApiHealth);

async function renderStatus() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <ApiStatus />
    </QueryClientProvider>,
  );
}

describe('ApiStatus', () => {
  beforeEach(async () => {
    await act(() => {
      useLanguageStore.getState().choose('es');
    });
  });

  afterEach(async () => {
    mockedFetch.mockReset();
    await act(() => {
      useLanguageStore.getState().choose(null);
    });
  });

  it('avisa mientras consulta el servidor', async () => {
    mockedFetch.mockReturnValue(new Promise(() => undefined));
    await renderStatus();

    expect(
      screen.getByLabelText('Comprobando la conexión con el servidor'),
    ).toBeOnTheScreen();
  });

  it('muestra que el servidor y la base de datos funcionan', async () => {
    mockedFetch.mockResolvedValue({ status: 'ok', database: 'up' });
    await renderStatus();

    expect(
      await screen.findByText('Servidor y base de datos funcionando'),
    ).toBeOnTheScreen();
  });

  it('distingue cuando el servidor responde pero la base de datos no', async () => {
    mockedFetch.mockResolvedValue({ status: 'error', database: 'down' });
    await renderStatus();

    expect(
      await screen.findByText('El servidor responde, pero la base de datos no'),
    ).toBeOnTheScreen();
  });

  it('muestra el error y vuelve a consultar al pulsar Reintentar', async () => {
    mockedFetch.mockRejectedValueOnce(new ApiUnreachableError());
    await renderStatus();

    expect(
      await screen.findByText('No se pudo conectar con el servidor'),
    ).toBeOnTheScreen();

    mockedFetch.mockResolvedValueOnce({ status: 'ok', database: 'up' });
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByText('Servidor y base de datos funcionando'),
    ).toBeOnTheScreen();
    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  it('muestra los textos en inglés cuando la persona elige inglés', async () => {
    await act(() => {
      useLanguageStore.getState().choose('en');
    });
    mockedFetch.mockResolvedValue({ status: 'ok', database: 'up' });
    await renderStatus();

    expect(
      await screen.findByText('Server and database are working'),
    ).toBeOnTheScreen();
  });
});
