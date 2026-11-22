/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // Mismo alias que tsconfig.json.
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
};
