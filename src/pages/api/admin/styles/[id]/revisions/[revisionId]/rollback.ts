import type { APIRoute } from "astro";
import {
  getStyleById,
  getStyleRevisionById,
  updateStyle,
} from "../../../../../../../lib/db";
import { getServerOrigin } from "../../../../../../../lib/env";
import { regenerateStyleDependents } from "../../../../../../../lib/regenerate";

export const POST: APIRoute = async ({ params, request }) => {
  const style = await getStyleById(params.id ?? "");
  if (!style) {
    return Response.json({ error: "Style not found" }, { status: 404 });
  }

  const revision = await getStyleRevisionById(style.id, params.revisionId ?? "");
  if (!revision) {
    return Response.json({ error: "Revision not found" }, { status: 404 });
  }

  try {
    const restored = await updateStyle(style.id, {
      label: revision.label,
      siteCss: revision.siteCss,
      pdfCss: revision.pdfCss,
      note: `Rolled back to ${new Date(revision.createdAt).toLocaleString("en-GB")}`,
    });
    const warnings = await regenerateStyleDependents(
      restored.id,
      getServerOrigin(request),
    );
    return Response.json({ style: restored, warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Rollback failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
