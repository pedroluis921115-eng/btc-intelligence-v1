'use strict';
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert/strict');
const puppeteer=require('C:\\Users\\pedro\\AppData\\Local\\npm-cache\\_npx\\4b4c857f6efdfb61\\node_modules\\puppeteer');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const target=path.resolve(root,decodeURIComponent(req.url.split('?')[0]).replace(/^[/\\]+/,'')||'index.html');
 if(!target.startsWith(root+path.sep)||!fs.existsSync(target)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':mime[path.extname(target)]||'text/plain'});fs.createReadStream(target).pipe(res)
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [390,1280]){
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.setViewport({width,height:width===390?844:800});
   await page.setRequestInterception(true);
   page.on('request',req=>req.url().startsWith('http://127.0.0.1:')?req.continue():req.abort().catch(()=>{}));
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:18000});
   await page.waitForFunction(()=>!!document.querySelector('#vsInternalDiagnostics [data-fold-card="fold-02"]'),{timeout:7000});
   await page.click('[data-vs-view="liquidity"]');
   const report=await page.evaluate(()=>{
    function visible(e){
     if(!e)return false;
     for(let p=e;p;p=p.parentElement){
      if(p.hidden||getComputedStyle(p).display==='none'||getComputedStyle(p).visibility==='hidden')return false;
     }
     return true;
    }
    const sentimental=document.querySelector('[data-fold-card="fold-02"]');
    const summary=document.querySelector('[data-fold-card="fold-12"]');
    const alerts=document.getElementById('alertsPanel');
    const scope=document.getElementById('vsAdvancedMarket');
    return {
     sentimentHidden:!visible(sentimental),
     sentimentParked:document.getElementById('vsInternalDiagnostics').contains(sentimental),
     sentimentDataPreserved:!!document.getElementById('hourlySentimentLabel'),
     sentimentAbsentFromAdvanced:!scope.contains(sentimental),
     summaryParked:document.getElementById('vsInternalDiagnostics').contains(summary),
     summaryAbsentFromAdvanced:!scope.contains(summary),
     summaryVisible:visible(summary),summaryOpen:!!summary?.querySelector('details')?.open,
     alertsVisible:visible(alerts),
     alertsParked:document.getElementById('vsInternalDiagnostics').contains(alerts),
     alertsRemovedFromAdvanced:!scope.contains(alerts),
     alertsDataPreserved:!!document.getElementById('alerts')&&!!document.getElementById('threshold')&&!!document.getElementById('distance')&&!!document.getElementById('apply'),
     sameSummary:summary?.textContent.includes('Resumen del mercado'),
     sameAlerts:alerts?.textContent.includes('Alertas en pantalla'),
     noTradeTab:!document.querySelector('[data-vs-view="trade"]'),
     noTradeShortcut:!document.querySelector('[data-vs-go="trade"]'),
     visibleNavTabs:[...document.querySelectorAll('#vsRoot .vs-nav [role="tab"]')].map(x=>x.textContent.trim()),
     tradePaneHidden:document.getElementById('vsPaneTrade').hidden,
     tradePlannerPreserved:!!document.getElementById('manualRiskCalculate')&&!!document.getElementById('manualPartialCalculate')&&!!document.getElementById('manualJournalPanel'),
     oldMapHidden:!visible(document.getElementById('vsOriginalModel')),
     oldMapParked:document.getElementById('vsInternalDiagnostics').contains(document.getElementById('vsOriginalModel')),
     oldMapModelPreserved:document.getElementById('vsOriginalModel').contains(document.getElementById('heat')),
     oldMapNotInsideLiquidity:!document.getElementById('vsPaneLiquidity').contains(document.getElementById('vsOriginalModel')),
     venueTotalsHidden:!visible(document.getElementById('vsVenueOiDetails')),
     venueTotalsParked:document.getElementById('vsInternalDiagnostics').contains(document.getElementById('vsVenueOiDetails')),
     venueTotalsAbsentFromLiquidity:!document.getElementById('vsPaneLiquidity').contains(document.getElementById('vsVenueOiDetails')),
     venueSourcesPreserved:['vsOibinanceValue','vsOibybitValue','vsOiokxValue','vsOiTotal'].every(id=>!!document.getElementById(id)),
     advancedOiHidden:!visible(document.querySelector('[data-fold-card="fold-10"]')),
     advancedOiParked:document.getElementById('vsInternalDiagnostics').contains(document.querySelector('[data-fold-card="fold-10"]')),
     advancedOiNotInAdvanced:!document.getElementById('vsAdvancedMarket').contains(document.querySelector('[data-fold-card="fold-10"]')),
     advancedOiContentPreserved:document.querySelector('[data-fold-card="fold-10"]')?.textContent.includes('Open Interest'),
     fearGreedKeptInAdvanced:!!document.getElementById('vsAdvancedMarket').querySelector('[data-fold-card="fold-01"]'),
     liquidationsKeptInAdvanced:!!document.getElementById('vsAdvancedMarket').querySelector('[data-fold-card="fold-05"]'),
     obsoleteMapButtonGone:!document.querySelector('#vsPaneAnalysis .vs-short-actions')&&!document.querySelector('#vsPaneAnalysis .vs-short-actions button'),
     usefulOiShortcutKept:!!document.querySelector('#vsOiUnderstanding button[data-vs-go="liquidity"]'),
     detailsExplanationsKept:!!document.getElementById('vsAnalysisEvidence'),
     newMapVisible:visible(document.getElementById('vsLiqVisualSection'))&&document.getElementById('vsLiqCanvas').getBoundingClientRect().height>=300,
     oi15StillThere:visible(document.getElementById('vsOiExplain15')),
     oi60StillThere:visible(document.getElementById('vsOiExplain60')),
     navGridColumns:getComputedStyle(document.querySelector('#vsRoot .vs-nav')).gridTemplateColumns.split(' ').length,
     width:innerWidth,scroll:document.documentElement.scrollWidth
    };
   });
   console.log('PANEL_STATE',width,JSON.stringify(report));
   assert.equal(report.sentimentHidden,true);
   assert.equal(report.sentimentParked,true);
   assert.equal(report.sentimentDataPreserved,true);
   assert.equal(report.sentimentAbsentFromAdvanced,true);
   assert.equal(report.summaryVisible,false);
   assert.equal(report.summaryOpen,false);
   assert.equal(report.summaryParked,true);
   assert.equal(report.summaryAbsentFromAdvanced,true);
   assert.equal(report.alertsVisible,false);
   assert.equal(report.alertsParked,true);
   assert.equal(report.alertsRemovedFromAdvanced,true);
   assert.equal(report.alertsDataPreserved,true);
   assert.equal(report.sameSummary,true);
   assert.equal(report.sameAlerts,true);
   assert.equal(report.noTradeTab,true);
   assert.equal(report.noTradeShortcut,true);
   assert.deepEqual(report.visibleNavTabs,['ANÁLISIS','LIQUIDEZ']);
   assert.equal(report.tradePaneHidden,true);
   assert.equal(report.tradePlannerPreserved,true);
   assert.equal(report.oldMapHidden,true);
   assert.equal(report.oldMapParked,true);
   assert.equal(report.oldMapModelPreserved,true);
   assert.equal(report.oldMapNotInsideLiquidity,true);
   assert.equal(report.venueTotalsHidden,true);
   assert.equal(report.venueTotalsParked,true);
   assert.equal(report.venueTotalsAbsentFromLiquidity,true);
   assert.equal(report.venueSourcesPreserved,true);
   assert.equal(report.advancedOiHidden,true);
   assert.equal(report.advancedOiParked,true);
   assert.equal(report.advancedOiNotInAdvanced,true);
   assert.equal(report.advancedOiContentPreserved,true);
   assert.equal(report.fearGreedKeptInAdvanced,true);
   assert.equal(report.liquidationsKeptInAdvanced,true);
   assert.equal(report.obsoleteMapButtonGone,true);
   assert.equal(report.usefulOiShortcutKept,true);
   assert.equal(report.detailsExplanationsKept,true);
   assert.equal(report.newMapVisible,true);
   assert.equal(report.oi15StillThere,true);
   assert.equal(report.oi60StillThere,true);
   assert.equal(report.navGridColumns,2);
   assert.ok(report.scroll<=report.width+2);
   assert.deepEqual(errors,[]);
   console.log('MAP_SHORTCUT_ONLY_REMOVED_PASS',width,JSON.stringify(report));
   await page.close();
  }
  console.log('MAP_SHORTCUT_REMOVAL_VERIFIED');
 }catch(e){console.error('ONE_BY_ONE_UI_HOLD',e.stack);process.exitCode=1}
 finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})();