import React, { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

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
  const t = (en, es) => lang === "es" ? es : en;
  const title = t("Map zoom", "Zoom del mapa");

  function change(value) {
    const next = Math.max(min, Math.min(max, value));
    setPercent(next);
    onChange(next);
    try { window.localStorage.setItem(key, String(next)); } catch { /* Keep the in-memory value. */ }
  }

  return (
    <>
      <Button variant="ghost" size="icon" data-ui="zoom-out" disabled={percent === min}
        aria-label={t("Zoom out", "Alejar mapa")} onClick={() => change(percent - 5)}>−</Button>
      <Button variant="secondary" size="sm" className="ac-zoom-trigger" popoverTarget="coast-zoom"
        aria-label={title + ": " + percent + "%"} title={title}>
        {percent}%<ChevronDown data-icon="inline-end" aria-hidden="true" />
      </Button>
      <span id="coast-zoom" className="ac-zoom-panel" popover="auto">
        <strong>{title}</strong>
        <output>{percent}%</output>
        <Slider className="col-span-full h-8" min={min} max={max} step={1}
          value={[percent]} onValueChange={([value]) => change(value)}
          thumbProps={{ "aria-label": "Zoom", "aria-valuetext": percent + "%" }} />
      </span>
      <Button variant="ghost" size="icon" data-ui="zoom-in" disabled={percent === max}
        aria-label={t("Zoom in", "Acercar mapa")} onClick={() => change(percent + 5)}>+</Button>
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
