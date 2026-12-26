import { defineMiddleware } from "astro:middleware";
import { isAdminRequest } from "./lib/auth";
import { ensureAppReady } from "./lib/boot";
import { ensureDatabase } from "./lib/db";
import { isPreviewRequest } from "./lib/preview";
import {
  PRERENDER_HEADER,
  prerenderToken,
  readCanonicalCache,
} from "./lib/prerender";

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    const isLoginPage = pathname === "/admin/login" || pathname === "/api/admin/login";
    const isInternalPreview =
      pathname.startsWith("/admin/preview") && isPreviewRequest(context.request);
    if (!isLoginPage && !isInternalPreview && !isAdminRequest(context.request)) {
      if (pathname.startsWith("/api/")) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return context.redirect("/admin/login");
    }
  }

  await ensureDatabase();

  const isPrerenderRequest =
    context.request.headers.get(PRERENDER_HEADER) === prerenderToken();

  if (!isPrerenderRequest) {
    void ensureAppReady();
  }

  const isCanonicalGet =
    context.request.method === "GET" &&
    (pathname === "/" || pathname === "") &&
    !isPrerenderRequest;

  if (isCanonicalGet && process.env.NODE_ENV === "production") {
    const cached = await readCanonicalCache();
    if (cached) {
      return new Response(cached, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=60",
        },
      });
    }
  }

  const response = await next();

  if (
    isCanonicalGet &&
    process.env.NODE_ENV === "production" &&
    response.ok
  ) {
    response.headers.set("Cache-Control", "public, max-age=60");
  }

  return response;
});
