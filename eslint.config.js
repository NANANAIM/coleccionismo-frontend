// Configuración de ESLint (formato plano).
// Base de Expo (React, hooks, imports) + reglas de TypeScript estrictas con
// información de tipos, como en el backend. Prettier va al final y apaga las
// reglas de formato: el formato lo decide Prettier (npm run format:check).
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintConfigPrettier = require('eslint-config-prettier/flat');
const tseslint = require('typescript-eslint');

module.exports = defineConfig([
  {
    ignores: [
      'node_modules/',
      '.expo/',
      'dist/',
      'web-build/',
      'coverage/',
      'expo-env.d.ts',
      // Cliente generado desde openapi.json (npm run api:generate).
      'src/api/generated/',
    ],
  },
  expoConfig,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Los números en plantillas de texto son habituales en la interfaz
      // («12 de 600»).
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
    },
  },
  // Capas de la arquitectura limpia (../docs/adr/ADR-001-arquitectura-general.md).
  // domain: TypeScript puro, sin paquetes (React, React Native, Expo) ni otras capas.
  // application: domain y paquetes de estado (TanStack Query, Zustand), nunca
  // infrastructure ni ui.
  {
    files: ['src/features/*/domain/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: String.raw`^(?!\.)`,
              message:
                'domain no puede importar paquetes externos (React, React Native, Expo...).',
            },
            {
              group: [
                '**/application',
                '**/infrastructure',
                '**/ui',
                '**/application/**',
                '**/infrastructure/**',
                '**/ui/**',
              ],
              message: 'domain no puede depender de otras capas.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/*/application/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/infrastructure',
                '**/ui',
                '**/infrastructure/**',
                '**/ui/**',
                'react-native',
                'expo-*',
              ],
              message:
                'application no puede depender de infrastructure, de ui ni de React Native.',
            },
          ],
        },
      ],
    },
  },
  {
    // Archivos de configuración: se ejecutan en Node, no en la app.
    files: ['*.config.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        __dirname: 'readonly',
        module: 'writable',
        process: 'readonly',
        require: 'readonly',
      },
    },
  },
  eslintConfigPrettier,
]);
