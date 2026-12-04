/* BTC Intelligence V6 · estudio prospectivo SOLO PAPER, sin operaciones ni procesos residentes. */
(function(root){
'use strict';
const KEY='btc-intelligence-5m-study-v1',VERSION='BTC_5M_PROSPECTIVE_V1';
const FIVE=300000,MAX=600,COST_PCT=.15,HORIZONS=[3,6,12];
const KINDS=['breakout_body','breakout_weak','retest','sweep','none'];
const KIND_NAMES={
 breakout_body:'Ruptura con cuerpo',breakout_weak:'Ruptura débil',
 retest:'Retesteo',sweep:'Barrida',none:'Sin patrón'
};
const $=id=>root?.document?.getElementById(id);
const CROSS_LABELS={aligned:'3/3',partial:'2/3',conflict:'Contradiccion',weak:'No confirmado',unavailable:'Sin contraste'};
function crossAtObservation(cross,frame,context){
 const missing={status:'unavailable',time:null,coverage:0,support:0,against:0,breakoutSupport:0};
 if(!cross||cross.time!==frame.closedAt||cross.side!==context.side)return missing;
 const {status,time,coverage,support,against,breakoutSupport}=cross;
 if(!['aligned','partial','conflict','weak'].includes(status)||
 ![coverage,support,against,breakoutSupport].every(Number.isInteger)||
 coverage<2||coverage>3||support<0||against<0||support+against>coverage||
 breakoutSupport<0||breakoutSupport>support)return missing;
 const expected=against>0?'conflict':support===3?'aligned':support===2?'partial':'weak';
 if(status!==expected)return missing;
 return {status,time,coverage,support,against,breakoutSupport};
}
function eligible(frame,context,now=Date.now(),cross=null){
 if(!frame?.ok||!context||!['LONG','SHORT'].includes(context.side)||
  context.status==='DATOS INCOMPLETOS'||context.priceFresh!==true||
  !['Bybit','Binance'].includes(frame.source))return null;
 if(!Number.isSafeInteger(frame.closedAt)||frame.closedAt>now||
   now-frame.closedAt>120000||!Number.isFinite(frame.latestClose)||frame.latestClose<=0)return null;
 const quality=frame.quality5m?.[context.side==='LONG'?'long':'short'];
 if(!quality||!KINDS.includes(quality.kind))return null;
 const firstTs=(Math.floor(now/FIVE)+1)*FIVE;
 const key='btc5m:'+frame.closedAt+':'+context.side;
 return {id:key,side:context.side,pattern:quality.kind,source:frame.source,
  observedAt:now,triggerClosedAt:frame.closedAt,firstTs,
  referenceClose:frame.latestClose,confluence:context.ready===true,
  score:Number.isInteger(context.score)?context.score:null,
  cross:crossAtObservation(cross,frame,context),
  entry:null,bars:[],horizons:{},status:'pending',reason:null};
}
function validBar(b){
 return b&&Number.isSafeInteger(b.ts)&&b.ts>0&&
 [b.open,b.high,b.low,b.close].every(x=>Number.isFinite(x)&&x>0)&&
 b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close);
}
function resultFor(bars,side,count){
 if(!Array.isArray(bars)||bars.length<count||!['LONG','SHORT'].includes(side))return null;
 const used=bars.slice(0,count),entry=used[0].open,close=used[count-1].close;
 if(!(entry>0))return null;
 const high=Math.max(...used.map(b=>b.high)),low=Math.min(...used.map(b=>b.low));
 const sign=side==='LONG'?1:-1;
 const grossPct=sign*(close/entry-1)*100,netPct=grossPct-COST_PCT;
 const mfePct=side==='LONG'?(high/entry-1)*100:(1-low/entry)*100;
 const maePct=side==='LONG'?(low/entry-1)*100:(1-high/entry)*100;
 return {endAt:used[count-1].ts+FIVE,close,grossPct,netPct,
  mfePct:Math.max(0,mfePct),maePct:Math.min(0,maePct)};
}
function observe(record,closedBars,source,now=Date.now()){
 if(record.status!=='pending')return record;
 const out={...record,bars:[...record.bars],horizons:{...record.horizons}};
 if(source!==out.source){out.status='interrupted';out.reason='Cambio de mercado de referencia';return out}
 if(!Array.isArray(closedBars))return out;
 const bars=closedBars.filter(validBar).sort((a,b)=>a.ts-b.ts);
 if(bars.length===0)return out;
 const newest=bars[bars.length-1].ts;
 // No retroactividad: solo velas que empezaron DESPUÉS de la detección.
 let next=out.firstTs+out.bars.length*FIVE;
 if(newest>=next&&!bars.some(b=>b.ts===next)){
  out.status='interrupted';out.reason='Hueco en velas futuras';out.bars=[];return out;
 }
 if(now>next+4*FIVE&&newest<next){
  out.status='interrupted';out.reason='Sin velas futuras vigentes';out.bars=[];return out;
 }
 const map=new Map(bars.map(b=>[b.ts,b]));
 while(out.bars.length<12&&map.has(next)&&now>=next+FIVE){
  const b=map.get(next);
  out.bars.push({ts:b.ts,open:b.open,high:b.high,low:b.low,close:b.close});
  for(const n of HORIZONS)if(out.bars.length===n)out.horizons[n]=resultFor(out.bars,out.side,n);
  next+=FIVE;
 }
 if(out.bars.length===12){out.status='complete';out.reason=null;out.bars=[]}
 return out;
}
function interrupt(records,why){
 return records.map(r=>r.status==='pending'?{...r,status:'interrupted',reason:why,bars:[]} : r);
}
function validateStored(raw){
 if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||!/^btc5m:\d{13}:((LONG)|(SHORT))$/.test(raw.id)||
 !['LONG','SHORT'].includes(raw.side)||!KINDS.includes(raw.pattern)||
 !['Bybit','Binance'].includes(raw.source)||!['pending','complete','interrupted'].includes(raw.status)||
 !Number.isSafeInteger(raw.observedAt)||!Number.isSafeInteger(raw.triggerClosedAt)||
 !Number.isSafeInteger(raw.firstTs)||!(raw.referenceClose>0))return null;
 if(raw.firstTs<=raw.observedAt||raw.triggerClosedAt>raw.observedAt||
  raw.firstTs-raw.observedAt>FIVE||raw.observedAt-raw.triggerClosedAt>120000)return null;
 if(!Array.isArray(raw.bars)||raw.bars.length>12||!raw.bars.every(validBar))return null;
 if(raw.bars.some((b,i)=>b.ts!==raw.firstTs+i*FIVE))return null;
 if(!raw.horizons||typeof raw.horizons!=='object')return null;
 const horizons={};
 for(const n of HORIZONS){
  const v=raw.horizons[n];
  if(v===undefined)continue;
  if(!v||[v.endAt,v.close,v.grossPct,v.netPct,v.mfePct,v.maePct].some(x=>!Number.isFinite(x)))return null;
  if(v.endAt!==raw.firstTs+n*FIVE)return null;
  horizons[n]={endAt:v.endAt,close:v.close,grossPct:v.grossPct,netPct:v.netPct,
   mfePct:v.mfePct,maePct:v.maePct};
 }
 if(raw.status==='complete'&&!horizons[12])return null;
 if(raw.status==='pending'&&horizons[12])return null;
 // Legacy records have no contrast; preserve them, never infer past classifications.
 if(raw.cross!==undefined){
  const checked=crossAtObservation({...raw.cross,side:raw.side},{closedAt:raw.triggerClosedAt},{side:raw.side});
  if(!raw.cross||Object.keys(checked).some(k=>checked[k]!==raw.cross[k]))return null;
 }
 return {...raw,bars:raw.status==='pending'?raw.bars:[],horizons};
}
function load(storage){
 try{
  const raw=JSON.parse(storage.getItem(KEY)||'null');
  if(!raw)return {records:[],readOnly:false,warning:''};
  if(raw.format!==VERSION||!Array.isArray(raw.records)||raw.records.length>MAX)
   return {records:[],readOnly:true,warning:'Archivo local incompatible: exporta o conserva los datos. No se sobrescribirá.'};
  const records=raw.records.map(validateStored);
  if(records.some(x=>!x)||new Set(records.map(x=>x.id)).size!==records.length)
   return {records:[],readOnly:true,warning:'Datos locales inválidos: no se sobrescribirán.'};
  return {records,readOnly:false,warning:''};
 }catch{
  return {records:[],readOnly:true,warning:'No se pudo leer el estudio local. No se sobrescribirá.'};
 }
}
function persist(storage,records){
 const payload=JSON.stringify({format:VERSION,assumptions:'5.5 bp fee + 2 bp slippage each side; no funding',records});
 try{storage.setItem(KEY,payload);return storage.getItem(KEY)===payload}catch{return false}
}
function crossSummary(records){
 const map=new Map();
 let captured=0,matched=0,legacy=0;
 for(const r of records){
  if(!r.cross){legacy++;continue}
  captured++;
  if(r.cross.status!=='unavailable')matched++;
  const key=[r.pattern,r.side,r.source,r.cross.status].join('|');
  if(!map.has(key))map.set(key,{pattern:r.pattern,side:r.side,source:r.source,status:r.cross.status,registered:0,horizons:{}});
  const g=map.get(key);g.registered++;
  for(const n of HORIZONS){
   const value=r.horizons?.[n];
   if(!value)continue;
   const h=g.horizons[n]||{n:0,sum:0,positive:0};
   h.n++;h.sum+=value.netPct;h.positive+=Number(value.netPct>0);g.horizons[n]=h;
  }
 }
 const groups=[...map.values()].map(g=>({...g,horizons:Object.fromEntries(HORIZONS.map(n=>{
  const h=g.horizons[n];return [n,{n:h?.n||0,meanNet:h?h.sum/h.n:null,positive:h?.positive||0}];
 }))}));
 return {captured,matched,legacy,groups};
}
function summary(records){
 const complete=records.filter(r=>r.status==='complete'),pending=records.filter(r=>r.status==='pending').length,
 interrupted=records.filter(r=>r.status==='interrupted').length;
 const groups=[];
 for(const pattern of KINDS)for(const side of ['LONG','SHORT']){
  // Las mediciones de 15/30m válidas sobreviven a una interrupción posterior.
  const relevant=records.filter(r=>r.pattern===pattern&&r.side===side&&
   HORIZONS.some(n=>Boolean(r.horizons?.[n])));
  if(!relevant.length)continue;
  const horizons={};
  for(const n of HORIZONS){
   const rows=relevant.map(r=>r.horizons[n]).filter(Boolean);
   horizons[n]={
    n:rows.length,
    positive:rows.filter(x=>x.netPct>0).length,
    meanNet:rows.length?rows.reduce((s,x)=>s+x.netPct,0)/rows.length:null,
    meanMfe:rows.length?rows.reduce((s,x)=>s+x.mfePct,0)/rows.length:null,
    meanMae:rows.length?rows.reduce((s,x)=>s+x.maePct,0)/rows.length:null
   };
  }
  groups.push({pattern,side,kind:KIND_NAMES[pattern],count:relevant.length,horizons});
 }
 return {total:records.length,complete:complete.length,pending,interrupted,
  h15:records.filter(r=>Boolean(r.horizons?.[3])).length,
  h30:records.filter(r=>Boolean(r.horizons?.[6])).length,groups,cross:crossSummary(records)};
}
let records=[],active=true,readOnly=false,warning='',storageRef=null,lastTick=0;
function save(){
 if(readOnly)return false;
 const ok=storageRef?persist(storageRef,records):false;
 if(!ok){readOnly=true;warning='Almacenamiento local no disponible: estudio detenido para no perder observaciones.'}
 return ok;
}
function text(id,str){const n=$(id);if(n)n.textContent=str}
function pct(v){return Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—'}
function render(){
 const details=$('vsPaperStudy');
 if(!details)return;
 const s=summary(records);
 text('vsPaperSummary','ESTUDIO PAPER 5M · '+s.complete+' completos (60M) · '+s.h15+' a 15M · '+s.pending+' pendientes'+
  (s.interrupted?' · '+s.interrupted+' incompletos':''));
 text('vsPaperStatus',warning||(
  s.total>=MAX?'Límite de '+MAX+' expedientes: exporta y conserva este estudio; no se borran registros.':
  'Seguimiento solo con la app visible · estudio local, sin sincronización entre dispositivos.'));
 const body=$('vsPaperGroups');if(!body)return;
 body.replaceChildren();
 if(!s.groups.length){
  text('vsPaperEmpty','Todavía no hay grupos cerrados. Se registran observaciones nuevas con dirección 4H/1H y velas 5M vigentes; no se reconstruyen resultados anteriores.');
 }else{
  text('vsPaperEmpty','');
  for(const g of s.groups){
   const item=root.document.createElement('div');item.className='vs-paper-group';
   const title=root.document.createElement('strong');
   title.textContent=g.side+' · '+g.kind+' · '+g.count+' expedientes';item.appendChild(title);
   const line=root.document.createElement('div');line.className='vs-paper-grid';
   for(const h of HORIZONS){
    const value=g.horizons[h],cell=root.document.createElement('span');
    cell.textContent=(h*5)+'M: n='+value.n+' · neto '+pct(value.meanNet)+
     ' · favor '+pct(value.meanMfe)+' · contra '+pct(value.meanMae)+
     ' · '+value.positive+' netos positivos';line.appendChild(cell);
   }
   item.appendChild(line);body.appendChild(item);
  }
 }
 const c=s.cross;
 text('vsPaperCrossSummary','CONTRASTE PAPER ? '+c.matched+'/'+c.captured+' velas comparables'+(c.legacy?' ? '+c.legacy+' anteriores sin contraste':''));
 const crossBody=$('vsPaperCrossGroups');
 if(crossBody){
  crossBody.replaceChildren();
  for(const g of c.groups){
   const row=root.document.createElement('div');row.className='vs-paper-group';
   const title=root.document.createElement('strong');
   title.textContent=g.side+' ? '+KIND_NAMES[g.pattern]+' ? '+g.source+' ? '+CROSS_LABELS[g.status]+' ? '+g.registered+' registrados';
   row.appendChild(title);
   const line=root.document.createElement('div');line.className='vs-paper-grid';
   for(const n of HORIZONS){
    const h=g.horizons[n],cell=root.document.createElement('span');
    cell.textContent=n*5+'M: n='+h.n+' ? neto '+pct(h.meanNet)+' ? '+h.positive+' positivos';line.appendChild(cell);
   }
   row.appendChild(line);crossBody.appendChild(row);
  }
 }
 text('vsPaperMethod','Cada registro compara 3/6/12 velas 5M COMPLETAS posteriores a la detección (inicio en la siguiente vela íntegra). Entrada PAPER = apertura de esa primera vela; salida = cierre de la vela 3/6/12. MFE/MAE = extremos de esas velas, sin secuencia intravela ni stops ejecutados. Neto: comisión 5,5 pb + deslizamiento supuesto 2 pb por lado (0,15% ida/vuelta). Sin funding, spread adicional ni garantía de ejecución. Grupos solapados/no independientes; no concluir ventaja con muestras pequeñas (orientación: ≥30 por grupo, con validación adicional).');
}
function pulse(){
 if(!active||root.document.hidden||readOnly)return;
 const now=Date.now();
 if(lastTick&&now-lastTick>180000){
  records=interrupt(records,'Seguimiento interrumpido: inactividad o suspensión del navegador');
  save();
 }
 lastTick=now;
 const frame=root.BTCManualRadar?.snapshot?.().get(5);
 const context=root.BTCConfluence?.snapshot?.();
 let modified=false;
 if(frame?.ok&&Array.isArray(frame.bars5m)){
  for(let i=0;i<records.length;i++){
   if(records[i].status!=='pending')continue;
   const next=observe(records[i],frame.bars5m,frame.source,now);
   if(JSON.stringify(next)!==JSON.stringify(records[i])){records[i]=next;modified=true}
  }
 }else{
  for(let i=0;i<records.length;i++){
   const rec=records[i],expected=rec.firstTs+rec.bars.length*FIVE;
   if(rec.status==='pending'&&now>expected+4*FIVE){
    records[i]={...rec,status:'interrupted',reason:'Sin velas 5M verificables',bars:[]};
    modified=true;
   }
  }
 }
 if(records.length<MAX&&frame){
  const next=eligible(frame,context,now,root.BTCCrossMarket?.snapshot?.());
  if(next&&!records.some(r=>r.id===next.id)){
   records.push(next);modified=true;
  }
 }
 if(modified)save();
 render();
}
function stop(reason){
 if(!active)return;active=false;
 const outstanding=records.filter(r=>r.status==='pending').length;
 if(outstanding){
  records=interrupt(records,reason);
  if(!readOnly)save();
 }
}
function download(){
 const payload={format:VERSION,exportedAt:new Date().toISOString(),
  instrument:'BTCUSDT perp',method:'prospective paper 5m closed candles; no orders',
  records};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=root.document.createElement('a');
 link.href=url;link.download='btc-intelligence-paper-5m-'+new Date().toISOString().slice(0,10)+'.json';
 root.document.body.appendChild(link);link.click();link.remove();
 root.setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function init(){
 if(!$('vsPaperStudy'))return;
 let data;
 try{storageRef=root.localStorage;data=load(storageRef)}catch{data={records:[],readOnly:true,warning:'Almacenamiento local no disponible: estudio detenido.'}}
 records=data.records;readOnly=data.readOnly;warning=data.warning;
 if(!readOnly){
  const activeBefore=records.some(r=>r.status==='pending');
  if(activeBefore){records=interrupt(records,'Cierre o reinicio anterior: seguimiento no continuo');save()}
 }
 $('vsPaperExport')?.addEventListener('click',download);
 render();pulse();
 root.setInterval(()=>{if(active&&!root.document.hidden)pulse()},15000);
 root.document.addEventListener('visibilitychange',()=>{
  if(root.document.hidden){
   const was=records.some(r=>r.status==='pending');
   if(was){records=interrupt(records,'Pestaña oculta: seguimiento no continuo');if(!readOnly)save()}
   lastTick=0;render();
  }else if(active){lastTick=0;pulse()}
 });
 root.addEventListener('pagehide',()=>stop('Sesión cerrada: seguimiento no continuo'),{once:true});
}
if(typeof module==='object'&&module.exports)
 module.exports={eligible,observe,interrupt,resultFor,summary,crossAtObservation,crossSummary,validateStored,load,persist,COST_PCT,FIVE};
if(root?.document){
 root.BTCPaperStudy={refresh:pulse,getSummary:()=>summary(records),getRecords:()=>records.map(x=>({...x}))};
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});
 else init()
}
})(typeof window==='undefined'?null:window);
