function stampAnimation(art, reducedMotion) {
  const data = structuredClone(art);
  if (!reducedMotion) return data;

  // Keep the compass in its final pose and animate only the ink opacity.
  const [seal] = data.layers;
  data.layers = [seal];
  for (const channel of ["p", "s", "r"]) {
    const final = seal.ks[channel].k.at(-1).s;
    seal.ks[channel] = { a: 0, k: channel === "r" ? final[0] : final };
  }
  seal.ks.o.k.at(-1).t = 30;
  return data;
}

export function createVictoryStamp(container, motion) {
  let current = null;

  function stop() {
    const previous = current;
    current = null;
    container.classList.remove("is-animated");
    previous?.player?.destroy();
  }

  async function play(attempt) {
    try {
      const [{ default: lottie }, { default: art }] = await Promise.all([
        import("lottie-web/build/player/lottie_light.js"),
        import("./victory-stamp.json"),
      ]);
      if (current !== attempt) return;
      const player = lottie.loadAnimation({
        container, renderer: "svg", autoplay: false, loop: false,
        animationData: stampAnimation(art, motion.matches),
      });
      attempt.player = player;
      const fallback = () => { if (current === attempt) stop(); };
      player.addEventListener("error", fallback);
      player.addEventListener("data_failed", fallback);
      player.addEventListener("DOMLoaded", () => {
        if (current !== attempt) return;
        container.classList.add("is-animated");
        player.setSpeed(.75);
        player.play();
      });
    } catch {
      // The static seal and the text result remain available without the player.
      if (current === attempt) stop();
    }
  }

  motion.addEventListener("change", () => { if (motion.matches) stop(); });
  return (visible) => {
    if (container.hidden === !visible) return;
    container.hidden = !visible;
    if (!visible) stop();
    else {
      current = {};
      void play(current);
    }
  };
}
