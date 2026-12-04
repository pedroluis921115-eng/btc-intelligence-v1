# V6.6 Funding multiexchange - 04/12/2026
- Funding actual, ultimo pago y magnitud relativa a hasta 29 pagos comparables previos en Bybit, Binance y OKX. Intervalos y tasas por separado. Binance etiqueta la tasa publicada; OKX usa fundingTime del periodo actual. No son pronosticos.
- Ratios de cuentas BTCUSDT Bybit/Binance alineados a la ultima hora cerrada; OKX ratio no disponible en navegador por CORS. Sin agregacion ni interpretacion como capital.
- Contexto de precio/OI horario Bybit preexistente, reutilizado con mismo cierre y criterio de relevancia. No confirma liquidaciones ni entradas.
- Comparacion historica descriptiva: rango absoluto, minimo 12 pagos, magnitud alta si supera al menos 90% de observaciones. Predominio de cuentas 60/40 orientativo, no validado como estrategia.
- Consultas adicionales solo con panel visible/abierto, cada 3 minutos, timeout y caducidad. Sin costes, credenciales o ordenes.
- 17 pruebas de logica, 25 de regresion OI/funding, UI 320/390/1280, pruebas reales navegador 3/3 funding y ratios Bybit/Binance en los tres tamanos.
- Android fisico y ventaja predictiva no certificados.
