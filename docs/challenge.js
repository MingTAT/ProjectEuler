'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
let zh=params.has('lang')?params.get('lang')==='zh':/^zh/i.test(navigator.language);
const L=(en,cn)=>zh?cn:en;
const pad=n=>String(n).padStart(2,'0');
let id=Object.hasOwn(Archive,params.get('case'))?+params.get('case'):15;
let ticks=[],selected=new Set(),proof=null,lesson=0,answer=null;
const key='timelab.v2.solo.progress';
let record={},saved=true;
try{
  const data=JSON.parse(localStorage.getItem(key)||'{}');
  for(const i of Object.keys(Archive))if(data?.[i]===true||Number.isInteger(data?.[i])&&data[i]>=0)record[i]=data[i];
}catch{saved=false}
function mark(result){
  if(!Object.hasOwn(record,id)||result!==true&&result<record[id])record[id]=result;
  try{localStorage.setItem(key,JSON.stringify(record))}catch{saved=false}
}
const trigger=(cmd,text,cls='',attr='')=>'<button data-cmd="'+cmd+'" class="'+cls+'" '+attr+'>'+text+'</button>';
const link=target=>target+'?lang='+(zh?'zh':'en');
function show(){
  const learn=location.hash==='#learn';
  const title=learn?L('Which job runs next?','下一拍轮到谁？'):L('Plan it or prove it.','排出来，或证明无解。');
  document.documentElement.lang=zh?'zh-Hans':'en';document.title='TimeLab · '+title;
  $('nav').innerHTML='<a class="brand" href="'+link('./')+'"><img src="mark.svg" width="34" height="34" alt="">TimeLab</a><div id="links"><a href="'+link('./')+'">'+L('Simulator','模拟器')+'</a><a href="'+(learn?'#play':'#learn')+'">'+(learn?L('Solo','自我挑战'):L('Lessons','课堂'))+'</a>'+trigger('lang',L('中文','EN'),'lang')+'</div>';
  $('lead').innerHTML='<div class="kicker">'+(learn?'02 / LEARN':'01 / SOLO')+' &nbsp; · &nbsp; PROJECTEULER　2016 — 2026</div><h1>'+title+'</h1><p>'+(learn?L('Predict the next decision before seeing the schedule. Each question runs the same engine as the live simulator.','先做选择，再看程序如何调度。每一题都使用模拟器的真实算法。'):L('Solve the original scheduling cases one tick at a time. If every possible plan must fail, show an interval where the required work exceeds capacity.','用当年的调度数据，自己逐拍分配任务。如果任何方案都不可能准时，找出一个工作量超过容量的时间段。'))+'</p>';
  if(learn)teach();else play();
}
function play(){
  const r=Archive[id],t=ticks.length,trial=Solo.audit(r,ticks),end=trial.done===r.tasks.length;
  const solved=proof?.impossible||trial.won;
  const due=Math.max(...r.tasks.map(j=>j[2]));
  const active=r.tasks.filter(([release],i)=>release<=t&&trial.left[i]>0);
  const max=Math.min(r.cpu,active.length);
  const canRun=(!max||selected.size>0)&&!end;
  const board=r.tasks.map(([release,duration,deadline],i)=>{
    const v=i+1,left=trial.left[i],ready=left>0&&release<=t;
    const status=!left?'✓ '+trial.finish[i]:!ready?L('At ','到达 ')+release:left+' / '+duration;
    const picked=selected.has(v);
    return trigger('pick-'+v,'<strong>T'+v+'</strong><span>'+status+'</span><span>'+L('Due ','截止 ')+deadline+'</span>','jobTile'+(trial.missed.includes(v)?' expired':''),'aria-pressed="'+picked+'" '+(!ready||!picked&&selected.size===max?'disabled':''));
  }).join('');
  const rows=ticks.map((jobs,i)=>'<div><span>'+pad(i)+' → '+pad(i+1)+'</span><b>'+(jobs.map(x=>'T'+x).join(' · ')||L('Idle','空闲'))+'</b></div>').join('');
  const proofPane='<details class="evidence" '+(proof?'open':'')+'><summary>'+L('Can you prove there is no solution?','能不能证明这关无解？')+'</summary><p>'+
    L('Choose a start and end tick. For each job, subtract all time available outside this interval from the work it needs. Sum the positive remainders.','选一个起止时刻。从每个任务所需的工时里扣除区间外能安排的最大拍数，把仍需完成的正数加起来。')+'</p>'+
    '<form id="proof" class="pinbuttons"><label>'+L('Start','起点')+' <input type="number" id="lo" min="0" max="'+(due-1)+'" value="'+(proof?.a??0)+'" required></label><label>'+L('End','终点')+' <input type="number" id="hi" min="1" max="'+due+'" value="'+(proof?.b??due)+'" required></label><button type="submit" class="compact">'+L('Verify','验证')+'</button></form>'+
    (proof?'<p>'+proof.need.map((n,i)=>n?'T'+(i+1)+' × '+n:'').filter(Boolean).join(' + ')+' = '+proof.total+'　/　'+L('capacity ','容量 ')+r.cpu+' × '+(proof.b-proof.a)+' = '+proof.capacity+'</p><p class="'+(proof.impossible?'good':'bad')+'">'+(proof.impossible?L('More work is required than can fit. This proves impossibility even if preemption is allowed.','必须安排的工作超过最大容量。即使允许抢占也无法准时。'):L('This interval does not prove overload. The case might still be impossible.','这个区间没有证明超载，还不能断言本关有解。'))+'</p>':'')+'</details>';
  const owned=Object.hasOwn(record,id);
  $('arena').innerHTML='<div class="row"><h2>'+L('Case ','关卡 ')+pad(id)+'</h2><span class="kicker">'+Object.keys(record).length+' / '+Object.keys(Archive).length+' '+L('SOLVED','已通过')+'</span></div>'+
    '<div class="cases">'+Object.keys(Archive).map(n=>trigger('case-'+n,pad(n)+(Object.hasOwn(record,n)?'✓':''),n==id?'current':'')).join('')+'</div>'+
    '<p class="small">'+L('Progress stays in this browser.','进度保存在此浏览器中。')+(!saved?L(' Storage unavailable. Progress will be lost on reload.',' 无法写入，刷新后进度丢失。'):'')+(owned?'　'+(record[id]===true?L('Proved impossible','已证明无解'):L('Best total wait ','个人最短总等待 ')+record[id]):'')+'</p>'+
    '<div class="soloGrid"><section class="sheet"><div class="row"><h2>'+L('Tick ','第 ')+t+L(' → ',' → ')+(t+1)+L('',' 拍')+'</h2><b class="good">'+selected.size+' / '+r.cpu+' '+L('cores','核心')+'</b></div><p>'+
    L('Pick up to one job per core. The middle column is remaining / original work. Change your choices at each tick.','每个核心最多选一项任务，中间一列是剩余 / 总耗时。每一拍都可以重新分配。')+'</p><div class="tiles">'+board+'</div><div class="pinbuttons">'+
    trigger('step',max?L('Run one tick','执行一拍'):L('Skip idle tick','跳过空闲拍'),'primary',canRun?'':'disabled')+trigger('undo',L('Back','退一拍'),'compact',t?'':'disabled')+trigger('clear',L('Restart','重来'),'compact')+'</div></section>'+
    '<section class="sheet"><h2>'+L('My schedule','我的排程')+'</h2><div class="trace">'+(rows||'<p>'+L('Your choices will appear here.','你的每一次选择都会出现在这里。')+'</p>')+'</div><p aria-live="polite">'+trial.done+' / '+r.tasks.length+' '+L('finished','已完成')+(trial.missed.length?' · <b class="bad">'+L('Late ','逾期 ')+trial.missed.map(n=>'T'+n).join(', ')+'</b>':'')+'</p>'+
    (solved?'<div class="notice win">'+(trial.won?L('All deadlines met. Total wait ','全部准时。总等待 ')+trial.wait:L('Proof accepted.','证明通过。'))+' '+trigger('next',L('Next →','下一关 →'),'compact')+'</div>':'')+
    proofPane+'</section></div>'+
    (end||solved?results(r,trial):'')+
    '<p class="note">'+L('This is an original scheduling challenge based on files in this repository, independent of the Project Euler problem set.','这是用仓库里的旧文件设计的调度挑战，与 Project Euler 官方题库相互独立。')+' <a href="'+link('./')+'#case='+id+'">'+L('Open in the simulator ↗','在模拟器中打开 ↗')+'</a></p>';
  const log=document.querySelector('.trace');log.scrollTop=log.scrollHeight;
  $('proof').onsubmit=e=>{
    e.preventDefault();const a=+$('lo').value,b=+$('hi').value;
    if(a>=b){$('hi').setCustomValidity(L('End must follow start.','终点要晚于起点。'));$('hi').reportValidity();return}
    proof={a,b,...Solo.witness(r,a,b)};if(proof.impossible)mark(true);show()
  };
  $('proof').oninput=()=>$('hi').setCustomValidity('');
}
function results(r,trial){
 const policies=['edf','llf','fcfs','sjf','rr','custom',...Scheduler.extensions];
 const line=(name,ok,wait,util)=>'<tr><td>'+name+'</td><td>'+ok+'</td><td>'+(r.tasks.length-ok)+'</td><td>'+wait.toFixed(2)+'</td><td>'+(util*100).toFixed(1)+'%</td></tr>';
 return '<section class="sheet"><h2>'+L('Compare your decisions','对照本关结果')+'</h2><div class="matrix"><table><thead><tr>'+
 [L('Strategy','策略'),L('On time','准时'),L('Late','逾期'),L('Mean wait','平均等待'),L('Usage','利用率')].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
 (trial.wait===null?'':line(L('You','你'),trial.onTime,trial.wait/r.tasks.length,trial.usage))+
 policies.map(p=>{const run=Scheduler.run(r.tasks,r.cpu,p);return line(p.toUpperCase(),run.onTime,run.wait,run.util)}).join('')+'</tbody></table></div></section>';
}

function lessons(){return [
 ['fcfs',[[0,5,8],[1,1,2]],1,L('The first job holds the core until it finishes. A one-tick job queues behind five ticks of work.','先到的任务占着核心直到结束。一拍能做完的工作也要等到第 5 拍。')],
 ['sjf',[[0,4,5],[0,1,9],[0,2,7]],0,L('Among ready jobs T2 has the least work. Its later deadline does not affect this rule.','T2 在就绪任务中耗时最短。它的截止时间更晚，但这条规则只比较耗时。')],
 ['rr',[[0,4,8],[0,2,9],[2,1,3]],2,L('Each turn lasts two ticks. T2 was waiting before T3 arrived. The expired T1 joins the back of the queue.','时间片长两拍。T2 比刚到达的 T3 等得更久，刚用完时间片的 T1 回到队尾。')],
 ['edf',[[0,5,8],[1,1,2]],1,L('Preemption is on. T2 is due at 2, earlier than T1, so T1 pauses. Compare with FCFS on the same jobs.','允许抢占。T2 截止于第 2 拍，比 T1 更早，所以 T1 暂停。对比相同输入的 FCFS。')],
 ['llf',[[0,1,3],[0,4,4]],0,L('T1 has two ticks of slack and T2 has none. The job due later is the one that cannot wait.','T1 有两拍余地，T2 没有余地。反而是更晚截止的那项无法等待。')],
 ['custom',[[0,1,3],[0,4,4]],0,L('Weights 2 / 1 / 1 score T1 at 5 and T2 at 4. Less is better. Change the weights in the simulator to reverse the choice.','权重 2 / 1 / 1 下，T1 得 5 分，T2 得 4 分，分数更低者优先。可以在模拟器中修改权重，反转选择。')],
 ['srtf',[[0,5,8],[1,1,9]],1,L('The extension compares remaining time. T2 only needs one tick and T1 still needs four.','扩展算法比较剩余耗时。T2 只需一拍，T1 还要四拍。')]
]}
function teach(){
 const items=lessons(),[p,jobs,t,why]=items[lesson],run=Scheduler.run(jobs,1,p);
 const truth=run.ticks[t][0];
 const encoded=encodeURIComponent(JSON.stringify({id:15,cpu:1,tasks:jobs,p,pre:true,q:2,order:jobs.map((_,i)=>i+1),changes:[],w:[2,1,1]}));
 $('arena').innerHTML='<div class="pinbuttons lessons">'+items.map(([name],i)=>trigger('lesson-'+i,name.toUpperCase(),i===lesson?'primary':'compact')).join('')+'</div>'+
 '<section class="sheet"><div class="kicker">'+pad(lesson+1)+' / '+pad(items.length)+' · '+p.toUpperCase()+'</div><h2>'+L('One core. At tick '+t+', which job gets it?','一个核心。第 '+t+' 拍，谁会占用它？')+'</h2><p>'+L('Preemption on where supported. Round robin quantum 2. Custom weights 2 / 1 / 1.','允许抢占的算法均开启抢占，轮转时间片为 2，自定义权重 2 / 1 / 1。')+'</p>'+
 '<div class="matrix"><table><thead><tr>'+[L('Job','任务'),L('Arrival','到达'),L('Work','耗时'),L('Due','截止')].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+jobs.map((r,i)=>'<tr><td>T'+(i+1)+'</td>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
 '<div class="steps">'+run.ticks.map((row,n)=>'<div class="'+(n===t?'here':'')+'"><small>'+n+'</small><b>'+(n<t||answer!==null?'T'+row[0]:'?')+'</b></div>').join('')+'</div>'+
 '<div class="pinbuttons">'+jobs.map((_,i)=>trigger('answer-'+(i+1),'T'+(i+1),answer===i+1?'primary':'compact')).join('')+'</div>'+
 (answer===null?'':'<div class="notice '+(answer===truth?'win':'warning')+'"><b>'+L('You picked T'+answer+'. The scheduler chose T'+truth+'.','你选了 T'+answer+'，算法选了 T'+truth+'。')+'</b> '+why+'</div><div class="pinbuttons"><a href="'+link('./')+'#run='+encoded+'">'+L('Change this experiment ↗','带入模拟器修改 ↗')+'</a>'+trigger('lesson-'+((lesson+1)%items.length),L('Next question','下一题'),'primary')+'</div>')+'</section>';
}
function reset(){ticks=[];selected.clear();proof=null}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-cmd]');if(!el||el.disabled)return;
 const [cmd,key]=el.dataset.cmd.split('-'),n=+key;
 const r=Archive[id];
 if(cmd==='lang'){
  zh=!zh;params.set('lang',zh?'zh':'en');
  if(location.protocol.startsWith('http'))history.replaceState(null,'','?'+params+location.hash)
 }
 if(cmd==='case'||cmd==='next'){
  id=cmd==='case'?n:id%Object.keys(Archive).length+1;reset();
  params.set('case',id);
  if(location.protocol.startsWith('http'))history.replaceState(null,'','?'+params+location.hash)
 }
 if(cmd==='pick'){if(selected.has(n))selected.delete(n);else selected.add(n)}
 if(cmd==='step'){
  ticks.push([...selected]);selected.clear();
  const trial=Solo.audit(r,ticks);if(trial.won)mark(trial.wait);
 }
 if(cmd==='clear')reset();
 if(cmd==='undo'){ticks.pop();selected.clear()}
 if(cmd==='lesson'){lesson=n;answer=null}
 if(cmd==='answer')answer=n;
 show()
});
window.addEventListener('hashchange',show);
show();
