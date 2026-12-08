// Señales de tendencia (P10). Registro manual: el planner no entra a TikTok ni a ninguna web.
import { h, icono, campo, seleccion, casilla, etiqueta, avisar } from '../dom.mjs';
import { corta } from '../fechas.mjs';
import { cabecera } from './comun.mjs';
import { nombres } from '../textos.mjs';

export function vistaTendencias(t, ctx) {
  const p = t.supuestos.tendencias;
  const tema = h('input', { type: 'text', maxlength: 200, required: true });
  const fuente = h('input', { type: 'text', maxlength: 500, required: true, placeholder: 'URL o «lo vi en Para ti»' });
  const fecha = h('input', { type: 'date', value: t.hoy, max: t.hoy });
  const tipo = seleccion([['manual', 'Manual'], ['búsqueda web', 'Búsqueda web']], 'manual');
  const nota = h('input', { type: 'text', maxlength: 500 });
  const crear = async () => {
    if (!tema.value.trim() || !fuente.value.trim()) { avisar('Tema y fuente son obligatorios.', 'error'); return; }
    if ((await ctx.hacer('senal.crear', { tema: tema.value, fuente: fuente.value, fecha: fecha.value, tipo: tipo.value, nota: nota.value }, 'Señal anotada.')) !== null) { tema.value = ''; fuente.value = ''; nota.value = ''; }
  };
  const vigentes = t.senales.filter((s) => s.vigente);
  const caducadas = t.senales.filter((s) => !s.vigente);
  // Ronda 9: mínimo de señales vigentes (valor estimado 5) y aviso en rojo si faltan o alguna vence en 3 días o menos.
  const te = t.tendencias ?? { vigentes: vigentes.length, minimo: p.min_senales ?? 5, faltan: 0, por_vencer: [], alerta: false };
  const minimo = h('input', { type: 'number', min: 0, max: 50, step: 1, value: te.minimo, class: 'corto', 'aria-label': 'Mínimo de señales vigentes' });
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Tendencias', `Anota lo que veas. Caduca a los ${p.caduca_dias} días. «Viral» = ${p.fuentes_viral} fuentes distintas del mismo tema en esos días. El planner no entra a TikTok ni a ninguna web.`),
    te.alerta ? h('p', { class: 'alerta', dataset: { nivel: 'alto' } }, icono('i-alto'), h('span', {}, t.alertas.find((a) => a.id === 'tendencias')?.texto ?? 'Faltan señales de tendencia.')) : null,
    h('section', { class: 'tarjeta fila', 'aria-label': 'Mínimo de señales vigentes' },
      h('span', {}, `Señales vigentes: ${te.vigentes} de un mínimo de ${te.minimo}.`),
      campo('Mínimo de señales vigentes', minimo, p.min_senales_supuesto ? 'Valor estimado: cámbialo si quieres otro.' : null),
      h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.hacer('supuestos.actualizar', { tendencias: { min_senales: Number(minimo.value) } }, 'Mínimo guardado.') }, 'Guardar')),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'nueva-t' },
      h('h2', { id: 'nueva-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Anotar una señal'),
      h('div', { class: 'rejilla-campos' }, campo('Tema', tema), campo('Fuente', fuente, 'URL o «lo vi en Para ti»'), campo('Fecha', fecha), campo('Tipo', tipo)),
      h('div', { class: 'rejilla-campos' }, campo('Nota', nota)),
      h('div', {}, h('button', { type: 'button', class: 'boton primario', onclick: crear }, icono('i-mas'), 'Anotar'))),
    h('section', { class: 'pila', 'aria-labelledby': 'vig-t' },
      h('h2', { id: 'vig-t', estilo: { 'font-size': 'var(--t-l)' } }, `Vigentes (${vigentes.length})`),
      vigentes.length ? h('div', { class: 'dos-col' }, ...vigentes.map((s) => tarjeta(s, ctx))) : h('p', { class: 'vacio' }, 'Sin señales vigentes.')),
    caducadas.length ? h('details', {}, h('summary', { class: 'boton fantasma chico' }, `Caducadas (${caducadas.length})`), h('div', { class: 'dos-col mt' }, ...caducadas.map((s) => tarjeta(s, ctx)))) : null);
}

function tarjeta(s, ctx) {
  const f = s.filtro ?? {};
  const cambiar = (k, v) => ctx.hacer('senal.filtro', { id: s.id, filtro: { [k]: v } });
  return h('article', { class: 'tarjeta pila' },
    h('div', { class: 'fila entre' }, h('strong', {}, s.tema), h('span', { class: 'fila', estilo: { gap: 'var(--e-1)' } },
      s.viral ? etiqueta('Viral', 'fija', `${s.fuentes_distintas} fuentes distintas`) : null,
      s.vigente ? etiqueta(s.por_caducar ? 'Por caducar' : 'Vigente', s.por_caducar ? 'falta' : 'estado') : etiqueta('Caducada', 'estado'),
      s.puede_priorizar ? h('span', { class: 'etiqueta', dataset: { nivel: '1' } }, icono('i-seguro'), 'Puede priorizar') : null)),
    h('p', { class: 'chico segundo', estilo: { margin: '0' } }, `${corta(s.fecha)} · ${s.tipo === 'manual' ? 'Manual' : 'Búsqueda web'} · Origen: ${s.origen ?? nombres().persona} · `, /^https?:\/\//.test(s.fuente) ? h('span', { class: 'mono fuente-url' }, s.fuente) : s.fuente),
    s.nota ? h('p', { class: 'chico', estilo: { margin: '0' } }, s.nota) : null,
    h('fieldset', { class: 'pila', estilo: { border: '0', padding: '0', margin: '0', gap: '0' } },
      h('legend', { class: 'chico segundo' }, 'Filtro para volverla prioritaria'),
      casilla('Se puede hacer con datos verificados', { checked: f.datos_verificables === true, onchange: (e) => cambiar('datos_verificables', e.target.checked) }),
      casilla('No toca apuestas', { checked: f.toca_apuestas === false, onchange: (e) => cambiar('toca_apuestas', !e.target.checked) }),
      casilla('No es un tema sensible', { checked: f.sensible === false, onchange: (e) => cambiar('sensible', !e.target.checked) }),
      f.sensible === true ? casilla('Tema sensible: ya lo revisé', { checked: f.revisado === true, onchange: (e) => cambiar('revisado', e.target.checked) }) : null),
    s.vigente && !s.pasa_filtro ? h('p', { class: 'ambar chico', estilo: { margin: '0' } }, `Falta: ${s.motivos_filtro.join('; ')}.`) : null,
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.hacer('grafo.sugerido_agregar', { nombre: s.tema, motivo: s.nota || 'señal de tendencia', fuente: s.fuente, origen: 'señal de tendencia' }, 'Enviado a «Temas sugeridos» del grafo (no entra solo).') }, icono('i-grafo'), 'Sugerir como tema'),
      h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('senal.borrar', { id: s.id }, 'Señal borrada.') }, 'Borrar')));
}
