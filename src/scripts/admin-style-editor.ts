import { cloneJson, diffStyle } from "../lib/diff";
import type { ChangeKind, Cv, CvChange } from "../types";
import { readAdminJson } from "./admin-api";
import {
  mountPreviewPane,
  type PreviewSurface,
} from "./admin-preview";

type VersionOption = {
  id: string;
  label: string;
  isCanonical: boolean;
  data: Cv;
};

type StyleEditorState = {
  styleId: string;
  isDefault: boolean;
  label: string;
  siteCss: string;
  pdfCss: string;
  previewVersionId: string;
  versions: VersionOption[];
  defaultCss: { siteCss: string; pdfCss: string };
  baseline: {
    label: string;
    siteCss: string;
    pdfCss: string;
  };
};

type RevisionSummary = {
  id: string;
  label: string;
  note: string;
  createdAt: string;
};

let currentState: StyleEditorState | null = null;
let previewSurface: PreviewSurface = "site";
let previewPane: ReturnType<typeof mountPreviewPane> | null = null;
let cssPane: "site" | "pdf" = "site";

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

function previewVersion(state: StyleEditorState): VersionOption | undefined {
  return (
    state.versions.find((version) => version.id === state.previewVersionId) ??
    state.versions[0]
  );
}

function previewPayload(state: StyleEditorState) {
  return {
    cv: previewVersion(state)?.data ?? {},
    siteCss: state.siteCss,
    pdfCss: state.pdfCss,
  };
}

function currentChanges(state: StyleEditorState): CvChange[] {
  return diffStyle(state.baseline, {
    label: state.label,
    siteCss: state.siteCss,
    pdfCss: state.pdfCss,
  });
}

function badge(kind: ChangeKind): HTMLSpanElement {
  return el("span", { class: `admin-badge admin-badge--${kind}` }, [kind]);
}

function setStatus(message: string, isError = false): void {
  const status = document.getElementById("editor-status");
  if (!status) return;
  status.className = isError ? "admin-alert admin-alert--error" : "admin-alert";
  status.textContent = message;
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

function refreshChangeUi(): void {
  if (!currentState) return;
  const changes = currentChanges(currentState);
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

function cssField(
  label: string,
  value: string,
  onInput: (value: string) => void,
): HTMLDivElement {
  const wrap = el("div", { class: "admin-field" });
  const header = el("div", { class: "admin-field__header" });
  header.append(el("label", { class: "admin-field__label" }, [label]));
  const aiButton = el(
    "button",
    { class: "admin-ai-button", type: "button", "aria-label": `Edit ${label} with AI` },
    ["AI"],
  );
  header.append(aiButton);
  const input = el("textarea", { class: "admin-css-editor" });
  input.value = value;
  input.spellcheck = false;
  input.addEventListener("input", () => {
    onInput(input.value);
    refreshChangeUi();
  });
  aiButton.addEventListener("click", () => {
    openFieldAiModal({
      label,
      value: input.value,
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
  onSave: (value: string) => void;
}): void {
  document.getElementById("admin-ai-modal")?.remove();
  const overlay = el("div", {
    class: "admin-modal",
    id: "admin-ai-modal",
    role: "dialog",
    "aria-modal": "true",
  });
  const dialog = el("div", { class: "admin-modal__dialog" });
  const title = el("h2", {}, [`Edit ${options.label} with AI`]);
  const currentInput = el("textarea", { class: "admin-css-editor" });
  currentInput.value = options.value;
  const promptInput = el("textarea", { class: "admin-modal__prompt" });
  promptInput.placeholder = "Make the accent colour navy and increase heading size...";
  const status = el("p", { class: "admin-modal__status admin-muted" });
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
      return;
    }
    setButtonBusy(send, true, "Send", "Sending...");
    save.disabled = true;
    status.textContent = "Asking Claude to rewrite this CSS...";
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
      status.textContent = "Review the rewritten CSS, then save or send another prompt.";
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

  const actions = el("div", { class: "admin-actions admin-modal__footer" });
  actions.append(cancel, save);
  dialog.append(title, currentInput, promptInput, send, status, actions);
  overlay.append(dialog);
  document.body.append(overlay);
  promptInput.focus();
}

function render(state: StyleEditorState): void {
  currentState = state;
  const root = document.getElementById("style-editor");
  if (!root) return;
  root.replaceChildren();

  const stack = el("div", { class: "admin-stack" });
  const meta = el("section", { class: "admin-card admin-stack" });
  meta.append(el("h2", {}, ["Style"]));

  const labelField = el("label", { class: "admin-field" });
  labelField.append(el("span", { class: "admin-field__label" }, ["Label"]));
  const labelInput = el("input", { type: "text" });
  labelInput.value = state.label;
  labelInput.addEventListener("input", () => {
    state.label = labelInput.value;
    refreshChangeUi();
  });
  labelField.append(labelInput);
  meta.append(labelField);

  const versionField = el("label", { class: "admin-field" });
  versionField.append(el("span", { class: "admin-field__label" }, ["Preview CV"]));
  const versionSelect = el("select");
  for (const version of state.versions) {
    const option = el("option", { value: version.id }, [
      version.isCanonical ? `${version.label} (canonical)` : version.label,
    ]);
    option.selected = version.id === state.previewVersionId;
    versionSelect.append(option);
  }
  versionSelect.addEventListener("change", () => {
    state.previewVersionId = versionSelect.value;
    sessionStorage.setItem("cv-style-preview-version", state.previewVersionId);
    previewPane?.refresh();
  });
  versionField.append(versionSelect);
  meta.append(versionField);
  meta.append(
    el("p", { class: "admin-muted" }, [
      "The preview CV is only used here. Saving this style updates every CV that uses it.",
    ]),
  );

  if (state.isDefault) {
    const reset = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [
      "Reset to built-in CSS",
    ]);
    reset.addEventListener("click", () => {
      state.siteCss = state.defaultCss.siteCss;
      state.pdfCss = state.defaultCss.pdfCss;
      render(state);
      setStatus("Restored the built-in CSS. Save to apply it.");
    });
    meta.append(reset);
  }
  stack.append(meta);

  const cssCard = el("section", { class: "admin-card admin-stack" });
  cssCard.append(el("h2", {}, ["CSS"]));
  const tabs = el("div", { class: "admin-preview-surfaces" });
  const siteTab = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [
    "Website CSS",
  ]);
  const pdfTab = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [
    "PDF CSS",
  ]);
  siteTab.addEventListener("click", () => {
    cssPane = "site";
    render(state);
  });
  pdfTab.addEventListener("click", () => {
    cssPane = "pdf";
    render(state);
  });
  tabs.append(siteTab, pdfTab);
  cssCard.append(tabs);
  if (cssPane === "site") {
    cssCard.append(cssField("Website CSS", state.siteCss, (value) => {
      state.siteCss = value;
    }));
  } else {
    cssCard.append(cssField("PDF CSS", state.pdfCss, (value) => {
      state.pdfCss = value;
    }));
  }
  stack.append(cssCard);

  const ai = el("section", { class: "admin-card admin-stack" });
  ai.append(el("h2", {}, ["Ask Claude"]));
  const prompt = el("textarea");
  prompt.placeholder = "Make the website darker and tighten the PDF spacing...";
  const ask = el("button", { class: "admin-button", type: "button" }, ["Update with Claude"]);
  ask.addEventListener("click", async () => {
    if (ask.disabled) {
      return;
    }

    setButtonBusy(ask, true, "Update with Claude", "Updating...");
    setStatus("Asking Claude to edit the CSS...");
    try {
      const response = await fetch("/api/admin/ai-style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteCss: state.siteCss,
          pdfCss: state.pdfCss,
          prompt: prompt.value,
        }),
      });
      const payload = await readAdminJson<{
        siteCss?: string;
        pdfCss?: string;
        error?: string;
      }>(response);
      if (!response.ok || payload.error || !payload.siteCss || !payload.pdfCss) {
        setStatus(payload.error || "Claude request failed", true);
        return;
      }
      state.siteCss = payload.siteCss;
      state.pdfCss = payload.pdfCss;
      render(state);
      setStatus("Claude updated the style. Review the changes, then save.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Claude request failed", true);
    } finally {
      setButtonBusy(ask, false, "Update with Claude", "Updating...");
    }
  });
  ai.append(prompt, ask);
  stack.append(ai);

  if (!state.isDefault) {
    const remove = el("button", { class: "admin-button admin-button--danger", type: "button" }, [
      "Delete style",
    ]);
    remove.addEventListener("click", async () => {
      if (!confirm("Delete this style?")) return;
      const response = await fetch(`/api/admin/styles/${state.styleId}`, { method: "DELETE" });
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

async function loadHistory(state: StyleEditorState): Promise<void> {
  const list = document.getElementById("revision-list");
  if (!list) return;
  const response = await fetch(`/api/admin/styles/${state.styleId}/revisions`);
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
    const view = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [
      "Show diff",
    ]);
    const rollback = el("button", { class: "admin-button admin-button--secondary", type: "button" }, [
      "Rollback",
    ]);
    view.addEventListener("click", async () => {
      const detailResponse = await fetch(
        `/api/admin/styles/${state.styleId}/revisions/${revision.id}`,
      );
      const detail = await detailResponse.json();
      if (!detailResponse.ok) {
        setStatus(detail.error || "Could not load revision diff", true);
        return;
      }
      renderDiff(
        "revision-diff",
        detail.changes as CvChange[],
        "This revision matches the current saved style.",
      );
    });
    rollback.addEventListener("click", async () => {
      if (!confirm("Rollback to this revision? This creates a new saved revision.")) return;
      setStatus("Rolling back and regenerating PDF/RTF files...");
      const rollbackResponse = await fetch(
        `/api/admin/styles/${state.styleId}/revisions/${revision.id}/rollback`,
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
  if (saveButton) saveButton.disabled = saving;
  if (discardButton) discardButton.disabled = saving;
  if (spinner) spinner.hidden = !saving;
  if (label) label.textContent = saving ? "Saving..." : "Save changes";
}

async function saveState(state: StyleEditorState): Promise<void> {
  if (isSaving) return;
  setSavingState(true);
  setStatus("Saving style and regenerating files for CVs that use it...");

  try {
    const response = await fetch(`/api/admin/styles/${state.styleId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: state.label,
        siteCss: state.siteCss,
        pdfCss: state.pdfCss,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setStatus(payload.error || "Save failed", true);
      return;
    }
    state.baseline = {
      label: state.label,
      siteCss: state.siteCss,
      pdfCss: state.pdfCss,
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

export function mountStyleEditor(): void {
  const root = document.getElementById("style-editor");
  const dataNode = document.getElementById("style-editor-data");
  const versionsNode = document.getElementById("style-versions-data");
  const defaultNode = document.getElementById("style-default-css");
  if (!root || !dataNode?.textContent || !versionsNode?.textContent || !defaultNode?.textContent) {
    return;
  }

  const data = JSON.parse(dataNode.textContent) as {
    label: string;
    siteCss: string;
    pdfCss: string;
  };
  const versions = JSON.parse(versionsNode.textContent) as VersionOption[];
  const defaultCss = JSON.parse(defaultNode.textContent) as {
    siteCss: string;
    pdfCss: string;
  };
  const storedPreview = sessionStorage.getItem("cv-style-preview-version");
  const previewVersionId =
    versions.find((version) => version.id === storedPreview)?.id ??
    versions.find((version) => version.isCanonical)?.id ??
    versions[0]?.id ??
    "";

  const state: StyleEditorState = {
    styleId: root.dataset.styleId || "",
    isDefault: root.dataset.default === "true",
    label: data.label,
    siteCss: data.siteCss,
    pdfCss: data.pdfCss,
    previewVersionId,
    versions,
    defaultCss,
    baseline: cloneJson({
      label: data.label,
      siteCss: data.siteCss,
      pdfCss: data.pdfCss,
    }),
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

  document.getElementById("save-button")?.addEventListener("click", () => {
    void saveState(state);
  });
  document.getElementById("discard-button")?.addEventListener("click", () => {
    if (!confirm("Discard unsaved changes?")) return;
    state.label = state.baseline.label;
    state.siteCss = state.baseline.siteCss;
    state.pdfCss = state.baseline.pdfCss;
    render(state);
    setStatus("Unsaved changes discarded.");
  });

  render(state);
  previewPane?.refresh();
  void loadHistory(state);
}
