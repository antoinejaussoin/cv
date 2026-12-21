import type { APIRoute } from "astro";
import { getServerOrigin } from "../../../lib/env";
import { buildPdfs } from "../../../lib/pdf";
import {
  PREVIEW_HEADER,
  previewToken,
  savePreviewDraft,
} from "../../../lib/preview";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const key = String(body.key ?? "").trim();
  const variant = body.variant === "long" ? "long" : "short";
  if (!key) {
    return Response.json({ error: "Missing preview key." }, { status: 400 });
  }

  try {
    const draft = savePreviewDraft({
      key,
      cv: body.cv,
      siteCss: String(body.siteCss ?? ""),
      pdfCss: String(body.pdfCss ?? ""),
    });
    const origin = getServerOrigin(request);
    const query = `?key=${encodeURIComponent(key)}`;
    const pdfs = await buildPdfs(draft.cv, origin, null, {
      shortUrl: `${origin}/admin/preview/pdf${query}`,
      longUrl: `${origin}/admin/preview/pdf-long${query}`,
      headers: { [PREVIEW_HEADER]: previewToken() },
    });
    const pdf = variant === "long" ? pdfs.long : pdfs.short;
    return new Response(pdf.bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${pdf.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not generate preview PDF";
    return Response.json({ error: message }, { status: 400 });
  }
};
