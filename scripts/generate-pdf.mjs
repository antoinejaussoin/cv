import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import puppeteer from "puppeteer-core";
import { downloadBaseName, resolvePerson } from "../people.mjs";

const currentFilePath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(currentFilePath), "..");
const person = resolvePerson();
const distDirectory = path.join(projectRoot, "dist", person);
const downloadsDirectory = path.join(projectRoot, "downloads", person);
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

async function loadCvName() {
  const dataFilePath = path.join(
    projectRoot,
    "src",
    "data",
    "people",
    `${person}.ts`,
  );
  let source = await readFile(dataFilePath, "utf8");

  const importedValueNames = [
    ...source.matchAll(
      /^import\s+([A-Za-z_$][\w$]*)\s+from\s+["'][^"']+["'];?$/gm,
    ),
  ].map((match) => match[1]);

  const importStubs = importedValueNames
    .map((name) => `var ${name} = "";`)
    .join("\n");

  source = source.replace(/^import .*$/gm, "");
  source = source.replace(/:\s*Cv\b/g, "");
  source = source.replace(/export default myCv;?\s*$/m, "");
  source = source.replace(/\bconst\b/g, "var");

  const createCvData = new Function(`${importStubs}\n${source}\nreturn myCv;`);
  return createCvData().name;
}

function findBrowserExecutable() {
  const configuredPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  const knownPaths = [
    configuredPath,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/snap/bin/chromium",
  ].filter(Boolean);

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

function resolveFilePath(requestUrl) {
  const url = new URL(requestUrl ?? "/", "http://127.0.0.1");
  let relativePath = decodeURIComponent(url.pathname);

  if (relativePath.endsWith("/")) {
    relativePath += "index.html";
  } else if (!path.extname(relativePath)) {
    relativePath = path.join(relativePath, "index.html");
  }

  const safeRelativePath = path.normalize(relativePath).replace(/^[/\\]+/, "");
  const absolutePath = path.resolve(distDirectory, safeRelativePath);

  if (!absolutePath.startsWith(distDirectory)) {
    return null;
  }

  return absolutePath;
}

async function startStaticServer() {
  return await new Promise((resolve, reject) => {
    const server = createServer(async (request, response) => {
      try {
        const filePath = resolveFilePath(request.url);
        if (!filePath) {
          response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Forbidden");
          return;
        }

        let fileStats;
        try {
          fileStats = await stat(filePath);
        } catch {
          response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Not found");
          return;
        }

        if (fileStats.isDirectory()) {
          response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
          response.end("Forbidden");
          return;
        }

        const contentType = mimeTypes[path.extname(filePath)] ?? "application/octet-stream";
        response.writeHead(200, {
          "Cache-Control": "no-store",
          "Content-Type": contentType,
        });
        createReadStream(filePath).pipe(response);
      } catch (error) {
        response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Failed to serve the built site");
        console.error(error);
      }
    });

    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        reject(new Error("Failed to start the local PDF export server."));
        return;
      }
      resolve({ port: address.port, server });
    });
  });
}

async function assertBuildOutputExists() {
  await Promise.all([
    access(path.join(distDirectory, "cv-pdf", "index.html")),
    access(path.join(distDirectory, "cv-pdf-long", "index.html")),
  ]);
}

async function validateShortPdfPageCount(pdfBytes) {
  const pdfDocument = await PDFDocument.load(pdfBytes);
  const pageCount = pdfDocument.getPageCount();

  if (pageCount > 2) {
    throw new Error(
      `Generated short PDF is ${pageCount} pages; expected at most 2.`,
    );
  }

  return pageCount;
}

async function validateLongPdfPageCount(pdfBytes) {
  const pdfDocument = await PDFDocument.load(pdfBytes);
  const pageCount = pdfDocument.getPageCount();

  if (pageCount < 2 || pageCount > 20) {
    throw new Error(
      `Generated long PDF is ${pageCount} pages; expected between 2 and 20.`,
    );
  }

  return pageCount;
}

const pdfVariants = [
  {
    variant: "short",
    routePath: "/cv-pdf/",
    waitSelector: ".pdf-page",
    validatePageCount: validateShortPdfPageCount,
    stampFooters: false,
    buildPdfOptions: () => ({
      preferCSSPageSize: true,
      printBackground: true,
    }),
  },
  {
    variant: "long",
    routePath: "/cv-pdf-long/",
    waitSelector: ".pdf-document--long",
    validatePageCount: validateLongPdfPageCount,
    stampFooters: true,
    // Shared short-PDF CSS forces `@page { margin: 0 }` and unbreakable
    // cards. Override at print time so long content leaves a footer band.
    pageStyle: `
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

      .pdf-document--long .pdf-experience-card + .pdf-experience-card,
      .pdf-document--long .pdf-skill-card + .pdf-skill-card,
      .pdf-document--long .pdf-education-card + .pdf-education-card {
        padding-top: 0 !important;
        border-top: 0 !important;
      }
    `,
    buildPdfOptions: () => ({
      preferCSSPageSize: true,
      printBackground: true,
    }),
  },
];

async function stampLongPdfFooters(pdfBytes, cvName) {
  const pdfDocument = await PDFDocument.load(pdfBytes);
  const pages = pdfDocument.getPages();
  const font = await pdfDocument.embedFont(StandardFonts.HelveticaBold);
  const fontSize = 7;
  const footerColor = rgb(0.353, 0.38, 0.447);
  const ruleColor = rgb(0.855, 0.863, 0.882);
  const sideInset = 34;
  // Sit inside the 28mm @page bottom margin (~79pt).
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

async function writePdfOutputs(outputFileName, pdfBytes) {
  const downloadsOutputPath = path.join(downloadsDirectory, outputFileName);
  const distOutputPath = path.join(distDirectory, "downloads", outputFileName);

  await Promise.all([
    mkdir(path.dirname(downloadsOutputPath), { recursive: true }),
    mkdir(path.dirname(distOutputPath), { recursive: true }),
  ]);

  await Promise.all([
    writeFile(downloadsOutputPath, pdfBytes),
    writeFile(distOutputPath, pdfBytes),
  ]);

  return { downloadsOutputPath, distOutputPath };
}

async function exportPdfVariant(page, port, cvName, variantConfig) {
  const outputFileName = `${downloadBaseName(cvName, variantConfig.variant)}.pdf`;
  const pdfOptions = variantConfig.buildPdfOptions(cvName);

  await page.goto(`http://127.0.0.1:${port}${variantConfig.routePath}`, {
    waitUntil: "networkidle0",
  });
  await page.waitForSelector(variantConfig.waitSelector);
  await page.evaluate(async () => {
    if ("fonts" in document) {
      await document.fonts.ready;
    }
  });

  if (variantConfig.pageStyle) {
    await page.addStyleTag({ content: variantConfig.pageStyle });
  }

  console.log(
    `Generating ${variantConfig.variant} PDF...`,
    path.join(downloadsDirectory, outputFileName),
  );

  let pdfBytes = await page.pdf(pdfOptions);
  if (variantConfig.stampFooters) {
    pdfBytes = await stampLongPdfFooters(pdfBytes, cvName);
  }

  const { downloadsOutputPath, distOutputPath } = await writePdfOutputs(
    outputFileName,
    pdfBytes,
  );
  const pageCount = await variantConfig.validatePageCount(pdfBytes);

  console.log(`PDF generated: ${downloadsOutputPath}`);
  console.log(`PDF copied to: ${distOutputPath}`);
  console.log(`PDF pages: ${pageCount}`);
}

async function exportPdf() {
  await assertBuildOutputExists();

  const cvName = await loadCvName();
  const browserExecutablePath = findBrowserExecutable();
  const { port, server } = await startStaticServer();
  let browser;

  try {
    browser = await puppeteer.launch({
      executablePath: browserExecutablePath,
      headless: true,
      args: [
        ...(process.platform === "linux"
          ? ["--no-sandbox", "--disable-setuid-sandbox"]
          : []),
        "--disable-dev-shm-usage",
      ],
    });

    const page = await browser.newPage();
    await page.emulateMediaType("print");

    for (const variantConfig of pdfVariants) {
      await exportPdfVariant(page, port, cvName, variantConfig);
    }
  } finally {
    if (browser) {
      await browser.close();
    }

    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(undefined);
      });
    });
  }
}

exportPdf().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
