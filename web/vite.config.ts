import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const projectRoot = realpathSync(dirname(fileURLToPath(import.meta.url)));

// https://vite.dev/config/
export default defineConfig({
  root: projectRoot,
  plugins: [react()],
  build: {
    outDir: join(projectRoot, "dist")
  }
});
