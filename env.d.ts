// Tipos globales de Expo (importar .css, process.env.EXPO_PUBLIC_*).
// expo-env.d.ts lo genera `expo start` y no va al repo; este sí, para que el
// CI tenga los mismos tipos. Los de NativeWind (className) están en
// nativewind-env.d.ts, que NativeWind regenera al arrancar Metro.
/// <reference types="expo/types" />
