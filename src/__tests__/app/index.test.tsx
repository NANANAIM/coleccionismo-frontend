import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { fetchApiHealth } from '@/features/health/infrastructure/fetch-api-health';
import { useLanguageStore, type Language } from '@/shared/i18n';

// La portada muestra el estado de la API: se simula solo la consulta de red.
jest.mock('@/features/health/infrastructure/fetch-api-health', () => ({
  ...jest.requireActual<
    typeof import('@/features/health/infrastructure/fetch-api-health')
  >('@/features/health/infrastructure/fetch-api-health'),
  fetchApiHealth: jest.fn(),
}));
const mockedFetch = jest.mocked(fetchApiHealth);

async function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <HomeScreen />
    </QueryClientProvider>,
  );
}

// React Native Testing Library 14: render y act son asíncronos.
async function chooseLanguage(language: Language | null) {
  await act(() => {
    useLanguageStore.getState().choose(language);
  });
}

describe('HomeScreen', () => {
  beforeEach(() => {
    mockedFetch.mockResolvedValue({ status: 'ok', database: 'up' });
  });

  afterEach(async () => {
    mockedFetch.mockReset();
    await chooseLanguage(null);
  });

  it('muestra el nombre de la app como encabezado y el lema en español', async () => {
    await chooseLanguage('es');
    await renderHome();

    expect(screen.getByRole('header', { name: 'Vitivo' })).toBeOnTheScreen();
    expect(
      screen.getByText('Tu colección, como un álbum que se llena.'),
    ).toBeOnTheScreen();
  });

  it('cambia los textos al inglés cuando la persona elige inglés', async () => {
    await chooseLanguage('es');
    await renderHome();
    expect(
      screen.getByText('Tu colección, como un álbum que se llena.'),
    ).toBeOnTheScreen();

    await chooseLanguage('en');

    expect(
      screen.getByText('Your collection, like an album that fills up.'),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText('Tu colección, como un álbum que se llena.'),
    ).not.toBeOnTheScreen();
  });

  it('muestra el resultado de GET /health', async () => {
    await chooseLanguage('es');
    await renderHome();

    expect(
      await screen.findByText('Servidor y base de datos funcionando'),
    ).toBeOnTheScreen();
  });
});
