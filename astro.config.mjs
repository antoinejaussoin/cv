import { defineConfig } from "astro/config";
import { resolvePerson } from "./people.mjs";

const person = resolvePerson();
const multiBuild = process.env.CV_MULTI === "1";
const virtualModuleId = "virtual:cv-person";
const resolvedVirtualModuleId = "\0" + virtualModuleId;

export default defineConfig({
  output: "static",
  outDir: multiBuild ? `dist/${person}` : "dist",
  build: {
    inlineStylesheets: "always",
  },
  vite: {
    define: {
      "import.meta.env.CV_PERSON": JSON.stringify(person),
    },
    plugins: [
      {
        name: "cv-person-virtual-module",
        resolveId(id) {
          if (id === virtualModuleId) {
            return resolvedVirtualModuleId;
          }
        },
        load(id) {
          if (id === resolvedVirtualModuleId) {
            return `export { default } from "/src/data/people/${person}.ts";\n`;
          }
        },
      },
    ],
  },
});
