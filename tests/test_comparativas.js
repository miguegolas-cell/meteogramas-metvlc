/* Test offline de contrato de las consultas y de los gráficos comparativos. */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app-v684.js', 'utf8');
const comparador = fs.readFileSync('comparativas-v1.js', 'utf8');
const opts = [...html.matchAll(/<select id="modelo">([\s\S]*?)<\/select>/g)];
assert.equal(opts.length, 1, 'Debe haber un solo selector de modelos');
const valores = [...opts[0][1].matchAll(/<option value="([^"]+)"/g)].map(x => x[1]);
assert.deepEqual(valores, ['ncep_gfs_seamless', 'meteofrance_seamless']);
assert(html.includes('value="2">48 horas</option>'));
assert(html.includes('id="graficoHumedad"'));
assert(html.includes('comparativas-v1.js'));
for (const id of ['graficoTermico', 'graficoViento', 'graficoCape', 'graficoCin', 'graficoLi', 'graficoPbl']) {
  assert(html.includes('id="' + id + '"'), 'Se conserva ' + id);
}
assert(app.includes("consultarPerfilArome(lat, lon"), 'Se conserva consulta AROME de inestabilidad');
assert(app.includes("aplicarIndicesInestabilidadArome(datos, perfilAromeInestabilidad)"));
assert(app.includes("const url = new URL(esArome ? CONFIG.apiPerfilArome : CONFIG.apiForecast)"));
assert(app.includes("parametros.models = esArome ? CONFIG.modeloPerfilArome : modelo.id"));

const tiempos = ['2026-12-05T00:00', '2026-12-05T01:00'];
const nombres = [
  'temperature_2m', 'temperature_850hPa', 'temperature_500hPa',
  'relative_humidity_2m', 'relative_humidity_700hPa', 'wind_speed_10m', 'wind_gusts_10m'
];
const descModelos = ['ncep_gfs_seamless', 'ecmwf_ifs025'];
const llamadas = [];
const grafos = {};
const elementos = {};
const estado = {
  modelo: 'ncep_gfs_seamless',
  comparacion: null,
  datos: {hourly:{time:tiempos,wind_direction_10m:[220,225]}}
};
const context = {
  window: {},
  CONFIG: {apiForecast: 'https://api.open-meteo.com/v1/forecast', zonaHoraria: 'Europe/Madrid'},
  URL, URLSearchParams, AbortController, setTimeout, clearTimeout, console,
  estado,
  document: {getElementById: id => elementos[id] ||= {textContent:'', hidden:true}},
  extraerSerieVariable: (h,variable) => h[variable] ?? null,
  alinearSerie: (base,source,series) => base.map(t => {
    const pos = source.indexOf(t);
    return pos >= 0 ? series[pos] : null;
  }),
  linea: (label,data,borderColor,yAxisID,borderWidth) =>
    ({label,data,borderColor,yAxisID,borderWidth}),
  crearGrafico: (key,canvasId,config) => { grafos[key] = {canvasId,config}; },
  opcionesComunes: () => ({plugins:{legend:{},tooltip:{}},responsive:true}),
  escalaX: () => ({ticks:{}}),
  formatearFechaHora: v => v,
  formatearEtiquetaEje: v => v,
  actualizarTiraDireccionViento: () => {},
  fetch: async url => {
    const target = new URL(String(url));
    const model = target.searchParams.get('models');
    assert(descModelos.includes(model), 'Modelo global reconocido');
    assert.equal(target.searchParams.get('timezone'),'Europe/Madrid');
    assert.equal(target.searchParams.get('hourly'), nombres.join(','));
    llamadas.push(target.toString());
    const n = model === 'ncep_gfs_seamless' ? 1 : 2;
    const h = {time: model === 'ecmwf_ifs025' ? [...tiempos].reverse() : tiempos};
    for (const key of nombres) h[key] = [10*n, 11*n];
    return {ok:true,json:async()=>({hourly:h})};
  }
};
vm.createContext(context);
vm.runInContext(comparador, context, {filename:'comparativas-v1.js'});
const C = context.window.MetVlcComparador;
(async() => {
  const d = await C.consultarGlobales(39.47, -0.37, 7, tiempos);
  assert.equal(llamadas.length,2,'Debe consultar ambos modelos, no Best Match');
  assert.equal(d.gfs.temperature_2m[0],10);
  assert.equal(d.ecmwf.temperature_2m[0],22, 'ECMWF alineado por fecha y no por posición');
  assert.equal(d.ecmwf.temperature_2m[1],20);
  assert.equal(d.errores.length,0);
  estado.comparacion = d;
  C.renderizar(estado.datos);
  assert.equal(grafos.termico.config.data.datasets.length,6,'3 alturas x 2 modelos');
  assert.equal(grafos.humedad.config.data.datasets.length,4,'2 alturas x 2 modelos');
  assert.equal(grafos.viento.config.data.datasets.length,4,'2 variables x 2 modelos');
  assert(grafos.termico.config.data.datasets.some(ds=>ds.label==='500 hPa · ECMWF'&&ds.borderDash.length));
  assert(grafos.viento.config.data.datasets.some(ds=>ds.label==='Rachas 10 m · GFS'&&!ds.borderDash.length));
  assert(!Object.hasOwn(grafos,'cape'),'La inestabilidad no se reconstruye');
  assert(elementos.estadoComparacion.textContent.includes('GFS'));
  assert(elementos.estadoComparacion.textContent.includes('ECMWF'));

  // La fuente de 850 hPa del gráfico AROME debe ser el perfil AROME, nunca el apoyo GFS.
  estado.modelo='meteofrance_seamless';
  const base = {hourly:{
    time:tiempos,temperature_2m:[19,18],temperature_850hPa:[99,99],
    relative_humidity_2m:[71,72],wind_speed_10m:[14,13],
    wind_gusts_10m:[25,27],wind_direction_10m:[220,225]
  }};
  const perfil = {hourly:{
    time:tiempos,temperature_850hPa:[-1,-2],temperature_500hPa:[-20,-21],
    relative_humidity_700hPa:[55,60]
  }};
  estado.comparacion=C.prepararArome(base,perfil);
  C.renderizar(base);
  assert.equal(grafos.termico.config.data.datasets.length,3,'AROME: una curva por nivel');
  assert.equal(grafos.termico.config.data.datasets[1].data[0],-1,'No usa T850 del apoyo GFS');
  assert.equal(grafos.humedad.config.data.datasets.length,2);
  assert.equal(grafos.viento.config.data.datasets.length,2);
  assert(!grafos.termico.config.data.datasets.some(ds=>ds.borderDash.length),'AROME sin rayas ECMWF');
  console.log('OK: 2 opciones, dos consultas, alineación horaria, 3 comparativas e inestabilidad intacta');
})().catch(err=>{console.error(err);process.exitCode=1;});
