import { act, render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { useLanguageStore, type Language } from '@/shared/i18n';

// React Native Testing Library 14: render y act son asíncronos.
async function chooseLanguage(language: Language | null) {
  await act(() => {
    useLanguageStore.getState().choose(language);
  });
}

describe('HomeScreen', () => {
  afterEach(async () => {
    await chooseLanguage(null);
  });

  it('muestra el nombre de la app como encabezado y el lema en español', async () => {
    await chooseLanguage('es');
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Vitivo' })).toBeOnTheScreen();
    expect(
      screen.getByText('Tu colección, como un álbum que se llena.'),
    ).toBeOnTheScreen();
  });

  it('cambia los textos al inglés cuando la persona elige inglés', async () => {
    await chooseLanguage('es');
    await render(<HomeScreen />);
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
});
