'use strict';
// One row per case and policy. The stopwatch and counters restart for each row.
const { performance }=require('node:perf_hooks');
const archive=require('../docs/archive.js');
const Scheduler=require('../docs/engine.js');
function benchmark(iterations=10,clock=()=>performance.now()){
  if(!Number.isInteger(iterations)||iterations<1||iterations>1000)throw new RangeError('Use 1–1000 runs');
  const output=[];
  for(const [id,{tasks,cpu}] of Object.entries(archive)){
    for(const policy of ['fcfs','sjf','rr','edf','llf','custom',...Scheduler.extensions]){
      let run;
      const start=clock();
      for(let i=0;i<iterations;i++)run=Scheduler.run(tasks,cpu,policy);
      const ms=(clock()-start)/iterations;
      output.push({id,policy,onTime:run.onTime,miss:tasks.length-run.onTime,wait:run.wait,util:run.util,span:run.makespan,ms});
    }
  }
  return output;
}
if(require.main===module){
  const output=benchmark(Number(process.argv[2]??10));
  console.log(Object.keys(output[0]).join(','));
  for(const row of output)console.log(Object.values(row).join(','));
}
module.exports=benchmark;
