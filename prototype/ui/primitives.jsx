import React from "react";
import "../theme.css";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ArrowLeft, Check, SkipForward, Undo2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Sidebar, SidebarContent, SidebarHeader } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

// The lobby and match replace the body, but share one Sonner subscription.
let notifications;
export function toasterHost() {
  if (!notifications) {
    notifications = document.createElement("div");
    const toaster = createRoot(notifications);
    flushSync(() => toaster.render(
      <Toaster position="top-center" duration={8000} toastOptions={{ style: { pointerEvents: "none" } }} />
    ));
  }
  return notifications;
}

// The game controllers own their DOM and delegated events. Materialize each
// stateless registry variant once, then clone it; never mount a root per move
// or per map target. Interactive primitives (e.g. Dialog) stay live in React.
const components = {
  rightSidebar: () => <Sidebar side="right" />,
  sidebarHeader: SidebarHeader, sidebarContent: SidebarContent,
  button: Button, input: Input, card: Card, badge: Badge, label: Label, separator: Separator,
  arrowLeft: ArrowLeft, check: Check, skipForward: SkipForward, undo: Undo2, x: X,
};
const templates = new Map();
const booleanAttrs = new Set(["autofocus", "checked", "disabled", "hidden", "multiple", "readonly", "required", "selected"]);
let sandbox;
let root;

function blueprint(kind, variant, size) {
  const key = JSON.stringify([kind, variant, size]);
  if (!templates.has(key)) {
    sandbox ??= document.createElement("div");
    root ??= createRoot(sandbox);
    const Component = components[kind];
    const props = { ...(variant && { variant }), ...(size && { size }) };
    const element = kind === "link" ? <Button asChild {...props}><a /></Button> : <Component {...props} />;
    flushSync(() => root.render(element));
    templates.set(key, sandbox.firstElementChild.cloneNode(true));
  }
  return templates.get(key).cloneNode(true);
}

function markup(kind, content, { variant, size, class: classes, className, ...attrs } = {}) {
  const control = blueprint(kind, variant, size);
  if (classes || className) control.className = cn(control.className, classes, className);
  if (kind === "button") control.type = "button";
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null || /^on/i.test(name)) continue;
    if (booleanAttrs.has(name)) control.toggleAttribute(name, value !== false);
    else control.setAttribute(name, String(value));
  }
  // Content is the existing views' trusted markup (e.g. a localized label
  // plus a domain SVG). Never pass raw player or network text as HTML.
  if (content != null) control.innerHTML = content;
  return control.outerHTML;
}

export const button = (html, attrs) => markup("button", html, attrs);
export const buttonLink = (html, attrs) => markup("link", html, attrs);
export const input = attrs => markup("input", null, attrs);
export const label = (html, attrs) => markup("label", html, attrs);
export const badge = (html, attrs) => markup("badge", html, attrs);
export const card = (html, attrs) => markup("card", html, attrs);
export const separator = () => markup("separator");
export const rightSidebar = (heading, attrs) =>
  markup("rightSidebar", markup("sidebarHeader", heading) + markup("sidebarContent", ""), attrs);
export const checkIcon = () => markup("check", null, { "aria-hidden": true, "data-icon": "inline-end" });
export const backIcon = () => markup("arrowLeft", null, { "aria-hidden": true, "data-icon": "inline-start" });

const tradeIcons = { accept: "check", confirm: "check", decline: "x", pass: "skipForward", cancel: "undo" };
export const tradeActionIcon = type => markup(tradeIcons[type], null, { "aria-hidden": true });
