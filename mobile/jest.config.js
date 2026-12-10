module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(ts|tsx)$': ['babel-jest', { configFile: './babel.config.js' }],
  },
  moduleNameMapper: {
    '^expo/virtual/env$': '<rootDir>/src/__mocks__/expoEnv.js',
  },
};
