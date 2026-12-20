import type { APIRoute } from "astro";
import {
  getRevisionById,
  getVersionById,
  updateVersion,
} from "../../../../../../../lib/db";
import { generateDownloads } from "../../../../../../../lib/generate";
import { prerenderCanonical } from "../../../../../../../lib/prerender";

export const POST: APIRoute = async ({ params }) => {
  const version = await getVersionById(params.id ?? "");
  if (!version) {
    return Response.json({ error: "Version not found" }, { status: 404 });
  }

  const revision = await getRevisionById(version.id, params.revisionId ?? "");
  if (!revision) {
    return Response.json({ error: "Revision not found" }, { status: 404 });
  }

  try {
    const restored = await updateVersion(version.id, {
      slug: version.isCanonical ? null : (revision.slug ?? version.slug),
      label: revision.label,
      data: revision.data,
      note: `Rolled back to ${new Date(revision.createdAt).toLocaleString("en-GB")}`,
    });
    const generated = await generateDownloads(restored);
    if (restored.isCanonical) {
      await prerenderCanonical();
    }
    return Response.json({ version: restored, warnings: generated.warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Rollback failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
