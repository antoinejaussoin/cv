import type { APIRoute } from "astro";
import { getStyleById, listStyleRevisions } from "../../../../../lib/db";

export const GET: APIRoute = async ({ params }) => {
  const style = await getStyleById(params.id ?? "");
  if (!style) {
    return Response.json({ error: "Style not found" }, { status: 404 });
  }

  const revisions = await listStyleRevisions(style.id);
  return Response.json({
    revisions: revisions.map((revision) => ({
      id: revision.id,
      label: revision.label,
      note: revision.note,
      createdAt: revision.createdAt,
    })),
  });
};
