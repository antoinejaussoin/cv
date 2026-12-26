import type { APIRoute } from "astro";
import { safeParseCv } from "../../../../lib/validate";

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Upload a valid JSON file." }, { status: 400 });
  }

  const parsed = safeParseCv(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  return Response.json({ cv: parsed.data });
};
