// Arranque de la interfaz: navegación por hash, estado del tablero y acciones.
// Ronda 7: la vista actual se actualiza sola cuando cambian los datos (ver actualizar.mjs).
import { h, icono, avisar, vaciar, dialogo, campo } from './dom.mjs';
import { leerDatos, leerMarca, accion, enviar } from './api.mjs';
import { crearActualizador, motivoBloqueo, capturarEstado, restaurarEstado, crearAviso } from './actualizar.mjs';
import { fechaHora } from './fechas.mjs';
import { nombres, usarModo, modoEjemplo, TEXTO_EJEMPLO } from './textos.mjs';
import { vistaHoy } from './vistas/hoy.mjs';

// Ronda 9: solo «Hoy» (la primera pantalla) viaja al abrir. Cada otra pantalla, y el diálogo de una pieza, se pide la
// primera vez que se abre (import() dinámico, sin empaquetador) y queda en memoria para las siguientes veces.
const modulos = new Map();
function cargar(ruta) {
  if (!modulos.has(ruta)) modulos.set(ruta, { listo: null, promesa: import(ruta).then((m) => { modulos.get(ruta).listo = m; return m; }) });
  return modulos.get(ruta);
}
const deModulo = (ruta, nombre) => ({ ruta, nombre });

const VISTAS = [
  { id: 'hoy', nombre: 'Hoy', icono: 'i-hoy', render: vistaHoy },
  { id: 'tablero', nombre: 'Tablero', icono: 'i-tablero', perezosa: deModulo('./vistas/tablero.mjs', 'vistaTablero') },
  { id: 'cinta', nombre: 'Cinta de tiempo', icono: 'i-cinta', perezosa: deModulo('./vistas/cinta.mjs', 'vistaCinta') },
  { id: 'pendientes', nombre: 'Pendientes', icono: 'i-esperando', perezosa: deModulo('./vistas/pendientes.mjs', 'vistaPendientes'), contador: (t) => t.pendientes.length + ((t.cruces_en_cola ?? 0) > 0 ? 1 : 0), sep: () => nombres().persona },
  { id: 'bloqueos', nombre: 'Bloqueos', icono: 'i-bloqueos', perezosa: deModulo('./vistas/pendientes.mjs', 'vistaBloqueos'), contador: (t) => t.items.filter((i) => i.estado === 'bloqueado').length },
  { id: 'semana', nombre: 'Semana', icono: 'i-semana', perezosa: deModulo('./vistas/semana.mjs', 'vistaSemana') },
  { id: 'bandeja', nombre: 'Bandeja de ideas', icono: 'i-bandeja', perezosa: deModulo('./vistas/bandeja.mjs', 'vistaBandeja'), contador: (t) => t.bandeja.filter((b) => b.estado === 'sin clasificar').length, sep: 'Contenido' },
  { id: 'grafo', nombre: 'Grafo de temas', icono: 'i-grafo', perezosa: deModulo('./vistas/grafo.mjs', 'vistaGrafo'), ocupada: () => Boolean(modulos.get('./vistas/grafo.mjs')?.listo?.grafoOcupado?.()) },
  { id: 'publicaciones', nombre: 'Publicaciones', icono: 'i-publicaciones', perezosa: deModulo('./vistas/publicaciones.mjs', 'vistaPublicaciones') },
  { id: 'tendencias', nombre: 'Tendencias', icono: 'i-tendencias', perezosa: deModulo('./vistas/tendencias.mjs', 'vistaTendencias') },
  { id: 'ajustes', nombre: 'Ajustes', icono: 'i-ajustes', perezosa: deModulo('./vistas/ajustes.mjs', 'vistaAjustes'), sep: 'Sistema' },
];

/** La función que dibuja la vista, o null si su módulo todavía no llegó (entonces lo pide y vuelve a dibujar). */
function renderDe(v) {
  if (v.render) return v.render;
  const m = cargar(v.perezosa.ruta);
  if (m.listo) return m.listo[v.perezosa.nombre];
  m.promesa.then(() => { if (vistaActual() === v) dibujar(); }, (e) => avisar(`No pude abrir «${v.nombre}»: ${e.message}`, 'error'));
  return null;
}

/** El diálogo de una pieza también se pide la primera vez. */
function abrirItem(id, c) {
  cargar('./vistas/item.mjs').promesa.then((m) => m.abrirItem(id, c), (e) => avisar(`No pude abrir la pieza: ${e.message}`, 'error'));
}

const estado = { t: null, vista: 'hoy' };
const principal = () => document.getElementById('contenido');
const raizApp = () => document.querySelector('.app') ?? document.body;
const vistaActual = () => VISTAS.find((x) => x.id === estado.vista) ?? VISTAS[0];

// Ronda 7: consulta la marca cada 5 s con la pestaña a la vista y repinta la vista actual si cambió algo por fuera.
let avisoCambios = () => {};
const actualizador = crearActualizador({
  leerMarca,
  leerDatos,
  aplicar: (t) => repintarConservando(t),
  motivoBloqueo: () => motivoBloqueo({ documento: document, raiz: raizApp(), ocupada: () => Boolean(vistaActual().ocupada?.()) }),
  vistaActual: () => estado.vista,
  avisar: (tipo, motivo) => avisoCambios(tipo, motivo),
  documento: document,
  ventana: window,
});

/** Repinta con datos que llegaron solos: conserva scroll, zonas, búsquedas, detalles abiertos y el foco. */
function repintarConservando(t) {
  const lugar = { documento: document, ventana: window, raiz: raizApp(), principal: principal() };
  const antes = capturarEstado(lugar);
  estado.t = t;
  dibujar();
  restaurarEstado(antes, lugar);
}

/** Envía un cambio de la propia pantalla: se repinta con su respuesta, sin aviso de «cambios nuevos». */
async function propia(enviarlo, ok) {
  actualizador.propia.empieza();
  let marca = null;
  try {
    const r = await enviarlo();
    if (r.tablero) { actualizar(r.tablero); marca = r.marca ?? null; }
    if (ok) avisar(typeof ok === 'function' ? ok(r.resultado) : ok);
    return r.resultado ?? {};
  } catch (e) {
    avisar(e.message, 'error');
    return null;
  } finally {
    actualizador.propia.termina(marca);
  }
}

export const ctx = {
  get t() { return estado.t; },
  ir(v) { location.hash = `#${v}`; },
  abrirItem(id) { abrirItem(id, ctx); },
  /** Ronda 8b: lleva a una pantalla (si hace falta) y abre el diálogo de esa pieza. */
  verPieza(vista, id) {
    if (!vista || estado.vista === vista) { abrirItem(id, ctx); return; }
    window.addEventListener('hashchange', () => abrirItem(id, ctx), { once: true });
    location.hash = `#${vista}`;
  },
  /** Ejecuta una acción; si cambia datos, vuelve a dibujar. Devuelve el resultado o null si falló. */
  hacer: (nombre, datos, ok) => propia(() => accion(nombre, datos), ok),
  post: (ruta, cuerpo, ok) => propia(() => enviar(ruta, cuerpo), ok),
  dibujar: () => dibujar(),
  /** CO-52: vuelve a pedir los datos aunque ningún archivo haya cambiado (terminó una campaña). Si estás escribiendo, espera. */
  async releer() {
    const ocupada = () => motivoBloqueo({ documento: document, raiz: raizApp(), ocupada: () => Boolean(vistaActual().ocupada?.()) });
    try {
      const d = await leerDatos();
      if (ocupada()) setTimeout(() => ctx.releer(), 30000);
      else repintarConservando(d.tablero);
    } catch { setTimeout(() => ctx.releer(), 30000); }
  },
  capturarIdea: () => capturarIdea(),
};

function actualizar(t) {
  estado.t = t;
  dibujar();
}

function dibujarNav() {
  const nav = vaciar(document.getElementById('nav'));
  for (const v of VISTAS) {
    if (v.sep) nav.append(h('li', { class: 'nav-sep', 'aria-hidden': 'true' }, typeof v.sep === 'function' ? v.sep() : v.sep));
    const n = v.contador && estado.t ? v.contador(estado.t) : 0;
    nav.append(h('li', {}, h('a', { href: `#${v.id}`, 'aria-current': estado.vista === v.id ? 'page' : null, title: v.nombre },
      icono(v.icono), h('span', { class: 'nav-texto' }, v.nombre),
      n ? h('span', { class: 'contador', dataset: { alerta: v.id !== 'bandeja' || n > 0 } }, h('span', { class: 'solo-lector' }, ': '), String(n)) : null)));
  }
  nav.append(h('li', { class: 'nav-sep', 'aria-hidden': 'true' }, 'Diseño'));
  nav.append(h('li', {}, h('a', { href: 'estilo.html', title: 'Guía de estilo' }, icono('i-estilo'), h('span', { class: 'nav-texto' }, 'Guía de estilo'))));
  const imp = estado.t?.importacion;
  const viejo = imp && Object.values(imp.fuentes ?? {}).some((f) => !f.actual);
  document.getElementById('estado-datos').textContent = modoEjemplo() ? TEXTO_EJEMPLO.datos : imp ? `Datos leídos: ${fechaHora(imp.fecha)}${viejo ? ' · hay datos no actuales' : ''}` : 'Sin importar';
}

function dibujar() {
  if (!estado.t) return;
  usarModo(estado.t.modo);
  const foco = document.activeElement?.dataset?.foco;
  const scroll = window.scrollY;
  dibujarNav();
  const v = VISTAS.find((x) => x.id === estado.vista) ?? VISTAS[0];
  document.title = `${v.nombre} · Planner`;
  const m = vaciar(principal());
  const render = renderDe(v);
  if (!render) { m.append(h('p', { class: 'tenue' }, `Abriendo «${v.nombre}»…`)); return; }
  try {
    m.append(render(estado.t, ctx));
  } catch (e) {
    console.error(e);
    m.append(h('p', { class: 'rojo' }, `Error al dibujar «${v.nombre}»: ${e.message}`));
  }
  if (foco) {
    const el = m.querySelector(`[data-foco="${CSS.escape(foco)}"]`);
    if (el) { el.focus({ preventScroll: true }); window.scrollTo({ top: scroll }); }
  }
}

/** Enlaces antiguos que siguen funcionando. */
const REDIRECCIONES = { esperando: 'pendientes' };

function leerHash() {
  const id = location.hash.slice(1) || 'hoy';
  if (REDIRECCIONES[id]) { history.replaceState(null, '', `#${REDIRECCIONES[id]}`); estado.vista = REDIRECCIONES[id]; return; }
  estado.vista = VISTAS.some((v) => v.id === id) ? id : 'hoy';
}

export function capturarIdea() {
  const texto = h('textarea', { rows: 3, maxlength: 500, required: true, placeholder: 'Escribe la idea tal como la piensas…' });
  const d = dialogo({
    titulo: 'Capturar idea',
    contenido: [h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Idea', texto, 'Se guarda en la bandeja con la fecha de hoy. Luego la clasificas.'))],
    acciones: [{ texto: 'Guardar en la bandeja', clase: 'primario', alHacer: async () => {
      if (!texto.value.trim()) { avisar('Escribe la idea primero.', 'error'); return false; }
      return (await ctx.hacer('bandeja.capturar', { texto: texto.value }, 'Idea guardada en la bandeja.')) !== null;
    } }],
  });
  texto.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) d.querySelector('.boton.primario')?.click(); });
  texto.focus();
}

async function iniciar() {
  leerHash();
  // Al cambiar de pantalla también se revisa la marca (así Ajustes muestra el registro del MCP al día).
  window.addEventListener('hashchange', () => { leerHash(); dibujar(); principal().focus({ preventScroll: true }); window.scrollTo({ top: 0 }); actualizador.revisar(); });
  const zonaCambios = document.getElementById('cambios');
  if (zonaCambios) avisoCambios = crearAviso(zonaCambios, { alActualizar: () => actualizador.actualizarAhora(), alPerderFoco: () => principal().focus({ preventScroll: true }) });
  document.getElementById('btn-captura').addEventListener('click', capturarIdea);
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    const escribiendo = t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
    if (!escribiendo && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'n' || e.key === 'N') && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      capturarIdea();
    }
  });
  let marca = null;
  try {
    const d = await leerDatos();
    marca = d.marca;
    actualizar(d.tablero);
  } catch (e) {
    vaciar(principal()).append(h('p', { class: 'rojo' }, `No pude leer el planner: ${e.message}. ¿Está corriendo el servidor?`));
  }
  // Aunque la primera lectura falle, sigue probando: cuando el servidor responda, la pantalla se llena sola.
  actualizador.iniciar(marca);
}

iniciar();
