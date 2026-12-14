import fs from "node:fs";
import path from "node:path";
import chromium from "@sparticuz/chromium-min";
import puppeteer, { type Browser } from "puppeteer-core";
import type { DocumentPaperSize } from "@/types/documents";

const DEFAULT_REMOTE_CHROMIUM_PACK =
  "https://github.com/Sparticuz/chromium/releases/download/v133.0.0/chromium-v133.0.0-pack.tar";

let cachedFontCss: string | null = null;
let cachedIMonoLogoDataUri: string | null = null;

function resolveWebAssetPath(...segments: string[]): string {
  const candidates = [
    path.join(process.cwd(), ...segments),
    path.join(process.cwd(), "web", ...segments),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

/**
 * Reads local SIL-OFL woff2 font bundles (`Hedvig Letters Sans`, `Lato`,
 * `Spline Sans Mono`, `Noto Sans Bengali`) into base64 `@font-face` CSS once
 * so PDF generation works 100% offline with full HarfBuzz Bengali shaping.
 */
export function getEmbeddedPdfFontCss(): string {
  if (cachedFontCss !== null) return cachedFontCss;

  const fontDir = resolveWebAssetPath("assets", "fonts", "pdf");
  const templatePath = path.join(fontDir, "fonts.css.template");
  if (!fs.existsSync(templatePath)) {
    cachedFontCss = "";
    return cachedFontCss;
  }

  let css = fs.readFileSync(templatePath, "utf8");
  css = css.replace(/__FONT_DIR__\/([A-Za-z0-9_.-]+\.woff2)/g, (_m, file) => {
    const filePath = path.join(fontDir, file);
    if (!fs.existsSync(filePath)) return "";
    const b64 = fs.readFileSync(filePath).toString("base64");
    return `data:font/woff2;base64,${b64}`;
  });

  cachedFontCss = css;
  return cachedFontCss;
}

export function getEmbeddedIMonoLogoDataUri(): string {
  if (cachedIMonoLogoDataUri !== null) return cachedIMonoLogoDataUri;
  const logoPath = resolveWebAssetPath("public", "images", "imono-logo.png");
  if (!fs.existsSync(logoPath)) {
    cachedIMonoLogoDataUri = "";
    return cachedIMonoLogoDataUri;
  }
  const b64 = fs.readFileSync(logoPath).toString("base64");
  cachedIMonoLogoDataUri = `data:image/png;base64,${b64}`;
  return cachedIMonoLogoDataUri;
}

function findLocalDesktopChromium(): string | null {
  const envPath = (
    process.env.CHROMIUM_EXECUTABLE_PATH ||
    process.env.CHROME_EXECUTABLE_PATH ||
    ""
  ).trim();
  if (envPath && fs.existsSync(envPath)) return envPath;

  const candidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

async function launchPdfBrowser(): Promise<Browser> {
  const localPath = findLocalDesktopChromium();
  if (localPath && process.env.VERCEL !== "1") {
    return puppeteer.launch({
      executablePath: localPath,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--font-render-hinting=none",
      ],
    });
  }

  const packUrl = (
    process.env.CHROMIUM_PACK_URL || DEFAULT_REMOTE_CHROMIUM_PACK
  ).trim();
  const executablePath = await chromium.executablePath(packUrl);
  return puppeteer.launch({
    args: [
      ...chromium.args,
      "--disable-dev-shm-usage",
      "--font-render-hinting=none",
    ],
    defaultViewport: { width: 1240, height: 1754, deviceScaleFactor: 2 },
    executablePath,
    headless: true,
  });
}

export async function renderHtmlToPdfBuffer(params: {
  html: string;
  paperSize?: DocumentPaperSize;
}): Promise<Buffer> {
  let browser: Browser | null = null;
  try {
    browser = await launchPdfBrowser();
    const page = await browser.newPage();
    // Strict safety: static HTML document rendering must never execute scripts
    await page.setJavaScriptEnabled(false);
    // Block all external network fetches inside Chromium; fonts and logos are inline data URIs
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = req.url();
      if (url.startsWith("data:") || url.startsWith("about:")) {
        void req.continue();
      } else {
        void req.abort();
      }
    });

    await page.setContent(params.html, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const format = params.paperSize === "a5" ? "A5" : "A4";
    const pdfBytes = await page.pdf({
      format,
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: params.paperSize === "a5" ? "9mm" : "12mm",
        right: params.paperSize === "a5" ? "9mm" : "12mm",
        bottom: params.paperSize === "a5" ? "11mm" : "13mm",
        left: params.paperSize === "a5" ? "9mm" : "12mm",
      },
    });
    return Buffer.from(pdfBytes);
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

export async function renderHtmlFirstPagePreviewPng(
  html: string,
  paperSize: DocumentPaperSize = "a4"
): Promise<Buffer> {
  let browser: Browser | null = null;
  try {
    browser = await launchPdfBrowser();
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = req.url();
      if (url.startsWith("data:") || url.startsWith("about:")) {
        void req.continue();
      } else {
        void req.abort();
      }
    });
    await page.setViewport({
      width: paperSize === "a5" ? 560 : 794,
      height: paperSize === "a5" ? 794 : 1123,
      deviceScaleFactor: 2,
    });
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const png = await page.screenshot({ fullPage: true, type: "png" });
    return Buffer.from(png);
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
