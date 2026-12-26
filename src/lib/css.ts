export function sanitizeCss(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

export function cssForPrintPreview(css: string): string {
  return css
    .replace(/@media\s+(?:only\s+)?print\b/g, "@media all")
    .replace(
      /@media\s+screen\s+and\s+\(max-width:\s*960px\)/g,
      "@media not all",
    );
}
