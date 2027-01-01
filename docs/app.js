'use strict';
const $ = id => document.getElementById(id);
const repo = 'https://github.com/MingTAT/ProjectEuler';
const origin2016 = repo + '/tree/2fc91402e55ba87a148a6ed53fcc954b37e6b479/project_code/Scheduling%20Algorithms';
const params = new URLSearchParams(location.search);
let zh = params.has('lang') ? params.get('lang')==='zh' : /^zh/i.test(navigator.language);
const L = (en,cn) => zh ? cn : en;
const colors = ['#82d9b4','#8bbdf5','#c5b1f5','#ffd284','#ffa78b','#f3aacc','#82dadf','#c8e68e','#b1bfd8'];
const tint = i => colors[(i-1)%colors.length];
const pad = i => String(i).padStart(2,'0');
const ids = a => a.map((_,i)=>i+1);
const valid = (x,a,b) => Number.isInteger(x) && x>=a && x<=b;
const opt = (v,label,sel) => '<option value="'+v+'" '+(sel===v?'selected':'')+'>'+label+'</option>';
const iconPaths = {
  git:'M6 3v12m12-6c0 6-12 0-12 9 M9 5a3 3 0 1 1-6 0a3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0M9 19a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  link:'M10 14a4 4 0 0 0 6 .1l4-4a4.4 4.4 0 0 0-6-6L11 7M14 10a4 4 0 0 0-6-.1l-4 4a4.4 4.4 0 0 0 6 6L13 17',
  reset:'M3 4v6h6 M4 10a8 8 0 1 1 0 5',
  play:'M6 4L20 12 6 20Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
  up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',prev:'M18 5L8 12 18 19Z M5 5v14',
  next:'M6 5l10 7-10 7Z M19 5v14',arrow:'M4 12h16M14 6l6 6-6 6',
  close:'M6 6l12 12M18 6L6 18',plus:'M4 12h16M12 4v16',check:'M4 12l5 5 11-11',
  edit:'M4 16l13-13 4 4-13 13-5 1z M14 6l4 4',
  bulb:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z M10 21h4',
  adjust:'M3 7h5m5 0h8M3 17h10m5 0h3M8 5h5v4H8zM13 15h5v4h-5z',
  shuffle:'M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-7c1-1 2-2 4-2h3m-3-3 3 3-3 3'
};
const I = k => '<svg class="icon" viewBox="0 0 24 24" stroke-width="2" fill="'+(['play','pause','next','prev'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconPaths[k]+'"/></svg>';
function btn(action,title,html,cls='',extra=''){
  return '<button type="button" data-action="'+action+'" title="'+title+'" aria-label="'+title+'" class="'+cls+'" '+extra+'>'+html+'</button>';
}
const allCases=Object.keys(Archive).map(Number);
const policies = ['manual','edf','llf','fcfs','sjf','rr','custom',...Scheduler.extensions];
const label = p=>p==='manual'?L('Your queue','你的队列'):p==='custom'?L('Custom','自定义'):p.toUpperCase();
const detail = p=>Scheduler.extensions.includes(p)?L(...Scheduler.rules[p].name):({
  manual:L('First ready job in your order','按你排的先后顺序选择已到达任务'),
  edf:L('Earliest deadline first','截止时间最早的优先'),
  llf:L('Least time to spare first','剩余宽裕时间最少的优先'),
  fcfs:L('First come, first served','先到先服务'),
  sjf:L('Shortest job first','短任务优先'),
  rr:L('Round robin · '+s.q+' ticks per turn','轮流执行，每轮 '+s.q+' 拍'),
  custom:L('Slack / work / wait · ','宽裕 / 耗时 / 等待 · ')+s.w.join(' / ')
})[p];
let s, runs, pos=0, timer=null, speed=1, focusJob=null, undoStack=[], oldPolicy='LLF', newPolicy='llf';
// A pin belongs to the active tab. The stable job keys are deliberately absent
// from shared links. A deletion may renumber a job without changing its identity.
let pin=null,jobKeys=[],addedCount=0,displayedRun=null;
const caseKeys=()=>s.tasks.map((_,i)=>s.id+'-'+(i+1));
function snapshot(){
  const result=runs[s.p];
  const jobs=s.tasks.map(([arrival,work,due],i)=>({
    key:jobKeys[i],id:i+1,arrival,work:result.work[i],due,finish:result.finish[i]
  }));
  return {plan:JSON.stringify(s),id:s.id,cores:s.cpu,policy:s.p,jobs,weights:s.w.slice(),
    onTime:result.onTime,span:result.makespan,
    wait:Math.round(result.wait*jobs.length)};
}
function pairJobs(left,right){
  const keys=new Set([...left.jobs,...right.jobs].map(j=>j.key));
  return Array.from(keys,key=>{
    const a=left.jobs.find(j=>j.key===key),b=right.jobs.find(j=>j.key===key);
    const changed=a&&b&&(a.arrival!==b.arrival||a.work!==b.work||a.due!==b.due);
    return {a,b,changed,diff:a&&b&&!changed?b.finish-a.finish:null};
  });
}
function renderPin(){
  const section=$('baseline');
  const action=(code,en,cn,style='compact')=>btn(code,L(en,cn),L(en,cn),style);
  const title=L('Two timelines','平行时间轴');
  if(!pin){
    section.innerHTML='<div class="pinstrip"><div><h2>'+title+'</h2><p>'+
      L('Pin a plan, then try another order or policy. Compare every finish time.','固定一个方案，再换顺序或策略，逐项对比完成时间。')+
      '</p></div>'+action('pin','Pin this plan','固定当前方案','primary')+'</div>';
    return;
  }
  const now=snapshot(),sameCase=now.id===pin.id;
  const diff=x=>(x>0?'+':'')+x;
  const summary=(r,who)=>'<div class="pinresult"><span class="kicker">'+who+' · '+
    L('CASE ','关卡 ')+pad(r.id)+' · '+label(r.policy)+(r.policy==='custom'?' '+r.weights.join('/'):'')+'</span><div><b>'+r.onTime+'/'+r.jobs.length+'</b> '+L('on time','准时')+
    ' &nbsp; <b>'+r.wait+'</b> '+L('total wait','总等待')+' &nbsp; <b>'+r.span+'</b> '+L('ticks','总拍数')+'</div></div>';
  const job=j=>j?'T'+j.id:'—';
  const end=j=>j?'<span class="'+(j.finish>j.due?'bad':'good')+'">'+j.finish+' / '+j.due+(j.finish>j.due?' !':'')+'</span>':'—';
  const row=({a,b,changed,diff:d})=>'<tr><td>'+(a&&b&&a.id===b.id?job(a):job(a)+' → '+job(b))+'</td><td>'+end(a)+'</td><td>'+end(b)+'</td><td>'+
    (!a?L('Added','新增'):!b?L('Removed','已移除'):changed?L('Edited','已修改'):diff(d))+'</td></tr>';
  const items=sameCase?pairJobs(pin,now):[];
  const matched=sameCase&&items.every(j=>j.diff!==null);
  const note=!sameCase?L('Different cases. Select case '+pad(pin.id)+' or restore your pin to compare jobs.','关卡不同。请切换到关卡 '+pad(pin.id)+' 或恢复固定方案来对比任务。'):
    !matched?L('The workload changed. Deltas are shown only for unchanged jobs.','任务有变化。仅为未修改的任务计算时间差。'):
    L('Current minus pinned','当前减固定')+' · '+L('On time ','准时 ')+diff(now.onTime-pin.onTime)+' · '+L('Total wait ','总等待 ')+diff(now.wait-pin.wait);
  section.innerHTML='<div class="pinstrip"><h2>'+title+'</h2><div class="pinbuttons">'+
    action('restore','Restore','恢复原方案')+action('pin','Replace pin','重新固定')+
    action('unpin','Unpin','取消固定','plain')+'</div></div><div class="pinpair">'+
    summary(pin,L('Pinned','固定'))+summary(now,L('Current','当前'))+
    '</div><p>'+note+'</p>'+(sameCase?'<div class="matrix"><table><thead><tr>'+
    [L('Job','任务'),L('Pinned','固定'),L('Current','当前'),L('Δ finish','完成差')].map(x=>'<th scope="col">'+x+'</th>').join('')+
    '</tr></thead><tbody>'+items.map(row).join('')+'</tbody></table></div><p class="small">'+
    L('Finish / deadline in ticks. ! marks a late job. Negative deltas finish earlier.','表格为完成拍数 / 截止拍数，! 表示超时。负数表示提前。')+'</p>':'')+
    '<p class="small">'+L('The pin stays in this tab until reload and is omitted from shared links.','固定方案仅保留至页面刷新，不包含在分享链接中。')+'</p>';
}
// One revolution = one complete plan. Draw actual job segments and keep the
// sweep hand in sync with the transport instead of using a decorative timer.
function renderDial(r){
  if(r!==displayedRun){
    const n=Math.max(1,...r.ticks.map(row=>row.length));
    const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
    const point=(t,radius)=>[radius*Math.sin(2*Math.PI*t/r.makespan),-radius*Math.cos(2*Math.PI*t/r.makespan)].map(x=>x.toFixed(3)).join(' ');
    const tracks=seq(n,k=>{
      const step=Math.min(17,53/n),radius=78-k*step;
      let svg='<circle r="'+radius+'" stroke="#375258" stroke-width="'+(step*.75)+'"/>';
      for(let start=0;start<r.makespan;){
        const task=r.ticks[start][k];let end=start+1;
        while(end<r.makespan&&r.ticks[end][k]===task)end++;
        if(task){
          const pad=Math.min(.07,r.makespan*.003);
          const span=end-start-2*pad;
          svg+='<path d="M'+point(start+pad,radius)+'A'+radius+' '+radius+' 0 '+(span>r.makespan/2?1:0)+' 1 '+point(end-pad,radius)+'" stroke="'+tint(task)+'" stroke-width="'+(step*.75)+'"/>';
        }
        start=end;
      }
      return svg;
    });
    $('dial').innerHTML=`<svg viewBox="0 0 470 224" fill="none" aria-hidden="true">
      <defs><radialGradient id="halo"><stop stop-color="#63dbbf" stop-opacity=".28"/><stop offset="1" stop-color="#68bfba" stop-opacity="0"/></radialGradient></defs>
      ${seq(106,i=>`<circle cx="${i*67%462}" cy="${(i*29+i*i*3)%222}" r="${.32+(i%10)/11}" fill="#e2ffef" opacity="${.25+i%4/9}"/>`)}
      <g transform="translate(264 112)">
      <ellipse rx="193" ry="113" fill="url(#halo)"/>
      <g stroke-width=".7"><ellipse rx="190" ry="44" transform="rotate(-17)" stroke="#91c5b8" opacity=".48"/>
      <ellipse rx="202" ry="49" transform="rotate(12)" stroke="#f5b27d" opacity=".64"/>
      <circle cx="172" cy="60" r="4" fill="#ffbb86"/>
      <circle r="103" stroke="#80b1ad" stroke-dasharray="170 6 121 36"/>
      ${seq(60,i=>`<path d="M0 -99v${i%5?4:9}" transform="rotate(${6*i})" stroke="${i%5?'#759997':'#ffd0a4'}"/>`)}</g>
      <circle r="87" fill="#0b222b"/>${tracks}
      <g id="dial-hand"><path d="M0 0V-92" stroke="#fff2cf" stroke-width="1.6"/><circle cy="-92" r="3.8" fill="#ffb887"/></g>
      <circle r="7" fill="#e6b888"/><circle r="3" fill="#143b40"/>
      </g></svg>`;
    displayedRun=r;
  }
  $('dial-hand').setAttribute('transform','rotate('+(360*pos/r.makespan)+')');
}

let tipTimer;
function say(msg){
  clearTimeout(tipTimer); $('toast').textContent=msg; $('toast').className='show';
  tipTimer=setTimeout(()=>$('toast').className='',3300);
}
function fresh(id){
  const a=Archive[id];
  return {id,cpu:a.cpu,tasks:a.tasks.map(r=>r.slice()),order:ids(a.tasks),changes:[],p:'manual',pre:true,q:2,w:[...Scheduler.defaultWeights]};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function original(){return same(s.tasks,Archive[s.id].tasks) && s.cpu===Archive[s.id].cpu && !s.changes.some(c=>c.cpu||c.extend)}
function loadHash(){
  const h=new URLSearchParams(location.hash.slice(1));
  pin=null;undoStack=[];
  s=fresh(valid(+h.get('case'),1,allCases.length)?+h.get('case'):15);
  jobKeys=caseKeys();
  if(!h.has('run')) return;
  try{
    const raw=h.get('run');
    if(raw.length>10000) throw Error();
    const x=JSON.parse(raw);
    if(x.w===undefined)x.w=[...Scheduler.defaultWeights];
    if(!Scheduler.validWeights(x.w))throw Error();
    const checkOrder=o=>Array.isArray(o)&&o.length===x.tasks.length&&new Set(o).size===o.length&&o.every(i=>valid(i,1,o.length));
    if(!valid(x.id,1,allCases.length)||!valid(x.cpu,1,12)||!valid(x.q,1,10)||typeof x.pre!=='boolean'||
       !policies.includes(x.p)||!Array.isArray(x.tasks)||!valid(x.tasks.length,1,40)||
       !x.tasks.every(r=>Array.isArray(r)&&r.length===3&&valid(r[0],0,99)&&valid(r[1],1,40)&&valid(r[2],1,160))||
       !checkOrder(x.order)||!Array.isArray(x.changes)||x.changes.length>30||
       !x.changes.every((c,i)=>valid(c.at,0,3000)&&(i===0||c.at>x.changes[i-1].at)&&
          (c.order===undefined||checkOrder(c.order))&&(c.cpu===undefined||valid(c.cpu,1,12))&&
          (c.extend===undefined||valid(c.extend.id,1,x.tasks.length)&&valid(c.extend.by,1,40)&&c.at>=x.tasks[c.extend.id-1][0]))) throw Error();
    s={id:x.id,cpu:x.cpu,tasks:x.tasks,q:x.q,pre:x.pre,p:x.p,w:x.w,order:x.order,changes:x.changes.map(({at,cpu,order,extend})=>({at,cpu,order,extend:extend&&{id:extend.id,by:extend.by}}))};
    jobKeys=caseKeys();
  }catch{say(L('Invalid link. Showing the original case.','链接无效，已载入原始关卡。'))}
}
function compute(){
  runs=Object.fromEntries(policies.map(p=>[p,Scheduler.run(s.tasks,s.cpu,p,
      {order:s.order,quantum:s.q,changes:s.changes,preempt:s.pre,weights:s.w})]));
}
function stop(){clearInterval(timer);timer=null}
function remember(){
  undoStack.push(JSON.stringify({s,jobKeys}));
  if(undoStack.length>60)undoStack.shift();
}
function commit(fn,keepTime=false){
  stop();remember();fn();
  if(!keepTime) pos=0;
  focusJob=null; render();
}
function at(t){
  const running={cpu:s.cpu,order:s.order};
  for(const c of s.changes)if(c.at<=t){
    if(c.order)running.order=c.order;
    if(c.cpu)running.cpu=c.cpu;
  }
  return running;
}
function eventChange(change){
  if(pos===0){
    if(change.cpu)s.cpu=change.cpu;
    if(change.order)s.order=change.order;
    if(!change.extend)return;
    change={extend:change.extend};
  }
  const entry=s.changes.find(c=>c.at===pos);
  if(entry) Object.assign(entry,change);
  else s.changes.push({at:pos,...change});
  s.changes.sort((a,b)=>a.at-b.at);
}
function moveOrder(order){
  if(!pos || pos>=runs[s.p].makespan || s.p!=='manual'){
    commit(()=>{s.p='manual';s.order=order;s.changes=s.changes.filter(c=>c.cpu||c.extend).map(({at,cpu,extend})=>({at,cpu,extend}))});
    return;
  }
  if(!roomForEvent())return;
  commit(()=>eventChange({order}),true);
  say(L('Queue changed at tick ','从此拍更新优先级 · ')+pos);
}
function roomForEvent(){
  if(!pos||s.changes.some(c=>c.at===pos)||s.changes.length<30)return true;
  say(L('30 events reached. Reset or undo a change.','最多 30 个事件，请重置或撤销。'));return false;
}
function selectCase(id){
  commit(()=>{s=fresh(id);jobKeys=caseKeys();oldPolicy=Archive[id].LLF.ok&&!Archive[id].EDF.ok?'EDF':'LLF';newPolicy=oldPolicy.toLowerCase()});
}
function render(){
  compute();
  pos=Math.min(pos,runs[s.p].makespan);
  document.documentElement.lang=zh?'zh-Hans':'en';
  document.title=L('TimeLab · Beat the scheduler','TimeLab · 调度挑战');
  $('links').innerHTML='<a href="#archive" data-action="history">'+L('2016 archive','2016 档案')+'</a>'+
     btn('help',L('How to play','玩法'),L('How to play','玩法'),'plain')+
     '<a class="source" href="'+repo+'" target="_blank" rel="noopener">'+I('git')+'GitHub</a>'+
     btn('lang',L('切换到中文','Switch to English'),L('中文','EN'),'lang');
  $('headline').innerHTML='<div class="kicker"><i></i> PROJECTEULER &nbsp; / &nbsp; 2016 — 2026</div><h1>'+
    L('Beat the <em>scheduler.</em>','你能赢过<em>调度器吗？</em>')+'</h1><p>'+
    L('Drag the jobs into order. Can you finish all '+s.tasks.length+' on time with '+s.cpu+(s.cpu===1?' core?':' cores?'),
      '拖动任务调整顺序。用 '+s.cpu+' 个核心，你能让 '+s.tasks.length+' 个任务都准时完成吗？')+'</p>';
  const cLabel=L('Case','关卡'),cpuLabel=L('Cores','核心'),control=(a,text,k,cls='')=>btn(a,text,I(k)+'<span>'+text+'</span>','compact '+cls);
  $('bar').innerHTML='<div class="fields"><label class="scenario"><select id="case" aria-label="'+cLabel+'">'+
    [15,1,3,4,12,18,...allCases.filter(id=>![15,1,3,4,12,18].includes(id))].map(i=>{
      const r=Archive[i];
      const title=({15:L('The tight squeeze','分秒必争'),1:L('Warm-up','热身'),3:L('A little slack','留点余地'),4:L('Four in parallel','四核并行'),12:L('Late arrivals','迟到的任务'),18:L('The long game','长短交错')})[i];
      return opt(i,cLabel+' '+pad(i)+'  ·  '+(title||r.cpu+L(' cores / ',' 核 / ')+r.tasks.length+L(' jobs',' 项')),s.id)
    }).join('')+'</select></label>'+
    '<label class="cores">'+cpuLabel+'<select id="cores" aria-label="'+cpuLabel+'">'+Array.from({length:12},(_,i)=>opt(i+1,i+1,s.cpu)).join('')+'</select></label>'+
    (!original()?'<span class="small custom">'+L('Edited','已修改')+'</span>':'')+'</div><div class="tools">'+
    btn('undo',L('Undo','撤销'),I('prev')+L('Undo','撤销'),'compact undo',undoStack.length?'':'disabled')+
    control('hint',L('Hint','提示'),'bulb')+control('reset',L('Reset','重置'),'reset')+control('share',L('Share','分享'),'link','share')+'</div>';
  const locale='?lang='+(zh?'zh':'en');
  $('modes').innerHTML='<a class="mode" href="challenge.html'+locale+'&case='+s.id+'"><b>'+L('01 · Solo challenge','01 · 自我挑战')+'</b><span>'+L('24 originals · daily · replay','24 道原题、每日挑战与复盘')+'</span></a>'+
    '<a class="mode" href="challenge.html'+locale+'#learn"><b>'+L('02 · Learn by predicting','02 · 互动课堂')+'</b><span>'+L('Which job runs next?','猜一猜下一拍轮到谁')+'</span></a>'+
    '<a class="mode" href="#workshop" data-action="workshop"><b>'+L('03 · Build a rule','03 · 算法工坊')+'</b><span>'+L('Test on every case','在全部关卡上统一测试')+'</span></a>'+
    '<a class="mode" href="resources.html'+locale+'"><b>'+L('04 · Resource lab','04 · 资源调度')+'</b><span>'+L('Sites, warehouses and lines','工地、仓库和生产线')+'</span></a>';
  renderQueue();renderPlot();renderPin();renderCompare();renderArchive();renderWorkshop();
  $('footer').innerHTML='<span>TimeLab &nbsp; / &nbsp; MingTAT</span><a href="'+repo+'">'+L('View source ↗','源代码 ↗')+'</a>';
}
function renderQueue(){
  const scroll=$('jobs')?.scrollTop||0;
  const order=at(pos).order;
  const heading=L('Your queue','你的队列');
  const titles=[L('Job','任务'),L('Arrival','到达'),L('Work','耗时'),L('Due','截止')];
  $('queue').innerHTML='<div class="row"><h2>'+heading+'</h2>'+btn('shuffle',L('Shuffle queue','打乱顺序'),I('shuffle'),'bare')+'</div>'+
    '<div class="labels job">'+titles.map(t=>'<span>'+t+'</span>').join('')+'</div><div id="jobs">'+order.map((id,i)=>{
       const r=s.tasks[id-1], late=runs.manual.finish[id-1]>r[2];
       return '<div class="job line" draggable="true" data-job="'+id+'"><button class="task" data-action="edit-'+id+'" title="'+L('Edit','编辑')+' T'+id+'"><i class="grip"></i><b style="background:'+tint(id)+'">T'+id+'</b></button>'+
          r.map((x,j)=>btn('edit-'+id,L('Edit','编辑')+' T'+id+' · '+titles[j+1]+' '+x,x,'number '+(j===2&&late?'late':''))).join('')+
          '<span class="move">'+btn('up-'+id,L('Move up','上移')+' T'+id,I('up'),'bare',i?'':'disabled')+
          btn('down-'+id,L('Move down','下移')+' T'+id,I('down'),'bare',i===order.length-1?'disabled':'')+'</span></div>'
     }).join('')+'</div><div class="queuefoot">'+btn('add',L('Add job','添加任务'),I('plus')+L('Add job','添加任务'),'add',s.tasks.length>=40?'disabled':'')+
       '<span class="small">'+L('Click a value to edit','点数值可修改')+'</span></div>';
  $('jobs').scrollTop=scroll;
}
const pct=(x,scale)=>(100*x/scale)+'%';
function chart(run,scale,jobs,live=false){
  const n=Math.max(1,...run.ticks.map(r=>r.length));
  const step=scale>120?Math.ceil(scale/30):scale>26?Math.ceil(scale/16):scale>12?2:1;
  const scaleLabels=[];
  for(let t=0;t<scale;t+=step)if(!t||scale-t>=step*.6)scaleLabels.push(t);
  scaleLabels.push(scale);
  const vlines=scaleLabels.map(t=>'<i style="left:'+pct(t,scale)+'"><span>'+t+'</span></i>').join('');
  let rows='';
  for(let k=0;k<n;k++){
    let blocks='';
    for(let i=0;i<run.makespan;){
      const id=run.ticks[i][k];
      let end=i+1;
      while(end<run.makespan&&run.ticks[end][k]===id)end++;
      if(id===undefined){
        blocks+='<div class="offline" style="left:'+pct(i,scale)+';width:'+pct(end-i,scale)+'"></div>';
      }else if(id){
        const due=jobs[id-1][2], late=end>due;
        const extra=late?'<i style="left:'+pct(Math.max(0,due-i),end-i)+'"></i>':'';
        const caption='T'+id+' · '+i+'–'+end+' · '+L('due ','截止 ')+due;
        const attr='style="left:'+pct(i,scale)+';width:'+pct(end-i,scale)+';--tint:'+tint(id)+'"';
        const face='<span>T'+id+'</span>'+extra;
        blocks+=live?btn('inspect-'+id,caption,face,'block '+(late?'miss':''),attr+' data-ref="'+id+'"'):
          '<div class="block" title="'+caption+'" '+attr+'>'+face+'</div>';
      }
      i=end;
    }
    rows+='<div class="track"><label>C'+(k+1)+'</label>'+blocks+'</div>';
  }
  let marks='';
  if(live){
    marks=s.changes.filter(c=>c.at<=scale).map(c=>'<div class="event" style="left:'+pct(c.at,scale)+'"></div>').join('')+
      '<div id="cursor" style="left:'+pct(pos,scale)+'"></div>';
  }
  return '<div class="viewport"><div class="graph" style="--min:'+Math.min(3500,scale*(live?35:24))+'px">'+
       '<div class="grid">'+vlines+'</div>'+rows+marks+'</div></div>';
}
function renderPlot(){
  const run=runs[s.p],miss=run.finish.flatMap((t,i)=>t>s.tasks[i][2]?[i+1]:[]);
  const scale=run.makespan;
  const txt=(digits,caption)=>'<div><b>'+digits+'</b><span>'+caption+'</span></div>';
  const actions=btn('previous',L('Back one tick','退一拍'),I('prev'),'bare','id="previous"')+
    btn('play',L('Play','播放'),I('play'),'play','id="play"')+btn('forward',L('Next tick','前进一拍'),I('next'),'bare','id="forward"');
  $('plot').innerHTML='<div class="row"><h2>'+L('Timeline','时间轴')+'</h2><select id="policy" aria-label="'+L('Schedule','调度方式')+'">'+policies.map(p=>opt(p,label(p),s.p)).join('')+'</select></div>'+
    '<div class="stats">'+txt(run.onTime+'<small> / '+s.tasks.length+'</small>',L('On time','按时完成'))+
    txt('<span class="'+(miss.length?'bad':'')+'">'+miss.length+'</span>',L('Late','超时'))+
    txt(run.wait.toFixed(1),L('Avg. wait','平均等待'))+txt(Math.round(100*run.util)+'%',L('Core usage','核心利用率'))+'</div>'+
    chart(run,scale,s.tasks,true)+'<div class="transport">'+actions+'<input id="seek" type="range" min="0" max="'+scale+'" value="'+pos+'" aria-label="'+L('Replay tick','回放进度')+'"><output id="clock"></output>'+
    '<select id="speed" aria-label="'+L('Playback speed','播放速度')+'">'+[.5,1,2,4].map(v=>opt(v,v+'×',speed)).join('')+'</select></div>'+
    '<div id="report" aria-live="polite"></div><div id="events"></div>'+
    '<div class="actions">'+btn('event',L('Intervene','中途干预'),I('adjust')+L('Intervene','中途干预'),'compact secondary')+
    btn('settings',L('Rules','规则设置'),L('Rules','规则设置')+' · '+(s.pre?L('Preemption on','允许抢占'):L('Preemption off','关闭抢占')),'plain rule')+'</div>';
  syncClock();
}
function syncClock(){
  const r=runs[s.p];
  renderDial(r);
  $('clock').textContent=pos+' / '+r.makespan;
  $('seek').value=pos;
  $('cursor').style.left=pct(pos,r.makespan);
  $('play').innerHTML=I(timer?'pause':'play');
  const control=timer?L('Pause','暂停'):pos===r.makespan?L('Replay','重新播放'):L('Play','播放');
  $('play').title=control;$('play').setAttribute('aria-label',control);
  $('previous').disabled=!pos;$('forward').disabled=pos===r.makespan;
  const view=$('plot').querySelector('.viewport'),cursor=$('cursor').getBoundingClientRect(),edge=view.getBoundingClientRect();
  if(cursor.left>edge.right-8||cursor.left<edge.left+8)view.scrollLeft+=cursor.left-edge.left-view.clientWidth*.4;
  const live=pos>0&&pos<r.makespan;
  const idsNow=r.ticks[pos]||[];
  const next=idsNow.filter(Boolean);
  const missed=r.finish.flatMap((t,i)=>t>s.tasks[i][2]?[i+1]:[]);
  const callout=$('report');
  callout.className=missed.length?'warning':'win';
  if(focusJob){
    const [a,,c]=s.tasks[focusJob-1],b=r.work[focusJob-1],end=r.finish[focusJob-1];
    callout.className='info';
    callout.innerHTML='<b>T'+focusJob+'</b> '+L('Arrives at '+a+', runs for '+b+', due at '+c+', finishes at '+end+'.','第 '+a+' 拍到达，耗时 '+b+' 拍，截止 '+c+'，完成于 '+end+'。')+
      btn('clear',L('Close','关闭'),I('close'),'bare');
  }else if(live){
    callout.className='info';
    callout.textContent=L('Tick '+pos+' → '+(pos+1)+'  ·  Running ','第 '+pos+' → '+(pos+1)+' 拍  ·  执行 ')+(next.map(i=>'T'+i).join(', ')||L('None','空闲'))+L('  ·  ','  ·  ')+r.finish.filter(x=>x<=pos).length+L(' finished',' 项已结束');
  }else if(missed.length){
    const list=missed.slice(0,4).map(i=>'T'+i).join(L(', ','、'))+(missed.length>4?'…':'');
    const id=missed[0];
    callout.innerHTML='<span class="stripe"></span><span><b>'+list+'</b> '+L('late. T'+id+' finishes at '+r.finish[id-1]+', due at '+s.tasks[id-1][2]+'.','超时。T'+id+' 在第 '+r.finish[id-1]+' 拍完成，截止为第 '+s.tasks[id-1][2]+' 拍。')+'</span>';
  }else{
    callout.innerHTML=I('check')+'<b>'+L('Every job made its deadline.','所有任务均准时完成。')+'</b>'+btn('nextcase',L('Next case','下一关'),L('Next case','下一关')+I('arrow'),'plain');
  }
  $('plot').querySelectorAll('[data-ref]').forEach(b=>{
    b.classList.toggle('active',!!focusJob&&+b.dataset.ref===focusJob);
    b.classList.toggle('dim',!!focusJob&&+b.dataset.ref!==focusJob);
  });
  $('events').innerHTML=s.changes.map((c,i)=>btn('remove-'+i,L('Remove change at ','移除干预 · ')+c.at,
    't'+c.at+' · '+[c.cpu?c.cpu+L(c.cpu===1?' core':' cores',' 核'):'',c.order?L('Priority','改顺序'):'',c.extend?'T'+c.extend.id+' +'+c.extend.by:''].filter(Boolean).join(' + ')+I('close'),'small')).join('');
}
function renderCompare(){
  const race=policies.slice(1).map(p=>runs.manual.onTime-runs[p].onTime);
  const wins=race.filter(d=>d>0).length,ties=race.filter(d=>d===0).length,losses=race.length-wins-ties;
  $('compare').innerHTML='<div class="row"><h2>'+L('Race the algorithms','和算法比一场')+'</h2><span class="small">'+L('Select a row to replay','点选一行回放')+'</span></div>'+
    '<div class="score head"><span>'+L('Strategy','策略')+'</span><span>'+L('On time','按时')+'</span><span>'+L('Late','超时')+'</span><span>'+L('Avg. wait','平均等待')+'</span><span>'+L('Usage','利用率')+'</span><span>'+L('Ticks','总拍数')+'</span></div>'+
    policies.map(p=>{
      const r=runs[p];
      return btn('policy-'+p,label(p)+' · '+detail(p),
        '<span><b>'+label(p)+'</b><small>'+detail(p)+'</small></span>'+
        '<span class="rating"><b>'+r.onTime+'/'+s.tasks.length+'</b><i style="--ratio:'+pct(r.onTime,s.tasks.length)+'"></i></span><span class="'+(r.onTime===s.tasks.length?'good':'bad')+'">'+(s.tasks.length-r.onTime)+'</span><span>'+r.wait.toFixed(2)+'</span><span>'+Math.round(r.util*100)+'%</span><span>'+r.makespan+'</span>'+I('arrow'),
        'score'+(s.p===p?' picked':''),'aria-pressed="'+(s.p===p)+'"')
    }).join('')+'<p><b>'+L('Your queue by on-time count · '+wins+' W / '+ties+' D / '+losses+' L','按准时任务数比较，你的队列 '+wins+' 胜 / '+ties+' 平 / '+losses+' 负')+'</b></p><p class="small">'+
    L('All runs get the same jobs, extensions and core changes. Only your queue uses manual priorities. Edit the custom weights in Rules.','各组的任务、延长工时和核心变动相同。只有手动队列采用你的优先级调整。可在「规则设置」中修改自定义权重。')+'</p>';
}
function renderArchive(){
  const record=Archive[s.id], before=Scheduler.legacy(record,oldPolicy);
  const now=Scheduler.run(record.tasks,record.cpu,newPolicy);
  const max=Math.max(before.makespan,now.makespan);
  const display=(run,tag,vs,isOld)=>{
    const missing=run.finish.filter(x=>x===null).length;
    return '<article class="sheet"><div class="row"><h3>'+tag+'</h3>'+vs+'</div>'+chart(run,max,record.tasks)+
      '<strong>'+run.onTime+' / '+record.tasks.length+' '+L('on time','按时')+'</strong><p>'+
      (isOld?(missing?L('Java stopped at the first rejection. '+missing+' jobs were left unscheduled.','Java 在首次拒绝时停止，还有 '+missing+' 项未排。'):L('Java scheduled every job without interrupting a running job.','Java 在不中断任何运行中任务的情况下排完全部任务。')):L('Reconsiders ready jobs on each tick. Late jobs run to completion.','每拍重新选择已到达的任务，迟到的任务也会执行完。'))+'</p></article>';
  };
  const selects=(name,list,selected)=>'<select id="'+name+'" aria-label="'+(name==='oldPolicy'?'2016':'2026')+'">'+list.map(a=>opt(a,a.toUpperCase(),selected)).join('')+'</select>';
  const intro=L('The repository is named ProjectEuler. These challenges come from a separate scheduling experiment. The 2016 Java code ran again on all 41 original files (24 distinct workloads). Pick a case to compare the archived rules with a preemptive scheduler.','ProjectEuler 是仓库名。这里的关卡来自独立的调度实验，与官方题库无关。我用 2016 年仓库里的 Java 代码重新跑了 41 个原始文件（24 组不同的数据）。选一关，对比旧规则与允许抢占的新算法。');
  const note=s.id===15&&oldPolicy==='LLF'&&newPolicy==='llf'?
    L('At tick 4, T3 and T4 each have one tick left. T5 and T6 are due at tick 5. Modern LLF pauses the long jobs, finishes the short ones, then resumes T3 and T4. The Java run committed to the long jobs and rejected T5.','到第 4 拍，T3、T4 各剩一拍，T5、T6 却必须在第 5 拍结束时或之前完成。新版 LLF 先暂停长任务，完成两项短任务，再恢复长任务。旧版把长任务一路排到第 5 拍，排不进 T5。'):
    L('The archived scheduler sorts once, then assigns jobs in rotation. Algorithm A also tries swapping a previously placed job. The newer EDF and LLF reconsider priorities as jobs arrive.','旧程序先排序，再轮流给各核心分配任务。算法 A 还尝试与已排的任务交换。新版 EDF 和 LLF 会随任务到达重新决定优先级。');
  $('archive').innerHTML='<div class="kicker">2016 &nbsp; → &nbsp; 2026</div><div class="row"><h2>'+L('Same input, ten years apart.','同一组数据，十年之后。')+'</h2><a class="small" href="'+origin2016+'" target="_blank" rel="noopener">'+L('Original Java ↗','原始 Java ↗')+'</a></div><p>'+intro+'</p>'+
    '<div class="cases">'+Object.keys(Archive).map(i=>btn('case-'+i,L('Case ','关卡 ')+i,pad(i),s.id==i?'current':'','aria-pressed="'+(s.id==i)+'"')).join('')+'</div>'+
    '<div class="row"><a class="filename" target="_blank" rel="noopener" href="'+origin2016.replace('/tree/','/blob/')+'/'+record.file+'">'+record.file+' ↗</a>'+
    '<span class="small">'+L('Original inputs only · edits excluded','仅使用原始输入，不含编辑')+'</span></div>'+
    '<div class="pair">'+display(before,L('2016 · Java replay','2016 · Java 复现'),selects('oldPolicy',['EDF','LLF','A'],oldPolicy),true)+
    display(now,L('2026 · Live run','2026 · 实时计算'),selects('newPolicy',['edf','llf'],newPolicy),false)+'</div>'+
    '<p class="note">'+note+'</p>'+archiveEvidence(record,before,now)+btn('try',L('Try this case','试试这一关'),L('Try this case','试试这一关')+I('arrow'),'primary');
}
function modal(title,body,submit,apply){
  stop();syncClock();
  const box=$('box');
  box.innerHTML='<form id="form"><div class="row"><h2 id="title">'+title+'</h2>'+btn('close',L('Close','关闭'),I('close'),'bare')+'</div>'+body+
    (submit?'<button type="submit" class="primary">'+submit+'</button>':'')+'</form>';
  box.setAttribute('aria-labelledby','title');
  $('form').onsubmit=e=>{
    e.preventDefault();
    if(apply&&apply(new FormData(e.target))===false)return;
    box.close();
  };
  if(!box.open) box.showModal();
}
function number(name,label,value,min,max){
  return '<label>'+label+'<input type="number" name="'+name+'" required min="'+min+'" max="'+max+'" value="'+value+'"></label>';
}
function addJob(row){
  const id=s.tasks.push(row);
  jobKeys.push('extra-'+(++addedCount));
  s.order.push(id);
  for(const c of s.changes)if(c.order)c.order.push(id);
  return id;
}
function edit(id){
  const data=id?s.tasks[id-1]:[Math.min(pos,99),1,Math.min(160,pos+2)];
  modal(id?L('Edit T','编辑 T')+id:L('Add a job','添加任务'),
    '<p>'+L('All values are in ticks. A job finishing exactly at its deadline is on time.','所有数值以拍为单位，恰好在截止时刻完成也算准时。')+'</p><div class="numbers">'+
    number('arrival',L('Arrival','到达'),data[0],0,99)+number('work',L('Work','耗时'),data[1],1,40)+number('due',L('Due','截止'),data[2],1,160)+'</div>'+
    (id&&s.tasks.length>1?btn('delete-'+id,L('Delete job','删除任务'),L('Delete T','删除 T')+id,'plain late'):''),
    L('Apply','应用'),fd=>{
      const row=['arrival','work','due'].map(k=>Number(fd.get(k)));
      commit(()=>{
        if(id){
          s.tasks[id-1]=row;
          for(const c of s.changes)if(c.extend?.id===id&&c.at<row[0])delete c.extend;
          s.changes=s.changes.filter(c=>c.extend||c.cpu||c.order);
        }
        else addJob(row);
      });
    });
}
function settings(){
  modal(L('Scheduling rules','调度规则'),
    '<label class="checkbox"><input type="checkbox" name="pre" '+(s.pre?'checked':'')+'>'+L('Allow preemption','允许抢占')+'</label><p>'+
    L('Applies to your queue, EDF, LLF and Custom. FCFS and SJF run to completion. Losing a core always interrupts its job.','适用于手动队列、EDF、LLF 和自定义策略。FCFS 和 SJF 会连续运行至完成。移除核心会强制中断其任务。')+'</p>'+
    number('q',L('Round robin · ticks per turn','轮转调度 · 时间片长度'),s.q,1,10)+
    '<h3>'+L('Custom weights · 0–9','自定义权重 · 0–9')+'</h3><div class="numbers">'+
    number('slack',L('Slack','宽裕时间'),s.w[0],0,9)+number('left',L('Work left','剩余耗时'),s.w[1],0,9)+number('wait',L('Wait so far','已等待'),s.w[2],0,9)+'</div><p>'+
    L('Lowest score first. Add weighted slack and work left, then subtract weighted wait. Slack is time until the deadline minus work left.','宽裕时间和剩余耗时分别乘以权重，相加后减去加权等待时间。分数越低越优先。宽裕时间等于离截止还有几拍减去剩余耗时。')+'</p><p>'+
    L('Changing weights selects Custom. Try 1 / 0 / 0 for LLF or 1 / 1 / 0 for EDF.','改动权重会切换至自定义策略。试试 1 / 0 / 0 复现 LLF，或 1 / 1 / 0 复现 EDF。')+'</p>',
    L('Apply','应用'),fd=>commit(()=>{
      s.q=Number(fd.get('q'));s.pre=fd.has('pre');
      const weights=['slack','left','wait'].map(k=>Number(fd.get(k)));
      if(!same(s.w,weights)){s.w=weights;s.p='custom'}
    }));
}
function intervene(){
  const target=pos&&pos<runs[s.p].makespan?pos:Math.floor(runs[s.p].makespan/2);
  modal(L('Change the plan','中途干预'),'<p>'+L('Pick a tick. Change the number of available cores or send one job to the front of your queue. Changes last until replaced.','选择生效时刻。调整可用核心数，或让一个任务插到队首。变更一直生效，直到下一次同类调整。')+'</p>'+
    number('when',L('At tick','生效时刻'),target,0,runs[s.p].makespan-1)+
    '<label>'+L('Available cores','可用核心')+'<select name="count">'+opt(0,L('Keep current','保持不变'),0)+Array.from({length:12},(_,i)=>opt(i+1,i+1)).join('')+'</select></label>'+
    '<label>'+L('Top priority · manual queue only','最高优先级 · 只影响手动队列')+'<select name="first">'+opt(0,L('No change','保持不变'),0)+
    (s.tasks.length<40?opt(-1,L('New urgent job · 1 tick, due next tick','新增紧急任务 · 耗时 1 拍，下拍到期')):'')+
    ids(s.tasks).map(i=>opt(i,'T'+i)).join('')+'</select></label>'+
    '<div class="numbers"><label>'+L('Extend job','延长任务')+'<select name="extend">'+opt(0,L('None','无'),0)+ids(s.tasks).map(i=>opt(i,'T'+i)).join('')+'</select></label>'+
    number('extra',L('Extra ticks','新增拍数'),1,1,40)+'</div><p class="small">'+
    L('Extra work becomes known at the selected tick. If a competing rule already finished the job, it receives a follow-up at that tick.','新增工作量从指定时刻才生效。其他策略如果已完成这项任务，会在该拍收到追加工作。')+'</p>'+
    '<div class="late" id="error" role="alert"></div>',L('Simulate change','模拟变化'),fd=>{
      const tick=+fd.get('when'),cpu=+fd.get('count'),id=+fd.get('first');
      const more=+fd.get('extend'),by=+fd.get('extra');
      if(more&&(!valid(by,1,40)||s.tasks[more-1][0]>tick||runs[s.p].finish[more-1]<=tick)){
        $('error').textContent=L('Extend a job that has arrived and is unfinished at that tick.','请选择在该拍已经到达且未结束的任务。');return false
      }
      if(more&&s.changes.some(c=>c.at===tick&&c.extend)){
        $('error').textContent=L('Remove the previous extension at that tick first.','请先移除该拍已有的延长事件。');return false
      }
      if(id>0&&s.p!=='manual'){
        $('error').textContent=L('To change manual priorities, first select Your queue.','请先切换到手动队列再调整优先级。');return false
      }
      if(!cpu&&!id&&!more){$('error').textContent=L('Choose at least one change.','请至少选择一种变化。');return false}
      if((tick||more)&&!s.changes.some(c=>c.at===tick)&&s.changes.length>=30){$('error').textContent=L('Remove a change first.','请先移除一项干预。');return false}
      if(id===-1&&tick>99){$('error').textContent=L('New jobs can arrive up to tick 99.','新增任务最晚在第 99 拍到达。');return false}
      commit(()=>{
        pos=tick;
        const change={};
        if(cpu)change.cpu=cpu;
        if(more)change.extend={id:more,by};
        if(id){
          const first=id===-1?addJob([tick,1,tick+1]):id;
          change.order=[first,...at(tick).order.filter(x=>x!==first)];
        }
        eventChange(change);
      },true);
    });
}
function hint(){
  const ranked=[...policies.slice(1)].sort((a,b)=>runs[b].onTime-runs[a].onTime);
  const better=runs[ranked[0]].onTime>runs.manual.onTime;
  const easy=s.id===15&&original()&&!s.changes.length;
  const impossible=s.tasks.findIndex(([a,b,d])=>a+b>d);
  let body;
  if(easy) body=L('T5 and T6 each need only one tick. Their deadline comes before T3 and T4. Where could you fit both short jobs?','T5 和 T6 都只需要一拍，截止时间又比 T3 和 T4 早。能把这两个短任务放到哪里？');
  else if(impossible>=0)body=L('T'+(impossible+1)+' needs more time than its entire arrival-to-deadline window. Even a dedicated core will be too late.','T'+(impossible+1)+' 所需时间超过到达和截止之间的间隔，独占一个核心也来不及。');
  else if(better)body=L('Try '+label(ranked[0])+'. Notice which job runs first when two jobs compete for a core.','试试 '+label(ranked[0])+'，观察两个任务争用核心时谁先运行。');
  else body=L('Look at the jobs with the least time to spare. Try keeping a core free for them as soon as they arrive. Some workloads have no perfect schedule.','先看剩余宽裕时间最少的任务，尽量让它们一到达就能开工。并非每组任务都能全部准时完成。');
  modal(L('A small hint','一点提示'),'<p>'+body+'</p>'+(easy?'<details><summary>'+L('Show one solution','查看一种解法')+'</summary><p>T1 → T2 → T5 → T6 → T3 → T4</p>'+btn('solve',L('Try this order','应用顺序'),L('Try this order','应用顺序'),'primary')+'</details>':'') );
}
function help(){
  modal(L('How to play','怎么玩'),'<ol>'+[
    L('Move a job up the queue by dragging or using the arrows. The first ready jobs take the available cores.','拖动或点击上下箭头调整任务优先级。已到达的任务按队列顺序占用空闲核心。'),
    L('Arrival is the first tick a job can run. Work is the number of ticks it needs. Due is the last acceptable finish time. Each job can use only one core at a time.','到达是最早开工时刻，耗时是需要的拍数，截止是最晚完工时刻。每项任务同时只能占用一个核心。'),
    L('C1 and C2 are cores. The striped part of a block is late. Select a block for details. Scores describe the whole schedule, even during replay.','C1、C2 代表不同核心。斜线表示超时部分，点击色块查看详情。回放时分数仍按完整排程显示。'),
    L('Pause mid-run and move a job to change priorities from that tick onward. At the start or finish, a move rewrites the whole order. Undo restores the previous plan.','中途暂停后调整队列，从该拍开始变更。开头或结尾调整会重排整个队列。可以撤销。'),
    L('Average wait includes pauses. Usage is work divided by available core time. Try the other strategies or visit the original Java cases below.','平均等待包括中断时间。利用率是工作量除以全部可用核心时间。可以切换其他策略，或到下方复现旧 Java 测试。')
  ].map(x=>'<li>'+x+'</li>').join('')+'</ol>');
}
async function share(){
  const url=location.href.split(/[?#]/)[0]+'?lang='+(zh?'zh':'en')+'#run='+encodeURIComponent(JSON.stringify(s));
  try{
    if(location.protocol==='file:') throw Error();
    await navigator.clipboard.writeText(url);say(L('Schedule link copied','排程链接已复制'));
  }catch{
    modal(L('Copy this schedule link','复制排程链接'),'<textarea readonly aria-label="URL"></textarea>');
    const area=$('box').querySelector('textarea');
    area.value=url.replace(/^file:.*?\?lang=/,'https://mingtat.github.io/ProjectEuler/?lang=');area.select();
  }
}
function go(dest){
  $(dest).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
function seek(time){
  const previous=at(pos).order;
  pos=Math.min(runs[s.p].makespan,Math.max(0,time));focusJob=null;
  if(pos>=runs[s.p].makespan)stop();
  if(previous!==at(pos).order)renderQueue();
  syncClock();
}
function play(){
  if(timer){stop();syncClock();return}
  if(pos>=runs[s.p].makespan) seek(0);
  focusJob=null;
  timer=setInterval(()=>seek(pos+1),650/speed);
  syncClock();
}
function move(id,index,keyboard){
  const order=at(pos).order.slice(),start=order.indexOf(id);
  if(index===start||start<0||index<0||index>=order.length)return;
  order.splice(start,1); order.splice(index,0,id);
  moveOrder(order);
  const target=$('jobs').querySelector('[data-job="'+id+'"]');
  if(keyboard)target.querySelector('[data-action="edit-'+id+'"]').focus({preventScroll:true});
  target.scrollIntoView({block:'nearest'});
  target.classList.add('moved');
}
function changePolicy(p){
  stop();focusJob=null;pos=0;s.p=p;render();
}
document.addEventListener('click',e=>{
  const control=e.target.closest('[data-action]');
  if(!control||control.disabled)return;
  e.preventDefault();
  const [action,key]=control.dataset.action.split('-'),i=+key;
  switch(action){
    case 'lang':
      zh=!zh;
      if(location.protocol.startsWith('http')){
        const url=new URL(location.href);
        url.searchParams.set('lang',zh?'zh':'en');
        history.replaceState(null,'',url);
      }
      render();break;
    case 'help':help();break;
    case 'close':$('box').close();break;
    case 'home':go('bar');break;
    case 'history':go('archive');break;
    case 'workshop':go('workshop');break;
    case 'benchmark':benchmark();break;
    case 'hint':hint();break;
    case 'pin':pin=snapshot();renderPin();break;
    case 'unpin':pin=null;renderPin();break;
    case 'restore':if(pin)commit(()=>{s=JSON.parse(pin.plan);jobKeys=pin.jobs.map(j=>j.key)});break;
    case 'undo':if(undoStack.length){stop();({s,jobKeys}=JSON.parse(undoStack.pop()));focusJob=null;pos=0;render()}break;
    case 'reset':selectCase(s.id);break;
    case 'share':share();break;
    case 'edit':edit(i);break;
    case 'add':edit();break;
    case 'case':selectCase(i);go('archive');break;
    case 'try':if(!original()||s.changes.length||!same(s.order,ids(s.tasks))||s.p!=='manual')selectCase(s.id);go('bar');break;
    case 'nextcase':selectCase(s.id%allCases.length+1);go('bar');break;
    case 'delete':{
      $('box').close();
      const renumber=list=>list.filter(x=>x!==i).map(x=>x>i?x-1:x);
      commit(()=>{s.tasks.splice(i-1,1);jobKeys.splice(i-1,1);s.order=renumber(s.order);for(const c of s.changes){
        if(c.order)c.order=renumber(c.order);
        if(c.extend?.id===i)delete c.extend;
        else if(c.extend?.id>i)c.extend.id--;
      }
      s.changes=s.changes.filter(c=>c.order||c.cpu||c.extend)});
      break;
    }
    case 'solve':$('box').close();seek(0);moveOrder([1,2,5,6,3,4]);break;
    case 'up':case 'down':move(i,at(pos).order.indexOf(i)+(action==='up'?-1:1),!e.detail);break;
    case 'shuffle':{
      const order=at(pos).order.slice();
      for(let j=order.length-1;j>0;j--){
        const index=Math.floor(Math.random()*(j+1));
        [order[index],order[j]]=[order[j],order[index]];
      }
      moveOrder(order);break;
    }
    case 'play':play();break;
    case 'previous':case 'forward':stop();seek(pos+(action==='previous'?-1:1));break;
    case 'inspect':case 'clear':stop();focusJob=i&&focusJob!==i?i:null;syncClock();break;
    case 'event':intervene();break;
    case 'settings':settings();break;
    case 'remove':commit(()=>{s.changes.splice(i,1)});break;
    case 'policy':changePolicy(key);go('plot');break;
  }
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='case')selectCase(+value);
  if(id==='cores')commit(()=>{s.cpu=+value;s.changes=s.changes.filter(c=>c.order||c.extend).map(({at,order,extend})=>({at,order,extend}))});
  if(id==='policy')changePolicy(value);
  if(id==='oldPolicy'){oldPolicy=value;renderArchive()}
  if(id==='newPolicy'){newPolicy=value;renderArchive()}
  if(id==='speed'){speed=+value;if(timer){stop();play()}}
});
$('plot').addEventListener('input',e=>{if(e.target.id==='seek'){stop();seek(+e.target.value)}});
$('queue').addEventListener('keydown',e=>{
  const item=e.target.closest('[data-job]');
  if(item&&['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();
    const id=+item.dataset.job;
    move(id,at(pos).order.indexOf(id)+(e.key==='ArrowUp'?-1:1),true);
  }
});
let drag=null;
function dragStart(row){
  stop();syncClock();drag=+row.dataset.job;row.classList.add('dragging');
}
function dragOver(row){
  document.querySelectorAll('.target').forEach(el=>el.classList.remove('target'));
  if(row&&drag&&+row.dataset.job!==drag)row.classList.add('target');
}
function endDrag(row){
  const id=drag;drag=null;dragOver(null);
  document.querySelectorAll('.dragging').forEach(el=>el.classList.remove('dragging'));
  if(id&&row)move(id,at(pos).order.indexOf(+row.dataset.job));
}
$('queue').addEventListener('dragstart',e=>{
  const row=e.target.closest('[data-job]');
  if(!row)return;
  dragStart(row);e.dataTransfer.setData('text/plain','T'+drag);e.dataTransfer.effectAllowed='move';
});
$('queue').addEventListener('dragover',e=>{if(drag){e.preventDefault();dragOver(e.target.closest('[data-job]'))}});
$('queue').addEventListener('drop',e=>{e.preventDefault();endDrag(e.target.closest('[data-job]'))});
document.addEventListener('dragend',()=>endDrag(null));
const touchRow=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-job]');
$('queue').addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||!e.target.closest('.grip'))return;
  e.preventDefault();$('queue').setPointerCapture(e.pointerId);dragStart(e.target.closest('[data-job]'));
});
$('queue').addEventListener('pointermove',e=>{if(drag&&$('queue').hasPointerCapture(e.pointerId))dragOver(touchRow(e))});
$('queue').addEventListener('pointerup',e=>{if(drag&&$('queue').hasPointerCapture(e.pointerId))endDrag(touchRow(e))});
$('queue').addEventListener('pointercancel',e=>{if(e.pointerType!=='mouse')endDrag(null)});
window.addEventListener('hashchange',()=>{stop();pos=0;focusJob=null;loadHash();render()});
loadHash();render();
if(location.hash==='#archive')go('archive');
if(location.hash==='#workshop')go('workshop');

function archiveEvidence(record, before, now){
  const blob=origin2016.replace('/tree/','/blob/')+'/';
  const link=(url,title)=>'<a target="_blank" rel="noopener" href="'+url+'">'+title+' ↗</a>';
  const line=record[oldPolicy].line;
  const runner=blob+'src/com/rts/scheduling/TestScheduling.java';
  const fmt=x=>x===null?L('Not assigned','未排入'):String(x);
  const row=t=>t?.filter(Boolean).map(i=>'T'+i).join(' · ')||'—';
  const length=Math.max(before.makespan,now.makespan);
  let tick=0;
  while(tick<length&&same(before.ticks[tick],now.ticks[tick]))tick++;
  const delta=tick===length?L('Both traces put the same job on each core at every tick.','每一拍在各核心上的任务都相同。'):
    L('First difference at tick ','首次不同在第 ')+tick+L(' · Java ',' 拍 · Java ')+row(before.ticks[tick])+L(' · Live ',' · 新版 ')+row(now.ticks[tick]);
  return '<details class="evidence"><summary>'+L('Compare every finish and verify the source','逐项核对完成时间和原始记录')+'</summary>'+
    '<p>'+delta+'</p><div class="matrix"><table><thead><tr>'+
    [L('Task','任务'),L('Release','到达'),L('Work','耗时'),L('Due','截止'),'2016 '+oldPolicy,'2026 '+newPolicy.toUpperCase()].map(t=>'<th scope="col">'+t+'</th>').join('')+
    '</tr></thead><tbody>'+record.tasks.map((j,i)=>'<tr><td>T'+(i+1)+'</td>'+j.map(x=>'<td>'+x+'</td>').join('')+
    '<td>'+fmt(before.finish[i])+'</td><td class="'+(now.finish[i]>j[2]?'bad':'good')+'">'+fmt(now.finish[i])+'</td></tr>').join('')+'</tbody></table></div>'+
    '<p>'+L('Other files with the same inputs','数据相同的其他文件')+' · '+((record.also||[]).map(f=>link(blob+f,f)).join(' · ')||'—')+'</p>'+
    '<p>'+L('The 2016 log file is empty. TestScheduling disables logging. The transcript below is a fresh run of the archived Java code on 41 original files, with identical workloads grouped into 24 cases.','2016 年的日志文件是空的，TestScheduling 关闭了日志。下面的记录由旧 Java 源码重新运行 41 个文件产生。输入相同的文件合并后共 24 关。')+'</p>'+
    '<p class="small">'+link(blob+'log/log.txt',L('2016 empty log','2016 空日志'))+' · '+link(runner+'#L14','TestScheduling.java')+' · '+
    link(blob+'src/com/rts/scheduling/Scheduling.java#L'+({A:110,LLF:198,EDF:285}[oldPolicy]),'Java '+oldPolicy)+' · '+
    link(repo+'/blob/master/docs/java-replay.txt#L'+line+'-L'+(line+record.cpu),L('2026 Java transcript','2026 复跑记录'))+' · '+
    link(repo+'/blob/master/docs/engine.js',L('New engine','新引擎'))+'</p>'+
    '<h3>'+L('Why the old per-file timings grow','旧版的逐文件耗时为什么会越跑越长')+'</h3><p>'+
    L('TestScheduling keeps a running sum across files, then divides by 1,000 for each file. Suppose two files each take 10 ms for 1,000 runs. The second line shows 0.020 ms, twice its actual 0.010 ms. The overall average uses the total run count. ','TestScheduling 把不同文件的耗时一直累加，每个文件却都除以 1,000。假设两个文件各跑 1,000 次都花了 10 毫秒，第二行会显示 0.020 毫秒，实际单次均值为 0.010 毫秒。最后的总平均使用了全部运行次数。')+
    link(runner+'#L67-L120',L('Inspect the loop','查看计时循环'))+' · '+link(repo+'/blob/master/tools/benchmark.js',L('Separate case timings','新版逐关计时'))+'</p></details>';
}
function renderWorkshop(){
  $('workshop').innerHTML='<div class="kicker">OPEN LAB　/　24</div><h2>'+L('Run your own scheduling rule','让自己的算法参加比赛')+'</h2><p>'+
    L('Change the weights in Rules above. Compare the arrow-function example below with your own rule and the built-ins. The benchmark reuses the original cases and your current quantum and preemption setting. Manual orders, edited jobs and interventions are excluded.','在上方规则设置中调整权重，再对照内置策略和下方的扩展示例。批量测试使用全部原始关卡及当前时间片和抢占设置，排除手动调序、编辑和干预。')+'</p>'+
    '<pre><code>srtf: {\n  name: ["Shortest remaining time", "最短剩余时间"],\n  preempt: true,\n  score: job =&gt; job.left\n}</code></pre><div class="pinbuttons">'+
    btn('benchmark',L('Run all 24 cases','测试全部 24 关'),L('Run all 24 cases','测试全部 24 关'),'primary')+
    '<a href="'+repo+'/blob/master/docs/policies.js" target="_blank" rel="noopener">policies.js ↗</a><a href="'+repo+'/blob/master/README.md#add-a-rule" target="_blank" rel="noopener">'+L('Contributor guide ↗','添加算法教程 ↗')+'</a></div><div id="benchresults" aria-live="polite"></div>';
}
function benchmark(){
 const results=policies.slice(1).map(policy=>{
   const runs=Object.values(Archive).map(({tasks,cpu})=>Scheduler.run(tasks,cpu,policy,{weights:s.w,preempt:s.pre,quantum:s.q}));
   const count=runs.reduce((n,r)=>n+r.finish.length,0);
   const total=runs.reduce((n,r)=>n+r.onTime,0);
   const wait=runs.reduce((n,r)=>n+r.wait*r.finish.length,0)/count;
   const complete=runs.filter(r=>r.onTime===r.finish.length).length;
   const busy=runs.reduce((n,r)=>n+r.work.reduce((a,b)=>a+b,0),0);
   const capacity=runs.reduce((n,r)=>n+r.ticks.reduce((a,b)=>a+b.length,0),0);
   return '<tr><td>'+label(policy)+'</td><td>'+complete+' / '+runs.length+'</td><td>'+total+' / '+count+'</td><td>'+(count-total)+'</td><td>'+wait.toFixed(2)+'</td><td>'+(100*busy/capacity).toFixed(1)+'%</td></tr>';
 });
 $('benchresults').innerHTML='<div class="matrix"><table><thead><tr>'+[L('Rule','策略'),L('All on time','全部准时关卡'),L('On time','准时'),L('Missed','逾期'),L('Mean wait','平均等待'),L('Usage','利用率')].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+results.join('')+'</tbody></table></div>';
}

