import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious,
} from "@/components/ui/carousel";

function PlacementCarousel({ amounts, initial, title, movement, onChange, t }) {
  const [api, setApi] = useState(null);
  const [selected, setSelected] = useState(initial);
  const move = movement?.options.find(option => option.leave === selected);

  useEffect(() => {
    if (!api) return;
    const select = () => {
      const index = api.selectedScrollSnap();
      const amount = amounts[index];
      setSelected(amount);
      onChange(movement ? movement.options[index].count : amount);
    };
    api.on("select", select);
    return () => { api.off("select", select); };
  }, [api, amounts, movement, onChange]);

  return (
    <>
      <div className="text-muted-foreground">{title}</div>
      <Carousel
        className="mx-12 my-1"
        aria-label={title}
        aria-roledescription={t("carousel", "carrusel")}
        tabIndex={0}
        setApi={setApi}
        opts={{
          align: "center",
          containScroll: false,
          startIndex: amounts.indexOf(initial),
          watchDrag: amounts.length > 1,
          breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
        }}
      >
        <CarouselContent className="ml-0 touch-pan-y">
          {amounts.map((amount, index) => (
            <CarouselItem
              key={amount}
              className="basis-1/3 pl-0"
              aria-roledescription={t("quantity", "cantidad")}
              aria-current={amount === selected}
            >
              <Button
                variant={amount === selected ? "default" : "ghost"}
                size="icon-lg"
                tabIndex={-1}
                onClick={() => api?.scrollTo(index)}
              >
                {amount}
              </Button>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious size="icon-lg" aria-label={t("Fewer troops", "Menos tropas")} />
        <CarouselNext size="icon-lg" aria-label={t("More troops", "Más tropas")} />
      </Carousel>
      {move && (
        <div className="flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            data-ui="army-cancel"
            aria-label={t("Cancel order", "Cancelar orden")}
            title={t("Cancel order", "Cancelar orden")}
          >
            <X aria-hidden="true" data-icon="inline-start" />
          </Button>
          {movement.type !== "march" && (
            <strong className="ac-army-odds" aria-live="polite">{movement.preview(move.count)}</strong>
          )}
          <Button
            type="button"
            size="icon-lg"
            data-ui="act"
            data-order={movement.type}
            data-index={move.index}
            aria-label={movement.label}
            title={movement.label}
          >
            <Check aria-hidden="true" data-icon="inline-start" />
          </Button>
        </div>
      )}
    </>
  );
}

export function mountPlacement(host, props) {
  const root = createRoot(host);
  flushSync(() => root.render(<PlacementCarousel {...props} />));
  return root;
}
