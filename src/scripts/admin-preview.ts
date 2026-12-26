export type PreviewSurface = "site" | "pdf" | "pdf-long" | "pdf-file";

export interface PreviewPayload {
  cv: unknown;
  siteCss: string;
  pdfCss: string;
}

const PREVIEW_PATHS: Record<Exclude<PreviewSurface, "pdf-file">, string> = {
  site: "/admin/preview/site",
  pdf: "/admin/preview/pdf",
  "pdf-long": "/admin/preview/pdf-long",
};

export function createPreviewKey(): string {
  const storageKey = "cv-preview-key";
  const existing = sessionStorage.getItem(storageKey);
  if (existing) {
    return existing;
  }
  const key = crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return key;
}

export function previewUrl(
  surface: Exclude<PreviewSurface, "pdf-file">,
  key: string,
  stamp = Date.now(),
): string {
  return `${PREVIEW_PATHS[surface]}?key=${encodeURIComponent(key)}&t=${stamp}`;
}

export async function publishPreviewDraft(
  key: string,
  payload: PreviewPayload,
): Promise<void> {
  const response = await fetch("/api/admin/preview-draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, ...payload }),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Could not update preview");
  }

  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel("cv-preview");
    channel.postMessage({ key });
    channel.close();
  }
}

export async function generatePreviewPdf(
  key: string,
  payload: PreviewPayload,
  variant: "short" | "long",
): Promise<string> {
  const response = await fetch("/api/admin/preview-pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, variant, ...payload }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: "Could not generate PDF" }));
    throw new Error(body.error || "Could not generate PDF");
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

function reviveScripts(doc: Document): void {
  for (const oldScript of [...doc.querySelectorAll("script")]) {
    const script = doc.createElement("script");
    for (const attr of oldScript.attributes) {
      script.setAttribute(attr.name, attr.value);
    }
    script.textContent = oldScript.textContent;
    oldScript.replaceWith(script);
  }
}

async function replacePreviewDocument(
  iframe: HTMLIFrameElement,
  url: string,
  scroll: { x: number; y: number } | null,
): Promise<void> {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) {
    throw new Error("Could not update preview");
  }

  const html = await response.text();
  const nextDocument = new DOMParser().parseFromString(html, "text/html");
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    throw new Error("Preview frame is not ready");
  }

  doc.replaceChild(
    doc.importNode(nextDocument.documentElement, true),
    doc.documentElement,
  );
  reviveScripts(doc);

  if (scroll) {
    win.scrollTo(scroll.x, scroll.y);
    window.requestAnimationFrame(() => {
      win.scrollTo(scroll.x, scroll.y);
    });
  }
}

export function mountPreviewPane(options: {
  iframe: HTMLIFrameElement;
  getPayload: () => PreviewPayload;
  getSurface: () => PreviewSurface;
  setStatus?: (message: string, isError?: boolean) => void;
}): {
  key: string;
  refresh: () => void;
  schedule: () => void;
  setFocusPath: (path: string | null) => void;
  resetScroll: () => void;
  openTab: () => void;
  generatePdf: (variant: "short" | "long") => Promise<void>;
} {
  const key = createPreviewKey();
  let timer: number | undefined;
  let pdfUrl: string | null = null;
  let stamp = Date.now();
  let loadedSurface: PreviewSurface | null = null;
  let updateId = 0;
  let preserveScroll = true;

  const currentScroll = () => {
    try {
      const win = options.iframe.contentWindow;
      if (!win) return { x: 0, y: 0 };
      return { x: win.scrollX, y: win.scrollY };
    } catch {
      return { x: 0, y: 0 };
    }
  };

  const showSurface = async () => {
    const surface = options.getSurface();
    if (surface === "pdf-file" && pdfUrl) {
      options.iframe.src = pdfUrl;
      loadedSurface = "pdf-file";
      return;
    }

    const htmlSurface = surface === "pdf-file" ? "pdf" : surface;
    const url = previewUrl(htmlSurface, key, stamp);
    const canPatch =
      loadedSurface === htmlSurface &&
      Boolean(options.iframe.contentDocument?.documentElement);

    if (!canPatch) {
      loadedSurface = null;
      options.iframe.src = url;
      return;
    }

    const scroll = preserveScroll ? currentScroll() : { x: 0, y: 0 };
    const parentScroll = { x: window.scrollX, y: window.scrollY };
    await replacePreviewDocument(options.iframe, url, scroll);
    window.scrollTo(parentScroll.x, parentScroll.y);
  };

  options.iframe.addEventListener("load", () => {
    const surface = options.getSurface();
    loadedSurface = surface === "pdf-file" ? "pdf-file" : surface;
  });

  const refresh = () => {
    stamp = Date.now();
    const currentUpdate = ++updateId;
    void publishPreviewDraft(key, options.getPayload())
      .then(() => {
        if (currentUpdate !== updateId) return;
        if (options.getSurface() !== "pdf-file") {
          return showSurface();
        }
      })
      .catch((error) => {
        options.setStatus?.(
          error instanceof Error ? error.message : "Preview update failed",
          true,
        );
      });
  };

  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(refresh, 350);
  };

  return {
    key,
    refresh: () => {
      preserveScroll = true;
      refresh();
    },
    schedule,
    setFocusPath: () => {
      // Preview updates stay in place.
    },
    resetScroll: () => {
      preserveScroll = false;
    },
    openTab: () => {
      const surface = options.getSurface();
      const htmlSurface = surface === "pdf-file" ? "pdf" : surface;
      window.open(previewUrl(htmlSurface, key, Date.now()), "_blank", "noopener");
    },
    generatePdf: async (variant) => {
      options.setStatus?.("Generating preview PDF...");
      const url = await generatePreviewPdf(key, options.getPayload(), variant);
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
      pdfUrl = url;
      preserveScroll = false;
      options.iframe.src = url;
      loadedSurface = "pdf-file";
      options.setStatus?.("Preview PDF ready.");
    },
  };
}
