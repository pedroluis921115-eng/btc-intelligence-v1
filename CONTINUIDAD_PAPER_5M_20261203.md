# BTC Intelligence V6.3 — Estudio PAPER prospectivo 5M (03/12/2026)

**Objetivo:** medir si los patrones ya presentes en la PWA (ruptura con cuerpo, ruptura débil, barrida, retesteo y sin patrón) tienen diferencias observables después de detectarlos. **No son señales, recomendaciones ni órdenes.**

## Alcance instalado
- Nuevo módulo independiente `paper-study.js`, aislado del diario manual REAL/PAPER.
- Usa exclusivamente los fotogramas del radar 5M ya consultados por la PWA, sin residentes, API de pago ni nuevas conexiones.
- Registra una sola observación por vela cerrada de 5M y dirección LONG/SHORT, solo cuando 4H y 1H generan sesgo, el precio es vigente, y la detección ocurre a más tardar 120 segundos después del cierre. No reconstruye observaciones antiguas.
- Inicio teórico en la **primera vela 5M completa que comienza estrictamente después de detectar** el patrón; entrada PAPEL = apertura de esa vela. No se afirma que sea un precio realmente ejecutable.
- Horizontes: 3, 6 y 12 velas siguientes (15, 30, 60 minutos de velas completas). Salida descriptiva en cierre del horizonte.
- Neto porcentual = retorno direccional del cierre al precio de apertura hipotética menos 0,15 puntos porcentuales (comisión 5,5 bp + slippage 2 bp por lado, ida/vuelta). **No** incluye funding ni spread adicional.
- MFE/MAE: máximo favorable y adverso a partir de high/low de velas cerradas; su orden intrabar es desconocido. **No** simula stops/targets ni ejecución de órdenes.
- Agrupa por patrón y dirección, informa n, media neta, MFE/MAE y n con neto positivo en cada horizonte. Las observaciones solapadas **no son independientes**; ni 30 observaciones bastan por sí solas para demostrar una ventaja.
- Si el navegador se oculta, se cierra, se suspende >3 min, faltan velas o cambia de Binance a Bybit (o al revés), marca las mediciones faltantes como **interrumpidas**. Conserva los horizontes ya cerrados (p. ej. 15/30 m).
- Persistencia solo en `localStorage` del navegador, archivo separado `btc-intelligence-5m-study-v1`, hasta 600 registros. No sincroniza entre móvil y laptop. Descarga JSON mediante `EXPORTAR ESTUDIO JSON`. No borra automáticamente.
- UI integrada y colapsada: `Análisis → 5M → Estudio PAPER 5M`. No se agregan pestañas ni operaciones reales.

## Verificaciones
- `node tests/paper_study_logic.test.cjs` — control causal, datos incompletos, gap, cambio de fuente, persistencia, interrupciones y costes.
- `node tests/paper_study_browser.test.cjs` — pantallas 320/390/1280, simulación prospectiva de 12 velas y persistencia tras recarga (datos **sintéticos** de prueba, NO muestras reales).
- Reutilizar la suite `scripts/run_visual_v6_tests.py` para regresión.
- GitHub Pages: `node scripts/verify-deploy.mjs` verifica versión y módulo publicado.

## Criterio de avance
No cambiar las reglas de entrada originales por resultados de este estudio sin comprobar calidad de datos, costes realistas, robustez fuera de muestra y evidencia en observaciones prospectivas suficientes. La PWA no registra cuando está cerrada; para seguimiento 24h requeriría arquitectura distinta y consentimiento.
