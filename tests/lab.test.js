'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../docs/engine.js');
const A=require('../docs/archive.js');
const Solo=require('../docs/solo.js');
const D=require('../docs/resources.js');
const benchmark=require('../tools/benchmark.js');

test('every original input and all 123 archive runs have real transcript lines',()=>{
  const lines=require('node:fs').readFileSync(require('node:path').join(__dirname,'../docs/java-replay.txt'),'utf8').trim().split('\n');
  const names=new Set();
  assert.equal(lines.filter(line=>line.includes(' ALGO_')).length,123);
  for(const r of Object.values(A)){
    for(const policy of ['EDF','LLF','A']){
      const {line,ok}=r[policy];
      assert.equal(lines[line-1],r.file+' ALGO_'+policy+' '+ok);
      for(const name of [r.file,...(r.also||[])]){
        names.add(name);
        const start=lines.indexOf(name+' ALGO_'+policy+' '+ok);
        assert.ok(start>=0);
        assert.deepEqual(lines.slice(start+1,start+1+r.cpu),lines.slice(line,line+r.cpu));
      }
    }
  }
  assert.equal(names.size,41);
});

test('all policies learn about extra work only when it arrives',()=>{
  const {tasks,cpu}=A[15];
  const changes=[{at:1,extend:{id:1,by:3}},{at:2,cpu:1,extend:{id:1,by:1}}];
  for(const p of ['manual','rr','fcfs','sjf','edf','llf','custom',...S.extensions]){
    for(const preempt of [true,false]){
      const before=S.run(tasks,cpu,p,{preempt});
      const edited=S.run(tasks,cpu,p,{preempt,changes});
      assert.deepEqual(edited.ticks[0],before.ticks[0]);
      assert.equal(edited.work[0],6);
      assert.equal(edited.ticks.flat().filter(id=>id===1).length,6);
      assert.deepEqual(edited.ticks[1],S.run(tasks,cpu,p,{preempt,changes:changes.slice(0,1)}).ticks[1]);
      assert.ok(edited.ticks.slice(2).every(row=>row.length===1));
      assert.equal(tasks[0][1],2);
      const later=S.run([[0,1,5]],1,p,{preempt,changes:[{at:4,extend:{id:1,by:2}}]});
      assert.deepEqual(later.ticks.flat(),[1,0,0,0,1,1]);
      assert.equal(later.wait,0);assert.equal(later.util,0.5);
      assert.equal(later.onTime,0);
    }
  }
  for(const extend of [{id:1,by:0},{id:1,by:41},{id:3,by:1},{id:1,by:1}]){
    assert.throws(()=>S.run([[2,1,4]],1,'rr',{changes:[{at:1,extend}]}));
  }
});

test('example plug-in preempts on shorter work and honours the shared switch',()=>{
  const jobs=[[0,8,15],[2,1,12]];
  assert.ok(S.extensions.includes('srtf'));
  assert.deepEqual(S.run(jobs,1,'srtf').finish,[9,3]);
  assert.deepEqual(S.run(jobs,1,'srtf',{preempt:false}).finish,[8,9]);
});

test('benchmark resets counters and the stopwatch for each policy and workload',()=>{
  let tick=0;
  const results=benchmark(2,()=>tick++);
  assert.equal(results.length,24*(6+S.extensions.length));
  for(const r of results){
    assert.equal(r.ms,0.5);assert.equal(r.onTime+r.miss,A[r.id].tasks.length);
  }
  assert.throws(()=>benchmark(0));
});

test('all 24 challenges have a valid solution or an overload certificate',()=>{
  for(const [id,r] of Object.entries(A)){
    const answer=S.run(r.tasks,r.cpu,'llf');
    const manual=Solo.audit(r,answer.ticks.map(row=>row.filter(Boolean)));
    assert.equal(manual.onTime,answer.onTime);
    assert.equal(manual.wait,Math.round(answer.wait*r.tasks.length));
    if(+id===22||+id===24){
      assert.equal(manual.won,false);
      const proof=Solo.witness(r,0,2);
      assert.deepEqual([proof.total,proof.capacity],+id===22?[14,12]:[7,6]);
      assert.ok(proof.impossible);
    }else{
      assert.ok(manual.won);
      for(let b=1;b<=Math.max(...r.tasks.map(j=>j[2]));b++)
        for(let a=0;a<b;a++)assert.equal(Solo.witness(r,a,b).impossible,false);
    }
  }
  assert.throws(()=>Solo.audit(A[15],[[1,1]]));
  assert.throws(()=>Solo.audit(A[15],[[1,2,3]]));
  assert.throws(()=>Solo.audit(A[15],[[5],[5]]));
  assert.throws(()=>Solo.audit({cpu:1,tasks:[[1,1,1]]},[[1]]));
  assert.throws(()=>Solo.witness(A[15],2,2));
});

for(let scene=0;scene<3;scene++)test(D.scenes[scene].title[0]+' honours resources and dependencies for all three schedules',()=>{
  const p=D.preset(scene),initial=D.compare(p);
  assert.deepEqual([initial.manual.cost,initial.edf.cost,initial.best.cost],[[18000,11000,5000],[2000,0,0],[3500,3500,3150]][scene]);
  for(const plan of [p,{...p,sick:1,machineAt:11,travel:2},{...p,staff:8,specialists:1,travel:3}]){
    const {manual,edf,best,examined}=D.compare(plan);
    assert.equal(examined,120);assert.ok(best.cost<=Math.min(edf.cost,manual.cost));
    for(const run of [manual,edf,best]){
      const workers=new Set(),zones=new Set(),tool=new Set(),seen=new Set();
      const mark=(set,key)=>{assert.ok(!set.has(key));set.add(key)};
      let sum=0;assert.equal(run.rows.length,5);
      for(const r of run.rows){
        const j=plan.jobs[r.id-1];
        assert.ok(r.depart>=j.ready);
        if(j.after)assert.ok(r.depart>=run.rows.find(v=>v.id===j.after).end);
        if(j.tool)assert.ok(r.start>=plan.machineAt);
        assert.equal(r.people.length,j.crew);
        assert.ok(!r.people.includes(plan.sick));
        if(j.trade)assert.ok(r.people.some(w=>w<=plan.specialists));
        assert.equal(r.start-r.depart,r.people.some(w=>seen.has(w))?plan.travel:0);
        for(const w of r.people)seen.add(w);
        assert.equal(r.end-r.start,j.work);
        for(let t=r.depart;t<r.end;t++){
          for(const w of r.people)mark(workers,[w,t].join());
          if(t<r.start)continue;
          if(j.zone)mark(zones,[j.zone,t].join());
          if(j.tool)mark(tool,t);
        }
        sum+=j.cost*Math.ceil(Math.max(0,r.end-j.due)/D.scenes[scene].unit);
      }
      assert.equal(run.cost,sum);assert.ok(run.util>0&&run.util<=1);
    }
  }
});

test('short staffing, no active specialist, cyclic dependencies and invalid data are flagged',()=>{
  const p=D.preset();
  assert.deepEqual(D.compare({...p,staff:2}).blocked,[1,4]);
  assert.deepEqual(D.compare({...p,specialists:1,sick:1}).blocked,[1,2]);
  assert.throws(()=>D.compare({...p,order:[1,1,2,3,4]}));
  assert.throws(()=>D.compare({...p,staff:999}));
  p.jobs[4].after=4;
  assert.throws(()=>D.compare(p),/Cyclic/);
});
