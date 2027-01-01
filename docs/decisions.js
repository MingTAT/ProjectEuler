// UI for the fictional resource sensitivity experiments. Keep changes reversible.
const Decision=(()=>{
  'use strict';
  let savedPlan=null,report=null;
  const order=r=>r.order.map(letter).join(' → ');
  const option=mask=>[L('No purchase','不追加投入'),L('One specialist','加一名技工'),L('Second machine','增租一台'),L('Both','两项一起')][mask];
  const sign=x=>(x>0?'+':'')+cash(x);
  function settings(){
    const rain=L('Rain starts (h)','降雨起点（时）');
    return '<details class="conditions" '+(plan.hire||plan.lease||plan.rainHours?'open':'')+'><summary>'+
      L('Weather and hiring costs','明日天气与增援报价')+'</summary>'+
      '<form id="prices"><div class="crew extras">'+
      input('rainAt',rain,0,48,plan.rainAt)+input('rainHours',L('Hours closed','停工时长'),0,24,plan.rainHours)+
      input('hirePrice',L('Specialist price','增员费用'),0,1000000,plan.hirePrice)+
      input('leasePrice',L('Rental price','租机费用'),0,1000000,plan.leasePrice)+
      sel('purchase',L('Use now','本次增援'),[0,1,2,3].map(option),plan.hire+2*Number(plan.lease))+
      '<button class="primary">'+L('Apply','应用')+'</button></div></form>'+
      '<p class="small">'+L('Prices are fictional flat fees. Extra staff and the second machine are available from 08:00. Select outdoor jobs in the task editor. Weather hours start at 08:00 + offset. Zero duration disables rain.',
      '报价为虚构的一次性费用。新增技工与备用设备从 08:00 可用。点击任务名称设置是否露天。降雨起点从 08:00 算，停工时长填 0 表示无雨。')+'</p></details>';
  }
  function calculate(){
    if(savedPlan===plan)return;
    const offers=Dispatch.investments(plan);
    const curve=Dispatch.thresholds(plan),chain=Dispatch.pressure(plan),forecast=Dispatch.forecast(plan);
    savedPlan=plan;report={offers,curve,chain,forecast};
  }
  function finance(){
    const {offers,pick}=report.offers;
    const gross=n=>n===undefined?'—':sign(n);
    const rows=offers.map(o=>{
      const z=o.best;
      return '<tr><td>'+option(o.mask)+'</td>'+(z?
        [z.onTime+'/5',cash(z.cost),cash(z.extra),cash(z.totalCost),gross(o.gross),gross(o.net)].map(x=>'<td>'+x+'</td>').join('')+
        '<td>'+trigger('offer-'+o.mask,L('Try','试排'))+'</td>':
        '<td colspan="7">'+L('Understaffed','人手不足')+' · '+o.blocked.map(letter).join(', ')+'</td>')+'</tr>';
    });
    const inc=offers[3].best&&offers[1].best?offers[1].best.cost-offers[3].best.cost:null;
    const rent=offers[0].best&&offers[2].best?offers[0].best.cost-offers[2].best.cost:null;
    return '<h3>'+L('Spend to avoid a bigger penalty?','多花一笔钱，能省更多吗？')+'</h3>'+
      (pick?'<div class="notice info">'+L('Lowest simulated cost','模拟总成本最低')+' · <b>'+option(pick.mask)+' · '+cash(pick.best.totalCost)+'</b> '+
       (pick.net===undefined?L('The base crew is insufficient.','基础人手不足，无法计算相对节省。'):L('Net saving vs. no purchase ','对比不追加投入，净省 ')+cash(pick.net))+'</div>':'')+
      table([L('Action','动作'),L('On time','准时'),L('Penalty','罚款'),L('Fee','追加费用'),L('Total','合计'),L('Avoided penalty','少付罚款'),L('Net saving','净省'),''],rows)+
      '<p>'+L('Maximum break-even rental price with the base crew','原班人手下的租机保本价')+' '+(rent===null?'—':cash(rent))+
      L(' · with an extra specialist ',' · 增员后的租机保本价 ')+(inc===null?'—':cash(inc))+L('.','。')+'</p>'+
      '<p class="small">'+L('Each row retests all 120 priorities. Total includes only penalties and extra fees. Savings use the optimized no-purchase plan. Negative break-even means even a free machine costs more in penalties.',
      '每行重试 120 种顺序。合计仅含模拟罚款与增援报价。节省均相对不增援时的最低罚款方案。保本价为负时，即使免费增租也会让模拟罚款变高。')+'</p>';
  }
  function arrivals(){
    const c=report.curve;if(!c)return '';
    const {base,now,change,cutoff,lastCheap,lastOK}=c;
    const high=Math.max(1,...c.curve.map(r=>r.cost));
    const labels=c.curve.map(r=>{
      const label=time(r.h)+' · '+cash(r.cost);
      return trigger('arrival-'+r.h,'<i style="height:'+Math.max(3,100*r.cost/high)+'%"></i><span>'+(r.h%6===0?'+'+r.h:'')+'</span>',
        'arrival '+(now.h===r.h?'here':change?.h===r.h?'critical':''),'title="'+label+'" aria-label="'+label+'"');
    });
    return '<h3>'+L('When must the first machine arrive?','第一台设备最晚几点到？')+'</h3>'+
      '<p>'+L('With today’s settings, minimum penalty is ','按当前设置，最低模拟罚款为 ')+cash(now.cost)+
      (change?L('. Next change at ','。下次变动在 ')+time(change.h)+' → '+cash(change.cost)+' '+trigger('arrival-'+change.h,L('Try it','试这一小时')):
      L('. No further change through +48 h.','。继续推迟到第 48 小时，罚款不再变化。'))+'</p>'+
      '<div class="arrivalScroll"><div class="arrivalChart">'+labels.join('')+'</div></div>'+
      '<p class="small">'+L('Each bar is the re-optimized penalty at that arrival hour. Select one to apply. Hours count from 08:00.','横轴是从 08:00 起的小时数，柱高表示每次重新派工后的最低罚款，点选可应用该到达时间。')+'</p>'+
      '<p>'+L('First rise above the 08:00 baseline ','相对 08:00 到达，第一次增罚 ')+
      (cutoff?time(cutoff.h)+' · '+cash(base.cost)+' → '+cash(cutoff.cost):L('none through +48 h','48 小时内无增罚'))+
      L('. Latest tested arrival with no added penalty ','。最后一个不增加基准罚款的到达点为 ')+time(lastCheap.h)+L('. Last tested arrival where all machine tasks meet deadlines in the lowest-penalty plan ','。在各自最低罚款方案中，设备任务均准时的最晚测试到达点为 ')+
      (lastOK?time(lastOK.h):L('none','无'))+L('.','。')+'</p>'+
      (Number.isFinite(now.start)?'<p>'+L('The first machine currently starts at ','当前排程首次用到主设备的时间为 ')+time(now.start)+
        L('. Unused buffer ','，距设备到场尚有 ')+(now.start-now.h)+' h。</p>':'')+
      '<p class="small">'+L('These two thresholds use different objectives. The curve can go down as well as up. Arrival means the original machine only.','两种临界点的目标不同。派工顺序改变会让成本有升有降。到场时间只调整原设备。')+'</p>';
  }
  function domino(){
    const list=report.chain;if(!list.length)return '';
    return '<h3>'+L('Which extra hour ripples furthest?','哪道工序多做一小时，影响最大？')+'</h3>'+
      '<p>'+L('Keep the lowest-penalty order fixed. Rank tasks by total delay to other finishes. The final column re-optimizes the order. Jobs already at the 48 h cap are excluded.',
      '先固定最低罚款顺序，按其余任务完工推迟的合计小时排序，再比较重排后罚款的净变化。已到 48 小时上限的工序不参与。')+'</p>'+
      table([L('Task','工序'),L('Later finishes','连带推迟'),L('Hours','合计时数'),L('Penalty Δ','罚款差'),L('After replanning Δ','重排后罚款差')],list.map(o=>
        '<tr><td>'+trigger('stress-'+o.id,letter(o.id)+' +1 h')+'</td><td>'+(o.later.map(j=>letter(j.id)+' +'+j.delay).join(' · ')||'—')+'</td><td>'+o.slip+'</td><td>'+sign(o.delta)+'</td><td>'+sign(o.optimized)+'</td></tr>'));
  }
  function weather(){
    const f=report.forecast;if(!f)return '';
    if(!plan.jobs.some(j=>j.outside))return '<p>'+L('No outdoor tasks. To test weather, mark a job as outdoor.','未设置露天工序。要试验雨天方案，可在任务中标记露天作业。')+'</p>';
    const earlier=f.actions.filter(a=>a.start<a.original);
    const dates=time(f.wet.rainAt)+' – '+time(f.wet.rainAt+f.wet.rainHours);
    return '<h3>'+L('Tomorrow’s rain','明天下雨，先做什么？')+'</h3><p>'+dates+
      L(' · Outdoor jobs may not overlap the closure. Forecast uses four hours if rain is off.',' · 露天工序整段避开雨窗。未设置雨时默认试算 4 小时。')+'</p>'+
      table([L('Scenario','方案'),L('Order','优先顺序'),L('Penalty','罚款'),L('On time','准时')],
        [f.dry,f.oldOrder,f.best].map((r,i)=>'<tr><td>'+[L('Dry','晴天'),L('Rain · keep order','雨天照原顺序'),L('Rain · replan','雨天重排')][i]+'</td><td>'+order(r)+'</td><td>'+cash(r.cost)+'</td><td>'+r.onTime+'/5</td></tr>'))+
      '<p>'+(earlier.length?L('Move earlier than the unchanged wet plan ','相较雨天照旧派工，提前 ')+earlier.map(a=>letter(a.id)+' '+time(a.original)+' → '+time(a.start)).join(' · '):
        L('No earlier starts are needed in the best tested order.','这次重排没有需要提前的工序。'))+L(' · Penalty saved ',' · 重新派工少付罚款 ')+cash(f.saved)+'</p>'+
      trigger('weather',L('Try wet plan','应用雨天排程'))+
      '<p class="small">'+L('All scenarios start at 08:00. This is a hypothetical closure, without a weather feed.','所有方案都从早上 08:00 开始。此处手动假设停工时段，未接入天气预报。')+'</p>';
  }
  function draw(){
    calculate();
    return finance()+arrivals()+domino()+weather();
  }
  function act(cmd,id){
    if(cmd==='report'){const out=$('insights');out.innerHTML=draw();out.scrollIntoView({block:'start'});return true}
    if(!['offer','arrival','stress','weather'].includes(cmd)||savedPlan!==plan)return false;
    if(cmd==='offer'){const o=report.offers.offers[id];commit({...o.trial,order:o.best.order})}
    if(cmd==='arrival')commit({...plan,machineAt:id,order:report.curve.curve[id].order});
    if(cmd==='stress'){
      const trial=report.chain.find(o=>o.id===id).scenario;commit({...trial,order:Dispatch.compare(trial).best.order});
    }
    if(cmd==='weather')commit({...report.forecast.wet,order:report.forecast.best.order});
    $('dispatchResult').scrollIntoView({block:'start'});return true;
  }
  function bind(){
    $('prices').onsubmit=e=>{
      e.preventDefault();const data=new FormData(e.target),mask=+data.get('purchase');
      const next={...plan,hire:mask&1,lease:!!(mask&2)};
      for(const key of ['rainAt','rainHours','hirePrice','leasePrice'])next[key]=+data.get(key);
      try{commit(next)}catch(err){say(failure(err))}
    };
  }
  return {settings,bind,act,render:()=>savedPlan===plan?draw():''};
})();
