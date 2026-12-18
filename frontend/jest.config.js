/** @type {import("jest").Config} */
export default {
  testEnvironment: "jsdom",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  setupFiles: ["<rootDir>/jest.setup.js"],
  setupFilesAfterEnv: ["<rootDir>/jest.offline.setup.js"],
  transform: {
    "^.+\\.(t|j)sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", tsx: true, decorators: true },
          transform: {
            decoratorVersion: "2023-11",
            react: { runtime: "automatic" },
          },
        },
        module: { type: "commonjs" },
      },
    ],
  },
  // These dependencies ship only ES modules, which Jest cannot load untransformed.
  transformIgnorePatterns: [
    "/node_modules/(?!(temporal-polyfill|temporal-utils|uuid)/)",
  ],
  restoreMocks: true,
};
