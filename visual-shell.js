/* BTC Intelligence V5 · Vistas visuales. Conserva todos los datos originales sin duplicar flujos. */
(function(root){
'use strict';
let alive=true,view='analysis';
const el=id=>root.document.getElementById(id);
function set(id,value){const n=el(id);if(n)n.textContent=value}
function dir(v){return v==='Alcista'?'ALCISTA':v==='Bajista'?'BAJISTA':v==='Mixto / rango'?'LATERAL':'SIN DATOS'}
function cash(v){return Number.isFinite(v)?'$'+Math.round(v).toLocaleString('en-US'):'—'}
function freshFrame(f,m,now){return !!f?.ok&&f.closedAt<=now&&now-f.closedAt<=Math.max(m*120000,600000)}
function render(){
 if(!alive||!el('vsDecision')||root.document.hidden)return;
 const n=Date.now(),frames=root.BTCManualRadar?.snapshot?.()||new Map();
 const r=root.BTCConfluence?.snapshot?.(),stateRef=typeof state!=='undefined'?state:{};
 const px=Number(stateRef.price),pxOk=px>0&&stateRef.lastPriceAt>0&&n-stateRef.lastPriceAt<20000;
 // Separar sesgo de mercado y condiciones de entrada; la confluencia NO valida rentabilidad.
 let title='DATOS INSUFICIENTES',tone='neutral',entry='ENTRADA: NO EVALUABLE',
  stage='unavailable',why=r?.detail||'Comprobando precio y velas cerradas vigentes.',
  caution='Sin datos vigentes no se puede evaluar una entrada.';
 if(r&&r.status!=='DATOS INCOMPLETOS'){
  if(r.side==='LONG'||r.side==='SHORT'){
   title=r.side==='LONG'?'CONTEXTO ALCISTA':'CONTEXTO BAJISTA';
   tone=r.side==='LONG'?'bull':'bear';
   if(r.ready){
    entry='CONFLUENCIA '+r.side+' OBSERVADA · REVISAR';
    stage='observed';
    why='Se observan 5 condiciones técnicas. Antes de decidir, revisa stop, riesgo, spread, costes y calendario.';
    caution='5/5 condiciones no son 5 aciertos ni una entrada validada. No demuestra ventaja estadística.';
   }else{
    entry='ENTRADA '+r.side+' NO CONFIRMADA';
    stage='waiting';
    const pending=Array.isArray(r.checks)?r.checks.filter(c=>!c.ok):[];
    const first=pending.slice(0,2).map(c=>c.label);
    why=first.length?'Falta: '+first.join(' · ')+(pending.length>2?' · y '+(pending.length-2)+' más.':'.'):
     'La dirección 4H/1H existe, pero aún no hay confluencia completa.';
    caution='La dirección del mercado no es una señal de entrada. Espera condiciones observables.';
   }
  }else{
   title='SIN DIRECCIÓN CLARA';
   entry='ENTRADA: SIN CONFIRMACIÓN';
   stage='waiting';
   why=r.detail||'4H y 1H no comparten una dirección definida.';
   caution='Sin sesgo alineado no se confirma una entrada LONG ni SHORT.';
  }
 }
 el('vsDecisionCard').dataset.tone=tone;
 el('vsDecisionCard').dataset.stage=stage;
 set('vsDecision',title);set('vsEntryStatus',entry);
 set('vsDecisionReason',why);set('vsDecisionLabel',caution);
 // Precios derivados exclusivamente de velas cerradas; no sugerir stop ni entrada automática.
 let activation='—',invalid='—',
  activationHint='Sin dirección y velas cerradas suficientes.',
  invalidHint='Sin referencia estructural vigente; no es un stop automático.';
 const f5=frames.get(5),f15=frames.get(15),f1=frames.get(60);
 if((r?.side==='LONG'||r?.side==='SHORT')&&pxOk&&freshFrame(f5,5,n)&&
    freshFrame(f15,15,n)&&freshFrame(f1,60,n)){
  const long=r.side==='LONG',evidence=f5.quality5m?.[long?'long':'short'];
  const level=Number(evidence?.kind==='retest'?evidence.level:f5[long?'breakHigh':'breakLow']);
  if(Number.isFinite(level)&&level>0){
   activation='US$'+level.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
   const broken=f5.recentBreak===(long?'Ruptura superior 3 velas':'Ruptura inferior 3 velas');
   activationHint=evidence?.kind==='retest'?'Retesteo de ruptura anterior observado en velas cerradas; comprobar que el nivel siga vigente.':
    evidence?.kind==='sweep'?'Barrida sin cierre fuera del rango: NO confirma una ruptura.':
    broken?'Ruptura 5M observada en vela cerrada; revisar la calidad y otras condiciones.':
    'Esperar cierre 5M '+(long?'por encima':'por debajo')+' de la referencia; comprobar las demás condiciones.';
  }
  const validLevels=[f1[long?'low':'high'],f15[long?'low':'high']]
    .filter(x=>Number.isFinite(x)&&x>0&&(long?x<=px:x>=px));
  if(validLevels.length){
   const ref=long?Math.max(...validLevels):Math.min(...validLevels);
   invalid='US$'+ref.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
   invalidHint='Máximo/mínimo de velas cerradas 1H/15M · '+(100*Math.abs(ref/px-1)).toFixed(2)+
    '% del precio. No es stop calculado ni garantiza ejecución.';
  }
 }
 set('vsActivationLevel',activation);set('vsActivationHint',activationHint);
 set('vsInvalidationLevel',invalid);set('vsInvalidationHint',invalidHint);
 const sideOk=(r?.status!=='DATOS INCOMPLETOS'&&(r?.side==='LONG'||r?.side==='SHORT'));
 const quality=sideOk&&freshFrame(f5,5,n)&&pxOk?
  root.BTCEntryQuality?.describeFiveMin(f5.quality5m,r.side):null;
 const qualityTitle=quality?.label||'SIN EVIDENCIA VIGENTE';
 let rrText='R/B NO CALCULABLE',rrDetail='Sin entrada, invalidación u objetivo estructural vigente.';
 const activeBreak=['breakout_body','breakout_weak','retest'].includes(quality?.kind);
 if(sideOk&&activeBreak&&pxOk&&freshFrame(f15,15,n)&&freshFrame(f1,60,n)){
  const long=r.side==='LONG';
  const stops=[f1[long?'low':'high'],f15[long?'low':'high']]
   .filter(x=>Number.isFinite(x)&&x>0&&(long?x<px:x>px));
  const targets=[f1[long?'high':'low'],f15[long?'high':'low']]
   .filter(x=>Number.isFinite(x)&&x>0&&(long?x>px:x<px));
  const rightSide=long?px>Number(f5.quality5m?.long?.level):
   px<Number(f5.quality5m?.short?.level);
  if(stops.length&&targets.length&&rightSide){
   const stop=long?Math.max(...stops):Math.min(...stops);
   const target=long?Math.min(...targets):Math.max(...targets);
   const net=root.BTCEntryQuality?.netScenario({side:r.side,entry:px,stop,target});
   if(net){
    rrText=net.netReward>0?'R/B NETO HIP. '+net.rr.toFixed(2)+':1':
     'BENEFICIO NETO HIPOTÉTICO ≤ 0';
    rrDetail='Entrada simulada: precio actual; objetivo: '+cash(target)+
     '; invalidación: '+cash(stop)+'. Costes SUPUESTOS: comisión 5,5 pb y '+
     'slippage 2 pb por lado (0,15% ida/vuelta). No son precios ejecutables.';
   }
  }
 }
 set('vsQualitySummary','5M · '+qualityTitle+' · '+rrText);
 const qStamp=quality&&Number.isFinite(f5?.closedAt)?
  ' · Cierre '+new Date(f5.closedAt).toLocaleTimeString('es-ES',
   {timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})+
  ' BRT'+(f5.source?' · '+f5.source:''):'';
 set('vsQualityReason',(quality?.detail||
  'Se necesitan datos 5M cerrados y precio reciente para evaluar mechas, cuerpo o retesteo.')+qStamp);
 set('vsQualityRisk',rrDetail);
 for(const m of [240,60,15,5]){
  const f=frames.get(m),valid=freshFrame(f,m,n),node=el('vsFrame'+m);
  if(node){node.textContent=valid?dir(f.direction):'SIN DATOS';
   node.dataset.tone=valid?(f.direction==='Alcista'?'bull':f.direction==='Bajista'?'bear':'neutral'):'neutral'}
 }
 const h=frames.get(60),m15=frames.get(15),valid=pxOk&&freshFrame(h,60,n)&&freshFrame(m15,15,n);
 const upper=valid?[h.high,m15.high].filter(x=>Number.isFinite(x)&&x>px).sort((a,b)=>a-b)[0]:null;
 const lower=valid?[h.low,m15.low].filter(x=>Number.isFinite(x)&&x<px).sort((a,b)=>b-a)[0]:null;
 set('vsUpper',cash(upper));set('vsLower',cash(lower));
 set('vsUpperDist',upper&&pxOk?'+'+((upper/px-1)*100).toFixed(2)+'%':'Sin referencia');
 set('vsLowerDist',lower&&pxOk?'-'+((1-lower/px)*100).toFixed(2)+'%':'Sin referencia');
 const snapshot=typeof topSnapshot==='function'?topSnapshot(n):null;
 set('vsFlow',snapshot?.flow?.valid?snapshot.flow.value:'SIN DATOS');
 set('vsOi',snapshot?.oi?.valid?snapshot.oi.value:'SIN DATOS');
 set('vsFunding',snapshot?.funding?.valid?snapshot.funding.value:'SIN DATOS');
 set('vsFundingTrade',snapshot?.funding?.valid?snapshot.funding.value:'SIN DATOS');
 set('vsClock',pxOk?'PRECIO VIGENTE':'SIN PRECIO VIGENTE');
}
function switchView(next){
 if(!['analysis','liquidity','trade'].includes(next))return;
 view=next;
 for(const [id,name] of [['Analysis','analysis'],['Liquidity','liquidity'],['Trade','trade']]){
  const pane=el('vsPane'+id);if(pane)pane.hidden=name!==next;
  const btn=root.document.querySelector('[data-vs-view="'+name+'"]');
  if(btn){btn.setAttribute('aria-selected',String(name===next));btn.classList.toggle('active',name===next)}
 }
 if(next==='analysis'||next==='trade')render();
 root.document.dispatchEvent(new CustomEvent('btc:viewchange',{detail:{view:next}}));
 root.scrollTo?.({top:0,behavior:'instant'});
}
function setupWeeklySpotlight(){
 const target=el('vsMacroSpotlight'),corp=el('vsCorporateEvents'),macro=el('vsMacroEvents');
 if(!target||!corp||!macro||typeof MutationObserver==='undefined')return;
 const isoDate=ts=>{
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',
   year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ts));
  const find=k=>parts.find(x=>x.type===k)?.value||'';
  return find('year')+'-'+find('month')+'-'+find('day');
 };
 const renderHeadline=()=>{
  if(!alive)return;
  const today=isoDate(Date.now()),events=[];
  for(const node of [...corp.querySelectorAll('.vs-corporate-card'),...macro.querySelectorAll('.vs-macro-event')]){
   const when=Number(node.dataset.eventAt),day=node.dataset.eventDay||(when>0?isoDate(when):'');
   if(!day||day<today)continue;
   const title=node.querySelector('.vs-macro-title')?.textContent?.trim();
   if(!title)continue;
   events.push({day,title,stamp:node.querySelector('.vs-macro-clock')?.textContent||''});
  }
  events.sort((a,b)=>a.day.localeCompare(b.day));
  const warnings=[el('vsCorporateWarn'),el('vsMacroWarn')]
   .filter(x=>x&&!x.hidden).map(x=>x.textContent.trim());
  const text=warnings.length?'ATENCIÓN: '+warnings[0]:
   events.length?events.slice(0,2).map(x=>x.title+' · '+x.stamp).join(' | '):
   'Verifica los eventos de la semana en el calendario';
  if(target.textContent!==text)target.textContent=text;
  target.dataset.urgent=warnings.length?'true':'false';
 };
 const observer=new MutationObserver(renderHeadline);
 observer.observe(corp,{childList:true});
 observer.observe(macro,{childList:true});
 for(const id of ['vsCorporateWarn','vsMacroWarn']){const w=el(id);if(w)observer.observe(w,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true,characterData:true})}
 root.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
 renderHeadline();
}
function setup(){
 const main=root.document.querySelector('main.wrap'),layout=el('vsRoot');
 if(!main||!layout||layout.dataset.ready)return;
 layout.dataset.ready='yes';
 const original=[...main.children].filter(x=>x!==layout);
 const grids=original.filter(x=>x.classList?.contains('main-grid'));
 const analysis=el('vsPaneAnalysis'),evidence=el('vsAnalysisEvidence'),
  liquidity=el('vsLiquidityMap'),advanced=el('vsAdvancedMarket'),trade=el('vsTradeContent');
 const move=(node,parent)=>{if(node&&parent)parent.appendChild(node)};
 const fold=id=>original.find(x=>x.getAttribute('data-fold-card')===id);
 const price=original.find(x=>x.classList?.contains('row'));
 if(price)analysis.insertBefore(price,el('vsDecisionCard'));
 move(el('manualRadar'),evidence);move(el('manualConfluencePanel'),evidence);
 move(original.find(x=>x.classList?.contains('liquidation-model-card')),liquidity);
 for(const id of ['manual-plan','manual-partials'])move(fold(id),trade);
 move(el('manualJournalPanel'),trade);
 // Los paneles tradicionales se conservan en un único cajón técnico.
 for(const node of original)if(node.parentElement===main)move(node,advanced);
 // Tercera retirada secuencial: Alertas en pantalla; mantener nodos y generadores por compatibilidad.
 // Se preservan nodos y datos para no modificar fuentes ni los otros paneles.
 const techStore=root.document.createElement('div');
 techStore.id='vsInternalDiagnostics';
 techStore.hidden=true;
 techStore.setAttribute('aria-hidden','true');
 layout.appendChild(techStore);
 // El resumen antiguo repite OI y destaca ruido L2. Se conserva oculto para compatibilidad.
 move(el('topSnapshot'),techStore);
 move(el('vsLegacyMarket'),techStore);
 // Solo retiramos la superficie visual de Alertas en pantalla. El sistema interno no se modifica.
 move(el('alertsPanel'),techStore);
 // Estructura y zonas al comienzo, antes del análisis de OI.
 analysis.insertBefore(el('vsTrendPanel'),el('vsOiUnderstanding'));
 analysis.insertBefore(el('vsZonesPanel'),el('vsOiUnderstanding'));
 for(const id of ['fold-02','fold-06','fold-07','fold-08','fold-10','fold-12','fold-13']){
  const card=advanced.querySelector('[data-fold-card="'+id+'"]');
  if(card){const details=card.querySelector('details.foldable');if(details)details.open=false;techStore.appendChild(card)}
 }
 // Reducir dibujo de gráficos que el usuario no ha pedido mostrar.
 for(const details of advanced.querySelectorAll('details.foldable'))details.open=false;
 const previousMap=el('vsOriginalModel');
 // Retirar solo la segunda visualización del mapa: preservar DOM/modelo en diagnóstico oculto.
 if(previousMap)move(previousMap,techStore);
 // Ocultar solo el desglose de OI por exchange; mantener sus IDs y lectores en el DOM.
 const venueOiDetails=el('vsVenueOiDetails');
 if(venueOiDetails)move(venueOiDetails,techStore);
 if(previousMap)previousMap.addEventListener('toggle',()=>{if(previousMap.open&&typeof draw==='function')draw()});
 for(const details of trade.querySelectorAll('details.foldable'))details.open=false;
 // No cerramos el mapa principal, ni activamos servicios adicionales.
 setupWeeklySpotlight();
 const brand=root.document.querySelector('header .brand .pill');if(brand)brand.textContent='V6';
 root.document.title='BTC Intelligence V6';
 for(const b of layout.querySelectorAll('[data-vs-view]'))b.addEventListener('click',()=>switchView(b.dataset.vsView));
 for(const b of layout.querySelectorAll('[data-vs-go]'))b.addEventListener('click',()=>switchView(b.dataset.vsGo));
 render();
 root.setInterval(()=>{if(alive&&(view==='analysis'||view==='trade')&&!root.document.hidden)render()},12000);
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden&&view==='analysis')render()});
 root.addEventListener('pagehide',()=>{alive=false},{once:true});
}
if(root?.document){
 root.BTCVisual={switchView,render};
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',setup,{once:true});
 else setup()
}
})(typeof window==='undefined'?null:window);
