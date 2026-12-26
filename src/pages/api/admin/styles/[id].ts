import type { APIRoute } from "astro";
import { deleteStyle, getStyleById, updateStyle } from "../../../../lib/db";
import { getServerOrigin } from "../../../../lib/env";
import { regenerateStyleDependents } from "../../../../lib/regenerate";

export const PUT: APIRoute = async ({ params, request }) => {
  const id = params.id ?? "";
  const current = await getStyleById(id);
  if (!current) {
    return Response.json({ error: "Style not found" }, { status: 404 });
  }

  const body = await request.json();
  const siteCss = String(body.siteCss ?? "");
  const pdfCss = String(body.pdfCss ?? "");
  if (!siteCss.trim() || !pdfCss.trim()) {
    return Response.json(
      { error: "Website CSS and PDF CSS are both required." },
      { status: 400 },
    );
  }

  try {
    const style = await updateStyle(id, {
      label: String(body.label ?? current.label).trim() || current.label,
      siteCss,
      pdfCss,
    });
    const warnings = await regenerateStyleDependents(
      style.id,
      getServerOrigin(request),
    );
    return Response.json({ style, warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Save failed";
    return Response.json({ error: message }, { status: 400 });
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  try {
    await deleteStyle(params.id ?? "");
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
