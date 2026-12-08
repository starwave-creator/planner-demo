// Piezas de interfaz compartidas por varias vistas.
import { h, icono, etiquetaEstado, chipCarril, menu, iconoAviso, dialogo, campo } from '../dom.mjs';
import { corta, muyCorta, horas, rango } from '../fechas.mjs';
import { TIEMPO_ESTIMADO, TEXTO_FECHAS, nombres } from '../textos.mjs';
import { cuenta } from '../cuenta.mjs';

export function nombreCarril(t, id) {
  return t.carriles.find((c) => c.id === id)?.nombre ?? 'Sin carril';
}

export function cabecera(titulo, subtitulo, ...acciones) {
  return h('header', { class: 'cabecera-vista' },
    h('div', { class: 'pila', estilo: { gap: 'var(--e-1)' } }, h('h1', {}, titulo), subtitulo ? h('p', {}, subtitulo) : null),
    acciones.filter(Boolean).length ? h('div', { class: 'acciones-vista' }, ...acciones) : null);
}

/** Menú «Mover a…»: alternativa sin arrastrar (WCAG 2.5.7). */
export function botonMover(item, t, ctx) {
  const b = h('button', { type: 'button', class: 'boton chico fantasma', 'aria-haspopup': 'menu', dataset: { foco: `${item.id}-mover` }, title: 'Mover a otro carril', 'aria-label': `Mover ${item.id} a otro carril` }, icono('i-mover'));
  b.addEventListener('click', () => menu(b, t.carriles.filter((c) => c.id !== item.carril).map((c) => ({ texto: c.nombre, icono: `i-${c.id}`, alHacer: () => ctx.hacer('carril.asignar', { id: item.id, carril: c.id }, `${item.id} movido a ${c.nombre}.`) })), `Mover ${item.id} a…`));
  return b;
}

export function fechaFijaTexto(item, t) {
  const f = item.fecha_fija;
  if (!f) return null;
  const ev = t.fechas_fijas.find((x) => x.id === f.evento);
  return f.tipo === 'tras_evento' ? `Después del ${ev ? ev.titulo.split(':')[0].toLowerCase() : 'evento'} (${corta(f.fecha)})` : `Límite: ${corta(f.fecha)}`;
}

/** Texto de la fecha tentativa importada: «Tentativa: 2 dic → 9 dic». */
export const textoTentativa = (it) => (it.tentativa ? `Tentativa: ${rango(it.tentativa.inicio, it.tentativa.fin)}` : null);

/** Ronda 9: «2 dic → 9 dic» con las fechas del plan (que ya usan las puestas a mano) o, si no hay plan, las puestas a mano. */
export function textoInicioFin(item) {
  const ini = item.plan?.inicio ?? item.fechas_manuales?.inicio ?? null;
  const fin = item.plan?.fin ?? item.fechas_manuales?.fin ?? null;
  if (!ini && !fin) return null;
  if (ini && fin) return ini === fin ? muyCorta(ini) : `${muyCorta(ini)} → ${muyCorta(fin)}`;
  return ini ? `${muyCorta(ini)} → …` : `… → ${muyCorta(fin)}`;
}

/**
 * Tarjeta compacta: código, título (2 líneas con «…»; completo en title), una insignia de estado y, en una sola
 * línea, inicio → fin (ronda 9; antes solo el fin) y tiempo estimado. Los avisos largos van en un ícono.
 */
export function pieza(item, t, ctx, { arrastrable = false, conCarril = false } = {}) {
  const ini = item.plan?.inicio ?? item.fechas_manuales?.inicio ?? null;
  const fin = item.plan?.fin ?? item.fechas_manuales?.fin ?? null;
  const manual = Boolean(item.plan?.manual ?? item.fechas_manuales);
  const rangoTxt = textoInicioFin(item);
  const linea = [
    rangoTxt ? h('span', { class: 'pieza-fin', title: `${manual ? TEXTO_FECHAS.puesta : 'Plan'}: ${ini ? corta(ini) : '…'} → ${fin ? corta(fin) : '…'}` }, icono('i-reloj'), ` ${rangoTxt}`) : null,
    item.horas_pendientes ? h('span', { title: item.tiempo_estimado ? `${TIEMPO_ESTIMADO} por Asistente (horas ${nombres().de} por hacer)` : `Horas ${nombres().de} por hacer` }, `${horas(item.horas_pendientes)}${item.tiempo_estimado ? ' estimadas' : ''}`) : null,
    item.fecha_fija ? h('span', { class: 'rojo', title: fechaFijaTexto(item, t) }, icono('i-fija')) : null,
  ].filter(Boolean);
  const tentativa = textoTentativa(item);
  return h('article', { class: 'pieza', dataset: { carril: item.carril, estado: item.estado, id: item.id }, draggable: arrastrable ? 'true' : null, 'aria-labelledby': `t-${item.id}` },
    h('div', { class: 'pieza-cab' },
      h('span', { class: 'id' }, item.id),
      conCarril ? chipCarril(item.carril, nombreCarril(t, item.carril)) : null,
      etiquetaEstado(item.estado),
      item.avisos.length ? iconoAviso(item.plan?.tentativo ? ['Plan tentativo.', ...item.avisos] : item.avisos) : null),
    h('button', { type: 'button', class: 'pieza-titulo', id: `t-${item.id}`, title: item.titulo, dataset: { foco: `${item.id}-abrir` }, onclick: () => ctx.abrirItem(item.id) }, item.titulo),
    h('div', { class: 'pieza-pie' },
      h('div', { class: 'pieza-linea' }, ...(linea.length ? linea : [h('span', { class: 'tenue' }, item.estado === 'idea' ? 'Sin fecha' : 'Sin plan')])),
      botonMover(item, t, ctx)),
    tentativa ? h('p', { class: 'pieza-tentativa' }, tentativa) : null);
}

/**
 * Botón «Ver» de un aviso. Si el aviso nombra piezas (por ejemplo, «Sin carril: …»), abre el diálogo de la primera
 * (ronda 8b) en su pantalla, donde la lista sigue a la vista; si no, solo lleva a la pantalla.
 */
function botonVer(a, ctx) {
  if (a.items?.length && ctx?.verPieza) {
    return h('button', { type: 'button', class: 'boton chico alerta-ver', dataset: { foco: `ver-${a.id}` }, 'aria-label': `Ver ${a.items[0]}`, onclick: () => ctx.verPieza(a.vista, a.items[0]) }, 'Ver');
  }
  return a.vista ? h('a', { href: `#${a.vista}`, class: 'boton chico alerta-ver' }, 'Ver') : null;
}

/**
 * 1/12/2026: «No se publicará» (motivo opcional) para un video aprobado sin registro. Deja de avisar; se deshace con
 * «Volver a esperar su publicación».
 */
export function dialogoNoSePublicara(idVideo, ctx) {
  const motivo = h('input', { type: 'text', maxlength: 300 });
  dialogo({ titulo: `No se publicará: ${idVideo}`, contenido: [h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Motivo (opcional)', motivo)),
    h('p', { class: 'tenue chico' }, 'Deja de salir «¿Publicaste…? Regístralo». Se guarda con la fecha y la hora, y se puede deshacer con «Volver a esperar su publicación» (en Publicaciones).')],
  acciones: [{ texto: 'No se publicará', clase: 'primario', alHacer: async () => (await ctx.hacer('publicacion.no_se_publicara', { id_video: idVideo, motivo: motivo.value }, `${idVideo}: no se publicará. Ya no avisa.`)) !== null }] });
}

/** Botón «No se publicará» de un video aprobado sin registro. */
export const botonNoSePublicara = (idVideo, ctx, clase = 'boton chico fantasma') => h('button', { type: 'button', class: clase, dataset: { foco: `no-publicar-${idVideo}` }, 'aria-label': `${idVideo}: no se publicará`, onclick: () => dialogoNoSePublicara(idVideo, ctx) }, 'No se publicará');

/** Lista de avisos. El botón «Ver» va siempre al borde derecho de la tarjeta. */
export function listaAlertas(alertas, ctx, max = 6) {
  if (!alertas.length) return null;
  const orden = { crítico: 0, alto: 1, medio: 2, bajo: 3 };
  const lista = [...alertas].sort((a, b) => orden[a.nivel] - orden[b.nivel]).slice(0, max);
  return h('ul', { class: 'alertas', 'aria-label': 'Avisos' }, ...lista.map((a) => h('li', { class: 'alerta', dataset: { nivel: a.nivel } },
    icono(a.nivel === 'crítico' ? 'i-critico' : a.nivel === 'alto' ? 'i-alto' : 'i-aviso'),
    h('p', {}, h('span', { class: 'solo-lector' }, `${a.nivel === 'crítico' ? 'Crítico' : a.nivel === 'alto' ? 'Alto' : a.nivel === 'medio' ? 'Medio' : 'Bajo'}: `), a.texto,
      // Ronda 9: los avisos con límite (publicidad, resultado tras pagar) llevan su cuenta regresiva, que se actualiza sola.
      a.limite && a.verbo ? h('span', {}, ' ', cuenta(a.limite, a.verbo)) : null),
    // 1/12/2026: «¿Publicaste X? Regístralo» lleva «No se publicará» (junto a «Ver», al borde derecho).
    a.no_se_publicara && ctx?.hacer ? botonNoSePublicara(a.no_se_publicara, ctx, 'boton chico fantasma alerta-ver') : null,
    botonVer(a, ctx))),
  alertas.length > max ? h('li', { class: 'tenue chico' }, `Y ${alertas.length - max} aviso(s) más en «Semana».`) : null);
}
