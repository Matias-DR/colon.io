const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createTideRollWindow, tideRollTime } = require("./tide-roll-window.mjs");

function clock() {
  let now = 300;
  const scheduled = [];
  const canceled = [];
  let rolls = 0;
  const window = createTideRollWindow(() => { rolls += 1; }, {
    now: () => now,
    schedule: (run, delay) => scheduled.push({ run, delay }) - 1,
    cancel: (id) => canceled.push(id),
  });
  return { window, scheduled, canceled, setTime: (time) => { now = time; }, rolls: () => rolls };
}

test("rerenders keep one deadline and a manual roll consumes its timeout", () => {
  const { window, scheduled, canceled, setTime, rolls } = clock();
  const offer = window.wait(1);
  assert.equal(offer.deadline, 300 + tideRollTime);
  setTime(500);
  assert.equal(window.wait(1), offer);
  assert.deepEqual(scheduled.map(({ delay }) => delay), [8000]);
  assert.equal(window.take(offer), true);
  assert.equal(window.take(offer), false);
  scheduled[0].run(); // Already queued by the browser when the click won.
  assert.equal(rolls(), 1);
  assert.deepEqual(canceled, [0]);
});

test("a canceled timeout cannot consume the same turn number in a new match", () => {
  const { window, scheduled, canceled, rolls } = clock();
  const old = window.wait(1);
  window.close();
  const current = window.wait(1);
  assert.notEqual(current, old);
  scheduled[0].run();
  assert.equal(window.take(old), false);
  assert.equal(rolls(), 0);
  scheduled[1].run();
  scheduled[1].run();
  assert.equal(window.take(current), false);
  assert.equal(rolls(), 1);
  assert.deepEqual(canceled, [0, 1]);
});
