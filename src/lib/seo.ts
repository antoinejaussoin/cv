import type { Cv, CvVersion } from "../types";
import { getSiteUrl } from "./env";

export function absoluteUrl(pathname: string): string {
  if (pathname.startsWith("http://") || pathname.startsWith("https://")) {
    return pathname;
  }
  return `${getSiteUrl()}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

export function canonicalSeo(cv: Cv, version: CvVersion) {
  const title = `${cv.name} | ${cv.title}`;
  const description =
    cv.pdfSummary ||
    `${cv.name} is a ${cv.title} specialising in ${cv.subtitle}.`;
  const canonicalUrl = version.isCanonical
    ? `${getSiteUrl()}/`
    : `${getSiteUrl()}/${version.slug}`;
  const portrait = cv.portrait[0];
  const imageUrl = portrait ? absoluteUrl(portrait.src) : undefined;

  const jsonLd = version.isCanonical
    ? {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        url: canonicalUrl,
        mainEntity: {
          "@type": "Person",
          name: cv.name,
          jobTitle: cv.title,
          email: cv.email || undefined,
          url: cv.website || canonicalUrl,
          image: imageUrl,
          sameAs: cv.socials.map((social) => social.href).filter(Boolean),
        },
      }
    : undefined;

  return {
    title,
    description,
    canonicalUrl: version.isCanonical ? canonicalUrl : undefined,
    imageUrl,
    noindex: !version.isCanonical,
    jsonLd,
  };
}
