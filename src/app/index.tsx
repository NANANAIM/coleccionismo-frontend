import { StyleSheet, Text, View } from 'react-native';

// Pantalla provisional: la estructura por funcionalidad, los tokens de diseño
// y los textos en dos idiomas llegan en las siguientes tareas de la fase 0.
export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        Vitivo
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700' },
});
