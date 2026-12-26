import type { APIRoute } from "astro";
import {
  deleteVersion,
  getVersionById,
  listCustomVersions,
  updateVersion,
} from "../../../../lib/db";
import { getServerOrigin } from "../../../../lib/env";
import { generateDownloads } from "../../../../lib/generate";
import { prerenderCanonical } from "../../../../lib/prerender";
import { validateSlug } from "../../../../lib/slug";
import { safeParseCv } from "../../../../lib/validate";

export const PUT: APIRoute = async ({ params, request }) => {
  const id = params.id ?? "";
  const current = await getVersionById(id);
  if (!current) {
    return Response.json({ error: "Version not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = safeParseCv(body.data);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  let slug = current.slug;
  if (!current.isCanonical) {
    const nextSlug = String(body.slug ?? current.slug ?? "");
    const slugError = validateSlug(nextSlug);
    if (slugError) {
      return Response.json({ error: slugError }, { status: 400 });
    }
    slug = nextSlug.trim().toLowerCase();
  }

  try {
    const version = await updateVersion(id, {
      slug,
      label: String(body.label ?? current.label),
      data: parsed.data,
      styleId: typeof body.styleId === "string" ? body.styleId : current.styleId,
    });
    const origin = getServerOrigin(request);
    const generated = await generateDownloads(version, origin);
    if (version.isCanonical) {
      await prerenderCanonical(origin);
      const customVersions = await listCustomVersions();
      for (const customVersion of customVersions) {
        await generateDownloads(customVersion, origin);
      }
    }
    return Response.json({ version, warnings: generated.warnings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Save failed";
    return Response.json({ error: message }, { status: 400 });
  }
};

export const DELETE: APIRoute = async ({ params }) => {
  try {
    await deleteVersion(params.id ?? "");
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
