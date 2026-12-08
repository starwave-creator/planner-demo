// Revisión semanal (P19): tarjetas del mismo tamaño, casillas que se guardan, tabla de diferencias y exportar a Markdown.
import { h, icono, casilla } from '../dom.mjs';
import { corta, horas } from '../fechas.mjs';
import { cabecera, listaAlertas } from './comun.mjs';
import { respaldo } from './pendientes.mjs';

/**
 * Ronda 9: los 7 recuadros caben en la pantalla (sin desplazar la página): cuadrícula de hasta 4 columnas que se acomoda
 * al ancho, recuadros del mismo tamaño, una línea por punto (con «…» si no cabe; el texto completo al pasar el mouse).
 * Si un recuadro tiene más líneas de las que caben, su lista se desplaza por dentro: nada se corta por el borde.
 * La tabla de tiempos y «Otros avisos» siguen debajo.
 */
export function vistaSemana(t, ctx) {
  const s = t.semana;
  const cubiertas = new Set(s.agenda.flatMap((a) => a.cubre ?? []));
  const resto = t.alertas.filter((a) => !cubiertas.has(a.id));
  return h('div', { class: 'pila vista-semana', estilo: { gap: 'var(--e-5)' } },
    h('div', { class: 'semana-pantalla' },
      cabecera('Revisión semanal', `Semana del ${corta(s.lunes)}. Marca cada punto cuando lo revises.`,
        h('a', { class: 'boton', href: 'api/semana.md', download: 'revision-semanal.md' }, icono('i-descargar'), 'Exportar a Markdown')),
      h('div', { class: 'tarjetas-semana' }, ...s.agenda.map((a) => recuadro(a, s, t, ctx)))),
    diferencias(t),
    h('section', { class: 'pila', 'aria-labelledby': 'todos-t' }, h('h2', { id: 'todos-t', estilo: { 'font-size': 'var(--t-l)' } }, `Otros avisos (${resto.length})`),
      resto.length ? listaAlertas(resto, ctx, 50) : h('p', { class: 'tenue chico' }, 'Nada más: lo demás ya está en los recuadros de arriba.')));
}

function recuadro(a, s, t, ctx) {
  const n = a.informativa ? 0 : a.items.length;
  const clase = a.urgente ? 'rojo' : n ? 'ambar' : 'verde';
  const cuerpo = a.respaldo && t.respaldo.pendiente ? respaldo(t, ctx, { compacto: true })
    : a.items.length ? h('ul', { class: 'semana-lineas', dataset: { unaLinea: a.id === 'bandeja' } }, ...a.items.map((x) => h('li', { class: `chico${a.urgente ? ' rojo' : ''}`, title: x }, x)))
      : h('p', { class: 'tenue chico' }, 'Nada pendiente.');
  return h('section', { class: 'tarjeta tarjeta-semana', dataset: { id: a.id, urgente: a.urgente }, 'aria-labelledby': `s-${a.id}` },
    h('div', { class: 'tarjeta-semana-cab' },
      h('h2', { id: `s-${a.id}`, title: a.titulo }, a.titulo),
      h('span', { class: `insignia-cuenta ${clase}`, 'aria-label': n ? `${n} ${n === 1 ? 'punto' : 'puntos'}` : 'Al día' }, n ? String(n) : 'OK')),
    h('div', { class: 'tarjeta-semana-cuerpo', tabindex: a.items.length > 3 ? '0' : null, 'aria-label': a.items.length > 3 ? `${a.titulo}: lista completa` : null }, cuerpo),
    h('div', { class: 'tarjeta-semana-pie' },
      casilla('Revisado', { checked: Boolean(s.casillas[a.id]), onchange: (e) => ctx.hacer('revision.casilla', { lunes: s.lunes, id: a.id, valor: e.target.checked }) }),
      a.enlace ? h('a', { class: 'boton chico fantasma', href: `#${a.enlace}` }, 'Ir a la Bandeja') : null));
}

const signo = (x) => (x > 0 ? `+${String(x).replace('.', ',')}` : String(x).replace('.', ','));

/** Tiempo estimado contra tiempo real. Nunca cambia estimaciones ni fechas por sí sola. */
export function diferencias(t) {
  const d = t.tiempos.diferencias;
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'dif-t' },
    h('h2', { id: 'dif-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Tiempo estimado y tiempo real'),
    h('p', { class: 'tenue chico' }, 'Una fila por etapa con tiempo real escrito. El planner no cambia ninguna estimación ni ninguna fecha: si algo no cuadra, edita la estimación en la pieza.'),
    d.filas.length ? h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('caption', { class: 'solo-lector' }, 'Diferencias entre tiempo estimado y tiempo real por etapa'),
      h('thead', {}, h('tr', {}, ...['Pieza', 'Etapa', 'Tipo de etapa', 'Tiempo estimado', 'Tiempo real', 'Diferencia', 'Diferencia (%)'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...d.filas.map((f) => h('tr', {},
        h('td', {}, h('span', { class: 'id' }, f.item)), h('td', {}, f.nombre), h('td', { class: 'mono chico' }, f.tipo),
        h('td', {}, horas(f.estimado)), h('td', {}, horas(f.real)),
        h('td', { class: f.diferencia_h > 0 ? 'ambar' : null }, `${signo(f.diferencia_h)} h`),
        h('td', {}, f.diferencia_pct === null ? '—' : `${signo(f.diferencia_pct)} %`)))))) : h('p', { class: 'vacio' }, 'Todavía no hay etapas con tiempo real. Escríbelo en cada etapa (campo «Tiempo real») o usa «Empecé / Terminé» para medirlo.'),
    d.resumen.length ? h('div', { class: 'pila' }, h('h3', { class: 'chico' }, 'Resumen por tipo de etapa'),
      h('ul', { class: 'lista-simple' }, ...d.resumen.map((r) => h('li', { class: 'fila entre' }, h('span', { class: 'mono chico' }, r.tipo),
        r.suficiente ? h('span', {}, `Promedio: ${signo(r.promedio_h)} h${r.promedio_pct === null ? '' : ` (${signo(r.promedio_pct)} %)`} · ${r.muestras} muestras`) : h('span', { class: 'tenue' }, `${r.muestras} de ${d.muestras_minimas} muestras · Faltan muestras`))))) : null);
}
