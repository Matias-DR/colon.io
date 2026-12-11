const board = new URLSearchParams(window.location.search).get("board");
if (location.pathname === "/online") {
  import("./coast-online.mjs").then(({ mountPrivateRooms }) => mountPrivateRooms()).catch(() => {
    const spanish = new URLSearchParams(location.search).get("lang") === "es";
    document.body.textContent = spanish ? "No se pudo abrir la sala privada. Recarga la página." :
      "The private room could not open. Reload this page.";
  });
} else if (board === "atlas" || board === "estuary" || board === "ports") {
  document.body.replaceChildren(document.querySelector("#legacy-layout").content.cloneNode(true));
  Promise.all([import("./styles.css"), import("./atlas-launch.css")]).then(() => {
    if (board === "atlas") return import("./atlas-view.mjs").then(({ mountAtlas }) => mountAtlas());
    return import("./app.mjs");
  });
} else {
  const pending = document.createElement("main");
  const spanish = new URLSearchParams(location.search).get("lang") === "es" || navigator.language.startsWith("es");
  document.title = (spanish ? "Costa Ámbar" : "Amber Coast") + " — Riskon.io";
  pending.textContent = spanish ? "Preparando la isla…" : "Preparing the island…";
  document.body.replaceChildren(pending);
  import("./coast-app.mjs").then(({ mountCoast }) => mountCoast()).catch(error => {
    pending.textContent = spanish ? "No se pudo abrir la isla. Recarga la página." : "The island could not open. Reload this page.";
    document.body.replaceChildren(pending);
    console.error(error);
  });
}
