import { coastLanguage } from "./coast-language.mjs";

const query = new URLSearchParams(location.search);
const board = query.get("board");
document.documentElement.lang = coastLanguage(query.get("lang"));
const online = location.pathname === "/online" || !["atlas", "estuary", "ports"].includes(board);

async function openBoard() {
  if (online) {
    const { mountPrivateRooms } = await import("./coast-online.mjs");
    mountPrivateRooms();
  } else {
    await Promise.all([import("./styles.css"), import("./atlas-launch.css")]);
    if (board === "atlas") {
      const { mountAtlas } = await import("./atlas-view.mjs");
      mountAtlas();
    } else {
      document.body.replaceChildren(document.querySelector("#legacy-layout").content.cloneNode(true));
      await import("./app.mjs");
    }
  }
}

document.body.setAttribute("aria-busy", "true");
openBoard().catch(error => {
  const spanish = document.documentElement.lang === "es";
  const failure = document.createElement("main");
  failure.textContent = online
    ? (spanish ? "No se pudo abrir la sala privada. Recarga la página." : "The private room could not open. Reload this page.")
    : (spanish ? "No se pudo abrir la isla. Recarga la página." : "The island could not open. Reload this page.");
  document.body.replaceChildren(failure);
  console.error(error);
}).finally(() => document.body.removeAttribute("aria-busy"));
