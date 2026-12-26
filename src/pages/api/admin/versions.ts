import type { APIRoute } from "astro";
import { createVersion } from "../../../lib/db";
import { getServerOrigin } from "../../../lib/env";
import { generateDownloads } from "../../../lib/generate";
import { slugify, validateSlug } from "../../../lib/slug";

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const sourceId = String(form.get("sourceId") ?? "");
  const label = String(form.get("label") ?? "").trim();
  const slug = slugify(label);
  const slugError = validateSlug(slug);

  if (!label) {
    return new Response("Label is required", { status: 400 });
  }
  if (slugError) {
    return new Response(
      slug
        ? slugError
        : "Could not build a URL slug from that label.",
      { status: 400 },
    );
  }

  try {
    const version = await createVersion({
      slug: slug.trim().toLowerCase(),
      label,
      sourceId,
    });
    await generateDownloads(version, getServerOrigin(request));
    return new Response(null, {
      status: 303,
      headers: { Location: `/admin/versions/${version.id}` },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create version";
    return new Response(message, { status: 400 });
  }
};
