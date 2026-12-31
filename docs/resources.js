// A small, deterministic dispatch laboratory. No project data or network calls.
// Every minute number in this model is abstracted to a whole simulated hour.
const Dispatch=(()=>{
  'use strict';
  const scenes=[
    {title:['Construction','工程'],machine:['Mobile crane','吊鸡车'],trade:['Pipe crew','管工'],unit:24,
      names:[['A · Pipe installation','A 地盘 · 安装水管'],['B · Urgent repair','B 地盘 · 紧急维修'],['C · Backfill','C 地盘 · 回填'],['D · Lift','D 地盘 · 吊装'],['E · Inspection','E 地盘 · 检查']],
      data:[[4,4,3,0,1,0,0,1,5000],[2,3,2,0,1,0,0,0,8000],[3,9,2,0,0,0,0,1,2000],[2,7,3,0,0,1,5,2,6000],[1,2,1,0,0,0,0,2,18000]]},
    {title:['Warehouse','仓库'],machine:['Forklift','叉车'],trade:['Inventory specialist','库存专员'],unit:1,
      names:[['A · Unload','A · 卸货'],['B · Count inbound goods','B · 到货清点'],['C · Pick rush order','C · 急单拣货'],['D · Load truck','D · 装车'],['E · Replenish stock','E · 补货']],
      data:[[2,3,2,0,0,1,0,1,300],[1,5,1,0,1,0,1,0,150],[2,4,3,0,1,0,0,2,700],[2,7,2,0,0,1,3,1,1200],[2,4,2,0,0,1,0,2,1000]]},
    {title:['Production','生产线'],machine:['Press','压机'],trade:['Technician','技工'],unit:1,
      names:[['A · Set up fixture','A · 换夹具'],['B · Trial batch','B · 试产'],['C · Machine parts','C · 零件加工'],['D · Inspection','D · 质检'],['E · Pack prior order','E · 旧单包装']],
      data:[[1,2,2,0,1,1,0,1,250],[2,5,2,0,1,1,1,1,500],[4,6,3,0,1,1,0,2,3500],[1,7,1,0,1,0,2,0,500],[2,3,3,0,0,0,0,2,300]]}
  ];
  const fields=['work','due','crew','ready','trade','tool','after','zone','cost'];
  function preset(scene=0){
    const jobs=scenes[scene].data.map(values=>Object.fromEntries(fields.map((key,i)=>[key,values[i]])));
    return {scene,jobs,staff:5,sick:0,specialists:2,machineAt:0,travel:scene===0?1:0,order:[1,2,3,4,5]};
  }
  const bounded=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
  function validate(plan){
    const {scene,jobs,staff,sick,specialists,machineAt,travel,order}=plan;
    if(!bounded(scene,0,2)||!bounded(staff,1,8)||!bounded(sick,0,staff)||
       !bounded(specialists,0,staff)||!bounded(machineAt,0,48)||!bounded(travel,0,3)||
       !Array.isArray(jobs)||jobs.length!==5||!Array.isArray(order)||order.length!==5||
       !order.every(v=>bounded(v,1,5))||new Set(order).size!==5)throw new RangeError('Invalid scenario');
    for(const [i,job] of jobs.entries()){
      const {work,due,crew,ready,trade,tool,after,zone,cost}=job;
      if(!bounded(work,1,48)||!bounded(due,1,96)||!bounded(crew,1,8)||!bounded(ready,0,48)||
         !bounded(trade,0,1)||!bounded(tool,0,1)||!bounded(after,0,5)||after===i+1||!bounded(zone,0,2)||
         !bounded(cost,0,1000000))throw new RangeError('Invalid task');
    }
    for(let j=1;j<=5;j++){
      let k=j;const seen=new Set();
      while(k){if(seen.has(k))throw new RangeError('Cyclic task dependency');seen.add(k);k=jobs[k-1].after}
    }
  }
  const createStaff=({staff,sick,specialists})=>Array.from({length:staff},(_,i)=>({
    id:i+1,specialist:i<specialists,free:0
  })).filter(w=>w.id!==sick);
  function simulate(plan,order){
    const {jobs,travel,machineAt}=plan;
    const staff=createStaff(plan),zone=[0,0,0];
    const turns=new Map();
    let toolFree=machineAt,clock=0;
    // Event-based scheduling. Every worker stays with a non-preemptible job
    // through setup and completion. Reassignment includes one transfer.
    for(;turns.size<jobs.length;){
      for(const id of order){
        if(turns.has(id))continue;
        const task=jobs[id-1],predecessor=turns.get(task.after);
        if(task.ready>clock||task.after&&(!predecessor||predecessor.end>clock))continue;
        const available=staff.filter(w=>w.free<=clock);
        if(available.length<task.crew)continue;
        // Prefer a first assignment (no transfer), then conserve specialists.
        available.sort((a,b)=>Number(!!a.free)-Number(!!b.free)||Number(a.specialist)-Number(b.specialist)||a.id-b.id);
        const people=[];
        if(task.trade){
          const index=available.findIndex(w=>w.specialist);
          if(index===-1)continue;
          people.push(...available.splice(index,1));
        }
        people.push(...available.slice(0,task.crew-people.length));
        const start=clock+(people.some(w=>w.free)?travel:0);
        if(task.tool&&toolFree>start||task.zone&&zone[task.zone]>start)continue;
        const end=start+task.work,late=Math.max(0,end-task.due);
        if(task.tool)toolFree=end;
        if(task.zone)zone[task.zone]=end;
        for(const worker of people)worker.free=end;
        turns.set(id,{id,depart:clock,start,end,late,people:people.map(w=>w.id),
          cost:task.cost*Math.ceil(late/scenes[plan.scene].unit)});
      }
      if(turns.size===jobs.length)break;
      // Advance to the next hour. The maximum duration here is bounded by
      // 48 initial hours plus five 48-hour visits and four 3-hour transfers.
      if(++clock>303)throw new Error('Resource dispatch failed to converge');
    }
    const rows=Array.from(turns.values()),span=Math.max(...rows.map(r=>r.end));
    const work=rows.reduce((n,r)=>n+(r.end-r.start)*r.people.length,0);
    const transfer=rows.reduce((n,r)=>n+(r.start-r.depart)*r.people.length,0);
    return {rows,span,work,transfer,order:order.slice(),onTime:rows.filter(r=>!r.late).length,
      cost:rows.reduce((n,r)=>n+r.cost,0),util:work/(span*staff.length)};
  }
  function bestOf(a,b){
    return a.cost-b.cost||b.onTime-a.onTime||a.span-b.span||a.transfer-b.transfer;
  }
  function compare(p){
    validate(p);
    const staff=createStaff(p);
    const blocked=p.jobs.flatMap((j,i)=>j.crew>staff.length||j.trade&&!staff.some(w=>w.specialist)?[i+1]:[]);
    if(blocked.length)return {blocked};
    const manual=simulate(p,p.order);
    const edf=simulate(p,[1,2,3,4,5].sort((a,b)=>p.jobs[a-1].due-p.jobs[b-1].due||a-b));
    let best=manual,examined=0;
    function visit(prefix,ids){
      if(!ids.length){
        examined++;
        const candidate=simulate(p,prefix);
        if(bestOf(candidate,best)<0)best=candidate;
      }
      for(const id of ids)visit([...prefix,id],ids.filter(x=>x!==id));
    }
    visit([],[1,2,3,4,5]);
    return {manual,edf,best,examined};
  }
  return Object.freeze({preset,scenes,fields,validate,compare});
})();
if(typeof module!=='undefined')module.exports=Dispatch;
