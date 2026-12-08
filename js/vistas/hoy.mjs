// Vista «Hoy»: TODAS las etapas planificadas para hoy, agrupadas por pieza. El total coincide con la carga de la Cinta.
// Ronda 8b: además, lo atrasado y las piezas en curso sin etapa abierta (no suman a «Quedan X h de Y h»).
import { h, icono, chipCarril, estimado, etiqueta } from '../dom.mjs';
import { larga, corta, horas, difDias } from '../fechas.mjs';
import { ETIQUETA_RESPONSABLE, nombres, modoEjemplo, TEXTO_EJEMPLO, TEXTO_HOY } from '../textos.mjs';
import { nombreCarril, listaAlertas } from './comun.mjs';

const MAX_ETAPAS = 6;
const estado = { todas: false };

const botonAbrir = (ctx, item, foco) => h('button', { type: 'button', class: 'boton chico', dataset: { foco }, onclick: () => ctx.abrirItem(item) }, TEXTO_HOY.abrir, h('span', { class: 'solo-lector' }, ` ${item}`));

/**
 * Ronda 8c: cabecera pareja de una tarjeta. El código y el título, cortado a 2 líneas con «…» solo por CSS (el dato no
 * cambia); el título completo va en `title` (al pasar el mouse) y en `aria-label`, y se ve entero en la ventana de la pieza.
 * `nivel`: h2 en la lista principal (bajo el h1) y h3 en las tarjetas de la columna lateral (bajo su h2).
 */
export const tituloTarea = (nivel, item, titulo) => h(nivel, { class: 'tarea-de', title: `${item} · ${titulo}`, 'aria-label': `${item} ${titulo}` }, h('span', { class: 'id' }, item), ' ', titulo);

/** Atrasado: piezas abiertas cuyo fin ya pasó y etapas fijadas a un día anterior a hoy que siguen sin cerrar. */
function atrasado(t, ctx) {
  const lista = t.hoy_atrasadas ?? [];
  if (!lista.length) return null;
  const motivo = (m) => (m.tipo === 'fin'
    ? h('li', {}, `${TEXTO_HOY.fin_paso} ${corta(m.fecha)}`)
    : h('li', {}, `${TEXTO_HOY.etapa_fijada} ${corta(m.fecha)}: ${m.nombre}`, h('span', { class: 'tenue chico' }, ` · ${TEXTO_HOY.responsable}: ${ETIQUETA_RESPONSABLE[m.responsable] ?? m.responsable}`)));
  return h('section', { class: 'tarjeta pila hoy-extra', 'aria-labelledby': 'hoy-atrasado-t' },
    h('h2', { id: 'hoy-atrasado-t', estilo: { 'font-size': 'var(--t-l)' } }, `${TEXTO_HOY.atrasado} (${lista.length})`),
    h('p', { class: 'tenue chico', estilo: { margin: '0' } }, TEXTO_HOY.ayuda_atrasado),
    h('ul', { class: 'tareas-lado' }, ...lista.map((x) => h('li', { class: 'tarea', dataset: { carril: x.carril } },
      h('div', { class: 'tarea-cab' },
        tituloTarea('h3', x.item, x.titulo),
        h('span', { class: 'tarea-acciones' }, chipCarril(x.carril, nombreCarril(t, x.carril)), etiqueta(TEXTO_HOY.atrasada, 'falta'), botonAbrir(ctx, x.item, `atrasada-${x.item}`))),
      h('ul', { class: 'tarea-etapas lista-motivos' }, ...x.motivos.map(motivo))))));
}

/** Piezas en curso sin ninguna etapa abierta: no tienen horas hoy, pero no se pierden de vista. */
function sinEtapaAbierta(t, ctx) {
  const lista = t.hoy_sin_etapa_abierta ?? [];
  if (!lista.length) return null;
  return h('section', { class: 'tarjeta pila hoy-extra', 'aria-labelledby': 'hoy-sin-etapa-t' },
    h('h2', { id: 'hoy-sin-etapa-t', estilo: { 'font-size': 'var(--t-l)' } }, `${TEXTO_HOY.sin_etapa} (${lista.length})`),
    h('ul', { class: 'tareas-lado' }, ...lista.map((x) => h('li', { class: 'tarea', dataset: { carril: x.carril } },
      h('div', { class: 'tarea-cab' },
        tituloTarea('h3', x.item, x.titulo),
        h('span', { class: 'tarea-acciones' }, chipCarril(x.carril, nombreCarril(t, x.carril)), botonAbrir(ctx, x.item, `sin-etapa-${x.item}`))),
      h('p', { class: 'ambar chico', estilo: { margin: '0' } }, icono('i-aviso'), ` ${TEXTO_HOY.aviso_sin_etapa}.`),
      x.siguiente_accion ? h('p', { class: 'tenue chico', estilo: { margin: '0' } }, `${TEXTO_HOY.siguiente}: ${x.siguiente_accion}`) : null))));
}

export function vistaHoy(t, ctx) {
  const cap = t.carga;
  const grupos = t.hoy_grupos;
  const proximasFijas = t.fechas_fijas.filter((f) => f.fecha >= t.hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(0, 3);
  const pend = t.pendientes.filter((e) => !e.bloqueado).slice(0, 6);

  // Corte a 6 etapas (por orden de grupo) salvo que Usuario pida ver todas.
  let restantes = estado.todas ? Infinity : MAX_ETAPAS;
  const gruposVisibles = [];
  for (const g of grupos) {
    if (restantes <= 0) break;
    const etapas = g.etapas.slice(0, restantes);
    restantes -= etapas.length;
    gruposVisibles.push({ ...g, etapas });
  }
  const ocultas = t.hoy_etapas - gruposVisibles.reduce((s, g) => s + g.etapas.length, 0);

  const protagonista = h('section', { class: 'hoy-protagonista', 'aria-labelledby': 'hoy-titulo' },
    h('div', { class: 'fila entre' },
      h('div', { class: 'pila', estilo: { gap: 'var(--e-1)' } },
        h('span', { class: 'hoy-fecha' }, larga(t.hoy)),
        h('h1', { id: 'hoy-titulo' }, grupos.length ? 'Hoy toca esto' : 'Hoy no hay etapas planificadas')),
      h('div', { class: 'hoy-resumen' },
        h('div', { class: 'pila', estilo: { gap: '0' } },
          h('span', { class: 'grande', 'aria-label': `Quedan ${horas(t.hoy_horas)} de ${horas(cap.capacidad_hoy)} para hoy` }, `Quedan ${horas(t.hoy_horas)} de ${horas(cap.capacidad_hoy)}`),
          h('span', { class: 'tenue chico' }, `Horas ${nombres().de} hoy · Tope diario ${horas(cap.horas_dia_max)}`)))),
    grupos.length
      ? h('ol', { class: 'tareas' }, ...gruposVisibles.map((g) => h('li', { class: 'tarea', dataset: { carril: g.carril } },
        h('div', { class: 'tarea-cab' },
          tituloTarea('h2', g.item, g.titulo),
          h('span', { class: 'tarea-acciones' }, chipCarril(g.carril, nombreCarril(t, g.carril)), g.tentativo ? etiqueta('Tentativo', 'tentativo', 'Requiere el resultado real confirmado') : null,
            h('button', { type: 'button', class: 'boton chico', dataset: { foco: `hoy-${g.item}` }, onclick: () => ctx.abrirItem(g.item) }, 'Abrir', h('span', { class: 'solo-lector' }, ` ${g.item}`)))),
        h('ul', { class: 'tarea-etapas' }, ...g.etapas.map((x) => h('li', {},
          h('div', { class: 'pila', estilo: { gap: '0.1rem' } },
            h('span', { class: 'tarea-que' }, x.nombre, x.corriendo ? h('span', { class: 'corriendo' }, ' · Corriendo') : null, x.fijada ? h('span', { class: 'tenue chico' }, ' · Fijada para hoy') : null),
            h('span', { class: 'tenue chico' }, `Responsable: ${ETIQUETA_RESPONSABLE[x.responsable] ?? x.responsable}`, x.vence !== t.hoy ? ` · Termina ${corta(x.vence)}` : '')),
          h('div', { class: 'tarea-lado' },
            h('span', { class: 'horas', title: `Horas ${nombres().de} hoy` }, x.horas_hoy ? horas(x.horas_hoy) : `Sin horas ${nombres().de}`),
            x.horas_hoy && x.tiempo_estimado ? estimado() : null,
            x.maquina_hoy ? h('span', { class: 'tenue chico' }, `+ ${horas(x.maquina_hoy)} de máquina`) : null)))))))
      : h('p', { class: 'vacio' }, 'Nada planificado para hoy. Revisa la bandeja, el grafo o la cola de videos.'),
    ocultas > 0 ? h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: 'hoy-mas' }, onclick: () => { estado.todas = true; ctx.dibujar(); } }, `Ver ${ocultas} más`) : null,
    estado.todas && t.hoy_etapas > MAX_ETAPAS ? h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => { estado.todas = false; ctx.dibujar(); } }, 'Ver menos') : null,
  );

  // Ronda 8b: lo atrasado y lo en curso sin etapa abierta, arriba de la columna lateral (se ven sin bajar).
  const lado = h('div', { class: 'pila' },
    atrasado(t, ctx),
    sinEtapaAbierta(t, ctx),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'fijas-t' },
      h('h2', { id: 'fijas-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Fechas fijas'),
      proximasFijas.length ? h('div', { class: 'fijas-proximas' }, ...proximasFijas.map((f) => {
        const dias = difDias(t.hoy, f.fecha);
        return h('div', { class: 'fija' }, icono('i-fija'), h('div', { class: 'pila', estilo: { gap: '0' } }, h('span', {}, f.titulo), h('span', { class: 'chico' }, h('strong', {}, `${corta(f.fecha)}${f.hora ? ` · ${f.hora}` : ''}`), ` · ${dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : `En ${dias} días`}`)));
      })) : h('p', { class: 'tenue' }, 'Sin fechas fijas próximas.'),
      h('p', { class: 'tenue chico', estilo: { margin: '0' } }, modoEjemplo() ? TEXTO_EJEMPLO.fuente_fijas : 'Fuente: el archivo de reglas de laboratorio. El planner no guarda resultados.')),
    h('section', { class: 'tarjeta pila', 'aria-labelledby': 'pend-t' },
      h('div', { class: 'fila entre' }, h('h2', { id: 'pend-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Pendientes'), h('a', { href: '#pendientes', class: 'boton chico fantasma' }, `Ver todo (${t.pendientes.length})`)),
      pend.length ? h('ul', { class: 'espera-lista' }, ...pend.map((e) => h('li', {}, h('span', { class: 'tipo-espera' }, e.tipo), h('span', {}, e.item !== 'respaldo' && !e.publicacion ? h('button', { type: 'button', class: 'boton fantasma chico enlace-id', onclick: () => ctx.abrirItem(e.item) }, e.item) : h('strong', {}, e.titulo), ` ${e.que}`, e.cuando ? h('span', { class: 'tenue' }, ` · ${corta(e.cuando)}`) : null)))) : h('p', { class: 'tenue' }, 'Nada pendiente.'),
      t.piezas_en_curso.cantidad > t.piezas_en_curso.maximo ? h('p', { class: 'ambar chico' }, `Hay ${t.piezas_en_curso.cantidad} piezas en curso (límite ${t.piezas_en_curso.maximo}).`) : h('p', { class: 'tenue chico', estilo: { margin: '0' } }, `Piezas en curso: ${t.piezas_en_curso.cantidad} de ${t.piezas_en_curso.maximo}.`)),
  );

  const cola = t.cola.encendida ? h('section', { class: 'alerta', dataset: { nivel: 'alto' }, 'aria-labelledby': 'cola-t' },
    icono('i-alto'),
    h('div', { class: 'pila', estilo: { gap: 'var(--e-1)', flex: '1' } },
      h('strong', { id: 'cola-t' }, `Cola de videos: faltan ${t.cola.faltan} para llegar a ${t.cola.objetivo} por semana`),
      h('p', {}, `${t.cola.texto[0].toUpperCase()}${t.cola.texto.slice(1)}. Revisa el grafo o la bandeja para sumar ideas.`)),
    h('a', { href: '#grafo', class: 'boton chico alerta-ver' }, 'Ir al grafo')) : null;

  // Ronda 9: arriba y en rojo, lo que vence (tendencias bajo el mínimo o por vencer, publicidad con su cuenta regresiva);
  // las publicaciones que parecen faltar van ahí mismo, en ámbar («¿Publicaste X? Regístralo»).
  const esArriba = (a) => a.id === 'tendencias' || a.id === 'publicidad' || /^(resultado|ventana|sin-registro)-/.test(a.id);
  const arriba = t.alertas.filter(esArriba);
  const otras = t.alertas.filter((a) => a.id !== 'cola' && !esArriba(a));
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-5)' } },
    cola,
    arriba.length ? h('section', { 'aria-label': 'Lo que vence pronto' }, listaAlertas(arriba, ctx, 10)) : null,
    h('div', { class: 'hoy-grid' }, protagonista, lado),
    otras.length ? h('section', { class: 'pila', 'aria-labelledby': 'avisos-t' }, h('h2', { id: 'avisos-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Avisos'), listaAlertas(otras, ctx)) : null,
    h('p', { class: 'tenue chico' }, 'Atajo: ', h('kbd', {}, 'N'), ' para capturar una idea. Las horas con «Tiempo estimado» las estimó Asistente: edítalas en cada pieza.'),
  );
}
