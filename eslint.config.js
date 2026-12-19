import js from "@eslint/js"
import reactHooks from "eslint-plugin-react-hooks"
import tseslint from "typescript-eslint"

export default tseslint.config(
  // Generated files, and shadcn components kept as the CLI wrote them.
  {
    ignores: [
      "build",
      "dist",
      ".react-router",
      ".cloudflare",
      "app/components/ui",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    rules: {
      // React Router's way to answer with a redirect or an error is to throw it.
      "@typescript-eslint/only-throw-error": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      // Scanning for control and invisible characters is the point.
      "no-control-regex": "off",
      "no-misleading-character-class": "off",
      // TypeScript already catches these.
      "no-undef": "off",
    },
  }
)
