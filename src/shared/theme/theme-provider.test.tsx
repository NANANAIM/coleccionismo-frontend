import { render, screen } from '@testing-library/react-native';
import { useTheme } from 'expo-router';
import * as ReactNative from 'react-native';
import { Text } from 'react-native';

import { ThemeProvider } from './theme-provider';

function NavigationColors() {
  const { colors, dark } = useTheme();
  return (
    <Text testID="nav">
      {[dark, colors.background, colors.text, colors.primary].join('|')}
    </Text>
  );
}

describe('ThemeProvider', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('muestra su contenido', async () => {
    await render(
      <ThemeProvider>
        <Text>Contenido</Text>
      </ThemeProvider>,
    );
    expect(screen.getByText('Contenido')).toBeOnTheScreen();
  });

  it('da a la navegación los colores de la paleta clara', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
    await render(
      <ThemeProvider>
        <NavigationColors />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('nav')).toHaveTextContent(
      'false|rgb(255, 255, 255)|rgb(24, 24, 27)|rgb(79, 70, 229)',
    );
  });

  it('da a la navegación los colores de la paleta oscura con el sistema en oscuro', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await render(
      <ThemeProvider>
        <NavigationColors />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('nav')).toHaveTextContent(
      'true|rgb(9, 9, 11)|rgb(244, 244, 245)|rgb(129, 140, 248)',
    );
  });
});
