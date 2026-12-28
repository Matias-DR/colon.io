import test from 'node:test';
import assert from 'node:assert/strict';
import { runMatch, runSeries, parseArgs, validateState } from '../scripts/coast-balance.mjs';
import { createMatch } from './coast-rules.mjs';

test('CLI rejects missing, unknown and invalid arguments', () => {
  assert.deepEqual(parseArgs(['--seeds', '2', '--start', '9']), { seeds: 2, start: 9 });
  for (const args of [['--seeds'], ['--seeds', '0'], ['--start', '-1'], ['--oops', '1'], ['--seeds', '1.5']]) {
    assert.throws(() => parseArgs(args));
  }
});

test('replays are deterministic and complete for both modes', () => {
  for (const mode of ['classic', 'conquest']) {
    const options = { seed: 11, mode, policies: ['mixed', 'trading'] };
    const first = runMatch(options);
    assert.deepEqual(first, runMatch(options));
    assert.equal(first.status, 'finished', JSON.stringify(first));
    assert.ok(first.winner === 0 || first.winner === 1);
    assert.ok(first.actions > 0);
    assert.equal(first.failures.length, 0);
    assert.ok(first.fingerprint);
  }
});

test('rotations cover every policy in every seat and keep every result', () => {
  const report = runSeries({ seeds: 1, start: 0, modes: ['classic'], players: [2, 3, 4] });
  assert.equal(report.results.length, 12 + 12 + 4);
  for (const result of report.results) assert.equal(result.status, 'finished');
  assert.equal(report.failures.length, 0);
  assert.equal(report.summary.reduce((n, row) => n + row.games, 0), 12 * 2 + 12 * 3 + 4 * 4);
});

test('invariants reject corrupt resources rather than silently passing', () => {
  const state = { players: [{ resources: { wood: -1 } }], bank: {} };
  assert.throws(() => validateState(state), /resource/i);
});

test('classic replay matches the pre-Conquest rules baseline', () => {
  const result = runMatch({ seed: 11, mode: 'classic', policies: ['mixed', 'trading'] });
  // Captured with the same policies against the original Classic engine.
  assert.equal(result.fingerprint, '0b083b49633ff0ba7395380a10fdb3b60072903047e3c1b703f4c605edec1a24');
});

test('the harness reports rejected actions and never treats a missing mode as a pass', () => {
  const options = { seed: 0, mode: 'classic', policies: ['military', 'mixed'] };
  const broken = runMatch({ ...options, create: (...args) => ({
    ...createMatch(...args), act: () => false,
  }) });
  assert.equal(broken.status, 'failed');
  assert.match(broken.failures[0].message, /Rejected legal action/);
  assert.throws(() => runMatch({ ...options, mode: 'conquest',
    create: (board, opts) => createMatch(board, { ...opts, settings: { mode: 'classic' } }),
  }), /Conquest rules unavailable/);
});

test('conquest exercises real orders and combat', () => {
  const result = runMatch({ seed: 0, mode: 'conquest', policies: ['military', 'mixed'] });
  assert.equal(result.status, 'finished');
  assert.ok(result.metrics.orders > 0);
  assert.ok(result.metrics.attacks > 0);
  assert.ok(result.metrics.battleWins <= result.metrics.attacks);
  assert.ok([0,1].includes(result.metrics.firstBattleLoser));
});

test('balance signals distinguish tactical and seating outliers from insufficient evidence', async () => {
  const { balanceSignals } = await import('../scripts/coast-balance.mjs');
  const rows = Array.from({length:100}, (_,i) => ({
    mode:'conquest', status:'finished', winner:0, metrics:{firstBattleLoser:i%2},
    policies:i%5===0 ? ['mixed','military'] : ['military','mixed'],
  }));
  const [signal] = balanceSignals(rows);
  assert.equal(signal.comebackWins,50);
  assert.equal(signal.firstSeatWins,100);
  assert.equal(signal.flags.includes('first-seat'),true);
  assert.equal(signal.flags.includes('strategy:military'),true);
  assert.deepEqual(balanceSignals(rows.slice(0,3))[0].flags,['small-sample']);
});

test('bots can use the bank to finish on brick-starved classic islands', () => {
  for (const [seed, policies] of [[2,['mixed','trading']], [2,['trading','mixed']], [16,['military','economy']]]) {
    const game = runMatch({ seed, mode:'classic', policies });
    assert.equal(game.status, 'finished', JSON.stringify({seed, policies, turns:game.turns}));
  }
});
