import { sentryVitePlugin } from "@sentry/vite-plugin";
import { generateCSP } from "./csp.js";
/**
 * Vitest extends Vite config.
 */
import { defineConfig } from "vitest/config";
import solidPlugin from "@solidjs/vite-plugin";
import path from "path";
import wasm from "vite-plugin-wasm";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { normalizePath } from "vite";

export default defineConfig({
  server: {
    strictPort: true,
    headers: {
      "Content-Security-Policy": generateCSP(
        process.env.NODE_ENV === "development",
        process.env.VITE_FATHOM_URL,
      ),
    },
  },
  build: {
    // file-icons need top-level await
    // this is as far back as we can go without needing top-level-await polyfills
    // we can't use the polyfill because it breaks SolidJS router.
    target: ["safari15", "chrome89", "firefox89"],

    sourcemap: true,
  },
  plugins: [
    solidPlugin(),
    wasm(),
    viteStaticCopy({
      targets: [
        {
          src: normalizePath(
            path.resolve(
              import.meta.dirname,
              "node_modules/@crabnebula/file-icons/icons",
            ) + "/[!.]*",
          ),
          dest: "./icons/",
          rename: { stripBase: true },
        },
        {
          src: normalizePath(
            path.resolve(
              import.meta.dirname,
              "node_modules/shiki/dist/onig.wasm",
            ),
          ),
          dest: "./shiki/",
          rename: { stripBase: true },
        },
        {
          src: normalizePath(
            path.resolve(
              import.meta.dirname,
              "node_modules/shiki/dist/langs/",
            ) + "/*",
          ),
          dest: "./shiki/languages/",
          rename: { stripBase: true },
        },
        {
          src: normalizePath(
            path.resolve(
              import.meta.dirname,
              "node_modules/shiki/dist/themes/",
            ) + "/*",
          ),
          dest: "./shiki/themes/",
          rename: { stripBase: true },
        },
      ],
    }),
    sentryVitePlugin({
      org: "crabnebula-ltd",
      project: "devtools",
    }),
  ],
  resolve: {
    alias: {
      "~": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    server: {
      deps: {
        inline: ["@solid-primitives/map", "@solid-primitives/trigger"],
      },
    },
  },
});
