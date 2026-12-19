import { cloudflare } from "@cloudflare/vite-plugin"
import { reactRouter } from "@react-router/dev/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, loadEnv } from "vite"

export default defineConfig(({ mode }) => {
  // Where the local database and images live. Must match scripts/local.ts.
  const stateDir = loadEnv(mode, process.cwd(), "LOCAL_").LOCAL_STATE_DIR
  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      tailwindcss(),
      reactRouter(),
      cloudflare({
        viteEnvironment: { name: "ssr" },
        ...(stateDir ? { persistState: { path: stateDir } } : {}),
      }),
    ],
  }
})
