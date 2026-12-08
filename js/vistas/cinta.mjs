// Cinta de tiempo: partidos marcados, piezas planificadas por carril, fechas tentativas, carga diaria y plan confirmado.
// Los días llenan todo el ancho y la carga de Usuario comparte las mismas columnas (cada barra bajo su día).
import { h, icono, etiqueta, iconoCarril, dialogo } from '../dom.mjs';
import { corta, num, letraDia, diaNum, finDeSemana, sumarDias, difDias, horas } from '../fechas.mjs';
import { ETIQUETA_RESPONSABLE, TEXTO_FECHAS, TEXTO_CINTA, NOMBRE_CORTO_CARRIL, nombres } from '../textos.mjs';
import { ventanaCinta, recortarCinta, diasSegunAncho, CINTA_DIAS } from '../cinta-ventana.mjs';
import { cabecera, listaAlertas } from './comun.mjs';

/** Cada carril tiene siempre este número de filas (ronda 8c: 4; ronda 8d: 3, para que la Cinta quepa en la ventana). */
export const FILAS_CARRIL = 3;

/**
 * Ronda 8c: acomoda las barras de un carril en filas. Cada barra va en la primera fila donde no se cruza en el tiempo
 * con otra (orden estable: por inicio y luego por código). `colIni` y `colFin` son columnas (colFin sin incluir).
 * Si en algún tramo hay más de `filas` barras a la vez, la última fila de ese tramo es una pastilla «+N más» con
 * todas las barras del tramo que quedaron en la última fila o más abajo: nada se esconde sin aviso.
 * Devuelve { barras: [{...barra, fila}] (fila desde 0), mas: [{colIni, colFin, fila, piezas}] }.
 */
export function acomodarFilas(barras, filas = FILAS_CARRIL) {
  const orden = [...barras].sort((a, b) => (a.colIni - b.colIni) || String(a.item).localeCompare(String(b.item)));
  const finDeFila = [];
  const conFila = orden.map((b) => {
    let fila = finDeFila.findIndex((fin) => fin <= b.colIni);
    if (fila < 0) { fila = finDeFila.length; finDeFila.push(0); }
    finDeFila[fila] = b.colFin;
    return { ...b, fila };
  });
  // Tramos de la última fila y de más abajo: barras que se cruzan entre sí, en cadena.
  const tramos = [];
  for (const b of conFila.filter((x) => x.fila >= filas - 1)) {
    const t = tramos.at(-1);
    if (t && b.colIni < t.colFin) { t.piezas.push(b); t.colFin = Math.max(t.colFin, b.colFin); } else tramos.push({ colIni: b.colIni, colFin: b.colFin, piezas: [b] });
  }
  const mas = tramos.filter((t) => t.piezas.some((b) => b.fila >= filas)).map((t) => ({ ...t, fila: filas - 1 }));
  const escondidas = new Set(mas.flatMap((t) => t.piezas));
  return { barras: conFila.filter((b) => !escondidas.has(b)), mas };
}

/** Lista de las piezas de una pastilla «+N más», cada una con su botón para abrirla. */
export function abrirMas(ctx, cr, tramo, dia) {
  const ini = corta(dia(tramo.colIni)), fin = corta(dia(tramo.colFin - 1));
  let d = null;
  const lista = h('ul', { class: 'lista-mas' }, ...tramo.piezas.map((b) => h('li', {},
    h('span', { class: 'lista-mas-pieza' }, h('span', { class: 'id' }, b.item), ' ', b.titulo, h('span', { class: 'tenue chico' }, ` · ${corta(b.inicio)}${b.fin !== b.inicio ? ` a ${corta(b.fin)}` : ''}`)),
    h('button', { type: 'button', class: 'boton chico', onclick: () => { d?.close(); ctx.abrirItem(b.item); } }, TEXTO_CINTA.abrir, h('span', { class: 'solo-lector' }, ` ${b.item}`)))));
  d = dialogo({ titulo: TEXTO_CINTA.mas_titulo(tramo.piezas.length, cr.nombre), contenido: h('div', { class: 'pila' }, h('p', { class: 'tenue chico', estilo: { margin: '0' } }, TEXTO_CINTA.mas_ayuda(ini, fin)), lista) });
  return d;
}

/**
 * Ronda 8d: ventana que se ve. No se guarda en datos/ ni en localStorage: al recargar vuelve a «Hoy».
 * `dias` lo decide el ancho de la pantalla (30, o 14 si las columnas quedarían más angostas que ANCHO_MIN_DIA).
 */
const ventana = { desplazamiento: 0, dias: CINTA_DIAS };
let medida = null;
/** Ronda 8e: últimas medidas de alto (al dibujar otra vez, la Cinta no salta). */
let ultimoAlto = {};

/** Para las pruebas: vuelve a la ventana de hoy (con 30 días o los que se pidan, como si los midiera la pantalla). */
export function reiniciarCinta(dias = CINTA_DIAS) { ventana.desplazamiento = 0; ventana.dias = dias; }

/** Lo que se ve: la Cinta del tablero tal cual (ventana de hoy, 30 días) o recortada de la Cinta completa. */
export function cintaVisible(t, { desplazamiento = ventana.desplazamiento, dias = ventana.dias } = {}) {
  if ((desplazamiento === 0 && dias === t.cinta.dias) || !t.cinta.completa) return t.cinta;
  return recortarCinta(t.cinta.completa, ventanaCinta(t.hoy, { desplazamiento, dias }), t.hoy);
}

/** Ronda 8e: `fijo` = lo que no son filas (con la carga y su relleno); las filas se reparten el resto de la ventana. */
export function alturasCinta({ ventana, arriba, margen, alto, filas, fila, min = 20, max = 44 }) {
  const fijo = alto - filas * fila;
  const libre = ventana - arriba - margen;
  const nueva = Math.min(max, Math.max(min, (libre - fijo) / filas));
  return { libre, fijo, fila: nueva, abajo: arriba + fijo + filas * nueva, cabe: arriba + fijo + filas * nueva <= ventana - margen + 0.5 };
}

/** Ronda 8e: nombre completo, completo con letra menor, o corto si no cabe ni así. */
export function elegirNombres(cabe) {
  return ['completo', 'chico'].find((modo) => cabe(modo)) ?? 'corto';
}

// Mide días (con la columna de 30 días), nombres y alto (innerHeight). Si cambian los días, dibuja otra vez.
function medirCinta() {
  const m = medida;
  if (!m?.env?.isConnected) return;
  const { env, grid } = m;
  const arriba = Math.max(0, Math.round(env.getBoundingClientRect().top + window.scrollY));
  env.style.setProperty('--cinta-arriba', `${arriba}px`);
  grid.dataset.medir = '';
  const base = grid.querySelector('.cinta-esquina')?.getBoundingClientRect().width ?? 0;
  delete grid.dataset.medir;
  const dias = diasSegunAncho(env.clientWidth - base);
  if (dias !== ventana.dias) { ventana.dias = dias; m.ctx.dibujar(); return; }
  const nombres = [...grid.querySelectorAll('.carril-nombre')];
  grid.dataset.nombres = elegirNombres((modo) => { grid.dataset.nombres = modo; return nombres.every((s) => s.scrollWidth <= s.clientWidth + 0.5); });
  const fila = grid.querySelector('.cinta-fila');
  if (!fila) return;
  const a = alturasCinta({ ventana: window.innerHeight, arriba, margen: parseFloat(getComputedStyle(env.parentElement).rowGap) || 0, alto: env.getBoundingClientRect().height, filas: Number(grid.style.getPropertyValue('--carriles')) * FILAS_CARRIL, fila: parseFloat(getComputedStyle(fila).gridTemplateRows) });
  ultimoAlto = { '--alto-libre': `${a.libre}px`, '--fijo': `${a.fijo}px` };
  for (const [k, v] of Object.entries(ultimoAlto)) grid.style.setProperty(k, v);
}
globalThis.addEventListener?.('resize', medirCinta);
globalThis.document?.fonts?.addEventListener?.('loadingdone', medirCinta);

/** Botones «‹ Semana anterior», «Hoy» y «Semana siguiente ›»: mueven la ventana de 7 en 7 días. */
function botonesFechas(ctx) {
  const mover = (d) => { ventana.desplazamiento = d === 0 ? 0 : ventana.desplazamiento + d; ctx.dibujar(); };
  return h('div', { class: 'cinta-mover', role: 'group', 'aria-label': TEXTO_CINTA.mover },
    h('button', { type: 'button', class: 'boton chico', dataset: { foco: 'cinta-anterior' }, onclick: () => mover(-1) }, h('span', { 'aria-hidden': 'true' }, '‹ '), TEXTO_CINTA.anterior),
    h('button', { type: 'button', class: 'boton chico', dataset: { foco: 'cinta-hoy' }, title: TEXTO_CINTA.hoy_desc, 'aria-label': TEXTO_CINTA.hoy_desc, onclick: () => mover(0) }, TEXTO_CINTA.hoy),
    h('button', { type: 'button', class: 'boton chico', dataset: { foco: 'cinta-siguiente' }, onclick: () => mover(1) }, TEXTO_CINTA.siguiente, h('span', { 'aria-hidden': 'true' }, ' ›')));
}

export function vistaCinta(t, ctx) {
  const c = cintaVisible(t);
  const dias = Array.from({ length: c.dias }, (_, k) => sumarDias(c.desde, k));
  // Columna dentro de los días (1 = el primero); lo que empieza antes o termina después se corta en el borde.
  const col = (dia) => Math.min(c.dias - 1, Math.max(0, difDias(c.desde, dia))) + 1;
  const diaDeCol = (k) => sumarDias(c.desde, k - 1);
  const carriles = c.carriles;
  const filaCarga = carriles.length + 2;

  const grid = h('div', { class: 'cinta', dataset: { dias: c.dias, desde: c.desde, hasta: c.hasta }, estilo: { '--dias': c.dias, '--carriles': carriles.length, '--filas-carril': FILAS_CARRIL, ...ultimoAlto }, role: 'img', 'aria-label': `Cinta de tiempo del ${corta(c.desde)} al ${corta(c.hasta)}. La misma información está en la tabla «Ver como lista».` });
  grid.append(h('div', { class: 'cinta-dia cinta-esquina', estilo: { 'grid-column': '1', 'grid-row': '1' } }, h('b', {}, TEXTO_CINTA.carril)));
  // Ronda 8e: el encabezado marca los partidos (las líneas empiezan debajo); bordes con margen; lado cortado con flecha.
  const partidos = new Map(c.fijas.map((fj) => [fj.fecha, fj]));
  dias.forEach((d, k) => grid.append(h('div', { class: 'cinta-dia', dataset: { hoy: d === t.hoy, finde: finDeSemana(d), ultimo: k === c.dias - 1, partido: partidos.has(d) }, title: partidos.has(d) ? `${partidos.get(d).titulo} · ${num(d)}` : null, estilo: { 'grid-column': String(k + 2), 'grid-row': '1' } }, h('span', { class: 'cinta-letra' }, letraDia(d)), h('b', {}, diaNum(d)))));
  const bordes = (p) => ({ bordeIni: p.colIni === 1, bordeFin: p.colFin === c.dias + 1 });
  const cortes = (p) => ({ cortaIni: p.inicio < c.desde, cortaFin: p.fin > c.hasta });
  const sigue = (p) => (p.inicio < c.desde || p.fin > c.hasta ? `, ${TEXTO_CINTA.sigue(p.inicio < c.desde, p.fin > c.hasta)}` : '');
  const flecha = (lado) => h('span', { class: `barra-flecha barra-flecha-${lado}`, 'aria-hidden': 'true' }, lado === 'ini' ? '‹' : '›');
  carriles.forEach((cr, k) => {
    const fila = k + 2;
    const corto = NOMBRE_CORTO_CARRIL[cr.id];
    grid.append(h('div', { class: 'cinta-carril', dataset: { carril: cr.id }, title: corto ? cr.nombre : null, estilo: { 'grid-row': String(fila) } }, icono(iconoCarril(cr.id)),
      h('span', { class: corto ? 'carril-nombre carril-largo' : 'carril-nombre' }, cr.nombre), corto ? h('span', { class: 'carril-corto', 'aria-hidden': 'true' }, corto) : null));
    const f = h('div', { class: 'cinta-fila', dataset: { carril: cr.id }, estilo: { 'grid-row': String(fila) } });
    if (!cr.piezas.length && !cr.tentativas.length) f.append(h('span', { class: 'cinta-vacio' }, TEXTO_CINTA.vacio));
    // Ronda 8c: las barras (planificadas y fechas tentativas) comparten filas si no se cruzan en el tiempo.
    const todas = [
      ...cr.piezas.map((p) => ({ ...p, tipo: 'pieza', colIni: col(p.inicio), colFin: col(p.fin) + 1 })),
      ...cr.tentativas.map((p) => ({ ...p, tipo: 'tentativa', colIni: col(p.inicio), colFin: col(p.fin) + 1 })),
    ];
    const { barras, mas } = acomodarFilas(todas);
    for (const p of barras) {
      const posicion = { '--ini': p.colIni, '--fin': p.colFin, '--fila': p.fila + 1 };
      const { cortaIni, cortaFin } = cortes(p);
      if (p.tipo === 'tentativa') {
        const desc = `${p.item} ${p.titulo}: fecha tentativa del ${corta(p.inicio)} al ${corta(p.fin)} (solo información)${sigue(p)}`;
        f.append(h('button', { type: 'button', class: 'barra barra-tentativa', dataset: { carril: cr.id, fila: p.fila + 1, ...bordes(p), cortaIni, cortaFin }, estilo: posicion, title: desc, 'aria-label': desc, onclick: () => ctx.abrirItem(p.item) },
          cortaIni ? flecha('ini') : null, h('span', { class: 'barra-id' }, p.item), cortaFin ? flecha('fin') : null));
        continue;
      }
      const desc = `${p.item} ${p.titulo}: del ${corta(p.inicio)} al ${corta(p.fin)}${p.manual ? `, ${TEXTO_FECHAS.puesta.toLowerCase()}` : ''}${p.tentativo ? ', tentativo' : ''}${p.bloqueado ? ', bloqueado' : ''}${p.riesgo_dias ? `, en riesgo por ${p.riesgo_dias} día(s)` : ''}${sigue(p)}`;
      f.append(h('button', { type: 'button', class: 'barra', dataset: { carril: cr.id, fila: p.fila + 1, tentativo: p.tentativo || p.bloqueado, riesgo: p.riesgo_dias > 0, ...bordes(p), cortaIni, cortaFin }, estilo: posicion, title: `${desc}\n${p.etapas.map((e) => `· ${e.nombre}: ${corta(e.inicio)}${e.fin !== e.inicio ? ` a ${corta(e.fin)}` : ''}`).join('\n')}`, 'aria-label': desc, onclick: () => ctx.abrirItem(p.item) },
        // Ronda 8d: el título se ve solo si la barra es ancha (lo decide el CSS con el ancho real de la barra).
        cortaIni ? flecha('ini') : null, h('span', { class: 'barra-id' }, p.item), h('span', { class: 'barra-titulo' }, p.titulo), cortaFin ? flecha('fin') : null));
    }
    for (const m of mas) {
      const n = m.piezas.length;
      const desc = TEXTO_CINTA.mas_desc(n, corta(diaDeCol(m.colIni)), corta(diaDeCol(m.colFin - 1)), m.piezas.map((b) => b.item).join(', '));
      f.append(h('button', { type: 'button', class: 'barra barra-mas', dataset: { carril: cr.id, fila: m.fila + 1, mas: n, ...bordes(m) }, estilo: { '--ini': m.colIni, '--fin': m.colFin, '--fila': m.fila + 1 }, title: desc, 'aria-label': desc, 'aria-haspopup': 'dialog', onclick: () => abrirMas(ctx, cr, m, diaDeCol) },
        h('span', { class: 'barra-id' }, TEXTO_CINTA.mas(n))));
    }
    grid.append(f);
  });
  // Carga de Usuario: en las mismas columnas que los días.
  const max = Math.max(t.carga.horas_dia_max, ...dias.map((d) => t.carga.por_dia[d] ?? 0));
  grid.append(h('div', { class: 'cinta-carril cinta-carga-titulo', estilo: { 'grid-row': String(filaCarga) } }, `Carga ${nombres().de}`));
  grid.append(h('div', { class: 'cinta-carga', estilo: { 'grid-row': String(filaCarga) } },
    ...dias.map((d) => { const hh = t.carga.por_dia[d] ?? 0; return h('span', { class: 'carga-dia', estilo: { '--h': hh / max }, dataset: { alto: hh > t.carga.horas_dia_max, hoy: d === t.hoy }, title: `${corta(d)}: ${horas(hh)}` }, h('span', { class: 'solo-lector' }, `${corta(d)}: ${horas(hh)}`)); })));
  for (const fj of c.fijas) grid.append(h('div', { class: 'cinta-marca', estilo: { '--col': col(fj.fecha) + 1 }, title: `${fj.titulo} · ${num(fj.fecha)} ${fj.hora ?? ''}` }));
  if (t.hoy >= c.desde && t.hoy <= c.hasta) grid.append(h('div', { class: 'cinta-marca', dataset: { hoy: true }, estilo: { '--col': col(t.hoy) + 1 } }));

  // Plan confirmado (el aviso «Todavía no confirmaste…» sale solo aquí).
  const p = t.plan;
  const panelPlan = h('section', { class: 'tarjeta pila', 'aria-labelledby': 'plan-t' },
    h('h2', { id: 'plan-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Plan confirmado'),
    p.error ? h('p', { class: 'rojo' }, p.error) : null,
    p.confirmado ? h('p', {}, `Confirmado el ${corta(p.confirmado.fecha.slice(0, 10))} (${p.confirmado.etapas} etapas). El calendario .ics usa este plan.`) : h('p', {}, 'Todavía no confirmaste un plan. El calendario usa el plan actual hasta que lo confirmes.'),
    p.cambios?.length ? h('div', { class: 'pila' },
      h('p', { class: 'ambar' }, `El plan actual mueve ${p.cambios.length} etapa(s) respecto al confirmado. Nada cambia en el calendario hasta que confirmes:`),
      tablaCambios(p.cambios)) : p.confirmado ? h('p', { class: 'verde' }, icono('i-seguro'), ' El plan actual coincide con el confirmado.') : null,
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton primario', dataset: { foco: 'confirmar-plan' }, onclick: () => ctx.hacer('plan.confirmar', {}, (r) => `Plan confirmado (${r.etapas} etapas).`) }, p.confirmado ? 'Confirmar el plan actual' : 'Confirmar este plan'),
      h('button', { type: 'button', class: 'boton', onclick: () => ctx.post('/api/ics', {}, (r) => `Calendario exportado: ${r.eventos} eventos (${r.origen_plan === 'confirmado' ? 'plan confirmado' : 'plan actual'}).`) }, icono('i-descargar'), 'Exportar swpe.ics'),
      h('span', { class: 'tenue chico' }, 'La descarga no está disponible en la demo.')));

  const lista = h('details', { dataset: { conservar: 'cinta-lista' } }, h('summary', { class: 'boton fantasma chico' }, 'Ver como lista'),
    h('div', { class: 'tabla-envoltura mt' }, h('table', { class: 'tabla' },
      h('caption', { class: 'solo-lector' }, 'Etapas planificadas'),
      h('thead', {}, h('tr', {}, ...['Ítem', 'Etapa', 'Responsable', 'Inicio', 'Fin', `Horas ${nombres().de}`, 'Horas de máquina'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...p.etapas.filter((e) => e.inicio <= c.hasta).map((e) => h('tr', {}, h('td', {}, h('span', { class: 'id' }, e.item)), h('td', {}, e.nombre, e.tentativo ? ' (tentativo)' : ''), h('td', {}, ETIQUETA_RESPONSABLE[e.responsable] ?? e.responsable), h('td', {}, corta(e.inicio)), h('td', {}, corta(e.fin)), h('td', {}, horas(e.horas_usuario), e.supuesto ? ' *' : ''), h('td', {}, horas(e.horas_maquina)))))),
    h('p', { class: 'tenue chico' }, '* Tiempo estimado por Asistente.')));

  // Ronda 8d: la Cinta no se desplaza: cabe en el ancho y en el alto que queda (ver medirCinta).
  const env = h('div', { class: 'cinta-env' }, grid);
  medida = { env, grid, ctx };
  globalThis.requestAnimationFrame?.(medirCinta);
  globalThis.document?.fonts?.ready?.then(medirCinta);

  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Cinta de tiempo', `Del ${corta(c.desde)} al ${corta(c.hasta)}. Plan con ${horas(t.carga.horas_dia_plan)} ${nombres().de} por día; la máquina va aparte.`, botonesFechas(ctx)),
    h('div', { class: 'leyenda' },
      h('span', {}, h('span', { class: 'muestra' }), 'Planificado'),
      h('span', {}, h('span', { class: 'muestra tentativa' }), 'Tentativo o bloqueado'),
      h('span', {}, h('span', { class: 'muestra fecha-tentativa' }), 'Fecha tentativa'),
      h('span', {}, h('span', { class: 'muestra fija-m' }), 'Fecha fija (partido)'),
      h('span', {}, etiqueta('Riesgo', 'fija'), ' Borde rojo inferior = en riesgo')),
    env,
    h('p', { class: 'chico segundo' }, `Carga ${nombres().de}: esta semana ${horas(t.carga.esta_semana.horas)} · Próxima ${horas(t.carga.proxima_semana.horas)} · Base ${horas(t.carga.base_semanal)} · Tope ${horas(t.carga.tope_semanal)}. Las fechas tentativas no suman carga.`),
    listaAlertas(t.alertas.filter((a) => a.vista === 'cinta'), ctx),
    panelPlan,
    lista);
}

export function tablaCambios(cambios) {
  return h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
    h('thead', {}, h('tr', {}, ...['Ítem', 'Etapa', 'Antes', 'Después', 'Días'].map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, ...cambios.map((x) => h('tr', {},
      h('td', {}, h('span', { class: 'id' }, x.item)), h('td', {}, x.nombre),
      h('td', {}, x.antes ? `${corta(x.antes.inicio)} → ${corta(x.antes.fin)}` : '—'),
      h('td', {}, x.despues ? `${corta(x.despues.inicio)} → ${corta(x.despues.fin)}` : 'Quitada'),
      h('td', { class: x.dias > 0 ? 'ambar' : null }, x.dias === undefined ? (x.tipo === 'nueva' ? 'Nueva' : x.tipo === 'quitada' ? 'Quitada' : 'Movida') : x.dias > 0 ? `+${x.dias}` : String(x.dias)))))));
}
