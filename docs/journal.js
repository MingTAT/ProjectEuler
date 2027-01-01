// Browser-local attempt history. Nothing in here is included in a public puzzle URL.
const Journal=(()=>{
  'use strict';
  const audit=(typeof Solo==='undefined'?require('./solo.js'):Solo).audit;
  const storeName='timelab.v3.journal';
  const formats=['Idea','Java','Python','Pseudocode'];
  const modes=['archive','daily','impossible','beat','minimum','create'];
  const rules=['fcfs','edf','llf','rr','sjf','srtf','custom'];
  const cleanText=(v,n)=>typeof v==='string'&&v.length<=n;
  const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  const key=r=>JSON.stringify([r.cpu,r.tasks]);
  const uid=()=>Date.now().toString(36)+'.'+Math.random().toString(36).slice(2,12);
  const timing=()=>({start:Date.now(),elapsed:0,stamp:Date.now()});
  function clock(entry,now=Date.now()){
    return entry.elapsed+(entry.stamp?Math.max(0,now-entry.stamp):0);
  }
  function newEntry(r,detail){
    return {uid:uid(),...timing(),r:{cpu:r.cpu,tasks:r.tasks.map(a=>a.slice())},...detail,
      ticks:[],proof:null,hints:0,outcome:'draft',note:'',format:0};
  }
  function check(item){
    const {uid:id,r,series,day,rule,ticks,note,proof,start,elapsed,format,hints,outcome}=item;
    if(!cleanText(id,60)||!/^[a-z0-9.]+$/.test(id)||!r||!integer(r.cpu,1,12)||!Array.isArray(r.tasks)||
       !integer(r.tasks.length,1,36)||!r.tasks.every(a=>Array.isArray(a)&&a.length===3&&
       integer(a[0],0,11)&&integer(a[1],1,12)&&integer(a[2],a[0]+a[1],12))||
       !Array.isArray(ticks)||!integer(ticks.length,0,500)||!integer(item.id,1,24)||
       !integer(start,0,8640000000000000)||!integer(elapsed,0,8640000000000000)||
       !cleanText(day,10)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||
       !integer(format,0,formats.length-1)||!cleanText(note,10000)||!integer(hints,0,4)||
       !rules.includes(rule)||!modes.includes(series)||!['draft','partial','won','failed','solved','proof','invalid'].includes(outcome))throw Error('Damaged entry');
    const trial=audit(r,ticks);
    if(['won','solved'].includes(outcome)&&!trial.won)throw Error('Invalid completion');
    if(proof){
      if(proof.ids){
        if(!Array.isArray(proof.ids)||!proof.ids.length||!proof.ids.every(i=>integer(i,1,r.tasks.length))||new Set(proof.ids).size!==proof.ids.length)throw Error('Invalid set');
      }else if(!integer(proof.a,0,11)||!integer(proof.b,proof.a+1,12))throw Error('Invalid interval');
    }
    if(outcome==='proof'&&!proof)throw Error('Missing proof');
    return {uid:id,r:{cpu:r.cpu,tasks:r.tasks},series,day,rule,ticks,note,
      proof:proof?(proof.ids?{ids:proof.ids}:{a:proof.a,b:proof.b}):null,
      id:item.id,start,elapsed,stamp:null,format,hints,outcome};
  }
  function read(text){
    const obj=JSON.parse(text);
    if(obj?.version!==3||!Array.isArray(obj.runs))throw Error('Incompatible archive');
    const rows=obj.runs.map(check);
    if(new Set(rows.map(row=>row.uid)).size!==rows.length)throw Error('Duplicate IDs');
    return rows;
  }
  function serialize(entries){
    const now=Date.now();
    return JSON.stringify({version:3,runs:entries.map(x=>({...x,elapsed:clock(x,now),stamp:null}))});
  }
  function summarize(rows){
    const solved=rows.findIndex(row=>row.outcome==='won'||row.outcome==='proof'&&row.series!=='minimum');
    const good=rows.filter(row=>row.outcome==='won'||row.outcome==='solved'&&row.series!=='minimum');
    const best=good.reduce((best,e)=>{
      const score=audit(e.r,e.ticks).wait;
      return best===null||best.wait>score?{entry:e,wait:score}:best;
    },null);
    return {first:rows[0],success:solved<0?null:solved+1,best};
  }
  return {check,key,clock,newEntry,read,serialize,summarize,storeName,formats,modes,rules};
})();
if(typeof module!=='undefined')module.exports=Journal;
