const { globSync } = require('node:fs');

// Umbrales de cobertura de líneas por capa (../docs/CALIDAD.md, sección 4).
// Con un glob, Jest exige el umbral a cada archivo que coincide (más estricto
// que el total de la capa) y falla con «Coverage data … was not found» si no
// coincide ninguno. Por eso cada umbral se activa solo cuando su capa ya
// tiene archivos.
const layerThresholds = {
  './src/features/*/domain/**/*.{ts,tsx}': { lines: 90 },
  './src/features/*/application/**/*.{ts,tsx}': { lines: 80 },
};
const isSource = (file) => !/\.test\.tsx?$|\.d\.ts$/.test(file);
const coverageThreshold = Object.fromEntries(
  Object.entries(layerThresholds).filter(
    ([glob]) => globSync(glob).filter(isSource).length > 0,
  ),
);

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Mismo alias que tsconfig.json.
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // scripts/ usa node:test (npm run test:scripts), no Jest.
  testPathIgnorePatterns: ['/node_modules/', '/.expo/', '/scripts/'],
  // Todo el código cuenta, tenga o no tests: un archivo sin tests baja la cobertura.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/api/generated/**',
  ],
  coverageThreshold,
};
