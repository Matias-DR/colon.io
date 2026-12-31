import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { RESOURCES, tradeRate } from "./coast-shared.mjs";
import { icon, label } from "./coast-ui-kit.mjs";

function ResourceRow({ title, verb, less, side, stock, amounts, limit, change, rate, lang, t }) {
  const selection = RESOURCES.filter(r => amounts[r]).map(r => amounts[r] + " " + label(r, lang));
  return (
    <div role="group" aria-label={title} className={"ac-trade-" + side}>
      <div className="ac-trade-heading">
        <strong><span aria-hidden="true">{stock ? "↑" : "↓"}</span> {title}</strong>
        <span aria-live="polite" aria-atomic="true">{selection.join(" · ")}</span>
      </div>
      <div className="ac-trade-row">
        {RESOURCES.map(r => {
          const name = label(r, lang);
          const count = amounts[r] || 0;
          const max = limit(r);
          const action = verb + " " + (rate ? rate + " " : "") + name;
          return (
            <div key={r} className={"ac-trade-card ac-" + r} data-selected={!!count} data-empty={!max}
              onContextMenu={rate ? undefined : event => {
                event.preventDefault();
                if (count) change(r, count - 1);
              }}>
              <Button type="button" variant="ghost" className="ac-trade-add"
                aria-label={action} aria-pressed={rate ? !!count : undefined}
                aria-describedby={side + "-" + r}
                disabled={!max || (!rate && count >= max)}
                onClick={() => change(r, rate || count + 1)}>
                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(r, 34) }} />
                <span>{name}</span>
                {stock && <small>{t("Have", "Tienes")} <b className="ac-trade-stock">{stock[r]}</b></small>}
                <span className="ac-trade-step" aria-hidden="true">{rate ? "×" + rate : "+"}</span>
              </Button>
              <span id={side + "-" + r} className="ac-vh">
                {title}: {count}. {stock && t("Have: ", "Tienes: ") + stock[r]}
              </span>
              {!rate && <>
                <input type="hidden" name={side + "-" + r} value={count} />
                {!!count && <Button type="button" variant="ghost" className="ac-trade-step"
                  aria-label={less + " " + name} aria-describedby={side + "-" + r}
                  onClick={() => change(r, count - 1)}>
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(r, 20) }} />
                  <b>{count}</b> −
                </Button>}
              </>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PartnerCard({ value, name, rate, selected, choose }) {
  const description = rate ? name + " (" + rate + ":1)" : name;
  const stockIcon = value === "players" ? "crew" : rate === 2 ? value : null;
  return (
    <Button type="button" variant="ghost" className={"ac-resource ac-" + (rate === 2 ? value : "market-" + value)}
      aria-label={description} title={description} aria-pressed={selected} onClick={() => choose(value)}>
      {stockIcon
        ? <span className="ac-resource-art" dangerouslySetInnerHTML={{ __html: icon(stockIcon, 37) }} />
        : <span className="ac-icon" aria-hidden="true" />}
      {rate && <b>{rate}X1</b>}
    </Button>
  );
}

function tradeMarkets(board, buildings, viewer, legal, lang, t) {
  const exchanges = new Map();
  // Port access determines which rates to show, even when the hand is short.
  for (const resource of RESOURCES) {
    const rate = tradeRate(board, buildings, viewer, resource);
    const value = rate === 2 ? resource : rate === 3 ? "port" : "bank";
    if (!exchanges.has(value)) {
      const name = rate === 2 ? label(resource, lang) : rate === 3 ? t("Port", "Puerto") : t("Bank", "Banco");
      exchanges.set(value, { value, name, rate, resources: [], options: [] });
    }
    const market = exchanges.get(value);
    market.resources.push(resource);
    legal.forEach((action, index) => {
      if (action.type === "bank" && action.give === resource) market.options.push({ ...action, index });
    });
  }
  return [...exchanges.values()];
}

function exchangeHint(market, hand, t) {
  if (market.resources.some(r => hand[r] >= market.rate)) {
    return t("No exchange available from the bank.", "El banco no tiene cartas disponibles para este cambio.");
  }
  if (market.rate === 2) return t(`You need 2 ${market.name}.`, `Necesitas 2 de ${market.name}.`);
  return t(`You need ${market.rate} cards of the same resource.`, `Necesitas ${market.rate} cartas del mismo recurso.`);
}

export function TradeForm({ state, board, legal, lang, table, t }) {
  const { viewer } = table;
  const { resources } = state.players[viewer];
  const canTrade = legal.some(action => action.type === "offer");
  const markets = tradeMarkets(board, state.buildings, viewer, legal, lang, t);
  const [partner, setPartner] = useState(canTrade ? "players" : markets.find(m => m.options.length)?.value);
  const [give, setGive] = useState({});
  const [get, setGet] = useState({});
  const market = markets.find(m => m.value === partner);
  const options = market?.options ?? [];
  const exchange = options.find(a => give[a.give] && get[a.get]);
  const canOffer = canTrade && RESOURCES.some(r => give[r]) && RESOURCES.some(r => get[r]);

  function choose(value) {
    if (partner === value) return;
    setGive({});
    setGet({});
    setPartner(value);
  }

  return (
    <form id={market ? "coast-bank" : "coast-offer"} method="post" className="ac-trade">
      <div id="coast-partner" role="group" aria-label={t("Trade with", "Negociar con")}>
        <div className="ac-trade-heading"><strong>{t("Trade with", "Negociar con")}</strong></div>
        <div className="ac-trade-partners">
          {canTrade && <PartnerCard value="players" name={t("All players", "Toda la mesa")}
            selected={!market} choose={choose} />}
          {markets.map(({ value, name, rate }) => (
            <PartnerCard key={value} value={value} name={name} rate={rate} selected={partner === value} choose={choose} />
          ))}
        </div>
      </div>
      <ResourceRow side="give" title={t("You give", "Entregas")} verb={t("Give", "Dar")} less={t("Give less", "Dar menos")}
        stock={resources} amounts={give} lang={lang} t={t} rate={market?.rate}
        limit={r => market ? options.some(a => a.give === r) : get[r] ? 0 : resources[r]}
        change={(r, n) => {
          if (market) {
            setGive({ [r]: n });
            if (!give[r]) setGet({});
          } else setGive({ ...give, [r]: n });
        }} />
      <ResourceRow side="get" title={market ? t("You receive", "Recibes") : t("You ask for", "Pides")}
        verb={market ? t("Receive", "Recibir") : t("Ask for", "Pedir")} less={t("Ask for less", "Pedir menos")}
        amounts={get} lang={lang} t={t} rate={market ? 1 : undefined}
        limit={r => market ? options.some(a => give[a.give] && a.get === r) : give[r] ? 0 : 19}
        change={(r, n) => setGet(market ? { [r]: n } : { ...get, [r]: n })} />
      {market && <input type="hidden" name="action" value={exchange?.index ?? ""} />}
      {market && !options.length && <small className="ac-trade-hint" role="status">
        {exchangeHint(market, resources, t)}
      </small>}
      {!market && <small className="ac-trade-hint">{t(
        "Tap a card to add. Tap its count or right-click to remove.",
        "Toca la carta para sumar y la cantidad para restar."
      )}</small>}
      <Button type="submit" className="ac-primary" disabled={market ? !exchange : !canOffer}>
        {market ? t("Make exchange", "Cambiar") : t("Send offer", "Enviar oferta")}
      </Button>
    </form>
  );
}
