import type { AstroIntegration } from "astro";
import { ensureAppReady } from "../lib/boot";

export default function cvRuntime(): AstroIntegration {
  return {
    name: "cv-runtime",
    hooks: {
      "astro:server:start": async () => {
        try {
          await ensureAppReady();
        } catch (error) {
          console.error("CV runtime failed to start cleanly", error);
        }
      },
    },
  };
}
