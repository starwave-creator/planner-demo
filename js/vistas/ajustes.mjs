// Ajustes: capacidad, tiempos estimados, pesos, grafo, publicidad, fechas fijas, rutas, fechas tentativas y MCP.
import { h, s, icono, campo, avisar, casilla, dialogo, rellenar, etiqueta } from '../dom.mjs';
import { corta, fechaHora, rango } from '../fechas.mjs';
import { trazoForma } from '../formas.mjs';
import { cabecera } from './comun.mjs';
import { nombres, modoEjemplo, TEXTO_EJEMPLO } from '../textos.mjs';

// Lunes a domingo (0 = domingo en los datos).
const DIAS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado'], [0, 'Domingo']];
const numero = (v, attrs = {}) => h('input', { type: 'number', value: v, step: 'any', ...attrs });
export const HORAS_DIA = { min: 4, max: 10 };

/** Mismo mensaje que la API. null = válido. */
export function validarHorasDia(v) {
  if (!(typeof v === 'number' && Number.isFinite(v))) return 'Escribe un número de horas.';
  if (v < HORAS_DIA.min) return `El mínimo es ${HORAS_DIA.min} horas.`;
  if (v > HORAS_DIA.max) return `El máximo es ${HORAS_DIA.max} horas.`;
  return null;
}
/** Un día con otra capacidad: de 0 a 10. */
export function validarHorasDiaEspecial(v) {
  if (!(typeof v === 'number' && Number.isFinite(v))) return 'Escribe un número de horas.';
  if (v < 0) return 'El mínimo es 0 horas.';
  if (v > HORAS_DIA.max) return `El máximo es ${HORAS_DIA.max} horas.`;
  return null;
}
const marcar = (input, error) => { input.setCustomValidity?.(error ?? ''); if (error) { avisar(error, 'error'); input.focus?.(); } return !error; };

export function vistaAjustes(t, ctx) {
  const s = t.supuestos;
  const c = s.capacidad;
  const plan = numero(c.horas_dia_plan, { min: HORAS_DIA.min, max: HORAS_DIA.max, step: 0.5 });
  const max = numero(c.horas_dia_max, { min: HORAS_DIA.min, max: 24, step: 0.5 });
  const tope = numero(c.tope_semanal, { min: 0, max: 168 });
  const base = numero(c.base_semanal, { min: 0, max: 168 });
  const maq = numero(c.horas_maquina_dia, { min: 0.5, max: 24 });
  const dias = DIAS.map(([i, nombre]) => ({ i, nombre, el: h('input', { type: 'checkbox', checked: c.dias_trabajo.includes(i) }) }));
  const videos = numero(s.videos.objetivo_semana, { min: 0, max: 21 });
  const enCurso = numero(s.piezas_en_curso_max, { min: 1, max: 20 });
  const tras = numero(s.dias_tras_evento, { min: 0, max: 7 });
  const resp = numero(s.respaldo.aviso_dias, { min: 1, max: 90 });
  const guardarCap = () => {
    if (!marcar(plan, validarHorasDia(Number(plan.value === '' ? NaN : plan.value)))) return;
    ctx.hacer('supuestos.actualizar', {
      capacidad: { horas_dia_plan: Number(plan.value), horas_dia_max: Number(max.value), tope_semanal: Number(tope.value), base_semanal: Number(base.value), horas_maquina_dia: Number(maq.value), dias_trabajo: dias.filter((x) => x.el.checked).map((x) => x.i) },
      videos: { objetivo_semana: Number(videos.value) }, piezas_en_curso_max: Number(enCurso.value), dias_tras_evento: Number(tras.value), respaldo: { aviso_dias: Number(resp.value) },
    }, 'Ajustes guardados. El plan se recalculó.');
  };
  plan.addEventListener('input', () => plan.setCustomValidity?.(validarHorasDia(Number(plan.value === '' ? NaN : plan.value)) ?? ''));

  const fechaEsp = h('input', { type: 'date', min: t.hoy });
  const horasEsp = numero('', { min: 0, max: HORAS_DIA.max, step: 0.5 });
  const guardarDia = () => {
    if (!fechaEsp.value) { avisar('Elige la fecha.', 'error'); return; }
    const v = horasEsp.value === '' ? null : Number(horasEsp.value);
    if (v !== null && !marcar(horasEsp, validarHorasDiaEspecial(v))) return;
    ctx.hacer('supuestos.actualizar', { capacidad: { capacidad_fecha: { fecha: fechaEsp.value, horas: v } } }, 'Día guardado.');
  };

  const pesos = Object.fromEntries(t.criterios.map((k) => [k.id, numero(s.pesos[k.id] ?? 1, { min: 0, max: 10 })]));
  const rutas = Object.fromEntries([['backlog', 'Backlog de laboratorio'], ['metricas', 'Métricas de video'], ['contenidos', 'Contenidos de video'], ['salida', 'Salida de video']].map(([k, n]) => [k, { n, el: h('input', { type: 'text', value: t.rutas?.[k] ?? '', maxlength: 400 }) }]));
  const fTitulo = h('input', { type: 'text', maxlength: 200 });
  const fFecha = h('input', { type: 'date' });
  const fHora = h('input', { type: 'time' });
  const fFuente = h('input', { type: 'text', maxlength: 300 });
  const sc = t.sin_corregir;

  return h('div', { class: 'pila', estilo: { gap: 'var(--e-4)' } },
    cabecera('Ajustes', 'Capacidad, tiempos estimados, pesos, rutas y fechas fijas. Lo que estimó Asistente dice «Tiempo estimado» o «Valor estimado» hasta que lo corrijas.'),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'est-t' },
      h('h2', { id: 'est-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Estimados sin corregir'),
      h('p', { class: 'grande-texto' }, `${sc.etapas} tiempos estimados sin corregir`),
      h('p', { class: 'tenue chico' }, 'Horas por etapa que puso Asistente. Cuando editas una en la pieza, deja de contar.'),
      sc.valores.length ? h('p', { class: 'chico' }, `${sc.valores.length} valores estimados sin corregir: ${sc.valores.join(', ')}.`) : null),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'cap-t' },
      h('h2', { id: 'cap-t', estilo: { 'font-size': 'var(--t-l)' } }, `Capacidad (solo horas ${nombres().de})`),
      h('div', { class: 'rejilla-campos' },
        campo('Horas por día', plan, `De ${HORAS_DIA.min} a ${HORAS_DIA.max}.${c.horas_dia_plan_supuesto ? ' Valor estimado.' : ''}`), campo('Máximo diario (tope)', max, 'Nunca se planifica por encima.'),
        campo('Base semanal', base), campo('Tope semanal', tope), campo('Horas de máquina por día', maq, `Tiempo transcurrido, no capacidad.${c.horas_maquina_dia_supuesto ? ' Valor estimado.' : ''}`)),
      h('fieldset', { class: 'dias-trabajo' }, h('legend', { class: 'chico segundo' }, `Días de trabajo${c.dias_trabajo_supuesto ? ' (valor estimado)' : ''}`), ...dias.map((x) => h('label', { class: 'casilla casilla-dia' }, x.el, h('span', {}, x.nombre)))),
      h('div', { class: 'rejilla-campos' }, campo('Videos por semana (objetivo)', videos), campo('Piezas en curso (máximo)', enCurso), campo('Días tras un partido para empezar', tras, s.dias_tras_evento_supuesto ? 'Valor estimado: 1 día.' : null), campo('Aviso de respaldo (días)', resp, s.respaldo.aviso_dias_supuesto ? 'Valor estimado.' : null)),
      h('div', {}, h('button', { type: 'button', class: 'boton primario', dataset: { foco: 'guardar-cap' }, onclick: guardarCap }, 'Guardar capacidad')),
      h('hr'),
      h('h3', {}, 'Un día con otra capacidad'),
      h('div', { class: 'rejilla-campos rejilla-accion' }, campo('Fecha', fechaEsp), campo('Horas', horasEsp, 'De 0 a 10 (para días excepcionales).'),
        h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '), h('button', { type: 'button', class: 'boton', onclick: guardarDia }, 'Guardar día'), h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))),
      Object.keys(c.capacidad_por_fecha).length ? h('ul', { class: 'lista-simple' }, ...Object.entries(c.capacidad_por_fecha).map(([f, hh]) => h('li', { class: 'fila entre' }, `${corta(f)}: ${hh} h`, h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('supuestos.actualizar', { capacidad: { capacidad_fecha: { fecha: f, horas: null } } }, 'Quitado.') }, 'Quitar')))) : null),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'pesos-t' },
      h('h2', { id: 'pesos-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Pesos del puntaje'),
      h('div', { class: 'rejilla-campos' }, ...t.criterios.map((k) => campo(k.nombre, pesos[k.id], k.ayuda))),
      h('div', {}, h('button', { type: 'button', class: 'boton', onclick: () => ctx.hacer('supuestos.actualizar', { pesos: Object.fromEntries(Object.entries(pesos).map(([k, el]) => [k, Number(el.value)])) }, 'Pesos guardados.') }, 'Guardar pesos'))),
    grafoYPublicidad(t, ctx),
    seccionPilares(t, ctx),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'fijas-t2' },
      h('h2', { id: 'fijas-t2', estilo: { 'font-size': 'var(--t-l)' } }, 'Fechas fijas'),
      h('ul', { class: 'lista-simple' }, ...t.fechas_fijas.map((f) => h('li', {}, h('strong', { class: 'rojo' }, `${corta(f.fecha)} ${f.hora ?? ''}`), ` ${f.titulo}`, h('div', { class: 'tenue chico' }, `Fuente: ${f.fuente}`)))),
      h('div', { class: 'rejilla-campos' }, campo('Título', fTitulo), campo('Fecha', fFecha), campo('Hora (opcional)', fHora), campo('Fuente (obligatoria)', fFuente)),
      h('div', {}, h('button', { type: 'button', class: 'boton', onclick: () => ctx.hacer('fecha_fija.crear', { titulo: fTitulo.value, fecha: fFecha.value, hora: fHora.value || null, fuente: fFuente.value }, (r) => `Fecha fija ${r.id} creada.`) }, 'Agregar fecha fija'))),
    tentativas(t, ctx),
    // Ronda 8: en el modo de ejemplo no hay rutas ni lectura de otros proyectos.
    modoEjemplo() ? h('section', { class: 'tarjeta pila', 'aria-labelledby': 'rutas-t' },
      h('h2', { id: 'rutas-t', estilo: { 'font-size': 'var(--t-l)' } }, TEXTO_EJEMPLO.rutas_titulo),
      h('p', { class: 'tenue' }, TEXTO_EJEMPLO.sin_otros)) : h('section', { class: 'tarjeta pila', 'aria-labelledby': 'rutas-t' },
      h('h2', { id: 'rutas-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Rutas de solo lectura'),
      h('div', { class: 'rejilla-campos rejilla-ancha' }, ...Object.entries(rutas).map(([k, r]) => campo(r.n, r.el, null, { columna: k }))),
      h('div', { class: 'fila' },
        h('button', { type: 'button', class: 'boton', onclick: () => ctx.hacer('rutas.actualizar', Object.fromEntries(Object.entries(rutas).map(([k, r]) => [k, r.el.value])), 'Rutas guardadas.') }, 'Guardar rutas'),
        h('button', { type: 'button', class: 'boton primario', onclick: () => ctx.post('/api/importar', {}, (r) => `Importado. ${r.avisos.length} aviso(s).`) }, icono('i-actualizar'), 'Volver a leer los otros proyectos'))),
    panelMcp(t, ctx),
    modoEjemplo() ? null : importacion(t));
}

function grafoYPublicidad(t, ctx) {
  const s = t.supuestos;
  const aviso = numero(s.grafo?.aviso_ideas_sugeridas ?? 4, { min: 0, max: 50, step: 1 });
  const p = s.publicidad ?? { umbrales: {} };
  const minVistas = numero(p.min_vistas ?? 200, { min: 0, step: 1 });
  const nombres = { retencion: 'Retención (0 a 1)', visto_completo: 'Visto completo (%)', seguidores_1000: 'Seguidores por 1000 vistas', compartidos_1000: 'Compartidos por 1000 vistas', guardados_1000: 'Guardados por 1000 vistas' };
  const umbrales = Object.fromEntries(Object.entries(p.umbrales ?? {}).map(([k, u]) => [k, h('input', { type: 'text', value: u.join(' / '), maxlength: 40 })]));
  const guardar = () => {
    const u = {};
    for (const [k, el] of Object.entries(umbrales)) {
      const xs = el.value.split('/').map((x) => Number(x.trim().replace(',', '.')));
      if (xs.length !== 3 || xs.some((x) => !Number.isFinite(x))) { avisar(`${nombres[k]}: escribe tres números separados por «/».`, 'error'); return; }
      u[k] = xs;
    }
    ctx.hacer('supuestos.actualizar', { grafo: { aviso_ideas_sugeridas: Number(aviso.value) }, publicidad: { min_vistas: Number(minVistas.value), umbrales: u } }, 'Guardado.');
  };
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'gp-t' },
    h('h2', { id: 'gp-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Grafo y publicidad'),
    h('div', { class: 'rejilla-campos' },
      campo('Avisar cuando queden estas ideas propuestas', aviso, 'Aviso «Quedan N ideas propuestas».'),
      campo('Mínimo de vistas para recomendar', minVistas, p.min_vistas_supuesto ? 'Valor estimado.' : 'Por debajo: «Pocas vistas».')),
    h('p', { class: 'chico segundo' }, `Umbrales de los candidatos a publicidad (de 0 a 3 puntos por criterio)${p.umbrales_supuesto ? '. Valores estimados por Asistente: corrígelos con tus datos.' : '.'}`),
    h('div', { class: 'rejilla-campos' }, ...Object.entries(umbrales).map(([k, el]) => campo(nombres[k] ?? k, el, 'Tres números crecientes: 1, 2 y 3 puntos.'))),
    h('div', {}, h('button', { type: 'button', class: 'boton', onclick: guardar }, 'Guardar grafo y publicidad')));
}

// Paleta cerrada (la misma de nucleo/pilares.mjs; colores comprobados por npm run contraste) y formas.
export const PALETA = [['lima', 'Lima'], ['cobre', 'Cobre'], ['rosa', 'Rosa pálido'], ['celeste', 'Celeste'], ['crema', 'Crema'], ['violeta', 'Violeta'], ['pino', 'Verde pino'], ['salmon', 'Salmón']];
const NOMBRE_FORMA = { circulo: 'Círculo', cuadrado: 'Cuadrado', triangulo: 'Triángulo', rombo: 'Rombo', hexagono: 'Hexágono', cruz: 'Cruz', estrella: 'Estrella de 4 puntas', pentagono: 'Pentágono' };
export const MAX_PILARES = 8;
const normal = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Mismo mensaje que la API. null = válido. */
export function errorNombrePilar(pilares, nombre, excepto = null) {
  const n = normal(nombre);
  if (!n) return 'Escribe el nombre del pilar.';
  if (String(nombre).trim().length > 40) return 'El nombre pasa de 40 caracteres.';
  if (n === 'sin pilar') return '«Sin pilar» es un nombre reservado.';
  if (pilares.some((p) => p.id !== excepto && normal(p.nombre) === n)) return 'Ya hay un pilar con ese nombre.';
  return null;
}

function muestraPilar(p) {
  const el = s('svg', { viewBox: '0 0 20 20', class: `pilar-muestra pilar-${p.color}`, 'aria-hidden': 'true' });
  const f = trazoForma(p.forma, 10, 10, 6.5);
  el.append(s(f.etiqueta, { ...f.atributos, class: `forma ${f.atributos.class ?? ''}`.trim() }));
  return el;
}

/** Ajustes → Pilares: nombre, color (paleta cerrada), «Cuenta para la marca»; agregar (máx. 8), borrar y mover conceptos. */
export function seccionPilares(t, ctx) {
  const pilares = t.grafo?.pilares ?? [];
  const lleno = pilares.length >= MAX_PILARES;
  const fila = (p) => {
    const nombre = h('input', { type: 'text', value: p.nombre, maxlength: 40, 'aria-label': `Nombre del pilar ${p.nombre}` });
    const color = h('select', { 'aria-label': `Color del pilar ${p.nombre}` }, ...PALETA.map(([v, txt]) => h('option', { value: v, selected: v === p.color }, txt)));
    const marca = h('input', { type: 'checkbox', checked: Boolean(p.cuentaParaMarca) });
    const guardar = () => {
      const e = errorNombrePilar(pilares, nombre.value, p.id);
      if (e) { avisar(e, 'error'); nombre.focus(); return; }
      ctx.hacer('pilar.editar', { id: p.id, nombre: nombre.value, color: color.value, cuentaParaMarca: marca.checked }, `Pilar «${nombre.value.trim()}» guardado.`);
    };
    const otros = pilares.filter((x) => x.id !== p.id);
    const destino = h('select', { 'aria-label': `Mover los conceptos de ${p.nombre} a` }, ...otros.map((x) => h('option', { value: x.id }, x.nombre)));
    const borrar = () => dialogo({ titulo: `Borrar el pilar «${p.nombre}»`, contenido: [h('p', {}, 'No tiene conceptos. Se quita de la lista y del grafo.')],
      acciones: [{ texto: 'Borrar', clase: 'peligro', alHacer: async () => (await ctx.hacer('pilar.borrar', { id: p.id }, `Pilar «${p.nombre}» borrado.`)) !== null }] });
    // «Borrar» es siempre un botón con borde; si el pilar tiene conceptos o piezas, queda apagado con su motivo al lado.
    const piezas = p.piezas ?? 0;
    const motivo = p.conceptos && piezas ? 'Para borrarlo, primero mueve sus conceptos a otro pilar y cambia el pilar de sus piezas.'
      : p.conceptos ? 'Para borrarlo, primero mueve sus conceptos a otro pilar.'
        : piezas ? `Para borrarlo, primero cambia el pilar de ${piezas === 1 ? 'su pieza' : `sus ${piezas} piezas`}.` : null;
    return h('li', { class: `pilar-fila pilar-${p.color}` },
      muestraPilar(p),
      h('div', { class: 'pilar-cuerpo' },
        h('p', { class: 'chico pilar-titulo' }, h('strong', {}, p.nombre), ` · ${p.conceptos} ${p.conceptos === 1 ? 'concepto' : 'conceptos'}${piezas ? ` · ${piezas} ${piezas === 1 ? 'pieza' : 'piezas'}` : ''} · Forma: ${NOMBRE_FORMA[p.forma] ?? p.forma} · Color: `, h('span', { class: 'pilar-color-nombre' }, PALETA.find(([v]) => v === p.color)?.[1] ?? p.color)),
        h('div', { class: 'rejilla-campos rejilla-accion' }, campo('Nombre', nombre), campo('Color', color),
          h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '), h('label', { class: 'casilla' }, marca, h('span', {}, 'Cuenta para la marca')), h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))),
        h('div', { class: 'fila pilar-acciones' },
          h('button', { type: 'button', class: 'boton chico', onclick: guardar }, 'Guardar'),
          motivo
            ? h('button', { type: 'button', class: 'boton chico contorno', disabled: true, 'aria-describedby': `borrar-${p.id}` }, 'Borrar')
            : h('button', { type: 'button', class: 'boton chico contorno', onclick: borrar }, 'Borrar'),
          motivo ? h('span', { class: 'chico pilar-motivo', id: `borrar-${p.id}` }, motivo) : null),
        p.conceptos && otros.length ? h('div', { class: 'rejilla-campos rejilla-accion' }, campo('Mover conceptos a…', destino),
          h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '),
            h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.hacer('pilar.mover_conceptos', { desde: p.id, hacia: destino.value }, (r) => `${r.movidos} concepto(s) movidos.`) }, 'Mover'),
            h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))) : null));
  };
  const nNombre = h('input', { type: 'text', maxlength: 40, disabled: lleno });
  const usados = new Set(pilares.map((p) => p.color));
  const libre = PALETA.find(([v]) => !usados.has(v))?.[0] ?? PALETA[0][0];
  const nColor = h('select', { disabled: lleno }, ...PALETA.map(([v, txt]) => h('option', { value: v, selected: v === libre }, `${txt}${usados.has(v) ? ' (ya en uso)' : ''}`)));
  const nMarca = h('input', { type: 'checkbox', checked: true, disabled: lleno });
  const agregar = () => {
    const e = errorNombrePilar(pilares, nNombre.value);
    if (e) { avisar(e, 'error'); nNombre.focus(); return; }
    ctx.hacer('pilar.agregar', { nombre: nNombre.value, color: nColor.value, cuentaParaMarca: nMarca.checked }, `Pilar «${nNombre.value.trim()}» agregado: ya tiene su grupo en el grafo.`);
  };
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'pilares-t' },
    h('h2', { id: 'pilares-t', estilo: { 'font-size': 'var(--t-l)' } }, `Pilares (${pilares.length} de ${MAX_PILARES})`),
    h('p', { class: 'tenue chico' }, 'Cada pilar es un grupo de color en el grafo. «Cuenta para la marca» da 3 puntos en «Encaje con la marca» a las piezas y cruces de ese pilar; si no, 1. La forma se asigna sola.'),
    h('ul', { class: 'pilares-lista' }, ...pilares.map(fila)),
    h('h3', { class: 'chico' }, 'Agregar pilar'),
    h('div', { class: 'rejilla-campos rejilla-accion' }, campo('Nombre', nNombre), campo('Color', nColor, 'Paleta de 8 colores con contraste comprobado.'),
      h('div', { class: 'campo campo-boton' }, h('span', { class: 'campo-etiqueta', 'aria-hidden': 'true' }, ' '), h('label', { class: 'casilla' }, nMarca, h('span', {}, 'Cuenta para la marca')), h('small', { class: 'campo-ayuda', 'aria-hidden': 'true' }, ''))),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton', disabled: lleno, 'aria-describedby': lleno ? 'pilares-tope' : null, onclick: agregar }, icono('i-mas'), 'Agregar pilar'),
      lleno ? h('span', { class: 'tenue chico', id: 'pilares-tope' }, `Ya hay ${MAX_PILARES} pilares, que es el máximo. Borra uno para agregar otro.`) : null));
}

function tentativas(t, ctx) {
  const archivo = h('input', { type: 'file', accept: '.csv,text/csv,text/plain' });
  const texto = h('textarea', { rows: 4, placeholder: 'codigo;titulo;carril;prioridad;puntaje;tiempo_estimado_h;inicio_tentativo;fin_tentativo;depende_de;nota', 'aria-label': 'Texto del CSV de fechas tentativas' });
  const salida = h('div', { class: 'pila', 'aria-live': 'polite' });
  let vista = null;
  let nombreArchivo = '';
  archivo.addEventListener('change', async () => {
    const f = archivo.files?.[0];
    if (!f) return;
    nombreArchivo = f.name;
    texto.value = await f.text();
    vista = null;
  });
  const ver = async () => {
    const r = await ctx.hacer('tentativas.vista', { texto: texto.value });
    if (!r) return;
    vista = texto.value;
    const fila = (x, extra) => h('tr', {}, h('td', { class: 'mono' }, String(x.linea)), h('td', { class: 'mono' }, x.codigo), h('td', {}, x.titulo ?? ''), h('td', {}, x.inicio ? rango(x.inicio, x.fin) : '—'), h('td', { class: 'chico' }, extra));
    const tabla = (titulo, filas) => h('div', { class: 'pila' }, h('h3', { class: 'chico' }, titulo), filas.length ? h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' }, h('thead', {}, h('tr', {}, ...['Línea', 'Código', 'Título', 'Fechas', 'Notas'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, ...filas))) : h('p', { class: 'tenue chico' }, 'Ninguna.'));
    rellenar(salida,
      r.errores.length ? h('ul', { class: 'rojo' }, ...r.errores.map((e) => h('li', {}, e))) : null,
      h('p', { class: 'chico' }, `Separador: «${r.separador}». Nuevas: ${r.nuevas.length} · Cambian: ${r.cambian.length} · Iguales: ${r.iguales.length} · Con error: ${r.con_error.length}.`),
      tabla('Filas nuevas', r.nuevas.map((x) => fila(x, x.avisos.join(' ')))),
      tabla('Filas que cambian', r.cambian.map((x) => fila(x, `Antes: ${rango(x.antes.inicio, x.antes.fin)}. ${x.avisos.join(' ')}`))),
      tabla('Filas con error', r.con_error.map((x) => fila(x, x.motivos.join(' ')))),
      h('p', { class: 'tenue chico' }, 'Nada se guardó todavía. Una fila con error no bloquea las demás.'));
  };
  const guardar = async () => {
    if (vista === null || vista !== texto.value) { avisar('Primero mira la vista previa de este texto.', 'error'); return; }
    await ctx.hacer('tentativas.guardar', { texto: texto.value, archivo: nombreArchivo }, (r) => `Guardadas ${r.guardadas} fechas tentativas (${r.con_error} filas con error no entraron).`);
  };
  const quitar = () => dialogo({ titulo: 'Quitar todas las fechas tentativas', contenido: [h('p', {}, `Se borran las ${t.tentativas.total} fechas tentativas guardadas. El plan no cambia.`)],
    acciones: [{ texto: 'Quitar todas', clase: 'peligro', alHacer: async () => (await ctx.hacer('tentativas.quitar', {}, 'Fechas tentativas quitadas.')) !== null }] });
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'tent-t' },
    h('h2', { id: 'tent-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Importar fechas tentativas'),
    h('p', { class: 'tenue chico' }, 'Un CSV (o el Excel guardado como CSV) con las columnas codigo, titulo, carril, prioridad, puntaje, tiempo_estimado_h, inicio_tentativo, fin_tentativo, depende_de y nota. Coma o punto y coma; fechas AAAA-MM-DD. Es solo información: no toca el plan, ni las etapas, ni las horas, ni el calendario.'),
    h('p', { class: 'chico' }, t.tentativas.total ? `Guardadas: ${t.tentativas.total} (importadas el ${fechaHora(t.tentativas.importado)}).` : 'Todavía no hay fechas tentativas.'),
    h('div', { class: 'rejilla-campos' }, campo('Archivo', archivo, 'Se lee aquí, en el navegador.')),
    campo('O pega el texto', texto),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton', onclick: ver }, 'Ver la vista previa'),
      h('button', { type: 'button', class: 'boton primario', onclick: guardar }, 'Guardar como fechas tentativas'),
      t.tentativas.total ? h('button', { type: 'button', class: 'boton peligro', onclick: quitar }, 'Quitar todas las fechas tentativas') : null),
    salida);
}

function panelMcp(t, ctx) {
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'mcp-t' },
    h('h2', { id: 'mcp-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Qué puede hacer Asistente'),
    h('p', { class: 'tenue chico' }, 'Herramientas del servidor MCP del planner (ver docs/MCP.md). Cada una se puede apagar: el servidor revisa el interruptor en cada llamada. Ninguna confirma el plan, mueve fechas, cambia estados, descarta, borra ni cambia ajustes. Las que escriben empiezan apagadas.'),
    t.mcp_nota && t.mcp_herramientas.some((x) => x.tipo === 'escribe' && !x.activa) ? h('p', { class: 'alerta', dataset: { nivel: 'medio' } }, icono('i-aviso'), h('span', {}, t.mcp_nota)) : null,
    h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('caption', { class: 'solo-lector' }, 'Herramientas de Asistente con su interruptor'),
      h('thead', {}, h('tr', {}, ...['Herramienta', 'Qué hace', 'Tipo', 'Activa'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...t.mcp_herramientas.map((x) => h('tr', {},
        h('td', { class: 'mono chico' }, x.nombre), h('td', { class: 'chico' }, x.descripcion),
        h('td', {}, etiqueta(x.tipo === 'lee' ? 'Solo lee' : 'Escribe', x.tipo === 'lee' ? 'estado' : 'falta')),
        h('td', {}, casilla(x.activa ? 'Activa' : 'Apagada', { checked: x.activa, onchange: (e) => ctx.hacer('mcp.interruptor', { herramienta: x.nombre, activa: e.target.checked }, `${x.nombre}: ${e.target.checked ? 'activa' : 'apagada'}.`) }))))))),
    h('h3', { class: 'chico' }, `Registro de actividad (${t.mcp_registro.length} más recientes)`),
    t.mcp_registro.length ? h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('thead', {}, h('tr', {}, ...['Fecha y hora', 'Herramienta', 'Argumentos', 'Resultado', 'Ids'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...t.mcp_registro.map((r) => h('tr', {}, h('td', { class: 'chico' }, fechaHora(r.fecha)), h('td', { class: 'mono chico' }, r.herramienta), h('td', { class: 'chico' }, r.resumen || '—'), h('td', { class: r.resultado === 'ok' ? 'verde chico' : 'rojo chico' }, r.resultado === 'ok' ? 'OK' : `Error: ${r.error ?? ''}`), h('td', { class: 'mono chico' }, (r.ids ?? []).join(', ') || '—')))))) : h('p', { class: 'tenue chico' }, 'Asistente todavía no usó ninguna herramienta.'));
}

function importacion(t) {
  const imp = t.importacion;
  if (!imp) return h('p', { class: 'vacio' }, 'Todavía no se importó nada.');
  const nl = imp.backlog?.noLeidas ?? [];
  const nombres = { backlog: 'Backlog', metricas: 'Métricas', contenidos: 'Contenidos', salida: 'Salida' };
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'imp-t' },
    h('h2', { id: 'imp-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Última lectura'),
    h('p', { class: 'chico' }, `Fecha: ${fechaHora(imp.fecha)}`),
    h('ul', { class: 'lista-simple' }, ...Object.entries(imp.fuentes).map(([k, f]) => h('li', { class: 'fila entre' }, h('span', {}, h('strong', {}, nombres[k] ?? k), h('span', { class: 'tenue chico' }, ` ${f.ruta}`)),
      f.actual ? h('span', { class: 'verde chico' }, icono('i-seguro'), ` Actual (${f.fecha})`) : h('span', { class: 'ambar chico' }, icono('i-aviso'), ` ${f.aviso ?? 'No actual'}`)))),
    imp.backlog ? h('p', { class: 'chico' }, `Backlog: ${imp.backlog.abiertos.length} abiertos, ${imp.backlog.cerrados.length} cerrados.`) : null,
    h('h3', {}, `Filas que no pude leer (${nl.length})`),
    nl.length ? h('ul', { class: 'pila' }, ...nl.map((f) => h('li', { class: 'chico' }, `Línea ${f.linea}: ${f.motivo}`, h('div', { class: 'mono tenue' }, f.texto)))) : h('p', { class: 'tenue chico' }, 'Ninguna.'),
    imp.avisos.length ? h('ul', { class: 'pila' }, ...imp.avisos.map((a) => h('li', { class: 'ambar chico' }, a))) : null);
}
