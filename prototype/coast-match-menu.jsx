import React, { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { BookOpen, Check, Copy, Languages, LogOut, Menu, Search, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { languages } from "./coast-language.mjs";
import { LanguagePicker } from "./ui/language-picker.jsx";

// Keep the Select trigger in the menu's arrow-key sequence. Enter and Space
// belong to the Select, not the surrounding menu item.
function MenuLanguage({ lang, onChange, onKeyDown, ...itemProps }) {
  return (
    <LanguagePicker lang={lang} onChange={onChange} triggerProps={{
      ...itemProps,
      role: "combobox",
      "data-slot": "select-trigger",
      "aria-label": languages[lang].label,
      className: "min-h-10 flex-1",
      onKeyDown(event) {
        if (event.key !== "Enter" && event.key !== " ") onKeyDown(event);
      },
    }} />
  );
}

function MatchMenu({ lang, seed, copySeed, changeLanguage, showRules, confirmLeave, showSound, showZoom }) {
  const t = (en, es) => lang === "es" ? es : en;
  const [copied, setCopied] = useState(false);
  const trigger = useRef(null);
  const nextAction = useRef(null);

  // Hand focus to the next panel only after the menu releases it.
  function afterClose(event) {
    const action = nextAction.current;
    if (!action || !trigger.current?.isConnected) return;
    nextAction.current = null;
    event.preventDefault();
    trigger.current.focus({ preventScroll: true });
    action(trigger.current);
  }

  return (
    <DropdownMenu onOpenChange={open => { if (open) setCopied(false); }}>
      <DropdownMenuTrigger asChild>
        <Button ref={trigger} type="button" variant="outline" size="icon-lg"
          aria-label={t("Match menu", "Menú de la partida")}>
          <Menu data-icon="inline-start" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="ac-match-menu w-60" align="end" collisionPadding={6}
        onCloseAutoFocus={afterClose}>
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => { nextAction.current = showRules; }}>
            <BookOpen />{t("Rules", "Reglas")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={async event => {
            event.preventDefault();
            setCopied(await copySeed());
          }}>
            {copied ? <Check /> : <Copy />}
            <span className="min-w-0">
              {copied ? t("Seed copied", "Semilla copiada") : t("Copy island seed", "Copiar semilla de la isla")}
              <span className="block break-all">{seed}</span>
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { nextAction.current = showSound; }}>
            <Volume2 />{t("Sound settings", "Configuración de sonido")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { nextAction.current = showZoom; }}>
            <Search />{t("Map zoom", "Zoom del mapa")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuGroup className="flex items-center gap-2 px-2 py-1.5">
          <Languages aria-hidden="true" className="size-4" />
          <DropdownMenuItem asChild onSelect={event => event.preventDefault()}>
            <MenuLanguage lang={lang} onChange={changeLanguage} />
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuGroup>
          <DropdownMenuItem className="ac-exit" onSelect={() => { nextAction.current = confirmLeave; }}>
            <LogOut />{t("Leave room", "Salir de la sala")}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function mountMatchMenu(host, props) {
  const compact = window.matchMedia("(max-width: 960px)");
  const root = createRoot(host);
  const render = () => flushSync(() => root.render(compact.matches ? <MatchMenu {...props} /> : null));
  render();
  compact.addEventListener("change", render);
  return () => {
    compact.removeEventListener("change", render);
    root.unmount();
  };
}
