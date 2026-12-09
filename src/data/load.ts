import type { Cv } from "../types";
import cv from "virtual:cv-person";

const PEOPLE = ["antoine", "claire"] as const;
const DEFAULT_PERSON = "antoine";

type PersonSlug = (typeof PEOPLE)[number];

function resolvePerson(value: string | undefined): PersonSlug {
  const person = (value ?? DEFAULT_PERSON).trim().toLowerCase();

  if (!PEOPLE.includes(person as PersonSlug)) {
    throw new Error(
      `Unknown CV_PERSON "${value ?? ""}". Expected one of: ${PEOPLE.join(", ")}.`,
    );
  }

  return person as PersonSlug;
}

export function getPersonSlug(): PersonSlug {
  return resolvePerson(
    (import.meta.env.CV_PERSON as string | undefined) ?? process.env.CV_PERSON,
  );
}

export function loadCv(): Cv {
  return cv;
}

export type DownloadVariant = "short" | "long";

export function downloadFileName(
  cvData: Cv,
  extension: "pdf" | "rtf",
  variant: DownloadVariant = "short",
): string {
  const base = `${cvData.name.trim().replace(/\s+/g, "_")}_CV`;
  const stem = variant === "long" ? `${base}_Long` : base;
  return `${stem}.${extension}`;
}
