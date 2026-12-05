# Meteogramas MetVlc · v6.9.1

## Visibilidad de series, lluvia comparativa y DPV AROME

- En **Globales (GFS + ECMWF)**: de las 6 líneas de temperatura se muestran por defecto solo las dos de **850 hPa**. Las de 2 m y 500 hPa están disponibles en la leyenda, inicialmente desmarcadas.
- En humedad, se muestran por defecto las dos líneas de **HR a 2 m**; las de 700 hPa permanecen inicialmente desmarcadas. El mismo criterio se aplica cuando se selecciona AROME (una sola línea visible por variable inicial).
- La **precipitación horaria** también es comparativa, con barras GFS y ECMWF agrupadas para cada hora; en el modo AROME se muestra solo su precipitación. No se inventan datos si falta alguna de las fuentes.
- El **DPV** se calcula exclusivamente desde la temperatura y la humedad relativa a 2 m del modelo **AROME France 2,5 km**, mediante la expresión de presión de vapor de saturación, en kPa. Tanto el gráfico como la tarjeta de resumen, el informe, la tabla diaria y la tabla nocturna utilizan este DPV; **no** el de GFS o ECMWF. Se recorta el gráfico a las horas de AROME disponibles (máximo 48 h) aunque el período global seleccionado sea más largo. No se rellenan valores posteriores, ni se convierten datos vacíos en ceros.
- Observaciones meteorológicas de estaciones y otras gráficas siguen usando sus fuentes propias. **No se alteran** CAPE, CIN, LI, PBL, Skew-T, hodógrafa, vegetación o códigos FFMC/DMC/DC.
- La comparativa global sigue usando GFS y ECMWF IFS 0,25° (~25 km) para niveles de presión. Las leyendas permiten activar cualquiera de las series ocultas.

## Historial

# Meteogramas MetVlc · v6.9.0

## Selector simplificado y comparación meteorológica

- **Modelos globales GFS + ECMWF** (modo predeterminado): dos fuentes distintas, en el mismo gráfico y alineadas por hora. GFS se dibuja continuo y ECMWF discontinuo; el color identifica variable o nivel.
- Temperatura: **2 m, 850 hPa y 500 hPa** (6 curvas cuando están disponibles).
- Humedad relativa: **2 m y 700 hPa** (4 curvas).
- Viento: **10 m y rachas** (4 curvas).
- Datos GFS: NOAA GFS seamless. Datos ECMWF: **IFS 0,25° (aprox. 25 km)**, porque se comprobó que la salida `ecmwf_ifs` de 9 km devolvía `null` en los niveles de presión requeridos (5/12/2026). Los valores no se extrapolan ni se sustituyen con GFS.
- **AROME France 2,5 km** como segunda y única opción del selector (48 horas máximo), sin prolongación mediante ARPEGE. Las curvas de presión se toman de su propio perfil.
- El resumen operativo, la precipitación, el DPV y la dirección del viento usan GFS como referencia en modo global; AROME en su modo.
- **Inestabilidad intacta**: CAPE nativo AROME, CIN y LI calculados con el perfil AROME, PBL y gráficos Skew-T/hodógrafa conservados. No se recalculan a partir de las dos curvas globales.
- Se preservan las tarjetas de vegetación y combustibles, y las observaciones AEMET/SiAR.
- Pruebas automáticas de respuesta horaria de los modelos y de estructura/leyendas de Chart.js.

## Historial

# Meteogramas MetVlc · v6.8.4

Cambios principales:
- El gráfico 5.1 CAPE usa exclusivamente el CAPE nativo de AROME France 2,5 km.
- Se elimina del meteograma la línea comparativa de SBCAPE calculado por MetVlc.
- El SBCAPE calculado se conserva dentro del Skew-T como diagnóstico de la parcela superficial.
- CIN y Lifted Index continúan calculándose a partir del perfil AROME.
- El resumen diario de CAPE máximo utiliza ahora también el CAPE nativo AROME.
- El eje X de CAPE, CIN y LI continúa limitado al intervalo real con datos AROME.
- En el Skew-T, las marcas del eje vertical muestran simultáneamente presión y altura aproximada sobre el terreno: `hPa` + `m AGL`.
- Las líneas diagnósticas LCL/NCL, LFC/NCA, EL/NE, CCL/NCC, nivel de 0 °C y PBL muestran también `hPa` + `m AGL` cuando la altura está disponible.
- Las tarjetas de niveles termodinámicos mantienen ambas unidades.
- Se mantienen AEMET + SiAR, el selector de modelos sin ICON y el resto de funciones de v6.8.3.

Sube a GitHub Pages: `index.html`, `app-v684.js`, `estilos-v684.css`, `README.md`.
Mantén tus carpetas `datos/`, `scripts/` y `.github/` actuales.
