import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function Commitment({ low, high, hint, command, t, onChange }) {
  const values = Array.from({ length: high - low + 1 }, (_, i) => String(low + i));
  return (
    <div data-dialog-body>
      <p>{t(hint)}</p>
      <Label className="atlas-field-label" htmlFor="atlas-commitment">{t("commitment")}</Label>
      <Select defaultValue={values[0]} onValueChange={onChange}>
        <SelectTrigger id="atlas-commitment" className="atlas-select">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {values.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
          </SelectGroup>
        </SelectContent>
      </Select>
      <div className="atlas-modal-actions">
        <Button type="button" variant="outline" data-modal="cancel">{t("cancel")}</Button>
        <Button type="button" data-modal={command}>{t(command)}</Button>
      </div>
    </div>
  );
}
