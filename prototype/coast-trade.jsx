import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { RESOURCES, tradeRate } from "./coast-shared.mjs";
import { icon, label, seat, seatMarks } from "./coast-ui-kit.mjs";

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
            <div key={r} className={"ac-trade-card ac-" + r} data-selected={!!count} data-empty={!max}>
              <Button type="button" variant="ghost" className="ac-trade-add"
                aria-label={action} aria-pressed={rate ? !!count : undefined}
                aria-describedby={side + "-" + r}
                disabled={!max || (!rate && count >= max)}
                onClick={() => change(r, rate || count + 1)}>
                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon(r, 34) }} />
                <span>{name}</span>
                {stock && <small>{t("Have", "Tienes")} <b className="ac-trade-stock">{stock[r]}</b></small>}
                <span className="ac-trade-step" aria-hidden="true">
                  {rate ? "×" + rate : <span>+</span>}
                </span>
              </Button>
              <span id={side + "-" + r} className="ac-vh">
                {title}: {count}. {stock && t("Have: ", "Tienes: ") + stock[r]}
              </span>
              {!rate && <>
                <input type="hidden" name={side + "-" + r} value={count} />
                <Button type="button" variant="ghost" className="ac-trade-minus"
                  aria-label={less + " " + name} aria-describedby={side + "-" + r}
                  disabled={!count} onClick={() => change(r, count - 1)}>−</Button>
                <b className="ac-trade-count" aria-hidden="true">{count}</b>
              </>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TradeForm({ state, board, legal, lang, table, t }) {
  const { viewer } = table;
  const { resources } = state.players[viewer];
  const [partner, setPartner] = useState("");
  const [give, setGive] = useState({});
  const [get, setGet] = useState({});
  const rivals = state.players.filter(p => p.id !== viewer &&
    legal.some(action => action.type === "offer" && action.player === p.id));
  const exchanges = new Map();
  legal.forEach((action, index) => {
    if (action.type !== "bank") return;
    const rate = tradeRate(board, state.buildings, viewer, action.give);
    const value = rate === 2 ? action.give : rate === 3 ? "port" : "bank";
    if (!exchanges.has(value)) {
      const name = rate === 2 ? label(action.give, lang) : rate === 3 ? t("Port", "Puerto") : t("Bank", "Banco");
      exchanges.set(value, { value, name, rate, options: [] });
    }
    exchanges.get(value).options.push({ ...action, index });
  });
  const market = exchanges.get(partner);
  const options = market?.options ?? [];
  const exchange = options.find(a => give[a.give] && get[a.get]);
  const canOffer = partner !== "" && RESOURCES.some(r => give[r]) && RESOURCES.some(r => get[r]);

  function choose(value) {
    if (partner === value) return;
    if (market || exchanges.has(value)) {
      setGive({});
      setGet({});
    }
    setPartner(value);
  }

  return (
    <form id={market ? "coast-bank" : "coast-offer"} method="post" className="ac-trade">
      <div id="coast-partner" role="group" aria-label={t("Trade with", "Negociar con")}>
        <div className="ac-trade-heading"><strong>{t("Trade with", "Negociar con")}</strong></div>
        {rivals.length > 0 && <div className="ac-trade-partners">
          {rivals.map(({ id }) => (
            <Button key={id} type="button" variant="secondary" className={"s" + id}
              aria-pressed={partner === id} onClick={() => choose(id)}>
              <span aria-hidden="true">{partner === id ? "✓" : seatMarks[id]}</span><bdi>{seat(id, lang, table)}</bdi>
            </Button>
          ))}
        </div>}
        {exchanges.size > 0 && <div className="ac-trade-partners ac-markets">
          {[...exchanges.values()].map(({ value, name, rate }) => (
            <Button key={value} type="button" variant="outline"
              aria-label={name + " (" + rate + ":1)"} aria-pressed={partner === value} onClick={() => choose(value)}>
              {name}<b>{rate}:1</b>
            </Button>
          ))}
        </div>}
        <input type="hidden" name="partner" value={partner} />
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
      <Button type="submit" disabled={market ? !exchange : !canOffer}>
        {market ? t("Make exchange", "Cambiar") : t("Send offer", "Enviar oferta")}
      </Button>
    </form>
  );
}
