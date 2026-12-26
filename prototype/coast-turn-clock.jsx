import { createRoot } from 'react-dom/client';
import { Progress } from './components/ui/progress.jsx';
import { TURN_MS, turnKey } from './coast-turn.mjs';

// Only repaint this small root, never the map or a form, on a clock tick.
export function createTurnClock(t, onCountdown) {
  let root, timer, key = null, deadline = 0, lastSecond, duration = TURN_MS;
  const expired = () => key !== null && Date.now() >= deadline;

  function tick() {
    clearTimeout(timer);
    if (key === null) {
      root.render(null);
      return;
    }
    const remaining = Math.max(0, deadline - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    if (seconds > 0 && seconds <= 10 && seconds < lastSecond) {
      lastSecond = seconds;
      onCountdown(seconds);
    }
    const text = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    root.render(<>
      <Progress value={Math.min(100, seconds * 100 / (duration / 1000))}
        aria-label={t('Turn time remaining', 'Tiempo restante del turno')}
        aria-valuetext={text} />
      <span aria-hidden="true">{text}</span>
    </>);
    if (remaining) timer = setTimeout(tick, remaining % 1000 || Math.min(remaining, 1000));
  }

  function sync(state, remaining = duration) {
    const next = turnKey(state);
    const limit = Date.now() + remaining;
    // Repeated room snapshots can shorten a budget, never renew it.
    if (next === key && limit >= deadline) return;
    // Joining mid-countdown starts quietly; sound only subsequent seconds.
    if (next !== key) lastSecond = Math.ceil(remaining / 1000);
    key = next;
    deadline = limit;
    tick();
  }

  return {
    expired, sync,
    setDuration(seconds) { duration = seconds * 1000; },
    mount(element) { root = createRoot(element); tick(); },
    unmount() { clearTimeout(timer); root?.unmount(); },
  };
}
