import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { icon, label } from "./coast-ui-kit.mjs";

function MonopolyForm({ choices, legal, lang, t }) {
  const [selected, setSelected] = React.useState(null);
  return (
    <form id="coast-card" className="ac-monopoly" method="post">
      <fieldset>
        <legend>{t(
          "Choose a resource. Your opponents give you all their cards of that type.",
          "Elige un recurso. Tus rivales te darán todas sus cartas de ese tipo."
        )}</legend>
        <div className="ac-monopoly-cards">
          {choices.map(action => (
            <label key={action.resource} className={`ac-resource ac-${action.resource}`}>
              <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(action.resource, 44) }} />
              <strong>{label(action.resource, lang)}</strong>
              <input type="radio" name="action" required value={legal.indexOf(action)}
                checked={selected === action.resource} onChange={() => setSelected(action.resource)} />
            </label>
          ))}
        </div>
      </fieldset>
      <Button className="ac-primary" type="submit" disabled={!selected}>{t("Play card", "Jugar carta")}</Button>
    </form>
  );
}

export function CardChoiceForm({ choices, legal, lang, t }) {
  if (choices[0]?.type === "monopoly") {
    return <MonopolyForm choices={choices} legal={legal} lang={lang} t={t} />;
  }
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
