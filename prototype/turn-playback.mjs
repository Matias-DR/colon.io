const durations = { delivery: 900, detour: 760, recruit: 650, contest: 1050, rolled: 650 };
const tideLevel = ["Low", "Middle", "High"];

function animateTurn(layer, { before, after, receipt }, animations) {
  const svg = layer.parentElement.querySelector("svg");
  const { x, y, width, height } = svg.viewBox.baseVal;
  const track = (key) => svg.querySelector("#track-" + key);
  const base = (seat) => {
    const circle = svg.querySelector("#base-" + seat);
    return { x: circle.cx.baseVal.value, y: circle.cy.baseVal.value };
  };
  const point = (path, progress) => path.getPointAtLength(path.getTotalLength() * progress);
  const sample = (path, from, to, count = 16) =>
    Array.from({ length: count + 1 }, (_, i) => point(path, from + (to - from) * i / count));
  const shifted = (at, dx, dy) => ({ x: at.x + dx, y: at.y + dy });
  const frame = (at, offset, opacity = 1, scale = 1) => ({
    offset, opacity,
    transform: `translate(${100 * (at.x - x) / width}cqw, ${100 * (at.y - y) / height}cqh) translate(-50%, -50%) scale(${scale})`,
  });

  function draw(kind, label, frames, seat) {
    const piece = document.createElement("span");
    piece.className = "motion-piece";
    piece.dataset.effect = kind;
    if (seat) piece.dataset.seat = seat;
    piece.textContent = label;
    layer.append(piece);
    animations.push(piece.animate(frames, { duration: durations[receipt.type], fill: "both" }));
  }

  function travel(kind, label, points, seat, arrival) {
    const frames = points.map((at, i) => frame(at, arrival * i / (points.length - 1)));
    frames.push(frame(points.at(-1), .9), frame(points.at(-1), 1, 0));
    draw(kind, label, frames, seat);
  }

  function pulse(kind, label, at, seat, start, scale = 1.14) {
    draw(kind, label, [frame(at, 0, 0), frame(at, start, 0, .72),
      frame(at, start + .13, 1), frame(at, .9, .84), frame(at, 1, 0, scale)], seat);
  }

  const { type, seat, route } = receipt;
  if (type === "delivery" || type === "detour") {
    const lane = track(route);
    const beginsOnRoad = route === "road" && type === "delivery";
    const points = sample(lane, beginsOnRoad ? .5 : 0, type === "detour" ? .5 : 1);
    if (!beginsOnRoad) {
      const start = base(seat);
      points.unshift(start, { x: (start.x + points[0].x) / 2, y: (start.y + points[0].y) / 2 });
    }
    const end = points.at(-1);
    travel("cargo", seat, points, seat, .77);
    if (type === "delivery") {
      const count = after.players[seat].contracts - before.players[seat].contracts;
      pulse("reward", "+" + count, shifted(end, 24, -17), seat, .72);
    } else {
      pulse("ring", "", end, seat, .67, 1.75);
    }
  } else if (type === "recruit") {
    const at = base(seat);
    const gain = after.players[seat].strength - before.players[seat].strength;
    pulse("ring", "", at, seat, .06, 2.1);
    pulse("reinforce", "+" + gain, shifted(at, 30, -13), seat, .15);
  } else if (type === "contest") {
    const lane = track(route);
    const middle = point(lane, .5);
    travel("challenger", `${seat} · ${receipt.attack}`,
      [base(seat), ...sample(lane, 0, .5, 9), shifted(middle, 0, -17)], seat, .63);
    travel("challenger", `${receipt.defender} · ${receipt.defense}`,
      [...sample(lane, .86, .5, 11), shifted(middle, 0, 17)], receipt.defender, .63);
    pulse("ring", "", middle, receipt.owner, .64, 2.5);
    pulse("owner", receipt.owner, shifted(middle, 50, 0), receipt.owner, .73);
  } else if (type === "rolled") {
    const middle = point(track("ferry"), .5);
    const movement = Math.sign(tideLevel.indexOf(after.tide) - tideLevel.indexOf(before.tide));
    const origin = shifted(middle, 0, movement * 43);
    const end = shifted(middle, 0, -movement * 43);
    draw("wave", "", [frame(origin, 0, 0, .84), frame(origin, .17, .8, .94),
      frame(end, .74, .92), frame(end, 1, 0, 1.1)]);
    pulse("die", String(receipt.die), shifted(middle, 77, -25), undefined, .12);
    for (const lane of after.crossings) {
      if (lane.open === before.crossings.find((previous) => previous.key === lane.key).open) continue;
      pulse(lane.open ? "gate-open" : "gate-closed", lane.open ? "+" : "×",
        point(track(lane.key), .72), undefined, .54);
    }
  }
}

export function createTurnPlayback(layer, render, onSettled) {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const supported = typeof layer.animate === "function" && CSS.supports("width", "1cqw");
  const queue = [];
  let current = null;
  let animations = [];

  function clearEffects() {
    layer.replaceChildren();
    delete layer.dataset.event;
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
      animateTurn(layer, step, animations);
    } catch {
      // Broken decorative effects must never block the underlying board.
      skip();
      return;
    }
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (current === step) next(false);
    });
  }

  preference.addEventListener("change", () => { if (preference.matches) skip(); });
  return {
    enqueue(step) { if (supported && !preference.matches) queue.push(step); },
    start() {
      if (current || !queue.length) return false;
      next(true);
      return true;
    },
    current: () => current,
    skip,
  };
}
