import { changeKindForPath, cloneJson, diffCv } from "../lib/diff";
import type {
  ChangeKind,
  Cv,
  CvChange,
  CvStyle,
  Education,
  Job,
  Project,
  Skill,
} from "../types";
import { readAdminJson } from "./admin-api";
import {
  mountPreviewPane,
  type PreviewSurface,
} from "./admin-preview";

type EditorState = {
  versionId: string;
  isCanonical: boolean;
  label: string;
  slug: string;
  styleId: string;
  styles: CvStyle[];
  cv: Cv;
  canonicalCv: Cv | null;
  baseline: {
    label: string;
    slug: string;
    styleId: string;
    cv: Cv;
  };
};

type RevisionSummary = {
  id: string;
  label: string;
  slug: string | null;
  note: string;
  createdAt: string;
};

let currentState: EditorState | null = null;
let previewSurface: PreviewSurface = "site";
let previewPane: ReturnType<typeof mountPreviewPane> | null = null;

function selectedStyle(state: EditorState): CvStyle | undefined {
  return state.styles.find((style) => style.id === state.styleId) ?? state.styles[0];
}

function previewPayload(state: EditorState) {
  const style = selectedStyle(state);
  return {
    cv: state.cv,
    siteCss: style?.siteCss ?? "",
    pdfCss: style?.pdfCss ?? "",
  };
}

function setButtonBusy(
  button: HTMLButtonElement,
  busy: boolean,
  idleLabel: string,
  busyLabel: string,
): void {
  button.disabled = busy;
  button.setAttribute("aria-busy", busy ? "true" : "false");
  button.textContent = busy ? busyLabel : idleLabel;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: Array<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    node.append(child);
  }
  return node;
}

function currentChanges(state: EditorState): CvChange[] {
  const changes = diffCv(
    { label: state.baseline.label, slug: state.baseline.slug, data: state.baseline.cv },
    { label: state.label, slug: state.slug, data: state.cv },
  );
  if (state.styleId !== state.baseline.styleId) {
    const before = state.styles.find((style) => style.id === state.baseline.styleId);
    const after = state.styles.find((style) => style.id === state.styleId);
    changes.unshift({
      path: "styleId",
      label: "Style",
      kind: "modified",
      before: before?.label ?? state.baseline.styleId,
      after: after?.label ?? state.styleId,
    });
  }
  return changes;
}

function canonicalChanges(state: EditorState): CvChange[] {
  if (!state.canonicalCv) {
    return [];
  }

  return diffCv(
    { data: state.canonicalCv },
    { data: state.cv },
  );
}

function pathParts(path: string): string[] {
  return path.replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean);
}

function getValueAtPath(root: unknown, path: string): unknown {
  let current = root;
  for (const part of pathParts(path)) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function setValueAtPath(root: unknown, path: string, value: unknown): void {
  const parts = pathParts(path);
  let current = root as Record<string, unknown>;
  for (const part of parts.slice(0, -1)) {
    current = current[part] as Record<string, unknown>;
  }
  current[parts.at(-1) as string] = value;
}

function revertPath(state: EditorState, path: string): void {
  if (!state.canonicalCv) {
    return;
  }

  const canonicalValue = getValueAtPath(state.canonicalCv, path);
  if (canonicalValue === undefined) {
    const parts = pathParts(path);
    const index = Number(parts.at(-1));
    const parentPath = path.replace(/\[\d+\]$/, "");
    const parent = getValueAtPath(state.cv, parentPath);
    if (Array.isArray(parent) && Number.isInteger(index)) {
      parent.splice(index, 1);
    }
  } else {
    setValueAtPath(state.cv, path, cloneJson(canonicalValue));
  }

  render(state);
}

function badge(kind: ChangeKind): HTMLSpanElement {
  return el("span", { class: `admin-badge admin-badge--${kind}` }, [kind]);
}

function field(
  label: string,
  value: string,
  path: string,
  onInput: (value: string) => void,
  multiline = false,
): HTMLDivElement {
  const wrap = el("div", { class: "admin-field", "data-path": path });
  const header = el("div", { class: "admin-field__header" });
  const title = el("label", { class: "admin-field__label" }, [label]);
  const inputId = `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  title.setAttribute("for", inputId);
  const aiButton = el(
    "button",
    {
      class: "admin-ai-button",
      type: "button",
      "aria-label": `Edit ${label} with AI`,
    },
    ["AI"],
  );
  const actions = el("div", { class: "admin-field__actions" });
  actions.append(aiButton);
  if (currentState && !currentState.isCanonical && path !== "label" && path !== "slug") {
    const revert = el(
      "button",
      {
        class: "admin-ai-button admin-revert-button",
        type: "button",
        "aria-label": `Revert ${label} to canonical`,
      },
      ["Revert"],
    );
    revert.hidden = true;
    revert.addEventListener("click", () => {
      if (!currentState) return;
      revertPath(currentState, path);
    });
    actions.append(revert);
  }
  header.append(title, actions);

  const input = multiline ? el("textarea") : el("input", { type: "text" });
  input.id = inputId;
  input.value = value;
  input.addEventListener("input", () => {
    onInput(input.value);
    refreshChangeUi();
  });
  aiButton.addEventListener("click", () => {
    openFieldAiModal({
      label,
      value: input.value,
      multiline,
      onSave: (nextValue) => {
        input.value = nextValue;
        onInput(nextValue);
        refreshChangeUi();
      },
    });
  });
  wrap.append(header, input);
  return wrap;
}

function openFieldAiModal(options: {
  label: string;
  value: string;
  multiline: boolean;
  onSave: (value: string) => void;
}): void {
  document.getElementById("admin-ai-modal")?.remove();

  const overlay = el("div", {
    class: "admin-modal",
    id: "admin-ai-modal",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "admin-ai-modal-title",
  });
  const dialog = el("div", { class: "admin-modal__dialog" });
  const title = el("h2", { id: "admin-ai-modal-title" }, [`Edit ${options.label} with AI`]);
  const currentLabel = el("label", { class: "admin-field" });
  currentLabel.append(el("span", {}, ["Current text"]));
  const currentInput = options.multiline
    ? el("textarea")
    : el("textarea", { class: "admin-modal__short" });
  currentInput.value = options.value;

  const promptLabel = el("label", { class: "admin-field" });
  promptLabel.append(el("span", {}, ["Prompt"]));
  const promptInput = el("textarea", { class: "admin-modal__prompt" });
  promptInput.placeholder = "Make this shorter and more specific...";

  const status = el("p", { class: "admin-modal__status admin-muted" });
  const promptActions = el("div", { class: "admin-modal__prompt-actions" });
  const actions = el("div", { class: "admin-actions admin-modal__footer" });
  const send = el("button", { class: "admin-button", type: "button" }, ["Send"]);
  const save = el("button", { class: "admin-button", type: "button" }, ["Save"]);
  const cancel = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Cancel"]);

  const close = () => overlay.remove();

  send.addEventListener("click", async () => {
    if (send.disabled) {
      return;
    }

    const prompt = promptInput.value.trim();
    if (!prompt) {
      status.textContent = "Enter a prompt.";
      status.className = "admin-modal__status admin-alert admin-alert--error";
      return;
    }

    setButtonBusy(send, true, "Send", "Sending...");
    save.disabled = true;
    status.className = "admin-modal__status admin-muted";
    status.textContent = "Asking Claude to rewrite this field...";

    try {
      const response = await fetch("/api/admin/ai-field", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: currentInput.value,
          prompt,
          fieldLabel: options.label,
        }),
      });
      const payload = await readAdminJson<{ text?: string; error?: string }>(response);
      if (!response.ok || payload.error || !payload.text) {
        throw new Error(payload.error || "Claude request failed");
      }
      currentInput.value = payload.text;
      status.textContent = "Review the rewritten text, then save or send another prompt.";
    } catch (error) {
      status.className = "admin-modal__status admin-alert admin-alert--error";
      status.textContent = error instanceof Error ? error.message : "Claude request failed";
    } finally {
      setButtonBusy(send, false, "Send", "Sending...");
      save.disabled = false;
    }
  });

  save.addEventListener("click", () => {
    options.onSave(currentInput.value);
    close();
  });
  cancel.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  overlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });

  promptActions.append(send);
  actions.append(cancel, save);
  dialog.append(title, currentLabel, promptLabel, promptActions, status, actions);
  currentLabel.append(currentInput);
  promptLabel.append(promptInput);
  overlay.append(dialog);
  document.body.append(overlay);
  promptInput.focus();
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): void {
  const next = index + direction;
  if (next < 0 || next >= items.length) return;
  const [item] = items.splice(index, 1);
  items.splice(next, 0, item);
}

function setStatus(message: string, isError = false): void {
  const status = document.getElementById("editor-status");
  if (!status) return;
  status.className = isError ? "admin-alert admin-alert--error" : "admin-alert";
  status.textContent = message;
}

async function uploadImage(file: File): Promise<{ src: string; width: number; height: number }> {
  const body = new FormData();
  body.set("file", file);
  const response = await fetch("/api/admin/upload", { method: "POST", body });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "Upload failed");
  }
  return payload;
}

function renderDiff(targetId: string, changes: CvChange[], emptyText: string): void {
  const target = document.getElementById(targetId);
  if (!target) return;
  target.replaceChildren();

  if (changes.length === 0) {
    target.append(el("p", { class: "admin-muted" }, [emptyText]));
    return;
  }

  for (const change of changes) {
    const item = el("article", { class: "admin-diff-item" });
    const heading = el("strong", {}, [change.label]);
    heading.append(badge(change.kind));
    item.append(heading);
    if (change.before) {
      item.append(el("pre", { class: "admin-diff-before" }, [change.before]));
    }
    if (change.after) {
      item.append(el("pre", { class: "admin-diff-after" }, [change.after]));
    }
    target.append(item);
  }
}

function applyFieldMarks(changes: CvChange[], canonicalDiffs: CvChange[]): void {
  document.querySelectorAll<HTMLElement>("[data-path]").forEach((node) => {
    const path = node.dataset.path || "";
    const kind = changeKindForPath(changes, path);
    const canonicalKind = changeKindForPath(canonicalDiffs, path);
    node.classList.remove(
      "admin-field--modified",
      "admin-item--modified",
      "admin-item--added",
      "admin-field--canonical",
      "admin-item--canonical",
      "admin-section-row--canonical",
    );
    node.querySelectorAll(".admin-badge").forEach((badgeNode) => badgeNode.remove());

    const label = node.querySelector(".admin-field__label, h3, strong, span");
    if (kind) {
      if (node.classList.contains("admin-item") || node.classList.contains("admin-section-row")) {
        node.classList.add(kind === "added" ? "admin-item--added" : "admin-item--modified");
      } else {
        node.classList.add("admin-field--modified");
      }
      label?.append(badge(kind === "added" ? "added" : "modified"));
    }

    if (canonicalKind) {
      if (node.classList.contains("admin-section-row")) {
        node.classList.add("admin-section-row--canonical");
      } else if (node.classList.contains("admin-item")) {
        node.classList.add("admin-item--canonical");
      } else {
        node.classList.add("admin-field--canonical");
      }
      const canonicalBadge = el("span", { class: "admin-badge admin-badge--canonical" }, [
        "custom",
      ]);
      label?.append(canonicalBadge);
    }

    const revertButton = node.querySelector<HTMLButtonElement>(".admin-revert-button");
    if (revertButton) {
      revertButton.hidden = !canonicalKind;
    }
  });
}

function refreshChangeUi(): void {
  if (!currentState) return;
  const changes = currentChanges(currentState);
  applyFieldMarks(changes, canonicalChanges(currentState));
  renderDiff("live-diff", changes, "No unsaved changes.");

  const summary = document.getElementById("savebar-summary");
  if (summary) {
    summary.textContent =
      changes.length === 0
        ? "No unsaved changes"
        : `${changes.length} unsaved change${changes.length === 1 ? "" : "s"}`;
  }

  previewPane?.schedule();
}

function render(state: EditorState): void {
  currentState = state;
  const root = document.getElementById("cv-editor");
  if (!root) return;
  root.replaceChildren();

  const cv = state.cv;
  const stack = el("div", { class: "admin-stack" });

  const meta = el("section", { class: "admin-card admin-stack" });
  meta.append(el("h2", {}, ["Version"]));
  meta.append(field("Label", state.label, "label", (value) => { state.label = value; }));
  if (!state.isCanonical) {
    meta.append(field("URL slug", state.slug, "slug", (value) => { state.slug = value; }));
  }
  const styleField = el("label", { class: "admin-field", "data-path": "styleId" });
  styleField.append(el("span", { class: "admin-field__label" }, ["Style"]));
  const styleSelect = el("select");
  for (const style of state.styles) {
    const option = el("option", { value: style.id }, [
      style.isDefault ? `${style.label} (default)` : style.label,
    ]);
    option.selected = style.id === state.styleId;
    styleSelect.append(option);
  }
  styleSelect.addEventListener("change", () => {
    state.styleId = styleSelect.value;
    refreshChangeUi();
  });
  styleField.append(styleSelect);
  meta.append(styleField);
  meta.append(
    el("p", { class: "admin-muted" }, [
      "The selected style is saved with this CV. Edit CSS in the style editor.",
    ]),
  );
  stack.append(meta);

  const identity = el("section", { class: "admin-card admin-stack" });
  identity.append(el("h2", {}, ["Identity"]));
  const identityGrid = el("div", { class: "admin-grid admin-grid--2" });
  identityGrid.append(
    field("Name", cv.name, "name", (value) => { cv.name = value; }),
    field("Title", cv.title, "title", (value) => { cv.title = value; }),
    field("Subtitle", cv.subtitle, "subtitle", (value) => { cv.subtitle = value; }),
    field("Bio", cv.bio, "bio", (value) => { cv.bio = value; }),
    field("Email", cv.email, "email", (value) => { cv.email = value; }),
    field("Phone", cv.phone, "phone", (value) => { cv.phone = value; }),
    field("Website", cv.website, "website", (value) => { cv.website = value; }),
    field("Address line 1", cv.address1, "address1", (value) => { cv.address1 = value; }),
    field("Address line 2", cv.address2, "address2", (value) => { cv.address2 = value; }),
    field("PDF summary", cv.pdfSummary, "pdfSummary", (value) => { cv.pdfSummary = value; }, true),
  );
  identity.append(identityGrid);
  identity.append(field("Profile", cv.profile, "profile", (value) => { cv.profile = value; }, true));

  const portrait = cv.portrait[0];
  if (portrait) {
    identity.append(el("img", { class: "admin-preview", src: portrait.src, alt: "Portrait" }));
  }
  const portraitField = el("div", { class: "admin-field", "data-path": "portrait" });
  const portraitHeader = el("div", { class: "admin-field__header" });
  portraitHeader.append(el("span", { class: "admin-field__label" }, ["Portrait"]));
  if (!state.isCanonical) {
    const revertPortrait = el(
      "button",
      {
        class: "admin-ai-button admin-revert-button",
        type: "button",
        "aria-label": "Revert Portrait to canonical",
      },
      ["Revert"],
    );
    revertPortrait.hidden = true;
    revertPortrait.addEventListener("click", () => revertPath(state, "portrait"));
    portraitHeader.append(revertPortrait);
  }
  portraitField.append(portraitHeader);
  const portraitInput = el("input", { type: "file", accept: "image/*" });
  portraitInput.addEventListener("change", async () => {
    const file = portraitInput.files?.[0];
    if (!file) return;
    try {
      cv.portrait = [await uploadImage(file)];
      render(state);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed", true);
    }
  });
  portraitField.append(portraitInput);
  identity.append(portraitField);
  stack.append(identity);

  const sectionsCard = el("section", { class: "admin-card" });
  sectionsCard.append(el("h2", {}, ["Sections"]));
  cv.sections.forEach((section, index) => {
    const row = el("div", {
      class: "admin-section-row",
      "data-path": `sections[${index}]`,
    });
    const toggle = el("label");
    const checkbox = el("input", { type: "checkbox" });
    checkbox.checked = section.visible;
    checkbox.addEventListener("change", () => {
      section.visible = checkbox.checked;
      refreshChangeUi();
    });
    toggle.append(checkbox, ` ${section.id}`);
    const actions = el("div", { class: "admin-row-actions" });
    const up = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Up"]);
    const down = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Down"]);
    up.addEventListener("click", () => { moveItem(cv.sections, index, -1); render(state); });
    down.addEventListener("click", () => { moveItem(cv.sections, index, 1); render(state); });
    if (!state.isCanonical) {
      const revert = el(
        "button",
        {
          class: "admin-ai-button admin-revert-button",
          type: "button",
          "aria-label": `Revert ${section.id} section to canonical`,
        },
        ["Revert"],
      );
      revert.hidden = true;
      revert.addEventListener("click", () => revertPath(state, `sections[${index}]`));
      actions.append(revert);
    }
    actions.append(up, down);
    row.append(toggle, actions);
    sectionsCard.append(row);
  });
  stack.append(sectionsCard);

  stack.append(listSection("Social links", "socials", cv.socials, () => ({ label: "", href: "", detail: "" }), (item, index) => {
    const card = el("div", { class: "admin-item", "data-path": `socials[${index}]` });
    card.append(el("h3", {}, [`Social link ${index + 1}`]));
    card.append(
      field("Label", item.label, `socials[${index}].label`, (value) => { item.label = value; }),
      field("URL", item.href, `socials[${index}].href`, (value) => { item.href = value; }),
      field("Detail", item.detail, `socials[${index}].detail`, (value) => { item.detail = value; }),
    );
    card.append(itemActions(cv.socials, index, state));
    return card;
  }, state));

  stack.append(listSection("Work", "work", cv.work, emptyJob, (item, index) => {
    const card = el("div", { class: "admin-item", "data-path": `work[${index}]` });
    card.append(el("h3", {}, [item.title || `Role ${index + 1}`]));
    const grid = el("div", { class: "admin-grid admin-grid--2" });
    grid.append(
      field("Title", item.title, `work[${index}].title`, (value) => { item.title = value; }),
      field("Company", item.company, `work[${index}].company`, (value) => { item.company = value; }),
      field("Location", item.location, `work[${index}].location`, (value) => { item.location = value; }),
      field("Type", item.type, `work[${index}].type`, (value) => { item.type = value; }),
      field("From", item.dates.from, `work[${index}].dates.from`, (value) => { item.dates.from = value; }),
      field("To", item.dates.to ?? "", `work[${index}].dates.to`, (value) => { item.dates.to = value || undefined; }),
      field("Website", item.website, `work[${index}].website`, (value) => { item.website = value; }),
      field("Technologies", item.techs.join(", "), `work[${index}].techs`, (value) => {
        item.techs = value.split(",").map((part) => part.trim()).filter(Boolean);
      }),
    );
    card.append(grid);
    card.append(field("Short description", item.shortDescription, `work[${index}].shortDescription`, (value) => { item.shortDescription = value; }, true));
    card.append(field("Description", item.description, `work[${index}].description`, (value) => { item.description = value; }, true));
    card.append(itemActions(cv.work, index, state));
    return card;
  }, state));

  stack.append(listSection("Education", "education", cv.education, emptyEducation, (item, index) => {
    const card = el("div", { class: "admin-item", "data-path": `education[${index}]` });
    card.append(el("h3", {}, [item.school || `Education ${index + 1}`]));
    card.append(
      field("School", item.school, `education[${index}].school`, (value) => { item.school = value; }),
      field("Diploma", item.diploma, `education[${index}].diploma`, (value) => { item.diploma = value; }),
      field("Location", item.location, `education[${index}].location`, (value) => { item.location = value; }),
      field("Date", item.date, `education[${index}].date`, (value) => { item.date = value; }),
      field("Short description", item.shortDescription, `education[${index}].shortDescription`, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, `education[${index}].description`, (value) => { item.description = value; }, true),
    );
    card.append(itemActions(cv.education, index, state));
    return card;
  }, state));

  stack.append(listSection("Skills", "skills", cv.skills, emptySkill, (item, index) => {
    const card = el("div", { class: "admin-item", "data-path": `skills[${index}]` });
    card.append(el("h3", {}, [item.name || `Skill ${index + 1}`]));
    card.append(
      field("Name", item.name, `skills[${index}].name`, (value) => { item.name = value; }),
      field("Level", item.level, `skills[${index}].level`, (value) => { item.level = value; }),
      field("Start year", String(item.startYear), `skills[${index}].startYear`, (value) => { item.startYear = Number(value) || 0; }),
      field("Related", item.related.join(", "), `skills[${index}].related`, (value) => {
        item.related = value.split(",").map((part) => part.trim()).filter(Boolean);
      }),
      field("Short description", item.shortDescription, `skills[${index}].shortDescription`, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, `skills[${index}].description`, (value) => { item.description = value; }, true),
    );
    card.append(itemActions(cv.skills, index, state));
    return card;
  }, state));

  stack.append(listSection("Projects", "projects", cv.projects, emptyProject, (item, index) => {
    const card = el("div", { class: "admin-item", "data-path": `projects[${index}]` });
    card.append(el("h3", {}, [item.name || `Project ${index + 1}`]));
    card.append(
      field("Name", item.name, `projects[${index}].name`, (value) => { item.name = value; }),
      field("Website", item.website, `projects[${index}].website`, (value) => { item.website = value; }),
      field("Short description", item.shortDescription, `projects[${index}].shortDescription`, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, `projects[${index}].description`, (value) => { item.description = value; }, true),
    );
    if (item.pictures[0]) {
      card.append(el("img", { class: "admin-preview", src: item.pictures[0].src, alt: item.name }));
    }
    const fileField = el("div", { class: "admin-field", "data-path": `projects[${index}].pictures` });
    const pictureHeader = el("div", { class: "admin-field__header" });
    pictureHeader.append(el("span", { class: "admin-field__label" }, ["Picture"]));
    if (!state.isCanonical) {
      const revertPicture = el(
        "button",
        {
          class: "admin-ai-button admin-revert-button",
          type: "button",
          "aria-label": "Revert Picture to canonical",
        },
        ["Revert"],
      );
      revertPicture.hidden = true;
      revertPicture.addEventListener("click", () => revertPath(state, `projects[${index}].pictures`));
      pictureHeader.append(revertPicture);
    }
    fileField.append(pictureHeader);
    const fileInput = el("input", { type: "file", accept: "image/*" });
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        item.pictures = [await uploadImage(file)];
        render(state);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Upload failed", true);
      }
    });
    fileField.append(fileInput);
    card.append(fileField);
    card.append(itemActions(cv.projects, index, state));
    return card;
  }, state));

  const ai = el("section", { class: "admin-card admin-stack" });
  ai.append(el("h2", {}, ["Ask Claude"]));
  const prompt = el("textarea");
  prompt.placeholder = "Tailor this CV for a senior frontend role at a hedge fund...";
  const ask = el("button", { class: "admin-button", type: "button" }, ["Update with Claude"]);
  ask.addEventListener("click", async () => {
    if (ask.disabled) {
      return;
    }

    setButtonBusy(ask, true, "Update with Claude", "Updating...");
    setStatus("Asking Claude to edit the CV...");
    try {
      const response = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cv: state.cv, prompt: prompt.value }),
      });
      const payload = await readAdminJson<{ cv?: Cv; error?: string }>(response);
      if (!response.ok || payload.error || !payload.cv) {
        setStatus(payload.error || "Claude request failed", true);
        return;
      }
      state.cv = payload.cv;
      render(state);
      setStatus("Claude updated the editor. Review the changes, then save.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Claude request failed", true);
    } finally {
      setButtonBusy(ask, false, "Update with Claude", "Updating...");
    }
  });
  ai.append(prompt, ask);
  stack.append(ai);

  if (!state.isCanonical) {
    const remove = el("button", { class: "admin-button admin-button--danger", type: "button" }, ["Delete version"]);
    remove.addEventListener("click", async () => {
      if (!confirm("Delete this tailored version?")) return;
      const response = await fetch(`/api/admin/versions/${state.versionId}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json();
        setStatus(payload.error || "Delete failed", true);
        return;
      }
      window.location.href = "/admin";
    });
    stack.append(remove);
  }

  root.append(stack);
  refreshChangeUi();
}

function itemActions<T>(items: T[], index: number, state: EditorState): HTMLDivElement {
  const actions = el("div", { class: "admin-row-actions" });
  const up = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Up"]);
  const down = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Down"]);
  const remove = el("button", { class: "admin-button admin-button--danger", type: "button" }, ["Remove"]);
  up.addEventListener("click", () => { moveItem(items, index, -1); render(state); });
  down.addEventListener("click", () => { moveItem(items, index, 1); render(state); });
  remove.addEventListener("click", () => { items.splice(index, 1); render(state); });
  if (!state.isCanonical) {
    const revert = el(
      "button",
      {
        class: "admin-ai-button admin-revert-button",
        type: "button",
      },
      ["Revert"],
    );
    revert.hidden = true;
    revert.addEventListener("click", () => {
      const item = (items as unknown[])[index];
      const path = findItemPath(state, items, index);
      if (path) revertPath(state, path);
      void item;
    });
    actions.append(revert);
  }
  actions.append(up, down, remove);
  return actions;
}

function findItemPath(state: EditorState, items: unknown, index: number): string | null {
  if (items === state.cv.socials) return `socials[${index}]`;
  if (items === state.cv.work) return `work[${index}]`;
  if (items === state.cv.education) return `education[${index}]`;
  if (items === state.cv.skills) return `skills[${index}]`;
  if (items === state.cv.projects) return `projects[${index}]`;
  return null;
}

function listSection<T>(
  title: string,
  path: string,
  items: T[],
  createItem: () => T,
  renderItem: (item: T, index: number) => HTMLElement,
  state: EditorState,
): HTMLElement {
  const card = el("section", { class: "admin-card admin-stack", "data-path": path });
  card.append(el("h2", {}, [title]));
  items.forEach((item, index) => card.append(renderItem(item, index)));
  const add = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [`Add ${title.toLowerCase()}`]);
  add.addEventListener("click", () => {
    items.push(createItem());
    render(state);
  });
  card.append(add);
  return card;
}

function emptyJob(): Job {
  return {
    title: "",
    company: "",
    location: "",
    type: "",
    dates: { from: "" },
    techs: [],
    website: "",
    description: "",
    shortDescription: "",
  };
}

function emptyEducation(): Education {
  return {
    school: "",
    diploma: "",
    location: "",
    date: "",
    description: "",
    shortDescription: "",
  };
}

function emptySkill(): Skill {
  return {
    name: "",
    level: "",
    startYear: new Date().getFullYear(),
    related: [],
    description: "",
    shortDescription: "",
  };
}

function emptyProject(): Project {
  return {
    name: "",
    description: "",
    shortDescription: "",
    website: "",
    pictures: [],
  };
}

async function loadHistory(state: EditorState): Promise<void> {
  const list = document.getElementById("revision-list");
  if (!list) return;
  const response = await fetch(`/api/admin/versions/${state.versionId}/revisions`);
  const payload = await response.json();
  list.replaceChildren();

  if (!response.ok) {
    list.append(el("p", { class: "admin-muted" }, [payload.error || "Could not load history."]));
    return;
  }

  const revisions = payload.revisions as RevisionSummary[];
  if (revisions.length === 0) {
    list.append(el("p", { class: "admin-muted" }, ["No saved revisions yet."]));
    return;
  }

  for (const revision of revisions) {
    const item = el("article", { class: "admin-history-item" });
    item.append(
      el("strong", {}, [revision.note]),
      el("span", { class: "admin-muted" }, [
        new Date(revision.createdAt).toLocaleString("en-GB"),
      ]),
    );
    const actions = el("div", { class: "admin-row-actions" });
    const view = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Show diff"]);
    const rollback = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Rollback"]);
    view.addEventListener("click", async () => {
      const detailResponse = await fetch(
        `/api/admin/versions/${state.versionId}/revisions/${revision.id}`,
      );
      const detail = await detailResponse.json();
      if (!detailResponse.ok) {
        setStatus(detail.error || "Could not load revision diff", true);
        return;
      }
      renderDiff(
        "revision-diff",
        detail.changes as CvChange[],
        "This revision matches the current saved CV.",
      );
    });
    rollback.addEventListener("click", async () => {
      if (!confirm("Rollback to this revision? This creates a new saved revision.")) return;
      setStatus("Rolling back and regenerating PDF/RTF files...");
      const rollbackResponse = await fetch(
        `/api/admin/versions/${state.versionId}/revisions/${revision.id}/rollback`,
        { method: "POST" },
      );
      const rollbackPayload = await rollbackResponse.json();
      if (!rollbackResponse.ok) {
        setStatus(rollbackPayload.error || "Rollback failed", true);
        return;
      }
      window.location.reload();
    });
    actions.append(view, rollback);
    item.append(actions);
    list.append(item);
  }
}

let isSaving = false;

function setSavingState(saving: boolean): void {
  isSaving = saving;
  const saveButton = document.getElementById("save-button") as HTMLButtonElement | null;
  const discardButton = document.getElementById("discard-button") as HTMLButtonElement | null;
  const spinner = saveButton?.querySelector<HTMLElement>(".admin-spinner");
  const label = saveButton?.querySelector<HTMLElement>(".admin-save-label");
  const summary = document.getElementById("savebar-summary");

  if (saveButton) {
    saveButton.disabled = saving;
    saveButton.classList.toggle("admin-button--saving", saving);
    saveButton.setAttribute("aria-busy", saving ? "true" : "false");
  }
  if (discardButton) {
    discardButton.disabled = saving;
  }
  if (spinner) {
    spinner.hidden = !saving;
  }
  if (label) {
    label.textContent = saving ? "Saving..." : "Save changes";
  }
  if (saving && summary) {
    summary.textContent = "Saving and regenerating PDF/RTF files...";
  }
}

function exportFileName(name: string): string {
  const stem = name.trim().replace(/\s+/g, "_") || "CV";
  return `${stem}_CV.json`;
}

function exportCvJson(state: EditorState): void {
  const blob = new Blob([`${JSON.stringify(state.cv, null, 2)}\n`], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFileName(state.cv.name);
  link.click();
  URL.revokeObjectURL(url);
  setStatus("Exported this version as JSON.");
}

async function importCvJson(state: EditorState, file: File): Promise<void> {
  if (
    currentChanges(state).length > 0 &&
    !confirm("Replace the current editor content with this JSON file?")
  ) {
    return;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    setStatus("That file is not valid JSON.", true);
    return;
  }

  try {
    const response = await fetch("/api/admin/cv/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(raw),
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus(payload.error || "Import failed", true);
      return;
    }

    state.cv = payload.cv;
    render(state);
    setStatus("Imported CV data. Review the changes, then save.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Import failed", true);
  }
}

async function saveState(state: EditorState): Promise<void> {
  if (isSaving) {
    return;
  }

  setSavingState(true);
  setStatus("Saving and regenerating PDF/RTF files...");

  try {
    const response = await fetch(`/api/admin/versions/${state.versionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: state.label,
        slug: state.isCanonical ? null : state.slug,
        data: state.cv,
        styleId: state.styleId,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus(payload.error || "Save failed", true);
      return;
    }

    state.baseline = {
      label: state.label,
      slug: state.slug,
      styleId: state.styleId,
      cv: cloneJson(state.cv),
    };
    refreshChangeUi();
    await loadHistory(state);
    const warningText = payload.warnings?.length ? ` ${payload.warnings.join(" ")}` : "";
    setStatus(`Saved.${warningText}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Save failed", true);
  } finally {
    setSavingState(false);
    refreshChangeUi();
  }
}

export function mountEditor(): void {
  const root = document.getElementById("cv-editor");
  const dataNode = document.getElementById("cv-editor-data");
  if (!root || !dataNode?.textContent) return;

  const cv = JSON.parse(dataNode.textContent) as Cv;
  const canonicalNode = document.getElementById("cv-canonical-data");
  const stylesNode = document.getElementById("cv-styles-data");
  const styles = stylesNode?.textContent
    ? (JSON.parse(stylesNode.textContent) as CvStyle[])
    : [];
  const state: EditorState = {
    versionId: root.dataset.versionId || "",
    isCanonical: root.dataset.canonical === "true",
    label: root.dataset.label || "",
    slug: root.dataset.slug || "",
    styleId: root.dataset.styleId || styles[0]?.id || "",
    styles,
    cv,
    canonicalCv: canonicalNode?.textContent
      ? (JSON.parse(canonicalNode.textContent) as Cv)
      : null,
    baseline: {
      label: root.dataset.label || "",
      slug: root.dataset.slug || "",
      styleId: root.dataset.styleId || styles[0]?.id || "",
      cv: cloneJson(cv),
    },
  };

  const iframe = document.getElementById("preview-frame") as HTMLIFrameElement | null;
  if (iframe) {
    previewPane = mountPreviewPane({
      iframe,
      getPayload: () => previewPayload(state),
      getSurface: () => previewSurface,
      setStatus,
    });
    document.querySelectorAll<HTMLButtonElement>("[data-preview-surface]").forEach((button) => {
      button.addEventListener("click", () => {
        previewSurface = (button.dataset.previewSurface as PreviewSurface) || "site";
        previewPane?.resetScroll();
        previewPane?.refresh();
      });
    });
    document.getElementById("preview-open-tab")?.addEventListener("click", () => {
      previewPane?.openTab();
    });
    document.getElementById("preview-pdf-short")?.addEventListener("click", () => {
      previewSurface = "pdf-file";
      void previewPane?.generatePdf("short").catch((error) => {
        setStatus(error instanceof Error ? error.message : "Could not generate PDF", true);
      });
    });
    document.getElementById("preview-pdf-long")?.addEventListener("click", () => {
      previewSurface = "pdf-file";
      void previewPane?.generatePdf("long").catch((error) => {
        setStatus(error instanceof Error ? error.message : "Could not generate PDF", true);
      });
    });
  }

  document.getElementById("export-json-button")?.addEventListener("click", () => {
    exportCvJson(state);
  });
  const importInput = document.getElementById("import-json-input") as HTMLInputElement | null;
  document.getElementById("import-json-button")?.addEventListener("click", () => {
    importInput?.click();
  });
  importInput?.addEventListener("change", () => {
    const file = importInput.files?.[0];
    importInput.value = "";
    if (file) {
      void importCvJson(state, file);
    }
  });

  document.getElementById("save-button")?.addEventListener("click", () => {
    void saveState(state);
  });
  document.getElementById("discard-button")?.addEventListener("click", () => {
    if (!confirm("Discard unsaved changes?")) return;
    state.label = state.baseline.label;
    state.slug = state.baseline.slug;
    state.styleId = state.baseline.styleId;
    state.cv = cloneJson(state.baseline.cv);
    render(state);
    setStatus("Unsaved changes discarded.");
  });

  render(state);
  previewPane?.refresh();
  void loadHistory(state);
}
