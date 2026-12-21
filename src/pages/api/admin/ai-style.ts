import type { APIRoute } from "astro";
import { editStyleWithClaude } from "../../../lib/claude";

export const POST: APIRoute = async ({ request }) => {
  const body = await request.json();
  const prompt = String(body.prompt ?? "").trim();
  if (!prompt) {
    return Response.json({ error: "Enter a prompt." }, { status: 400 });
  }

  try {
    const style = await editStyleWithClaude(
      {
        siteCss: String(body.siteCss ?? ""),
        pdfCss: String(body.pdfCss ?? ""),
      },
      prompt,
    );
    return Response.json(style);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Claude request failed";
    return Response.json({ error: message }, { status: 400 });
  }
};
