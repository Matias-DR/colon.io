import React, { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const key = "riskon.coast.v1.zoom";
const min = 100, max = 250;

function savedZoom() {
  try {
    const value = Number(window.localStorage.getItem(key));
    if (Number.isInteger(value) && value >= min && value <= max) return value;
  } catch { /* Storage can be disabled. */ }
  return min;
}

function ZoomControls({ lang, initial, onChange }) {
  const [percent, setPercent] = useState(initial);
  const title = lang === "es" ? "Zoom del mapa" : "Map zoom";

  function change(event) {
    const next = event.currentTarget.valueAsNumber;
    setPercent(next);
    onChange(next);
    try { window.localStorage.setItem(key, String(next)); } catch { /* Keep the in-memory value. */ }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="icon" className="ac-zoom-trigger"
        popoverTarget="coast-zoom" aria-label={title} title={title}>
        <Search data-icon="inline-start" aria-hidden="true" />
      </Button>
      <span id="coast-zoom" className="ac-zoom-panel" popover="auto">
        <label>Zoom <output>{percent}%</output>
          <input type="range" min={min} max={max} step="1" value={percent} onChange={change}
            aria-label="Zoom" aria-valuetext={percent + "%"} />
        </label>
      </span>
    </>
  );
}

export function createZoomControls(onZoom) {
  let percent = savedZoom();
  let root;
  function apply(value) {
    percent = value;
    onZoom(percent);
  }
  return {
    mount(host, lang) {
      root = createRoot(host);
      flushSync(() => root.render(<ZoomControls lang={lang} initial={percent} onChange={apply} />));
      onZoom(percent);
    },
    unmount() { root?.unmount(); },
  };
}
