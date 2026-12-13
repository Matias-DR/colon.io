import { threePorts } from "./board-maps.mjs";
import { createLegacyButton } from "./legacy-controls.mjs";
import "./three-ports.css";

const svgNamespace = "http://www.w3.org/2000/svg";

export function mountThreePorts(chart) {
  const document = chart.ownerDocument;
  const network = chart.querySelector(".chart-network");
  const { width, height } = chart.querySelector("svg").viewBox.baseVal;
  const tracks = document.createElementNS(svgNamespace, "g");
  tracks.classList.add("three-ports-network");
  network.insertBefore(tracks, network.querySelector(".nodes"));
  const controls = document.createElement("div");
  controls.className = "three-ports-controls";
  controls.hidden = true;
  chart.insertBefore(controls, chart.querySelector(".chart-motion"));

  function control(className, [x, y], copyClass) {
    const destination = className.includes("port-destination");
    const button = createLegacyButton(document, "", {
      variant: destination ? "secondary" : "outline",
      className,
    });
    button.style.setProperty("--board-x", `${100 * x / width}%`);
    button.style.setProperty("--board-y", `${100 * Math.max(55, y) / height}%`);
    button.setAttribute("aria-controls", "controls");
    button.setAttribute("aria-pressed", "false");
    const label = document.createElement("strong");
    const copy = document.createElement("span");
    copy.className = copyClass;
    button.append(label, copy);
    controls.append(button);
    return { button, label, copy };
  }

  const ports = threePorts.ports.map((port) => {
    const marker = document.createElementNS(svgNamespace, "circle");
    marker.setAttribute("cx", port.point[0]);
    marker.setAttribute("cy", port.point[1]);
    marker.setAttribute("r", "8");
    marker.classList.add("port-marker");
    marker.dataset.destination = port.key;
    const entry = control("port-control port-destination", port.point, "port-count");
    entry.button.dataset.port = port.key;
    tracks.append(marker);
    return { ...port, ...entry, marker };
  });
  const routes = Object.entries(threePorts.routes).map(([key, route]) => {
    const port = ports.find(({ key }) => key === route.destination);
    const trail = route.kind === "trail";
    const entry = control("port-control port-route", [trail ? 409 : 264, port.point[1]], "port-route-state");
    entry.button.dataset.route = key;
    entry.button.dataset.kind = route.kind;
    const path = document.createElementNS(svgNamespace, "path");
    path.id = "track-" + key;
    path.setAttribute("d", "M" + route.points.map((p) => p.join(" ")).join("L"));
    path.classList.add("track", "port-track");
    path.dataset.kind = route.kind;
    path.dataset.destination = route.destination;
    const hit = document.createElementNS(svgNamespace, "path");
    hit.classList.add("port-track-hit");
    hit.setAttribute("d", path.getAttribute("d"));
    hit.addEventListener("click", () => entry.button.click());
    tracks.insertBefore(path, tracks.firstChild);
    tracks.append(hit);
    return { ...route, ...entry, key, path, hit };
  });

  function render({ state, selectedRoute, selectedPort, locked, history, t, describe }) {
    const cargo = state.players[state.active]?.detour;
    for (const port of ports) {
      const count = history.filter(({ receipt }) =>
        receipt.type === "delivery" && receipt.destination === port.key).length;
      const active = selectedPort === port.key;
      port.label.textContent = t(port.key + "Short");
      port.copy.textContent = count;
      port.button.disabled = locked;
      port.button.setAttribute("aria-pressed", String(active));
      port.button.setAttribute("aria-label", t("portMarker", { port: t(port.key), count }));
      port.marker.classList.toggle("is-related", active);
    }
    for (const route of routes) {
      const crossing = state.crossings.find(({ key }) => key === route.key);
      const closed = crossing && !crossing.open;
      const related = route.destination === selectedPort;
      const active = route.key === selectedRoute;
      const short = closed ? t("portClosedShort") : t("portOpenShort");
      const label = crossing ? t(route.key) : t("portTrailName");
      const status = crossing ? describe(crossing) : t(cargo === route.key ? "portCargoShort" : "portTwoActions");
      route.label.textContent = crossing ? t(route.key + "Short") : label;
      route.copy.textContent = crossing ? `${crossing.owner} ${short}` : status;
      const loads = crossing ? [] : Object.keys(state.players).filter((seat) => state.players[seat].detour === route.key);
      if (loads.length) {
        route.copy.replaceChildren(...loads.map((seat) => {
          const marker = document.createElement("span");
          marker.className = "port-cargo";
          marker.dataset.seat = marker.textContent = seat;
          marker.dataset.route = route.key;
          marker.setAttribute("aria-hidden", "true");
          return marker;
        }));
      }
      route.button.disabled = locked;
      route.button.dataset.state = closed ? "closed" : crossing?.canDeliver || cargo === route.key ? "ready" : "open";
      route.button.dataset.seat = crossing?.owner ?? "";
      route.button.classList.toggle("is-related", related);
      route.button.setAttribute("aria-pressed", String(active));
      route.button.setAttribute("aria-label", t("portRouteMarker", {
        route: label, port: t(route.destination), status: loads.length ? t("portLoads", { seats: loads.join(", ") }) : status,
      }));
      route.path.classList.toggle("closed", Boolean(closed));
      route.path.classList.toggle("is-related", related);
      route.path.classList.toggle("marked", active);
      route.hit.classList.toggle("is-locked", locked);
    }
  }

  return { controls, ports, routes, render };
}
