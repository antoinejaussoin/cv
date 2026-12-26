import type { APIRoute } from "astro";
import { editFieldWithClaude } from "../../../lib/claude";
import { longJsonResponse } from "../../../lib/long-json";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const prompt = String(body.prompt ?? "").trim();
  const text = String(body.text ?? "");
  const fieldLabel = String(body.fieldLabel ?? "Field").trim() || "Field";

  if (!prompt) {
    return Response.json({ error: "Enter a prompt." }, { status: 400 });
  }

  return longJsonResponse(async () => ({
    text: await editFieldWithClaude(text, prompt, fieldLabel),
  }));
};
