import type { APIRoute } from "astro";
import { getStyleById, getStyleRevisionById } from "../../../../../../lib/db";
import { diffStyle } from "../../../../../../lib/diff";

export const GET: APIRoute = async ({ params }) => {
  const style = await getStyleById(params.id ?? "");
  if (!style) {
    return Response.json({ error: "Style not found" }, { status: 404 });
  }

  const revision = await getStyleRevisionById(style.id, params.revisionId ?? "");
  if (!revision) {
    return Response.json({ error: "Revision not found" }, { status: 404 });
  }

  return Response.json({
    revision,
    changes: diffStyle(
      {
        label: revision.label,
        siteCss: revision.siteCss,
        pdfCss: revision.pdfCss,
      },
      {
        label: style.label,
        siteCss: style.siteCss,
        pdfCss: style.pdfCss,
      },
    ),
  });
};
