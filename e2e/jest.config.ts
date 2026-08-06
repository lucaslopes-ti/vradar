/**
 * Jest configuration for the Selenium/WebDriver E2E suites (files matching
 * e2e/*.e2e.ts).
 *
 * Run with:
 *   npm run test:e2e            (headless)
 *   npm run test:e2e:headed     (visible browser via e2e/headed.mjs)
 *
 * Tests run sequentially (maxWorkers 1) against a single configured browser,
 * so suites can share the isolated database without racing.
 */

import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/**/*.e2e.ts'],
  maxWorkers: 1,
  testTimeout: 300000,
  verbose: true,
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
};

export default config;
