import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  collectCoverageFrom: ['src/lib/gateway/**/*.ts', 'src/proxy.ts'],
  coverageDirectory: 'coverage',
  clearMocks: true,
};

export default config;
