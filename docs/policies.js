// Add a trusted, deterministic priority rule here. The lowest score runs first.
// Load this file before engine.js in a browser. Node loads it automatically.
const TimeLabRules = Object.freeze({
  srtf: Object.freeze({
    name: ['Shortest remaining time','最短剩余时间'],
    preempt: true,
    score: job => job.left
  })
});
if (typeof module !== 'undefined' && module.exports) module.exports = TimeLabRules;

