import type { APIRoute } from "astro";
import { loadCv } from "../data/load";

export const GET: APIRoute = async () => {
  const cv = loadCv();
  const lines = ["User-agent: *", "Allow: /", ""];

  if (cv.website) {
    try {
      const url = new URL(cv.website);
      url.pathname = "/sitemap.xml";
      url.search = "";
      url.hash = "";
      lines.push(`Sitemap: ${url.toString()}`, "");
    } catch {
      // Skip the sitemap entry when the website is not a valid URL.
    }
  }

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
