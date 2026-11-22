import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router';
import { vars } from 'nativewind';
import type { ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';

import { rgb, themeVars } from './theme-vars';
import { palettes, type ColorScheme } from './tokens';

const schemeVars = {
  light: vars(themeVars('light')),
  dark: vars(themeVars('dark')),
};

function navigationTheme(scheme: ColorScheme) {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const palette = palettes[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: rgb(palette.brand),
      background: rgb(palette.background),
      card: rgb(palette.background),
      text: rgb(palette.text),
      border: rgb(palette.border),
    },
  };
}

const navigationThemes = {
  light: navigationTheme('light'),
  dark: navigationTheme('dark'),
};

/** Aplica la paleta clara u oscura según la preferencia del sistema. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <NavigationThemeProvider value={navigationThemes[scheme]}>
      <View style={schemeVars[scheme]} className="flex-1 bg-background">
        {children}
      </View>
    </NavigationThemeProvider>
  );
}
