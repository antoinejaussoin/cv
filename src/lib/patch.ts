import type { Cv } from "../types";
import { parseCv, safeParseCv } from "./validate";

export type CvPatch = Record<string, unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isReplacePatch(
  value: unknown,
): value is { replace: unknown[] } {
  return isPlainObject(value) && Array.isArray(value.replace);
}

function deepEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function computeValuePatch(base: unknown, next: unknown): unknown {
  if (deepEqual(base, next)) {
    return undefined;
  }

  if (Array.isArray(base) || Array.isArray(next)) {
    const baseItems = Array.isArray(base) ? base : [];
    const nextItems = Array.isArray(next) ? next : [];
    const itemsAreObjects = [...baseItems, ...nextItems].some((item) =>
      isPlainObject(item),
    );

    if (!itemsAreObjects || baseItems.length !== nextItems.length) {
      return { replace: nextItems };
    }

    const sparse = nextItems.map((item, index) => {
      const itemPatch = computeValuePatch(baseItems[index], item);
      return itemPatch === undefined ? null : itemPatch;
    });

    return sparse.some((item) => item !== null) ? sparse : undefined;
  }

  if (isPlainObject(base) || isPlainObject(next)) {
    const baseObject = isPlainObject(base) ? base : {};
    const nextObject = isPlainObject(next) ? next : {};
    const patch: Record<string, unknown> = {};

    for (const key of Object.keys(nextObject)) {
      const childPatch = computeValuePatch(baseObject[key], nextObject[key]);
      if (childPatch !== undefined) {
        patch[key] = childPatch;
      }
    }

    return Object.keys(patch).length > 0 ? patch : undefined;
  }

  return next;
}

function applyValuePatch(base: unknown, patch: unknown): unknown {
  if (patch === undefined) {
    return base;
  }

  if (isReplacePatch(patch)) {
    return patch.replace;
  }

  if (Array.isArray(patch)) {
    const baseItems = Array.isArray(base) ? base : [];
    return baseItems.map((item, index) =>
      index < patch.length && patch[index] !== null
        ? applyValuePatch(item, patch[index])
        : item,
    );
  }

  if (isPlainObject(patch)) {
    const baseObject = isPlainObject(base) ? { ...base } : {};
    for (const [key, value] of Object.entries(patch)) {
      baseObject[key] = applyValuePatch(baseObject[key], value);
    }
    return baseObject;
  }

  return patch;
}

export function computePatch(canonical: Cv, edited: Cv): CvPatch {
  const patch = computeValuePatch(canonical, edited);
  return isPlainObject(patch) ? patch : {};
}

export function applyPatch(canonical: Cv, patch: unknown): Cv {
  const resolved = applyValuePatch(canonical, patch ?? {});
  return parseCv(resolved);
}

export function looksLikeFullCv(data: unknown): boolean {
  return safeParseCv(data).ok;
}

export function isEmptyPatch(patch: unknown): boolean {
  return !isPlainObject(patch) || Object.keys(patch).length === 0;
}
