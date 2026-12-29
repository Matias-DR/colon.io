import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious,
} from "@/components/ui/carousel";

function PlacementCarousel({ amounts, initial, onChange, t }) {
  const [api, setApi] = useState(null);
  const [selected, setSelected] = useState(initial);
  const title = t("Troops to place", "Tropas a colocar");

  useEffect(() => {
    if (!api) return;
    const select = () => {
      const amount = amounts[api.selectedScrollSnap()];
      setSelected(amount);
      onChange(amount);
    };
    api.on("select", select);
    return () => { api.off("select", select); };
  }, [api, amounts, onChange]);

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
    </>
  );
}

export function mountPlacement(host, props) {
  const root = createRoot(host);
  flushSync(() => root.render(<PlacementCarousel {...props} />));
  return root;
}
