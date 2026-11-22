import { renderHook } from '@testing-library/react-native';
import { renderToString } from 'react-dom/server';
import * as ReactNative from 'react-native';

import { useAppColorScheme } from './use-app-color-scheme';

function Probe() {
  return useAppColorScheme();
}

describe('useAppColorScheme', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('en el dispositivo usa el esquema del sistema', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    const { result } = await renderHook(() => useAppColorScheme());
    expect(result.current).toBe('dark');
  });

  it('usa el claro si el sistema no indica esquema', async () => {
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(null);
    const { result } = await renderHook(() => useAppColorScheme());
    expect(result.current).toBe('light');
  });

  it('en el render del servidor usa el claro aunque el sistema esté en oscuro', () => {
    // Evita el error de hidratación en web: el servidor no conoce la
    // preferencia del navegador.
    jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    expect(renderToString(<Probe />)).toBe('light');
  });
});
