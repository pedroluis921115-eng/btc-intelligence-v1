'use strict';
const assert=require('node:assert/strict');
const {parseVenue,atTime,compareVenues,MIN_MOVE_PCT,FIVE}=require('../cross-market.js');
const now=Date.UTC(2026,11,3,21,3,20);
const base=Math.floor(now/FIVE)*FIVE;
let count=0;function test(name,fn){fn();console.log('CROSS_MARKET_PASS',++count,name)}
function make(source,side='LONG',offset=0,shift=0){
 const list=Array.from({length:10},(_,i)=>{
  const ts=base-(10-i)*FIVE+shift,ref=100+offset;
  const last=i===9,move=last?(side==='LONG'?2:side==='SHORT'?-2:.005):0;
  const open=ref,close=ref+move,high=Math.max(open,close)+1,low=Math.min(open,close)-1;
  return source==='bybit'?{ts,open,high,low,close}:
   source==='binance'?[ts,String(open),String(high),String(low),String(close)]:
   [String(ts),String(open),String(high),String(low),String(close),'0','0','0','1'];
 });
 return source==='bybit'?{ok:true,source:'Bybit',bars5m:list}:
  source==='binance'?list:{code:'0',data:list};
}
const ingest=(side,shift=0)=>({
 bybit:parseVenue('bybit',make('bybit',side,0,shift),now),
 binance:parseVenue('binance',make('binance',side,100,shift),now),
 okx:parseVenue('okx',make('okx',side,200,shift),now)
});
test('three futures venues aligned on the same CLOSED 5M candle',()=>{
 const r=compareVenues(ingest('LONG'),'LONG',now);
 assert.equal(r.status,'aligned');assert.equal(r.coverage,3);assert.equal(r.support,3);
 assert.equal(r.breakoutSupport,3);assert.equal(r.against,0);
 assert.equal(r.time,base);
 assert.ok(r.sources.every(s=>s.status==='APOYA'));
});
test('Binance and OKX corroborate partially without inventing Bybit availability',()=>{
 const venues=ingest('LONG');
 venues.bybit=parseVenue('bybit',{ok:true,source:'Binance',bars5m:[]},now);
 const r=compareVenues(venues,'LONG',now);
 assert.equal(r.status,'partial');assert.equal(r.coverage,2);assert.equal(r.support,2);
 assert.equal(r.sources.find(s=>s.id==='bybit').status,'UNAVAILABLE');
});
test('explicit contradiction overrides 2 aligned sources',()=>{
 const venues=ingest('LONG');
 venues.okx=parseVenue('okx',make('okx','SHORT',200),now);
 const r=compareVenues(venues,'LONG',now);
 assert.equal(r.status,'conflict');assert.equal(r.support,2);assert.equal(r.against,1);
 assert.equal(r.sources.find(s=>s.id==='okx').status,'CONTRADICE');
});
test('neutral moves do not create a 3/3 false consensus',()=>{
 const venues=ingest('LONG');
 venues.okx=parseVenue('okx',make('okx','NEUTRAL',200),now);
 const r=compareVenues(venues,'LONG',now);
 assert.equal(r.status,'partial');assert.equal(r.support,2);
 assert.equal(r.sources.find(s=>s.id==='okx').status,'NEUTRAL');
 assert.ok(Math.abs(r.sources.find(s=>s.id==='okx').changePct)<MIN_MOVE_PCT);
});
test('bias is required: market agreement is NOT an entry signal',()=>{
 const r=compareVenues(ingest('LONG'),null,now);
 assert.equal(r.status,'no-bias');assert.equal(r.support,0);
 assert.ok(r.sources.every(s=>s.status==='OBSERVADA'));
});
test('same bar timestamp required; no mixing different 5-minute windows',()=>{
 const v=ingest('LONG');
 v.okx=parseVenue('okx',make('okx','LONG',200,-FIVE),now);
 const r=compareVenues(v,'LONG',now);
 assert.equal(r.support,2);assert.equal(r.coverage,2);
 assert.equal(r.sources.find(s=>s.id==='okx').status,'UNAVAILABLE');
});
test('open OKX candle confirm=0 excluded even if its time is in the past',()=>{
 const raw=make('okx','LONG',200);
 raw.data[9][8]='0';
 const v=parseVenue('okx',raw,now);
 assert.equal(v.ok,true);
 assert.equal(v.latestAt,base-2*FIVE);
 assert.ok(!v.bars.some(b=>b.ts===base-FIVE));
});
test('unclosed Binance and OKX bars never enter signal',()=>{
 const binance=make('binance','LONG');
 binance.push([base,'100','200','99','190']);
 const b=parseVenue('binance',binance,now);
 assert.ok(b.ok);assert.equal(b.latestAt,base-FIVE);
 const okx=make('okx','LONG');
 okx.data.unshift([String(base),'100','200','99','190','0','0','0','0']);
 const o=parseVenue('okx',okx,now);
 assert.ok(o.ok);assert.equal(o.latestAt,base-FIVE);
});
test('stale data and gappy sequences rejected fail closed',()=>{
 assert.equal(parseVenue('binance',make('binance','LONG'),now+3600000).ok,false);
 const g=make('binance','LONG');g.splice(8,1);
 assert.equal(parseVenue('binance',g,now).ok,false);
 const r=compareVenues({bybit:{ok:false},binance:{ok:false},okx:{ok:false}},'SHORT',now);
 assert.equal(r.status,'unavailable');assert.equal(r.support,0);
});
test('invalid Binance and OKX payloads cannot masquerade as venues',()=>{
 assert.equal(parseVenue('binance',{data:[]},now).ok,false);
 assert.equal(parseVenue('okx',{code:'1',data:make('okx').data},now).ok,false);
 assert.equal(parseVenue('bybit',{ok:true,source:'Binance',bars5m:make('bybit').bars5m},now).ok,false);
});
test('symmetric LONG / SHORT recognition with relative price moves only',()=>{
 const r=compareVenues(ingest('SHORT'),'SHORT',now);
 assert.equal(r.status,'aligned');assert.equal(r.support,3);
 assert.ok(r.sources.every(x=>x.breakout==='SHORT'));
});
console.log('CROSS_MARKET_LOGIC_FULL_PASS',count);
