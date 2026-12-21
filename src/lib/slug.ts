export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "downloads",
  "uploads",
  "cv-pdf",
  "cv-pdf-long",
  "sitemap.xml",
  "robots.txt",
  "manifest.json",
  "favicon.ico",
  "favicon.svg",
  "favicon-16.png",
  "favicon-32.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "images",
  "_astro",
  "render",
  "styles",
]);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function validateSlug(value: string): string | null {
  const slug = normalizeSlug(value);

  if (!slug) {
    return "Enter a URL slug.";
  }

  if (slug.length > 80) {
    return "Slug must be 80 characters or fewer.";
  }

  if (!SLUG_PATTERN.test(slug)) {
    return "Use lowercase letters, numbers, and hyphens only.";
  }

  if (RESERVED_SLUGS.has(slug)) {
    return `"${slug}" is reserved.`;
  }

  return null;
}
