/** @type {import("jest").Config} */
export default {
  testEnvironment: "jsdom",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  setupFiles: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: { "\\.module\\.css$": "<rootDir>/jest.styleMock.cjs" },
  transform: {
    "^.+\\.(t|j)sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", tsx: true },
          transform: { react: { runtime: "automatic" } },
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
