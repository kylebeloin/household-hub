import { transform } from "@swc/core";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

function serviceDecorators(): Plugin {
  return {
    name: "household-hub:service-decorators",
    enforce: "pre",
    transform: {
      filter: { id: /\/src\/services\/.*\.ts$/, code: /@/ },
      handler(code, filename) {
        return transform(code, {
          filename,
          swcrc: false,
          configFile: false,
          sourceMaps: true,
          jsc: {
            parser: { syntax: "typescript", decorators: true },
            transform: { decoratorVersion: "2023-11" },
            target: "esnext",
          },
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [serviceDecorators(), react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": {
        target:
          loadEnv(mode, process.cwd(), "").API_PROXY_TARGET ||
          "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
}));
