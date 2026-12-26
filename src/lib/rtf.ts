import type { Cv } from "../types";
import { downloadBaseName } from "./cv";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function markdownToPlainText(markdown: string): string {
  if (!markdown) {
    return "";
  }

  return markdown
    .replace(/\r\n/g, "\n")
    .replace(/  \n/g, "\n")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}

function formatDate(value: string): string {
  if (!value) {
    return "";
  }

  const parsedDate = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsedDate.valueOf())) {
    return value;
  }

  return dateFormatter.format(parsedDate);
}

function getYearsFromStartYear(startYear: number): number {
  const start = Number(startYear);
  if (!Number.isFinite(start)) {
    return 0;
  }
  return Math.max(new Date().getUTCFullYear() - start, 0);
}

function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\//, "");
}

type Paragraph = {
  style: string;
  parts: Array<{ text: string; bold?: boolean; italic?: boolean }>;
};

function createParagraph(
  style: string,
  parts: Paragraph["parts"] = [],
): Paragraph {
  return { style, parts };
}

function createTextParagraph(style: string, text: string): Paragraph {
  return createParagraph(style, text ? [{ text }] : []);
}

function createLabelValueParagraph(
  style: string,
  label: string,
  value: string,
): Paragraph {
  return createParagraph(style, [
    { text: label, bold: true },
    { text: value },
  ]);
}

function pushSpacer(paragraphs: Paragraph[]): void {
  if (paragraphs.length > 0 && paragraphs.at(-1)?.style !== "spacer") {
    paragraphs.push(createParagraph("spacer"));
  }
}

function pushSection(paragraphs: Paragraph[], title: string): void {
  pushSpacer(paragraphs);
  paragraphs.push(createTextParagraph("section", title));
}

function pushTextBlock(
  paragraphs: Paragraph[],
  text: string,
  style = "body",
): void {
  const normalizedText = markdownToPlainText(text);
  if (!normalizedText) {
    return;
  }

  for (const line of normalizedText.split("\n")) {
    paragraphs.push(createTextParagraph(style, line));
  }
}

function trimTrailingSpacers(paragraphs: Paragraph[]): void {
  while (paragraphs.at(-1)?.style === "spacer") {
    paragraphs.pop();
  }
}

function isVisible(cv: Cv, id: Cv["sections"][number]["id"]): boolean {
  return cv.sections.find((section) => section.id === id)?.visible !== false;
}

function buildDocumentParagraphs(cvData: Cv, variant: "short" | "long"): Paragraph[] {
  const useLongCopy = variant === "long";
  const work = [...cvData.work].sort((left, right) =>
    right.dates.from.localeCompare(left.dates.from),
  );
  const education = [...cvData.education].sort((left, right) =>
    right.date.localeCompare(left.date),
  );
  const paragraphs = [
    createTextParagraph("name", cvData.name),
    createTextParagraph("title", cvData.title),
    createTextParagraph("subtitle", cvData.subtitle.replace(/\s*-\s*/g, " / ")),
  ];

  if (cvData.email) {
    paragraphs.push(createLabelValueParagraph("contact", "Email: ", cvData.email));
  }
  if (cvData.phone) {
    paragraphs.push(createLabelValueParagraph("contact", "Phone: ", cvData.phone));
  }
  if (cvData.website) {
    paragraphs.push(
      createLabelValueParagraph("contact", "Website: ", stripProtocol(cvData.website)),
    );
  }
  if (cvData.address2) {
    paragraphs.push(
      createLabelValueParagraph("contact", "Location: ", cvData.address2),
    );
  }

  if (isVisible(cvData, "profile") && cvData.profile) {
    pushSection(paragraphs, "PROFILE");
    pushTextBlock(paragraphs, cvData.profile);
  }

  if (isVisible(cvData, "work") && work.length > 0) {
    pushSection(paragraphs, "EXPERIENCE");
    for (const job of work) {
      const fromDate = formatDate(job.dates.from);
      const toDate = job.dates.to ? formatDate(job.dates.to) : "Present";
      paragraphs.push(
        createParagraph("entryHeading", [
          { text: job.title, bold: true },
          { text: ` | ${job.company}` },
        ]),
      );
      paragraphs.push(
        createTextParagraph(
          "meta",
          `${job.location} | ${job.type} | ${fromDate} - ${toDate}`,
        ),
      );
      if (job.techs?.length) {
        paragraphs.push(
          createLabelValueParagraph("labelValue", "Technologies: ", job.techs.join(", ")),
        );
      }
      pushTextBlock(
        paragraphs,
        useLongCopy
          ? job.description || job.shortDescription
          : job.shortDescription || job.description,
      );
      pushSpacer(paragraphs);
    }
    trimTrailingSpacers(paragraphs);
  }

  if (isVisible(cvData, "education") && education.length > 0) {
    pushSection(paragraphs, "EDUCATION");
    for (const item of education) {
      paragraphs.push(
        createParagraph("entryHeading", [
          { text: item.diploma, bold: true },
          { text: ` | ${item.school}` },
        ]),
      );
      paragraphs.push(
        createTextParagraph("meta", `${item.location} | ${formatDate(item.date)}`),
      );
      pushTextBlock(paragraphs, item.description || item.shortDescription);
      pushSpacer(paragraphs);
    }
    trimTrailingSpacers(paragraphs);
  }

  if (isVisible(cvData, "skills") && cvData.skills?.length > 0) {
    pushSection(paragraphs, "SKILLS");
    for (const skill of cvData.skills) {
      paragraphs.push(
        createParagraph("entryHeading", [
          { text: skill.name, bold: true },
          {
            text: ` | ${skill.level} | ${getYearsFromStartYear(skill.startYear)} years`,
          },
        ]),
      );
      if (skill.related?.length) {
        paragraphs.push(
          createLabelValueParagraph("labelValue", "Related: ", skill.related.join(", ")),
        );
      }
      pushTextBlock(
        paragraphs,
        useLongCopy
          ? skill.description || skill.shortDescription
          : skill.shortDescription || skill.description,
      );
      pushSpacer(paragraphs);
    }
    trimTrailingSpacers(paragraphs);
  }

  if (isVisible(cvData, "projects") && cvData.projects?.length > 0) {
    pushSection(paragraphs, "PROJECTS");
    for (const project of cvData.projects) {
      paragraphs.push(createTextParagraph("entryHeading", project.name));
      if (project.website) {
        paragraphs.push(
          createLabelValueParagraph(
            "labelValue",
            "Website: ",
            stripProtocol(project.website),
          ),
        );
      }
      pushTextBlock(
        paragraphs,
        useLongCopy
          ? project.description || project.shortDescription
          : project.shortDescription || project.description,
      );
      pushSpacer(paragraphs);
    }
    trimTrailingSpacers(paragraphs);
  }

  return paragraphs;
}

function escapeRtf(text: string): string {
  let escaped = "";
  for (const character of text) {
    if (character === "\\") {
      escaped += "\\\\";
      continue;
    }
    if (character === "{") {
      escaped += "\\{";
      continue;
    }
    if (character === "}") {
      escaped += "\\}";
      continue;
    }
    if (character === "\t") {
      escaped += "\\tab ";
      continue;
    }
    const codePoint = character.codePointAt(0);
    if (codePoint && codePoint > 127) {
      escaped += `\\u${codePoint > 32767 ? codePoint - 65536 : codePoint}?`;
      continue;
    }
    escaped += character;
  }
  return escaped;
}

function renderParagraphParts(parts: Paragraph["parts"]): string {
  return parts
    .map((part) => {
      const controls = [];
      if (part.bold) controls.push("\\b");
      if (part.italic) controls.push("\\i");
      if (controls.length === 0) {
        return escapeRtf(part.text);
      }
      return `{${controls.join("")} ${escapeRtf(part.text)}}`;
    })
    .join("");
}

function renderRtf(paragraphs: Paragraph[]): string {
  const styleControls: Record<string, string> = {
    name: "\\pard\\plain\\qc\\f0\\fs34\\sa120",
    title: "\\pard\\plain\\qc\\f0\\fs26\\sa60",
    subtitle: "\\pard\\plain\\qc\\f0\\fs22\\sa220",
    contact: "\\pard\\plain\\f0\\fs22\\sa40",
    section: "\\pard\\plain\\f0\\fs24\\sb160\\sa100",
    entryHeading: "\\pard\\plain\\f0\\fs23\\sa30",
    meta: "\\pard\\plain\\f0\\fs20\\sa30",
    labelValue: "\\pard\\plain\\f0\\fs21\\sa40",
    body: "\\pard\\plain\\f0\\fs22\\sa60",
    spacer: "\\pard\\plain\\f0\\fs8\\sa60",
  };

  const renderedParagraphs = paragraphs.map((paragraph) => {
    const controls = styleControls[paragraph.style] ?? styleControls.body;
    const effectiveParts =
      paragraph.style === "name" || paragraph.style === "title"
        ? paragraph.parts.map((part) => ({ ...part, bold: true }))
        : paragraph.style === "subtitle" || paragraph.style === "meta"
          ? paragraph.parts.map((part) => ({ ...part, italic: true }))
          : paragraph.style === "section"
            ? paragraph.parts.map((part) => ({ ...part, bold: true }))
            : paragraph.parts;
    const content = effectiveParts?.length ? renderParagraphParts(effectiveParts) : "";
    return `${controls} ${content}\\par`;
  });

  return [
    "{\\rtf1\\ansi\\deff0",
    "{\\fonttbl{\\f0 Arial;}}",
    "\\viewkind4\\uc1",
    ...renderedParagraphs,
    "}",
  ].join("\n");
}

export function buildRtf(cvData: Cv, variant: "short" | "long"): {
  fileName: string;
  content: string;
} {
  return {
    fileName: `${downloadBaseName(cvData.name, variant)}.rtf`,
    content: renderRtf(buildDocumentParagraphs(cvData, variant)),
  };
}
