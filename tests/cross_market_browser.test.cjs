'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html',file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
 fs.createReadStream(file).pipe(res)
});
(async()=>{let browser;
 try{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [320,390,1280]){
   const page=await browser.newPage(),errors=[];
   try{
    await page.setViewport({width,height:width<400?844:800});
    page.on('pageerror',e=>errors.push(e.message));
    await page.evaluateOnNewDocument(()=>{
     const original=window.fetch.bind(window),F=300000;
     window.fetch=(url,opts)=>{
      const u=String(url);
      let name;
      if(u.startsWith('https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=5m'))name='binance';
      if(u.startsWith('https://www.okx.com/api/v5/market/candles?instId=BTC-USDT-SWAP&bar=5m'))name='okx';
      if(!name)return original(url,opts);
      const top=Math.floor(Date.now()/F)*F;
      const rows=Array.from({length:10},(_,i)=>{
       const ts=top-(10-i)*F,open=name==='binance'?200:300,close=open+(i===9?2:0),high=Math.max(open,close)+1,low=Math.min(open,close)-1;
       return name==='binance'?[ts,String(open),String(high),String(low),String(close)]:
        [String(ts),String(open),String(high),String(low),String(close),'0','0','0','1'];
      });
      return Promise.resolve(new Response(JSON.stringify(name==='binance'?rows:{code:'0',data:rows}),{
       status:200,headers:{'content-type':'application/json'}}));
     };
    });
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>!!window.BTCCrossMarket?.snapshot&&
      window.BTCCrossMarket.snapshot().coverage>=2,{timeout:11000});
    const state=await page.evaluate(()=>{
     const F=300000,top=Math.floor(Date.now()/F)*F;
     const bars=Array.from({length:10},(_,i)=>{
      const ts=top-(10-i)*F,open=100,close=open+(i===9?2:0);
      return {ts,open,high:Math.max(open,close)+1,low:Math.min(open,close)-1,close};
     });
     const good={ok:true,source:'Bybit',bars5m:bars,closedAt:top,latestClose:102};
     const originalRadar=window.BTCManualRadar.snapshot,originalConfluence=window.BTCConfluence.snapshot;
     window.BTCManualRadar.snapshot=()=>new Map([[5,good]]);
     window.BTCConfluence.snapshot=()=>({status:'OBSERVAR LONG',side:'LONG',ready:false,score:3});
     window.BTCCrossMarket.render();
     const full=window.BTCCrossMarket.snapshot();
     const txt=(id)=>document.getElementById(id).textContent;
     const confirmed=txt('vsCrossSummary'),rows=txt('vsCrossRows');
     window.BTCManualRadar.snapshot=()=>new Map([[5,{...good,source:'Binance'}]]);
     window.BTCCrossMarket.render();
     const partial=window.BTCCrossMarket.snapshot();
     window.BTCConfluence.snapshot=()=>({status:'CONTEXTO NO ALINEADO',side:null,ready:false});
     window.BTCCrossMarket.render();
     const noBias=window.BTCCrossMarket.snapshot();
     const original={radar:originalRadar,confluence:originalConfluence};
     window.BTCManualRadar.snapshot=original.radar;window.BTCConfluence.snapshot=original.confluence;
     return {
      full:{status:full.status,support:full.support,coverage:full.coverage,time:full.time,title:confirmed,rows},
      partial:{status:partial.status,coverage:partial.coverage,support:partial.support,
       bybit:partial.sources.find(x=>x.id==='bybit')?.status},
      noBias:{status:noBias.status,title:txt('vsCrossSummary')},
      ui:{
       nested:document.getElementById('vsEntryQuality').contains(document.getElementById('vsCrossMarket')),
       collapsed:!document.getElementById('vsEntryQuality').open&&!document.getElementById('vsCrossMarket').open,
       noOverflow:document.documentElement.scrollWidth<=innerWidth+2,
       news:!!document.getElementById('vsNewsList'),
       paper:!!document.getElementById('vsPaperStudy'),
       oi15:!!document.getElementById('vsOiExplain15'),
       map:!!document.getElementById('vsLiqCanvas'),
       noTradeTab:!document.querySelector('[data-vs-view="trade"]')
      }
     }
    });
    assert.equal(state.full.status,'aligned');assert.equal(state.full.coverage,3);
    assert.equal(state.full.support,3);assert.match(state.full.title,/COINCIDEN 3\/3/);
    assert.match(state.full.rows,/Bybit/);assert.match(state.full.rows,/Binance/);assert.match(state.full.rows,/OKX/);
    assert.equal(state.partial.status,'partial');assert.equal(state.partial.support,2);
    assert.equal(state.partial.bybit,'UNAVAILABLE');
    assert.equal(state.noBias.status,'no-bias');
    assert.ok(Object.values(state.ui).every(Boolean));
    await page.click('#vsQualitySummary');
    await page.click('#vsCrossSummary');
    const expanded=await page.evaluate(()=>({
     outer:document.getElementById('vsEntryQuality').open,
     cross:document.getElementById('vsCrossMarket').open,
     disclaimer:document.getElementById('vsCrossLimit').textContent,
     verticalWidth:document.documentElement.scrollWidth-innerWidth
    }));
    assert.ok(expanded.outer&&expanded.cross);
    assert.match(expanded.disclaimer,/sin validación económica/i);
    assert.ok(expanded.verticalWidth<=2);
    assert.deepEqual(errors,[]);
    console.log('CROSS_MARKET_BROWSER_PASS',width,JSON.stringify({state,expanded,errors}));
   }finally{await page.close()}
  }
  console.log('CROSS_MARKET_BROWSER_FULL_PASS');
 }catch(e){console.error('CROSS_MARKET_BROWSER_HOLD',e.stack||e);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
})();
