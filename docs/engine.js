// Each row represents [t, t + 1). A task may migrate, but never runs on two cores at once.
const Scheduler = (() => {
  'use strict';

  const rules = typeof TimeLabRules !== 'undefined' ? TimeLabRules : require('./policies.js');
  const extensions = Object.keys(rules);
  for (const key of extensions) {
    const rule = rules[key];
    if (!/^[a-z][a-z0-9]{1,12}$/.test(key) || ['manual','edf','llf','fcfs','sjf','rr','custom'].includes(key) ||
        typeof rule.score !== 'function' || typeof rule.preempt !== 'boolean' ||
        !Array.isArray(rule.name) || rule.name.length !== 2 || rule.name.some(s=>typeof s !== 'string' || !s.length))
      throw new Error('Invalid or reserved policy key ' + key);
  }
  Object.freeze(extensions);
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

  function summarize(tasks, ticks, finish, paused = []) {
    let onTime = 0, totalWait = 0, work = 0;
    const complete = !finish.includes(null);
    finish.forEach((end, i) => {
      if (end === null) return;
      const [release, duration, deadline] = tasks[i];
      if (end <= deadline) onTime++;
      totalWait += end - release - duration - (paused[i] || 0);
      work += duration;
    });
    // With changing core counts, each row contributes its actual capacity.
    const slots = ticks.reduce((n, row) => n + row.length, 0);
    const wait = complete ? totalWait / (tasks.length || 1) : null;
    const util = complete ? work / (slots || 1) : null;
    return {ticks, finish, onTime, wait, util, makespan: ticks.length, work: tasks.map(r => r[1]), paused};
  }

  function run(tasks, cpu, policy, options = {}) {
    if (!['edf', 'llf', 'fcfs', 'sjf', 'rr', 'manual', 'custom', ...extensions].includes(policy)) {
      throw new RangeError('Unknown policy: ' + policy);
    }
    checkTasks(tasks);
    checkInt(cpu, 'CPU count', 1, 12);
    const weights = options.weights === undefined ? defaultWeights : options.weights;
    if (!validWeights(weights)) throw new RangeError('Expected three integer weights from 0 to 9');
    const quantum = options.quantum ?? 2;
    checkInt(quantum, 'quantum', 1);
    const changes = (options.changes ?? []).map(({at, cpu, order, extend}) => {
      checkInt(at, 'change time');
      if (cpu !== undefined) checkInt(cpu, 'CPU count', 1, 12);
      if (extend !== undefined) {
        if (!extend || typeof extend !== 'object') throw new RangeError('Invalid extra work');
        checkInt(extend.id, 'job to extend', 1, tasks.length);
        checkInt(extend.by, 'extra work', 1, 40);
        if (tasks[extend.id - 1][0] > at) throw new RangeError('Job has not arrived yet');
      }
      return {at, cpu, extend, rank: order === undefined ? undefined : ranks(order, tasks.length)};
    }).sort((a, b) => a.at - b.at);
    const lastExtension = changes.reduce((last,c)=>c.extend ? c.at : last,-1);
    const paused = tasks.map(() => 0);
    const rule = extensions.includes(policy) ? rules[policy] : null;
    let rank = ranks(options.order ?? [], tasks.length);
    const interrupt = policy === 'manual' ? options.preempt === true
      : (policy === 'edf' || policy === 'llf' || policy === 'custom' || rule?.preempt) && options.preempt !== false;
    const jobs = tasks.map(([release, duration, deadline], i) => ({
      id: i + 1, release, duration, deadline, left: duration, slice: 0, core: -1
    }));
    const finish = tasks.map(() => null);
    const ticks = [];
    const byArrival = (a, b) => a.release - b.release || a.id - b.id;
    const priority = (job, t) => {
      const waited = t - job.release - (job.duration - job.left) - paused[job.id - 1];
      if (rule) {
        const value = rule.score(Object.freeze({
          id: job.id, t, release: job.release, deadline: job.deadline, duration: job.duration,
          left: job.left, waited, slack: job.deadline - t - job.left, cores: cpu
        }));
        if (!Number.isFinite(value)) throw new RangeError('Non-finite score from ' + policy);
        return value;
      }
      switch (policy) {
        case 'manual': return rank.get(job.id) ?? tasks.length;
        case 'edf': return job.deadline;
        // Subtracting the same t from all laxities cannot change the order.
        case 'llf': return job.deadline - job.left;
        case 'custom': {
          const slack = job.deadline - t - job.left;
          return weights[0] * slack + weights[1] * job.left - weights[2] * waited;
        }
        case 'sjf': return job.duration;
        default: return 0;
      }
    };
    const rrQueue = [];
    let running = [], pending = tasks.length, changeIndex = 0;
    for (let t = 0; pending || t <= lastExtension; t++) {
      if (t >= 100000) throw new RangeError('Run exceeds 100000 ticks');
      const reopened = new Set();
      while (changes[changeIndex]?.at === t) {
        const event = changes[changeIndex++];
        cpu = event.cpu ?? cpu;
        // New information is invisible to every policy until the event. If
        // another policy finished early, the same job gets a follow-up visit.
        if (event.extend) {
          const index = event.extend.id - 1, job = jobs[index];
          if (finish[index] !== null) {
            paused[index] += t - finish[index];
            pending++;
            finish[index] = null;
            reopened.add(job);
            job.slice = 0;
          }
          job.left += event.extend.by;
          job.duration += event.extend.by;
        }
        rank = event.rank ?? rank;
      }
      const row = Array(cpu).fill(null);
      let selected;
      if (policy === 'rr') {
        // FIFO. Arrivals at a slice boundary queue before the expired slices.
        for (const job of jobs) if (job.release === t || reopened.has(job)) rrQueue.push(job);
        running.forEach((job, core) => {
          if (!job?.left || reopened.has(job)) return;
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
            if (core < cpu && job?.left && !reopened.has(job)) row[core] = job;
          });
        }
        const available = jobs.filter(job => job.left && job.release <= t && !row.includes(job));
        const scores = new Map(available.map(job => [job, priority(job,t)]));
        selected = available.sort((a, b) => scores.get(a) - scores.get(b) || byArrival(a, b))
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
    return summarize(jobs.map(j => [j.release, j.duration, j.deadline]), ticks, finish, paused);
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

  return Object.freeze({run, legacy, defaultWeights, validWeights, extensions, rules});
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Scheduler;
