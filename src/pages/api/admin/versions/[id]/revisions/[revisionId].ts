import type { APIRoute } from "astro";
import { getRevisionById, getVersionById } from "../../../../../../lib/db";
import { diffCv } from "../../../../../../lib/diff";

export const GET: APIRoute = async ({ params }) => {
  const version = await getVersionById(params.id ?? "");
  if (!version) {
    return Response.json({ error: "Version not found" }, { status: 404 });
  }

  const revision = await getRevisionById(version.id, params.revisionId ?? "");
  if (!revision) {
    return Response.json({ error: "Revision not found" }, { status: 404 });
  }

  return Response.json({
    revision,
    changes: diffCv(
      { label: revision.label, slug: revision.slug, data: revision.data },
      { label: version.label, slug: version.slug, data: version.data },
    ),
  });
};
