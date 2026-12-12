import {
  badge,
  button as buttonMarkup,
  buttonLink,
  card,
  label as labelMarkup,
  nativeSelect,
} from "./ui/primitives.jsx";

const builders = { badge, button: buttonMarkup, link: buttonLink, card, label: labelMarkup, select: nativeSelect };

function attributesFor(element) {
  const attrs = Object.fromEntries([...element.attributes]
    .filter(({ name }) => !["data-ui", "data-variant", "data-size"].includes(name))
    .map(({ name, value }) => [name, value]));
  delete attrs.class;
  if (element.className) attrs.className = element.className;
  if (element.dataset.variant) attrs.variant = element.dataset.variant;
  if (element.dataset.size) attrs.size = element.dataset.size;
  return attrs;
}

function markupElement(document, markup) {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return template.content.firstElementChild;
}

export function materializeControl(element, kind = element.dataset.ui) {
  const build = builders[kind];
  if (!build) return element;
  const attrs = attributesFor(element);
  if (kind === "card" && element.tagName === "SECTION" && !attrs.role) attrs.role = "region";
  if (kind === "card" && element.tagName === "ASIDE" && !attrs.role) attrs.role = "complementary";
  const generated = markupElement(element.ownerDocument, build(element.innerHTML, attrs));
  if (!generated) return element;
  element.replaceWith(generated);
  return generated;
}

export function materializeLegacyControls(root = document) {
  for (const element of [...root.querySelectorAll("[data-ui]")].reverse()) materializeControl(element);
}

export function createLegacyButton(document, text, { primary = false, variant, className = "", type = "button" } = {}) {
  const attrs = { type, variant: variant ?? (primary ? "default" : "outline"), size: "default", className };
  const markup = buttonMarkup("", attrs);
  const element = markupElement(document, markup);
  element.textContent = text;
  return element;
}

export function createLegacyBadge(document, text, className = "") {
  const element = markupElement(document, badge("", { className }));
  element.textContent = text;
  return element;
}

export function createLegacyCard(document, content = "", className = "") {
  return markupElement(document, card(content, className ? { className } : {}));
}
