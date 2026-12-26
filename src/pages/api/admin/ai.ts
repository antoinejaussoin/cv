import type { APIRoute } from "astro";
import { editCvWithClaude } from "../../../lib/claude";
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

  try {
    const cv = await editCvWithClaude(parsed.data, prompt);
    return Response.json({ cv });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Claude request failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
