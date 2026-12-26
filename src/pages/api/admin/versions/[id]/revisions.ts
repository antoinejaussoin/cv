import type { APIRoute } from "astro";
import { getVersionById, listRevisions } from "../../../../../lib/db";

export const GET: APIRoute = async ({ params }) => {
  const version = await getVersionById(params.id ?? "");
  if (!version) {
    return Response.json({ error: "Version not found" }, { status: 404 });
  }

  const revisions = await listRevisions(version.id);
  return Response.json({
    revisions: revisions.map((revision) => ({
      id: revision.id,
      label: revision.label,
      slug: revision.slug,
      note: revision.note,
      createdAt: revision.createdAt,
    })),
  });
};
