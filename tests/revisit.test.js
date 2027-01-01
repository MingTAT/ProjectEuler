'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Archive=require('../docs/archive.js');
const Scheduler=require('../docs/engine.js');
const Solo=require('../docs/solo.js');
const Targets=require('../docs/solutions.js');
const Puzzles=require('../docs/puzzles.js');
const Journal=require('../docs/journal.js');
const Dispatch=require('../docs/resources.js');

const first=[[1,2],[1,2],[3,4],[3,4],[5,6],[3,4]];
const best=[[1,2],[1,2],[5,6],[3,4],[3,4],[3,4]];
const record=()=>Journal.newEntry(Archive[15],{id:15,series:'archive',rule:'llf',day:'2027-01-01'});

test('archive schedules meet every deadline or have independently verified overload certificates',()=>{
  const impossible=[];
  for(const [id,r] of Object.entries(Archive)){
    const out=Puzzles.analyze(r),target=Targets[id];
    assert.equal(out.possible,!!target);
    if(target){
      assert.ok(Solo.audit(r,out.ticks).won);
      const win=Solo.audit(r,target.ticks);
      assert.ok(win.won);
      assert.equal(win.wait,target.wait);
      assert.equal(Puzzles.firstLoss(r,target.ticks),null);
      if(r.tasks.length<=7&&r.cpu<=4&&r.tasks.every(x=>x[1]<=4))assert.equal(Puzzles.optimize(r).wait,target.wait);
    }else{
      impossible.push(+id);
      const p=Puzzles.certificate(r,out.proof.ids);
      assert.ok(p.total>p.capacity);
      assert.equal(Puzzles.firstLoss(r,[]).at,null);
    }
  }
  assert.deepEqual(impossible,[22,24]);
});
test('case 15 has two distinct on-time answers. First difference ignores swaps between cores',()=>{
  const r=Archive[15];
  assert.equal(Solo.audit(r,first).wait,14);assert.equal(Solo.audit(r,best).wait,10);
  assert.equal(Targets[15].wait,10);assert.equal(Puzzles.difference(first,best),2);
  assert.equal(Puzzles.difference(best,best.map(row=>row.slice().reverse())),null);
  assert.equal(Puzzles.difference([[1,2]],[[1,2],[]]),1);
  assert.equal(Puzzles.difference(best,Scheduler.run(r.tasks,r.cpu,'edf').ticks),null);
  assert.ok(!r.LLF.ok);
  assert.ok(Scheduler.legacy(r,'LLF').finish.includes(null));
});
test('the first dead end precedes the first missed deadline and its prefix can be replayed',()=>{
  const r=Archive[15],wrong=[[1,2],[5,6],[3,4],[1,2]];
  const loss=Puzzles.firstLoss(r,wrong);
  assert.equal(loss.at,1);assert.deepEqual(loss.prefix,[[1,2]]);
  assert.ok(loss.proof.impossible);
  assert.ok(Solo.audit(r,loss.repair).won);
  const mistaken=[[5,6]];
  assert.equal(Solo.audit(r,mistaken).missed.length,0);
  assert.equal(Puzzles.firstLoss(r,mistaken).at,0);
});
test('minimum cores are sufficient and one fewer is ruled out for every original case',()=>{
  for(const r of Object.values(Archive)){
    const {cpu,ticks,proof}=Puzzles.minimum(r);
    assert.ok(Solo.audit({...r,cpu},ticks).won);
    if(cpu>1)assert.ok(Puzzles.certificate({...r,cpu:cpu-1},proof.ids).impossible);
  }
  assert.equal(Puzzles.minimum(Archive[8]).cpu,7);
  assert.equal(Puzzles.minimum(Archive[22]).cpu,7);
});
test('all selectable opponents can be beaten, and ties never win',()=>{
  for(const rule of Journal.rules){
    const levels=Puzzles.targets(Archive,Targets,Scheduler,rule);
    assert.ok(levels.length>0);
    for(const id of levels){
      const r=Archive[id],opponent=Scheduler.run(r.tasks,r.cpu,rule);
      assert.ok(Puzzles.beats(r,Solo.audit(r,Targets[id].ticks),opponent));
    }
  }
  assert.ok(!Puzzles.beats(Archive[15],Solo.audit(Archive[15],first),Scheduler.run(Archive[15].tasks,2,'llf')));
});
test('daily puzzles are deterministic, distinct and verified for 2027–2036 including leap days',()=>{
  assert.equal(Puzzles.dateKey(Date.parse('2026-12-31T16:00Z')),'2027-01-01');
  assert.equal(Puzzles.dateKey(Date.parse('2026-12-31T15:59Z')),'2026-12-31');
  assert.throws(()=>Puzzles.daily('2027-02-29'));
  const seen=new Set();
  for(let stamp=Date.UTC(2027,0,1);stamp<Date.UTC(2037,0,1);stamp+=86400000){
    const day=new Date(stamp).toISOString().slice(0,10);
    const r=Puzzles.daily(day),solution=Puzzles.optimize(r);
    assert.deepEqual(r,Puzzles.daily(day));
    assert.ok(!seen.has(Journal.key(r)));
    seen.add(Journal.key(r));assert.ok(solution.wait>0);
    assert.ok(Solo.audit(r,solution.ticks).won);
  }
  assert.equal(seen.size,3653);
});
test('shared challenges contain only validated numeric inputs and can have no solution',()=>{
  const raw={cpu:1,tasks:[[0,1,1],[0,1,1]],note:'private',ticks:[[1]]};
  const r=Puzzles.validate(raw);
  assert.deepEqual(Object.keys(r),['cpu','tasks']);
  assert.equal(Puzzles.optimize(r),null);
  assert.ok(Puzzles.certificate(r,[1,2]).impossible);
  assert.throws(()=>Puzzles.certificate(r,[1,1]));
  for(const patch of [{cpu:0},{tasks:[[1,2,2]]},{tasks:[[0,7,7]]},{tasks:Array(8).fill([0,1,1])}]){
    assert.throws(()=>Puzzles.validate({...raw,...patch}));
  }
});
test('attempt history keeps earlier answers, durations, plaintext notes and hints across export',()=>{
  const rows=[{...record(),outcome:'failed',ticks:[[5,6]],hints:2},
    {...record(),outcome:'won',ticks:first,note:'<script>pass</script>',format:2},
    {...record(),outcome:'won',ticks:best}];
  rows[0].stamp=100;rows[0].elapsed=9;
  assert.equal(Journal.clock(rows[0],125),34);
  const saved=Journal.read(Journal.serialize(rows));
  const summary=Journal.summarize(saved);
  assert.equal(saved[0].hints,2);assert.equal(saved[0].stamp,null);
  assert.equal(saved[1].note,rows[1].note);assert.equal(saved[1].format,2);
  assert.equal(summary.success,2);assert.equal(summary.best.wait,10);
  assert.equal(summary.first.uid,rows[0].uid);
  assert.equal(Journal.summarize([{series:'minimum',outcome:'proof'}]).success,null);
  assert.throws(()=>Journal.read(Journal.serialize([rows[1],rows[1]])));
  assert.throws(()=>Journal.check({...record(),ticks:[[1,1]]}));
  assert.throws(()=>Journal.check({...record(),outcome:'won',ticks:[[5,6]]}));
  assert.throws(()=>Journal.check({...record(),note:'x'.repeat(10001)}));
});
test('re-optimization exposes the 3 to 4 hour penalty jump and two different arrival thresholds',()=>{
  const p=Dispatch.preset();
  const result=Dispatch.thresholds(p);
  assert.equal(result.curve.length,49);
  assert.equal(result.curve[3].cost,5000);
  assert.equal(result.curve[4].cost,8000);
  assert.equal(result.lastCheap.h,3);
  assert.equal(result.cutoff.h,4);
  assert.equal(result.lastOK.h,5);
  assert.equal(result.now.start,3);
  assert.equal(Dispatch.compare(p).examined,120);
});
test('hire and rental use optimized counterfactuals and user-editable quotes',()=>{
  const site=Dispatch.preset(),line=Dispatch.preset(2);
  const base=Dispatch.investments(site),machine=Dispatch.investments(line);
  assert.equal(base.pick.mask,1);assert.equal(base.pick.gross,5000);
  assert.equal(base.pick.net,3800);assert.equal(base.offers[2].net,-2400);
  assert.equal(machine.pick.mask,2);assert.equal(machine.pick.net,750);
  assert.equal(Dispatch.investments({...site,hirePrice:5100}).pick.mask,0);
  assert.equal(Dispatch.investments({...line,leasePrice:3500}).pick.mask,0);
  const short=Dispatch.investments({...site,staff:2});
  assert.equal(short.pick.gross,undefined);
  assert.equal(short.pick.trial.hire,1);
  assert.throws(()=>Dispatch.validate({...site,rainHours:47}));
});
test('overrun propagation, changed priorities in the rain and job closure boundaries',()=>{
  const p=Dispatch.preset();
  const top=Dispatch.pressure(p)[0];
  assert.equal(top.id,2);assert.equal(top.slip,2);
  const f=Dispatch.forecast(p);
  assert.equal(f.saved,2000);
  assert.deepEqual(f.actions.filter(x=>x.start<x.original).map(a=>a.id),[3,1]);
  assert.equal(p.rainHours,0);
  for(const row of f.best.rows){
    if(p.jobs[row.id-1].outside)assert.ok(row.end<=f.wet.rainAt||row.start>=f.wet.rainAt+f.wet.rainHours);
  }
});
