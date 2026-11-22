import '@/global.css';

import { Stack } from 'expo-router';

import { useDeviceLanguage, useTranslation } from '@/shared/i18n';
import { QueryProvider } from '@/shared/query';
import { ThemeProvider } from '@/shared/theme';

export default function RootLayout() {
  useDeviceLanguage();
  const { t } = useTranslation();
  return (
    <QueryProvider>
      <ThemeProvider>
        <Stack>
          <Stack.Screen name="index" options={{ title: t('home.title') }} />
        </Stack>
      </ThemeProvider>
    </QueryProvider>
  );
}
