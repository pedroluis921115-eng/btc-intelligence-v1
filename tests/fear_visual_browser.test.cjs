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
   await page.waitForFunction(()=>window.BTCFearVisual&&window.BTCVisual);
   await page.evaluate(()=>{window.BTCVisual.switchView('liquidity');for(let e=document.getElementById('fngDial');e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true});
   await page.waitForFunction(()=>document.getElementById('fngGraph').querySelectorAll('path').length>50,{timeout:25000});
   const view=await page.evaluate(()=>({score:document.getElementById('fngDial').getAttribute('aria-label'),status:document.getElementById('fngStatus').textContent,mean:document.getElementById('fngMean').textContent,annual:document.getElementById('fngAnnualCoverage').textContent,previous:document.getElementById('fngYesterday').textContent,visible:document.getElementById('fngDial').getBoundingClientRect().height>0,overflow:document.documentElement.scrollWidth-innerWidth,old:document.getElementById('fngValue').getBoundingClientRect().height}));
   assert.ok(view.visible&&view.overflow<=2);assert.equal(view.old,0);assert.match(view.annual,/365\/365/);assert.match(view.mean,/90\/90/);assert.match(view.score,/Indice \d+ de 100/);
   await page.click('[data-fng-period="7"]');
   assert.match(await page.$eval('#fngMean',e=>e.textContent),/7\/7/);
   await page.$eval('#fngCursor',e=>{e.value=0;e.dispatchEvent(new Event('input',{bubbles:true}))});
   const first=await page.$eval('#fngGraphRead',e=>e.textContent);
   await page.$eval('#fngCursor',e=>{e.value=e.max;e.dispatchEvent(new Event('input',{bubbles:true}))});
   assert.notEqual(await page.$eval('#fngGraphRead',e=>e.textContent),first);
   await page.click('[data-fng-period="365"]');
   assert.match(await page.$eval('#fngMean',e=>e.textContent),/365\/365/);
   assert.deepEqual(errors,[]);
   console.log('FEAR_VISUAL_LIVE_PASS',width,JSON.stringify(view));
  }finally{await page.close()}
 }
}finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}})().catch(e=>{console.error(e);process.exitCode=1});
