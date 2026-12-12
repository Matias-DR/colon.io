import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// One live shadcn Dialog per open window. Portal into the game host so
// delegated game actions, local theme context and accessible names survive.
export function createGameDialog(host, { id, className, onClose } = {}) {
  let live = null;
  let element = null;
  let opener = null;
  function close(value) {
    if (!live) return;
    const current = live;
    live = null;
    flushSync(() => current.unmount());
    element = null;
    const previous = opener;
    opener = null;
    if (previous?.isConnected) previous.focus({ preventScroll: true });
    onClose?.(value);
  }
  return {
    get open() { return live !== null; },
    get element() { return element; },
    close,
    show({ title, html, closeLabel }) {
      if (!live) {
        opener = document.activeElement;
        live = createRoot(document.createDocumentFragment());
      }
      flushSync(() => live.render(
        <Dialog open onOpenChange={open => { if (!open) close(); }}>
          <DialogContent id={id} className={className} container={host} showCloseButton={false}
            ref={node => { element = node; }} aria-describedby={undefined}
            onCloseAutoFocus={event => event.preventDefault()}>
            <DialogHeader><DialogTitle tabIndex={-1}>{title}</DialogTitle></DialogHeader>
            {typeof html === "string"
              ? <div data-dialog-body dangerouslySetInnerHTML={{ __html: html }} />
              : html}
            {closeLabel && <Button type="button" variant="outline" onClick={() => close()}>{closeLabel}</Button>}
          </DialogContent>
        </Dialog>
      ));
    },
  };
}
