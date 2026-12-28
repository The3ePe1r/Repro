import { defineConfig } from "vite";
import { imagetools } from "vite-imagetools";
export default defineConfig({
  plugins: [imagetools()],
  base: "./",
  esbuild: { jsx: "automatic" },
  server: { fs: { allow: [".", "../docs"] } },
});
