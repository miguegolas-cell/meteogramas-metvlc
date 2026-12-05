/* MetVlc 6.9 · Comparativa meteorológica horaria GFS/ECMWF y AROME.
 * La inestabilidad (CAPE nativo AROME, CIN/LI perfil AROME, PBL) sigue
 * gestionada por app-v684.js y NO se altera aquí.
 */
'use strict';

window.MetVlcComparador = (() => {
  const VARIABLES = [
    'temperature_2m', 'temperature_850hPa', 'temperature_500hPa',
    'relative_humidity_2m', 'relative_humidity_700hPa',
    'wind_speed_10m', 'wind_gusts_10m'
  ];
  const COLORES_SERIES = Object.freeze({
    temperature_2m: '#de4c38',
    temperature_850hPa: '#904bbb',
    temperature_500hPa: '#247bb0',
    relative_humidity_2m: '#16845f',
    relative_humidity_700hPa: '#1789b0',
    wind_speed_10m: '#2373b5',
    wind_gusts_10m: '#c34a31'
  });

  function datosValidos(serie) {
    return Array.isArray(serie) && serie.some(v =>
      v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)));
  }

  function serieAlineada(hourly, variable, tiemposBase) {
    const serie = extraerSerieVariable(hourly, variable);
    if (!Array.isArray(serie) || !Array.isArray(hourly.time)) {
      return Array(tiemposBase.length).fill(null);
    }
    const comparables = alinearSerie(tiemposBase, hourly.time, serie);
    return comparables.map(v => v === null || v === undefined || v === '' ||
      !Number.isFinite(Number(v)) ? null : Number(v));
  }

  async function solicitarGlobal(lat, lon, dias, modeloId, tiemposBase) {
    const url = new URL(CONFIG.apiForecast);
    url.search = new URLSearchParams({
      latitude: lat.toFixed(5),
      longitude: lon.toFixed(5),
      hourly: VARIABLES.join(','),
      forecast_days: String(dias),
      timezone: CONFIG.zonaHoraria,
      wind_speed_unit: 'kmh',
      models: modeloId
    });
    const abortador = new AbortController();
    const timeout = setTimeout(() => abortador.abort(), 20000);
    try {
      const respuesta = await fetch(url, { signal: abortador.signal });
      if (!respuesta.ok) {
        let detalle = '';
        try { detalle = (await respuesta.json()).reason || ''; } catch { /* sin detalle */ }
        throw new Error(detalle || 'HTTP ' + respuesta.status);
      }
      const raw = await respuesta.json();
      if (!Array.isArray(raw?.hourly?.time) || !raw.hourly.time.length) {
        throw new Error('El modelo no devolvió horas');
      }
      const series = {};
      for (const variable of VARIABLES) {
        series[variable] = serieAlineada(raw.hourly, variable, tiemposBase);
      }
      if (!datosValidos(series.temperature_2m)) {
        throw new Error('No hay temperatura de 2 m válida');
      }
      return series;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function consultarGlobales(lat, lon, dias, tiemposBase) {
    // Dos consultas independientes: no se sustituye ECMWF con datos GFS.
    const respuestas = await Promise.allSettled([
      solicitarGlobal(lat, lon, dias, 'ncep_gfs_seamless', tiemposBase),
      solicitarGlobal(lat, lon, dias, 'ecmwf_ifs025', tiemposBase)
    ]);
    const nombre = ['GFS', 'ECMWF'];
    const resultado = { gfs: null, ecmwf: null, errores: [] };
    respuestas.forEach((respuesta, indice) => {
      if (respuesta.status === 'fulfilled') {
        resultado[indice === 0 ? 'gfs' : 'ecmwf'] = respuesta.value;
      } else {
        const detalle = respuesta.reason?.message || 'sin respuesta';
        resultado.errores.push(nombre[indice] + ': ' + detalle);
        console.warn('Comparativa', nombre[indice], respuesta.reason);
      }
    });
    return resultado;
  }

  function desdePrediccion(h) {
    const resultado = {};
    for (const variable of VARIABLES) {
      resultado[variable] = Array.isArray(h[variable]) ? h[variable] : Array(h.time.length).fill(null);
    }
    return resultado;
  }

  function prepararArome(datos, perfil) {
    const base = desdePrediccion(datos.hourly);
    // AROME aporta T850/T500/HR700 en el perfil; no usar la T850 de apoyo GFS.
    for (const variable of ['temperature_850hPa', 'temperature_500hPa', 'relative_humidity_700hPa']) {
      base[variable] = serieAlineada(perfil?.hourly, variable, datos.hourly.time);
    }
    return { arome: base, errores: [] };
  }

  function lineaComparativa(nombre, valores, variable, modelo) {
    const lineaBase = linea(nombre + ' · ' + modelo, valores, COLORES_SERIES[variable], 'y', 2.2);
    lineaBase.borderDash = modelo === 'ECMWF' ? [7, 5] : [];
    lineaBase.spanGaps = false;
    lineaBase.pointHoverRadius = 4;
    return lineaBase;
  }

  function graficoSeries(grupo, etiquetas, variables, tituloEje, limites = {}) {
    const globales = estado.modelo === 'ncep_gfs_seamless';
    const comparacion = estado.comparacion || {};
    const modelos = globales
      ? [['GFS', comparacion.gfs], ['ECMWF', comparacion.ecmwf]]
      : [['AROME', comparacion.arome]];
    const datasets = [];
    // Agrupar por variable para comparar visualmente los modelos del mismo nivel.
    for (const [variable, nombre] of variables) {
      for (const [modelo, series] of modelos) {
        const datos = series?.[variable];
        if (datosValidos(datos)) {
          datasets.push(lineaComparativa(nombre, datos, variable, modelo));
        }
      }
    }
    return {
      type: 'line',
      data: { labels: etiquetas, datasets },
      options: {
        ...opcionesComunes(etiquetas.length),
        plugins: {
          ...opcionesComunes().plugins,
          tooltip: {
            ...opcionesComunes().plugins.tooltip,
            callbacks: {
              title: items => {
                if (!items.length) return '';
                const fecha = estado.datos?.hourly?.time?.[items[0].dataIndex];
                return fecha ? formatearFechaHora(fecha) : '';
              }
            }
          }
        },
        scales: {
          x: escalaX(),
          y: {
            ...limites,
            title: { display: true, text: tituloEje }
          }
        }
      }
    };
  }

  function renderizar(datos) {
    const h = datos.hourly;
    const etiquetas = h.time.map(formatearEtiquetaEje);
    crearGrafico('termico', 'graficoTermico', graficoSeries('temperatura', etiquetas, [
      ['temperature_2m', '2 m'],
      ['temperature_850hPa', '850 hPa'],
      ['temperature_500hPa', '500 hPa']
    ], 'Temperatura (°C)'));
    crearGrafico('humedad', 'graficoHumedad', graficoSeries('humedad', etiquetas, [
      ['relative_humidity_2m', 'Superficie (2 m)'],
      ['relative_humidity_700hPa', '700 hPa']
    ], 'Humedad relativa (%)', { min: 0, max: 100 }));
    crearGrafico('viento', 'graficoViento', graficoSeries('viento', etiquetas, [
      ['wind_speed_10m', 'Velocidad 10 m'],
      ['wind_gusts_10m', 'Rachas 10 m']
    ], 'Viento (km/h)', { beginAtZero: true }));

    const esGlobal = estado.modelo === 'ncep_gfs_seamless';
    const comp = estado.comparacion || {};
    const comparados = [comp.gfs && 'GFS', comp.ecmwf && 'ECMWF'].filter(Boolean);
    let aviso = esGlobal
      ? 'Comparación GFS (continua) y ECMWF IFS 0,25° ≈25 km (discontinua). '
        + (comparados.length ? 'Modelos disponibles: ' + comparados.join(' y ') + '.' : 'Ningún modelo comparativo disponible.')
      : 'AROME France 2,5 km: series de superficie y niveles de presión. Horizonte máximo de 48 horas.';
    if (comp.errores?.length) aviso += ' Incidencias: ' + comp.errores.join(' | ');
    if (esGlobal && !comp.gfs) aviso += ' Las curvas de GFS no se sustituyen por otro modelo.';
    const nodeAviso = document.getElementById('estadoComparacion');
    if (nodeAviso) nodeAviso.textContent = aviso;

    const notaTemp = document.getElementById('estadoTemp850');
    if (notaTemp) {
      notaTemp.hidden = false;
      notaTemp.textContent = esGlobal
        ? 'T 2 m, 850 hPa y 500 hPa: mismo nivel, color; GFS continuo y ECMWF discontinuo. Si falta un nivel no se inventa el valor.'
        : 'Temperaturas AROME a 2 m, 850 y 500 hPa. No se usa la temperatura a 850 hPa de apoyo GFS en este gráfico.';
    }
    const notaDireccion = document.getElementById('notaDireccionModelo');
    if (notaDireccion) {
      notaDireccion.textContent = esGlobal
        ? 'Dirección del viento: GFS como referencia (no comparación de direcciones).'
        : 'Dirección del viento: AROME. Las flechas muestran hacia dónde sopla.';
    }
    actualizarTiraDireccionViento(h.time, h.wind_direction_10m);
  }

  return Object.freeze({ consultarGlobales, prepararArome, renderizar, datosValidos, serieAlineada });
})();
