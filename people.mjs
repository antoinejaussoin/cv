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
 * @returns {string}
 */
export function downloadBaseName(name) {
  return `${name.trim().replace(/\s+/g, "_")}_CV`;
}
