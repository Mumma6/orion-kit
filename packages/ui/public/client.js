const root = document.documentElement;
const workspace = document.querySelector("[data-workspace]");
const preferred = matchMedia("(prefers-color-scheme: dark)");
const theme = sessionStorage.getItem("appearance");
if (theme && (!workspace || root.dataset.theme === "system")) root.dataset.theme = theme;
function toggle() {
  const dark =
    root.dataset.theme === "dark" || (root.dataset.theme === "system" && preferred.matches);
  root.dataset.theme = dark ? "light" : "dark";
  sessionStorage.setItem("appearance", root.dataset.theme);
}
document.querySelector("[data-theme-toggle]")?.addEventListener("click", toggle);
document.querySelector("[data-copy]")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  if (!(button instanceof HTMLButtonElement)) return;
  try {
    await navigator.clipboard.writeText(document.querySelector("code")?.textContent ?? "");
    button.textContent = "Copied";
  } catch {
    button.textContent = "Select code below";
  }
});
for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => {
    const dialog = document.getElementById(button.getAttribute("data-open") ?? "");
    if (dialog instanceof HTMLDialogElement) {
      dialog.showModal();
      dialog.querySelector("input")?.focus();
    }
  });
}
for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => button.closest("dialog")?.close());
}
const channel = new BroadcastChannel("account");
channel.addEventListener("message", () => {
  if (workspace) location.replace("/dashboard");
});
if (workspace) {
  window.addEventListener("pagehide", () => {
    root.hidden = true;
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.reload();
  });
}
document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.ariaBusy === "true") return;
  form.querySelector("[role=alert]")?.remove();
  const submit = form.querySelector("button[type=submit]");
  const original = submit?.textContent;
  const data = new URLSearchParams();
  for (const [key, value] of new FormData(form)) data.set(key, String(value));
  form.ariaBusy = "true";
  if (submit instanceof HTMLButtonElement) {
    submit.disabled = true;
    submit.textContent = "Please wait…";
  }
  try {
    const response = await fetch(form.action, {
      method: "POST",
      body: data,
      headers: { "X-Workspace": workspace?.getAttribute("data-workspace") ?? "" },
    });
    const result = await response.json();
    if (result.to) {
      if (["/login", "/logout", "/reset", "/dashboard/delete"].includes(locationPath(form))) {
        sessionStorage.removeItem("appearance");
        channel.postMessage("changed");
      }
      if (locationPath(form) === "/dashboard/settings") sessionStorage.removeItem("appearance");
      location.replace(result.to);
      return;
    }
    showError(form, result.error ?? "Unable to save. Try again.");
  } catch {
    showError(form, "Connection lost. Check your connection and try again.");
  }
  form.ariaBusy = "false";
  if (submit instanceof HTMLButtonElement) {
    submit.disabled = false;
    submit.textContent = original ?? "Retry";
  }
});
/** @param {HTMLFormElement} form */
function locationPath(form) {
  return new URL(form.action).pathname;
}
/** @param {HTMLFormElement} form @param {string} text */
function showError(form, text) {
  const error = document.createElement("p");
  error.setAttribute("role", "alert");
  error.tabIndex = -1;
  error.textContent = text;
  form.append(error);
  error.focus();
}
