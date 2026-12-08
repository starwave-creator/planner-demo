// Ayudas de DOM. Nunca innerHTML con datos: todo con createElement y textContent.
import { ETIQUETA_ESTADO, ETIQUETA_ETAPA, TIEMPO_ESTIMADO } from './textos.mjs';

const SVG = 'http://www.w3.org/2000/svg';

/** h('div', {class: 'x', onclick: fn, dataset: {a: 1}}, 'texto', otroNodo, [lista]) — null y undefined no se dibujan. */
export function h(etiqueta, attrs = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  aplicarAttrs(el, attrs);
  agregar(el, hijos);
  return el;
}

function aplicarAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') for (const [dk, dv] of Object.entries(v)) { if (dv !== undefined && dv !== null && dv !== false) el.dataset[dk] = dv === true ? '' : String(dv); }
    else if (k === 'estilo') for (const [pk, pv] of Object.entries(v)) el.style.setProperty(pk, String(pv));
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
}

/** Agrega hijos SIN convertir null/undefined/false en texto (el append nativo escribiría «null»). */
export function agregar(el, hijos) {
  for (const x of [hijos].flat(Infinity)) {
    if (x === null || x === undefined || x === false) continue;
    el.append(x instanceof Node ? x : document.createTextNode(String(x)));
  }
  return el;
}

/** Vacía y vuelve a llenar un nodo (filtra null). */
export function rellenar(el, ...hijos) {
  el.replaceChildren();
  return agregar(el, hijos);
}

/** Elemento SVG. */
export function s(etiqueta, attrs = {}, ...hijos) {
  const el = document.createElementNS(SVG, etiqueta);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') for (const [dk, dv] of Object.entries(v)) { if (dv !== undefined && dv !== false && dv !== null) el.dataset[dk] = dv === true ? '' : String(dv); }
    else el.setAttribute(k, String(v));
  }
  agregar(el, hijos);
  return el;
}

/** Ícono del sprite. Decorativo salvo que lleve etiqueta. */
export function icono(id, { etiqueta, clase = '' } = {}) {
  const el = s('svg', { class: `icono ${clase}`.trim(), 'aria-hidden': etiqueta ? null : 'true', role: etiqueta ? 'img' : null, 'aria-label': etiqueta ?? null, focusable: 'false' });
  el.append(s('use', { href: `#${id}` }));
  return el;
}

export function vaciar(el) {
  el.replaceChildren();
  return el;
}

const NIVEL = { Seguro: 1, 'Riesgo medio': 2, 'Riesgo alto': 3, Crítico: 4 };
const ICONO_NIVEL = { 1: 'i-seguro', 2: 'i-medio', 3: 'i-alto', 4: 'i-critico' };

/** Insignia de riesgo: texto con mayúscula inicial, en mayúsculas por CSS (insignia), ícono + barritas. */
export function etiquetaRiesgo(riesgo, { estimado = false } = {}) {
  const n = NIVEL[riesgo] ?? 2;
  const barras = h('span', { class: 'barras', 'aria-hidden': 'true' }, ...[1, 2, 3].map((k) => h('i', { class: k <= Math.min(n, 3) ? 'on' : null })));
  return h('span', { class: 'etiqueta', dataset: { nivel: n }, title: estimado ? `${riesgo} (valor estimado por Asistente: revísalo)` : riesgo }, icono(ICONO_NIVEL[n]), riesgo, barras, estimado ? h('span', { class: 'solo-lector' }, ' (valor estimado)') : null);
}

export function etiquetaEstado(estado) {
  return h('span', { class: 'etiqueta', dataset: { tipo: 'estado', estado } }, ETIQUETA_ESTADO[estado] ?? estado);
}

export function etiquetaEtapa(estado) {
  return ETIQUETA_ETAPA[estado] ?? estado;
}

export function etiqueta(texto, tipo, titulo) {
  return h('span', { class: 'etiqueta', dataset: { tipo }, title: titulo ?? null }, texto);
}

/** Texto pequeño «Tiempo estimado» debajo de unas horas que estimó Asistente (sin insignia). */
export const estimado = () => h('span', { class: 'estimado', title: 'Hora estimada por Asistente: edítala si no te cuadra' }, TIEMPO_ESTIMADO);

const ICONO_CARRIL = { videos: 'i-videos', web: 'i-web', modelo: 'i-modelo', infra: 'i-infra', nuevos: 'i-nuevos' };
export const iconoCarril = (id) => ICONO_CARRIL[id] ?? 'i-sin-carril';

export function chipCarril(carril, nombre) {
  return h('span', { class: 'carril-chip', dataset: { carril: carril ?? 'sin-carril' } }, icono(iconoCarril(carril)), nombre ?? 'Sin carril');
}

/** Línea de etapas que se ilumina. */
export function lineaEtapas(item) {
  const etapas = item.etapas ?? [];
  if (!etapas.length) return h('p', { class: 'tenue chico' }, 'Sin etapas');
  const hechas = etapas.filter((e) => e.estado === 'hecha').length;
  const validas = etapas.filter((e) => e.estado !== 'omitida').length;
  const actual = etapas.find((e) => e.id === item.etapa_actual);
  const lista = h('ol', { class: 'etapas', 'aria-label': `Etapas: ${hechas} de ${validas} hechas` },
    ...etapas.map((e) => h('li', { dataset: { estado: e.estado, actual: e.id === item.etapa_actual }, title: `${e.nombre} · ${etiquetaEtapa(e.estado)}` }, h('span', { class: 'solo-lector' }, `${e.nombre}: ${etiquetaEtapa(e.estado)}`))));
  return h('div', { class: 'pila', estilo: { gap: '0.3rem' } }, lista, h('span', { class: 'tenue', estilo: { 'font-size': 'var(--t-xs)' } }, `${hechas}/${validas} etapas`, actual ? ` · Ahora: ${actual.nombre}` : null));
}

/** Aviso en vivo (aria-live). */
export function avisar(texto, tipo = 'ok') {
  const zona = document.getElementById('avisos');
  const t = h('div', { class: 'toast', dataset: { tipo } }, texto);
  zona.append(t);
  setTimeout(() => t.remove(), tipo === 'error' ? 9000 : 4500);
}

/** Diálogo modal nativo. contenido: Node o lista. acciones: [{texto, clase, alHacer: async () => boolean (true = cerrar)}] */
export function dialogo({ titulo, contenido, acciones = [], ancho }) {
  const d = h('dialog', { 'aria-labelledby': 'dlg-titulo', estilo: ancho ? { 'inline-size': ancho } : {} });
  const cerrar = () => d.close();
  const pie = h('div', { class: 'dlg-pie' },
    ...acciones.map((a) => h('button', { type: 'button', class: `boton ${a.clase ?? ''}`.trim(), onclick: async () => { const r = await a.alHacer?.(); if (r !== false) cerrar(); } }, a.texto)),
    h('button', { type: 'button', class: 'boton fantasma', onclick: cerrar }, acciones.length ? 'Cancelar' : 'Cerrar'));
  agregar(d, [
    h('div', { class: 'dlg-cab' }, h('h2', { id: 'dlg-titulo', estilo: { 'font-size': 'var(--t-l)' } }, titulo), h('button', { type: 'button', class: 'boton fantasma chico', 'aria-label': 'Cerrar', onclick: cerrar }, icono('i-cerrar'))),
    h('div', { class: 'dlg-cuerpo' }, contenido),
    pie,
  ]);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

/** Menú emergente con popover (Baseline). Si no hay popover, se muestra como diálogo. */
export function menu(ancla, opciones, etiquetaMenu) {
  const id = `menu-${Math.random().toString(36).slice(2)}`;
  const m = h('div', { class: 'menu', id, role: 'menu', 'aria-label': etiquetaMenu });
  for (const o of opciones) m.append(h('button', { type: 'button', role: 'menuitem', onclick: () => { cerrar(); o.alHacer(); } }, o.icono ? icono(o.icono) : null, o.texto));
  const conPopover = typeof HTMLElement.prototype.showPopover === 'function';
  const cerrar = () => { if (conPopover) { try { m.hidePopover(); } catch { /* ya cerrado */ } } m.remove(); ancla.focus(); };
  if (!conPopover) {
    dialogo({ titulo: etiquetaMenu, contenido: m });
    return;
  }
  m.setAttribute('popover', 'auto');
  m.addEventListener('toggle', (e) => { if (e.newState === 'closed') m.remove(); });
  document.body.append(m);
  const r = ancla.getBoundingClientRect();
  m.style.setProperty('position', 'fixed');
  m.style.setProperty('inset', `${Math.min(r.bottom + 4, innerHeight - 320)}px auto auto ${Math.min(r.left, innerWidth - 260)}px`);
  m.showPopover();
  m.querySelector('button')?.focus();
  m.addEventListener('keydown', (e) => {
    const bs = [...m.querySelectorAll('button')];
    const i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
  });
}

/**
 * Campo con etiqueta en tres filas: etiqueta, cuadro, ayuda. La ayuda siempre ocupa su fila (vacía si no hay)
 * para que los cuadros de una misma fila empiecen a la misma altura (subgrid en .rejilla-campos).
 * o.columna: nombre exacto de una columna (en monoespaciado pequeño debajo de la etiqueta).
 */
export function campo(texto, control, ayuda, { columna } = {}) {
  return h('label', { class: 'campo' },
    h('span', { class: 'campo-etiqueta' }, texto, columna ? h('code', { class: 'campo-columna' }, columna) : null),
    control,
    h('small', { class: 'campo-ayuda', 'aria-hidden': ayuda ? null : 'true' }, ayuda ?? ''));
}

export function casilla(texto, { checked = false, onchange, nota } = {}) {
  const input = h('input', { type: 'checkbox', checked, onchange });
  return h('label', { class: 'casilla' }, input, h('span', {}, texto, nota ? h('small', { class: 'tenue' }, ` · ${nota}`) : null));
}

/** Desplegable. opciones: ['valor', ...] o [['valor', 'Texto visible'], ...]. */
export function seleccion(opciones, valor, attrs = {}) {
  const sel = h('select', attrs);
  for (const o of opciones) {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    sel.append(h('option', { value: v, selected: v === valor }, t));
  }
  return sel;
}

/** Ícono con texto completo en el puntero (title), con el foco (aria-label) y en el diálogo. */
export function iconoAviso(textos) {
  const t = textos.join(' · ');
  return h('span', { class: 'icono-aviso', tabindex: '0', role: 'img', 'aria-label': `Avisos: ${t}`, title: t }, icono('i-aviso'));
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar('Copiado al portapapeles.');
    return true;
  } catch {
    avisar('No pude copiar: selecciona el texto y usa Ctrl+C.', 'error');
    return false;
  }
}
