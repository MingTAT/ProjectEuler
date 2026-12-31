// Each row represents [t, t + 1). A task may migrate, but never runs on two cores at once.
const Scheduler = (() => {
  'use strict';

  const defaultWeights = Object.freeze([2, 1, 1]);
  function validWeights(w) {
    return Array.isArray(w) && w.length === 3 &&
      [0, 1, 2].every(i => Number.isInteger(w[i]) && w[i] >= 0 && w[i] <= 9);
  }

  function checkInt(value, name, min = 0, max = Number.MAX_SAFE_INTEGER) {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new RangeError('Invalid ' + name + ': ' + value);
    }
  }

  function checkTasks(tasks) {
    for (const [release, duration, deadline] of tasks) {
      checkInt(release, 'release');
      checkInt(duration, 'duration', 1);
      checkInt(deadline, 'deadline');
    }
  }

  function ranks(order, count) {
    const rank = new Map();
    for (const id of order) {
      checkInt(id, 'task ID', 1, count);
      if (rank.has(id)) throw new RangeError('Repeated task ID: ' + id);
      rank.set(id, rank.size);
    }
    return rank;
  }

  function summarize(tasks, ticks, finish) {
    let onTime = 0, totalWait = 0, work = 0;
    const complete = !finish.includes(null);
    finish.forEach((end, i) => {
      if (end === null) return;
      const [release, duration, deadline] = tasks[i];
      if (end <= deadline) onTime++;
      totalWait += end - release - duration;
      work += duration;
    });
    // With changing core counts, each row contributes its actual capacity.
    const slots = ticks.reduce((n, row) => n + row.length, 0);
    const wait = complete ? totalWait / (tasks.length || 1) : null;
    const util = complete ? work / (slots || 1) : null;
    return {ticks, finish, onTime, wait, util, makespan: ticks.length};
  }

  function run(tasks, cpu, policy, options = {}) {
    if (!['edf', 'llf', 'fcfs', 'sjf', 'rr', 'manual', 'custom'].includes(policy)) {
      throw new RangeError('Unknown policy: ' + policy);
    }
    checkTasks(tasks);
    checkInt(cpu, 'CPU count', 1, 12);
    const weights = options.weights === undefined ? defaultWeights : options.weights;
    if (!validWeights(weights)) throw new RangeError('Expected three integer weights from 0 to 9');
    const quantum = options.quantum ?? 2;
    checkInt(quantum, 'quantum', 1);
    const changes = (options.changes ?? []).map(({at, cpu, order}) => {
      checkInt(at, 'change time');
      if (cpu !== undefined) checkInt(cpu, 'CPU count', 1, 12);
      return {at, cpu, rank: order === undefined ? undefined : ranks(order, tasks.length)};
    }).sort((a, b) => a.at - b.at);
    let rank = ranks(options.order ?? [], tasks.length);
    const interrupt = policy === 'manual' ? options.preempt === true
      : (policy === 'edf' || policy === 'llf' || policy === 'custom') && options.preempt !== false;
    const jobs = tasks.map(([release, duration, deadline], i) => ({
      id: i + 1, release, duration, deadline, left: duration, slice: 0, core: -1
    }));
    const finish = tasks.map(() => null);
    const ticks = [];
    const byArrival = (a, b) => a.release - b.release || a.id - b.id;
    const priority = (job, t) => {
      switch (policy) {
        case 'manual': return rank.get(job.id) ?? tasks.length;
        case 'edf': return job.deadline;
        // Subtracting the same t from all laxities cannot change the order.
        case 'llf': return job.deadline - job.left;
        case 'custom': {
          const slack = job.deadline - t - job.left;
          const waited = t - job.release - (job.duration - job.left);
          return weights[0] * slack + weights[1] * job.left - weights[2] * waited;
        }
        case 'sjf': return job.duration;
        default: return 0;
      }
    };
    const rrQueue = [];
    let running = [], pending = tasks.length, changeIndex = 0;
    for (let t = 0; pending; t++) {
      if (t >= 100000) throw new RangeError('Run exceeds 100000 ticks');
      while (changes[changeIndex]?.at === t) {
        const event = changes[changeIndex++];
        cpu = event.cpu ?? cpu;
        rank = event.rank ?? rank;
      }
      const row = Array(cpu).fill(null);
      let selected;
      if (policy === 'rr') {
        // FIFO. Arrivals at a slice boundary queue before the expired slices.
        for (const job of jobs) if (job.release === t) rrQueue.push(job);
        running.forEach((job, core) => {
          if (!job?.left) return;
          if (core < cpu && job.slice < quantum) row[core] = job;
          else {
            job.slice = 0;
            rrQueue.push(job);
          }
        });
        selected = rrQueue.splice(0, row.filter(job => !job).length);
      } else {
        if (!interrupt) {
          running.forEach((job, core) => {
            if (core < cpu && job?.left) row[core] = job;
          });
        }
        selected = jobs.filter(job => job.left && job.release <= t && !row.includes(job))
          .sort((a, b) => priority(a, t) - priority(b, t) || byArrival(a, b))
          .slice(0, row.filter(job => !job).length);
      }
      // Choose *which* jobs run before considering core affinity. Keep continuing
      // jobs in place, then favor the last core of a resuming job if available.
      for (const job of selected) {
        if (job.core < cpu && running[job.core] === job) row[job.core] = job;
      }
      for (const job of selected) {
        if (job.core >= 0 && job.core < cpu && !row[job.core]) row[job.core] = job;
      }
      for (const job of selected) {
        if (!row.includes(job)) row[row.indexOf(null)] = job;
      }
      row.forEach((job, core) => {
        if (!job) return;
        job.core = core;
        job.slice++;
        if (--job.left === 0) {
          finish[job.id - 1] = t + 1;
          pending--;
        }
      });
      ticks.push(row.map(job => job?.id ?? 0));
      running = row;
    }
    return summarize(tasks, ticks, finish);
  }

  // Replay the captured Java lane order. The Java solver stops at the first
  // rejection, so omitted jobs have no finish time, even if they would fit later.
  function legacy(record, policy) {
    if (!['EDF', 'LLF', 'A'].includes(policy)) throw new RangeError('Unknown legacy policy');
    const {tasks, cpu} = record;
    checkTasks(tasks);
    checkInt(cpu, 'CPU count', 1, 12);
    const ticks = [], finish = tasks.map(() => null);
    record[policy].lanes.forEach((lane, core) => {
      let t = 0;
      for (const id of lane) {
        const [release, duration] = tasks[id - 1];
        t = Math.max(t, release);
        const end = t + duration;
        while (ticks.length < end) ticks.push(Array(cpu).fill(0));
        while (t < end) ticks[t++][core] = id;
        finish[id - 1] = end;
      }
    });
    return summarize(tasks, ticks, finish);
  }

  return Object.freeze({run, legacy, defaultWeights, validWeights});
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Scheduler;
