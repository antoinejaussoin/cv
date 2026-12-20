import { z } from "zod";
import { DEFAULT_SECTIONS, SECTION_IDS, type Cv } from "../types";

const pictureSchema = z.object({
  src: z.string(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
});

const cvSchema = z.object({
  name: z.string(),
  bio: z.string(),
  title: z.string(),
  subtitle: z.string(),
  email: z.string(),
  phone: z.string(),
  website: z.string(),
  address1: z.string(),
  address2: z.string(),
  portrait: z.array(pictureSchema),
  profile: z.string(),
  pdfSummary: z.string(),
  socials: z.array(
    z.object({
      label: z.string(),
      href: z.string(),
      detail: z.string(),
    }),
  ),
  work: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      type: z.string(),
      dates: z.object({
        from: z.string(),
        to: z.string().optional(),
      }),
      techs: z.array(z.string()),
      website: z.string(),
      description: z.string(),
      shortDescription: z.string(),
    }),
  ),
  education: z.array(
    z.object({
      school: z.string(),
      diploma: z.string(),
      location: z.string(),
      date: z.string(),
      description: z.string(),
      shortDescription: z.string(),
    }),
  ),
  skills: z.array(
    z.object({
      name: z.string(),
      level: z.string(),
      startYear: z.number(),
      related: z.array(z.string()),
      description: z.string(),
      shortDescription: z.string(),
    }),
  ),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      shortDescription: z.string(),
      website: z.string(),
      pictures: z.array(pictureSchema),
    }),
  ),
  sections: z
    .array(
      z.object({
        id: z.enum(SECTION_IDS),
        visible: z.boolean(),
      }),
    )
    .optional(),
});

export function parseCv(input: unknown): Cv {
  const parsed = cvSchema.parse(input);
  const sections = parsed.sections?.length
    ? parsed.sections
    : DEFAULT_SECTIONS;

  const seen = new Set(sections.map((section) => section.id));
  const missing = DEFAULT_SECTIONS.filter((section) => !seen.has(section.id));

  return {
    ...parsed,
    sections: [...sections, ...missing],
  };
}

export function safeParseCv(input: unknown):
  | { ok: true; data: Cv }
  | { ok: false; error: string } {
  const result = cvSchema.safeParse(input);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues
        .map((issue) => `${issue.path.join(".") || "cv"}: ${issue.message}`)
        .join("; "),
    };
  }

  return { ok: true, data: parseCv(result.data) };
}
