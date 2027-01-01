'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
let zh=params.has('lang')?params.get('lang')==='zh':/^zh/i.test(navigator.language);
const L=(en,cn)=>zh?cn:en;
const pad=n=>String(n).padStart(2,'0'),letter=i=>'ABCDE'[i-1],cash=n=>n.toLocaleString('en-US');
const safe=s=>s.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const key=['site','warehouse','line'];
const palette=['#82d9b4','#8bbdf5','#c5b1f5','#ffd284','#ffa78b'];
let plan=Dispatch.preset(Math.max(0,key.indexOf(params.get('scene')))),focus='manual',pin=null,historyList=[];
const trigger=(cmd,text,cls='compact',extra='')=>'<button type="button" data-cmd="'+cmd+'" class="'+cls+'" '+extra+'>'+text+'</button>';
const mode=() => Dispatch.scenes[plan.scene];
const name=id=>plan.names?.[id-1]?letter(id)+' · '+safe(plan.names[id-1]):L(...mode().names[id-1]);
const fields=()=>[L('Staff','总人数'),L('Absent worker','请假人员'),L(...mode().trade),L(...mode().machine)+' '+L('delay (h)','延误（时）'),L('Transfer (h)','转场（时）')];
const time=t=>((t+8)>=24?'+'+Math.floor((t+8)/24)+'d ':'')+pad((t+8)%24)+':00';
const input=(key,label,min,max,value)=>'<label>'+label+'<input type="number" name="'+key+'" min="'+min+'" max="'+max+'" required value="'+value+'"></label>';
const sel=(key,label,options,value)=>'<label>'+label+'<select name="'+key+'">'+options.map((o,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+o+'</option>').join('')+'</select></label>';
function failure(e){
 if(e.message==='Cyclic task dependency')return L('Dependencies form a cycle. Remove one of the links.','前置工序形成循环，请解除其中一个关联。');
 return L('Check the input ranges, dependencies, skills and staffing.','请检查数值范围、前置工序、人员与工种数量。');
}
function say(msg){
 $('toast').textContent=msg;$('toast').className='show';
 setTimeout(()=>$('toast').className='',3400);
}
function commit(next){
 Dispatch.validate(next);
 historyList.push(plan);
 if(historyList.length>48)historyList.shift();
 plan=next;focus='manual';show();
}
function updateUrl(){
 if(!location.protocol.startsWith('http'))return;
 const p=new URLSearchParams();p.set('scene',key[plan.scene]);p.set('lang',zh?'zh':'en');
 history.replaceState(null,'','?'+p);
}
function controls(){
 const setup=fields(),{staff,sick,specialists,machineAt,travel}=plan;
 return '<form id="crew" class="crew">'+input('staff',setup[0],1,8,staff)+
 sel('sick',setup[1],[L('None','无人'),...Array.from({length:8},(_,i)=>'W'+(i+1))],sick)+
 input('specialists',setup[2],0,8,specialists)+input('machineAt',setup[3],0,48,machineAt)+input('travel',setup[4],0,3,travel)+
 '<button type="submit" class="primary">'+L('Recalculate','重新计算')+'</button></form>'+
 '<div class="pinbuttons">'+trigger('sick',L('W1 calls in sick','W1 请假'))+trigger('late',L(...mode().machine)+' +2h')+trigger('day',L('Delay D by a day','D 延误一天'))+
 trigger('rain',L('Rain for 4 h','降雨 4 小时'))+trigger('undo',L('Undo','撤销'),'compact',historyList.length?'':'disabled')+trigger('reset',L('Reset','重置'),'plain')+'</div>';
}
const table=(heads,rows)=>'<div class="matrix"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
function jobs(){
 const headers=[L('Priority','优先级'),L('Edit task','点击编辑任务'),L('Work','耗时'),L('People','人数'),L('Ready','最早'),L('Due','截止'),L('Requires','资源与限制'),L('Penalty / ','罚款 / ')+(plan.scene===0?L('day','天'):L('h','时'))];
 return table(headers,plan.order.map((id,i)=>{
  const j=plan.jobs[id-1],req=[j.trade?L(...mode().trade):'',j.tool?L(...mode().machine):'',j.after?L('After ','等待 ')+letter(j.after):'',j.zone?'Z'+j.zone:'',j.outside?L('Outdoor','露天'):''].filter(Boolean);
  return '<tr><td><div class="movejob">'+trigger('up-'+id,'↑','bare','aria-label="'+L('Move up ','上移 ')+letter(id)+'" '+(i?'':'disabled'))+
    trigger('down-'+id,'↓','bare','aria-label="'+L('Move down ','下移 ')+letter(id)+'" '+(i<4?'':'disabled'))+
    '</div></td><td>'+trigger('edit-'+id,name(id),'editTask')+'</td><td>'+j.work+' h</td><td>'+j.crew+'</td><td>'+time(j.ready)+'</td><td>'+time(j.due)+'</td><td>'+(req.join(' · ')||'—')+'</td><td>'+cash(j.cost)+'</td></tr>';
 }));
}
function gantt(run){
 const pct=t=>100*t/run.span+'%';
 const workers=Array.from({length:plan.staff+plan.hire},(_,i)=>i+1);
 const point=t=>'<i style="left:'+pct(t)+'"><span>'+time(t)+'</span></i>';
 const step=run.span<=14?1:Math.ceil(run.span/11);
 let marks='';for(let t=0;t<run.span;t+=step)if(run.span-t>=.72*step)marks+=point(t);
 const tracks=[...workers,0,...(plan.lease?[-1]:[])].map(w=>{
  let work=w===plan.sick&&w?'<div class="offline" style="inset:0"></div>':'';
  for(const r of run.rows){
   if(w>0?!r.people.includes(w):r.machine!==1-w)continue;
   if(w>0&&r.start>r.depart)work+='<div class="offline" style="left:'+pct(r.depart)+';width:'+pct(r.start-r.depart)+'"></div>';
   work+='<div class="block '+(r.late?'miss':'')+'" style="left:'+pct(r.start)+';width:'+pct(r.end-r.start)+';--tint:'+palette[r.id-1]+'" title="'+name(r.id)+' · '+time(r.start)+' – '+time(r.end)+'">'+letter(r.id)+'</div>';
  }
  if(w===0&&plan.machineAt)work+='<div class="offline" style="left:0;width:'+pct(Math.min(run.span,plan.machineAt))+'"></div>';
  return '<div class="track"><label>'+(w>0?'W'+w+(w<=plan.specialists||w>plan.staff?'*':''):'M'+(1-w))+'</label>'+work+'</div>';
 }).join('');
 return '<div class="viewport gantt"><div class="graph" style="--min:'+Math.max(490,Math.min(run.span*65,5000))+'px"><div class="grid">'+marks+point(run.span)+'</div>'+tracks+'</div></div><p class="small">'+
  L('W = worker, * = specialist, M = machine. Hatched time is reserved for travel or unavailable. A red edge indicates late completion.','W 为工人，* 为有专门技能的工人，M 为设备。斜纹表示转场或不可用，红边表示完工逾期。')+'</p>';
}
function comparison(result){
 if(result.blocked)return '<div class="notice warning">'+L('Cannot staff ','所需人数或工种不足，无法安排 ')+result.blocked.map(letter).join(' · ')+L('. Adjust availability or task requirements.','。调整到岗人数或任务条件。')+'</div>';
 const r=result[focus];
 return '<div class="options">'+['manual','edf','best'].map((id,i)=>{
   const z=result[id];
   return trigger('choose-'+id,'<b>'+[L('Your order','你的排序'),L('Earliest due','截止优先'),L('Best of 120','120 组中罚款最低')][i]+'</b><strong>'+cash(z.cost)+'</strong><span>'+z.onTime+'/5 '+L('on time','准时')+' · '+z.span+' h · '+Math.round(z.util*100)+'%</span><span>'+z.order.map(letter).join(' → ')+'</span>','option','aria-pressed="'+(focus===id)+'"');
 }).join('')+'</div><p>'+L('Compare simulated penalties, on-time count, elapsed hours and productive crew utilization. Select a result to inspect its plan.','依次是模拟罚款、准时项数、总时长和有效工时利用率。点击方案可查看排程。')+'</p>'+
 '<div class="pinbuttons">'+(focus!=='manual'?trigger('adopt',L('Use this priority order','应用这一排序'),'primary'):'')+
 trigger('pin',pin?L('Replace baseline','重新固定'):L('Pin baseline','固定当前结果'))+(pin?trigger('restore',L('Restore baseline','恢复固定结果')):'')+trigger('csv',L('Export result CSV','导出结果 CSV'))+'</div>'+
 (pin?'<div class="notice info">'+L('Current minus pinned · penalty ','当前减固定 · 罚款 ')+cash(r.cost-pin.run.cost)+' · '+L('duration ','时长 ')+(r.span-pin.run.span)+' h · '+L('on time ','准时项数 ')+(r.onTime-pin.run.onTime)+'</div>':'')+
 gantt(r)+table([L('Task','任务'),L('Crew','人员'),L('Start','开工'),L('Finish','完成'),L('Due','截止'),L('Late','逾期'),L('Penalty','罚款')],r.rows.map(row=>'<tr><td>'+name(row.id)+'</td><td>'+row.people.map(i=>'W'+i).join(' · ')+'</td><td>'+time(row.start)+'</td><td>'+time(row.end)+'</td><td>'+time(plan.jobs[row.id-1].due)+'</td><td class="'+(row.late?'bad':'good')+'">'+row.late+' h</td><td>'+cash(row.cost)+'</td></tr>'))+
 '<p class="good">'+L('Penalty + additional fees ','罚款与追加投入合计 ')+cash(r.cost)+' + '+cash(r.extra)+' = '+cash(r.totalCost)+'</p>'+
 '<p>'+L('Productive worker-hours ','有效工时 ')+r.work+L(' · transfer and setup ',' · 转场与准备 ')+r.transfer+L(' · elapsed ',' · 总时长 ')+r.span+' h</p>';
}
function show(){
 const scene=mode(),res=Dispatch.compare(plan);
 document.documentElement.lang=zh?'zh-Hans':'en';document.title='TimeLab · '+L('Resource lab','资源调度');
 const lang='?lang='+(zh?'zh':'en');
 $('nav').innerHTML='<a class="brand" href="index.html'+lang+'"><img src="mark.svg" width="34" height="34" alt="">TimeLab</a><div id="links"><a href="index.html'+lang+'">'+L('Simulator','模拟器')+'</a><a href="challenge.html'+lang+'">'+L('Solo','自我挑战')+'</a>'+trigger('lang',L('中文','EN'),'lang')+'</div>';
 $('lead').innerHTML='<div class="kicker">04 / RESOURCE LAB　·　08:00</div><h1>'+L('One crew. Five deadlines.','一班人，五个期限。')+'</h1><p>'+L('Choose a fictional shift, change the constraints and compare dispatch costs. This demonstration cannot authorize real operations.','选一个虚构班次，改变约束，对照排程代价。仅供模拟，不能作为现场安排或安全许可依据。')+'</p>';
 $('arena').innerHTML='<div class="pinbuttons lessons">'+Dispatch.scenes.map((v,i)=>trigger('scene-'+i,L(...v.title),i===plan.scene?'primary':'compact')).join('')+'</div>'+
 '<section class="sheet"><h2>'+L('Availability','资源何时到位')+'</h2>'+controls()+Decision.settings()+'<p class="small">'+L('Hours count from 08:00. Specialist seats go to W1, W2 and so on. Picking an absence removes that person for the whole shift.','工时从 08:00 起算。专门技能按 W1、W2 顺序分配。请假人员整个模拟班次不参与。')+'</p></section>'+
 '<section class="sheet"><div class="row"><h2>'+L('Dispatch priority','派工优先级')+'</h2>'+trigger('settings',L('Assumptions','规则说明'),'plain')+'</div>'+jobs()+
 '<p class="small">'+L('Arrows change priority. Click the task name to change duration, deadlines, dependencies, staffing, exclusion zones or penalties.','箭头调整优先级。点击任务名修改工时、期限、前置工序、人数、安全互斥区与罚款。')+'</p></section>'+
 '<section class="sheet" id="decisions"><div class="row"><h2>'+L('When does the cost change?','哪一小时开始多花钱？')+'</h2>'+trigger('report',L('Run what-ifs','试算明日决策'),'primary')+'</div><p>'+L('Test delays, an extra specialist, another machine, one-hour overruns and a rain window.','同时试算设备晚到、增员、租机、工序拖延与降雨的代价。')+'</p><div id="insights">'+Decision.render()+'</div></section>'+
 '<section class="sheet" id="dispatchResult"><h2>'+L('What changes?','哪套安排代价更小？')+'</h2>'+comparison(res)+'</section>'+
 '<div class="pinbuttons">'+trigger('save',L('Save scenario JSON','保存方案 JSON'))+trigger('import',L('Open saved scenario','导入方案'))+'<input type="file" accept=".json" id="inputFile" hidden></div><p class="note">'+L('Data stays on this page. Reloading resets it. Export a scenario before leaving. Use fictional or anonymized data only.','数据仅在本页内存中处理。刷新会重置，离开前可导出方案。请仅用虚构或脱敏数据。')+'</p>';
 Decision.bind();
 $('crew').onsubmit=e=>{
   e.preventDefault();const fd=new FormData(e.target),next={...plan};
   for(const k of ['staff','sick','specialists','machineAt','travel'])next[k]=+fd.get(k);
   try{commit(next)}catch(error){say(failure(error))}
 };
 $('inputFile').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   try{
    if(file.size>15000)throw Error();
    const data=JSON.parse(await file.text());Dispatch.validate(data);
    if(data.names&&(!Array.isArray(data.names)||data.names.length!==5||!data.names.every(n=>typeof n==='string'&&n.length<=36)))throw Error();
    const next=Dispatch.preset(data.scene);
    for(const k of ['order','staff','sick','specialists','machineAt','travel'])next[k]=data[k];
    for(const k of ['hire','lease','rainAt','rainHours','hirePrice','leasePrice'])next[k]=data[k]??next[k];
    next.jobs=data.jobs.map((v,i)=>({...Object.fromEntries(Dispatch.fields.map(key=>[key,v[key]])),outside:v.outside??next.jobs[i].outside}));
    if(data.names)next.names=data.names;
    if(next.scene!==plan.scene){historyList=[];pin=null;plan=next;focus='manual';show()}else commit(next);
    updateUrl();
   }catch{say(L('Invalid scenario file. Your current work is unchanged.','方案文件无效，已保留当前内容。'))}
 };
}

function edit(id){
 const job=plan.jobs[id-1],scene=mode(),box=$('box');
 const yn=[L('No','否'),L('Yes','是')];
 box.innerHTML='<form id="jobForm"><div class="row"><h2>'+name(id)+'</h2>'+trigger('close',L('Close','关闭'),'plain')+'</div>'+
 '<p>'+L('Enter whole hours from 08:00. A deadline of 4 means noon. Numbers above 16 continue into the next day.','用 08:00 起的整小时输入时间。截止 4 即中午 12:00，16 起表示次日。')+'</p>'+
 '<label>'+L('Optional task label','自定义名称（可选）')+'<input type="text" maxlength="36" name="label" value="'+safe(plan.names?.[id-1]||'')+'"></label>'+
 '<div class="numbers">'+input('work',L('Hours','耗时'),1,48,job.work)+input('crew',L('Workers','人数'),1,8,job.crew)+'</div>'+
 '<div class="numbers">'+input('ready',L('Ready','最早开始'),0,48,job.ready)+input('due',L('Due','截止'),1,96,job.due)+'</div>'+
 '<div class="numbers">'+sel('trade',L(...scene.trade),yn,job.trade)+sel('tool',L(...scene.machine),yn,job.tool)+'</div>'+
 '<div class="numbers">'+sel('after',L('Wait for','前置任务'),[L('None','无'),'A','B','C','D','E'],job.after)+sel('zone',L('Exclusion zone','互斥区'),[L('None','无'),'Z1','Z2'],job.zone)+'</div>'+
 sel('outside',L('Outdoor','露天作业'),yn,+job.outside)+input('cost',scene.unit===24?L('Penalty per started day','逾期每开始一天的罚款'):L('Penalty per hour','每小时延误罚款'),0,1000000,job.cost)+
 '<div role="alert" class="bad" id="fault"></div><button type="submit" class="primary">'+L('Recalculate','重新计算')+'</button></form>';
 $('jobForm').elements.after.options[id].disabled=true;
 $('jobForm').onsubmit=e=>{
   e.preventDefault();const fd=new FormData(e.target),jobs=plan.jobs.slice();
   jobs[id-1]={...Object.fromEntries(Dispatch.fields.map(k=>[k,+fd.get(k)])),outside:!!+fd.get('outside')};
   const names=plan.names?.slice()??Array(5).fill('');names[id-1]=fd.get('label').trim();
   try{commit({...plan,jobs,names});box.close()}catch(error){$('fault').textContent=failure(error)}
 };
 box.showModal();
}
function assumptions(){
 const box=$('box');
 box.innerHTML='<div class="row"><h2>'+L('Assumptions','模型边界')+'</h2>'+trigger('close',L('Close','关闭'),'plain')+'</div>'+
 [
 L('The simulation uses consecutive one-hour blocks from 08:00 with no breaks or shift handovers. All costs are fictional units. A late site task pays for each started 24-hour delay. Other scenarios charge by the hour.','从 08:00 起连续按整小时模拟，未模拟休息和轮班。金额为虚构成本单位。工地每逾期不足 24 小时按一天计，其他场景按小时计。'),
 L('A full crew works continuously until completion. A marked job needs at least one specialist. Each worker can serve only one job at a time. Each machine and each marked zone can admit only one simultaneous job.','任务需整班人连续完成。指定工种的任务至少配一名对应人员。工人、共享设备和同一编号的互斥区均不可重复占用。'),
 L('The whole crew reserves one transfer period if any member has worked before. Predecessors finish before departure. Equipment must be ready by the work start. Transfer hours occupy the crew but do not count as productive time.','只要一人曾执行其他任务，全组即预留一次转场时间。前置任务完成后才可出发，正式工作开始前设备必须到位。转场占用人手，不计入有效工时。'),
 L('Trade flags are simplified. This model does not validate licenses, permits, safety requirements, legal rest periods or contract terms.','工种标记经过简化。模型不核验资质、施工许可、安全条件、法定休息或合同条款。'),
 L('At each hour, the first feasible task in the priority list starts. Workers on their first assignment are tried first. Each priority order uses this same dispatch rule. All 120 orders are compared on penalty, on-time count, duration and transfer, in that order. The result is limited to those priority orders.','每小时按顺序遍历，能开工的任务立即派人，优先使用还未派过的人手。120 种排序使用同样的派工规则，依次比较罚款、准时项数、总时长和转场。结果只比较这些排序，无法证明全局最优。')
 ].map(x=>'<p>'+x+'</p>').join('');
 box.showModal();
}
function download(name,type,text){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),6000);
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-cmd]');if(!el||el.disabled)return;
 const [cmd,arg]=el.dataset.cmd.split('-'),id=+arg;
 if(Decision.act(cmd,id))return;
 switch(cmd){
  case 'rain':commit({...plan,rainHours:4});break;
  case 'lang':zh=!zh;show();updateUrl();break;
  case 'scene':if(id!==plan.scene){plan=Dispatch.preset(id);pin=null;historyList=[];focus='manual';show();updateUrl()}break;
  case 'reset':commit(Dispatch.preset(plan.scene));break;
  case 'undo':if(historyList.length){plan=historyList.pop();focus='manual';show()}break;
  case 'sick':commit({...plan,sick:1});break;
  case 'late':commit({...plan,machineAt:Math.min(plan.machineAt+2,48)});break;
  case 'day':{
    const jobs=plan.jobs.slice();jobs[3]={...jobs[3],ready:Math.min(48,jobs[3].ready+24)};
    commit({...plan,jobs});break;
  }
  case 'up':case 'down':{
    const order=plan.order.slice(),i=order.indexOf(id);order.splice(i,1);order.splice(i+(cmd==='up'?-1:1),0,id);
    commit({...plan,order});break;
  }
  case 'choose':focus=arg;show();break;
  case 'adopt':commit({...plan,order:Dispatch.compare(plan)[focus].order});break;
  case 'edit':edit(id);break;
  case 'close':$('box').close();break;
  case 'settings':assumptions();break;
  case 'pin':pin={plan,run:Dispatch.compare(plan)[focus],focus};show();break;
  case 'restore':if(pin){const saved=pin;commit(saved.plan);focus=saved.focus;show()}break;
  case 'save':download('timelab-'+key[plan.scene]+'.json','application/json',JSON.stringify(plan,null,2));break;
  case 'import':$('inputFile').click();break;
  case 'csv':{
    const run=Dispatch.compare(plan)[focus],rows=run.rows;
    // Label columns contain only fixed task and worker IDs to keep exported
    // values independent of any user-entered task name.
    const csv=['task,workers,depart_h,start_h,finish_h,due_h,late_h,penalty,machine,extra_once,total_once',...rows.map((r,i)=>[letter(r.id),r.people.map(i=>'W'+i).join(' '),r.depart,r.start,r.end,plan.jobs[r.id-1].due,r.late,r.cost,r.machine||'',i?'':run.extra,i?'':run.totalCost].join(','))];
    download('timelab-result.csv','text/csv',csv.join('\r\n')+'\r\n');break;
  }
 }
});
show();
