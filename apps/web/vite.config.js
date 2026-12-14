import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteStaticCopy } from "vite-plugin-static-copy";
export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      targets: ["Workers", "ThirdParty", "Assets", "Widgets", "Cesium.js"].map(
        (f) => ({
          src: "../../node_modules/cesium/Build/Cesium/" + f,
          dest: "cesium",
        }),
      ),
    }),
  ],
  server: { fs: { allow: ["../.."] } },
});
