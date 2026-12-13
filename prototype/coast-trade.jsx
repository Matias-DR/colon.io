import React from "react";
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
  const hasResources = RESOURCES.some(r => resources[r] > 0);
  const bank = legal.filter(action => action.type === "bank");
  const method = online ? "post" : undefined;
  return (
    <div className="grid min-w-0 gap-3">
      <p>{t("Send a voluntary offer. No cards move unless the rival accepts.",
        "Envía una oferta. Las cartas solo cambian de mano si el rival acepta.")}</p>
      <form id="coast-offer" method={method} className="grid min-w-0 gap-2">
        <Label htmlFor="coast-partner">{t("Trade with", "Negociar con")}</Label>
        <NativeSelect id="coast-partner" name="partner" className="w-full" defaultValue="" required>
          <NativeSelectOption value="" disabled>{t("Choose a player", "Elige un jugador")}</NativeSelectOption>
          {state.players.filter(p => p.id !== viewer).map(p =>
            <NativeSelectOption key={p.id} value={p.id}>{seat(p.id, lang, table)}</NativeSelectOption>)}
        </NativeSelect>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Resource", "Recurso")}</TableHead>
              <TableHead>{t("Give", "Dar")}</TableHead>
              <TableHead>{t("Ask", "Pedir")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {RESOURCES.map(r => (
              <TableRow key={r}>
                <TableHead scope="row" className="px-1">
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(r, 16) }} /> {label(r, lang)}
                </TableHead>
                <TableCell className="px-1">
                  <Input type="number" className="w-16" name={"give-" + r} min={0} max={resources[r]}
                    defaultValue={0} aria-label={t("Give ", "Dar ") + label(r, lang)} />
                </TableCell>
                <TableCell className="px-1">
                  <Input type="number" className="w-16" name={"get-" + r} min={0} max={19}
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
      </form>
      <h3>{t("Bank & ports", "Banco y puertos")}</h3>
      <p>{t("4:1 normally; an owned port improves your rate.", "Normalmente 4:1; un puerto propio mejora la tasa.")}</p>
      {bank.length ? (
        <form id="coast-bank" method={method} className="grid min-w-0 gap-2">
          <Label htmlFor="coast-exchange">{t("Available exchanges", "Cambios disponibles")}</Label>
          <NativeSelect id="coast-exchange" name="action" className="w-full" defaultValue="" required>
            <NativeSelectOption value="" disabled>{t("Choose an exchange", "Elige un cambio")}</NativeSelectOption>
            {bank.map(action => (
              <NativeSelectOption key={legal.indexOf(action)} value={legal.indexOf(action)}>
                {tradeRate(board, state.buildings, viewer, action.give)} {label(action.give, lang)} → 1 {label(action.get, lang)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button variant="secondary" type="submit">{t("Make exchange", "Cambiar")}</Button>
        </form>
      ) : <p>{t("No bank exchanges available with your current hand.", "Tu mano todavía no alcanza para cambiar con el banco.")}</p>}
    </div>
  );
}
