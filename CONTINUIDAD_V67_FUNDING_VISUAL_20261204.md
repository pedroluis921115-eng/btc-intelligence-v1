# V6.7 Funding visual - 04/12/2026
- Un solo panel visible: tasas actuales, ultimo pago e historial relativo de Bybit/Binance/OKX en tres columnas; ratios LONG/SHORT Bybit/Binance en dos barras con porcentajes grandes. Metodologia plegada. No se agregan tasas ni cuentas.
- Se oculta el detalle Bybit duplicado, conservando IDs internos para compatibilidad con el resto del dashboard.
- Sin cambios en calculos, endpoints, caducidad, contexto horario, reglas de trading o costes. OKX sin ratio de cuentas accesible.
- 17 verificaciones logicas, 25 de regresion OI/funding, pruebas reales de navegador 320/390/1280 (3/3 funding, 2 ratios, sin overflow ni duplicado), regresion visual V6 PASS.
- Pendiente validacion en Android fisico de este rediseno.
