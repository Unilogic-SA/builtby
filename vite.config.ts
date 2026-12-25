import { cloudflare } from "@cloudflare/vite-plugin"
import { reactRouter } from "@react-router/dev/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, loadEnv } from "vite"

const UI_PARTS = [
  "alert-dialog",
  "avatar",
  "button",
  "checkbox",
  "combobox",
  "dialog",
  "input",
  "menu",
  "merge-props",
  "radio",
  "radio-group",
  "select",
  "separator",
  "switch",
  "tabs",
  "toast",
  "toggle",
  "toggle-group",
  "tooltip",
  "use-render",
]

export default defineConfig(({ mode }) => {
  // Where the local database and images live. Must match scripts/local.ts.
  const stateDir = loadEnv(mode, process.cwd(), "LOCAL_").LOCAL_STATE_DIR
  return {
    resolve: { tsconfigPaths: true },
    // Prepared when the dev server starts. Without this, the first visit to a
    // page that uses a new one reloads the browser halfway through.
    optimizeDeps: {
      include: UI_PARTS.map((part) => `@base-ui/react/${part}`),
    },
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
