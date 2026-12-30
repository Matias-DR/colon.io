import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { languages } from "../coast-language.mjs";

export function LanguagePicker({ lang, onChange, triggerProps }) {
  // A controlled Select notifies during the input event, not in a React
  // effect: the game may replace the entire header in response.
  const [value, setValue] = React.useState(lang);
  function choose(next) {
    setValue(next);
    onChange(next);
  }
  return (
    <Select value={value} onValueChange={choose}>
      <SelectTrigger {...triggerProps}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" onKeyDown={event => {
        // Enter already chose an option. Don't also click the newly focused trigger.
        if (event.key === "Enter") event.preventDefault();
      }}>
        <SelectGroup>
          {Object.entries(languages).map(([code, { name }]) => (
            <SelectItem key={code} value={code} lang={code}>{name}</SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function mountLanguagePicker(host, lang, onChange, triggerProps) {
  const root = createRoot(host.querySelector("[data-language-picker]"));
  flushSync(() => root.render(<LanguagePicker lang={lang} onChange={onChange} triggerProps={triggerProps} />));
  return root;
}

export function mountCoastLanguage(host, lang, onChange, attrs) {
  return mountLanguagePicker(host, lang, onChange, {
    className: "ac-lang", "aria-label": languages[lang].label, "data-code": lang.toUpperCase(), ...attrs,
  });
}
