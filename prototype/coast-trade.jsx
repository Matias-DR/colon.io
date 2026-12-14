import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RESOURCES, tradeRate } from "./coast-shared.mjs";
import { icon, label, seat } from "./coast-ui-kit.mjs";

export function TradeForm({ state, board, legal, lang, table, t }) {
  const { viewer, online } = table;
  const { resources } = state.players[viewer];
  const [partner, setPartner] = useState("");
  const destinations = [
    { value: "bank", name: t("Bank", "Banco"), rate: 4 },
    { value: "port", name: t("Port", "Puerto"), rate: 3 },
    { value: "specialty", name: t("Specialty port", "Puerto especializado"), rate: 2 },
  ];
  const market = destinations.find(destination => destination.value === partner);
  const exchanges = { 4: [], 3: [], 2: [] };
  legal.forEach((action, index) => {
    if (action.type !== "bank") return;
    const rate = tradeRate(board, state.buildings, viewer, action.give);
    exchanges[rate].push({ ...action, index });
  });
  const hasResources = RESOURCES.some(r => resources[r] > 0);
  return (
    <form id={market ? "coast-bank" : "coast-offer"} method={online ? "post" : undefined} className="grid min-w-0 gap-2">
      <Label htmlFor="coast-partner">{t("Trade with", "Negociar con")}</Label>
      <NativeSelect id="coast-partner" name="partner" className="w-full" value={partner}
        onChange={event => setPartner(event.target.value)} required>
        <NativeSelectOption value="" disabled>{t("Choose a partner", "Elige con quién negociar")}</NativeSelectOption>
        {state.players.filter(p => p.id !== viewer).map(p =>
          <NativeSelectOption key={p.id} value={p.id}>{seat(p.id, lang, table)}</NativeSelectOption>)}
        {destinations.map(({ value, name, rate }) => (
          <NativeSelectOption key={value} value={value} disabled={!exchanges[rate].length}>
            {name} ({rate}:1)
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {market ? <>
        <Label htmlFor="coast-exchange">{t("Available exchanges", "Cambios disponibles")}</Label>
        <NativeSelect key={market.value} id="coast-exchange" name="action" className="w-full" defaultValue="" required>
          <NativeSelectOption value="" disabled>{t("Choose an exchange", "Elige un cambio")}</NativeSelectOption>
          {exchanges[market.rate].map(({ give, get, index }) => (
            <NativeSelectOption key={index} value={index}>
              {market.rate} {label(give, lang)} → 1 {label(get, lang)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button variant="secondary" type="submit">{t("Make exchange", "Cambiar")}</Button>
      </> : <>
        <Table className="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[34%] px-1">{t("Resource", "Recurso")}</TableHead>
              <TableHead className="px-1 text-center">{t("Have", "Tienes")}</TableHead>
              <TableHead className="px-1">{t("Give", "Dar")}</TableHead>
              <TableHead className="px-1">{t("Ask", "Pedir")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {RESOURCES.map(r => (
              <TableRow key={r}>
                <TableHead scope="row" className="px-1">
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(r, 16) }} /> {label(r, lang)}
                </TableHead>
                <TableCell className="px-1 text-center tabular-nums">{resources[r]}</TableCell>
                <TableCell className="px-1">
                  <Input type="number" className="w-full max-sm:px-1" name={"give-" + r} min={0} max={resources[r]}
                    defaultValue={0} aria-label={t("Give ", "Dar ") + label(r, lang)} />
                </TableCell>
                <TableCell className="px-1">
                  <Input type="number" className="w-full max-sm:px-1" name={"get-" + r} min={0} max={19}
                    defaultValue={0} aria-label={t("Ask ", "Pedir ") + label(r, lang)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="relative grid">
          <div id="coast-trade-error" className="action-feedback" role="alert" />
          <Button type="submit" disabled={!hasResources && !legal.some(a => a.type === "offer")}>
            {t("Send offer", "Enviar oferta")}
          </Button>
        </div>
      </>}
    </form>
  );
}
