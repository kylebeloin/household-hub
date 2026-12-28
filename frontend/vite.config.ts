import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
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

function offlineShell(): Plugin {
  return {
    name: "household-hub:offline-shell",
    apply: "build",
    generateBundle: {
      order: "post",
      async handler(_options, bundle) {
        const index = bundle["index.html"];
        if (index?.type !== "asset") this.error("Missing built app shell");

        const assets = new Set<string>();
        function visit(file: string) {
          if (assets.has(file)) return;
          const output = bundle[file];
          if (!output) return;
          if (
            output.type === "chunk" &&
            output.facadeModuleId?.includes("/src/pages/dev/")
          )
            return;
          assets.add(file);
          if (output.type === "chunk") {
            output.imports.forEach(visit);
            output.dynamicImports.forEach(visit);
          }
          output.viteMetadata?.importedCss.forEach(visit);
          output.viteMetadata?.importedAssets.forEach(visit);
        }
        for (const output of Object.values(bundle)) {
          if (output.type === "chunk" && output.isEntry) visit(output.fileName);
        }

        const worker = await readFile(
          new URL("./sw.js", import.meta.url),
          "utf8",
        );
        // Public files the shell loads outside the bundle graph.
        const publicShellFiles = ["theme-boot.js"];
        const paths = [...assets, ...publicShellFiles]
          .sort()
          .map((file) => `/${file}`);
        const publicSources = await Promise.all(
          publicShellFiles.map((file) =>
            readFile(new URL(`./public/${file}`, import.meta.url), "utf8"),
          ),
        );
        const revision = createHash("sha256")
          .update(index.source)
          .update(JSON.stringify(paths))
          .update(worker)
          .update(publicSources.join("\n"))
          .digest("hex")
          .slice(0, 16);
        const fileName = `assets/shell-${revision}.html`;
        this.emitFile({ type: "asset", fileName, source: index.source });
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const revision = ${JSON.stringify(revision)};\nconst shell = ${JSON.stringify(`/${fileName}`)};\nconst assets = ${JSON.stringify(paths)};\n${worker}`,
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  // Unset means Classic; an empty value also keeps the %VITE_DEFAULT_THEME% placeholder out of index.html.
  process.env.VITE_DEFAULT_THEME ??= "";
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [serviceDecorators(), react(), offlineShell()],
    server: {
      host: "0.0.0.0",
      port: 5173,
      watch:
        env.WATCH_POLLING === "true"
          ? { usePolling: true, interval: 200 }
          : undefined,
      proxy: {
        "/api": {
          target: env.API_PROXY_TARGET || "http://localhost:3000",
          changeOrigin: true,
        },
      },
    },
  };
});
