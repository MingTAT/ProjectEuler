// Integer, preemptive scheduling. Decisions are SETS of jobs, independent of core numbering.
const Puzzles=(()=>{
  'use strict';
  const audit=(typeof Solo==='undefined'?require('./solo.js'):Solo).audit;
  const horizon=r=>Math.max(...r.tasks.map(j=>j[2]));
  const full=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const bounded=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;

  function validate(r){
    if(!r||!bounded(r.cpu,1,4)||!Array.isArray(r.tasks)||!bounded(r.tasks.length,1,7)||
       r.tasks.some(job=>!Array.isArray(job)||job.length!==3||
         !bounded(job[0],0,11)||!bounded(job[1],1,4)||!bounded(job[2],job[0]+job[1],12))){
      throw new RangeError('Invalid puzzle');
    }
    return {cpu:r.cpu,tasks:r.tasks.map(job=>job.slice())};
  }
  // A cut can use a non-contiguous set of time slots. For any subset of jobs,
  // each tick carries at most min(cpu, jobs in this subset eligible at t).
  function certificate(r,ids,left=r.tasks.map(j=>j[1]),from=0){
    if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.every(i=>bounded(i,1,r.tasks.length)))throw Error('Invalid subset');
    const total=ids.reduce((sum,id)=>sum+left[id-1],0);
    const limits=full(Math.max(0,horizon(r)-from),k=>Math.min(r.cpu,ids.filter(id=>{
      const [a,,b]=r.tasks[id-1];return left[id-1]>0&&a<=k+from&&k+from<b;
    }).length));
    const capacity=limits.reduce((a,b)=>a+b,0);
    return {ids,total,limits,capacity,impossible:total>capacity,from};
  }

  // Unit job→tick edges prohibit parallel execution of any one job. The residual
  // source side gives an independently checkable overload certificate on failure.
  function analyze(r,ticks=[]){
    const state=audit(r,ticks),from=ticks.length;
    if(state.missed.some(id=>state.finish[id-1]!==null))return {possible:false,missed:state.missed};
    const n=r.tasks.length,span=Math.max(0,horizon(r)-from),sink=1+n+span;
    const graph=full(sink+1,()=>[]),slots=full(span,()=>[]);
    function edge(u,v,cap){
      const a={to:v,cap},b={to:u,cap:0};
      a.back=b;b.back=a;graph[u].push(a);graph[v].push(b);return a;
    }
    let need=0;
    r.tasks.forEach(([release,,due],i)=>{
      if(!state.left[i])return;
      need+=state.left[i];edge(0,i+1,state.left[i]);
      for(let t=Math.max(from,release);t<due;t++){
        slots[t-from].push([i+1,edge(i+1,n+1+t-from,1)]);
      }
    });
    for(let k=0;k<span;k++)edge(1+n+k,sink,r.cpu);
    const parent=Array(sink+1);
    while(need>0){
      parent.fill(null);parent[0]=true;
      const q=[0];
      for(let k=0;k<q.length&&!parent[sink];k++){
        for(const e of graph[q[k]])if(e.cap&&!parent[e.to]){parent[e.to]=e;q.push(e.to)}
      }
      if(!parent[sink]){
        const ids=q.filter(i=>i>0&&i<=n).sort((a,b)=>a-b);
        const proof=certificate(r,ids,state.left,from);
        if(!proof.impossible)throw Error('Broken flow certificate');
        return {possible:false,proof};
      }
      for(let at=sink;at;){
        const e=parent[at];e.cap--;e.back.cap++;at=e.back.to;
      }
      need--;
    }
    const rest=slots.map(row=>row.filter(x=>!x[1].cap).map(x=>x[0]));
    while(rest.length&&!rest.at(-1).length)rest.pop();
    return {possible:true,ticks:ticks.concat(rest)};
  }

  function firstLoss(r,ticks){
    if(analyze(r,ticks).possible)return null;
    const initial=analyze(r);
    if(!initial.possible)return {at:null,proof:initial.proof};
    let good=0,bad=ticks.length;
    while(bad-good>1){
      const mid=(good+bad)>>1;
      if(analyze(r,ticks.slice(0,mid)).possible)good=mid;else bad=mid;
    }
    const prefix=ticks.slice(0,good);
    const proof=analyze(r,ticks.slice(0,bad)).proof;
    return {at:good,proof,prefix,repair:analyze(r,prefix).ticks};
  }
  function minimum(r){
    let lo=1,hi=r.tasks.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(analyze({...r,cpu:mid}).possible)hi=mid;else lo=mid+1;
    }
    const witness=analyze({...r,cpu:lo});
    if(!witness.possible)throw RangeError('A job exceeds its own window');
    return {cpu:lo,ticks:witness.ticks,proof:lo>1?analyze({...r,cpu:lo-1}).proof:null};
  }

  // Exact dynamic programming for bounded puzzles. Earlier execution never
  // hurts under these preemption rules. An optimal work-conserving plan exists
  // since a ready job's later execution can be moved to an otherwise empty slot.
  function optimize(input){
    const r=validate(input),tasks=r.tasks;
    const witness=analyze(r);
    if(!witness.possible)return null;
    const memo=new Map();
    function visit(t,left){
      if(!left.some(Boolean))return {wait:0,ticks:[]};
      const key=t+':'+left.join('');
      if(memo.has(key))return memo.get(key);
      const active=[],forced=[];
      for(let i=0;i<tasks.length;i++){
        if(!left[i]||tasks[i][0]>t)continue;
        const spare=tasks[i][2]-t-left[i];
        if(spare<0)return null;
        (spare?active:forced).push(i);
      }
      if(forced.length>r.cpu)return null;
      const size=Math.min(r.cpu,active.length+forced.length);
      const immediate=active.length+forced.length-size;
      let best=null;
      const choose=(start,jobs)=>{
        if(jobs.length===size){
          const next=left.slice();for(const i of jobs)next[i]--;
          const tail=visit(t+1,next);
          if(tail&&(!best||tail.wait+immediate<best.wait)){
            best={wait:immediate+tail.wait,ticks:[jobs.map(i=>i+1).sort((a,b)=>a-b),...tail.ticks]};
          }
          return;
        }
        for(let j=start;j<=active.length-(size-jobs.length);j++)choose(j+1,[...jobs,active[j]]);
      };
      choose(0,forced);
      memo.set(key,best);return best;
    }
    return visit(0,r.tasks.map(j=>j[1]));
  }
  const dateKey=(now=Date.now())=>new Date(now+8*3600000).toISOString().slice(0,10);
  function daily(day){
    const stamp=Date.parse(day+'T00:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==day)throw Error('Invalid date');
    let seed=(stamp/86400000)>>>0;
    const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
    for(let tries=0;tries<160;tries++){
      const cpu=1+rand(3);
      const tasks=full(4+rand(4),(_,i)=>{
        const a=i<cpu?0:rand(5),w=1+rand(3);
        return [a,w,a+w+rand(5)];
      });
      const r={cpu,tasks};
      if(!analyze(r).possible)continue;
      const best=optimize(r);
      if(best.wait>0&&audit(r,best.ticks).won)return r;
    }
    throw Error('No verified puzzle for this date');
  }
  function beats(r,trial,opponent){
    return trial.won&&(opponent.onTime<r.tasks.length||trial.wait<Math.round(opponent.wait*r.tasks.length));
  }
  function targets(archive,opt,scheduler,rule){
    return Object.keys(archive).map(Number).filter(i=>{
      if(!opt[i])return false;
      const r=archive[i],run=scheduler.run(r.tasks,r.cpu,rule);
      return beats(r,{won:true,wait:opt[i].wait},run);
    });
  }
  const jobs=row=>row?.filter(Boolean).sort((a,b)=>a-b).join(',')??'';
  function difference(a,b){
    for(let t=0;t<Math.max(a.length,b.length);t++)
      if((t<a.length)!==(t<b.length)||jobs(a[t])!==jobs(b[t]))return t;
    return null;
  }
  return Object.freeze({validate,analyze,firstLoss,minimum,certificate,optimize,dateKey,daily,beats,targets,difference});
})();
if(typeof module!=='undefined')module.exports=Puzzles;
