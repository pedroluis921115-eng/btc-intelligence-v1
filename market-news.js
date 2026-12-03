/* Noticias relevantes verificadas en feed estático. Sin residente, push ni señales. */
(function(root){
'use strict';
const FEED='./data/important-news.json',MAX_FEED_AGE=3*3600000,MAX_STORY_AGE=30*3600000;
const $=id=>root?.document?.getElementById(id);
let latest=null,active=true,loading=false,lastAttempt=0,issue='';
const dates=new Intl.DateTimeFormat('es-ES',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});
const safeUrl=v=>{
 try{const u=new URL(v);return u.protocol==='https:'&&['news.google.com','www.google.com'].includes(u.hostname)?u.href:null}
 catch{return null}
};
function selectNews(payload,now=Date.now()){
 const updated=Date.parse(payload?.updatedAt||'');
 if(!Number.isFinite(updated)||updated>now+300000||now-updated>MAX_FEED_AGE)return {ok:false,reason:'Noticias sin actualización reciente'};
 if(!Array.isArray(payload.items)||payload.items.length>12)return {ok:false,reason:'Noticias con formato inválido'};
 const selected=[],seen=new Set();
 for(const r of payload.items){
  if(!r||!['NVIDIA','MACRO','BTC'].includes(r.category))continue;
  if(typeof r.title!=='string'||r.title.length<18||r.title.length>190||
     typeof r.publisher!=='string'||r.publisher.length>50||
     typeof r.why!=='string'||r.why.length>160)continue;
  const published=Date.parse(r.publishedAt||''),url=safeUrl(r.link);
  if(!Number.isFinite(published)||published>now+300000||now-published>MAX_STORY_AGE||!url)continue;
  const dedup=r.category+':'+r.title.toLowerCase().slice(0,75);
  if(seen.has(dedup))continue;
  seen.add(dedup);selected.push({...r,published,url});
  if(selected.length===3)break;
 }
 return {ok:true,updated,partial:payload.coverage==='partial',items:selected};
}
function render(){
 const target=$('vsNewsList'),status=$('vsNewsStatus'),stamp=$('vsNewsUpdated');
 if(!active||!target||!status||!stamp)return;
 const selected=latest&&selectNews(latest,Date.now());
 target.replaceChildren();
 if(!selected?.ok){
  status.textContent=loading?'Consultando noticias contrastables...':issue||selected?.reason||'No hay cobertura de noticias verificada.';
  stamp.textContent='SIN CONFIRMAR';
  return;
 }
 stamp.textContent='Actualizado '+dates.format(selected.updated)+' BRT';
 status.textContent=selected.partial?'Cobertura parcial: una fuente no respondió. Consulta los enlaces antes de operar.':
  'Titulares recientes con fuente identificada. No indican dirección LONG/SHORT.';
 if(!selected.items.length){
  status.textContent='Feed actualizado, pero no hay titulares que superen los filtros de relevancia. No garantiza ausencia de noticias.';
  return;
 }
 for(const item of selected.items){
  const node=root.document.createElement('article');node.className='vs-news-item';
  const row=root.document.createElement('div');row.className='vs-news-metadata';
  const category=root.document.createElement('strong');category.textContent=item.category;row.appendChild(category);
  const when=root.document.createElement('span');when.textContent=dates.format(item.published)+' BRT · '+item.publisher;row.appendChild(when);
  node.appendChild(row);
  const a=root.document.createElement('a');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
  a.textContent=item.title;node.appendChild(a);
  const why=root.document.createElement('p');why.textContent=item.why;node.appendChild(why);
  target.appendChild(node);
 }
}
async function refresh(force=false){
 if(!active||loading||root.document.hidden)return;
 const now=Date.now();
 if(now-lastAttempt<(force?60000:10*60000))return;
 lastAttempt=now;loading=true;issue='';render();
 try{
  const controller=new AbortController(),timer=root.setTimeout(()=>controller.abort(),8000);
  let response;
  try{response=await fetch(FEED+'?t='+Math.floor(now/600000),{cache:'no-store',signal:controller.signal})}
  finally{root.clearTimeout(timer)}
  if(!response.ok)throw Error('HTTP '+response.status);
  const incoming=await response.json();
  const checked=selectNews(incoming,Date.now());
  if(!checked.ok)throw Error(checked.reason);
  latest=incoming;
 }catch(err){issue='Noticias no verificables ahora: '+String(err.message).slice(0,65)+'. Abre las fuentes directamente.'}
 finally{loading=false;render()}
}
function init(){
 if(!$('vsNewsList'))return;
 render();refresh();
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden){render();refresh()}});
 root.document.addEventListener('btc:viewchange',e=>{if(e.detail?.view==='analysis'){render();refresh()}});
 root.setInterval(()=>{if(active&&!root.document.hidden&&!$('vsPaneAnalysis')?.hidden){render();refresh()}},60000);
 root.addEventListener('pagehide',()=>{active=false},{once:true});
}
if(typeof module==='object'&&module.exports)module.exports={selectNews,safeUrl};
if(root?.document){
 root.BTCNews={render,refresh};
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
}
})(typeof window==='undefined'?null:window);
