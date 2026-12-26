import type { APIRoute } from "astro";
import { createStyle } from "../../../lib/db";

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData();
  const label = String(form.get("label") ?? "").trim();
  const sourceId = String(form.get("sourceId") ?? "").trim();

  if (!label) {
    return new Response("Label is required", { status: 400 });
  }

  try {
    const style = await createStyle({
      label,
      sourceId: sourceId || undefined,
    });
    return new Response(null, {
      status: 303,
      headers: { Location: `/admin/styles/${style.id}` },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create style";
    return new Response(message, { status: 400 });
  }
};
