import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

// A stable host keeps the open state as the Atlas log updates. A new Coast
// action gets a fresh host, so the location picker starts closed each turn.
export function createDisclosure() {
  let root;
  return {
    render(host, { title, count, html }) {
      root ??= createRoot(host);
      flushSync(() => root.render(
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="group w-full justify-start px-0 aria-expanded:not-hover:bg-transparent">
              <ChevronDown className="group-aria-expanded:rotate-180" data-icon="inline-start" />
              {title}
              {count > 0 && <Badge variant="secondary">{count}</Badge>}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent forceMount className="data-[state=closed]:hidden">
            <div dangerouslySetInnerHTML={{ __html: html }} />
          </CollapsibleContent>
        </Collapsible>
      ));
    },
    clear() {
      root?.unmount();
      root = null;
    },
  };
}
