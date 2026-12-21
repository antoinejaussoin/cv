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

export function mountPreviewPane(options: {
  iframe: HTMLIFrameElement;
  getPayload: () => PreviewPayload;
  getSurface: () => PreviewSurface;
  setStatus?: (message: string, isError?: boolean) => void;
}): {
  key: string;
  refresh: () => void;
  schedule: () => void;
  openTab: () => void;
  generatePdf: (variant: "short" | "long") => Promise<void>;
} {
  const key = createPreviewKey();
  let timer: number | undefined;
  let pdfUrl: string | null = null;
  let stamp = Date.now();

  const showSurface = () => {
    const surface = options.getSurface();
    if (surface === "pdf-file" && pdfUrl) {
      options.iframe.src = pdfUrl;
      return;
    }
    const htmlSurface = surface === "pdf-file" ? "pdf" : surface;
    options.iframe.src = previewUrl(htmlSurface, key, stamp);
  };

  const refresh = () => {
    stamp = Date.now();
    void publishPreviewDraft(key, options.getPayload())
      .then(() => {
        if (options.getSurface() !== "pdf-file") {
          showSurface();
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
    refresh,
    schedule,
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
      options.iframe.src = url;
      options.setStatus?.("Preview PDF ready.");
    },
  };
}
