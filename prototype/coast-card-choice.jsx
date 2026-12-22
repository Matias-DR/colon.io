import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { label } from "./coast-ui-kit.mjs";

export function CardChoiceForm({ choices, legal, lang, t }) {
  const prompt = t("Choose resources", "Elige recursos");
  return (
    <form id="coast-card" method="post">
      <Label className="ac-form-label" htmlFor="coast-choices-choice">{prompt}</Label>
      <Select name="action" required>
        <SelectTrigger id="coast-choices-choice">
          <SelectValue placeholder={prompt} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {choices.map(action => {
              const value = String(legal.indexOf(action));
              const text = action.first
                ? label(action.first, lang) + " + " + label(action.second, lang)
                : label(action.resource || action.type, lang);
              return <SelectItem key={value} value={value}>{text}</SelectItem>;
            })}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button className="ac-primary" type="submit">{t("Play card", "Jugar carta")}</Button>
    </form>
  );
}
