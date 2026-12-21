import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import puppeteer, { type Page } from "puppeteer-core";
import type { Cv } from "../types";
import { downloadBaseName } from "./cv";

function findBrowserExecutable(): string {
  const configuredPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  const knownPaths = [
    configuredPath,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/snap/bin/chromium",
  ].filter(Boolean) as string[];

  for (const candidate of knownPaths) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  for (const command of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const discovered = execFileSync("which", [command], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      if (discovered) {
        return discovered;
      }
    } catch {
      // Continue checking fallbacks.
    }
  }

  throw new Error(
    "No Chromium or Chrome executable was found. Set PUPPETEER_EXECUTABLE_PATH to a valid browser binary.",
  );
}

const longPageStyle = `
  @page {
    size: A4 portrait;
    margin: 12mm 12mm 28mm 12mm !important;
  }

  html,
  body {
    background: #ffffff !important;
  }

  .pdf-document--long {
    padding: 0 !important;
  }

  .pdf-document--long .pdf-long-sheet {
    display: block !important;
    width: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
  }

  .pdf-document--long .pdf-long-sheet::before {
    display: none !important;
  }

  .pdf-document--long .pdf-section,
  .pdf-document--long .pdf-long-section {
    display: block !important;
    border: 0 !important;
    background: transparent !important;
    padding: 0 !important;
    margin: 0 0 4mm !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }

  .pdf-document--long .pdf-experience-list,
  .pdf-document--long .pdf-skill-list,
  .pdf-document--long .pdf-education-list {
    display: block !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }

  .pdf-document--long .pdf-section__header {
    display: block !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  .pdf-document--long .pdf-long-entry,
  .pdf-document--long .pdf-experience-card,
  .pdf-document--long .pdf-skill-card,
  .pdf-document--long .pdf-education-card {
    display: block !important;
    width: auto !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 0 3.6mm !important;
    border: 0 !important;
    background: transparent !important;
    padding: 0 0 3mm !important;
    border-bottom: 1px solid rgba(22, 32, 51, 0.12) !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
`;

async function stampLongPdfFooters(pdfBytes: Uint8Array, cvName: string) {
  const pdfDocument = await PDFDocument.load(pdfBytes);
  const pages = pdfDocument.getPages();
  const font = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const fontSize = 7;
  const footerColor = rgb(0.353, 0.38, 0.447);
  const ruleColor = rgb(0.855, 0.863, 0.882);
  const sideInset = 34;
  const ruleY = 48;
  const footerY = 28;
  const label = cvName.trim().toUpperCase();

  pages.forEach((page, index) => {
    const { width } = page.getSize();
    const pageLabel = `${index + 1} / ${pages.length}`;
    const pageLabelWidth = font.widthOfTextAtSize(pageLabel, fontSize);

    page.drawLine({
      start: { x: sideInset, y: ruleY },
      end: { x: width - sideInset, y: ruleY },
      thickness: 0.6,
      color: ruleColor,
    });
    page.drawText(label, {
      x: sideInset,
      y: footerY,
      size: fontSize,
      font,
      color: footerColor,
    });
    page.drawText(pageLabel, {
      x: width - sideInset - pageLabelWidth,
      y: footerY,
      size: fontSize,
      font,
      color: footerColor,
    });
  });

  return Buffer.from(await pdfDocument.save());
}

async function renderPdf(
  page: Page,
  url: string,
  waitSelector: string,
  extraStyle?: string,
): Promise<Uint8Array> {
  await page.goto(url, { waitUntil: "networkidle0" });
  try {
    await page.waitForSelector(waitSelector);
  } catch {
    const title = await page.title();
    throw new Error(
      `PDF page did not render ${waitSelector} at ${page.url()} (${title || "no title"}).`,
    );
  }
  await page.evaluate(async () => {
    if ("fonts" in document) {
      await document.fonts.ready;
    }
  });
  if (extraStyle) {
    await page.addStyleTag({ content: extraStyle });
  }
  return page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
  });
}

export async function buildPdfs(
  cv: Cv,
  origin: string,
  slug?: string | null,
  options?: {
    shortUrl?: string;
    longUrl?: string;
    headers?: Record<string, string>;
  },
): Promise<{
  short: { fileName: string; bytes: Buffer; pageCount: number };
  long: { fileName: string; bytes: Buffer; pageCount: number };
}> {
  const browser = await puppeteer.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: [
      ...(process.platform === "linux"
        ? ["--no-sandbox", "--disable-setuid-sandbox"]
        : []),
      "--disable-dev-shm-usage",
    ],
  });

  try {
    const page = await browser.newPage();
    if (options?.headers) {
      await page.setExtraHTTPHeaders(options.headers);
    }
    await page.emulateMediaType("print");

    const slugQuery = slug ? `?slug=${encodeURIComponent(slug)}` : "";
    const shortBytes = await renderPdf(
      page,
      options?.shortUrl ?? `${origin}/cv-pdf${slugQuery}`,
      ".pdf-page",
    );
    const shortDoc = await PDFDocument.load(shortBytes);

    let longBytes: Buffer | Uint8Array = await renderPdf(
      page,
      options?.longUrl ?? `${origin}/cv-pdf-long${slugQuery}`,
      ".pdf-document--long",
      longPageStyle,
    );
    longBytes = await stampLongPdfFooters(longBytes, cv.name);
    const longDoc = await PDFDocument.load(longBytes);

    return {
      short: {
        fileName: `${downloadBaseName(cv.name, "short")}.pdf`,
        bytes: Buffer.from(shortBytes),
        pageCount: shortDoc.getPageCount(),
      },
      long: {
        fileName: `${downloadBaseName(cv.name, "long")}.pdf`,
        bytes: Buffer.from(longBytes),
        pageCount: longDoc.getPageCount(),
      },
    };
  } finally {
    await browser.close();
  }
}
