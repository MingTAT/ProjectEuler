// A candidate answer is a sequence of sets of job IDs, or an overload witness.
const Solo=(()=>{
  'use strict';
  function audit({tasks,cpu},ticks){
    const left=tasks.map(job=>job[1]),finish=left.map(()=>null);
    for(const [t,jobs] of ticks.entries()){
      if(!Array.isArray(jobs)||jobs.length>cpu||jobs.length!==new Set(jobs).size)throw new RangeError('Invalid occupied cores');
      for(const id of jobs){
        const i=id-1;
        if(!Number.isInteger(id)||!left[i]||tasks[i][0]>t)throw new RangeError('Job is unavailable');
        if(--left[i]===0)finish[i]=t+1;
      }
    }
    const missed=tasks.flatMap((job,i)=>(finish[i]===null?ticks.length>=job[2]:finish[i]>job[2])?[i+1]:[]);
    const late=finish.filter((f,i)=>f!==null&&f>tasks[i][2]).length;
    const done=finish.filter(x=>x!==null).length;
    const wait=done===tasks.length?finish.reduce((n,f,i)=>n+f-tasks[i][0]-tasks[i][1],0):null;
    const usage=done===tasks.length?tasks.reduce((n,j)=>n+j[1],0)/(ticks.length*cpu):null;
    return {left,finish,missed,done,onTime:done-late,wait,usage,won:done===tasks.length&&!missed.length};
  }
  function witness({tasks,cpu},a,b){
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<=a||b>Math.max(...tasks.map(j=>j[2])))throw new RangeError('Invalid interval');
    // A job cannot occupy more than one core per tick. Work that cannot fit
    // before or after this interval is required inside it.
    const need=tasks.map(([r,w,d])=>Math.max(0,w-Math.max(0,a-r)-Math.max(0,d-b)));
    const total=need.reduce((n,w)=>n+w,0),capacity=(b-a)*cpu;
    return {need,total,capacity,impossible:total>capacity};
  }
  return Object.freeze({audit,witness});
})();
if(typeof module!=='undefined')module.exports=Solo;
