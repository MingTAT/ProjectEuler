'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Scheduler = require('../docs/engine.js');
const archive = require('../docs/archive.js');

const policies = ['edf', 'llf', 'sjf', 'fcfs', 'manual', 'rr', 'custom', ...Scheduler.extensions];
const rows = Object.values(archive);

// Recompute accounting from occupied slots, independent of the engine's state.
function check(result, tasks, cpuAt, {partial = false, replay = false} = {}) {
  const counts = tasks.map(() => 0);
  const done = tasks.map(() => null);
  let slots = 0, busy = 0;
  result.ticks.forEach((row, t) => {
    assert.equal(row.length, cpuAt(t));
    slots += row.length;
    const active = row.filter(id => id !== 0);
    assert.equal(new Set(active).size, active.length, 'no task runs twice in one tick');
    // The archived Java solver can reserve cores for future arrivals.
    if (!replay) {
      const ready = tasks.filter(([release, duration], i) => release <= t && counts[i] < duration);
      assert.equal(active.length, Math.min(row.length, ready.length), 'no idle core with queued work');
    }
    for (const id of active) {
      const [release, duration] = tasks[id - 1];
      assert.ok(t >= release);
      assert.ok(++counts[id - 1] <= duration);
      if (counts[id - 1] === duration) done[id - 1] = t + 1;
      busy++;
    }
  });
  for (const [i, count] of counts.entries()) {
    if (partial && done[i] === null) assert.equal(count, 0);
    else assert.equal(count, tasks[i][1]);
  }
  assert.deepEqual(done, result.finish);
  assert.equal(result.onTime, done.filter((t, i) => t !== null && t <= tasks[i][2]).length);
  assert.equal(result.makespan, Math.max(0, ...done));
  if (partial) {
    assert.equal(result.wait, null);
    assert.equal(result.util, null);
  } else {
    const waits = done.map((end, i) => end - tasks[i][0] - tasks[i][1]);
    assert.equal(result.wait, waits.reduce((n, x) => n + x, 0) / (tasks.length || 1));
    assert.equal(result.util, busy / (slots || 1));
  }
}

test('all 72 distinct Java outcomes preserve the exact processor order and unassigned jobs', () => {
  assert.equal(rows.length, 24);
  const passed = {EDF: 0, LLF: 0, A: 0};
  for (const record of rows) {
    for (const policy of Object.keys(passed)) {
      const {lanes, ok} = record[policy];
      const replay = Scheduler.legacy(record, policy);
      check(replay, record.tasks, () => record.cpu, {partial: !ok, replay: true});
      assert.equal(replay.onTime === record.tasks.length, ok);
      assert.equal(replay.finish.includes(null), !ok);
      lanes.forEach((lane, core) => {
        const trace = replay.ticks.map(row => row[core]);
        assert.deepEqual(trace.filter((id, t) => id && id !== trace[t - 1]), lane);
      });
      if (ok) passed[policy]++;
    }
  }
  assert.deepEqual(passed, {EDF: 11, LLF: 14, A: 20});
});

test('every policy finishes every job on each archived input, even when late', () => {
  for (const policy of policies) {
    for (const {tasks, cpu} of rows) check(Scheduler.run(tasks, cpu, policy), tasks, () => cpu);
  }
});

test('custom scores reproduce LLF and EDF on all 24 inputs with either preemption setting', () => {
  for (const {tasks, cpu} of rows) {
    for (const preempt of [false, true]) {
      for (const [policy, weights] of [['llf', [1,0,0]], ['edf', [1,1,0]]]) {
        const custom = Scheduler.run(tasks, cpu, 'custom', {weights, preempt});
        assert.deepEqual(custom, Scheduler.run(tasks, cpu, policy, {preempt}));
      }
    }
  }
});

test('custom waiting priority counts only time spent waiting, including interruptions', () => {
  const tasks = [[0,3,9],[0,3,9]];
  const waited = {weights:[0,0,9]};
  assert.deepEqual(Scheduler.run(tasks, 1, 'custom', waited).ticks.flat(), [1,2,1,2,1,2]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'custom', {...waited,preempt:false}).ticks.flat(), [1,1,1,2,2,2]);
  const tie = Scheduler.run([[1,1,2],[0,2,5],[0,1,4]], 1, 'custom', {weights:[0,0,0]});
  assert.deepEqual(tie.ticks.flat(), [2,2,3,1]);
});

test('remaining time can preempt a longer job and respects the preemption toggle', () => {
  const tasks = [[0,4,9],[1,1,9]];
  const weights = [0,1,0];
  assert.deepEqual(Scheduler.run(tasks, 1, 'custom', {weights}).ticks.flat(), [1,2,1,1,1]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'custom', {weights,preempt:false}).ticks.flat(), [1,1,1,1,2]);
});

test('custom defaults are immutable, and only three integer weights from 0 to 9 are accepted', () => {
  assert.ok(Object.isFrozen(Scheduler.defaultWeights));
  assert.deepEqual(Scheduler.defaultWeights, [2,1,1]);
  assert.ok(Scheduler.validWeights([0,9,0]));
  const {tasks, cpu} = archive[15];
  assert.deepEqual(Scheduler.run(tasks, cpu, 'custom'), Scheduler.run(tasks, cpu, 'custom', {weights:[2,1,1]}));
  for (const weights of [null, 1, '211', {}, [], [1,1], [1,1,1,1], [2,,1], [-1,0,0],
    [1,10,2], [0,0,0.5], [false,1,1], [1,'2',3], [NaN,1,1], [1,Infinity,1]]) {
    assert.equal(Scheduler.validWeights(weights), false);
    assert.throws(() => Scheduler.run(tasks, cpu, 'custom', {weights}), RangeError);
  }
});

test('case 15: interrupt two jobs for a single tick and meet every deadline', () => {
  const record = archive[15];
  const {tasks, cpu} = record;
  assert.deepEqual(Scheduler.legacy(record, 'LLF').finish, [2, 2, 5, 5, null, null]);
  const llf = Scheduler.run(tasks, cpu, 'llf');
  assert.deepEqual(llf.ticks, [[1,2], [1,2], [3,4], [3,4], [5,6], [3,4]]);
  assert.deepEqual(llf.finish, [2, 2, 6, 6, 5, 5]);
  assert.equal(llf.onTime, 6);
  assert.equal(Scheduler.run(tasks, cpu, 'llf', {preempt: false}).onTime, 4);
  const changes = [{at: 4, order: [5,6]}];
  assert.deepEqual(Scheduler.run(tasks, cpu, 'manual', {preempt: true, changes}), llf);
  assert.equal(Scheduler.run(tasks, cpu, 'manual', {changes}).onTime, 4);
  assert.equal(Scheduler.run(tasks, cpu, 'manual', {order: [1,2,5,6,3,4]}).onTime, 6);
});

test('an urgent arrival can preempt EDF, but not FCFS or SJF', () => {
  const tasks = [[0,4,6], [1,1,2], [0,5,6]];
  assert.deepEqual(Scheduler.run(tasks, 1, 'edf').finish, [5,2,10]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'edf', {preempt:false}).finish, [4,5,10]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'fcfs').finish, [4,10,9]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'sjf').finish, [4,5,10]);
});

test('earlier arrival breaks a deadline tie, then smaller ID', () => {
  const tasks = [[1,1,5], [0,2,5], [0,1,5]];
  assert.deepEqual(Scheduler.run(tasks, 1, 'edf').finish, [4,2,3]);
});

test('RR queues new arrivals ahead of a just-expired slice', () => {
  const tasks = [[0,4,7], [2,1,3], [0,2,7]];
  assert.deepEqual(Scheduler.run(tasks, 1, 'rr').ticks.flat(), [1,1,3,3,2,1,1]);
  assert.deepEqual(Scheduler.run(tasks, 1, 'rr', {quantum:1}).ticks.flat(), [1,3,1,2,3,1,1]);
});

test('a core that remains busy keeps its job when a higher priority job arrives', () => {
  const tasks = [[0,1,2], [0,3,5], [1,2,6]];
  assert.deepEqual(Scheduler.run(tasks, 2, 'edf').ticks, [[1,2],[3,2],[3,2]]);
});

test('CPU changes are chronological, reversible and count toward actual capacity', () => {
  const tasks = [[0,3,3], [0,3,5], [1,1,3]];
  const changes = [{at:3, cpu:2}, {at:1, cpu:1}];
  const result = Scheduler.run(tasks, 2, 'fcfs', {changes});
  assert.deepEqual(result.ticks, [[1,2],[1],[1],[3,2],[0,2]]);
  assert.equal(result.util, 7/8);
  assert.equal(changes[0].at, 3);
  for (const policy of policies) {
    for (const {tasks} of rows) {
      check(Scheduler.run(tasks, 2, policy, {changes}), tasks, t => (t < 1 || t >= 3) ? 2 : 1);
    }
  }
});

test('idle time, equal deadlines, late work and empty workloads', () => {
  const tasks = [[3,2,5],[3,2,4]];
  for (const policy of policies) {
    const result = Scheduler.run(tasks, 2, policy);
    check(result, tasks, () => 2);
    assert.equal(result.wait, 0);
    assert.equal(result.onTime, 1);
    assert.equal(result.util, 0.4);
    check(Scheduler.run([], 1, policy), [], () => 1);
  }
});

test('invalid parameters fail before simulation', () => {
  const tasks = [[0,2,3]];
  for (const cpu of [0, 13, 1.5, NaN]) assert.throws(() => Scheduler.run(tasks, cpu, 'rr'), RangeError);
  for (const options of [{quantum:0}, {changes:[{at:1,cpu:0}]}, {order:[1,1]}, {order:[2]}]) {
    assert.throws(() => Scheduler.run(tasks, 1, 'rr', options), RangeError);
  }
  assert.throws(() => Scheduler.run([[0,0,1]], 1, 'edf'), RangeError);
  assert.throws(() => Scheduler.run(tasks, 1, 'unknown'), RangeError);
});
