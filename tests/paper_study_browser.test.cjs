'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html',file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
 fs.createReadStream(file).pipe(res)
});
(async()=>{let browser;
 try{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [320,390,1280]){
   const page=await browser.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height:width<400?844:800});
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
    await page.evaluate(()=>localStorage.removeItem('btc-intelligence-5m-study-v1'));
    await page.reload({waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>!!window.BTCPaperStudy?.refresh&&!!window.BTCManualRadar?.snapshot&&!!document.getElementById('vsPaperStudy'),{timeout:10000});
    const experiment=await page.evaluate(()=>{
      const FIVE=300000,originalDate=Date.now;
      const close=Math.floor(originalDate()/FIVE)*FIVE;
      let time=close+60000,allowed=true;
      Date.now=()=>time;
      const bars=[],sideState={side:'LONG',status:'OBSERVAR LONG',priceFresh:true,ready:false,score:3};
      const frame={
       ok:true,closedAt:close,latestClose:100,source:'Bybit',
       quality5m:{long:{kind:'breakout_body',level:99},short:{kind:'none',level:101}},
       bars5m:[]
      };
      const originalRadar=window.BTCManualRadar.snapshot,originalConfluence=window.BTCConfluence.snapshot;
      window.BTCManualRadar.snapshot=()=>new Map([[5,frame]]);
      window.BTCConfluence.snapshot=()=>sideState;
      const originalCross=window.BTCCrossMarket.snapshot;
      window.BTCCrossMarket.snapshot=()=>({status:'aligned',side:'LONG',time:close,coverage:3,support:3,against:0,breakoutSupport:2});
      try{
       window.BTCPaperStudy.refresh();
       const initial=window.BTCPaperStudy.getSummary();
       if(initial.total!==1||initial.pending!==1||initial.complete!==0)throw Error('Not prospectively registered: '+JSON.stringify(initial));
       // Future bars begin AFTER observation. Simulate one minute ticks, no sleeping.
       sideState.side=null;sideState.status='CONTEXTO NO ALINEADO';
       const firstTs=window.BTCPaperStudy.getRecords()[0].firstTs;
       for(let step=1;step<=69;step++){
        time=close+60000+step*60000;
        const numberComplete=Math.max(0,Math.min(12,Math.floor((time-firstTs)/FIVE)));
        while(bars.length<numberComplete){
         const i=bars.length,ts=firstTs+i*FIVE;
         bars.push({ts,open:100+i*.2,high:100.6+i*.2,low:99.5+i*.2,close:100.2+i*.2});
        }
        frame.bars5m=[...bars];
        if(bars.length)frame.closedAt=bars[bars.length-1].ts+FIVE;
        window.BTCPaperStudy.refresh();
       }
       const final=window.BTCPaperStudy.getSummary(),record=window.BTCPaperStudy.getRecords()[0];
       if(record.cross?.status!=='aligned'||final.cross?.matched!==1)throw Error('Cross snapshot not frozen');
       return {initial,final,recordStatus:record?.status,
        results:record?.horizons,
        title:document.getElementById('vsPaperSummary').textContent,
        method:document.getElementById('vsPaperMethod').textContent,
        status:document.getElementById('vsPaperStatus').textContent,
        rows:document.querySelectorAll('#vsPaperGroups .vs-paper-group').length,
        storage:!!localStorage.getItem('btc-intelligence-5m-study-v1'),
        collapsed:!document.getElementById('vsEntryQuality').open,
        overflow:document.documentElement.scrollWidth-innerWidth,
        retained:{
         map:!!document.getElementById('vsLiqCanvas'),
         oi:!!document.getElementById('vsOiExplain15'),
         news:!!document.getElementById('vsNewsList'),
         fear:!!document.querySelector('#vsAdvancedMarket [data-fold-card="fold-01"]'),
         noTrade:!document.querySelector('[data-vs-view="trade"]')
        }
       };
      }finally{Date.now=originalDate;
       window.BTCManualRadar.snapshot=originalRadar;window.BTCConfluence.snapshot=originalConfluence;window.BTCCrossMarket.snapshot=originalCross}
    });
    assert.equal(experiment.initial.total,1);
    assert.equal(experiment.final.total,1);
    assert.equal(experiment.final.complete,1);
    assert.equal(experiment.recordStatus,'complete');
    assert.ok(experiment.results['3']&&experiment.results['6']&&experiment.results['12']);
    assert.match(experiment.title,/1 completos/);
    assert.ok(experiment.storage&&experiment.collapsed);
    assert.match(experiment.method,/Sin funding|Sin funding/i);
    assert.equal(experiment.rows,1);
    assert.ok(Object.values(experiment.retained).every(Boolean));
    assert.ok(experiment.overflow<=2);
    await page.click('#vsQualitySummary');
    await page.click('#vsPaperSummary');
    const visible=await page.evaluate(()=>({
      quality:document.getElementById('vsEntryQuality').open,
      study:document.getElementById('vsPaperStudy').open,
      content:document.getElementById('vsPaperGroups').textContent,
      exportButton:!!document.getElementById('vsPaperExport'),
      overflow:document.documentElement.scrollWidth-innerWidth
    }));
    assert.ok(visible.quality&&visible.study&&visible.exportButton);
    assert.match(visible.content,/15M: n=1/);assert.match(visible.content,/30M: n=1/);
    assert.match(visible.content,/60M: n=1/);
    assert.ok(visible.overflow<=2);
    await page.reload({waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>!!window.BTCPaperStudy?.getSummary,{timeout:8000});
    const restored=await page.evaluate(()=>window.BTCPaperStudy.getSummary());
    assert.equal(restored.complete,1);assert.equal(restored.interrupted,0);
    assert.equal(restored.cross.matched,1);assert.equal(restored.cross.groups[0].horizons[12].n,1);
    assert.deepEqual(errors,[]);
    console.log('PAPER_STUDY_BROWSER_PASS',width,JSON.stringify({record:experiment.recordStatus,complete:restored.complete,rows:experiment.rows,visible,errors}));
   }finally{await page.close()}
  }
  console.log('PAPER_STUDY_BROWSER_FULL_PASS');
 }catch(e){console.error('PAPER_STUDY_BROWSER_HOLD',e.stack||e.message);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
})();