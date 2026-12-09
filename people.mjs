export const PEOPLE = ["antoine", "claire"];
export const DEFAULT_PERSON = "antoine";

/**
 * @param {string | undefined} value
 * @returns {string}
 */
export function resolvePerson(value = process.env.CV_PERSON) {
  const person = (value ?? DEFAULT_PERSON).trim().toLowerCase();

  if (!PEOPLE.includes(person)) {
    throw new Error(
      `Unknown CV_PERSON "${value ?? ""}". Expected one of: ${PEOPLE.join(", ")}.`,
    );
  }

  return person;
}

/**
 * @param {string} name
 * @param {"short" | "long"} [variant="short"]
 * @returns {string}
 */
export function downloadBaseName(name, variant = "short") {
  const base = `${name.trim().replace(/\s+/g, "_")}_CV`;
  return variant === "long" ? `${base}_Long` : base;
}
