import { defineConfig } from "vite";

// Relative base so the same files work on a GitHub Pages project site
// (https://user.github.io/repo/) and on a custom domain.
export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 5173 },
});
