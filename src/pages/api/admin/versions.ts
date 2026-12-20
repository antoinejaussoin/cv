import type { APIRoute } from "astro";
import { createVersion, getVersionById } from "../../../lib/db";
import { generateDownloads } from "../../../lib/generate";
import { validateSlug } from "../../../lib/slug";

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const sourceId = String(form.get("sourceId") ?? "");
  const label = String(form.get("label") ?? "").trim();
  const slug = String(form.get("slug") ?? "");
  const slugError = validateSlug(slug);

  if (!label) {
    return new Response("Label is required", { status: 400 });
  }
  if (slugError) {
    return new Response(slugError, { status: 400 });
  }

  const source = await getVersionById(sourceId);
  if (!source) {
    return new Response("Source version not found", { status: 404 });
  }

  try {
    const version = await createVersion({
      slug: slug.trim().toLowerCase(),
      label,
      data: source.data,
    });
    await generateDownloads(version);
    return new Response(null, {
      status: 303,
      headers: { Location: `/admin/versions/${version.id}` },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create version";
    return new Response(message, { status: 400 });
  }
};
