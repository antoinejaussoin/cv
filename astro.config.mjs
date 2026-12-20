import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import cvRuntime from "./src/integrations/cv-runtime.ts";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [cvRuntime()],
  build: {
    inlineStylesheets: "always",
  },
});
