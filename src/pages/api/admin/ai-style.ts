import type { APIRoute } from "astro";
import { editStyleWithClaude } from "../../../lib/claude";
import { longJsonResponse } from "../../../lib/long-json";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const prompt = String(body.prompt ?? "").trim();
  if (!prompt) {
    return Response.json({ error: "Enter a prompt." }, { status: 400 });
  }

  return longJsonResponse(() =>
    editStyleWithClaude(
      {
        siteCss: String(body.siteCss ?? ""),
        pdfCss: String(body.pdfCss ?? ""),
      },
      prompt,
    ),
  );
};
