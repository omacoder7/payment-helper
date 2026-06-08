import type { Config } from "jest";

// Конфигурация Jest для запуска юнит- и интеграционных тестов на TypeScript.
const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/**/*.test.ts"],
  setupFiles: ["<rootDir>/tests/setup.ts"],
  moduleFileExtensions: ["ts", "js", "json"],
  testTimeout: 30000,
};

export default config;
