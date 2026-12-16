import { Text, View } from 'react-native';

import { ApiStatus } from '@/features/health/ui/api-status';
import { useTranslation } from '@/shared/i18n';

// Pantalla provisional hasta las pantallas de la fase 1.
export default function HomeScreen() {
  const { t } = useTranslation();
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background p-4">
      <Text
        accessibilityRole="header"
        className="text-display font-bold text-text"
      >
        {t('common.appName')}
      </Text>
      <Text className="text-center text-body text-text-muted">
        {t('home.tagline')}
      </Text>
      <ApiStatus />
    </View>
  );
}
