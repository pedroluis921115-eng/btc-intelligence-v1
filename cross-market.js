/* BTC Intelligence V6 · contraste de precio BTCUSDT perpetuo 5M, sin señales ni órdenes. */
(function(root){
'use strict';
const FIVE=300000,MAX_AGE=600000,MIN_MOVE_PCT=.025,POLL_MS=120000;
const CONFIG=[
 {id:'binance',label:'Binance',url:'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=5m&limit=18'},
 {id:'okx',label:'OKX',url:'https://www.okx.com/api/v5/market/candles?instId=BTC-USDT-SWAP&bar=5m&limit=18'}
];
const NAMES={bybit:'Bybit',binance:'Binance',okx:'OKX'};
const $=id=>root?.document?.getElementById(id);
function barOf(raw,source,now){
 let row;
 if(source==='bybit'&&raw&&typeof raw==='object'&&!Array.isArray(raw))
  row=[raw.ts,raw.open,raw.high,raw.low,raw.close];
 else if(Array.isArray(raw))row=raw;
 else return null;
 if(source==='okx'&&String(row[8])!=='1')return null; // OKX: confirm=1 cerrada.
 const ts=Number(row[0]),open=Number(row[1]),high=Number(row[2]),low=Number(row[3]),close=Number(row[4]);
 if(!Number.isSafeInteger(ts)||ts<=0||ts%FIVE!==0||ts+FIVE>now||
  ![open,high,low,close].every(Number.isFinite)||open<=0||low<=0||
  high<Math.max(open,close)||low>Math.min(open,close))return null;
 return {ts,open,high,low,close};
}
function parseVenue(source,payload,now=Date.now()){
 let raw;
 if(source==='bybit'){
  if(payload?.ok!==true||payload.source!=='Bybit'||!Array.isArray(payload.bars5m))
   return {ok:false,reason:'Radar Bybit no disponible; no se duplica Binance'};
  raw=payload.bars5m;
 }else if(source==='binance'){
  if(!Array.isArray(payload))return {ok:false,reason:'Formato Binance no válido'};
  raw=payload;
 }else if(source==='okx'){
  if(payload?.code!=='0'||!Array.isArray(payload.data))return {ok:false,reason:'Formato OKX no válido'};
  raw=payload.data;
 }else return {ok:false,reason:'Fuente no admitida'};
 if(raw.length>100)return {ok:false,reason:'Respuesta excesiva'};
 const map=new Map();
 for(const row of raw){
  const b=barOf(row,source,now);
  if(b)map.set(b.ts,b);
 }
 const bars=[...map.values()].sort((a,b)=>a.ts-b.ts).slice(-24);
 if(bars.length<5)return {ok:false,reason:'Menos de 5 velas 5M cerradas'};
 const newest=bars[bars.length-1],age=now-(newest.ts+FIVE);
 if(age<0||age>MAX_AGE)return {ok:false,reason:'Velas 5M desactualizadas'};
 for(let i=bars.length-4;i<bars.length;i++)
  if(i>0&&bars[i].ts-bars[i-1].ts!==FIVE)
   return {ok:false,reason:'Huecos recientes 5M'};
 return {ok:true,source,bars,latestAt:newest.ts,closedAt:newest.ts+FIVE};
}
function atTime(v,ts){
 if(!v?.ok)return null;
 const map=new Map(v.bars.map(b=>[b.ts,b])),last=map.get(ts);
 if(!last)return null;
 const before=[ts-3*FIVE,ts-2*FIVE,ts-FIVE].map(t=>map.get(t));
 if(before.some(x=>!x))return null;
 const changePct=(last.close/last.open-1)*100;
 const direction=changePct>=MIN_MOVE_PCT?'LONG':
  changePct<=-MIN_MOVE_PCT?'SHORT':'NEUTRAL';
 const high=Math.max(...before.map(b=>b.high)),low=Math.min(...before.map(b=>b.low));
 const breakout=last.close>high?'LONG':last.close<low?'SHORT':'NONE';
 return {ts,direction,changePct,breakout,close:last.close};
}
function compareVenues(venues,side,now=Date.now()){
 const names=['bybit','binance','okx'];
 const all=names.map(id=>({id,v:venues?.[id]||{ok:false,reason:'Sin datos'}}));
 const times=[...new Set(all.flatMap(({v})=>v?.ok?v.bars.map(x=>x.ts):[]))]
  .filter(t=>t+FIVE<=now&&now-(t+FIVE)<=MAX_AGE).sort((a,b)=>b-a);
 let at=null,rows=null;
 for(const t of times){
  const selected=all.map(({id,v})=>({id,source:v,reading:atTime(v,t)}));
  if(selected.filter(x=>x.reading).length>=2){at=t;rows=selected;break}
 }
 if(!rows)return {status:'unavailable',label:'SIN VELAS COMPARABLES',
  detail:'Se requieren al menos 2 mercados con la misma vela 5M cerrada y vigente.',
  time:null,coverage:0,support:0,against:0,breakoutSupport:0,
  sources:all.map(({id,v})=>({id,label:NAMES[id],status:'UNAVAILABLE',
   why:v?.ok?'Sin vela 5M alineada':'Sin fuente: '+(v.reason||'no disponible')}))};
 const expected=['LONG','SHORT'].includes(side)?side:null;
 let support=0,against=0,breakoutSupport=0,coverage=0;
 const sources=rows.map(({id,source,reading})=>{
  if(!reading)return {id,label:NAMES[id],status:'UNAVAILABLE',
   why:source?.ok?'Sin vela 5M del mismo cierre':'Sin fuente: '+(source.reason||'no disponible')};
  coverage++;
  if(expected&&reading.direction===expected){support++;if(reading.breakout===expected)breakoutSupport++}
  else if(expected&&reading.direction!=='NEUTRAL')against++;
  return {id,label:NAMES[id],status:!expected?'OBSERVADA':
   reading.direction===expected?'APOYA':reading.direction==='NEUTRAL'?'NEUTRAL':'CONTRADICE',
   ...reading};
 });
 let status='no-bias',label='SIN SESGO DE ENTRADA';
 if(expected){
  if(against>0){status='conflict';label='CONTRADICCIÓN ENTRE EXCHANGES'}
  else if(support===3){status='aligned';label='COINCIDEN 3/3 EN DIRECCIÓN 5M'}
  else if(support===2){status='partial';label='COINCIDEN 2/3 · PARCIAL'}
  else {status='weak';label='DIRECCIÓN NO CONFIRMADA'}
 }
 const detail=!expected?
  'Se comparan movimientos; falta sesgo 4H/1H para contrastar una dirección de entrada.':
  'Coincidencia direccional 5M: '+support+'/3 mercados; '+against+
  ' contrarios; '+breakoutSupport+' cierres con ruptura de 3 velas del lado '+expected+
  '. No demuestra una entrada rentable.';
 return {status,label,detail,side:expected,time:at+FIVE,coverage,support,against,breakoutSupport,sources};
}
const results=new Map(),controllers=new Set();
let active=true,running=false,lastAttempt=0;
function bybitFrame(){
 const f=root?.BTCManualRadar?.snapshot?.().get(5);
 return parseVenue('bybit',f,Date.now());
}
function snapshot(){
 const now=Date.now();
 const market={bybit:bybitFrame()};
 for(const cfg of CONFIG){
  const item=results.get(cfg.id);
  market[cfg.id]=item&&now-item.receivedAt<=POLL_MS+150000?
   parseVenue(cfg.id,item.payload,now):
   {ok:false,reason:item?.error||'Consulta pendiente o desactualizada'};
 }
 const c=root?.BTCConfluence?.snapshot?.();
 const side=c&&c.status!=='DATOS INCOMPLETOS'?c.side:null;
 return compareVenues(market,side,now);
}
function formatTime(ts){
 return new Date(ts).toLocaleTimeString('es-ES',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
}
function render(){
 if(!active||!$('vsCrossSummary'))return;
 const r=snapshot();
 $('vsCrossSummary').textContent='3 EXCHANGES · '+r.label;
 $('vsCrossReason').textContent=r.detail+(r.time?' · Vela cerrada '+formatTime(r.time)+' BRT.':'');
 const list=$('vsCrossRows');
 if(!list)return;
 list.replaceChildren();
 for(const item of r.sources){
  const node=root.document.createElement('div');node.className='vs-cross-row';
  const name=root.document.createElement('strong');name.textContent=item.label;
  const info=root.document.createElement('span');
  info.textContent=item.reading===null||item.status==='UNAVAILABLE'?
   'Sin dato comparable · '+(item.why||'') :
   item.status+' · '+(item.changePct>0?'+':'')+item.changePct.toFixed(3)+'% en 5M · '+
    (item.breakout==='LONG'?'ruptura superior':item.breakout==='SHORT'?'ruptura inferior':'sin ruptura de 3 velas');
  node.appendChild(name);node.appendChild(info);list.appendChild(node);
 }
 $('vsCrossLimit').textContent=
  'BTCUSDT futuros perpetuos lineales (Bybit y Binance) / BTC-USDT-SWAP (OKX). '+
  'Solo precio en la misma vela cerrada; movimiento mínimo orientativo ±0,025%. '+
  'Los niveles absolutos no son idénticos entre exchanges. Sin OI combinado, sin '+
  'señal LONG/SHORT y sin validación económica.';
}
async function fetchOne(cfg){
 const controller=new AbortController();controllers.add(controller);
 const timer=root.setTimeout(()=>controller.abort(),7500);
 try{
  const response=await root.fetch(cfg.url,{signal:controller.signal,cache:'no-store',credentials:'omit'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const payload=await response.json();
  const parsed=parseVenue(cfg.id,payload,Date.now());
  if(!parsed.ok)throw Error(parsed.reason);
  if(active)results.set(cfg.id,{payload,receivedAt:Date.now()});
 }catch(e){
  if(active)results.set(cfg.id,{error:e.name==='AbortError'?'Tiempo agotado':'Sin fuente reciente',receivedAt:Date.now()});
 }finally{root.clearTimeout(timer);controllers.delete(controller)}
}
async function refresh(force=false){
 if(!active||running||root?.document?.hidden||$('vsPaneAnalysis')?.hidden)return;
 if(!force&&Date.now()-lastAttempt<POLL_MS)return;
 if(force&&Date.now()-lastAttempt<20000)return;
 lastAttempt=Date.now();running=true;
 try{await Promise.all(CONFIG.map(fetchOne))}
 finally{running=false;render()}
}
function init(){
 if(!$('vsCrossSummary'))return;
 render();refresh();
 root.setInterval(()=>{if(active&&!root.document.hidden){render();refresh()}},30000);
 root.document.addEventListener('visibilitychange',()=>{if(active&&!root.document.hidden){render();refresh()}});
 $('vsEntryQuality')?.addEventListener('toggle',()=>{if($('vsEntryQuality').open){render();refresh(true)}});
 $('vsCrossMarket')?.addEventListener('toggle',()=>{if($('vsCrossMarket').open){render();refresh(true)}});
 root.document.addEventListener('btc:viewchange',e=>{if(e.detail?.view==='analysis'){render();refresh()}});
 root.addEventListener('pagehide',()=>{active=false;for(const c of controllers)c.abort();controllers.clear()},{once:true});
}
if(typeof module==='object'&&module.exports)
 module.exports={barOf,parseVenue,atTime,compareVenues,MIN_MOVE_PCT,FIVE};
if(root?.document){
 root.BTCCrossMarket={snapshot,refresh,render};
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
}
})(typeof window==='undefined'?null:window);
