'use strict';
const assert=require('node:assert/strict');
const {classifyCandles,analyzeFiveMinute}=require('../radar.js');
const {describeFiveMin,netScenario}=require('../entry-quality.js');
const now=Date.UTC(2026,11,3,20,13,0),ms=300000,base=Math.floor(now/ms)*ms;
function series(last,changes={}){
 const candles=Array.from({length:20},(_,i)=>({
  ts:base-(20-i)*ms,open:100,high:101,low:99,close:100
 }));
 for(const [i,bar] of Object.entries(changes))Object.assign(candles[Number(i)],bar);
 if(last)Object.assign(candles[19],last);
 return candles;
}
const strong=series({open:100.4,high:104,low:100.2,close:103.8});
const weak=series({open:100.8,high:104,low:100.1,close:101.1});
const sweep=series({open:100,high:104,low:99.1,close:100.2});
const shortStrong=series({open:99.6,high:99.8,low:96,close:96.2});
const retest=series({open:102.4,high:103.1,low:100.9,close:102.5},{
 18:{open:100.3,high:104,low:100.1,close:103.7}
});
let count=0;function test(name,fn){fn();console.log('ENTRY_5M_PASS',++count,name)}
test('strong close above previous 3 high',()=>{
 const q=analyzeFiveMinute(strong);
 assert.equal(q.long.kind,'breakout_body');assert.equal(q.long.level,101);
 assert.match(describeFiveMin(q,'LONG').label,/CIERRE CON CUERPO/);
});
test('weak close still a breakout but not strong',()=>{
 const q=analyzeFiveMinute(weak);assert.equal(q.long.kind,'breakout_weak');
});
test('wick sweep with close back inside cannot masquerade as confirmed',()=>{
 const q=analyzeFiveMinute(sweep);assert.equal(q.long.kind,'sweep');
 assert.match(describeFiveMin(q,'LONG').label,/BARRIDA/);
});
test('strong short close below last three lows',()=>{
 const q=analyzeFiveMinute(shortStrong);assert.equal(q.short.kind,'breakout_body');
});
test('retest requires an earlier breakout then later level touch and same-side close',()=>{
 const q=analyzeFiveMinute(retest);assert.equal(q.long.kind,'retest');
 assert.equal(q.long.level,101);
});
test('bare touch without earlier breakout is not retest',()=>{
 const q=analyzeFiveMinute(series({open:100,high:100.8,low:99,close:100}));
 assert.equal(q.long.kind,'none');
});
test('only closed valid candles and known timestamps produce classification',()=>{
 const mk=c=>c.map(x=>[String(x.ts),String(x.open),String(x.high),String(x.low),String(x.close)]);
 let q=classifyCandles(mk(strong),5,now);
 assert.equal(q.ok,true);assert.equal(q.quality5m.long.kind,'breakout_body');
 // Future candle must not replace last completed candle.
 const withFuture=mk(strong);withFuture.push([String(base), '101','150','99','145']);
 q=classifyCandles(withFuture,5,now);
 assert.equal(q.quality5m.long.kind,'breakout_body');
 const stale=classifyCandles(mk(strong),5,now+3600000);
 assert.equal(stale.ok,false);
 const withGap=mk(strong);withGap.splice(18,1);
 assert.equal(classifyCandles(withGap,5,now).ok,false);
});
test('no invented risk reward without stop or target on correct side',()=>{
 assert.equal(netScenario({side:'LONG',entry:100,stop:101,target:102}),null);
 assert.equal(netScenario({side:'SHORT',entry:100,stop:99,target:98}),null);
 assert.equal(netScenario({side:'LONG',entry:100,stop:99,target:99}),null);
 assert.equal(netScenario({side:'LONG',entry:100,stop:99,target:NaN}),null);
});
test('net reward uses both commission and slippage per side',()=>{
 const x=netScenario({side:'LONG',entry:100,stop:99,target:102});
 assert.ok(x);assert.ok(Math.abs(x.costs-.15)<1e-8);
 assert.ok(Math.abs(x.rr-(1.85/1.15))<1e-8);
 const short=netScenario({side:'SHORT',entry:100,stop:101,target:98});
 assert.ok(short);assert.ok(Math.abs(short.rr-x.rr)<1e-8);
});
test('costs can make a superficially profitable trade negative',()=>{
 const x=netScenario({side:'LONG',entry:100,stop:99,target:100.05});
 assert.ok(x.netReward<0);
});
console.log('ENTRY_5M_LOGIC_PASS',count);
