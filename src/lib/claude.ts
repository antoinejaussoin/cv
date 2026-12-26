import Anthropic from "@anthropic-ai/sdk";
import type { Cv } from "../types";
import { getAnthropicApiKey, getClaudeModel } from "./env";
import { parseCv, safeParseCv } from "./validate";

const CLAUDE_TIMEOUT_MS = 30 * 60 * 1000;

function createClient(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, timeout: CLAUDE_TIMEOUT_MS });
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1]?.trim() || trimmed;
  return JSON.parse(candidate);
}

function messageText(response: {
  content: Array<{ type: string; text?: string }>;
}): string {
  return response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n");
}

function assertComplete(
  response: { stop_reason: string | null },
  label: string,
): void {
  if (response.stop_reason === "max_tokens") {
    throw new Error(`Claude ran out of space while rewriting ${label}.`);
  }
}

function fieldMaxTokens(text: string): number {
  return Math.min(32_000, Math.max(4_000, Math.ceil(text.length / 2) + 1_000));
}

export async function editCvWithClaude(cv: Cv, prompt: string): Promise<Cv> {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }

  const client = createClient(apiKey);
  const stream = client.messages.stream({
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
  const response = await stream.finalMessage();
  assertComplete(response, "the CV");

  const text = messageText(response);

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

export async function editStyleWithClaude(
  style: { siteCss: string; pdfCss: string },
  prompt: string,
): Promise<{ siteCss: string; pdfCss: string }> {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set.");
  }

  const client = createClient(apiKey);
  const stream = client.messages.stream({
    model: getClaudeModel(),
    max_tokens: 32000,
    system: `You edit CV stylesheets. Return only valid JSON with exactly two string fields: siteCss and pdfCss.
siteCss styles the public website. pdfCss styles both the short and long PDF layouts.
Keep the existing CSS structure unless the user asks for a redesign. You may change colours, fonts, spacing, layout, and any other CSS.
Do not wrap the JSON in markdown. Do not add commentary.`,
    messages: [
      {
        role: "user",
        content: `Current siteCss:\n${style.siteCss}\n\nCurrent pdfCss:\n${style.pdfCss}\n\nUser request:\n${prompt}`,
      },
    ],
  });
  const response = await stream.finalMessage();
  assertComplete(response, "the CSS");

  const text = messageText(response);

  let parsed: unknown;
  try {
    parsed = extractJson(text);
  } catch {
    throw new Error("Claude did not return valid JSON.");
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as { siteCss?: unknown }).siteCss !== "string" ||
    typeof (parsed as { pdfCss?: unknown }).pdfCss !== "string"
  ) {
    throw new Error("Claude returned style data that failed validation.");
  }

  return {
    siteCss: (parsed as { siteCss: string }).siteCss,
    pdfCss: (parsed as { pdfCss: string }).pdfCss,
  };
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

  const client = createClient(apiKey);
  const stream = client.messages.stream({
    model: getClaudeModel(),
    max_tokens: fieldMaxTokens(text),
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
  const response = await stream.finalMessage();
  assertComplete(response, fieldLabel);

  const revised = messageText(response).trim();

  if (!revised) {
    throw new Error("Claude returned an empty field.");
  }

  return revised.replace(/^```(?:\w+)?\s*([\s\S]*?)```$/, "$1").trim();
}
