'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');

// This harness exercises the actual UI callbacks without adding test dependencies.
function mount(){
  const map={},events={};
  const el=()=>({
    style:{},innerHTML:'',attrs:{},addEventListener(){},close(){},showModal(){},
    getBoundingClientRect(){return {left:10,right:20}},querySelector(){return el()},
    querySelectorAll(){return []},setAttribute(k,v){this.attrs[k]=v},
    scrollIntoView(){},focus(){},classList:{add(){}}
  });
  const ctx=vm.createContext({
    document:{documentElement:el(),addEventListener:(k,f)=>events[k]=f,getElementById:id=>map[id]??=el()},
    window:el(),location:{hash:'',search:'',protocol:'file:'},navigator:{language:'en'},
    FormData:class {constructor(o){this.data=o}get(k){return this.data[k]}has(k){return Object.hasOwn(this.data,k)}},
    URLSearchParams,clearInterval,clearTimeout,setTimeout:()=>{},matchMedia:()=>({matches:true})
  });
  const run=code=>vm.runInContext(code,ctx);
  for(const name of ['policies','engine','archive','app'])run(fs.readFileSync(path.join(__dirname,'../docs',name+'.js'),'utf8'));
  const click=action=>events.click({preventDefault(){},target:{closest:()=>({dataset:{action}})}});
  const submit=data=>map.form.onsubmit({preventDefault(){},target:data});
  return {run,map,click,submit};
}

test('capture the full plan mid-run, solve case 15 and restore without losing edits',()=>{
  const {run,map,click}=mount();
  run('seek(2)');
  click('pin');
  assert.equal(run('pin.wait'),14);
  assert.equal(run('pin.onTime'),4);
  click('solve');
  assert.equal(run('snapshot().onTime'),6);
  assert.equal(run('snapshot().wait'),10);
  assert.match(map.baseline.innerHTML,/On time \+2 · Total wait -4/);
  assert.equal(run('pairJobs(pin,snapshot())[4].diff'),-3);
  click('restore');
  assert.equal(run('snapshot().onTime'),4);
  click('undo');
  assert.equal(run('snapshot().onTime'),6);
  click('lang');
  assert.match(map.baseline.innerHTML,/准时 \+2 · 总等待 -4/);
  click('unpin');
  assert.equal(run('pin'),null);
});

test('compare stable identities when edits, deletion, insertion and undo renumber tasks',()=>{
  const {click,submit,map,run}=mount();
  click('pin'); click('delete-2');
  assert.match(map.baseline.innerHTML,/Removed/);
  assert.match(map.baseline.innerHTML,/T3 → T2/);
  click('edit-2');submit({arrival:1,work:2,due:2});
  assert.match(map.baseline.innerHTML,/Edited/);
  assert.equal(run('pairJobs(pin,snapshot())[2].diff'),null);
  click('add');submit({arrival:0,work:1,due:2});
  assert.match(map.baseline.innerHTML,/Added/);
  assert.equal(run('pairJobs(pin,snapshot()).length'),7);
  click('undo'); click('undo'); click('undo');
  assert.ok(run('pairJobs(pin,snapshot()).every(j=>j.diff===0)'));
});

test('cores, policy, timed events and links do not mutate the baseline',()=>{
  const {click,run,map}=mount();
  click('pin');
  run("seek(2);eventChange({cpu:1});render();changePolicy('rr')");
  assert.ok(run('snapshot().wait!==pin.wait'));
  assert.equal(run('JSON.parse(pin.plan).changes.length'),0);
  click('pin');click('case-1');
  assert.match(map.baseline.innerHTML,/Different cases/);
  click('restore');assert.equal(run('s.changes[0].cpu'),1);
  assert.equal(run('s.p'),'rr');
  const keys=run('Object.keys(s).sort().join(",")');
  assert.equal(keys,'changes,cpu,id,order,p,pre,q,tasks,w');
  run('location.hash="#run="+encodeURIComponent(JSON.stringify(s));loadHash();render()');
  assert.equal(run('pin'),null);
  assert.equal(run('runs.rr.ticks[2].length'),1);
});

test('weights survive pin, comparison, restore, share and old schedules without weights',()=>{
  const {click,run,submit,map}=mount();
  click('settings');
  submit({q:'2',pre:'on',slack:'1',left:'1',wait:'0'});
  assert.equal(run('s.p'),'custom');
  assert.ok(run('same(runs.custom,runs.edf)'));
  click('pin');
  click('settings');
  submit({q:'4',slack:0,left:0,wait:9});
  assert.match(map.baseline.innerHTML,/Custom 1\/1\/0/);
  assert.match(map.baseline.innerHTML,/Custom 0\/0\/9/);
  assert.equal(run('s.pre'),false);
  click('restore');
  assert.equal(run('s.pre'),true);
  assert.equal(run('s.w.join()'),'1,1,0');
  const reopen='location.hash="#run="+encodeURIComponent(JSON.stringify(s));loadHash();render()';
  run(reopen);
  assert.equal(run('s.w.join()'),'1,1,0');
  assert.equal(run('s.p'),'custom');
  run("s.p='rr';delete s.w;"+reopen);
  assert.equal(run('s.p'),'rr');
  assert.equal(run('s.w.join()'),'2,1,1');
  run('s.w=[-1,2,3];'+reopen);
  assert.equal(run('s.p'),'manual');
});

test('urgent arrival preserves the prefix, including when a core disappears, and can be shared and undone',()=>{
  const {click,run,submit}=mount();
  run('seek(2);const prefix=JSON.stringify(runs.manual.ticks.slice(0,2))');
  click('event');submit({when:2,count:1,first:-1});
  assert.ok(run('JSON.stringify(runs.manual.ticks.slice(0,2))===prefix'));
  assert.equal(run('s.tasks[6].join()'),'2,1,3');
  assert.equal(run('runs.manual.ticks[2].join()'),'7');
  assert.equal(run('pos'),2);
  click('undo');
  assert.equal(run('s.tasks.length'),6);
  assert.equal(run('s.changes.length'),0);
  run('seek(3);eventChange({order:[3,2,1,4,6,5]});render()');
  click('event');submit({when:2,count:0,first:-1});
  run('location.hash="#run="+encodeURIComponent(JSON.stringify(s));loadHash();render()');
  assert.equal(run('runs.manual.finish[6]'),3);
  assert.equal(run('at(3).order.join()'),'3,2,1,4,6,5,7');
});

test('24 cases × 8 policies × 2 languages render valid CPU dials, scores and comparisons',()=>{
  const {run,map,click}=mount();
  for(let i=1;i<=24;i++) {
    run('selectCase('+i+')');click('pin');
    for(const lang of [true,false]){
      run('zh='+lang);
      for(const policy of run('policies')){
        run('changePolicy("'+policy+'");seek(runs[s.p].makespan)');
        for(const id of ['dial','compare','plot','queue','archive','baseline']){
          assert.doesNotMatch(map[id].innerHTML,/NaN|undefined|Infinity/);
        }
        assert.equal(map['dial-hand'].attrs.transform,'rotate(360)');
        assert.ok(run('pairJobs(pin,snapshot()).every(j=>j.diff!==null)'));
      }
    }
  }
});

test('extra work travels with the correct job through URL, undo, delete and renumbering',()=>{
  const {click,submit,run}=mount();
  run('seek(1); const before=JSON.stringify(runs.manual.ticks[0])');
  click('event');submit({when:1,extend:2,extra:3,first:0,count:0});
  assert.equal(run('runs.manual.work[1]'),5);
  assert.equal(run('s.changes[0].extend.id'),2);
  assert.ok(run('JSON.stringify(runs.manual.ticks[0])===before'));
  run('location.hash="#run="+encodeURIComponent(JSON.stringify(s));loadHash();render()');
  assert.equal(run('runs.manual.work[1]'),5);
  click('delete-1');
  assert.equal(run('s.changes[0].extend.id'),1);
  assert.equal(run('runs.manual.work[0]'),5);
  click('delete-1');
  assert.equal(run('s.changes.length'),0);
  click('undo');click('undo');click('remove-0');
  assert.equal(run('runs.manual.work[1]'),2);
});
