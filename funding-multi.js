(function(root){
'use strict';
const H=3600000,TTL=240000,POLL=180000;
const $=id=>root?.document?.getElementById(id);
const num=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(Number(x))?Number(x):null;
const rate=x=>{const v=num(x);return v!==null&&Math.abs(v)<.2?v:null};
const ts=x=>{const v=num(x);return Number.isSafeInteger(v)&&v>0?v:null};
const cfg={
 Bybit:{current:'https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT',history:'https://api.bybit.com/v5/market/funding/history?category=linear&symbol=BTCUSDT&limit=30',ratio:'https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=BTCUSDT&period=1h&limit=3'},
 Binance:{current:'https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT',history:'https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&limit=30',ratio:'https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=BTCUSDT&period=1h&limit=3'},
 OKX:{current:'https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP',history:'https://www.okx.com/api/v5/public/funding-rate-history?instId=BTC-USDT-SWAP&limit=30'}
};
function interval(delta){
 const h=Math.round(delta/H);
 return [1,2,4,8,12,24].includes(h)&&Math.abs(delta-h*H)<60000?h:null;
}
function parseHistory(name,p,now){
 let rows=[];
 if(name==='Bybit'&&p?.retCode===0)rows=p.result?.list||[];
 if(name==='Binance'&&Array.isArray(p))rows=p;
 if(name==='OKX'&&p?.code==='0')rows=p.data||[];
 if(!Array.isArray(rows))return [];
 const m=new Map();
 for(const x of rows){
  if(name==='OKX'?x.instId!=='BTC-USDT-SWAP':x.symbol!=='BTCUSDT')continue;
  const t=ts(name==='Bybit'?x.fundingRateTimestamp:x.fundingTime),r=rate(name==='OKX'?x.realizedRate:x.fundingRate);
  if(t&&t<=now&&r!==null)m.set(t,{t,r});
 }
 return [...m.values()].sort((a,b)=>a.t-b.t).slice(-30);
}
function parseCurrent(name,p,hist,now){
 let x,sourceAt,next,previous,hours,r;
 const last=hist.at(-1);
 if(name==='Bybit'&&p?.retCode===0){
  x=p.result?.list?.[0];if(x?.symbol!=='BTCUSDT')return null;
  sourceAt=ts(p.time);r=rate(x.fundingRate);next=ts(x.nextFundingTime);
  hours=num(x.fundingIntervalHour);
 }else if(name==='Binance'&&p?.symbol==='BTCUSDT'){
  x=p;sourceAt=ts(x.time);r=rate(x.lastFundingRate);next=ts(x.nextFundingTime);
  hours=last&&next?interval(next-last.t):null;
 }else if(name==='OKX'&&p?.code==='0'){
  x=p.data?.[0];if(x?.instId!=='BTC-USDT-SWAP'||x.method!=='current_period')return null;
  sourceAt=ts(x.ts);r=rate(x.fundingRate);next=ts(x.fundingTime);previous=ts(x.prevFundingTime);
  hours=previous&&next?interval(next-previous):null;
 }else return null;
 if(r===null||!sourceAt||sourceAt>now+15000||now-sourceAt>TTL||!next||next<=now||next-now>24*H)return null;
 if(![1,2,4,8,12,24].includes(hours)||next-now>hours*H+60000)hours=null;
 const comparable=hours?hist.slice(1).filter((x,i)=>interval(x.t-hist[i].t)===hours).map(x=>x.r):[];
 const rank=comparable.length>=12?comparable.filter(x=>Math.abs(x)<Math.abs(r)).length/comparable.length:null;
 const label=rank===null?'Sin historial comparable':rank>=.9?'Magnitud alta vs. historial':'Magnitud no extrema vs. historial';
 return {r,next,hours,sourceAt,last:last&&now-last.t<=24*H?last:null,n:comparable.length,rank,label};
}
function parseRatio(name,p,now){
 const rows=name==='Bybit'&&p?.retCode===0?p.result?.list:name==='Binance'&&Array.isArray(p)?p:null;
 if(!Array.isArray(rows))return null;
 const candidates=rows.filter(x=>x.symbol==='BTCUSDT').map(x=>({t:ts(x.timestamp),long:num(name==='Bybit'?x.buyRatio:x.longAccount),short:num(name==='Bybit'?x.sellRatio:x.shortAccount)}))
  .filter(x=>x.t&&x.t<=now&&now-x.t<=2*H&&x.t%H===0&&x.long!==null&&x.short!==null&&x.long>=0&&x.short>=0&&x.long<=1&&x.short<=1&&Math.abs(x.long+x.short-1)<.02)
  .sort((a,b)=>b.t-a.t);
 return candidates.length?candidates:null;
}
function alignedRatios(rows,now){
 const end=Math.floor(now/H)*H;
 const a=rows.Bybit?.ratio?.find(x=>x.t===end),b=rows.Binance?.ratio?.find(x=>x.t===end);
 if(!a||!b)return {status:'Sin comparacion horaria alineada',side:null,end};
 const side=a.long>=.60&&b.long>=.60?'LONG':a.long<=.40&&b.long<=.40?'SHORT':null;
 return {status:side?'Predominio de cuentas '+side+' en ambos mercados':'Sin predominio comun de cuentas',side,end};
}
function interpret(rows,ctx,now){
 const a=alignedRatios(rows,now),valid=Object.values(rows).map(x=>x.current).filter(x=>x&&x.next>now&&now-x.sourceAt<=TTL);
 const pos=valid.filter(x=>x.r>0).length,neg=valid.filter(x=>x.r<0).length;
 const funding=valid.length<2?'Funding: contraste insuficiente':pos===valid.length?'Funding positivo en '+pos+'/'+valid.length+' fuentes vigentes':neg===valid.length?'Funding negativo en '+neg+'/'+valid.length+' fuentes vigentes':'Funding mixto entre fuentes';
 let risk='El funding por si solo no anticipa la direccion. Espera confirmacion del precio.';
 if(ctx?.end===a.end&&Number.isFinite(ctx.pricePct)&&Number.isFinite(ctx.oiPct)){
  if(a.side==='LONG'&&ctx.direction==='down'&&ctx.oiNotable===true&&ctx.oiPct>0)risk='Vigilar riesgo de presion sobre LONG: BTC cae, OI Bybit aumenta de forma relevante y predominan cuentas LONG. No confirma liquidaciones ni una entrada SHORT.';
  else if(a.side==='SHORT'&&ctx.direction==='up'&&ctx.oiNotable===true&&ctx.oiPct>0)risk='Vigilar riesgo de presion sobre SHORT: BTC sube, OI Bybit aumenta de forma relevante y predominan cuentas SHORT. No confirma liquidaciones ni una entrada LONG.';
  else if(ctx.oiNotable===true&&ctx.oiPct<0)risk='OI Bybit en contraccion relevante: se reducen contratos abiertos; no identifica que lado sale ni confirma un suelo o techo.';
  else risk='Contexto horario disponible, sin condicion conjunta de presion definida. No fuerces una entrada por el funding.';
 }
 return {funding,position:a.status,risk,ctx:ctx?.end===a.end?ctx:null,coverage:valid.length};
}
let rows={},last=0,busy=false,active=true;
const pct=x=>Number.isFinite(x)?(x>=0?'+':'')+(x*100).toFixed(4)+'%':'--';
const tm=x=>new Date(x).toLocaleString('es-ES',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function set(id,value){const el=$(id);if(el)el.textContent=value}
function render(){
 if(!$('fundMultiRows'))return;
 const now=Date.now(),fresh={};
 for(const [name,row] of Object.entries(rows))if(now-row.fetchedAt<=TTL)fresh[name]=row;
 const s=interpret(fresh,root.BTCFundingContext?.(),now);
 set('fundMultiHeadline',s.funding+' | '+s.position);
 set('fundMultiRisk',s.risk);
 set('fundMultiContext',s.ctx?'1H cerrada Bybit: precio '+s.ctx.pricePct.toFixed(2)+'% | OI '+s.ctx.oiPct.toFixed(2)+'% | '+tm(s.ctx.end)+' BRT':'Contexto precio/OI 1H no alineado o pendiente.');
 const body=$('fundMultiRows');const methodOpen=Boolean(body.querySelector('.fund-method')?.open);body.replaceChildren();
 const doc=root.document;
 const make=(tag,cls,txt)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const cell=(parent,cls,txt)=>{const e=make('div',cls,txt);parent.appendChild(e);return e};
 const clock=t=>new Date(t).toLocaleTimeString('es-ES',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
 const venues=Object.keys(cfg).map(name=>{
  const row=fresh[name],f=row?.current&&row.current.next>now&&now-row.current.sourceAt<=TTL?row.current:null;
  return {name,f,ratio:row?.ratio?.find(x=>x.t===Math.floor(now/H)*H)};
 });
 const grid=make('div','fund-compare-grid');
 for(const {name,f} of venues){
  const col=make('div','fund-compare-col');
  cell(col,'fund-venue',name);
  cell(col,'fund-mini','Tasa actual');
  cell(col,'fund-value',f?pct(f.r):'--');
  cell(col,'fund-mini',f?(f.hours?f.hours+'h | ':'')+clock(f.next)+' BRT':'Sin dato vigente');
  cell(col,'fund-rank '+(f?.rank>=.9?'fund-rank-high':''),!f?'--':f.rank===null?'Sin historial':f.rank>=.9?'Alta relativa':'No extrema');
  cell(col,'fund-mini fund-last-label','Ultimo pago');
  cell(col,'fund-previous',f?.last?pct(f.last.r):'--');
  cell(col,'fund-mini',f?.last?clock(f.last.t)+' BRT':'--');
  grid.appendChild(col);
 }
 body.appendChild(grid);
 body.appendChild(make('h3','fund-positions-title','Cuentas LONG / SHORT'));
 for(const {name,ratio} of venues.filter(v=>v.name!=='OKX')){
  const line=make('div','fund-position-row');
  cell(line,'fund-venue',name);
  const values=cell(line,'fund-position-values');
  cell(values,'fund-long','LONG '+(ratio?(ratio.long*100).toFixed(1)+'%':'--'));
  cell(values,'fund-short','SHORT '+(ratio?(ratio.short*100).toFixed(1)+'%':'--'));
  const bar=cell(line,'fund-position-bar');
  if(ratio){
   const l=cell(bar,'fund-bar-long');l.style.width=(ratio.long/(ratio.long+ratio.short)*100)+'%';
   const r=cell(bar,'fund-bar-short');r.style.width=(ratio.short/(ratio.long+ratio.short)*100)+'%';
  }
  body.appendChild(line);
 }
 cell(body,'fund-mini fund-ratio-stamp','Muestras 1H | '+tm(Math.floor(now/H)*H)+' BRT | OKX: sin ratio accesible');
 const more=make('details','fund-method');
 more.appendChild(make('summary','','Detalles y metodologia'));
 for(const {name,f} of venues){
  cell(more,'fund-mini',name+': '+(!f?'Sin dato vigente':f.label+' (n='+f.n+' pagos comparables). '+(name==='Binance'?'Tasa publicada. ':'Tasa indicativa. ')+'Proximo pago '+tm(f.next)+' BRT.'+(f.last?' Ultimo pago '+tm(f.last.t)+' BRT.':'')));
 }
 cell(more,'fund-mini','Cuentas: porcentaje de cuentas, no capital. No se suman ni promedian fuentes. OKX: ratio no accesible desde navegador. Alta relativa: supera al menos 90% de magnitudes de pagos del mismo intervalo (minimo 12). Funding positivo: LONG paga a SHORT; negativo: al reves. No predice la direccion.');
 more.open=methodOpen;
 body.appendChild(more);
 set('fundMultiStamp',last?'Consulta '+tm(last)+' BRT | '+s.coverage+'/3 funding vigentes':'Abre esta seccion para consultar las fuentes.');
}
async function get(url){
 if(!url)return null;
 const c=new AbortController(),timer=root.setTimeout(()=>c.abort(),7500);
 try{const res=await root.fetch(url,{signal:c.signal,cache:'no-store',credentials:'omit'});return res.ok?await res.json():null}
 catch{return null}finally{root.clearTimeout(timer)}
}
function visible(){return active&&!root.document.hidden&&$('fundMultiRows')&&$('fundMultiRows').closest('details')?.open&&!$('fundMultiRows').closest('[hidden]')}
async function refresh(force=false){
 if(!visible()||busy||(!force&&Date.now()-last<POLL)||(force&&Date.now()-last<20000))return;
 busy=true;last=Date.now();
 try{
 const result=await Promise.all(Object.entries(cfg).map(async ([name,c])=>{
  const [p,h,a]=await Promise.all([get(c.current),get(c.history),get(c.ratio)]),now=Date.now();
  return [name,{current:parseCurrent(name,p,parseHistory(name,h,now),now),ratio:parseRatio(name,a,now),fetchedAt:now}];
 }));
 if(active)rows=Object.fromEntries(result);
 }finally{busy=false;if(active)render()}
}
function init(){
 const el=$('fundMultiRows');if(!el)return;
 render();refresh();
 const detail=el.closest('details');detail?.addEventListener('toggle',()=>{if(detail.open){render();refresh(true)}});
 root.document.addEventListener('btc:viewchange',()=>{render();refresh()});
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden){render();refresh()}});
 root.setInterval(()=>{if(visible()){render();refresh()}},30000);
 root.addEventListener('pagehide',()=>{active=false},{once:true});
}
if(typeof module==='object'&&module.exports)module.exports={parseHistory,parseCurrent,parseRatio,alignedRatios,interpret,interval,H};
if(root?.document){root.BTCFundingMulti={refresh};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
})(typeof window==='undefined'?null:window);
