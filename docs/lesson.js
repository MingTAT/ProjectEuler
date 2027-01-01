'use strict';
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
 (answer===null?'':'<div class="notice '+(answer===truth?'win':'warning')+'"><b>'+L('You picked T'+answer+'. The scheduler chose T'+truth+'.','你选了 T'+answer+'，算法选了 T'+truth+'。')+'</b> '+why+'</div><div class="pinbuttons"><a href="'+link('index.html')+'#run='+encoded+'">'+L('Change this experiment ↗','带入模拟器修改 ↗')+'</a>'+trigger('lesson-'+((lesson+1)%items.length),L('Next question','下一题'),'primary')+'</div>')+'</section>';
}
