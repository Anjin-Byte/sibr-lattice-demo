import { defineConfig } from "vite";

// GitHub Pages serves this repo at https://<user>.github.io/sibr-lattice-demo/,
// so every asset URL must be prefixed with the repo name. Vite's default base
// of "/" would 404 the JS/wasm on Pages.
export default defineConfig({
  base: "/sibr-lattice-demo/",
});
