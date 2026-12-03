'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html';
 const file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end('not found');return}
 res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
 fs.createReadStream(file).pipe(res)
});
const cases=[
 {name:'incomplete stale or unavailable',input:{status:'DATOS INCOMPLETOS',detail:'Precio actual no disponible.',side:null,ready:false,checks:[]},title:'DATOS INSUFICIENTES',entry:'ENTRADA: NO EVALUABLE',stage:'unavailable',reason:'Precio actual no disponible.',caution:'Sin datos vigentes'},
 {name:'unaligned frames',input:{status:'CONTEXTO NO ALINEADO',detail:'4H y 1H no tienen la misma dirección.',side:null,ready:false,checks:[]},title:'SIN DIRECCIÓN CLARA',entry:'ENTRADA: SIN CONFIRMACIÓN',stage:'waiting',reason:'4H y 1H no tienen la misma dirección.',caution:'Sin sesgo alineado'},
 {name:'short context but missing confirmation',input:{status:'OBSERVAR SHORT',side:'SHORT',ready:false,checks:[{label:'4H y 1H coinciden',ok:true},{label:'15M coincide',ok:true},{label:'Ruptura 5M cerrada',ok:false},{label:'Flujo vendedor 5M',ok:false},{label:'Referencia cercana',ok:false}]},title:'CONTEXTO BAJISTA',entry:'ENTRADA SHORT NO CONFIRMADA',stage:'waiting',reason:'Ruptura 5M cerrada',caution:'La dirección del mercado'},
 {name:'long context but missing confirmation',input:{status:'OBSERVAR LONG',side:'LONG',ready:false,checks:[{label:'4H y 1H coinciden',ok:true},{label:'15M alcista',ok:false},{label:'Ruptura 5M',ok:true},{label:'Flujo comprador',ok:true},{label:'Referencia cercana',ok:true}]},title:'CONTEXTO ALCISTA',entry:'ENTRADA LONG NO CONFIRMADA',stage:'waiting',reason:'15M alcista',caution:'La dirección del mercado'},
 {name:'short confluence observed not validated entry',input:{status:'CONFLUENCIA DESCRIPTIVA SHORT',side:'SHORT',ready:true,checks:[]},title:'CONTEXTO BAJISTA',entry:'CONFLUENCIA SHORT OBSERVADA · REVISAR',stage:'observed',reason:'5 condiciones técnicas',caution:'no son 5 aciertos'},
 {name:'long confluence observed not validated entry',input:{status:'CONFLUENCIA DESCRIPTIVA LONG',side:'LONG',ready:true,checks:[]},title:'CONTEXTO ALCISTA',entry:'CONFLUENCIA LONG OBSERVADA · REVISAR',stage:'observed',reason:'5 condiciones técnicas',caution:'No demuestra ventaja estadística'}
];
(async()=>{let browser;
 try{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [320,390,1280]){
   const page=await browser.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewport({width,height:width===320?780:width===390?844:800});
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{}));
    await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
    await page.waitForFunction(()=>!!window.BTCVisual?.render&&!!window.BTCConfluence?.snapshot,{timeout:8000});
    const initial=await page.evaluate(()=>({
      tabs:[...document.querySelectorAll('[data-vs-view]')].map(x=>x.textContent.trim()),
      existing:!!document.querySelector('#vsEntryStatus'),
      version:document.querySelector('script[src*="visual-shell.js"]')?.src.includes('v61-news-entry-levels-20261203')
    }));
    assert.deepEqual(initial.tabs,['ANÁLISIS','LIQUIDEZ']);assert.equal(initial.existing,true);assert.equal(initial.version,true);
    for(const scenario of cases){
     const ui=await page.evaluate(r=>{
      window.BTCConfluence.snapshot=()=>r;
      window.BTCVisual.render();
      const text=id=>document.getElementById(id).textContent;
      return {
       title:text('vsDecision'),entry:text('vsEntryStatus'),stage:document.getElementById('vsDecisionCard').dataset.stage,
       reason:text('vsDecisionReason'),caution:text('vsDecisionLabel'),
       overflow:document.documentElement.scrollWidth-innerWidth
      };
     },scenario.input);
     assert.equal(ui.title,scenario.title,width+' '+scenario.name);
     assert.equal(ui.entry,scenario.entry,width+' '+scenario.name);
     assert.equal(ui.stage,scenario.stage,width+' '+scenario.name);
     assert.ok(ui.reason.includes(scenario.reason),JSON.stringify({width,name:scenario.name,ui}));
     assert.ok(ui.caution.includes(scenario.caution));
     assert.ok(!/(VIGILAR (LONG|SHORT)|REVISAR (LONG|SHORT))/.test(ui.title));
     assert.ok(ui.overflow<=2,'horizontal overflow: '+JSON.stringify(ui));
     console.log('ENTRY_CONTEXT_CASE_PASS',width,scenario.name,ui.entry);
    }
    const retained=await page.evaluate(()=>{
     const original=document.getElementById('vsInternalDiagnostics');
     return {
      oldMap:original.contains(document.getElementById('vsOriginalModel')),
      venueOi:original.contains(document.getElementById('vsVenueOiDetails')),
      oldBybitOi:original.contains(document.querySelector('[data-fold-card="fold-10"]')),
      fearGreed:!!document.querySelector('#vsAdvancedMarket [data-fold-card="fold-01"]'),
      macro:!!document.getElementById('vsMacroDetails')
     };
    });
    assert.ok(Object.values(retained).every(Boolean));
    await page.click('[data-vs-view="liquidity"]');
    const liquidity=await page.evaluate(()=>({
     mapHeight:document.getElementById('vsLiqCanvas').getBoundingClientRect().height,
     oi15:!!document.getElementById('vsOiExplain15'),
     oi60:!!document.getElementById('vsOiExplain60')
    }));
    assert.ok(liquidity.mapHeight>=300&&liquidity.oi15&&liquidity.oi60);
    assert.deepEqual(errors,[]);
    console.log('ENTRY_CONTEXT_VIEWPORT_PASS',width,JSON.stringify({retained,liquidity,errors}));
   }finally{await page.close()}
  }
  console.log('ENTRY_CONTEXT_FULL_PASS');
 }catch(e){console.error('ENTRY_CONTEXT_HOLD',e.stack||e);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok))}
})();