(() => {
  "use strict";

  const messages = {
    pageTitle: ["Colon.io — Estuary playtest", "Colon.io — Prueba de juego en el estuario"],
    board: ["Estuary trading board", "Tablero comercial del estuario"],
    edition: ["Local playtest", "Prueba local"],
    language: ["Language", "Idioma"],
    routesToMarket: ["Routes to market", "Rutas al mercado"],
    estuary: ["The Estuary", "El estuario"],
    mapTitle: [
      "Bases A, B and C meet at the Junction. The Stone Ford, Harbor Ferry and Ridge Road each link the Junction to the Market.",
      "Las bases A, B y C llegan al Cruce. El Vado de Piedra, el Transbordador del Puerto y el Camino de la Cresta conectan el Cruce con el Mercado.",
    ],
    mapCaption: [
      "Every base reaches the Junction. Open lanes lead to the same Market.",
      "Todas las bases llegan al Cruce. Las rutas abiertas llevan al mismo Mercado.",
    ],
    ford: ["Stone Ford", "Vado de Piedra"],
    ferry: ["Harbor Ferry", "Transbordador del Puerto"],
    road: ["Ridge Road", "Camino de la Cresta"],
    junction: ["Junction", "Cruce"],
    market: ["Market", "Mercado"],
    tideLow: ["Low tide", "Marea baja"],
    tideMiddle: ["Middle tide", "Marea media"],
    tideHigh: ["High tide", "Marea alta"],
    closed: ["Closed · Seat {seat} retains control", "Cerrado · El puesto {seat} mantiene el control"],
    open: ["Open · Seat {seat}", "Abierto · Puesto {seat}"],
    refused: ["Open · Seat {seat} refused passage", "Abierto · El puesto {seat} denegó el paso"],
    free: ["Open · Seat {seat} allows free passage", "Abierto · El puesto {seat} permite el paso gratis"],
    toll: ["Open · Seat {seat} asks {coins}", "Abierto · El puesto {seat} pide {coins}"],
    unaffordable: [
      "Open · Seat {seat} asks {coins} · unaffordable",
      "Abierto · El puesto {seat} pide {coins} · no puedes pagar",
    ],
    roadStatus: ["Always open · two actions", "Siempre abierto · dos acciones"],
    seat: ["Seat {seat}", "Puesto {seat}"],
    coin: ["{count} coin", "{count} moneda"],
    coins: ["{count} coins", "{count} monedas"],
    ledger: ["Contract ledger", "Registro de contratos"],
    ledgerCaption: [
      "Public totals by seat. Most contracts wins after four rounds, then most coins, then seat order C, A, B.",
      "Totales públicos por puesto. Tras cuatro rondas gana quien tenga más contratos. Los empates se resuelven por monedas y después por el orden C, A, B.",
    ],
    seatHeading: ["Seat", "Puesto"],
    contractHeading: ["Contracts", "Contratos"],
    coinHeading: ["Coins", "Monedas"],
    strengthHeading: ["Strength", "Fuerza"],
    detourHeading: ["Detour", "Desvío"],
    inTransit: ["In transit", "En tránsito"],
    noDetour: ["None", "Sin carga"],
    rules: ["How to play", "Cómo jugar"],
    rulesTurn: [
      "Each turn, check the tide and choose one action. Deliver on an open crossing you control, ask a rival for passage, contest an open rival crossing, or recruit 2 strength. Passage requests do not use your action.",
      "En cada turno, comprueba la marea y elige una acción. Entrega por un paso abierto que controlas, disputa un paso abierto de un rival o recluta 2 puntos de fuerza. Puedes pedir paso a un rival sin gastar tu acción.",
    ],
    rulesDetour: [
      "Ridge Road is always open. Start on one turn and finish on a later delivery turn. A contest costs both sides what they commit; ties favor the defender.",
      "El Camino de la Cresta siempre está abierto. Inicia el desvío en un turno y termínalo en un turno posterior de entrega. En una disputa, ambas partes gastan lo que comprometen; en caso de empate, gana quien defiende.",
    ],
    rulesFinish: [
      "After four rounds, compare completed contracts, then coins, then seat order C, A, B. The game stays on this device and resets if you reload.",
      "Tras cuatro rondas, compara los contratos completados, luego las monedas y, por último, el orden C, A, B. La partida se queda en este dispositivo y se reinicia si recargas la página.",
    ],
    fieldTrial: ["Colon.io field trial", "Prueba de campo de Colon.io"],
    provisional: ["Rules and values are provisional.", "Las reglas y los valores son provisionales."],
    beforeTurn: ["Before the first turn", "Antes del primer turno"],
    roundTurn: ["Round {round} of {rounds} · Seat {seat}", "Ronda {round} de {rounds} · Puesto {seat}"],
    finalTurns: ["Final score · {turns} turns", "Resultado · {turns} turnos"],
    setupTitle: ["Draw your seats", "Sorteo de puestos"],
    setupHint: [
      "Share one device. Pick who is Player 1, 2, and 3; the draw assigns each a seat.",
      "Compartan un dispositivo. Decidan quién es la persona 1, 2 y 3; el sorteo asigna un puesto a cada una.",
    ],
    drawSeats: ["Draw seats and start", "Sortear puestos y empezar"],
    seatsDrawn: [
      "Seats drawn. Player {player} takes the first turn.",
      "Puestos sorteados. La persona {player} juega primero.",
    ],
    passTo: ["Pass to Seat {seat}", "Pasa el dispositivo al puesto {seat}"],
    passHint: ["Only the named player should look at the next screen.", "Solo la persona indicada debe mirar la siguiente pantalla."],
    continueAs: ["Continue as Seat {seat}", "Continuar como Puesto {seat}"],
    quoteTitle: ["Seat {seat}: decide passage", "Puesto {seat}: decidir sobre el paso"],
    quoteHint: [
      "Seat {seat} requests {route}. Discuss the price before choosing one final reply.",
      "El puesto {seat} pide paso por {route}. Acuerden el precio antes de dar una única respuesta definitiva.",
    ],
    allowFree: ["Allow free passage", "Permitir el paso gratis"],
    charge: ["Charge {coins}", "Cobrar {coins}"],
    refuse: ["Refuse passage", "Denegar el paso"],
    quoteRefused: ["Seat {seat} refused passage at {route}.", "El puesto {seat} denegó el paso por {route}."],
    quoteFree: ["Seat {seat} offered free passage at {route}.", "El puesto {seat} ofrece paso gratis por {route}."],
    quotePaid: [
      "Seat {seat} offered passage for {coins} at {route}.",
      "El puesto {seat} ofrece paso por {route} a cambio de {coins}.",
    ],
    commitTitle: ["Seat {seat}: commit strength", "Puesto {seat}: comprometer fuerza"],
    commitHint: [
      "Private choice for {route}. Your choice locks immediately; both sides spend what they commit.",
      "Elección privada para {route}. Tu elección se confirma de inmediato; ambas partes gastan lo que comprometen.",
    ],
    commit: ["Commit {amount}", "Comprometer {amount}"],
    revealTitle: ["Both choices are locked", "Ambas elecciones están confirmadas"],
    revealHint: [
      "Everyone can look now. Higher commitment takes control; the defender keeps a tie.",
      "Ya pueden mirar. Quien haya comprometido más fuerza toma el control. Si hay empate, conserva el control quien defiende.",
    ],
    reveal: ["Reveal both commitments", "Revelar ambos compromisos"],
    wins: ["Seat {seat} wins", "Gana el puesto {seat}"],
    winContracts: ["Most completed contracts.", "Mayor número de contratos completados."],
    winCoins: ["Tied on contracts; most coins wins.", "Empate en contratos; gana quien tiene más monedas."],
    winSeat: [
      "Tied on contracts and coins; seat order decides (C, A, B).",
      "Empate en contratos y monedas; decide el orden de puestos (C, A, B).",
    ],
    newMatch: ["Set up a new match", "Preparar otra partida"],
    rollHint: [
      "Reveal the tide before choosing this turn's action.",
      "Revela la marea antes de elegir la acción de este turno.",
    ],
    rollFor: ["Roll tide for Seat {seat}", "Tirar el dado de marea para el puesto {seat}"],
    rolled: ["Rolled {die}. {tide}.", "Salió {die}. {tide}."],
    actionTitle: ["Seat {seat}: choose an action", "Puesto {seat}: elige una acción"],
    actionHint: [
      "Deliver, contest, or recruit. Asking for passage does not spend your turn.",
      "Entrega, disputa un paso o recluta. Pedir paso no gasta tu turno.",
    ],
    deliver: ["Deliver via {route}", "Entregar por {route}"],
    deliverPaid: ["Deliver via {route} · pay {coins}", "Entregar por {route} · pagar {coins}"],
    ask: ["Ask for {route}", "Pedir paso por {route}"],
    contestRoute: ["Contest {route}", "Disputar {route}"],
    startRoad: ["Start Ridge Road detour", "Iniciar el desvío por el Camino de la Cresta"],
    finishRoad: ["Finish Ridge Road delivery", "Completar la entrega por el Camino de la Cresta"],
    recruit: ["Recruit 2 strength", "Reclutar 2 puntos de fuerza"],
    delivery: [
      "Seat {seat} completed a contract via {route}.",
      "El puesto {seat} completó un contrato por {route}.",
    ],
    paidDelivery: [
      "Seat {seat} completed a contract via {route} and paid {coins}.",
      "El puesto {seat} completó un contrato por {route} y pagó {coins}.",
    ],
    detour: [
      "Seat {seat} started Ridge Road. No contract scored yet.",
      "El puesto {seat} inició el desvío por el Camino de la Cresta. Aún no completó un contrato.",
    ],
    contest: [
      "Seat {seat} spent {attack}; Seat {defender} spent {defense}. Seat {owner} controls {route}.",
      "Puesto {seat} gastó {attack}; Puesto {defender} gastó {defense}. El puesto {owner} controla {route}.",
    ],
    recruited: ["Seat {seat} recruited 2 strength.", "El puesto {seat} reclutó 2 puntos de fuerza."],
  };

  function translator(language) {
    const column = language === "es" ? 1 : 0;
    return (key, values = {}) => messages[key][column].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  }

  globalThis.ColonI18n = { translator };
})();
