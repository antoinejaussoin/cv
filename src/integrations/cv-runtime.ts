import type { AstroIntegration } from "astro";
import type { Server } from "node:http";
import { ensureAppReady } from "../lib/boot";

const REQUEST_TIMEOUT_MS = 30 * 60 * 1000;

export function raiseServerTimeouts(server: Server): void {
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = REQUEST_TIMEOUT_MS + 1000;
  server.timeout = REQUEST_TIMEOUT_MS;
  server.keepAliveTimeout = 120_000;
}

export default function cvRuntime(): AstroIntegration {
  return {
    name: "cv-runtime",
    hooks: {
      "astro:server:setup": ({ server }) => {
        if (server.httpServer) {
          raiseServerTimeouts(server.httpServer as Server);
        }
      },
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
