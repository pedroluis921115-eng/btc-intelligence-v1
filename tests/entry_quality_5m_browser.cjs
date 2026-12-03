'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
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
    await page.setViewport({width,height:width===320?780:width===390?844:800});
    page.on('pageerror',e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{ }));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>!!BTCVisual?.render&&!!BTCEntryQuality?.netScenario&&!!document.getElementById('vsQualitySummary'),{timeout:9000});
    const scenario=({side='LONG',kind='breakout_body',ready=true,missingTarget=false,missingPrice=false}={})=>page.evaluate(arg=>{
     const n=Date.now(),side=arg.side;
     const frames=new Map([
      [240,{ok:true,direction:'Alcista',closedAt:n-3600000}],
      [60,{ok:true,direction:'Alcista',closedAt:n-60000,low:89800,high:arg.missingTarget?89900:91000}],
      [15,{ok:true,direction:'Alcista',closedAt:n-60000,low:89900,high:arg.missingTarget?89900:90700}],
      [5,{ok:true,direction:'Alcista',closedAt:n-30000,breakHigh:90050,breakLow:89920,
       recentBreak:arg.kind==='sweep'?'Sin ruptura 3 velas':'Ruptura superior 3 velas',
       quality5m:{long:{kind:arg.kind,level:arg.kind==='retest'?89970:90050,detail:arg.kind==='sweep'?'La mecha superó el nivel, pero el cierre volvió al rango.':'Cierre fuera del rango con cuerpo y cierre cerca del extremo.'},
        short:{kind:'none',level:89920,detail:'Sin ruptura.'}}}]
     ]);
     window.BTCManualRadar.snapshot=()=>frames;
     window.BTCConfluence.snapshot=()=>arg.side===null?
      {status:'CONTEXTO NO ALINEADO',side:null,ready:false,checks:[]}:
      arg.missingPrice?
      {status:'DATOS INCOMPLETOS',side:null,ready:false,checks:[]}:
      {status:arg.ready?'CONFLUENCIA DESCRIPTIVA LONG':'OBSERVAR LONG',side,ready:arg.ready,checks:[]};
     state.price=90080;state.lastPriceAt=arg.missingPrice?n-60000:n;
     BTCVisual.render();
     return {
      title:document.getElementById('vsDecision').textContent,
      entry:document.getElementById('vsEntryStatus').textContent,
      quality:document.getElementById('vsQualitySummary').textContent,
      activation:document.getElementById('vsActivationLevel').textContent,
      activationHint:document.getElementById('vsActivationHint').textContent,
      reason:document.getElementById('vsQualityReason').textContent,
      risk:document.getElementById('vsQualityRisk').textContent,
      open:document.getElementById('vsEntryQuality').open,
      overflow:document.documentElement.scrollWidth-innerWidth
     };
    },{side,kind,ready,missingTarget,missingPrice});
    const good=await scenario();
    assert.match(good.title,/CONTEXTO ALCISTA/);assert.match(good.entry,/CONFLUENCIA LONG OBSERVADA/);
    assert.match(good.quality,/CIERRE CON CUERPO/);assert.match(good.quality,/R\/B NETO HIP\./);
    assert.match(good.risk,/SUPUESTOS/);assert.match(good.risk,/0,15%/);
    assert.equal(good.open,false,'keep details collapsed on mobile');
    const sweep=await scenario({ready:false,kind:'sweep'});
    assert.match(sweep.quality,/BARRIDA SIN CIERRE/);assert.match(sweep.quality,/R\/B NO CALCULABLE/);
    assert.match(sweep.entry,/NO CONFIRMADA/);
    const weak=await scenario({ready:false,kind:'breakout_weak'});
    assert.match(weak.quality,/RUPTURA FRÁGIL/);
    const retest=await scenario({ready:false,kind:'retest'});
    assert.match(retest.quality,/RETESTEO OBSERVADO/);
    assert.equal(retest.activation,'US$89,970.00');
    assert.match(retest.activationHint,/Retesteo de ruptura anterior/);
    const noTarget=await scenario({missingTarget:true});
    assert.match(noTarget.quality,/R\/B NO CALCULABLE/);
    const missing=await scenario({side:null});assert.match(missing.quality,/SIN EVIDENCIA VIGENTE/);
    const stale=await scenario({missingPrice:true});assert.match(stale.quality,/SIN EVIDENCIA VIGENTE/);
    assert.ok([good,sweep,weak,noTarget,missing,stale].every(x=>x.overflow<=2));
    await page.click('[data-vs-view="liquidity"]');
    const retained=await page.evaluate(()=>({
      map:document.getElementById('vsLiqCanvas').getBoundingClientRect().height>=300,
      oi15:!!document.getElementById('vsOiExplain15'),
      oi60:!!document.getElementById('vsOiExplain60'),
      news:!!document.getElementById('vsNewsList'),
      fearGreed:!!document.querySelector('#vsAdvancedMarket [data-fold-card="fold-01"]')
    }));
    assert.ok(Object.values(retained).every(Boolean));
    assert.deepEqual(errors,[]);
    console.log('ENTRY_QUALITY_BROWSER_PASS',width,JSON.stringify({good:good.quality,sweep:sweep.quality,weak:weak.quality,retained,errors}));
   }finally{await page.close()}
  }
  console.log('ENTRY_QUALITY_BROWSER_FULL_PASS');
 }catch(e){console.error('ENTRY_QUALITY_BROWSER_HOLD',e.stack||e);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
})();
