// Keep the live region mounted. Only a new failure should restart the visual
// hint, not a poll that happens to render the same state again.
export function setFeedback(region, message, { repeat = false } = {}) {
  if (!repeat && region.textContent === message) return;
  if (!message) {
    region.replaceChildren();
    return;
  }
  const hint = document.createElement("span");
  hint.textContent = message;
  region.replaceChildren(hint);
}
