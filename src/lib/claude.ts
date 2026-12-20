import Anthropic from "@anthropic-ai/sdk";
import type { Cv } from "../types";
import { getAnthropicApiKey, getClaudeModel } from "./env";
import { parseCv, safeParseCv } from "./validate";

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1]?.trim() || trimmed;
  return JSON.parse(candidate);
}

export async function editCvWithClaude(cv: Cv, prompt: string): Promise<Cv> {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: getClaudeModel(),
    max_tokens: 16000,
    system: `You edit a CV JSON document. Return only valid JSON for the full CV object, with no markdown and no commentary.
Keep the same schema and field names. You may rewrite text, reorder or add/remove items, and change section visibility.
Do not invent image files; keep existing portrait and project picture src values unless the user asks to remove them.
Preserve markdown in profile and description fields.`,
    messages: [
      {
        role: "user",
        content: `Current CV JSON:\n${JSON.stringify(cv, null, 2)}\n\nUser request:\n${prompt}`,
      },
    ],
  });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  let parsed: unknown;
  try {
    parsed = extractJson(text);
  } catch {
    throw new Error("Claude did not return valid JSON.");
  }

  const result = safeParseCv(parsed);
  if (!result.ok) {
    throw new Error(`Claude returned CV data that failed validation: ${result.error}`);
  }

  return parseCv(result.data);
}

export async function editFieldWithClaude(
  text: string,
  prompt: string,
  fieldLabel: string,
): Promise<string> {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: getClaudeModel(),
    max_tokens: 4000,
    system: `You rewrite a single CV field. Return only the revised field text, with no markdown fences and no commentary.
Keep the same general format as the original: plain text stays plain text, markdown stays markdown.
Do not add a title or label unless the user asks for it.`,
    messages: [
      {
        role: "user",
        content: `Field: ${fieldLabel}\n\nCurrent text:\n${text}\n\nUser request:\n${prompt}`,
      },
    ],
  });

  const revised = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();

  if (!revised) {
    throw new Error("Claude returned an empty field.");
  }

  return revised.replace(/^```(?:\w+)?\s*([\s\S]*?)```$/, "$1").trim();
}
