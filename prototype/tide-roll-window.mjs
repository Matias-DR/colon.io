export const tideRollTime = 8000;

export function createTideRollWindow(roll, {
  now = () => performance.now(),
  schedule = (run, delay) => setTimeout(run, delay),
  cancel = (timer) => clearTimeout(timer),
} = {}) {
  let current = null;

  function close() {
    const previous = current;
    current = null;
    if (previous) cancel(previous.timer);
  }

  function take(ticket) {
    if (!current || current.ticket !== ticket) return false;
    close();
    roll();
    return true;
  }

  function wait(turn) {
    if (current?.ticket.turn === turn) return current.ticket;
    close();
    const ticket = { turn, deadline: now() + tideRollTime };
    // A callback that was already queued still needs its original ticket.
    current = { ticket, timer: schedule(() => take(ticket), tideRollTime) };
    return ticket;
  }

  return { wait, take, close };
}
