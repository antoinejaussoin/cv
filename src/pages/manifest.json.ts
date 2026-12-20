import type { APIRoute } from "astro";
import { getCanonicalVersion } from "../lib/db";

export const GET: APIRoute = async () => {
  const cv = (await getCanonicalVersion()).data;
  const shortName = cv.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const manifest = {
    short_name: `${shortName} CV`,
    name: `${cv.name} CV`,
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    start_url: "/",
    display: "browser",
    theme_color: "#101727",
    background_color: "#f4efe6",
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
  });
};
