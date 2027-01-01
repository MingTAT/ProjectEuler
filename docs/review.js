// Synchronized replay uses recorded plans, without inventing past attempts.
const Review=(()=>{
  'use strict';
  let tick=0,interval=null,lanes=[],length=0,other=null,policy='llf',java='LLF';
  const entry=uid=>runs.find(x=>x.uid===uid);
  const time=row=>new Date(row.start).toLocaleString(zh?'zh-CN':'en-GB',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const duration=row=>{
    const n=Math.floor(Journal.clock(row)/1000);
    return pad(Math.floor(n/60))+':'+pad(n%60);
  };
  const outcomes=()=>({
    draft:L('In progress','未完成'),partial:L('Restarted','已重试'),failed:L('Late','超时'),
    solved:L('On time','准时'),won:L('Passed','过关'),proof:L('Proof','证明成立'),invalid:L('Try another proof','证明不足')
  });
  const describe=row=>time(row)+' · '+labels()[row.series]+(row.series==='daily'?' '+row.day:
    row.series==='create'?'':' #'+pad(row.id))+' · '+row.r.cpu+L(' cores',' 核')+
    (row.series==='beat'?' · '+row.rule.toUpperCase():'')+' · '+outcomes()[row.outcome];
  function stop(){
    clearInterval(interval);interval=null;
    if($('togglePlay'))$('togglePlay').textContent=L('Play','播放');
  }
  function reset(){stop();tick=0;other=null;lanes=[];length=0}
  const eq=row=>Journal.key(row.r)===Journal.key(puzzle);
  function replay(row){
    const {r}=row;
    const past=runs.slice(0,runs.indexOf(row)).filter(x=>eq(x)&&x.ticks.length).reverse();
    const prev=past.find(x=>x.uid===other)||past[0];
    const same=original&&puzzle.cpu===original.cpu;
    const current=race?rule:policy;
    lanes=[];
    const player=(x,name)=>{
      const trial=Solo.audit(r,x.ticks);
      return {name:name+' · '+time(x),ticks:x.ticks,wait:trial.wait,onTime:trial.onTime,
         done:trial.done,util:trial.usage,finish:trial.finish};
    };
    const machine=(name,run)=>({name,ticks:run.ticks,wait:run.wait===null?null:Math.round(run.wait*r.tasks.length),
        done:run.finish.filter(x=>x!==null).length,onTime:run.onTime,util:run.util,finish:run.finish});
    lanes.push(player(row,L('You','这次')));
    if(prev)lanes.push(player(prev,L('Earlier','过去')));
    if(same)lanes.push(machine('2016 · Java '+java,Scheduler.legacy(original,java)));
    lanes.push(machine(L('Simulator · ','模拟器 · ')+current.toUpperCase(),Scheduler.run(r.tasks,r.cpu,current)));
    const difference=prev?Puzzles.difference(row.ticks,prev.ticks):null;
    tick=difference??0;
    length=Math.max(...lanes.map(x=>x.ticks.length));
    let delta='';
    if(prev){
      delta=difference===null?L('Both of your traces are identical.','两次每一拍的任务选择都一致。'):
        L('First change at tick ','首次不同在第 ')+difference+L('. Previous ',' 拍。此前 ')+
        (prev.ticks[difference]?jobList(prev.ticks[difference]):'—')+' → '+(row.ticks[difference]?jobList(row.ticks[difference]):'—')+'. ';
      if(lanes[0].wait!==null&&lanes[1].wait!==null){
        const diff=lanes[0].wait-lanes[1].wait;
        const changes=lanes[0].finish.flatMap((f,i)=>{
          const d=f-lanes[1].finish[i];
          return d?['T'+(i+1)+' '+(d>0?'+':'')+d]:[];
        });
        delta+=L(' Total wait ',' 总等待 ')+lanes[1].wait+' → '+lanes[0].wait+
          ' ('+(diff>0?'+':'')+diff+')'+(changes.length?L('. Change by job ','。分任务变化 ')+changes.join(' · '):'');
      }
    }
    const metric=(name,p)=>'<tr><td>'+name+'</td><td>'+p.onTime+'/'+r.tasks.length+'</td><td>'+(p.done-p.onTime)+'</td><td>'+
      (r.tasks.length-p.done)+'</td><td>'+(p.wait??'—')+'</td><td>'+(p.wait===null?'—':(p.wait/r.tasks.length).toFixed(2))+'</td><td>'+
      (p.util===null?'—':(p.util*100).toFixed(1)+'%')+'</td></tr>';
    const all=Journal.rules.filter(p=>p!==current).map(p=>machine(p.toUpperCase(),Scheduler.run(r.tasks,r.cpu,p)));
    return '<section class="sheet replay" id="replay"><div class="kicker">REPLAY　/　'+L('ONE CLOCK','同一时钟')+'</div>'+
      '<h2>'+L('The same puzzle, different decisions.','同一道题，不同的选择。')+'</h2>'+
      '<div class="pinbuttons">'+
      (prev?'<label>'+L('Compare with ','对照 ')+
       '<select id="comparePast">'+options(past.map(x=>[x.uid,describe(x)]),prev.uid)+'</select></label>':
       '<p>'+L('Play again to add your earlier attempt to the timeline.','再做一次，这次的解法就会出现在对照时间轴上。')+'</p>')+
      (same?'<label>2016 · Java <select id="java">'+options(['EDF','LLF','A'].map(x=>[x,x]),java)+'</select></label>':'')+
      (race?'':'<label>'+L('Simulator ','模拟器 ')+'<select id="policy">'+options(Journal.rules.map(x=>[x,x.toUpperCase()]),policy)+'</select></label>')+'</div>'+
      (delta?'<p class="notice win">'+delta+'</p>':'')+
      '<div class="pinbuttons">'+trigger('back','−1')+trigger('play',L('Play','播放'),'primary','id="togglePlay"')+trigger('forward','+1')+
      (difference!==null?trigger('diff',L('First difference','首次不同'),'compact','data-at="'+difference+'"'):'')+
      '<span class="kicker" id="position"></span></div>'+
      '<input type="range" min="0" max="'+(length-1)+'" value="'+tick+'" id="scrub" aria-label="'+L('Replay time','回放时间')+'">'+
      '<div class="strip">'+lanes.map((x,i)=>'<article><span>'+x.name+'</span><div id="turn'+i+'"></div>'+
        '<div class="ticker">'+x.ticks.map((jobs,t)=>trigger('jump-'+t,'<i>'+t+'</i>'+jobList(jobs),'frame','data-time="'+t+'"')).join('')+'</div></article>').join('')+'</div>'+
      '<p class="small">'+L('Each cell lists the jobs running in one tick. Dashes indicate no recorded result. Java playback reconstructs the original program’s recorded rerun, using its original core count.','每格显示一拍内运行的任务。横线表示没有完整记录。仅在原始核心数下展示 Java 原题重跑记录。')+'</p>'+
      '<div class="matrix"><table><thead><tr>'+[L('Run','排程'),L('On time','准时'),L('Late','超时'),L('Unfinished','未完成'),L('Total wait','总等待'),L('Mean wait','平均等待'),L('Utilization','利用率')].map(x=>'<th>'+x+'</th>').join('')+
      '</tr></thead><tbody>'+lanes.concat(all).map(x=>metric(x.name,x)).join('')+'</tbody></table></div></section>';
  }
  function at(n){
    tick=Math.max(0,Math.min(length-1,n));
    $('position').textContent=L('TICK ','第 ')+tick+' → '+(tick+1)+L('',' 拍');
    $('scrub').value=tick;
    for(const [i,x] of lanes.entries()){
      const current=x.ticks[tick];
      const title=$('turn'+i),strip=title.nextElementSibling;
      title.textContent=current?jobList(current):'—';
      for(const b of strip.children)b.classList.toggle('here',+b.dataset.time===tick);
      const b=strip.children[tick];
      if(b)strip.scrollLeft=b.offsetLeft-(strip.clientWidth-b.offsetWidth)/2;
    }
  }
  function shelf(){
    const rows=puzzle?runs.filter(scope):[];
    const summary=Journal.summarize(rows);
    const current=entry(selection)||active||last||rows.at(-1)||runs.at(-1);
    const description=current?describe(current):'';
    const first=summary.first;
    const stats=first?'<div class="soloStatus"><span>'+L('First attempt ','首试用时 ')+duration(first)+'　'+L('Attempts ','共尝试 ')+rows.length+
      '　'+L('First success ','首次成功 ')+(summary.success?'#'+summary.success:'—')+'　'+
      L('Best total wait ','最短总等待 ')+(summary.best?.wait??'—')+'</span></div>':'';
    return '<section class="sheet journal" id="shelf"><div class="kicker">JOURNAL　/　'+L('LOCAL','本机档案')+'</div>'+
      '<div class="row"><h2>'+L('My attempts','我的解题档案')+'</h2><div class="pinbuttons">'+
        trigger('export',L('Export JSON','备份 JSON'),'compact',runs.length?'':'disabled')+
        trigger('import',L('Import','导入'))+'<input id="importFile" type="file" accept=".json,application/json" hidden></div></div>'+
      stats+(current?
      '<div class="pinbuttons"><select aria-label="'+L('Attempt','选择尝试')+'" id="runPicker">'+options(runs.slice().reverse().map((row,i)=>[row.uid,'#'+(runs.length-i)+' · '+describe(row)]),current.uid)+'</select>'+
      trigger('resume-'+current.uid,['draft','partial'].includes(current.outcome)?L('Continue','继续'):L('View this attempt','回到这次尝试'),'primary')+
      (current.ticks.length?trigger('again-'+current.uid,L('Try this puzzle again','再做这道题')):'')+'</div>'+
      '<p class="small">'+description+' · '+duration(current)+' · '+current.ticks.length+L(' ticks recorded',' 拍')+' · '+
       L('Hints ','提示 ')+current.hints+' / 4</p>'+
      '<div class="row"><label for="note">'+L('What did you change, and why?','哪一步改变了结果？为什么？')+'</label>'+
      '<select id="format" aria-label="'+L('Note language','笔记语言')+'">'+options(Journal.formats.map((name,i)=>[i,i===0?L(name,'思路'):i===3?L(name,'伪代码'):name]),current.format)+'</select></div>'+
      '<textarea id="note" data-uid="'+current.uid+'" rows="5" maxlength="10000" spellcheck="false" placeholder="'+L('Your idea or code, saved as plain text.','记录思路或代码。仅保存文本，不会执行。')+'">'+esc(current.note)+'</textarea>':
      '<p>'+L('Your first move starts the clock. Make a move to begin a journal entry.','第一次选择或走棋时开始计时。走出第一步后就能记笔记。')+'</p>')+
      '<p class="small">'+L('Only visible time counts. Active attempts resume manually after reloading. Stored as plain text in this browser, with no sync. Export a backup before clearing it. Import adds new IDs without replacing existing attempts. Earlier score-only records cannot be replayed.','仅计网页可见时长，刷新后手动继续。记录仅以明文保存在当前浏览器，不同步。清理前请导出备份。导入只补充新记录，不覆盖已有编号。旧版只留下成绩，无法回放。')+'</p></section>';
  }
  function bind(){
    if($('replay')){
      for(const [key,assign] of [['java',x=>java=x],['policy',x=>policy=x],['comparePast',x=>other=x]]){
        if($(key))$(key).onchange=e=>{assign(e.target.value);show()};
      }
      $('scrub').oninput=e=>{stop();at(+e.target.value)};
      at(tick);
    }
    if($('note')){
      const row=entry($('note').dataset.uid);
      $('runPicker').onchange=e=>{selection=e.target.value;show()};
      $('note').oninput=e=>{row.note=e.target.value;persist()};
      $('format').onchange=e=>{row.format=+e.target.value;persist()};
    }
    $('importFile').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{
        if(file.size>20000000)throw Error('Too large');
        const incoming=Journal.read(await file.text());
        incoming.forEach(validateStored);
        const have=new Set(runs.map(x=>x.uid)),add=incoming.filter(x=>!have.has(x.uid));
        runs=runs.concat(add).sort((a,b)=>a.start-b.start);
        persist();show();say(L('Attempts added ','新增记录 ')+add.length);
      }catch{say(L('Invalid journal or larger than 20 MB. Nothing imported.','档案不兼容或大于 20 MB，未导入。'))}
    };
  }
  function act(cmd,arg){
    if(cmd==='shelf')$('shelf').scrollIntoView({block:'start'});
    if(cmd==='resume')resume(entry(arg));
    if(cmd==='again'){resume(entry(arg));retry()}
    if(cmd==='import')$('importFile').click();
    if(cmd==='export'){
      const el=document.createElement('a');
      el.href=URL.createObjectURL(new Blob([Journal.serialize(runs)],{type:'application/json'}));
      el.download='timelab-'+today()+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),30000);
    }
    if(cmd==='play'){
      if(interval)return stop();
      if(tick===length-1)at(0);
      $('togglePlay').textContent=L('Pause','暂停');
      interval=setInterval(()=>{at(tick+1);if(tick>=length-1)stop()},800);
    }
    if(['back','forward','jump','diff'].includes(cmd)){
      stop();at(cmd==='jump'?+arg:cmd==='diff'?+document.querySelector('[data-cmd="diff"]').dataset.at:tick+(cmd==='back'?-1:1));
    }
  }
  return {bind,act,stop,reset,replay,shelf};
})();
