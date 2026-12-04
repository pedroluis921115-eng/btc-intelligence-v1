(function(root){
'use strict';
const DAY=86400000,TTL=36*3600000,SVG='http://www.w3.org/2000/svg';
const names={'Extreme Fear':'Miedo extremo','Fear':'Miedo','Neutral':'Neutral','Greed':'Codicia','Extreme Greed':'Codicia extrema'};
const colors={'Extreme Fear':'#fa5267','Fear':'#ff9e42','Neutral':'#f4ce53','Greed':'#83d94b','Extreme Greed':'#36d6a0'};
const $=id=>root?.document?.getElementById(id);
function parse(payload,now=Date.now()){
 if(payload?.metadata?.error||!Array.isArray(payload?.data))return [];
 const map=new Map();
 for(const x of payload.data){
  if(!x||x.value===null||x.value===undefined||String(x.value).trim()==='')continue;
  const v=Number(x.value),t=Number(x.timestamp)*1000,c=x.value_classification;
  if(!Number.isInteger(v)||v<0||v>100||!Number.isSafeInteger(t)||t<1500000000000||t>now||t%DAY!==0||!Object.hasOwn(names,c))continue;
  if(map.has(t)&&map.get(t).v!==v)return [];
  map.set(t,{v,t,c});
 }
 return [...map.values()].sort((a,b)=>a.t-b.t).slice(-366);
}
function stats(rows,days=90){
 const latest=rows.at(-1);if(!latest)return null;
 const at=n=>rows.find(x=>x.t===latest.t-n*DAY)||null;
 const annual=rows.filter(x=>x.t>=latest.t-364*DAY);
 const selected=rows.filter(x=>x.t>=latest.t-(days-1)*DAY);
 const hi=annual.reduce((a,b)=>b.v>=a.v?b:a),lo=annual.reduce((a,b)=>b.v<=a.v?b:a);
 return {latest,yesterday:at(1),week:at(7),month:at(30),hi,lo,annualN:annual.length,selected,mean:selected.reduce((a,b)=>a+b.v,0)/selected.length};
}
function color(x){return colors[x?.c]||'#aabbd0'}
function context(x){
 if(!x)return 'Sin datos diarios verificables.';
 if(x.c==='Extreme Fear')return 'Miedo extremo: elevada aversi\u00f3n al riesgo. No confirma un suelo; espera que el precio estabilice antes de interpretar una recuperaci\u00f3n.';
 if(x.c==='Fear')return 'Predomina el miedo. Vigila si la estructura del precio mejora; el sentimiento por s\u00ed solo no anticipa un rebote.';
 if(x.c==='Neutral')return 'Sentimiento neutral. Busca confirmaci\u00f3n en precio, volumen y liquidez.';
 if(x.c==='Greed')return 'Predomina la codicia. Vigila la extensi\u00f3n del precio y el riesgo de retrocesos.';
 return 'Codicia extrema: optimismo elevado. No confirma un techo; vigila signos de agotamiento del precio.';
}
let rows=[],period=90,selectedIndex=null;
const date=t=>new Date(t).toLocaleDateString('es-ES',{timeZone:'UTC',day:'numeric',month:'short'});
function set(id,t){const el=$(id);if(el)el.textContent=t}
function svg(tag,attrs,parent){
 const el=root.document.createElementNS(SVG,tag);
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
 if(parent)parent.appendChild(el);return el;
}
function gauge(x){
 const el=$('fngDial');if(!el)return;
 el.replaceChildren();
 const cx=100,cy=96,r=77;
 const point=v=>{const a=Math.PI*(1-v/100);return [cx+r*Math.cos(a),cy-r*Math.sin(a)]};
 for(const [a,b,c] of [[0,20,'#fa5267'],[20,40,'#ff9e42'],[40,60,'#f4ce53'],[60,80,'#83d94b'],[80,100,'#36d6a0']]){
  const p=point(a+1),q=point(b-1);
  svg('path',{d:'M '+p.join(' ')+' A '+r+' '+r+' 0 0 1 '+q.join(' '),fill:'none',stroke:c,'stroke-width':12,'stroke-linecap':'round'},el);
 }
 if(x){const p=point(x.v);svg('circle',{cx:p[0],cy:p[1],r:6,fill:'#fff',stroke:color(x),'stroke-width':3},el)}
 const t=svg('text',{x:100,y:75,'text-anchor':'middle',fill:'#eff5ff','font-size':42,'font-weight':750},el);t.textContent=x?x.v:'--';
 const sub=svg('text',{x:100,y:93,'text-anchor':'middle',fill:'#a9bcd1','font-size':11},el);sub.textContent='/ 100';
 el.setAttribute('aria-label',x?'Indice '+x.v+' de 100':'Indice no vigente');
}
function chart(s){
 const el=$('fngGraph');if(!el)return;
 el.replaceChildren();
 if(!s||!s.selected.length){set('fngGraphRead','Historial no disponible');return}
 const data=s.selected, W=320,H=164,L=29,R=9,T=8,B=25, w=W-L-R,h=H-T-B;
 const start=s.latest.t-(period-1)*DAY,end=s.latest.t;
 const x=t=>L+(t-start)/(end-start)*w,y=v=>T+(100-v)/100*h;
 for(const v of [0,25,50,75,100]){
  svg('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#26394e','stroke-width':.7},el);
  const t=svg('text',{x:L-5,y:y(v)+3,'text-anchor':'end',fill:'#9eb2ca','font-size':9},el);t.textContent=v;
 }
 for(const t of [start,start+Math.round((period-1)/2)*DAY,end]){
  const a=svg('text',{x:x(t),y:H-7,'text-anchor':t===start?'start':t===end?'end':'middle',fill:'#9eb2ca','font-size':9},el);a.textContent=date(t);
 }
 const defs=svg('defs',{},el),grad=svg('linearGradient',{id:'fngAreaGradient',x1:'0%',x2:'0%',y1:'0%',y2:'100%'},defs);
 for(const [offset,c,opacity] of [['0%','#36d6a0',.30],['50%','#f4ce53',.18],['100%','#fa5267',.07]])svg('stop',{offset,'stop-color':c,'stop-opacity':opacity},grad);
 let run=[];
 function area(){if(run.length>1){const a=run[0],b=run.at(-1);svg('path',{d:'M '+x(a.t)+' '+y(0)+' L '+run.map(p=>x(p.t)+' '+y(p.v)).join(' L ')+' L '+x(b.t)+' '+y(0)+' Z',fill:'url(#fngAreaGradient)'},el)}run=[]}
 for(const p of data){if(run.length&&p.t-run.at(-1).t!==DAY)area();run.push(p)}area();
 svg('line',{x1:L,x2:W-R,y1:y(s.mean),y2:y(s.mean),stroke:'#aabbd0','stroke-width':1,'stroke-dasharray':'4 4',opacity:.75},el);
 for(let i=1;i<data.length;i++){
  const a=data[i-1],b=data[i];
  if(b.t-a.t!==DAY)continue;
  svg('path',{d:'M '+x(a.t)+' '+y(a.v)+' L '+x(b.t)+' '+y(b.v),stroke:color(b),'stroke-width':2.2,'stroke-linecap':'round',fill:'none'},el);
 }
 for(const p of data)if(data.length===1||!data.some(q=>Math.abs(q.t-p.t)===DAY))svg('circle',{cx:x(p.t),cy:y(p.v),r:2,fill:color(p)},el);
 const index=selectedIndex===null?data.length-1:Math.max(0,Math.min(data.length-1,selectedIndex)),p=data[index];
 svg('line',{x1:x(p.t),x2:x(p.t),y1:T,y2:H-B,stroke:'#aabbd0','stroke-dasharray':'3 4',opacity:.45},el);
 svg('circle',{cx:x(p.t),cy:y(p.v),r:4.2,fill:color(p),stroke:'#fff','stroke-width':1.5},el);
 set('fngGraphRead',date(p.t)+' | '+p.v+' / 100 | '+names[p.c]);
 set('fngMean','Promedio '+period+'D: '+s.mean.toFixed(1)+' | '+data.length+'/'+period+' dias');
 const slider=$('fngCursor');slider.max=String(data.length-1);slider.value=String(index);slider.disabled=data.length<2;slider.setAttribute('aria-valuetext',date(p.t)+', '+p.v);
 el.onpointerdown=e=>{
  const box=el.getBoundingClientRect(),pos=(e.clientX-box.left)/box.width*W;
  let best=0;for(let i=1;i<data.length;i++)if(Math.abs(x(data[i].t)-pos)<Math.abs(x(data[best].t)-pos))best=i;
  selectedIndex=best;chart(s);
 };
}
function tile(id,x,withDate=false){
 const el=$(id);if(!el)return;
 el.textContent=x?String(x.v):'--';el.style.color=color(x);
 set(id+'Info',x?(withDate?date(x.t)+' | ':'')+names[x.c]:'Sin dato');
}
function render(){
 if(!$('fngDial'))return;
 const s=stats(rows,period),fresh=s&&Date.now()-s.latest.t<=TTL?s.latest:null;
 gauge(fresh);
 const el=$('fngStatus');if(el){el.style.color=color(fresh);el.textContent=fresh?names[fresh.c]:'Sin dato vigente'}
 set('fngDelta',fresh&&s.yesterday?((fresh.v-s.yesterday.v>=0?'+':'')+(fresh.v-s.yesterday.v)+' puntos en 24 h'):'Cambio 24 h no disponible');
 set('fngVisualStamp',s?'Fuente: Alternative.me | '+date(s.latest.t)+' UTC | '+(fresh?'Indice diario':'Dato atrasado'):'Fuente: Alternative.me | esperando datos');
 set('fngContext',context(fresh));
 tile('fngYesterday',s?.yesterday);tile('fngWeek',s?.week);tile('fngMonth',s?.month);
 tile('fngHigh',s?.hi,true);tile('fngLow',s?.lo,true);
 set('fngAnnualCoverage',s?s.annualN+'/365 dias disponibles':'Sin historial anual');
 chart(s);
 for(const b of root.document.querySelectorAll('[data-fng-period]'))b.setAttribute('aria-pressed',String(Number(b.dataset.fngPeriod)===period));
}
function ingest(payload){const parsed=parse(payload);if(parsed.length&&(!rows.length||parsed.at(-1).t>=rows.at(-1).t)){if(!rows.length||parsed.at(-1).t!==rows.at(-1).t)selectedIndex=null;rows=parsed;render()}}
function init(){
 if(!$('fngDial'))return;
 for(const b of root.document.querySelectorAll('[data-fng-period]'))b.addEventListener('click',()=>{period=Number(b.dataset.fngPeriod);selectedIndex=null;render()});
 $('fngCursor').addEventListener('input',e=>{selectedIndex=Number(e.target.value);chart(stats(rows,period))});
 render();root.setInterval(()=>{if(!root.document.hidden)render()},60000);
}
if(typeof module==='object'&&module.exports)module.exports={parse,stats,context,DAY};
if(root?.document){root.BTCFearVisual={ingest,render};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
})(typeof window==='undefined'?null:window);
