import type { APIRoute } from "astro";
import { loadCv } from "../data/load";

export const GET: APIRoute = async () => {
  const cv = loadCv();
  let urlsXml = "";

  if (cv.website) {
    let loc = cv.website;

    try {
      const url = new URL(loc);
      if (!url.pathname.endsWith("/")) {
        url.pathname = `${url.pathname}/`;
      }
      loc = url.toString();
    } catch {
      // Keep the raw website value when it is not a valid URL.
    }

    urlsXml = `  <url>
    <loc>${loc}</loc>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
`;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
};
