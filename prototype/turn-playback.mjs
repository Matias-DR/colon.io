import { animate } from "animejs";

const durations = { delivery: 2600, detour: 2200, recruit: 1700, contest: 2600, rolled: 1900 };
const tideLevel = ["Low", "Middle", "High"];
const dieFaces = [
  [0, 0, [4]],
  [0, 90, [0, 8]],
  [90, 0, [0, 4, 8]],
  [-90, 0, [0, 2, 6, 8]],
  [0, -90, [0, 2, 4, 6, 8]],
  [0, 180, [0, 2, 3, 5, 6, 8]],
];
const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

function makeTideDie(result) {
  const stage = document.createElement("span");
  stage.className = "motion-die-stage";
  const flight = document.createElement("span");
  flight.className = "motion-die-flight";
  const hop = document.createElement("span");
  hop.className = "motion-die-hop";
  const cube = document.createElement("span");
  cube.className = "motion-die-cube";

  // Each face uses just one rotation axis; its inverse brings it to the front.
  const [landingX, landingY] = dieFaces[result - 1];
  cube.style.setProperty("--die-x", `${-landingX}deg`);
  cube.style.setProperty("--die-y", `${-landingY}deg`);
  for (const [x, y, positions] of dieFaces) {
    const face = document.createElement("span");
    face.className = "motion-die-face";
    face.style.setProperty("--face-turn", `rotateX(${x}deg) rotateY(${y}deg)`);
    for (const position of positions) {
      const pip = document.createElement("span");
      pip.className = "motion-die-pip";
      pip.style.gridArea = `${1 + Math.floor(position / 3)} / ${1 + position % 3}`;
      face.append(pip);
    }
    cube.append(face);
  }
  const numeral = document.createElement("span");
  numeral.className = "motion-die-result";
  numeral.textContent = result;
  hop.append(cube);
  flight.append(hop);
  stage.append(flight, numeral);
  return stage;
}

function animateTurn(layer, { before, after, receipt }, animations, caption) {
  const duration = durations[receipt.type];
  layer.style.setProperty("--motion-time", `${duration}ms`);
  const svg = layer.parentElement.querySelector("svg");
  const { x, y, width, height } = svg.viewBox.baseVal;
  const track = (key) => svg.querySelector("#track-" + key);
  const base = (seat) => {
    const circle = svg.querySelector("#base-" + seat);
    return { x: circle.cx.baseVal.value, y: circle.cy.baseVal.value };
  };
  const point = (path, progress) => path.getPointAtLength(path.getTotalLength() * progress);
  const shifted = (at, dx, dy) => ({ x: at.x + dx, y: at.y + dy });
  const anchor = (at, alignX = "-50%") =>
    `translate(${100 * (at.x - x) / width}cqw, ${100 * (at.y - y) / height}cqh) translate(${alignX}, -50%)`;

  function draw(kind, label, seat) {
    const piece = document.createElement("span");
    piece.className = "motion-piece";
    piece.dataset.effect = kind;
    if (seat) {
      piece.dataset.seat = seat;
      if (kind !== "ring") {
        const letter = document.createElement("span");
        letter.className = "motion-seat";
        letter.textContent = seat;
        piece.append(letter);
      }
    }
    if (label) {
      const copy = document.createElement("span");
      copy.className = "motion-label";
      caption(copy, label);
      piece.append(copy);
    }
    layer.append(piece);
    return piece;
  }

  function travel(kind, label, lane, { seat, from = 0, to = 1, origin, exit, arrival }) {
    const piece = draw(kind, label, seat);
    piece.classList.add("motion-travel");
    const length = lane.getTotalLength();
    const start = lane.getPointAtLength(from * length);
    const end = lane.getPointAtLength(to * length);
    const feeder = origin ? distance(origin, start) : 0;
    const crossing = Math.abs(to - from) * length;
    const pullAside = exit ? distance(end, exit) : 0;
    const direction = Math.sign(to - from);
    const token = { distance: 0 };

    // Tween distance, not screen coordinates, so bends and partial routes stay on the SVG track.
    function place() {
      const along = token.distance - feeder;
      const at = along < 0 ? between(origin, start, token.distance / feeder)
        : exit && along > crossing ? between(end, exit, Math.min(1, (along - crossing) / pullAside))
        : lane.getPointAtLength(from * length + direction * along);
      piece.style.transform = anchor(at);
    }

    place();
    let finish;
    const finished = new Promise((resolve) => { finish = resolve; });
    const motion = animate(token, {
      distance: feeder + crossing + pullAside,
      duration: duration * arrival,
      ease: "linear",
      onUpdate: place,
      onComplete: () => finish(),
    });
    animations.push({ finished, cancel() { motion.cancel(); finish(); } });
  }

  function pulse(kind, label, at, seat, start, scale = 1.14) {
    const piece = draw(kind, label, seat);
    piece.classList.add("motion-pulse");
    piece.style.setProperty("--motion-at", anchor(at, "var(--cue-offset-x, -50%)"));
    piece.style.setProperty("--pulse-delay", `${duration * start}ms`);
    piece.style.setProperty("--pulse-time", `${duration * (1 - start)}ms`);
    piece.style.setProperty("--pulse-scale", scale);
  }

  const { type, seat, route } = receipt;
  if (type === "delivery" || type === "detour") {
    const lane = track(route);
    const beginsOnRoad = type === "delivery" && (route === "road" || before.players[seat].detour === route);
    const to = type === "detour" ? .5 : 1;
    const end = point(lane, to);
    const arrival = type === "detour" ? .41 : .42;
    travel("cargo", null, lane, {
      seat, from: beginsOnRoad ? .5 : 0, to, origin: beginsOnRoad ? undefined : base(seat), arrival,
    });
    if (type === "delivery") {
      const count = after.players[seat].contracts - before.players[seat].contracts;
      pulse("reward", ["motionContract", { count }], shifted(end, -12, -37), seat, arrival + .01);
    } else {
      pulse("ring", null, end, seat, arrival, 1.75);
      pulse("waypoint", ["inTransit"], shifted(end, 0, -35), seat, arrival + .01);
    }
  } else if (type === "recruit") {
    const at = base(seat);
    const gain = after.players[seat].strength - before.players[seat].strength;
    pulse("ring", null, at, seat, .06, 2.1);
    pulse("reinforce", ["motionStrength", { count: gain }], at, seat, .09);
  } else if (type === "contest") {
    const lane = track(route);
    const middle = point(lane, .5);
    travel("challenger", ["motionAttack", { count: receipt.attack }], lane,
      { seat, to: .5, origin: base(seat), exit: shifted(middle, 0, -39), arrival: .39 });
    travel("challenger", ["motionDefense", { count: receipt.defense }], lane,
      { seat: receipt.defender, from: .86, to: .5, exit: shifted(middle, 0, 39), arrival: .39 });
    pulse("ring", null, middle, receipt.owner, .39, 2.5);
    pulse("owner", ["motionControl"], middle, receipt.owner, .42);
  } else if (type === "rolled") {
    const reveal = .52;
    layer.style.setProperty("--die-roll-time", `${duration * reveal}ms`);
    const tideLane = before.board ? after.crossings.find(({ open }) => !open).key : "ferry";
    const middle = point(track(tideLane), .5);
    const movement = Math.sign(tideLevel.indexOf(after.tide) - tideLevel.indexOf(before.tide));
    const origin = shifted(middle, 0, movement * 43);
    const end = shifted(middle, 0, -movement * 43);
    const wave = draw("wave", null);
    wave.style.setProperty("--motion-at", anchor(origin));
    wave.style.setProperty("--motion-to", anchor(end));
    const die = draw("die", null, before.active);
    // The water beside the crossings keeps the die clear of the route labels.
    die.style.setProperty("--motion-at", anchor({ x: x + width * .875, y: y + height * .34 }));
    die.append(makeTideDie(receipt.die));
    for (const lane of after.crossings) {
      if (lane.open === before.crossings.find((previous) => previous.key === lane.key).open) continue;
      pulse(lane.open ? "gate-open" : "gate-closed", [lane.open ? "motionGateOpen" : "motionGateClosed"],
        point(track(lane.key), .72), undefined, reveal);
    }
  }
}

export function createTurnPlayback(layer, motion, render, onSettled, translate) {
  const supported = typeof layer.getAnimations === "function" && CSS.supports("width", "1cqw");
  const queue = [];
  const captions = new Map();
  let current = null;
  let animations = [];

  function updateCaption(element, [key, values]) {
    element.textContent = translate(key, values);
  }

  function addCaption(element, label) {
    captions.set(element, label);
    updateCaption(element, label);
  }

  function clearEffects() {
    layer.replaceChildren();
    delete layer.dataset.event;
    captions.clear();
    animations = [];
  }

  function skip() {
    if (!current) return;
    current = null;
    queue.length = 0;
    for (const animation of animations) animation.cancel();
    clearEffects();
    onSettled();
  }

  function next(focus) {
    clearEffects();
    const step = queue.shift();
    current = step ?? null;
    if (!step) {
      onSettled();
      return;
    }

    layer.dataset.event = step.receipt.type;
    render(focus);
    try {
      animateTurn(layer, step, animations, addCaption);
      animations.push(...layer.getAnimations({ subtree: true }));
    } catch {
      // Broken decorative effects must never block the underlying board.
      skip();
      return;
    }
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (current === step) next(false);
    });
  }

  motion.addEventListener("change", skip);
  return {
    enqueue(step) { if (supported) queue.push(step); },
    start() {
      if (current || !queue.length) return false;
      next(true);
      return true;
    },
    current: () => current,
    refreshCaptions() { captions.forEach((label, element) => updateCaption(element, label)); },
    skip,
  };
}
