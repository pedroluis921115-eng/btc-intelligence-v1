'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const {selectNews,safeUrl}=require('../market-news.js');
const root=path.resolve(__dirname,'..'),feed=require('../data/important-news.json');
const when=Date.parse(feed.updatedAt);
assert.ok(selectNews(feed,when+60000).ok);
assert.ok(selectNews(feed,when+60000).items.some(x=>x.category==='NVIDIA'));
assert.ok(selectNews(feed,when+60000).items.some(x=>x.category==='MACRO'));
assert.equal(selectNews(feed,when+4*3600000).ok,false);
assert.equal(safeUrl('javascript:alert(1)'),null);
assert.equal(safeUrl('https://phishing.example.com/foo'),null);
assert.equal(selectNews({...feed,items:[{...feed.items[0],link:'https://phishing.example.com/'}]},when+60000).items.length,0);
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html',file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
 fs.createReadStream(file).pipe(res);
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
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>document.querySelectorAll('#vsNewsList .vs-news-item').length>=2,{timeout:10000});
    const news=await page.evaluate(()=>({
      text:document.getElementById('vsNewsList').textContent,
      count:document.querySelectorAll('#vsNewsList .vs-news-item').length,
      links:[...document.querySelectorAll('#vsNewsList a')].map(a=>({href:a.href,rel:a.rel})),
      visible:!document.querySelector('.vs-important-panel').hidden,
      width:document.documentElement.scrollWidth-innerWidth,
      status:document.getElementById('vsNewsStatus').textContent
    }));
    assert.equal(news.visible,true);assert.ok(news.count>=2);
    assert.match(news.text,/Nvidia|NVIDIA/i);assert.match(news.text,/services sector|ISM|servicios/i);
    assert.ok(news.links.every(x=>x.href.startsWith('https://news.google.com/')&&x.rel.includes('noopener')));
    assert.ok(news.width<=2);
    const simulate=(r,px,priceAt=Date.now())=>page.evaluate(({r,px,priceAt})=>{
      const now=Date.now();
      const frames=new Map([
       [240,{ok:true,direction:'Alcista',closedAt:now-3600000}],
       [60,{ok:true,direction:'Alcista',closedAt:now-2*60000,low:89850,high:90150}],
       [15,{ok:true,direction:'Alcista',closedAt:now-60000,low:89900,high:90100}],
       [5,{ok:true,direction:'Alcista',closedAt:now-30000,breakHigh:90125.34,breakLow:89765.12,recentBreak:'Sin ruptura 3 velas'}]
      ]);
      window.BTCManualRadar.snapshot=()=>frames;
      window.BTCConfluence.snapshot=()=>r;
      state.price=px;state.lastPriceAt=priceAt;
      BTCVisual.render();
      return {context:document.getElementById('vsDecision').textContent,
       entry:document.getElementById('vsEntryStatus').textContent,
       activation:document.getElementById('vsActivationLevel').textContent,
       activationHint:document.getElementById('vsActivationHint').textContent,
       invalidation:document.getElementById('vsInvalidationLevel').textContent,
       invalidationHint:document.getElementById('vsInvalidationHint').textContent,
       overflow:document.documentElement.scrollWidth-innerWidth};
    },{r,px,priceAt});
    const long=await simulate({status:'OBSERVAR LONG',side:'LONG',ready:false,checks:[]},90000);
    assert.equal(long.entry,'ENTRADA LONG NO CONFIRMADA');
    assert.equal(long.activation,'US$90,125.34');
    assert.equal(long.invalidation,'US$89,900.00');
    assert.match(long.activationHint,/cierre 5M/);assert.match(long.invalidationHint,/no es stop/i);
    const short=await simulate({status:'OBSERVAR SHORT',side:'SHORT',ready:false,checks:[]},90000);
    assert.equal(short.activation,'US$89,765.12');
    assert.equal(short.invalidation,'US$90,100.00');
    const noSide=await simulate({status:'CONTEXTO NO ALINEADO',side:null,ready:false,checks:[]},90000);
    assert.equal(noSide.activation,'—');assert.equal(noSide.invalidation,'—');
    const stale=await simulate({status:'DATOS INCOMPLETOS',side:null,ready:false,checks:[]},90000,Date.now()-60000);
    assert.equal(stale.activation,'—');assert.equal(stale.invalidation,'—');
    assert.ok([long,short,noSide,stale].every(x=>x.overflow<=2));
    assert.deepEqual(errors,[]);
    console.log('NEWS_AND_LEVELS_BROWSER_PASS',width,JSON.stringify({newsCount:news.count,long,short,errors}));
   }finally{await page.close()}
  }
  console.log('NEWS_AND_ENTRY_LEVELS_REGRESSION_PASS');
 }catch(e){console.error('NEWS_LEVELS_HOLD',e.stack||e.message);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
})();