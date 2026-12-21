import type { ChangeKind, Cv, CvChange } from "../types";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function stringify(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value, null, 2);
}

function humanizePath(path: string): string {
  return path
    .replace(/\.(\d+)/g, " $1")
    .replace(/\[(\d+)\]/g, " $1")
    .replace(/\./g, " › ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (char) => char.toUpperCase());
}

function pushChange(
  changes: CvChange[],
  path: string,
  kind: ChangeKind,
  before?: unknown,
  after?: unknown,
): void {
  changes.push({
    path,
    label: humanizePath(path),
    kind,
    before: before === undefined ? undefined : stringify(before),
    after: after === undefined ? undefined : stringify(after),
  });
}

function walk(
  before: unknown,
  after: unknown,
  path: string,
  changes: CvChange[],
): void {
  if (Object.is(before, after)) {
    return;
  }

  if (Array.isArray(before) || Array.isArray(after)) {
    const left = Array.isArray(before) ? before : [];
    const right = Array.isArray(after) ? after : [];
    const length = Math.max(left.length, right.length);

    for (let index = 0; index < length; index += 1) {
      const itemPath = `${path}[${index}]`;
      if (index >= left.length) {
        pushChange(changes, itemPath, "added", undefined, right[index]);
        continue;
      }
      if (index >= right.length) {
        pushChange(changes, itemPath, "removed", left[index], undefined);
        continue;
      }
      walk(left[index], right[index], itemPath, changes);
    }
    return;
  }

  if (isPlainObject(before) || isPlainObject(after)) {
    const left = isPlainObject(before) ? before : {};
    const right = isPlainObject(after) ? after : {};
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);

    for (const key of keys) {
      const nextPath = path ? `${path}.${key}` : key;
      if (!(key in left)) {
        pushChange(changes, nextPath, "added", undefined, right[key]);
        continue;
      }
      if (!(key in right)) {
        pushChange(changes, nextPath, "removed", left[key], undefined);
        continue;
      }
      walk(left[key], right[key], nextPath, changes);
    }
    return;
  }

  if (stringify(before) !== stringify(after)) {
    pushChange(changes, path || "value", "modified", before, after);
  }
}

export function diffCv(
  before: { label?: string; slug?: string | null; data: Cv },
  after: { label?: string; slug?: string | null; data: Cv },
): CvChange[] {
  const changes: CvChange[] = [];
  walk(
    {
      label: before.label ?? "",
      slug: before.slug ?? "",
      ...before.data,
    },
    {
      label: after.label ?? "",
      slug: after.slug ?? "",
      ...after.data,
    },
    "",
    changes,
  );
  return changes;
}

export function diffStyle(
  before: { label?: string; siteCss: string; pdfCss: string },
  after: { label?: string; siteCss: string; pdfCss: string },
): CvChange[] {
  const changes: CvChange[] = [];
  walk(
    {
      label: before.label ?? "",
      siteCss: before.siteCss,
      pdfCss: before.pdfCss,
    },
    {
      label: after.label ?? "",
      siteCss: after.siteCss,
      pdfCss: after.pdfCss,
    },
    "",
    changes,
  );
  return changes.map((change) => {
    if (change.path !== "siteCss" && change.path !== "pdfCss") {
      return change;
    }
    return {
      ...change,
      before: summarizeCss(change.before),
      after: summarizeCss(change.after),
    };
  });
}

function summarizeCss(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const lines = value.split("\n").length;
  return `${lines} line${lines === 1 ? "" : "s"} of CSS`;
}

export function changeKindForPath(
  changes: CvChange[],
  path: string,
): ChangeKind | null {
  const exact = changes.find((change) => change.path === path);
  if (exact) {
    return exact.kind;
  }

  if (changes.some((change) => change.path.startsWith(`${path}.`) || change.path.startsWith(`${path}[`))) {
    return "modified";
  }

  return null;
}

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
