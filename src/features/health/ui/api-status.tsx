import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useTranslation } from '@/shared/i18n';

import { useApiStatus } from '../application/use-api-status';
import { fetchApiHealth } from '../infrastructure/fetch-api-health';

/** Símbolo decorativo junto al mensaje: el estado nunca depende solo del color. */
function StatusIcon({
  symbol,
  className,
}: {
  symbol: string;
  className: string;
}) {
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`text-body font-bold ${className}`}
    >
      {symbol}
    </Text>
  );
}

/**
 * Resultado de GET /health: comprueba que la app llega a la API.
 * Estados: consultando, todo funciona, base de datos caída y sin conexión
 * (con reintento). No tiene estado vacío: siempre hay una respuesta que mostrar.
 */
export function ApiStatus() {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useApiStatus(fetchApiHealth);

  if (isPending) {
    return (
      <View accessibilityLiveRegion="polite" className="items-center p-2">
        <ActivityIndicator accessibilityLabel={t('health.checking')} />
      </View>
    );
  }

  if (isError) {
    return (
      <View accessibilityLiveRegion="polite" className="items-center gap-2 p-2">
        <View className="flex-row items-center gap-2">
          <StatusIcon symbol="✕" className="text-danger" />
          <Text className="text-small text-danger">
            {t('health.unreachable')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => void refetch()}
          className="min-h-touch min-w-touch items-center justify-center rounded-field bg-brand px-4"
        >
          <Text className="text-body font-bold text-on-brand">
            {t('common.retry')}
          </Text>
        </Pressable>
      </View>
    );
  }

  const ok = data === 'ok';
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-2 p-2"
    >
      <StatusIcon
        symbol={ok ? '✓' : '!'}
        className={ok ? 'text-status-owned' : 'text-danger'}
      />
      <Text className={`text-small ${ok ? 'text-text-muted' : 'text-danger'}`}>
        {ok ? t('health.ok') : t('health.databaseDown')}
      </Text>
    </View>
  );
}
