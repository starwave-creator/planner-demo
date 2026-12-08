// Bandeja de ideas (P14): SOLO ideas sueltas que Usuario captura con N (las del grafo ya no pasan por aquí).
// Salidas: «A proyecto» (crea una pieza), «Agregar al grafo» (tema o concepto nuevo, con fuente) y «Descartar» (ronda 9:
// borra la idea para siempre, con confirmación).
import { h, icono, seleccion, avisar, dialogo, campo, etiqueta } from '../dom.mjs';
import { fechaHora } from '../fechas.mjs';
import { ETIQUETA_BANDEJA, capitalizar, nombres } from '../textos.mjs';
import { cabecera } from './comun.mjs';

export function vistaBandeja(t, ctx) {
  const sin = t.bandeja.filter((b) => b.estado === 'sin clasificar');
  const resto = t.bandeja.filter((b) => b.estado !== 'sin clasificar');
  const dias = t.supuestos.bandeja?.aviso_dias ?? 7;
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Bandeja de ideas', 'Ideas sueltas: captura primero, ordena después. Las ideas del grafo se manejan en el grafo.',
      h('button', { type: 'button', class: 'boton primario', onclick: () => ctx.capturarIdea() }, icono('i-mas'), 'Capturar idea ', h('kbd', {}, 'N'))),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'sin-t' },
      h('h2', { id: 'sin-t', estilo: { 'font-size': 'var(--t-l)' } }, `Sin clasificar (${sin.length})`),
      sin.length ? tabla(sin, t, ctx, dias, true) : h('p', { class: 'vacio' }, 'La bandeja está vacía. Pulsa N en cualquier pantalla para capturar una idea.')),
    resto.length ? h('details', { class: 'tarjeta', dataset: { conservar: 'bandeja-clasificadas' } }, h('summary', { class: 'boton fantasma chico' }, `Clasificadas (${resto.length})`), h('div', { class: 'mt' }, tabla(resto, t, ctx, dias, false))) : null);
}

function tabla(lista, t, ctx, dias, abiertas) {
  return h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
    h('caption', { class: 'solo-lector' }, abiertas ? 'Ideas sin clasificar' : 'Ideas clasificadas'),
    h('thead', {}, h('tr', {}, ...['Idea', 'Fecha', 'Origen', 'Estado', 'Acción'].map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', {}, ...lista.map((b) => {
      const vieja = abiertas && b.dias > dias;
      return h('tr', {},
        h('td', {}, h('strong', {}, b.texto), b.motivo ? h('div', { class: 'tenue chico' }, `Motivo: ${b.motivo}`) : null, b.item ? h('div', { class: 'tenue chico' }, `Pieza: ${b.item}`) : null, b.grafo ? h('div', { class: 'tenue chico' }, `En el grafo: ${b.grafo}`) : null, b.cruce ? h('div', { class: 'tenue chico' }, `Cruce: ${b.cruce}`) : null),
        h('td', { class: 'chico' }, fechaHora(b.fecha), vieja ? h('div', {}, etiqueta(`${b.dias} días`, 'falta', `Lleva más de ${dias} días sin clasificar`)) : null),
        h('td', { class: 'chico' }, capitalizar(b.origen ?? nombres().persona)),
        h('td', {}, ETIQUETA_BANDEJA[b.estado] ?? b.estado),
        h('td', {}, abiertas
          ? h('div', { class: 'fila', estilo: { gap: 'var(--e-1)' } },
            h('button', { type: 'button', class: 'boton chico', dataset: { foco: `${b.id}-proyecto` }, onclick: () => aProyecto(b, t, ctx) }, icono('i-tablero'), 'A proyecto'),
            h('button', { type: 'button', class: 'boton chico', onclick: () => alGrafo(b, t, ctx) }, icono('i-grafo'), 'Agregar al grafo'),
            h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => descartar(b, ctx) }, 'Descartar'))
          : h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('bandeja.clasificar', { id: b.id, estado: 'sin clasificar' }, 'Vuelve a «Sin clasificar».') }, 'Reabrir')));
    }))));
}

function aProyecto(b, t, ctx) {
  const carril = seleccion([['', 'Sin carril por ahora'], ...t.carriles.map((c) => [c.id, c.nombre])], '');
  dialogo({ titulo: 'Pasar a proyecto', contenido: [h('p', {}, b.texto), h('div', { class: 'rejilla-campos' }, campo('Carril', carril, 'Se crea una pieza nueva en estado «Idea».'))],
    acciones: [{ texto: 'Crear pieza', clase: 'primario', alHacer: async () => (await ctx.hacer('bandeja.clasificar', { id: b.id, estado: 'a proyecto', carril: carril.value || null }, (r) => `Creada ${r.item}.`)) !== null }] });
}

function alGrafo(b, t, ctx) {
  const como = seleccion([['tema', 'Tema nuevo'], ['concepto', 'Concepto nuevo']], 'tema');
  const nombre = h('input', { type: 'text', maxlength: 80, value: b.texto.slice(0, 80) });
  const fuente = h('input', { type: 'text', maxlength: 300, required: true, placeholder: 'URL o de dónde sale' });
  const pilar = seleccion([['', 'Sin pilar'], ...(t.grafo?.pilares ?? []).map((p) => [p.id, p.nombre])], '');
  const extra = h('div', { class: 'rejilla-campos' }, campo('Pilar', pilar));
  const ver = () => { extra.hidden = como.value !== 'concepto'; };
  como.addEventListener('change', ver);
  ver();
  dialogo({ titulo: 'Agregar al grafo', contenido: [h('p', {}, b.texto), h('div', { class: 'rejilla-campos' }, campo('Entra como', como), campo('Nombre', nombre), campo('Fuente (obligatoria)', fuente)), extra, h('p', { class: 'tenue chico' }, 'Un concepto nuevo entra «Sin verificar» con su fuente.')],
    acciones: [{ texto: 'Agregar', clase: 'primario', alHacer: async () => {
      if (!fuente.value.trim()) { avisar('Escribe la fuente.', 'error'); return false; }
      return (await ctx.hacer('bandeja.al_grafo', { id: b.id, como: como.value, nombre: nombre.value, fuente: fuente.value, pilar: pilar.value || null }, (r) => `Agregado al grafo (${r.grafo}).`)) !== null;
    } }] });
}

/** Ronda 9: descartar borra la idea para siempre, con confirmación. El grafo no se toca. */
function descartar(b, ctx) {
  dialogo({ titulo: 'Descartar idea', contenido: [h('p', {}, b.texto), h('p', { class: 'rojo' }, icono('i-alto'), ' Se borra para siempre. No se puede revivir.')],
    acciones: [{ texto: 'Borrar para siempre', clase: 'peligro', alHacer: async () => (await ctx.hacer('bandeja.clasificar', { id: b.id, estado: 'descartada', confirmado: true }, 'Idea borrada.')) !== null }] });
}
