// Standalone offline browser check. Optional dependency puppeteer-core.
'use strict';
const {resolve}=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const puppeteer=require('puppeteer-core');
async function main(){
 const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM,pipe:true,headless:'shell',
    args:['--disable-gpu','--disable-dev-shm-usage','--no-zygote','--disable-extensions','--disable-background-networking',...(process.env.CONTAINER_NO_SANDBOX?['--no-sandbox']:[])]});
 try{
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
   page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
   await page.setOfflineMode(true);
   const goto=async path=>page.goto(pathToFileURL(resolve(__dirname,'../docs',path.split('?')[0])).href+'?'+path.split('?')[1]);
   const cmd=name=>'[data-cmd="'+name+'"]';
   const use=async name=>page.$eval(cmd(name),el=>{if(el.disabled)throw Error('Disabled '+el.dataset.cmd);el.click()});
   const ev=(...a)=>page.evaluate(...a);
   const trace=async rows=>{for(const row of rows){for(const n of row)await use('pick-'+n);await use('step')}};
   const fit=async(label,width=1340)=>{
     await page.setViewport({width,height:980,deviceScaleFactor:1});
     const w=await ev(()=>document.documentElement.scrollWidth);
     assert.equal(w,width,label+' overflows by '+(w-width));
     if(process.env.SCREENSHOTS){
       const p=resolve(process.env.SCREENSHOTS);
       fs.mkdirSync(p,{recursive:true});
       await page.screenshot({path:resolve(p,label+'-'+width+'.png'),fullPage:true});
     }
   };
   await goto('challenge.html?lang=zh&case=15');
   await fit('archive');await fit('archive',320);
   await page.click(cmd('pick-1'));await page.click(cmd('pick-2'));await page.click(cmd('step'));
   await trace([[5,6]]);
   assert.equal(await ev(()=>Puzzles.firstLoss(puzzle,ticks).at),1);
   await use('hint');await use('hint');await use('hint');await use('hint');
   assert.equal(await ev(()=>level),4);
   await use('branch');assert.deepEqual(await ev(()=>ticks),[[1,2]]);
   await trace([[1,2],[3,4],[3,4],[5,6],[3,4]]);
   assert.equal(await ev(()=>Solo.audit(puzzle,last.ticks).wait),14);
   await page.select('#format','2');
   await page.type('#note','<script>example</script>');
   const note=await ev(()=>last.note);
   assert.equal(note,'<script>example</script>');
   await use('retry');await trace([[1,2],[1,2],[5,6],[3,4],[3,4],[3,4]]);
   assert.equal(await ev(()=>Solo.audit(puzzle,last.ticks).wait),10);
   assert.equal(await ev(()=>document.querySelectorAll('.strip article').length),4);
   assert.equal(await ev(()=>+$('scrub').value),2);
   await use('play');await new Promise(r=>setTimeout(r,900));await use('play');
   assert.equal(await ev(()=>+$('scrub').value),3);
   await use('diff');await page.select('#java','EDF');await page.select('#policy','rr');
   await fit('replay',390);await fit('replay');
   await use('lang');await fit('enplay',320);
   await page.reload();
   assert.equal(await ev(()=>runs.length),3);
   assert.equal(await ev(()=>runs[1].note),note);
   await use('series-daily');await trace(await ev(()=>target.ticks));
   assert.equal(await ev(()=>last.outcome),'won');
   await use('series-impossible');
   await ev(()=>{const p=initial.proof;for(const id of p.ids)document.querySelector('#cut input[value="'+id+'"]').click();$('cut').requestSubmit()});
   assert.equal(await ev(()=>last.outcome),'proof');
   await use('series-minimum');await use('case-8');await page.select('#cpuGuess','7');
   await trace(await ev(()=>minimum.ticks));assert.equal(await ev(()=>last.outcome),'won');
   await use('series-beat');await page.select('#opponent','edf');
   await trace(await ev(()=>target.ticks));assert.equal(await ev(()=>last.outcome),'won');
   await use('series-create');await use('add');await use('remove');
   await ev(()=>$('creator').requestSubmit());await use('share');
   const shared=await ev(()=>document.querySelector('#share input').value);
   assert(!shared.includes('example'));
   const p=await ev(()=>custom);
   await goto('challenge.html?'+shared.split('?')[1]);
   assert.deepEqual(await ev(()=>puzzle),p);
   await trace(await ev(()=>target.ticks));
   await fit('custom',320);
   await goto('challenge.html?lang=en#learn');
   for(let i=0;i<7;i++){await use('lesson-'+i);await use('answer-1')}
   await fit('learn',320);
   await goto('resources.html?lang=zh');
   await page.click(cmd('report'));
   assert.equal(await ev(()=>document.querySelectorAll('.arrival').length),49);
   await fit('resources',320);await fit('resources');
   await use('arrival-4');assert.equal(await ev(()=>Dispatch.compare(plan).best.cost),8000);
   await use('undo');await use('report');await use('offer-1');assert.equal(await ev(()=>plan.hire),1);
   await use('reset');await use('report');await use('stress-2');assert.equal(await ev(()=>plan.jobs[1].work),3);
   await use('reset');await use('report');await use('weather');assert(await ev(()=>plan.rainHours>0));
   await use('scene-1');await use('lang');await use('report');await fit('warehouse',390);
   await use('scene-2');await use('report');await use('offer-2');assert(await ev(()=>plan.lease));
   await goto('index.html?lang=zh#case=15');await fit('home',390);
   assert.deepEqual(errors,[]);console.log('Passed offline Chromium UI flows, EN/ZH, widths 320 / 390 / 1340');
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
