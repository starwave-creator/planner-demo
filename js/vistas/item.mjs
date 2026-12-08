// Diálogo de una pieza: datos, etapas (tiempo real, «Hacer hoy»), dependencias, puntaje, bloqueo, resultado real,
// lista de publicación con el revisor de reglas, «Preparar prompt» y descarte.
import { h, icono, rellenar, campo, seleccion, casilla, etiqueta, etiquetaRiesgo, etiquetaEstado, chipCarril, avisar, dialogo, estimado, copiar } from '../dom.mjs';
import { corta, horas, fechaHora } from '../fechas.mjs';
import { ETIQUETA_ESTADO, ETIQUETA_ETAPA, ESTADOS_ETAPA, opcionesPilar, CARRILES_CON_PILAR, RIESGOS, ETIQUETA_VERIFICADO, ETIQUETA_RESPONSABLE, ETIQUETA_BLOQUEO, AYUDA_BLOQUEO, FORMATOS, ETIQUETA_FORMATO, ETIQUETA_PRIORIDAD, TEXTO_FECHAS, capitalizar, nombres } from '../textos.mjs';
import { nombreCarril, fechaFijaTexto, textoTentativa, botonNoSePublicara } from './comun.mjs';
import { tablaCambios } from './cinta.mjs';
import { panelRevisor } from './publicaciones.mjs';
import { proponerFechaLimite } from '../limite-valor.mjs';

export function abrirItem(id, ctx) {
  const d = h('dialog', { 'aria-labelledby': 'item-titulo', estilo: { 'inline-size': 'min(68rem, calc(100vw - 2rem))' } });
  const cuerpo = h('div', { class: 'dlg-cuerpo' });
  const tituloEl = h('h2', { id: 'item-titulo', estilo: { 'font-size': 'var(--t-l)' } });
  const prompt = h('button', { type: 'button', class: 'boton chico', onclick: () => prepararPrompt(id, ctx) }, icono('i-copiar'), 'Preparar prompt');
  d.append(h('div', { class: 'dlg-cab' }, tituloEl, h('div', { class: 'fila' }, prompt, h('button', { type: 'button', class: 'boton fantasma chico', 'aria-label': 'Cerrar', onclick: () => d.close() }, icono('i-cerrar')))), cuerpo);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);

  const hacer = async (nombre, datos, ok) => {
    const r = await ctx.hacer(nombre, datos, ok);
    if (r !== null) pintar();
    return r;
  };

  function pintar() {
    const t = ctx.t;
    const it = t.items.find((i) => i.id === id);
    if (!it) { d.close(); return; }
    rellenar(tituloEl, h('span', { class: 'id' }, it.id), ' ', it.titulo);
    const foco = document.activeElement?.dataset?.foco;
    rellenar(cuerpo,
      resumen(it, t),
      it.requiere_resultado_real ? panelResultado(it, hacer) : null,
      formulario(it, t, hacer),
      panelFechas(it, hacer),
      panelEtapas(it, t, ctx, hacer),
      panelDependencias(it, t, hacer),
      panelPuntaje(it, hacer),
      panelBloqueo(it, hacer),
      it.es_video_real ? panelPublicar(it, t, hacer) : null,
      panelSenales(it, t, hacer),
      panelDescartar(it, ctx),
    );
    if (foco) cuerpo.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus();
  }

  pintar();
  d.showModal();
}

const seccion = (titulo, ...hijos) => h('section', { class: 'tarjeta pila' }, h('h3', {}, titulo), ...hijos);
const frase = (t) => { const x = capitalizar(String(t ?? '').trim()); return x && !/[.!?…]$/.test(x) ? `${x}.` : x; };

async function prepararPrompt(id, ctx) {
  const r = await ctx.hacer('item.preparar_prompt', { id });
  if (!r) return;
  await copiar(r.texto);
  dialogo({ titulo: `Prompt de ${id}`, contenido: [h('p', {}, 'Lo copié al portapapeles. No se guardó ni se envió a ningún lado.'), h('pre', { class: 'texto-prompt', tabindex: '0' }, r.texto)] });
}

function resumen(it, t) {
  const plan = it.plan;
  const origen = [`Origen: ${it.origen}`, it.fuente ? `Fuente: ${it.fuente}` : null, it.estado_backlog ? `Estado en el backlog: «${it.estado_backlog}»` : null, it.prioridad_backlog ? `Prioridad: ${ETIQUETA_PRIORIDAD[it.prioridad_backlog] ?? it.prioridad_backlog}` : null].filter(Boolean).join(' · ');
  const tentativa = textoTentativa(it);
  return h('div', { class: 'pila', dataset: { carril: it.carril } },
    h('div', { class: 'fila' }, chipCarril(it.carril, nombreCarril(t, it.carril)), etiquetaEstado(it.estado), etiquetaRiesgo(it.riesgo, { estimado: it.riesgo_supuesto }),
      h('span', { class: 'puntaje' }, `${it.puntaje} pts`), plan?.tentativo ? etiqueta('Tentativo', 'tentativo', plan.manual ? TEXTO_FECHAS.aviso_tentativa : 'Requiere el resultado real confirmado') : null,
      it.fecha_fija ? h('span', { class: 'rojo chico' }, icono('i-fija'), ` ${fechaFijaTexto(it, t)}`) : null),
    h('p', { class: 'tenue chico', estilo: { margin: '0' } }, frase(origen)),
    plan?.manual ? h('p', { class: 'chico', estilo: { margin: '0' } }, `${TEXTO_FECHAS.linea}: ${corta(plan.inicio)} → ${corta(plan.fin)}.`)
      : plan?.inicio ? h('p', { class: 'chico', estilo: { margin: '0' } }, `Plan: ${corta(plan.inicio)} → ${corta(plan.fin)}.`, plan.motivos.length ? ` ${plan.motivos.map(frase).join(' ')}` : null)
      : plan?.estado_plan === 'sin_etapas' ? h('p', { class: 'chico tenue', estilo: { margin: '0' } }, 'Sin etapas: no se planifica hasta que elijas una plantilla.') : null,
    tentativa ? h('p', { class: 'chico segundo', estilo: { margin: '0' } }, `${tentativa} (solo información; no cambia el plan).`) : null,
    it.referencias?.length ? h('div', { class: 'chico' }, h('strong', {}, 'Fuentes y referencias: '), ...it.referencias.flatMap((r, k) => [k ? ' · ' : null, h('span', { class: 'mono fuente-url' }, typeof r === 'string' ? r : `${r.titulo && r.titulo !== r.url ? `${r.titulo}: ` : ''}${r.url}`)])) : null,
    ...it.avisos.map((a) => h('p', { class: 'aviso-pieza ambar chico', estilo: { margin: '0' } }, icono('i-aviso'), ` ${a}`)));
}

function panelResultado(it, hacer) {
  if (it.resultado_confirmado) {
    return seccion('Resultado real', h('p', { class: 'verde' }, icono('i-seguro'), ` Confirmado ${nombres().por} el ${fechaHora(it.resultado_confirmado.fecha)}. Fuente: ${it.resultado_confirmado.fuente}.`),
      h('p', { class: 'tenue chico' }, 'El planner no guarda el marcador: solo que lo confirmaste y de dónde.'));
  }
  const fuente = h('input', { type: 'text', maxlength: 300, placeholder: 'Ej.: web oficial de la Liga 1, acta del partido…' });
  return seccion('Resultado real (obligatorio antes de avanzar)',
    h('p', {}, 'Este video usa un resultado que todavía no ocurrió o no está confirmado. Nunca se usa un resultado que no haya ocurrido. Cuando el partido termine, confirma el resultado e indica la fuente.'),
    h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Fuente del resultado', fuente, 'No escribas el marcador aquí: el planner no lo guarda.')),
    h('div', {}, h('button', { type: 'button', class: 'boton primario', onclick: () => hacer('item.confirmar_resultado', { id: it.id, fuente: fuente.value }, 'Resultado confirmado. El video sale de «Bloqueado».') }, 'Resultado confirmado')));
}

function formulario(it, t, hacer) {
  const titulo = h('input', { type: 'text', value: it.titulo, maxlength: 200 });
  const sinCarril = !t.carriles.some((c) => c.id === it.carril);
  const carril = seleccion([...(sinCarril ? [['', 'Elige un carril']] : []), ...t.carriles.map((c) => [c.id, c.nombre])], sinCarril ? '' : it.carril);
  const pilar = seleccion(opcionesPilar(t.grafo?.pilares, it.pilar), it.pilar ?? '');
  const estados = ['idea', 'por hacer', 'en curso', ...(it.estado === 'bloqueado' ? ['bloqueado'] : []), 'hecho'];
  const estado = seleccion(estados.map((e) => [e, ETIQUETA_ESTADO[e]]), it.estado);
  const riesgo = seleccion(RIESGOS, it.riesgo);
  const accion = h('input', { type: 'text', value: it.siguiente_accion ?? '', maxlength: 140 });
  const ayudaAccion = it.estado === 'en curso' && !it.siguiente_accion ? 'Obligatoria si está en curso.' : `${(it.siguiente_accion ?? '').length}/140`;
  const dv = seleccion(Object.entries(ETIQUETA_VERIFICADO), it.datos_verificados?.valor ?? 'no aplica');
  const dvFuente = h('input', { type: 'text', value: it.datos_verificados?.fuente ?? '', maxlength: 300 });
  const formato = seleccion(FORMATOS, it.formato ?? '');
  const notas = h('textarea', { rows: 3, maxlength: 2000 }, it.notas ?? '');
  const conPilar = CARRILES_CON_PILAR.includes(it.carril);
  const campoAccion = campo('Siguiente acción (máx. 140)', accion, ayudaAccion);
  accion.addEventListener('input', () => { const s = campoAccion.querySelector?.('.campo-ayuda'); if (s) s.textContent = `${accion.value.length}/140`; });
  const guardar = () => {
    const campos = {};
    const pon = (k, v, ant) => { if (v !== ant) campos[k] = v; };
    pon('titulo', titulo.value.trim(), it.titulo);
    if (carril.value) pon('carril', carril.value, it.carril);
    if (conPilar) pon('pilar', pilar.value || null, it.pilar ?? null);
    pon('estado', estado.value, it.estado);
    pon('riesgo', riesgo.value, it.riesgo);
    pon('siguiente_accion', accion.value.trim(), it.siguiente_accion ?? '');
    pon('notas', notas.value, it.notas ?? '');
    if (dv.value !== (it.datos_verificados?.valor ?? 'no aplica') || dvFuente.value !== (it.datos_verificados?.fuente ?? '')) campos.datos_verificados = { valor: dv.value, fuente: dvFuente.value };
    if (it.carril === 'videos') pon('formato', formato.value || null, it.formato ?? null);
    if (!Object.keys(campos).length) { avisar('No hay cambios.'); return; }
    hacer('item.actualizar', { id: it.id, campos }, 'Guardado.');
  };
  return seccion('Datos',
    h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Título', titulo)),
    h('div', { class: 'rejilla-campos' },
      campo('Carril', carril, sinCarril ? 'Sin carril: asígnalo.' : null),
      conPilar ? campo('Pilar (opcional)', pilar, 'Vacío vale 1 punto en «Encaje con la marca»; con pilar, 3.') : null,
      campo('Estado', estado, it.estado === 'bloqueado' ? 'Para desbloquear usa la sección «Bloqueo».' : null),
      campo('Riesgo', riesgo, it.riesgo_supuesto ? 'Valor estimado: revísalo.' : null),
      it.carril === 'videos' ? campo('Formato', formato, 'Resumen, gancho o presentación.') : null),
    h('div', { class: 'rejilla-campos rejilla-ancha' }, campoAccion),
    h('div', { class: 'rejilla-campos' }, campo('Datos verificados', dv), campo('Fuente de los datos', dvFuente)),
    h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Notas', notas)),
    h('div', {}, h('button', { type: 'button', class: 'boton primario', dataset: { foco: 'guardar-item' }, onclick: guardar }, 'Guardar datos')));
}

/**
 * Ronda 8: inicio y fin de la pieza puestos a mano (cualquier carril). Mandan sobre el cálculo automático; al
 * borrarlos, la pieza vuelve a él. Se valida aquí y en el servidor; los choques se avisan sin bloquear.
 */
function panelFechas(it, hacer) {
  const m = it.fechas_manuales ?? null;
  const plan = it.plan;
  const auto = plan?.manual ? plan.auto : plan;
  const inicio = h('input', { type: 'date', value: m?.inicio ?? '', dataset: { foco: 'fecha-inicio' } });
  const fin = h('input', { type: 'date', value: m?.fin ?? '', dataset: { foco: 'fecha-fin' } });
  const tentativa = h('input', { type: 'checkbox', checked: Boolean(m?.tentativo) });
  const guardar = () => {
    const a = inicio.value, b = fin.value;
    if (!a && !b) { avisar(TEXTO_FECHAS.falta, 'error'); return; }
    if (a && b && b < a) { avisar(TEXTO_FECHAS.orden, 'error'); return; }
    hacer('item.fechas', { id: it.id, inicio: a || null, fin: b || null, tentativo: tentativa.checked }, (r) => [TEXTO_FECHAS.guardadas, ...(r.avisos ?? []).map(frase)].join(' '));
  };
  const avisos = it.avisos_fechas ?? [];
  return seccion(TEXTO_FECHAS.titulo,
    h('p', { class: 'chico', estilo: { margin: '0' } }, m ? TEXTO_FECHAS.manual : plan?.inicio ? TEXTO_FECHAS.auto : TEXTO_FECHAS.sin_fecha),
    auto?.inicio ? h('p', { class: 'tenue chico', estilo: { margin: '0' } }, `${TEXTO_FECHAS.calculo}: ${corta(auto.inicio)} → ${corta(auto.fin)}.`) : null,
    h('div', { class: 'rejilla-campos' }, campo(TEXTO_FECHAS.inicio, inicio), campo(TEXTO_FECHAS.fin, fin)),
    h('label', { class: 'casilla' }, tentativa, h('span', {}, TEXTO_FECHAS.tentativa, h('small', { class: 'tenue' }, ` · ${TEXTO_FECHAS.ayuda_tentativa}`))),
    h('p', { class: 'tenue chico', estilo: { margin: '0' } }, TEXTO_FECHAS.ayuda),
    ...avisos.map((a) => h('p', { class: 'aviso-pieza ambar chico', estilo: { margin: '0' } }, icono('i-aviso'), ` ${frase(a)}`)),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton primario', dataset: { foco: 'guardar-fechas' }, onclick: guardar }, TEXTO_FECHAS.guardar),
      m ? h('button', { type: 'button', class: 'boton fantasma', dataset: { foco: 'borrar-fechas' }, onclick: () => hacer('item.fechas', { id: it.id, borrar: true }, TEXTO_FECHAS.borradas) }, TEXTO_FECHAS.borrar) : null));
}

function panelEtapas(it, t, ctx, hacer) {
  if (!it.etapas?.length) {
    const pl = seleccion(t.plantillas.map((p) => [p.id, `${p.nombre} (${p.etapas} etapas)`]), t.plantillas[0]?.id);
    const web = h('input', { type: 'checkbox' });
    return seccion('Etapas', h('p', { class: 'tenue' }, 'Este ítem no tiene etapas, así que no se planifica.'),
      h('div', { class: 'rejilla-campos' }, campo('Plantilla', pl)),
      h('label', { class: 'casilla' }, web, h('span', {}, 'Depende de la web')),
      h('div', {}, h('button', { type: 'button', class: 'boton', onclick: () => hacer('item.plantilla', { id: it.id, plantilla: pl.value, depende_web: web.checked }, 'Etapas agregadas (con tiempo estimado).') }, 'Agregar etapas')));
  }
  const corriendo = new Set(t.tiempos.en_curso.filter((x) => x.item === it.id).map((x) => x.etapa));
  const medidas = t.tiempos.diferencias.medidas ?? {};
  const primera = it.etapas.find((e) => e.estado !== 'hecha' && e.estado !== 'omitida');
  const filas = it.etapas.map((e) => {
    const p = it.etapas_plan.find((x) => x.etapa === e.id);
    const hd = h('input', { type: 'number', min: 0, max: 100, step: 0.25, value: e.horas_usuario, 'aria-label': `Horas ${nombres().de} en ${e.nombre}`, class: 'corto' });
    const hm = h('input', { type: 'number', min: 0, max: 100, step: 0.25, value: e.horas_maquina, 'aria-label': `Horas de máquina en ${e.nombre}`, class: 'corto' });
    const real = h('input', { type: 'number', min: 0, max: 100, step: 0.25, value: typeof e.tiempo_real_h === 'number' ? e.tiempo_real_h : '', placeholder: 'Vacío', 'aria-label': `Tiempo real (horas) en ${e.nombre}`, class: 'corto' });
    const est = seleccion(ESTADOS_ETAPA.map((x) => [x, ETIQUETA_ETAPA[x]]), e.estado, { 'aria-label': `Estado de ${e.nombre}` });
    const cambiarHoras = () => {
      const a = Number(hd.value), b = Number(hm.value);
      if (a !== e.horas_usuario || b !== e.horas_maquina) hacer('etapa.actualizar', { id: it.id, etapa: e.id, campos: { horas_usuario: a, horas_maquina: b } }, 'Horas guardadas.');
    };
    hd.addEventListener('change', cambiarHoras);
    hm.addEventListener('change', cambiarHoras);
    real.addEventListener('change', () => hacer('etapa.actualizar', { id: it.id, etapa: e.id, campos: { tiempo_real_h: real.value === '' ? null : Number(real.value) } }, real.value === '' ? 'Tiempo real borrado.' : 'Tiempo real guardado.'));
    est.addEventListener('change', () => hacer('etapa.actualizar', { id: it.id, etapa: e.id, campos: { estado: est.value } }, `${e.nombre}: ${ETIQUETA_ETAPA[est.value]}.`));
    const medido = medidas[`${it.id}/${e.id}`];
    return h('tr', { dataset: { actual: e.id === it.etapa_actual } },
      h('td', {}, h('strong', {}, e.nombre), e.nota ? h('div', { class: 'tenue chico' }, e.nota) : null, e.opcional ? h('div', { class: 'tenue chico' }, 'Opcional: márcala «Sin empezar» si la quieres.') : null),
      h('td', {}, ETIQUETA_RESPONSABLE[e.responsable] ?? e.responsable),
      h('td', {}, hd, e.supuesto ? h('div', {}, estimado()) : null),
      h('td', {}, hm),
      h('td', {}, est),
      h('td', { class: 'chico' }, p ? `${corta(p.inicio)}${p.fin !== p.inicio ? ` → ${corta(p.fin)}` : ''}` : e.fin_real ? `Hecha el ${corta(e.fin_real)}` : '—',
        e.no_antes_de ? h('div', { class: 'ambar' }, `No antes del ${corta(e.no_antes_de)}`) : null,
        e.fijada ? h('div', { class: 'ambar' }, `Fijada para el ${corta(e.fijada)}`) : null,
        // Ronda 9: «Quitar fijada» en cualquier etapa fijada (antes solo en la primera abierta).
        e.fijada && e.estado !== 'hecha' && e.estado !== 'omitida' ? h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: `quitar-fijada-${e.id}` }, 'aria-label': `Quitar fijada: ${e.nombre}`, onclick: () => hacer('plan.quitar_fijada', { item: it.id, etapa: e.id }, `${e.nombre}: ya no está fijada.`) }, 'Quitar fijada') : null),
      h('td', {}, real, medido ? h('div', { class: 'chico tenue' }, `Medido: ${horas(medido)} `, typeof e.tiempo_real_h === 'number' ? null : h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => hacer('etapa.actualizar', { id: it.id, etapa: e.id, campos: { tiempo_real_h: medido } }, 'Tiempo real guardado.') }, 'Usar lo medido')) : null),
      h('td', {}, h('div', { class: 'fila', estilo: { gap: 'var(--e-1)' } },
        corriendo.has(e.id)
          ? h('button', { type: 'button', class: 'boton chico', dataset: { foco: `term-${e.id}` }, onclick: () => hacer('etapa.terminar', { id: it.id, etapa: e.id, marcar_hecha: true }, (r) => `Terminé: ${r.minutos} min. Escríbelo como tiempo real si te cuadra.`) }, icono('i-stop'), 'Terminé')
          : h('button', { type: 'button', class: 'boton chico', dataset: { foco: `emp-${e.id}` }, disabled: e.estado === 'hecha' || e.estado === 'omitida', onclick: () => hacer('etapa.empezar', { id: it.id, etapa: e.id }, `Empecé: ${e.nombre}.`) }, icono('i-play'), 'Empecé'),
        e.estado !== 'hecha' && e.estado !== 'omitida' ? h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => moverFecha(it, e, ctx) }, 'Mover fecha…') : null)));
  });
  return seccion('Etapas',
    h('p', { class: 'tenue chico' }, `Las horas ${nombres().de} gastan su capacidad; las de máquina son tiempo transcurrido. «Tiempo real» lo escribes tú; «Empecé / Terminé» lo mide y te lo propone. Nada de esto mueve otras fechas.`),
    primera && it.estado !== 'bloqueado' ? h('div', { class: 'fila' }, h('button', { type: 'button', class: 'boton', dataset: { foco: 'hacer-hoy' }, onclick: () => hacerHoy(it, ctx) }, icono('i-hoy'), 'Hacer hoy'), h('span', { class: 'tenue chico' }, `Pone hoy «${primera.nombre}» y te muestra qué se correría antes de aplicar.`)) : null,
    h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla tabla-etapas' },
      h('thead', {}, h('tr', {}, ...['Etapa', 'Responsable', `Horas ${nombres().de}`, 'Horas de máquina', 'Estado', 'Plan', 'Tiempo real (horas)', 'Acciones'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...filas))));
}

/** «Hacer hoy»: vista previa sin guardar; solo aplica si Usuario confirma. No confirma el plan. */
async function hacerHoy(it, ctx) {
  const r = await ctx.hacer('plan.hacer_hoy_vista', { item: it.id });
  if (!r) return;
  const pasa = r.horas_hoy.despues > r.tope;
  dialogo({
    titulo: `Hacer hoy «${r.nombre}» (${it.id})`,
    contenido: [
      h('p', {}, `Horas ${nombres().de} hoy: ${horas(r.horas_hoy.antes)} → ${horas(r.horas_hoy.despues)} (tope ${horas(r.tope)}).`),
      pasa ? h('p', { class: 'rojo' }, icono('i-alto'), ' Pasa del tope diario. Puedes aplicarlo igual, pero revisa la carga.') : null,
      r.cambios.length ? h('p', {}, `Se correrían ${r.cambios.length} etapa(s):`) : h('p', {}, 'No se correría ninguna otra etapa.'),
      r.cambios.length ? tablaCambios(r.cambios) : null,
      ...(r.avisos ?? []).map((a) => h('p', { class: 'ambar chico' }, a)),
      h('p', { class: 'tenue chico' }, 'Nada cambió todavía. Aplicar fija esta etapa para hoy, como cualquier fecha que fijas tú. No confirma el plan.'),
    ],
    acciones: [{ texto: 'Aplicar', clase: 'primario', alHacer: async () => (await ctx.hacer('plan.hacer_hoy_confirmar', { item: it.id, etapa: r.etapa }, (x) => `Fijada para hoy. ${x.cambios.length} etapa(s) se corrieron.`)) !== null }],
  });
}

/** Reprogramación en cascada: vista previa primero, cambio solo al confirmar. */
async function moverFecha(it, e, ctx) {
  const fecha = h('input', { type: 'date', min: ctx.t.hoy, value: e.no_antes_de ?? '' });
  const zona = h('div', { class: 'pila' }, h('p', { class: 'tenue' }, 'Elige la fecha y pulsa «Ver qué se mueve». Nada cambia hasta que confirmes.'));
  let vista = null;
  const ver = async () => {
    if (!fecha.value) { avisar('Elige una fecha.', 'error'); return; }
    const r = await ctx.hacer('plan.cascada_vista', { item: it.id, etapa: e.id, no_antes_de: fecha.value });
    if (!r) return;
    vista = fecha.value;
    rellenar(zona, r.cambios.length ? h('p', {}, `Se moverían ${r.cambios.length} etapa(s):`) : h('p', {}, 'No se movería nada más.'), r.cambios.length ? tablaCambios(r.cambios) : null, ...(r.avisos ?? []).map((a) => h('p', { class: 'ambar chico' }, a)));
  };
  dialogo({
    titulo: `Mover «${e.nombre}» (${it.id})`,
    contenido: [h('div', { class: 'rejilla-campos rejilla-accion' }, campo('No empezar antes de', fecha), h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '), h('button', { type: 'button', class: 'boton', onclick: ver }, 'Ver qué se mueve'), h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))), zona],
    acciones: [
      { texto: 'Confirmar el cambio', clase: 'primario', alHacer: async () => {
        if (!vista || vista !== fecha.value) { avisar('Primero mira la vista previa de esta fecha.', 'error'); return false; }
        const r = await ctx.hacer('plan.cascada_confirmar', { item: it.id, etapa: e.id, no_antes_de: fecha.value }, (x) => `Reprogramado: ${x.cambios.length} etapa(s) movidas.`);
        return r !== null;
      } },
      e.no_antes_de ? { texto: 'Quitar la restricción', alHacer: async () => (await ctx.hacer('plan.cascada_confirmar', { item: it.id, etapa: e.id, no_antes_de: null }, 'Restricción quitada.')) !== null } : null,
    ].filter(Boolean),
  });
}

function panelDependencias(it, t, hacer) {
  const opciones = [...t.fechas_fijas.map((f) => [f.id, `${f.id} · ${f.titulo}`]), ...t.items.filter((x) => x.id !== it.id && !it.depende_de.includes(x.id) && x.estado !== 'hecho').map((x) => [x.id, `${x.id} · ${x.titulo.slice(0, 60)}`])];
  const sel = seleccion(opciones, opciones[0]?.[0], { 'aria-label': 'Agregar dependencia' });
  return seccion('Depende de',
    it.depende_de.length ? h('ul', { class: 'lista-simple' }, ...it.depende_de.map((dep) => {
      const otro = t.items.find((x) => x.id === dep) ?? t.fechas_fijas.find((f) => f.id === dep);
      return h('li', { class: 'fila entre' }, h('span', {}, h('span', { class: 'id' }, dep), ` ${otro?.titulo ?? '(No existe)'}`, otro?.estado ? ` · ${ETIQUETA_ESTADO[otro.estado] ?? otro.estado}` : otro?.fecha ? ` · ${corta(otro.fecha)}` : ''),
        h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => hacer('item.dependencia', { id: it.id, dep, quitar: true }, `Quitada la dependencia de ${dep}.`) }, 'Quitar'));
    })) : h('p', { class: 'tenue' }, 'No depende de nada.'),
    h('div', { class: 'fila' }, sel, h('button', { type: 'button', class: 'boton chico', onclick: () => hacer('item.dependencia', { id: it.id, dep: sel.value }, `Ahora depende de ${sel.value}.`) }, 'Agregar dependencia')),
    h('p', { class: 'tenue chico' }, 'Si una dependencia crea un ciclo, se rechaza.'));
}

function panelPuntaje(it, hacer) {
  return seccion(`Puntaje: ${it.puntaje} de 100`,
    h('p', { class: 'tenue chico' }, 'Suma(peso × valor) / (3 × suma(pesos)) × 100. Puedes fijar un valor a mano.'),
    h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('thead', {}, h('tr', {}, ...['Criterio', 'Valor', 'Peso', 'Por qué', 'A mano'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...it.desglose.map((c) => {
        const sel = seleccion([['', 'Automático'], '0', '1', '2', '3'], it.puntaje_manual?.[c.id] !== undefined ? String(it.puntaje_manual[c.id]) : '', { 'aria-label': `Valor a mano de ${c.nombre}` });
        sel.addEventListener('change', () => {
          const pm = { ...(it.puntaje_manual ?? {}) };
          if (sel.value === '') delete pm[c.id]; else pm[c.id] = Number(sel.value);
          hacer('item.actualizar', { id: it.id, campos: { puntaje_manual: pm } }, 'Puntaje actualizado.');
        });
        return h('tr', {}, h('td', { title: c.ayuda }, c.nombre), h('td', { class: 'mono' }, `${c.valor}/3`), h('td', { class: 'mono' }, String(c.peso)), h('td', { class: 'chico' }, c.motivo), h('td', {}, sel));
      })))));
}

function panelBloqueo(it, hacer) {
  if (it.estado === 'bloqueado') {
    const nuevo = seleccion([['por hacer', 'Por hacer'], ['idea', 'Idea'], ['en curso', 'En curso']], 'por hacer', { 'aria-label': 'Estado al desbloquear' });
    return seccion('Bloqueo', it.bloqueo ? h('p', {}, it.bloqueo.motivo, ' ', etiqueta(ETIQUETA_BLOQUEO[it.bloqueo.tipo] ?? 'Sin tipo', 'falta'), h('span', { class: 'tenue chico' }, ` ${AYUDA_BLOQUEO[it.bloqueo.tipo] ?? ''}`)) : h('p', {}, 'Bloqueado sin motivo anotado.'),
      h('div', { class: 'fila' }, nuevo, h('button', { type: 'button', class: 'boton', onclick: () => hacer('item.desbloquear', { id: it.id, estado: nuevo.value }, 'Desbloqueado.') }, 'Desbloquear')));
  }
  const motivo = h('input', { type: 'text', maxlength: 300 });
  const grupo = `tipo-bloqueo-${it.id}`;
  const radios = ['dato', 'evento'].map((tp) => ({ tp, el: h('input', { type: 'radio', name: grupo, value: tp, required: true }) }));
  return h('details', { class: 'tarjeta' }, h('summary', { class: 'boton fantasma chico' }, 'Bloquear esta pieza…'),
    h('div', { class: 'pila mt' },
      h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Motivo', motivo)),
      h('fieldset', { class: 'pila', estilo: { border: '0', padding: '0', margin: '0' } }, h('legend', { class: 'chico segundo' }, 'Tipo de bloqueo (obligatorio)'),
        ...radios.map(({ tp, el }) => h('label', { class: 'casilla' }, el, h('span', {}, ETIQUETA_BLOQUEO[tp], h('small', { class: 'tenue' }, ` · ${AYUDA_BLOQUEO[tp]}`))))),
      h('div', {}, h('button', { type: 'button', class: 'boton', onclick: () => {
        const tipo = radios.find((r) => r.el.checked)?.tp;
        if (!tipo) { avisar('Elige el tipo de bloqueo.', 'error'); return; }
        hacer('item.bloquear', { id: it.id, motivo: motivo.value, tipo }, 'Bloqueado.');
      } }, 'Bloquear'))));
}

function panelPublicar(it, t, hacer) {
  const lista = t.lista_publicacion.filter((x) => x.id !== 'registrar');
  const marcadas = lista.filter((x) => it.lista?.[x.id]).length;
  const idv = h('input', { type: 'text', placeholder: 'Ej.: futbol-parte2-v1', maxlength: 100 });
  const version = h('input', { type: 'text', placeholder: 'v1', maxlength: 20 });
  const fecha = h('input', { type: 'text', placeholder: '2026-11-30T19:00-05:00', maxlength: 30, class: 'ancho-fecha' });
  const ruta = h('input', { type: 'text', placeholder: 'carpeta\\video-v1.mp4 (dentro de salida/)', maxlength: 300 });
  const enlace = h('input', { type: 'url', maxlength: 500 });
  const texto = h('textarea', { rows: 4, maxlength: 5000, placeholder: 'Pega aquí la descripción (o el publicacion.md con sus opciones)…' });
  const formato = seleccion(FORMATOS, it.formato ?? '');
  let fijado = false;
  let iaOk = Boolean(it.lista?.etiqueta_ia);
  // 30/11: si la pieza depende de un partido, se PROPONE como «Fecha límite de valor» el siguiente partido de las fechas
  // fijas posterior a la publicación. Nunca se guarda sola: solo si Usuario marca la casilla (puede cambiarla antes).
  const conSegundos = (x) => (/T\d{2}:\d{2}-05:00$/.test(x) ? x.replace(/T(\d{2}:\d{2})-05:00$/, 'T$1:00-05:00') : x);
  const limFecha = h('input', { type: 'text', maxlength: 30, class: 'ancho-fecha' });
  const limFuente = h('input', { type: 'text', maxlength: 300 });
  const zonaLimite = h('div', { class: 'pila', 'aria-live': 'polite' });
  let usarLimite = false;
  let propuestaVista;
  const proponer = () => {
    const r = proponerFechaLimite({ item: it, fechasFijas: t.fechas_fijas ?? [], fechaPublicacion: conSegundos(fecha.value.trim()) });
    const clave = r?.propuesta ? r.propuesta.fecha : r?.motivo ?? null;
    if (clave === propuestaVista) return; // misma propuesta: no se pisa lo que Usuario cambió
    propuestaVista = clave;
    usarLimite = false;
    if (!r?.propuesta) {
      rellenar(zonaLimite, r?.motivo === 'falta_fecha' ? h('p', { class: 'tenue chico' }, 'Esta pieza depende de un partido: con la fecha y hora de publicación se propone una fecha límite de valor.') : null);
      return;
    }
    limFecha.value = r.propuesta.fecha;
    limFuente.value = r.propuesta.fuente;
    rellenar(zonaLimite,
      h('p', { class: 'chico' }, `Fecha límite de valor propuesta: ${fechaHora(r.propuesta.fecha)}, el siguiente partido después de la publicación (${r.propuesta.titulo}).`),
      h('div', { class: 'rejilla-campos' }, campo('Fecha límite de valor', limFecha, 'AAAA-MM-DDTHH:MM-05:00'), campo('Fuente', limFuente, 'Obligatoria: de dónde sale esa fecha.')),
      casilla('Guardar esta fecha límite de valor con la publicación', { onchange: (e) => { usarLimite = e.target.checked; } }),
      h('p', { class: 'tenue chico' }, 'No se guarda sola: márcala para guardarla, o cámbiala antes. El límite para pagar publicidad es un día antes.'));
  };
  fecha.addEventListener('input', proponer);
  proponer();
  return seccion(`Lista de publicación (${marcadas}/${lista.length} casillas)`,
    it.requiere_resultado_real && !it.resultado_confirmado ? h('p', { class: 'ambar' }, 'Primero confirma el resultado real.') : null,
    h('div', { class: 'pila', estilo: { gap: '0' } }, ...lista.map((x) => casilla(x.texto, { checked: Boolean(it.lista?.[x.id]), nota: x.sin_verificar ? 'Sin verificar' : x.nota, onchange: (e) => hacer('publicacion.lista', { item: it.id, casilla: x.id, valor: e.target.checked }) }))),
    h('div', { class: 'pila sub-seccion' }, h('h4', {}, 'Revisor de reglas de la descripción'),
      h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Descripción', texto, 'Cada opción se revisa por separado («Opción 1», «Versión 2» o «---»).')),
      panelRevisor(texto, () => iaOk)),
    h('details', {}, h('summary', { class: 'boton fantasma chico' }, 'Registrar la publicación…'),
      h('div', { class: 'pila mt' },
        h('div', { class: 'rejilla-campos' }, campo('Id del video', idv), campo('Versión', version), campo('Fecha y hora (Lima)', fecha, 'AAAA-MM-DDTHH:MM-05:00'), campo('Formato', formato, ETIQUETA_FORMATO[it.formato] ? null : 'FALTA, dato de Usuario.')),
        zonaLimite,
        h('div', { class: 'rejilla-campos' }, campo('Archivo en salida/', ruta), campo('Enlace (opcional)', enlace)),
        casilla('Etiqueta de IA verificada', { checked: iaOk, onchange: (e) => { iaOk = e.target.checked; } }),
        casilla('Fijado en el perfil', { onchange: (e) => { fijado = e.target.checked; } }),
        h('p', { class: 'tenue chico' }, 'Se registra con el texto de «Descripción» de arriba.'),
        h('div', {}, h('button', { type: 'button', class: 'boton primario', onclick: () => hacer('publicacion.registrar', { item: it.id, id_video: idv.value, version: version.value, fecha: conSegundos(fecha.value), ruta: ruta.value, enlace: enlace.value, texto: texto.value, formato: formato.value || null, fijado, etiqueta_ia_verificada: iaOk, ...(usarLimite ? { fecha_limite_valor: { fecha: conSegundos(limFecha.value.trim()), fuente: limFuente.value.trim() } } : {}) }, (r) => `Registrada ${r.id}. ${r.aviso}`) }, 'Registrar publicación')))),
    porRegistrar(it, t, hacer));
}

/**
 * 1/12/2026: videos aprobados sin registro, con «No se publicará». Primero los del mismo contenido que una publicación
 * de esta pieza (su par ya está registrado desde aquí); si no hay ninguno, todos los que esperan registro.
 */
function porRegistrar(it, t, hacer) {
  const sin = t.publicaciones_sin_registro ?? [];
  if (!sin.length) return null;
  const deEsta = new Set(t.publicaciones.filter((p) => p.item === it.id).map((p) => p.id_video));
  const propios = sin.filter((s) => (s.pares ?? []).some((x) => deEsta.has(x)));
  const lista = propios.length ? propios : sin;
  return h('div', { class: 'pila sub-seccion' }, h('h4', {}, propios.length ? 'Videos de esta pieza sin registro' : 'Videos aprobados sin registro'),
    h('p', { class: 'tenue chico' }, 'Si decidiste no publicar uno, márcalo: deja de avisar. Se deshace en Publicaciones con «Volver a esperar su publicación».'),
    h('ul', { class: 'lista-simple chico' }, ...lista.map((s) => h('li', { class: 'fila entre' },
      h('span', {}, h('strong', { class: 'mono' }, s.id_video), s.motivos.length ? h('span', { class: 'tenue' }, ` · ${s.motivos.join(' ')}`) : null),
      botonNoSePublicara(s.id_video, { hacer })))));
}

function panelSenales(it, t, hacer) {
  const vinc = (it.senales ?? []).map((sid) => t.senales.find((x) => x.id === sid)).filter(Boolean);
  const disponibles = t.senales.filter((x) => x.puede_priorizar && !(it.senales ?? []).includes(x.id));
  const sel = seleccion(disponibles.map((x) => [x.id, `${x.tema} (${x.fuente})`]), disponibles[0]?.id, { 'aria-label': 'Señal para vincular' });
  return h('details', { class: 'tarjeta' }, h('summary', { class: 'boton fantasma chico' }, `Señales de tendencia (${vinc.length})`),
    h('div', { class: 'pila mt' },
      vinc.length ? h('ul', { class: 'lista-simple' }, ...vinc.map((x) => h('li', { class: 'fila entre' }, h('span', {}, `${x.tema} · ${x.vigente ? (x.viral ? 'Viral, vigente' : 'Vigente') : 'Caducada'}`), h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => hacer('senal.vincular', { id: it.id, senal: x.id, quitar: true }, 'Señal quitada.') }, 'Quitar')))) : h('p', { class: 'tenue' }, 'Sin señales vinculadas.'),
      disponibles.length ? h('div', { class: 'fila' }, sel, h('button', { type: 'button', class: 'boton chico', onclick: () => hacer('senal.vincular', { id: it.id, senal: sel.value }, 'Señal vinculada.') }, 'Vincular')) : h('p', { class: 'tenue chico' }, 'Solo se vinculan señales vigentes que pasan el filtro (datos verificables, sin apuestas, tema sensible revisado).')));
}

/** Ronda 9: descartar borra la pieza para siempre (con confirmación). Ya no hay «Revivir». */
function panelDescartar(it, ctx) {
  const confirmar = () => dialogo({
    titulo: `Descartar ${it.id}`,
    contenido: [h('p', {}, it.titulo), h('p', { class: 'rojo' }, icono('i-alto'), ' Se borra para siempre. No se puede revivir.'),
      it.origen?.startsWith('backlog:') ? h('p', { class: 'tenue chico' }, 'Viene del backlog de laboratorio: su código queda anotado para que la importación no la vuelva a traer.') : null],
    acciones: [{ texto: 'Borrar para siempre', clase: 'peligro', alHacer: async () => (await ctx.hacer('item.descartar', { id: it.id, confirmado: true }, `${it.id} borrada.`)) !== null }],
  });
  return h('details', { class: 'tarjeta' }, h('summary', { class: 'boton fantasma chico' }, 'Descartar…'),
    h('div', { class: 'pila mt' }, h('p', { class: 'tenue chico' }, 'Descartar borra la pieza para siempre.'),
      h('div', {}, h('button', { type: 'button', class: 'boton peligro', onclick: confirmar }, 'Descartar'))));
}
