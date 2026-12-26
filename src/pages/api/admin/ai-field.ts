import type { APIRoute } from "astro";
import { editFieldWithClaude } from "../../../lib/claude";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const prompt = String(body.prompt ?? "").trim();
  const text = String(body.text ?? "");
  const fieldLabel = String(body.fieldLabel ?? "Field").trim() || "Field";

  if (!prompt) {
    return Response.json({ error: "Enter a prompt." }, { status: 400 });
  }

  try {
    const revised = await editFieldWithClaude(text, prompt, fieldLabel);
    return Response.json({ text: revised });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Claude request failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
