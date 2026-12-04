# BTC Intelligence V6.4 — Contraste de BTC futuros en 3 exchanges (03/12/2026)

## Alcance
- Modulo `cross-market.js` independiente, sin ordenes ni modificacion de reglas LONG/SHORT existentes.
- **Datos**: velas 5 minutos **cerradas** de BTCUSDT perpetuo lineal en Bybit (reutiliza `radar.js`), Binance USD-M (`fapi/v1/klines`) y OKX BTC-USDT-SWAP (`api/v5/market/candles`, exige `confirm=1`).
- No suma OI ni volumen de unidades incompatibles, ni compara precios nominales entre exchanges.
- Cada vela lleva timestamp; solo compara la **misma vela cerrada** presente en al menos 2 fuentes, con cierre reciente (hasta 10 min), 3 velas previas continuas, sin mirar vela abierta ni datos futuros.
- Calcula por exchange movimiento relativo de la vela frente a su propia apertura, y si su cierre rompe los maximos/minimos de las 3 velas anteriores. Umbral de direccionalidad orientativo: 0,025% (2,5 puntos base).
- Contrasta con el sesgo 4H/1H de `BTCConfluence.snapshot`: `COINCIDEN 3/3`, `COINCIDEN 2/3 - PARCIAL`, `CONTRADICCION`, `DIRECCION NO CONFIRMADA`, `SIN SESGO`, `SIN VELAS COMPARABLES`.
- Bybit solo cuenta si radar realmente obtuvo Bybit. Si radar uso fallback Binance, no se duplica Binance como Bybit; queda como no disponible.
- Las lecturas individuales, fuentes faltantes y la hora de cierre se muestran en `Analisis > 5M > 3 EXCHANGES`, dentro del panel plegado existente. Se preserva `PAPER 5M`.
- Consulta gratis y ligera: solo 2 peticiones HTTP por actualizacion (Binance y OKX), nominalmente cada 120 segundos mientras la vista Analisis esta visible. No crea WebSockets adicionales ni procesos residentes; pausa en segundo plano.
- NO se utiliza para recomendar operaciones, modificar ordenes, inflar el criterio 5/5 ni inferir rentabilidad demostrada. La confluencia original permanece inalterada.

## Verificacion
- `tests/cross_market_logic.test.cjs`: 3/3, 2/3, contradiccion, neutral, falta de sesgo, sincronizacion temporal, confirmacion OKX, velas abiertas, datos caducados y fuente invalida.
- `tests/cross_market_browser.test.cjs`: 320/390/1280 pixeles, fuentes sinteticas controladas, preservacion de noticias, OI, mapa y PAPER, ausencia de scroll horizontal.
- `scripts/verify-deploy.mjs`: prueba archivo publicado y version de assets.
- Una coincidencia de 3/3 significa solo movimiento direccional compatible en esa vela 5M; no confirma calidad de operacion ni resultado en el horizonte futuro.

## Pendientes y criterios
- Comprobar fiabilidad de disponibilidad y coincidencia temporal en sesiones reales (API Bybit puede limitar consultas, Binance/OKX pueden tener datos faltantes).
- Medir si el contraste entre exchanges incrementa calidad o reduce falsas entradas en evaluacion prospectiva, controlando muestras, costes, correlacion y datos no independientes. **No promocionar** cambios de reglas sin evidencia.
- Otros indicadores (mapa de liquidez, flujo de ordenes, liquidaciones e OI temporal 15M/1H) siguen principalmente referidos a Bybit; crear comparaciones adicionales por indicador solo si se justifica cientifica y tecnicamente, sin mezclar unidades.
- Validacion manual en Android real sigue siendo pendiente general del proyecto.
- Regresion de noticias: el feed local tenia >3h de antiguedad y se regenero con datos de 04/12/2026 00:07 UTC. La programacion GitHub `update-important-news.yml` solo tiene ejecucion manual confirmada al momento de este cierre; pendiente observar ejecuciones cron naturales. No afirmar notificacion permanente.
