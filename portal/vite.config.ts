import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // ReUI's cascader and filters read it for dev-only warnings.
  define: {
    "process.env.NODE_ENV": JSON.stringify(
      mode === "production" ? "production" : "development"
    ),
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      // For src/lib/monaco/contributions.js, which picks parts of Monaco that
      // the package's exports don't reach, such as its CSS.
      "monaco-esm": path.resolve(
        import.meta.dirname,
        "./node_modules/monaco-editor/esm/vs"
      ),
    },
  },
}))
