module.exports = {
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testRegex: '.*\\.spec\\.ts$',
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': ['ts-jest', { diagnostics: { ignoreCodes: [151002] } }],
    '^.+\\.js$': '<rootDir>/jest-esm-transformer.cjs',
  },
  transformIgnorePatterns: ['node_modules/(?!\\.pnpm/@nestjs\\+|@nestjs/)'],
  moduleFileExtensions: ['js', 'json', 'ts'],
};
