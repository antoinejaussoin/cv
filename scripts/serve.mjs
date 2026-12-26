const REQUEST_TIMEOUT_MS = 30 * 60 * 1000;

process.env.ASTRO_NODE_AUTOSTART = "disabled";

const entry = await import("../dist/server/entry.mjs");
if (typeof entry.startServer !== "function") {
  throw new Error("Astro Node entry did not export startServer.");
}

const started = entry.startServer();
const httpServer = started?.server?.server;
if (httpServer) {
  httpServer.requestTimeout = REQUEST_TIMEOUT_MS;
  httpServer.headersTimeout = REQUEST_TIMEOUT_MS + 1000;
  httpServer.timeout = REQUEST_TIMEOUT_MS;
  httpServer.keepAliveTimeout = 120_000;
}

await started.done;
