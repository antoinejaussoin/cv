import type { APIRoute } from "astro";
import { editCvWithClaude } from "../../../lib/claude";
import { longJsonResponse } from "../../../lib/long-json";
import { safeParseCv } from "../../../lib/validate";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const prompt = String(body.prompt ?? "").trim();
  if (!prompt) {
    return Response.json({ error: "Enter a prompt." }, { status: 400 });
  }

  const parsed = safeParseCv(body.cv);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  return longJsonResponse(async () => ({
    cv: await editCvWithClaude(parsed.data, prompt),
  }));
};
