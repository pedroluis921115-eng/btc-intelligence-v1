'use strict';
const assert=require('node:assert/strict');
const {eligible,observe,interrupt,resultFor,summary,validateStored,load,persist,COST_PCT,FIVE,crossAtObservation,crossSummary}=require('../paper-study.js');
const now=Date.UTC(2026,11,3,21,6,30),close=Date.UTC(2026,11,3,21,5,0);
const frame={ok:true,source:'Bybit',closedAt:close,latestClose:100,quality5m:{
 long:{kind:'breakout_body',level:99},short:{kind:'sweep',level:101}
}};
const ctx={side:'LONG',status:'CONFLUENCIA DESCRIPTIVA LONG',priceFresh:true,ready:true,score:5};
let checks=0;function test(name,fn){fn();console.log('PAPER_STUDY_PASS',++checks,name)}
test('registers only future observation with aligned bias and fresh data',()=>{
 const x=eligible(frame,ctx,now);assert.ok(x);
 assert.equal(x.side,'LONG');assert.equal(x.pattern,'breakout_body');
 assert.ok(x.firstTs>now);assert.ok(x.firstTs<=now+FIVE);assert.equal(x.entry,null);
 assert.equal(x.referenceClose,100);
 assert.equal(eligible(frame,{...ctx,priceFresh:false},now),null);
 assert.equal(eligible({...frame,closedAt:close-3*FIVE},ctx,now),null);
 assert.equal(eligible(frame,{...ctx,status:'DATOS INCOMPLETOS'},now),null);
});
test('captures sweep and none class as prospective comparison, not just 5/5',()=>{
 assert.equal(eligible(frame,{...ctx,side:'SHORT',ready:false},now).pattern,'sweep');
 assert.equal(eligible({...frame,quality5m:{...frame.quality5m,long:{kind:'none',level:99}}},{...ctx,ready:false},now).pattern,'none');
});
test('no lookahead or half-bar use',()=>{
 const a=eligible(frame,ctx,now),bar={ts:a.firstTs,open:100,high:101,low:99,close:100.5};
 assert.equal(observe(a,[bar],'Bybit',a.firstTs+FIVE-1000).bars.length,0);
 assert.equal(observe(a,[bar],'Bybit',a.firstTs+FIVE+100).bars.length,1);
});
function bar(ts,i){const open=100+i*.2,close=open+.2;return {ts,open,high:close+.4,low:open-.4,close}}
test('15/30/60 minutes measured from 3/6/12 whole future candles, net of assumed costs',()=>{
 const a=eligible(frame,ctx,now),all=Array.from({length:12},(_,i)=>bar(a.firstTs+i*FIVE,i));
 let x=a;
 for(let i=0;i<12;i++){
  x=observe(x,all.slice(0,i+1),'Bybit',a.firstTs+(i+1)*FIVE+1);
  assert.equal(x.bars.length,i===11?0:i+1);
  if(i===2)assert.ok(x.horizons[3]&&!x.horizons[6]);
  if(i===5)assert.ok(x.horizons[6]&&!x.horizons[12]);
 }
 assert.equal(x.status,'complete');assert.equal(x.horizons[3].endAt,a.firstTs+3*FIVE);
 assert.equal(x.horizons[6].endAt,a.firstTs+6*FIVE);
 assert.equal(x.horizons[12].endAt,a.firstTs+12*FIVE);
 assert.ok(Math.abs(x.horizons[12].netPct-(x.horizons[12].grossPct-COST_PCT))<1e-10);
 assert.ok(x.horizons[12].mfePct>=0&&x.horizons[12].maePct<=0);
 assert.equal(validateStored(x).status,'complete');
 const s=summary([x]);assert.equal(s.complete,1);
 assert.equal(s.groups[0].horizons[3].n,1);
 assert.equal(s.groups[0].horizons[6].n,1);
 assert.equal(s.groups[0].horizons[12].n,1);
 assert.equal(s.groups[0].side,'LONG');
});
test('SHORT directional move and adverse excursion correctly signed',()=>{
 const bars=Array.from({length:3},(_,i)=>({ts:now+i*FIVE,open:100-i,high:101-i,low:98-i,close:99-i}));
 const v=resultFor(bars,'SHORT',3);assert.ok(v.grossPct>0&&v.netPct<v.grossPct);
 assert.ok(v.mfePct>0&&v.maePct<0);
});
test('missing intermediate candle interrupts and is not counted as a win',()=>{
 const a=eligible(frame,ctx,now),b=bar(a.firstTs+FIVE,1);
 const x=observe(a,[b],'Bybit',a.firstTs+2*FIVE+100);
 assert.equal(x.status,'interrupted');
 assert.equal(summary([x]).complete,0);
});
test('market source switch interrupts, not synthetic Binance/Bybit join',()=>{
 const a=eligible(frame,ctx,now),x=observe(a,[],'Binance',now);
 assert.equal(x.status,'interrupted');assert.equal(x.reason,'Cambio de mercado de referencia');
});
test('pending records interrupted when app closes, no retroactive reconstruction',()=>{
 const a=eligible(frame,ctx,now),x=interrupt([a],'Pestaña oculta');
 assert.equal(x[0].status,'interrupted');assert.equal(x[0].bars.length,0);
 assert.equal(summary(x).interrupted,1);assert.equal(summary(x).pending,0);
});
test('local storage roundtrip, corruption protected and rejects invalid ids',()=>{
 const data=new Map(),store={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const x=eligible(frame,ctx,now);
 assert.ok(persist(store,[x]));const restored=load(store);
 assert.equal(restored.readOnly,false);assert.equal(restored.records.length,1);
 assert.equal(validateStored({...x,id:'bad'}),null);
 const key=[...data.keys()][0];data.set(key,'{invalid');
 assert.equal(load(store).readOnly,true);
});
test('zero success claims when no completed evidence',()=>{
 const s=summary([eligible(frame,ctx,now)]);assert.equal(s.complete,0);
 assert.equal(s.groups.length,0);assert.equal(s.pending,1);
});
test('completed 15m outcomes survive later interruption; 60m stays censored',()=>{
 const a=eligible(frame,ctx,now);
 const rows=Array.from({length:3},(_,i)=>bar(a.firstTs+i*FIVE,i));
 const mid=observe(a,rows,'Bybit',a.firstTs+3*FIVE+1);
 assert.ok(mid.horizons[3]);assert.equal(mid.status,'pending');
 const cut=interrupt([mid],'App cerrada');
 assert.equal(cut[0].status,'interrupted');
 const s=summary(cut);
 assert.equal(s.complete,0);assert.equal(s.h15,1);
 assert.equal(s.groups[0].horizons[3].n,1);
 assert.equal(s.groups[0].horizons[6].n,0);
 assert.equal(s.groups[0].horizons[12].n,0);
});
test('contrast freezes same closed candle, side and count; no stale or later classification',()=>{
 const cross={status:'aligned',side:'LONG',time:close,coverage:3,support:3,against:0,breakoutSupport:2};
 const r=eligible(frame,ctx,now,cross);
 assert.equal(r.cross.status,'aligned');
 assert.equal(validateStored(r).cross.status,'aligned');
 assert.equal(eligible(frame,ctx,now,{...cross,time:close-FIVE}).cross.status,'unavailable');
 assert.equal(eligible(frame,ctx,now,{...cross,time:close+FIVE}).cross.status,'unavailable');
 assert.equal(eligible(frame,ctx,now,{...cross,side:'SHORT'}).cross.status,'unavailable');
 assert.equal(eligible(frame,ctx,now,{...cross,support:2}).cross.status,'unavailable');
 assert.equal(eligible(frame,ctx,now).cross.status,'unavailable');
 assert.equal(validateStored(eligible(frame,ctx,now)).cross.status,'unavailable');
 const legacy={...r};delete legacy.cross;
 assert.ok(validateStored(legacy));
 assert.equal(crossSummary([r,legacy]).legacy,1);
 assert.equal(crossSummary([r,legacy]).matched,1);
 const done=observe(r,Array.from({length:3},(_,i)=>bar(r.firstTs+i*FIVE,i)),'Bybit',r.firstTs+3*FIVE+1);
 assert.equal(done.cross.status,'aligned');
 const g=crossSummary([done]).groups[0];
 assert.equal(g.horizons[3].n,1);assert.equal(g.horizons[3].meanNet,done.horizons[3].netPct);
 assert.equal(g.horizons[6].n,0);
});
console.log('PAPER_STUDY_LOGIC_FULL_PASS',checks);
