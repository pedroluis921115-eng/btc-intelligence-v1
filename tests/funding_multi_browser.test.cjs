'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html');
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
(async()=>{let browser;try{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390,1280]){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.setViewport({width,height:844});
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.BTCFundingMulti&&window.BTCVisual);
   await page.evaluate(()=>{window.BTCVisual.switchView('liquidity');document.getElementById('fundMultiRows').closest('details').open=true;window.BTCFundingMulti.refresh(true)});
   await page.waitForFunction(()=>/3\/3 funding vigentes/.test(document.getElementById('fundMultiStamp').textContent),{timeout:25000});
   const view=await page.evaluate(()=>({summary:document.getElementById('fundMultiHeadline').textContent,rows:document.getElementById('fundMultiRows').textContent,stamp:document.getElementById('fundMultiStamp').textContent,visible:document.getElementById('fundMultiRows').getBoundingClientRect().height>0,overflow:document.documentElement.scrollWidth-innerWidth}));
   assert.ok(view.visible&&view.overflow<=2);assert.match(view.rows,/Bybit/);assert.match(view.rows,/Binance/);assert.match(view.rows,/OKX/);assert.match(view.rows,/Ultimo pago/);assert.match(view.rows,/Cuentas LONG \/ SHORT/);
   const visual=await page.evaluate(()=>({
 cols:document.querySelectorAll('.fund-compare-col').length,
 ratios:document.querySelectorAll('.fund-position-row').length,
 bars:document.querySelectorAll('.fund-bar-long').length,
 legacy:document.getElementById('fundLegacyInternal').getBoundingClientRect().height,
 originalIds:!!document.getElementById('fundingCurrent')&&!!document.getElementById('accountLong'),
 collisions:[...document.querySelectorAll('.fund-value,.fund-previous,.fund-position-values>div')].some(e=>e.scrollWidth>e.clientWidth+2),
 color:getComputedStyle(document.querySelector('.fund-long')).color,
 red:getComputedStyle(document.querySelector('.fund-short')).color
}));
assert.equal(visual.cols,3);assert.equal(visual.ratios,2);assert.equal(visual.bars,2);assert.equal(visual.legacy,0);assert.ok(visual.originalIds);assert.equal(visual.collisions,false);assert.notEqual(visual.color,visual.red);
assert.deepEqual(errors,[]);
   console.log('FUNDING_MULTI_LIVE_BROWSER_PASS',width,JSON.stringify(view));
  }finally{await page.close()}
 }
}finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}})().catch(e=>{console.error(e);process.exitCode=1});
