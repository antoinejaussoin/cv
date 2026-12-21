export function sanitizeCss(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}
