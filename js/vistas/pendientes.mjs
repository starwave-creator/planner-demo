// «Pendientes» (antes «Esperando a Usuario»): pasos que solo una persona puede hacer. Y «Bloqueos», por tipo.
import { h, icono, etiqueta, campo } from '../dom.mjs';
import { corta, horas, fechaHora } from '../fechas.mjs';
import { ETIQUETA_BLOQUEO, AYUDA_BLOQUEO, nombres } from '../textos.mjs';
import { cabecera, pieza, nombreCarril } from './comun.mjs';

const TIPOS = ['Escuchar', 'Aprobar', 'Publicar', 'Respaldar', 'Commit', 'Subir web', 'Medir', 'Decidir', 'Hacer'];

export function vistaPendientes(t, ctx) {
  const grupos = TIPOS.map((tipo) => ({ tipo, items: t.pendientes.filter((e) => e.tipo === tipo && e.item !== 'respaldo') })).filter((g) => g.items.length);
  const pc = t.piezas_en_curso;
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Pendientes', 'Pasos que solo una persona puede hacer.'),
    h('section', { class: 'alerta', dataset: { nivel: pc.cantidad > pc.maximo ? 'medio' : 'bajo' } }, icono(pc.cantidad > pc.maximo ? 'i-aviso' : 'i-seguro'),
      h('p', {}, `Piezas en curso: ${pc.cantidad} de ${pc.maximo}${pc.ids.length ? ` (${pc.ids.join(', ')})` : ''}.`, pc.cantidad > pc.maximo ? ' Te pasaste del límite: termina una antes de empezar otra (es un aviso, no bloquea).' : null)),
    t.respaldo.pendiente ? respaldo(t, ctx) : null,
    h('section', { class: 'alerta', dataset: { nivel: t.cruces_en_cola > 0 ? 'medio' : 'bajo' } }, icono(t.cruces_en_cola > 0 ? 'i-aviso' : 'i-seguro'),
      h('p', {}, `Cruces en cola: ${t.cruces_en_cola ?? 0}.`, t.cruces_en_cola > 0 ? ' Esperan ideas del chat o de Asistente. ' : ' ', h('a', { href: '#grafo' }, 'Ir al grafo'))),
    ...grupos.map((g) => h('section', { class: 'tarjeta pila', 'aria-labelledby': `g-${g.tipo}` },
      h('h2', { id: `g-${g.tipo}`, estilo: { 'font-size': 'var(--t-l)' } }, h('span', { class: 'tipo-espera' }, g.tipo), ` · ${g.items.length}`),
      h('ul', { class: 'lista-simple' }, ...g.items.map((e) => h('li', { class: 'fila-pendiente', dataset: { carril: e.carril ?? 'sin-carril' } },
        h('span', { class: 'pila', estilo: { gap: '0.1rem' } },
          h('span', {}, etiqueta('Pendiente', 'pendiente'), ' ', h('span', { class: 'id' }, e.item), ' ', h('strong', {}, e.que)),
          h('span', { class: 'tenue chico' }, e.titulo, e.carril ? ` · ${nombreCarril(t, e.carril)}` : '', e.cuando ? ` · ${corta(e.cuando)}` : '', e.horas ? ` · ${horas(e.horas)}` : '', e.bloqueado ? ' · Bloqueado' : '', ` · Responsable: ${nombres().persona}`)),
        e.publicacion ? h('a', { class: 'boton chico', href: '#publicaciones' }, 'Ir') : h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.abrirItem(e.item) }, 'Abrir')))))),
    grupos.length || t.cruces_en_cola > 0 ? null : h('p', { class: 'vacio' }, 'Nada pendiente.'),
  );
}

/** Respaldo: un solo lugar con el campo y «Ya respaldé» dentro. */
export function respaldo(t, ctx, { compacto = false } = {}) {
  const r = t.respaldo;
  const lugar = h('input', { type: 'text', placeholder: r.pista ?? 'C:\\Respaldos\\...', maxlength: 300 });
  const cuerpo = [
    h('p', { class: 'chico' }, r.ultimo ? `Último respaldo: ${fechaHora(r.ultimo)} (hace ${r.dias} día(s)). ` : '', r.motivo || (r.pendiente ? '' : 'Al día.')),
    h('div', { class: 'rejilla-campos rejilla-accion' }, campo('Dónde respaldaste (opcional)', lugar, `Pista: ${r.pista}`),
      h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '), h('button', { type: 'button', class: 'boton', dataset: { foco: 'respalde' }, onclick: () => ctx.hacer('respaldo.hecho', { lugar: lugar.value }, 'Respaldo anotado.') }, 'Ya respaldé'), h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))),
  ];
  // Ronda 9: en el recuadro de la revisión semanal va en dos líneas (el motivo y, debajo, el campo con «Ya respaldé»),
  // para que el botón se vea sin desplazar el recuadro.
  if (compacto) {
    const donde = h('input', { type: 'text', placeholder: 'Dónde (opcional)', maxlength: 300, 'aria-label': 'Dónde respaldaste (opcional)' });
    return h('div', { class: 'pila', estilo: { gap: 'var(--e-2)' } }, cuerpo[0],
      h('div', { class: 'respaldo-compacto' }, donde,
        h('button', { type: 'button', class: 'boton chico', dataset: { foco: 'respalde' }, onclick: () => ctx.hacer('respaldo.hecho', { lugar: donde.value }, 'Respaldo anotado.') }, 'Ya respaldé')));
  }
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'resp-t' },
    h('h2', { id: 'resp-t', estilo: { 'font-size': 'var(--t-l)' } }, r.pendiente ? 'Respaldo pendiente' : 'Respaldo al día'), ...cuerpo);
}

export function vistaBloqueos(t, ctx) {
  const bloqueados = t.items.filter((i) => i.estado === 'bloqueado');
  const grupos = [
    { tipo: 'dato', items: bloqueados.filter((i) => i.bloqueo?.tipo === 'dato') },
    { tipo: 'evento', items: bloqueados.filter((i) => i.bloqueo?.tipo === 'evento') },
    { tipo: null, items: bloqueados.filter((i) => !i.bloqueo?.tipo) },
  ];
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Bloqueos', 'Piezas bloqueadas, por tipo. Un bloqueo por dato faltante no reserva horas; uno por evento sigue con su reserva tentativa.'),
    bloqueados.length ? null : h('p', { class: 'vacio' }, 'Nada bloqueado.'),
    ...grupos.filter((g) => g.items.length).map((g) => h('section', { class: 'pila', 'aria-label': g.tipo ? ETIQUETA_BLOQUEO[g.tipo] : 'Sin tipo anotado' },
      h('h2', { estilo: { 'font-size': 'var(--t-l)' } }, etiqueta(g.tipo ? ETIQUETA_BLOQUEO[g.tipo] : 'Sin tipo anotado', 'falta'), ` ${g.items.length}`),
      g.tipo ? h('p', { class: 'tenue chico' }, AYUDA_BLOQUEO[g.tipo]) : null,
      h('ul', { class: 'lista-piezas' }, ...g.items.map((i) => h('li', {}, pieza(i, t, ctx, { conCarril: true }), i.bloqueo ? h('p', { class: 'chico segundo' }, `Motivo: ${i.bloqueo.motivo}`) : null))))));
}
