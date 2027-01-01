'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);
let zh=params.has('lang')?params.get('lang')==='zh':/^zh/i.test(navigator.language);
const L=(en,cn)=>zh?cn:en;
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const trigger=(cmd,text,cls='compact',attr='')=>'<button type="button" data-cmd="'+cmd+'" class="'+cls+'" '+attr+'>'+text+'</button>';
const link=target=>target+'?lang='+(zh?'zh':'en');
const jobList=row=>row.filter(Boolean).map(n=>'T'+n).join(' · ')||L('Idle','空闲');
const options=(items,active)=>items.map(([key,title])=>'<option value="'+esc(key)+'" '+(key===active?'selected':'')+'>'+esc(title)+'</option>').join('');
const today=()=>Puzzles.dateKey();
let timer;
function say(text){
  clearTimeout(timer);$('toast').textContent=text;$('toast').className='show';
  timer=setTimeout(()=>$('toast').className='',3600);
}
let series=Journal.modes.includes(params.get('series'))?params.get('series'):'archive';
let id=Object.hasOwn(Archive,params.get('case'))?+params.get('case'):15;
let rule=Journal.rules.includes(params.get('rule'))?params.get('rule'):'llf';
let day=today(),cpu=Number(params.get('cores')),custom=null,lesson=0,answer=null;
const hash=new URLSearchParams(location.hash.slice(1));
if(series==='daily'&&params.has('day')){
  try{Puzzles.daily(params.get('day'));day=params.get('day')}catch{say(L('Invalid day. Showing today.','日期无效，已打开今日题。'))}
}
if(series==='create'&&hash.has('p')){
  try{
    const raw=hash.get('p');if(raw.length>900)throw Error();
    custom=Puzzles.validate(JSON.parse(raw));
  }catch{say(L('Invalid puzzle. No entries changed.','分享题目格式无效，未修改记录。'))}
}

let puzzle,original,target,minimum,race,ids,initial,chosenProof=new Set();
let ticks=[],selected=new Set(),proof=null,level=0,selection=null,active=null,last=null;
let saved=true,legacy={},runs=[],damaged=false,editing=false;
const oldKey='timelab.v2.solo.progress';
try{
  const old=JSON.parse(localStorage.getItem(oldKey)||'{}');
  for(const n of Object.keys(Archive))if(old?.[n]===true||Number.isInteger(old?.[n])&&old[n]>=0)legacy[n]=old[n];
}catch{saved=false}

function validateStored(row){
  const {r,proof}=row;
  if(row.series==='create')Puzzles.validate(r);
  else if(row.series==='daily'){
    if(Journal.key(r)!==Journal.key(Puzzles.daily(row.day)))throw Error('Daily mismatch');
  }else{
    const a=Archive[row.id];
    if(Journal.key(r)!==Journal.key({...a,cpu:row.series==='minimum'?r.cpu:a.cpu}))throw Error('Archive mismatch');
  }
  if(proof){
    const checked=proof.ids?Puzzles.certificate(r,proof.ids):Solo.witness(r,proof.a,proof.b);
    if((row.outcome==='proof')!==checked.impossible)throw Error('False proof');
  }
  if(row.series==='beat'&&!Puzzles.targets(Archive,Targets,Scheduler,row.rule).includes(row.id))throw Error('Invalid race');
  if(row.series==='impossible'&&Targets[row.id])throw Error('Invalid proof challenge');
  if(row.outcome==='won'){
    if(row.series==='beat'&&!Puzzles.beats(r,Solo.audit(r,row.ticks),Scheduler.run(r.tasks,r.cpu,row.rule)))throw Error('Opponent wins');
    if(row.series==='minimum'&&Puzzles.minimum(r).cpu!==r.cpu)throw Error('Not minimum');
  }
}
try{
  const raw=localStorage.getItem(Journal.storeName);
  if(raw){runs=Journal.read(raw);runs.forEach(validateStored)}
}catch{runs=[];damaged=true;saved=false}
function persist(){
  if(damaged)return;
  try{localStorage.setItem(Journal.storeName,Journal.serialize(runs));saved=true}
  catch{saved=false;say(L('Storage unavailable. Export this session to keep it.','当前记录无法写入本机，请导出备份。'))}
}
function remember(value){
  if(!original||puzzle.cpu!==original.cpu)return;
  if(!Object.hasOwn(legacy,id)||(value!==true&&value<legacy[id]))legacy[id]=value;
  try{localStorage.setItem(oldKey,JSON.stringify(legacy))}catch{saved=false}
}
function freeze(row){
  if(row?.stamp){row.elapsed=Journal.clock(row);row.stamp=null}
}
function begin(){
  if(active)return;
  active=Journal.newEntry(puzzle,{id,series,day,rule});
  runs.push(active);last=null;selection=null;
}
function store(outcome='draft'){
  if(!active)return;
  active.ticks=ticks.map(row=>row.slice());
  active.proof=proof?(proof.ids?{ids:proof.ids}:{a:proof.a,b:proof.b}):null;
  active.hints=level;active.outcome=outcome;
  if(outcome!=='draft'){freeze(active);last=active;active=null}
  persist();
}
function reset(){
  if(active)store(Puzzles.firstLoss(puzzle,ticks)?.at!=null?'failed':'partial');
  ticks=[];selected.clear();proof=null;chosenProof.clear();level=0;last=null;selection=null;
  Review.reset();
}
function scope(row){
  return row.series===series&&(
    series==='daily'?row.day===day:series==='create'?Journal.key(row.r)===Journal.key(puzzle):
    row.id===id&&(series!=='beat'||row.rule===rule));
}
function urlForChallenge(){
  const q=new URLSearchParams({lang:zh?'zh':'en'});
  if(series!=='archive')q.set('series',series);
  if(series==='daily')q.set('day',day);
  else if(series!=='create')q.set('case',id);
  if(series==='beat')q.set('rule',rule);
  if(series==='minimum')q.set('cores',puzzle.cpu);
  return '?'+q+(series==='create'&&custom?'#p='+encodeURIComponent(JSON.stringify(custom)):'');
}
function updateUrl(){
  if(location.hash==='#learn')return;
  try{history.replaceState(null,'',urlForChallenge())}catch{}
}
function setup(){
  original=null;target=null;minimum=null;race=null;ids=Object.keys(Archive).map(Number);
  if(series==='daily'){
    puzzle=Puzzles.daily(day);target=Puzzles.optimize(puzzle);
  }else if(series==='create'){
    puzzle=custom;editing=!puzzle;
    if(puzzle)target=Puzzles.optimize(puzzle);
  }else{
    if(series==='beat')ids=Puzzles.targets(Archive,Targets,Scheduler,rule);
    if(series==='impossible')ids=ids.filter(n=>!Targets[n]);
    if(!ids.includes(id))id=ids[0];
    original=Archive[id];puzzle=original;target=Targets[id];
    if(series==='minimum'){
      minimum=Puzzles.minimum(original);
      if(!Number.isInteger(cpu)||cpu<1||cpu>12)cpu=original.cpu;
      puzzle={cpu,tasks:original.tasks};
      if(cpu!==original.cpu)target=null;
    }else if(series==='beat')race=Scheduler.run(puzzle.tasks,puzzle.cpu,rule);
  }
  initial=puzzle?Puzzles.analyze(puzzle):null;
  if(location.hash!=='#learn')updateUrl();
}
function retry(prefix=[]){
  reset();
  if(prefix.length){begin();ticks=prefix.map(row=>row.slice());store()}
  show();$('board').scrollIntoView({block:'start'});
}
function move(newSeries,newID,newDay=today(),cores=0,opponent=rule){
  reset();series=newSeries;day=newDay;id=newID;cpu=cores;rule=opponent;
  if(series!=='create')custom=null;
  setup();show();$('arena').scrollIntoView({block:'start'});
}
function resume(row){
  reset();series=row.series;id=row.id;day=row.day;rule=row.rule;cpu=row.r.cpu;
  if(series==='create')custom=Puzzles.validate(row.r);
  setup();ticks=row.ticks.map(a=>a.slice());level=row.hints;
  if(row.proof){
    proof=row.proof.ids?Puzzles.certificate(puzzle,row.proof.ids):{...row.proof,...Solo.witness(puzzle,row.proof.a,row.proof.b)};
    chosenProof=new Set(row.proof.ids||[]);
  }
  if(['partial','draft'].includes(row.outcome)&&!row.proof){active=row;active.outcome='draft';active.stamp=Date.now()}else last=row;
  show();$('board').scrollIntoView({block:'start'});
}
function step(){
  if(!active&&last&&ticks.length&&Solo.audit(puzzle,ticks).done===puzzle.tasks.length)return;
  begin();proof=null;
  ticks.push([...selected].sort((a,b)=>a-b));selected.clear();
  const trial=Solo.audit(puzzle,ticks);
  if(trial.won)remember(trial.wait);
  const won=trial.won&&(!race||Puzzles.beats(puzzle,trial,race))&&(!minimum||minimum.cpu===puzzle.cpu);
  store(trial.done<puzzle.tasks.length&&ticks.length<500?'draft':won?'won':trial.won?'solved':'failed');
}
function tryProof(result){
  if(proof?.impossible)return;
  begin();proof=result;
  const valid=result.impossible;
  if(valid)remember(true);
  store(valid?'proof':'invalid');
  show();
}
document.addEventListener('visibilitychange',()=>{
  if(!active)return;
  if(document.hidden){freeze(active);persist()}else active.stamp=Date.now();
});
window.addEventListener('pagehide',()=>{if(active){freeze(active);persist()}});
window.addEventListener('pageshow',()=>{if(active)active.stamp=Date.now()});
const labels=()=>({
 archive:L('The Archive','原题档案'),daily:L('Daily Challenge','每日一题'),impossible:L('Impossible','证明无解'),
 beat:L('Beat the Algorithm','超越算法'),minimum:L('Minimum Resources','最少资源'),world:L('Real World','现实调度'),create:L('Create a Challenge','设计关卡')
});
function show(){
  Review.stop();
  const learn=location.hash==='#learn',names=labels();
  const title=learn?L('Which job runs next?','下一拍轮到谁？'):({
    archive:L('Plan it or prove it.','排出来，或证明无解。'),
    daily:L('One day. One puzzle.','一天，一道新题。'),
    impossible:L('Why can’t it fit?','为什么一定排不下？'),
    beat:L('Can you beat ','你能赢过 ')+rule.toUpperCase()+L('?',' 吗？'),
    minimum:L('Can you spare a core?','再少一颗核心呢？'),
    create:L('Set the challenge.','自己出一道题。')
  })[series];
  const desc=learn?L('Predict the next decision before seeing the schedule. Each question runs the simulator’s engine.','先做选择，再看程序如何调度。每一题都使用模拟器的真实算法。'):({
    archive:L('Schedule one tick at a time. Then replay your past decisions alongside the original Java program.','一拍一拍自己排，再和当年的 Java 程序、上一次的自己一起回放。'),
    daily:L('Everyone gets the same verified puzzle for this date. A new one starts at midnight in Hong Kong.','同一天，所有人面对同一道经过验证的题。香港时间零点换题。'),
    impossible:L('Show why no schedule can meet the deadlines. Submit an interval or a set of jobs.','请找出一段超载的时间，或者一组无论如何都排不下的任务。'),
    beat:L('Meet every deadline. If the chosen rule also succeeds, finish with less total wait. Only beatable matchups are listed.','全部准时。如果对手也都准时，你的总等待必须更短。仅列出已验证可胜的对局。'),
    minimum:L('Find the fewest cores that work, then construct a schedule. Overload proofs can eliminate smaller guesses.','试出能让所有任务准时的最少核心数，亲手排出一套解。可以用超载证明排除较小的猜测。'),
    create:L('Send just the numeric puzzle. Notes, solutions and attempts stay with you.','分享链接只带关卡数字。笔记、答案和尝试过程都留在本机。')
  })[series];
  document.documentElement.lang=zh?'zh-Hans':'en';document.title='TimeLab · '+title;
  $('nav').innerHTML='<a class="brand" href="'+link('index.html')+'"><img src="mark.svg" width="34" height="34" alt="">TimeLab</a><div id="links"><a href="'+link('index.html')+'">'+L('Simulator','模拟器')+'</a><a href="'+(learn?link('challenge.html')+'#play':link('challenge.html')+'#learn')+'">'+(learn?L('Solo','自我挑战'):L('Lessons','课堂'))+'</a>'+trigger('lang',L('中文','EN'),'lang')+'</div>';
  $('lead').innerHTML='<div class="kicker">'+(learn?'02 / LEARN':'01 / SOLO')+'　·　TIMELAB　/　2016 — 2027</div><h1>'+title+'</h1><p>'+desc+'</p>';
  if(learn){teach();return}
  const menu='<div class="series">'+Object.entries(names).map(([key,title],i)=>{
    const caption='<small>0'+(i+1)+'</small>'+title;
    return key==='world'?'<a href="'+link('resources.html')+'">'+caption+'</a>':trigger('series-'+key,caption,'','aria-pressed="'+(key===series)+'"');
  }).join('')+'</div>';
  $('arena').innerHTML=menu+(series==='create'&&editing?creator():play())+Review.shelf();
  if(series==='create'&&editing)bindCreator();else bindPlay();
  Review.bind();
}
function chooser(){
  const passed=n=>series==='archive'?Object.hasOwn(legacy,n):runs.some(r=>r.series===series&&r.id===n&&(series!=='beat'||r.rule===rule)&&(r.outcome==='won'||series==='impossible'&&r.outcome==='proof'));
  let out='<div class="row"><h2>'+(original?L('Case ','关卡 ')+pad(id):series==='daily'?day:L('Shared puzzle','自制题'))+'</h2><div class="pinbuttons">';
  if(series==='daily')out+='<input type="date" aria-label="'+L('Date','题目日期')+'" id="day" value="'+day+'">'+trigger('today',L('Today','今天'));
  if(series==='beat')out+='<select id="opponent" aria-label="'+L('Opponent','对手')+'">'+options(Journal.rules.map(k=>[k,k.toUpperCase()]),rule)+'</select>';
  if(series==='minimum')out+='<label>'+L('Cores ','核心数 ')+'<select id="cpuGuess">'+options(Array.from({length:12},(_,i)=>[i+1,i+1]),puzzle.cpu)+'</select></label>';
  if(series==='create')out+=trigger('edit',L('Edit','编辑'));
  out+=trigger('share',L('Share puzzle','分享题目'))+trigger('shelf',L('Journal','解题档案'))+'</div></div><div id="share"></div>';
  if(original)out+='<div class="cases">'+ids.map(n=>trigger('case-'+n,pad(n)+(passed(n)?'✓':''),n===id?'current':'')).join('')+'</div>';
  const scores=runs.filter(scope).filter(row=>row.r.cpu===puzzle.cpu),summary=Journal.summarize(scores);
  const old=original&&puzzle.cpu===original.cpu?legacy[id]:null;
  const finished=series==='archive'?Object.keys(legacy).length:ids.filter(passed).length;
  const best=Number.isInteger(old)?Math.min(summary.best?.wait??Infinity,old):(summary.best?.wait??null);
  const previous=scores.findLast(row=>['draft','partial'].includes(row.outcome)&&row!==active);
  return out+'<div class="soloStatus"><span>'+(original?finished+' / '+ids.length+' '+L('solved','已通过')+'　':'')+
     L('Attempts ','尝试 ')+scores.length+(best!==null?'　'+L('Best wait ','个人最短总等待 ')+best:old===true?'　'+L('Proved impossible','已证明无解'):'')+
     (summary.success?'　'+L('First solved on try ','首次成功在第 ')+summary.success+L('',' 次'):'')+
     '</span>'+(previous?trigger('resume-'+previous.uid,L('Resume draft','继续上次进度')):'')+'</div>'+
     (!saved?'<p class="bad">'+L('Saving is unavailable or an earlier journal could not be read. Export this session before leaving.','无法写入或旧档案不可读，本次记录请在离开前导出。')+'</p>':'');
}
function proofBox(){
  const r=puzzle,due=Math.max(...r.tasks.map(j=>j[2]));
  if(race)return '';
  const names=r.tasks.map((_,i)=>'<label><input type="checkbox" name="job" value="'+(i+1)+'" '+(chosenProof.has(i+1)?'checked':'')+'>T'+(i+1)+'</label>').join('');
  return '<details class="evidence" '+(proof||series==='impossible'?'open':'')+'><summary>'+L('Can you prove there is no solution?','能不能证明这关无解？')+'</summary><p>'+
    L('Subtract each job’s available time outside an interval from its work. Add the positive remainders and compare with capacity. This tests the original puzzle, regardless of your moves.','每项工作先扣掉区间外能用的拍数，剩余正数相加，再与区间容量比较。验证针对原题，不受已做选择影响。')+'</p>'+
    '<form id="proof" class="pinbuttons"><label>'+L('Start','起点')+' <input type="number" id="lo" min="0" max="'+(due-1)+'" value="'+(proof?.a??0)+'" required></label><label>'+L('End','终点')+' <input type="number" id="hi" min="1" max="'+due+'" value="'+(proof?.b??due)+'" required></label><button type="submit" class="compact">'+L('Verify','验证')+'</button></form>'+
    '<details '+(proof?.ids?'open':'')+'><summary>'+L('Or submit a set of jobs','或者提交一组任务')+'</summary><p>'+L('For each tick, count eligible selected jobs up to the core count. Sum these capacities and compare to required work.','每拍数一数所选任务中已经到达、尚未截止的任务数，上限为核心数。加总这些容量，再与所需工时比较。')+'</p><form id="cut"><div class="cut">'+names+'</div><button type="submit" class="compact">'+L('Verify set','验证任务组')+'</button></form></details>'+
    (proof?'<p class="formula">'+(proof.ids?jobList(proof.ids)+' · '+proof.total+' '+L('required vs ','拍工作对比 ')+proof.limits.join(' + ')+' = '+proof.capacity:
      proof.need.map((n,i)=>n?'T'+(i+1)+' × '+n:'').filter(Boolean).join(' + ')+' = '+proof.total+'　/　'+L('capacity ','容量 ')+r.cpu+' × '+(proof.b-proof.a)+' = '+proof.capacity)+'</p><p class="'+(proof.impossible?'good':'bad')+'">'+(proof.impossible?L('Verified overload. Even with preemption, this cannot fit.','证明成立。即使允许抢占也无法准时。'):L('This choice does not prove overload. Try a different argument.','这次选择不足以证明超载。还不能断言本题有解。'))+'</p>':'')+'</details>';
}

function simulatorUrl(){
  if(original&&puzzle.cpu===original.cpu)return link('index.html')+'#case='+id;
  const r={id:15,cpu:puzzle.cpu,tasks:puzzle.tasks,p:'manual',pre:true,q:2,order:puzzle.tasks.map((_,i)=>i+1),changes:[],w:[2,1,1]};
  return link('index.html')+'#run='+encodeURIComponent(JSON.stringify(r));
}
function trace(rows){
  return '<div class="trace">'+rows.map((row,t)=>'<div><span>'+pad(t)+' → '+pad(t+1)+'</span><b>'+jobList(row)+'</b></div>').join('')+'</div>';
}
function diagnosis(loss){
  if(!loss||loss.at===null)return '';
  return '<div class="notice warning"><b>'+L('This branch cannot finish on time.','这条路已经无法全部准时。')+'</b><p>'+
    L('Your first irreversible choice was at tick ','最早使后续无解的选择在第 ')+loss.at+
    L(' when you chose ',' 拍，你选了 ')+jobList(ticks[loss.at])+L('. Everything before that can stay.','。之前的安排仍可保留。')+
    '</p>'+trigger('branch',L('Rethink tick ','重新考虑第 ')+loss.at+L('',' 拍'),'primary')+'</div>';
}
function argument(p){
  return '<p class="formula">'+jobList(p.ids)+' · '+L('work ','需要 ')+p.total+' > '+L('capacity ','最多 ')+p.capacity+
     (p.limits.length?' = '+p.limits.join(' + '):'')+'</p>';
}
function guidance(loss,trial){
  const clues=[],missing=!initial.possible;
  if(minimum){
    clues.push(L('Compare work against the number of available core-ticks before each deadline.','比较每条截止线前的总工作量与可用核心拍数。'),
      minimum.cpu>puzzle.cpu?L('Your current core count can never fit all jobs.','当前核心数一定不够。'):
      minimum.cpu<puzzle.cpu?L('This core count works, but a smaller one also works.','当前核心数有解，还可以再少。'):L('You picked the right number. Now construct a schedule.','核心数正好，接下来亲手排出来。'),
      L('Minimum cores ','最少核心数 ')+minimum.cpu+(minimum.proof?'<p>'+L('One fewer would fail.','少一个核心就会超载。')+'</p>'+argument(minimum.proof):''),
      trace(minimum.ticks));
  }else if(missing){
    const p=initial.proof;
    clues.push(L('Look at overlapping deadlines. Even a perfect choice cannot create more capacity.','观察挤在一起的截止线。再巧妙的选择也无法增加容量。'),
      L('Some set of jobs requires ','有一组任务共需 ')+p.total+L(' ticks but has room for only ',' 拍，却只能排下 ')+p.capacity+
      L(' ticks.',' 拍。'),L('The set has ','这组任务共有 ')+p.ids.length+L(' jobs, including T',' 个，包含 T')+p.ids[0],
      L('Submit this set of jobs as your proof.','把这组任务作为证明提交。')+argument(p));
  }else{
    const plan=target?.ticks||initial.ticks;
    const at=loss?.at??(trial.won?Puzzles.difference(ticks,plan):ticks.length);
    const where=at??0;
    const next=loss?.repair||(trial.won?plan:Puzzles.analyze(puzzle,ticks).ticks);
    const prefix=Solo.audit(puzzle,ticks.slice(0,where));
    const ready=puzzle.tasks.flatMap(([a,,d],i)=>a<=where&&prefix.left[i]?[{id:i+1,slack:d-where-prefix.left[i],left:prefix.left[i]}]:[]);
    const urgent=ready.filter(j=>j.slack===0);
    clues.push(L('At tick ','第 ')+where+L(', subtract remaining work from time to deadline. Zero means a job cannot wait.',' 拍，距截止的时长减去剩余工作量。如果是零，就不能再等。'),
      loss?.proof?L('After that choice, the remaining capacity is insufficient.','在这次选择之后，下列任务的剩余容量已不足。')+argument(loss.proof):
        urgent.length?L('No slack left for ','不能再等的有 ')+jobList(urgent.map(j=>j.id)):
        L('If there is slack, try completing short jobs first to reduce total wait.','如果还有余地，尝试先完成短任务减少总等待。'),
      L('One possible choice at tick ','第 ')+where+L(' is ',' 拍的一种选法是 ')+jobList(next[where]||[]),
      L('One full solution from the start','从头开始的一组完整解')+(target?L(' · total wait ',' · 总等待 ')+target.wait:'')+trace(plan));
  }
  return '<div class="clues">'+clues.slice(0,level).map((text,i)=>'<div><b>0'+(i+1)+'</b><div>'+text+'</div></div>').join('')+
    (level<4?trigger('hint',level===3?L('Reveal full answer','展示完整答案'):L('Hint ','提示 ')+(level+1)+' / 3'):'')+'</div>';
}
function outcome(trial){
  const missed=trial.missed;
  if(proof?.impossible){
    return minimum?L('This core count is too low. Try more cores.','当前核心数不足。增加核心再试。'):
        L('Impossible, proven.','已证明无解。');
  }
  if(!trial.won)return missed.length?L('Late jobs ','已逾期 ')+jobList(missed):'';
  const score=L('All on time. Total wait ','全部准时。总等待 ')+trial.wait+L(' ticks.',' 拍。');
  const gap=target&&trial.wait-target.wait;
  return score+(race?(Puzzles.beats(puzzle,trial,race)?L(' You won.',' 你赢了。'):L(' Keep going to beat the algorithm.',' 还可以再快，继续挑战算法。')):'')+
    (minimum?(minimum.cpu===puzzle.cpu?L(' Verified minimum.',' 已证实为最少核心。'):L(' Try fewer cores.',' 还有减少核心的机会。')):'')+
    (target?gap?L(' You can save ',' 还能节省 ')+gap+L(' ticks.',' 拍。'):L(' Optimal wait.',' 已达最短等待。'):'');
}
function play(){
  const n=ticks.length,r=puzzle,trial=Solo.audit(r,ticks),done=trial.done===r.tasks.length;
  const loss=initial.possible&&n?Puzzles.firstLoss(r,ticks):null;
  const locked=done||!!proof?.impossible||n>=500;
  const status=outcome(trial),note=race?rule.toUpperCase()+' · '+race.onTime+'/'+r.tasks.length+L(' on time · total wait ',' 准时 · 总等待 ')+Math.round(race.wait*r.tasks.length):'';
  return '<section class="sheet">'+chooser()+'</section>'+
    '<div class="soloGrid" id="board"><section class="sheet">'+
    '<div class="kicker">'+r.cpu+L(' CORES',' 核心')+' · '+r.tasks.length+L(' JOBS',' 任务')+'</div>'+
    '<h2>'+L('Your move at tick ','第 ')+n+L('',' 拍，轮到你。')+'</h2>'+
    '<p>'+L('Pick up to ','最多选 ')+r.cpu+L(' ready jobs, then advance one tick. You may interrupt a job or leave a core idle.',' 个已到达的任务，再前进一拍。允许抢占和空闲。')+'</p>'+
    '<div class="tiles">'+r.tasks.map(([a,w,d],i)=>{
      const picked=selected.has(i+1),left=trial.left[i],disabled=locked||!left||a>n||!picked&&selected.size>=r.cpu;
      return trigger('pick-'+(i+1),'<b>T'+(i+1)+'</b><span>'+a+' → '+d+'</span><span>'+(left?L('left ','余 ')+left+'/'+w:'✓')+'</span>',
        'jobTile'+(n>=d&&left?' expired':''),'aria-pressed="'+picked+'" '+(disabled?'disabled':''));
    }).join('')+'</div>'+
    '<div class="small">'+L('Arrival → deadline · remaining work / duration','到达 → 截止 · 剩余工作量 / 总耗时')+'</div>'+
    '<div class="pinbuttons">'+trigger('step',selected.size?L('Advance','前进一拍'):L('Idle one tick','空闲一拍'),'primary',locked?'disabled':'')+
    trigger('undo',L('Undo','撤销'),'compact',n||selected.size?'':'disabled')+trigger('retry',L('Restart','重来'))+
    '<a href="'+simulatorUrl()+'">'+L('Open simulator ↗','带入模拟器 ↗')+'</a></div>'+
    (note?'<p class="kicker">'+note+'</p>':'')+
    '</section><section class="sheet"><div class="kicker">'+L('YOUR TRACE','我的安排')+'</div><h2>'+
    trial.onTime+' / '+r.tasks.length+L(' on time',' 准时')+'</h2>'+
    (status?'<p class="'+(trial.won||proof?.impossible?'good':'bad')+'">'+status+'</p>':'')+
    (n?trace(ticks):'<p>'+L('The first tick starts at 0. Total wait adds each job’s finish time minus arrival and work.','第一拍从 0 开始。每项任务的完成时间减去到达时间和耗时，再加总就是总等待。')+'</p>')+
    diagnosis(loss)+
    (original&&last&&(last.outcome==='won'||!minimum&&last.outcome==='proof')?'<div class="pinbuttons">'+trigger('next',L('Next puzzle','下一关'),'primary')+'</div>':'')+
    (!locked?proofBox():proof?proofBox():'')+((trial.won&&target?.wait===trial.wait||proof?.impossible)&&!minimum?'':guidance(loss,trial))+'</section></div>'+
    (last&&ticks.length?Review.replay(last):'');
}
function bindPlay(){
  if($('opponent'))$('opponent').onchange=e=>move(series,id,day,0,e.target.value);
  if($('day'))$('day').onchange=e=>{
    if(!e.target.value||!e.target.checkValidity())return;
    move(series,id,e.target.value);
  };
  if($('cpuGuess'))$('cpuGuess').onchange=e=>move(series,id,day,+e.target.value);
  if($('proof'))$('proof').onsubmit=e=>{
    e.preventDefault();
    const a=+$('lo').value,b=+$('hi').value;
    try{tryProof({a,b,...Solo.witness(puzzle,a,b)})}catch{say(L('The end must be after the start.','终点必须大于起点。'))}
  };
  if($('cut')){
    $('cut').onchange=()=>chosenProof=new Set(new FormData($('cut')).getAll('job').map(Number));
    $('cut').onsubmit=e=>{
      e.preventDefault();
      if(!chosenProof.size)return say(L('Pick at least one job.','请先选任务。'));
      tryProof(Puzzles.certificate(puzzle,[...chosenProof]));
    };
  }
  const trace=$('board').querySelector('.trace');
  if(trace)trace.scrollTop=trace.scrollHeight;
}

function creator(){
  const r=custom||{cpu:2,tasks:[[0,2,3],[0,1,2],[1,2,3],[2,1,4]]};
  const row=(a,w,d,i)=>'<tr><td>T'+(i+1)+'</td>'+[a,w,d].map((n,k)=>'<td><input type="number" required min="'+(k?1:0)+'" max="'+[11,4,12][k]+'" value="'+n+'" aria-label="T'+(i+1)+' '+[L('Arrival','到达'),L('Work','耗时'),L('Due','截止')][k]+'"></td>').join('')+'</tr>';
  return '<section class="sheet"><form id="creator"><h2>'+L('Build your own level','设计关卡')+'</h2>'+
    '<p>'+L('1–7 jobs. Work takes 1–4 ticks. Every job must fit its own window by tick 12. Your puzzle can still be impossible as a whole.','可设置 1–7 个任务，每项耗时 1–4 拍，各自必须能在第 12 拍前完成。所有任务合起来仍可以无解。')+'</p>'+
    '<div class="pinbuttons"><label>'+L('Cores ','核心数 ')+'<select id="makeCores">'+options([1,2,3,4].map(n=>[n,n]),r.cpu)+'</select></label></div>'+
    '<div class="matrix"><table><thead><tr>'+[L('Job','任务'),L('Arrival','到达'),L('Work','耗时'),L('Due','截止')].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody id="makeRows">'+
    r.tasks.map((j,i)=>row(...j,i)).join('')+'</tbody></table></div>'+
    '<div class="pinbuttons"><button class="primary">'+L('Verify and play','验证并试玩')+'</button>'+trigger('add',L('+ Add job','+ 添加任务'))+trigger('remove',L('− Last job','− 移除末项'))+'</div></form><template id="makeRow">'+row(0,1,3,0)+'</template></section>';
}
function bindCreator(){
  $('creator').onsubmit=e=>{
    e.preventDefault();
    try{
      const tasks=Array.from($('makeRows').rows,tr=>Array.from(tr.querySelectorAll('input'),input=>input.valueAsNumber));
      const r=Puzzles.validate({cpu:+$('makeCores').value,tasks});
      reset();custom=r;setup();show();$('arena').scrollIntoView({block:'start'});
      say(initial.possible?L('A solution has been verified.','已验证有解。'):L('Verified impossible. Can you prove it?','已验证无解。你能证明吗？'));
    }catch{say(L('Each due time must allow enough time for the job.','每项任务的截止时间须不早于到达时间加耗时。'))}
  };
  for(const cmd of ['add','remove'])document.querySelector('[data-cmd="'+cmd+'"]').onclick=()=>{
    const body=$('makeRows'),n=body.rows.length;
    if(cmd==='add'&&n<7){
      const tr=$('makeRow').content.querySelector('tr').cloneNode(true);
      tr.innerHTML=tr.innerHTML.replaceAll('T1','T'+(n+1));body.append(tr);
    }
    if(cmd==='remove'&&n>1)body.deleteRow(-1);
  };
}
async function share(){
  const base=location.protocol==='file:'?'https://mingtat.github.io/ProjectEuler/challenge.html':location.origin+location.pathname;
  const url=base+urlForChallenge();
  $('share').innerHTML='<input class="shareUrl" aria-label="'+L('Puzzle URL','题目链接')+'" readonly value="'+esc(url)+'"><p class="small">'+
      L('Only the puzzle and language are shared. No answers, attempts or notes are included.','链接只包含题目配置和语言，不含答案、尝试过程或笔记。')+'</p>';
  $('share').querySelector('input').select();
  try{await navigator.clipboard.writeText(url);say(L('Copied puzzle link.','已复制题目链接。'))}
  catch{say(L('Copy the selected link.','请复制已选中的链接。'))}
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-cmd]');
  if(!button||button.disabled)return;
  const [cmd,arg]=button.dataset.cmd.split('-');
  if(cmd==='series')return move(arg,id);
  if(cmd==='case')return move(series,+arg);
  if(cmd==='next')return move(series,ids[(ids.indexOf(id)+1)%ids.length]);
  if(cmd==='today')return move(series,id,today());
  if(cmd==='share')return share();
  if(cmd==='retry')return retry();
  if(cmd==='branch'){
    const loss=Puzzles.firstLoss(puzzle,ticks);
    if(loss?.prefix)return retry(loss.prefix);
    return;
  }
  if(cmd==='undo'){
    if(selected.size){selected.clear();show();return}
    return retry(ticks.slice(0,-1));
  }
  if(cmd==='edit'){reset();editing=true}
  else if(cmd==='pick'){
    begin();proof=null;
    if(selected.has(+arg))selected.delete(+arg);else selected.add(+arg);
    store();
  }
  else if(cmd==='step')step();
  else if(cmd==='hint'){
    level=Math.min(4,level+1);
    if(!last){begin();store()}else{last.hints=level;persist()}
  }
  else if(cmd==='lang'){zh=!zh;updateUrl()}
  else if(cmd==='lesson'){lesson=+arg;answer=null}
  else if(cmd==='answer')answer=+arg;
  else return Review.act(cmd,arg);
  show();
});
window.addEventListener('hashchange',()=>{
  if(location.hash==='#learn'||location.hash==='#play'||!location.hash)show();
  else if(location.hash.startsWith('#p='))location.reload();
});
setup();show();
