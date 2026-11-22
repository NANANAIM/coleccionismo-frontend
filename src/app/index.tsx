import { Text, View } from 'react-native';

// Pantalla provisional: los textos en dos idiomas llegan con i18n en la
// siguiente tarea de la fase 0.
export default function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-background p-4">
      <Text
        accessibilityRole="header"
        className="text-display font-bold text-text"
      >
        Vitivo
      </Text>
      <View className="rounded-full bg-brand px-4 py-2">
        <Text className="text-body text-on-brand">Fase 0</Text>
      </View>
    </View>
  );
}
