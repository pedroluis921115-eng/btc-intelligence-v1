# V6.8 - Miedo y Codicia visual (04/12/2026)
- Implementa el concepto 3 seleccionado: velocimetro semicircular, sentimiento y cambio diario, historico coloreado con promedio y cursor interactivo, ayer/7/30 dias y extremos de los ultimos 365 dias.
- Fuente publica preexistente Alternative.me; una sola consulta de 366 registros en lugar de 2, sin nueva dependencia ni API de pago. No equivale al indice CMC.
- Ventanas 7/30/90/180/365 dias. Dias exactos, no rellenar huecos; se indica cobertura, dato caducado y contexto descriptivo, no recomendacion. Conserva IDs originales internos.
- 18 verificaciones logicas, 25 regresiones OI/funding, navegador real 320/390/1280 con 365/365 dias y controles, regresion visual V6 PASS. Dato observado 6/100, ayer 13, promedio 90D 45.9.
- Sin modificar reglas de entrada, resto de paneles, ordenes ni procesos residentes. Pendiente verificacion en Android fisico.
