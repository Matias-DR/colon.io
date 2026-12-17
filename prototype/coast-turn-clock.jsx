import { createRoot } from 'react-dom/client';
import { Progress } from './components/ui/progress.jsx';
import { TURN_MS, turnKey } from './coast-turn.mjs';

// Only repaint this small root, never the map or a form, on a clock tick.
export function createTurnClock(t, onExpire) {
  let root, timer, key = null, deadline = 0;
  const expired = () => key !== null && Date.now() >= deadline;

  function tick() {
    clearTimeout(timer);
    if (key === null) {
      root.render(null);
      return;
    }
    const remaining = Math.max(0, deadline - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    const text = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    root.render(<>
      <Progress value={seconds * 100 / (TURN_MS / 1000)}
        aria-label={t('Turn time remaining', 'Tiempo restante del turno')}
        aria-valuetext={text} />
      <span aria-hidden="true">{text}</span>
    </>);
    if (remaining || onExpire) {
      timer = setTimeout(() => {
        if (onExpire && expired()) onExpire();
        else tick();
      }, remaining % 1000 || Math.min(remaining, 1000));
    }
  }

  function sync(state, remaining = TURN_MS) {
    const next = turnKey(state);
    const limit = Date.now() + remaining;
    // Repeated room snapshots can shorten a budget, never renew it.
    if (next === key && limit >= deadline) return;
    key = next;
    deadline = limit;
    tick();
  }

  return {
    expired, sync,
    reset() { key = null; clearTimeout(timer); },
    mount(element) { root = createRoot(element); tick(); },
    unmount() { clearTimeout(timer); root?.unmount(); },
  };
}
