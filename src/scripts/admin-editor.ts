import type { Cv, CvSection, Education, Job, Project, Skill, SocialLink } from "../types";

type EditorState = {
  versionId: string;
  isCanonical: boolean;
  label: string;
  slug: string;
  cv: Cv;
};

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

function field(
  label: string,
  value: string,
  onInput: (value: string) => void,
  multiline = false,
): HTMLLabelElement {
  const wrap = el("label", { class: "admin-field" });
  wrap.append(el("span", {}, [label]));
  const input = multiline
    ? el("textarea")
    : el("input", { type: "text" });
  input.value = value;
  input.addEventListener("input", () => onInput(input.value));
  wrap.append(input);
  return wrap;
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

function render(state: EditorState): void {
  const root = document.getElementById("cv-editor");
  if (!root) return;
  root.replaceChildren();

  const cv = state.cv;
  const stack = el("div", { class: "admin-stack" });

  const meta = el("section", { class: "admin-card admin-stack" });
  meta.append(el("h2", {}, ["Version"]));
  meta.append(field("Label", state.label, (value) => { state.label = value; }));
  if (!state.isCanonical) {
    meta.append(field("URL slug", state.slug, (value) => { state.slug = value; }));
  }
  stack.append(meta);

  const identity = el("section", { class: "admin-card admin-stack" });
  identity.append(el("h2", {}, ["Identity"]));
  const identityGrid = el("div", { class: "admin-grid admin-grid--2" });
  identityGrid.append(
    field("Name", cv.name, (value) => { cv.name = value; }),
    field("Title", cv.title, (value) => { cv.title = value; }),
    field("Subtitle", cv.subtitle, (value) => { cv.subtitle = value; }),
    field("Bio", cv.bio, (value) => { cv.bio = value; }),
    field("Email", cv.email, (value) => { cv.email = value; }),
    field("Phone", cv.phone, (value) => { cv.phone = value; }),
    field("Website", cv.website, (value) => { cv.website = value; }),
    field("Address line 1", cv.address1, (value) => { cv.address1 = value; }),
    field("Address line 2", cv.address2, (value) => { cv.address2 = value; }),
    field("PDF summary", cv.pdfSummary, (value) => { cv.pdfSummary = value; }, true),
  );
  identity.append(identityGrid);
  identity.append(field("Profile", cv.profile, (value) => { cv.profile = value; }, true));

  const portrait = cv.portrait[0];
  if (portrait) {
    identity.append(el("img", { class: "admin-preview", src: portrait.src, alt: "Portrait" }));
  }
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
  identity.append(el("label", { class: "admin-field" }, ["Portrait", portraitInput]));
  stack.append(identity);

  const sectionsCard = el("section", { class: "admin-card" });
  sectionsCard.append(el("h2", {}, ["Sections"]));
  cv.sections.forEach((section, index) => {
    const row = el("div", { class: "admin-section-row" });
    const toggle = el("label");
    const checkbox = el("input", { type: "checkbox" });
    checkbox.checked = section.visible;
    checkbox.addEventListener("change", () => {
      section.visible = checkbox.checked;
    });
    toggle.append(checkbox, ` ${section.id}`);
    const actions = el("div", { class: "admin-row-actions" });
    const up = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Up"]);
    const down = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Down"]);
    up.addEventListener("click", () => { moveItem(cv.sections, index, -1); render(state); });
    down.addEventListener("click", () => { moveItem(cv.sections, index, 1); render(state); });
    actions.append(up, down);
    row.append(toggle, actions);
    sectionsCard.append(row);
  });
  stack.append(sectionsCard);

  stack.append(listSection("Social links", cv.socials, () => ({ label: "", href: "", detail: "" }), (item, index) => {
    const card = el("div", { class: "admin-item" });
    card.append(
      field("Label", item.label, (value) => { item.label = value; }),
      field("URL", item.href, (value) => { item.href = value; }),
      field("Detail", item.detail, (value) => { item.detail = value; }),
    );
    card.append(itemActions(cv.socials, index, state));
    return card;
  }, state));

  stack.append(listSection("Work", cv.work, emptyJob, (item, index) => {
    const card = el("div", { class: "admin-item" });
    const grid = el("div", { class: "admin-grid admin-grid--2" });
    grid.append(
      field("Title", item.title, (value) => { item.title = value; }),
      field("Company", item.company, (value) => { item.company = value; }),
      field("Location", item.location, (value) => { item.location = value; }),
      field("Type", item.type, (value) => { item.type = value; }),
      field("From", item.dates.from, (value) => { item.dates.from = value; }),
      field("To", item.dates.to ?? "", (value) => { item.dates.to = value || undefined; }),
      field("Website", item.website, (value) => { item.website = value; }),
      field("Technologies", item.techs.join(", "), (value) => {
        item.techs = value.split(",").map((part) => part.trim()).filter(Boolean);
      }),
    );
    card.append(grid);
    card.append(field("Short description", item.shortDescription, (value) => { item.shortDescription = value; }, true));
    card.append(field("Description", item.description, (value) => { item.description = value; }, true));
    card.append(itemActions(cv.work, index, state));
    return card;
  }, state));

  stack.append(listSection("Education", cv.education, emptyEducation, (item, index) => {
    const card = el("div", { class: "admin-item" });
    card.append(
      field("School", item.school, (value) => { item.school = value; }),
      field("Diploma", item.diploma, (value) => { item.diploma = value; }),
      field("Location", item.location, (value) => { item.location = value; }),
      field("Date", item.date, (value) => { item.date = value; }),
      field("Short description", item.shortDescription, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, (value) => { item.description = value; }, true),
    );
    card.append(itemActions(cv.education, index, state));
    return card;
  }, state));

  stack.append(listSection("Skills", cv.skills, emptySkill, (item, index) => {
    const card = el("div", { class: "admin-item" });
    card.append(
      field("Name", item.name, (value) => { item.name = value; }),
      field("Level", item.level, (value) => { item.level = value; }),
      field("Start year", String(item.startYear), (value) => { item.startYear = Number(value) || 0; }),
      field("Related", item.related.join(", "), (value) => {
        item.related = value.split(",").map((part) => part.trim()).filter(Boolean);
      }),
      field("Short description", item.shortDescription, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, (value) => { item.description = value; }, true),
    );
    card.append(itemActions(cv.skills, index, state));
    return card;
  }, state));

  stack.append(listSection("Projects", cv.projects, emptyProject, (item, index) => {
    const card = el("div", { class: "admin-item" });
    card.append(
      field("Name", item.name, (value) => { item.name = value; }),
      field("Website", item.website, (value) => { item.website = value; }),
      field("Short description", item.shortDescription, (value) => { item.shortDescription = value; }, true),
      field("Description", item.description, (value) => { item.description = value; }, true),
    );
    if (item.pictures[0]) {
      card.append(el("img", { class: "admin-preview", src: item.pictures[0].src, alt: item.name }));
    }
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
    card.append(el("label", { class: "admin-field" }, ["Picture", fileInput]));
    card.append(itemActions(cv.projects, index, state));
    return card;
  }, state));

  const ai = el("section", { class: "admin-card admin-stack" });
  ai.append(el("h2", {}, ["Ask Claude"]));
  const prompt = el("textarea");
  prompt.placeholder = "Tailor this CV for a senior frontend role at a hedge fund...";
  const ask = el("button", { class: "admin-button", type: "button" }, ["Update with Claude"]);
  ask.addEventListener("click", async () => {
    setStatus("Asking Claude to edit the CV...");
    const response = await fetch("/api/admin/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cv: state.cv, prompt: prompt.value }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus(payload.error || "Claude request failed", true);
      return;
    }
    state.cv = payload.cv;
    render(state);
    setStatus("Claude updated the editor. Review the changes, then save.");
  });
  ai.append(prompt, ask);
  stack.append(ai);

  const saveBar = el("div", { class: "admin-actions" });
  const save = el("button", { class: "admin-button", type: "button" }, ["Save changes"]);
  save.addEventListener("click", async () => {
    setStatus("Saving and regenerating PDF/RTF files...");
    const response = await fetch(`/api/admin/versions/${state.versionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: state.label,
        slug: state.isCanonical ? null : state.slug,
        data: state.cv,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus(payload.error || "Save failed", true);
      return;
    }
    const warningText = payload.warnings?.length ? ` ${payload.warnings.join(" ")}` : "";
    setStatus(`Saved.${warningText}`);
  });
  saveBar.append(save);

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
    saveBar.append(remove);
  }

  stack.append(saveBar);
  root.append(stack);
}

function itemActions<T>(items: T[], index: number, state: EditorState): HTMLDivElement {
  const actions = el("div", { class: "admin-row-actions" });
  const up = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Up"]);
  const down = el("button", { class: "admin-button admin-button--secondary", type: "button" }, ["Down"]);
  const remove = el("button", { class: "admin-button admin-button--danger", type: "button" }, ["Remove"]);
  up.addEventListener("click", () => { moveItem(items, index, -1); render(state); });
  down.addEventListener("click", () => { moveItem(items, index, 1); render(state); });
  remove.addEventListener("click", () => { items.splice(index, 1); render(state); });
  actions.append(up, down, remove);
  return actions;
}

function listSection<T>(
  title: string,
  items: T[],
  createItem: () => T,
  renderItem: (item: T, index: number) => HTMLElement,
  state: EditorState,
): HTMLElement {
  const card = el("section", { class: "admin-card admin-stack" });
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

export function mountEditor(): void {
  const root = document.getElementById("cv-editor");
  const dataNode = document.getElementById("cv-editor-data");
  if (!root || !dataNode?.textContent) return;

  const state: EditorState = {
    versionId: root.dataset.versionId || "",
    isCanonical: root.dataset.canonical === "true",
    label: root.dataset.label || "",
    slug: root.dataset.slug || "",
    cv: JSON.parse(dataNode.textContent) as Cv,
  };

  render(state);
}

void 0 as unknown as SocialLink;
void 0 as unknown as CvSection;
