import type { APIRoute } from "astro";
import { savePreviewDraft } from "../../../lib/preview";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const key = String(body.key ?? "").trim();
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
    return Response.json({ ok: true, updatedAt: draft.updatedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save preview draft";
    return Response.json({ error: message }, { status: 400 });
  }
};
