// Tablero por carril. Arrastrar entre carriles es un extra: «Mover a…» hace lo mismo sin arrastrar.
// Vista «Tarjetas» (grupos por estado) o «Lista» (tabla ordenable).
// Ronda 8b: al abrirlo se ve todo. «Solo lo de los próximos 14 días» es opcional y viene apagada.
// La columna «Sin carril» muestra siempre sus piezas, con o sin ese filtro.
import { h, icono, casilla, avisar, dialogo, campo, seleccion, etiquetaEstado, iconoCarril } from '../dom.mjs';
import { corta, horas, sumarDias } from '../fechas.mjs';
import { opcionesPilar, CARRILES_CON_PILAR, ETIQUETA_PRIORIDAD, ETIQUETA_ESTADO, TEXTO_TABLERO } from '../textos.mjs';
import { cabecera, pieza, listaAlertas, textoTentativa, textoInicioFin } from './comun.mjs';

const MAX_ABIERTAS = 5;
const DIAS_FILTRO = 14;
const CLAVE_VISTA = 'planner.tablero.vista';
const estado = { soloProximos: false, hechos: false, vista: leerVista(), orden: { clave: 'fecha', dir: 'ascending' }, verMas: new Set() };

/** Para las pruebas: vuelve al estado con el que abre la pantalla. */
export function reiniciarTablero() { estado.soloProximos = false; estado.hechos = false; estado.verMas.clear(); }

function leerVista() {
  try { return localStorage.getItem(CLAVE_VISTA) === 'lista' ? 'lista' : 'tarjetas'; } catch { return 'tarjetas'; }
}
function guardarVista(v) {
  estado.vista = v;
  try { localStorage.setItem(CLAVE_VISTA, v); } catch { /* solo una comodidad */ }
}

/** ¿La pieza tiene fechas (plan, tentativa o fecha fija) dentro de los próximos 14 días? */
export function enVentana(it, hoy, dias = DIAS_FILTRO) {
  const hasta = sumarDias(hoy, dias - 1);
  const cruza = (a, b) => a && b && a <= hasta && b >= hoy;
  return cruza(it.plan?.inicio, it.plan?.fin) || cruza(it.tentativa?.inicio, it.tentativa?.fin) || (it.fecha_fija?.fecha && it.fecha_fija.fecha >= hoy && it.fecha_fija.fecha <= hasta);
}

const delCarril = (t, c) => t.items.filter((i) => (c.id === 'sin-carril' ? !t.carriles.some((x) => x.id === i.carril) : i.carril === c.id));

/** Ronda 9: fecha de inicio de una pieza (la del plan, que ya usa las fechas a mano; si no hay plan, la puesta a mano). */
export const inicioDe = (i) => i.plan?.inicio ?? i.fechas_manuales?.inicio ?? null;
export const finDe = (i) => i.plan?.fin ?? i.fechas_manuales?.fin ?? null;
/**
 * Ronda 9: orden de cada grupo y de la lista. Fecha de inicio, de la más próxima a la más lejana; sin fecha, al final;
 * empate: mayor puntaje primero (y luego el código, para que el orden sea siempre el mismo).
 */
export const porInicio = (a, b) => (inicioDe(a) ?? '9999-99-99').localeCompare(inicioDe(b) ?? '9999-99-99') || ((b.puntaje ?? 0) - (a.puntaje ?? 0)) || a.id.localeCompare(b.id);

export function vistaTablero(t, ctx) {
  const carriles = [...t.carriles, { id: 'sin-carril', nombre: 'Sin carril', prioridad: null }];
  const filtro = (i) => !estado.soloProximos || i.carril === 'sin-carril' || !t.carriles.some((c) => c.id === i.carril) || enVentana(i, t.hoy);
  const nuevo = h('button', { type: 'button', class: 'boton primario', onclick: () => nuevoItem(t, ctx) }, icono('i-mas'), 'Nuevo ítem');
  const interruptor = h('div', { class: 'interruptor', role: 'group', 'aria-label': 'Vista del tablero' },
    ...[['tarjetas', 'Tarjetas'], ['lista', 'Lista']].map(([v, txt]) => h('button', { type: 'button', class: 'boton chico', 'aria-pressed': estado.vista === v ? 'true' : 'false', dataset: { foco: `vista-${v}` }, onclick: () => { guardarVista(v); ctx.dibujar(); } }, txt)));
  const filtros = h('div', { class: 'filtros' },
    casilla(TEXTO_TABLERO.solo_proximos(DIAS_FILTRO), { checked: estado.soloProximos, onchange: (e) => { estado.soloProximos = e.target.checked; ctx.dibujar(); } }),
    casilla('Mostrar hechos', { checked: estado.hechos, onchange: (e) => { estado.hechos = e.target.checked; ctx.dibujar(); } }));
  const alertas = t.alertas.filter((a) => a.vista === 'tablero' && a.id !== 'cola');
  return h('div', { class: 'pila vista-tablero', estilo: { gap: 'var(--e-4)' } },
    h('div', { class: 'tablero-barra' },
      cabecera('Tablero por carril', 'Cada carril con su color y su forma. Para cambiar de carril usa el botón de mover o arrastra la tarjeta.'),
      h('div', { class: 'fila' }, interruptor, nuevo)),
    filtros,
    listaAlertas(alertas, ctx),
    estado.vista === 'lista' ? vistaLista(t, ctx, filtro) : h('div', { class: 'carriles-env', tabindex: '0', 'aria-label': 'Carriles del tablero (se desplazan en horizontal si no caben)' },
      h('div', { class: 'carriles', estilo: { '--n': carriles.filter((c) => c.id !== 'sin-carril' || delCarril(t, c).some((i) => i.estado !== 'hecho')).length } },
        ...carriles.map((c) => columna(c, t, ctx, filtro)))));
}

function columna(c, t, ctx, filtro) {
  const todos = delCarril(t, c);
  const abiertos = todos.filter((i) => i.estado !== 'hecho');
  if (c.id === 'sin-carril' && !abiertos.length) return null;
  // Ronda 9: cada grupo (En curso, Por hacer, Bloqueado, Ideas, Hecho) va por fecha de inicio (ver porInicio).
  const enCurso = abiertos.filter((i) => i.estado === 'en curso' && filtro(i)).sort(porInicio);
  const porHacer = abiertos.filter((i) => i.estado === 'por hacer' && filtro(i)).sort(porInicio);
  const bloqueados = abiertos.filter((i) => i.estado === 'bloqueado').sort(porInicio);
  const ideas = abiertos.filter((i) => i.estado === 'idea').sort(porInicio);
  const hechos = todos.filter((i) => i.estado === 'hecho').sort(porInicio);
  // Más de 5 abiertas: las 5 que empiezan antes y «Ver N más».
  const abiertasTodas = [...enCurso, ...porHacer].sort(porInicio);
  const visibles = estado.verMas.has(c.id) ? new Set(abiertasTodas.map((i) => i.id)) : new Set(abiertasTodas.slice(0, MAX_ABIERTAS).map((i) => i.id));
  const ocultas = abiertasTodas.length - visibles.size;
  const grupo = (titulo, lista) => {
    const vis = lista.filter((i) => visibles.has(i.id));
    return vis.length ? h('section', { class: 'grupo', 'aria-label': `${titulo} en ${c.nombre}` }, h('h3', { class: 'grupo-titulo' }, `${titulo} (${lista.length})`), h('ul', { class: 'carril-lista' }, ...vis.map((i) => h('li', {}, pieza(i, t, ctx, { arrastrable: true }))))) : null;
  };
  const plegado = (titulo, lista) => (lista.length ? h('details', { class: 'grupo-plegado' }, h('summary', {}, `${titulo} (${lista.length})`), h('ul', { class: 'carril-lista' }, ...lista.map((i) => h('li', {}, pieza(i, t, ctx, { arrastrable: true }))))) : null);
  const activos = abiertos.filter((i) => i.estado !== 'idea').length;
  const detalle = `${activos} activos · ${ideas.length} ideas${c.prioridad ? ` · Prioridad: ${ETIQUETA_PRIORIDAD[c.prioridad] ?? c.prioridad}` : ''}`;
  const sec = h('section', { class: `carril${c.id === 'sin-carril' ? ' sin-carril' : ''}`, dataset: { carril: c.id }, 'aria-labelledby': `c-${c.id}` },
    h('header', { class: 'carril-cab', title: detalle },
      icono(iconoCarril(c.id), { clase: 'forma' }),
      h('h2', { id: `c-${c.id}` }, `${c.nombre} · ${abiertos.length}`, h('span', { class: 'solo-lector' }, `. ${detalle}`))),
    grupo('En curso', enCurso),
    grupo('Por hacer', porHacer),
    !enCurso.length && !porHacer.length ? h('p', { class: 'vacio chico' }, estado.soloProximos ? TEXTO_TABLERO.vacio_filtro(DIAS_FILTRO) : TEXTO_TABLERO.vacio) : null,
    ocultas > 0 ? h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: `mas-${c.id}` }, onclick: () => { estado.verMas.add(c.id); ctx.dibujar(); } }, `Ver ${ocultas} más`) : null,
    estado.verMas.has(c.id) && abiertasTodas.length > MAX_ABIERTAS ? h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => { estado.verMas.delete(c.id); ctx.dibujar(); } }, 'Ver menos') : null,
    plegado('Bloqueado', bloqueados),
    plegado('Ideas', ideas),
    estado.hechos && hechos.length ? h('section', { class: 'grupo', 'aria-label': `Hecho en ${c.nombre}` }, h('h3', { class: 'grupo-titulo' }, `Hecho (${hechos.length})`), h('ul', { class: 'carril-lista' }, ...hechos.map((i) => h('li', {}, pieza(i, t, ctx))))) : null);
  if (c.id !== 'sin-carril') soltable(sec, c, t, ctx);
  return sec;
}

function vistaLista(t, ctx, filtro) {
  const nombreCarril = (id) => t.carriles.find((c) => c.id === id)?.nombre ?? 'Sin carril';
  const ordenCarril = (id) => { const k = t.carriles.findIndex((c) => c.id === id); return k < 0 ? 99 : k; };
  const filas = t.items.filter((i) => (i.estado === 'hecho' ? estado.hechos : true) && (['bloqueado', 'idea'].includes(i.estado) || i.estado === 'hecho' || filtro(i)));
  const { clave, dir } = estado.orden;
  const s = dir === 'ascending' ? 1 : -1;
  // Ronda 9: «Inicio → fin» ordena por fecha de inicio (sin fecha al final; empate, mayor puntaje), igual que las tarjetas.
  const cmp = {
    fecha: (a, b) => (inicioDe(a) ?? '9999-99-99').localeCompare(inicioDe(b) ?? '9999-99-99'),
    puntaje: (a, b) => a.puntaje - b.puntaje,
    carril: (a, b) => ordenCarril(a.carril) - ordenCarril(b.carril),
  }[clave];
  filas.sort((a, b) => s * cmp(a, b) || porInicio(a, b));
  const th = (k, texto) => h('th', { scope: 'col', 'aria-sort': clave === k ? dir : 'none' },
    h('button', { type: 'button', class: 'boton-orden', dataset: { foco: `orden-${k}` }, onclick: () => { estado.orden = { clave: k, dir: clave === k && dir === 'ascending' ? 'descending' : 'ascending' }; ctx.dibujar(); } }, texto, h('span', { 'aria-hidden': 'true' }, clave === k ? (dir === 'ascending' ? ' ↑' : ' ↓') : ' ↕')));
  return h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla tabla-lista' },
    h('caption', { class: 'solo-lector' }, 'Piezas del tablero, una por línea. Ordena con los botones de las columnas.'),
    h('thead', {}, h('tr', {}, th('carril', 'Carril'), h('th', { scope: 'col' }, 'Código'), h('th', { scope: 'col' }, 'Título'), h('th', { scope: 'col' }, 'Estado'), th('fecha', 'Inicio → fin'), h('th', { scope: 'col' }, 'Tiempo estimado'), th('puntaje', 'Puntaje'))),
    h('tbody', {}, ...filas.map((i) => h('tr', { dataset: { carril: i.carril } },
      h('td', {}, h('span', { class: 'punto-carril' }, icono(iconoCarril(i.carril)), h('span', { class: 'solo-lector' }, nombreCarril(i.carril)))),
      h('td', { class: 'mono' }, i.id),
      h('td', {}, h('button', { type: 'button', class: 'enlace-pieza', title: i.titulo, onclick: () => ctx.abrirItem(i.id) }, i.titulo), textoTentativa(i) ? h('div', { class: 'tenue chico' }, textoTentativa(i)) : null),
      h('td', {}, etiquetaEstado(i.estado)),
      h('td', { class: 'nowrap' }, textoInicioFin(i) ?? '—'),
      h('td', {}, i.horas_pendientes ? horas(i.horas_pendientes) : '—', i.tiempo_estimado && i.horas_pendientes ? h('div', { class: 'estimado' }, 'Tiempo estimado') : null),
      h('td', { class: 'mono' }, String(i.puntaje)))))));
}

function soltable(sec, c, t, ctx) {
  sec.addEventListener('dragstart', (e) => {
    const id = e.target.closest?.('.pieza')?.dataset.id;
    if (id) e.dataTransfer.setData('text/plain', id);
  });
  sec.addEventListener('dragover', (e) => { e.preventDefault(); sec.setAttribute('data-soltar', ''); });
  sec.addEventListener('dragleave', (e) => { if (!sec.contains(e.relatedTarget)) sec.removeAttribute('data-soltar'); });
  sec.addEventListener('drop', (e) => {
    e.preventDefault();
    sec.removeAttribute('data-soltar');
    const id = e.dataTransfer.getData('text/plain');
    const it = t.items.find((i) => i.id === id);
    if (!it || it.carril === c.id) return;
    ctx.hacer('carril.asignar', { id, carril: c.id }, `${id} movido a ${c.nombre}.`);
  });
}

function nuevoItem(t, ctx) {
  const titulo = h('input', { type: 'text', maxlength: 200, required: true });
  const carril = seleccion(t.carriles.map((c) => [c.id, c.nombre]), t.carriles[0]?.id);
  const pilar = seleccion(opcionesPilar(t.grafo?.pilares), '');
  const campoPilar = campo('Pilar (opcional)', pilar, 'Solo para Videos o Web.');
  const verPilar = () => { campoPilar.hidden = !CARRILES_CON_PILAR.includes(carril.value); };
  carril.addEventListener('change', verPilar);
  verPilar();
  dialogo({
    titulo: 'Nuevo ítem',
    contenido: [h('div', { class: 'rejilla-campos' }, campo('Título', titulo), campo('Carril', carril), campoPilar), h('p', { class: 'tenue chico' }, `Estado inicial: ${ETIQUETA_ESTADO.idea}.`)],
    acciones: [{ texto: 'Crear', clase: 'primario', alHacer: async () => {
      if (!titulo.value.trim()) { avisar('Falta el título.', 'error'); return false; }
      const datos = { titulo: titulo.value, carril: carril.value };
      if (CARRILES_CON_PILAR.includes(carril.value) && pilar.value) datos.pilar = pilar.value;
      const r = await ctx.hacer('item.crear', datos, (x) => `Creado ${x.id}.`);
      return r !== null;
    } }],
  });
  titulo.focus();
}
