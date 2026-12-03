/* BTC Intelligence: lectura descriptiva de ruptura 5M y R/B hipotética. Sin señales automáticas. */
(function(root){
'use strict';
const LABELS={
 breakout_body:'CIERRE CON CUERPO',
 breakout_weak:'RUPTURA FRÁGIL',
 sweep:'BARRIDA SIN CIERRE',
 retest:'RETESTEO OBSERVADO',
 none:'SIN RUPTURA'
};
function describeFiveMin(quality,side){
 const evidence=quality?.[side==='LONG'?'long':'short'];
 if(!evidence||!LABELS[evidence.kind])return {label:'EVIDENCIA 5M NO DISPONIBLE',detail:'Faltan velas 5M cerradas y válidas.',kind:'unavailable'};
 return {label:LABELS[evidence.kind],detail:evidence.detail,kind:evidence.kind};
}
// Se usan comisiones y slippage hipotéticos del planificador estándar; nunca precios de ejecución reales.
function netScenario({side,entry,stop,target,feeBps=5.5,slippageBps=2}={}){
 const nums=[entry,stop,target,feeBps,slippageBps];
 if(!['LONG','SHORT'].includes(side)||!nums.every(Number.isFinite)||
  !(entry>0&&stop>0&&target>0&&feeBps>=0&&slippageBps>=0))return null;
 const long=side==='LONG';
 const risk=long?entry-stop:stop-entry,rawReward=long?target-entry:entry-target;
 if(!(risk>0&&rawReward>0))return null;
 const costs=entry*(feeBps+slippageBps)*2/10000;
 const netReward=rawReward-costs,netRisk=risk+costs;
 if(!(netRisk>0))return null;
 return {rr:netReward/netRisk,netReward,netRisk,costs,
  feeBps,slippageBps,entry,stop,target};
}
if(typeof module==='object'&&module.exports)module.exports={describeFiveMin,netScenario};
if(root)root.BTCEntryQuality={describeFiveMin,netScenario};
})(typeof window==='undefined'?null:window);
