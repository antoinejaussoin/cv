import appCss from "../css/app.css?raw";
import printCss from "../css/print.css?raw";
import pdfCvCss from "../css/pdf-cv.css?raw";
import pdfCvLongCss from "../css/pdf-cv-long.css?raw";

export function getDefaultSiteCss(): string {
  return `${appCss.trim()}\n\n${printCss.trim()}\n`;
}

export function getDefaultPdfCss(): string {
  return `${pdfCvCss.trim()}\n\n${pdfCvLongCss.trim()}\n`;
}
