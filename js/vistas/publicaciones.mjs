// Publicaciones (P15), medición a 48 h (P9), candidatos a publicidad y revisor de reglas (plegado).
// Ronda 9: el registro lo completa la importación (ruta en subcarpetas de salida/, SHA-256 y SHA esperado, duración,
// fila de métricas); los candidatos a publicidad tienen ventana (día 2 al día 7 o la fecha límite de valor), cuenta
// regresiva, recomendación y la decisión de Usuario; el resultado tras pagar va a datos/metricas_con_publicidad.csv.
// Lo descartado ya no se muestra (se borra para siempre).
import { h, icono, campo, seleccion, casilla, etiqueta, avisar, copiar, rellenar, dialogo } from '../dom.mjs';
import { corta, fechaHora } from '../fechas.mjs';
import { ETIQUETA_FORMATO, nombres, modoEjemplo } from '../textos.mjs';
import { cabecera, listaAlertas, botonNoSePublicara } from './comun.mjs';
import { accion, enviar } from '../api.mjs';
import { cuenta } from '../cuenta.mjs';

const COLUMNAS = [
  ['id_video', 'Id del video'], ['fecha_publicacion', 'Fecha de publicación'], ['duracion_s', 'Duración (segundos)'], ['vistas', 'Vistas'],
  ['tiempo_medio_visto_s', 'Tiempo medio visto (segundos)'], ['porcentaje_visto_completo', 'Porcentaje visto completo'], ['seguidores_nuevos', 'Seguidores nuevos'],
  ['fecha_medicion', 'Fecha de medición'], ['formato', 'Formato'], ['notas', 'Notas'],
];
const NUMERICAS = ['duracion_s', 'vistas', 'tiempo_medio_visto_s', 'porcentaje_visto_completo', 'seguidores_nuevos'];
// CO-52: campos del resultado tras pagar. Solo la hora de lectura y la fuente son obligatorias.
const CAMPOS_RESULTADO = [
  ['leido_en', 'Hora de lectura', 'Obligatoria: AAAA-MM-DDTHH:MM-05:00'], ['fuente', 'Fuente', 'Obligatoria: de dónde salen los números'],
  ['vistas_pagadas', 'Vistas pagadas'], ['vistas_totales', 'Vistas totales'], ['me_gusta', 'Me gusta'], ['comentarios', 'Comentarios'],
  ['seguidores_nuevos', 'Seguidores nuevos'], ['notas', 'Notas'],
];
const may = (t) => (t ? `${t[0].toUpperCase()}${t.slice(1)}` : '');
const num = (x) => String(x).replace('.', ',');

export function vistaPublicaciones(t, ctx) {
  return h('div', { class: 'pila', estilo: { gap: 'var(--e-5)' } },
    cabecera('Publicaciones', 'Registro de lo publicado, medición a 48 h, candidatos a publicidad y resultado tras pagar.'),
    listaAlertas(t.alertas.filter((a) => a.vista === 'publicaciones'), ctx, 10),
    registro(t, ctx),
    medicionesTiktok(t),
    medicion(t, ctx),
    candidatos(t, ctx),
    h('details', { class: 'tarjeta' }, h('summary', { class: 'boton fantasma chico' }, 'Revisar un texto o un archivo'), h('div', { class: 'mt' }, revisorSuelto(t))));
}

function registro(t, ctx) {
  const sin = t.publicaciones_sin_registro ?? [];
  const noSe = t.publicaciones_no_se_publicara ?? [];
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'reg-t' },
    h('h2', { id: 'reg-t', estilo: { 'font-size': 'var(--t-l)' } }, `Registro (${t.publicaciones.length})`),
    sin.length ? h('div', { class: 'pila sugerencias' },
      ...sin.map((s) => h('p', { class: 'ambar' }, icono('i-aviso'), ` ¿Publicaste ${s.id_video}? Regístralo. `,
        h('span', { class: 'tenue chico' }, s.motivos.length ? s.motivos.join(' ') : 'Está aprobado en video y no tiene registro; si todavía no lo publicaste, no hagas nada.'), ' ',
        botonNoSePublicara(s.id_video, ctx))),
      h('p', { class: 'tenue chico' }, 'El planner no sabe qué salió en TikTok: solo sugiere. Para registrar, abre el video en el tablero (la lista de verificación va primero). Si decidiste no publicarlo, pulsa «No se publicará» y deja de avisar.')) : null,
    // 1/12/2026: lo marcado «No se publicará», con su fecha, su motivo y cómo deshacerlo.
    noSe.length ? h('div', { class: 'pila' }, h('h3', { class: 'chico' }, `No se publicarán (${noSe.length})`),
      h('ul', { class: 'lista-simple chico' }, ...noSe.map((x) => h('li', { class: 'fila entre' },
        h('span', {}, h('strong', { class: 'mono' }, x.id_video), h('span', { class: 'tenue' }, ` · Marcado el ${x.fecha ? fechaHora(x.fecha) : 'FALTA'}${x.motivo ? ` · ${may(x.motivo)}` : ''}`)),
        h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: `esperar-${x.id_video}` }, onclick: () => ctx.hacer('publicacion.esperar', { id_video: x.id_video }, `${x.id_video}: vuelve a esperar su publicación.`) }, 'Volver a esperar su publicación'))))) : null,
    h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('thead', {}, h('tr', {}, ...['Video', 'Fecha (Lima)', 'Archivo y SHA-256', 'Duración', 'Formato', 'Etiqueta IA', 'Fijado', 'Vigente', 'Métricas'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...t.publicaciones.map((p) => {
        const editarFecha = h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => fecha(p, ctx) }, p.fecha === 'FALTA' ? 'Dar fecha' : 'Editar');
        const limite = h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: `limite-${p.id}` }, onclick: () => fechaLimite(p, ctx) }, p.fecha_limite_valor ? 'Cambiar la fecha límite de valor' : 'Fecha límite de valor…');
        return h('tr', {},
          h('td', {}, h('strong', { class: 'mono' }, p.id_video), h('div', { class: 'tenue chico' }, `${p.id} · ${p.version} · ${p.plataforma}`),
            p.contenido ? h('div', { class: 'tenue chico' }, `Contenido: ${p.contenido}`) : null,
            p.id_verificado ? null : h('div', { class: 'ambar chico' }, 'Id no encontrado en contenidos/'), p.notas ? h('div', { class: 'tenue chico' }, p.notas) : null),
          h('td', {}, p.fecha === 'FALTA' ? etiqueta('Falta', 'falta', `FALTA, dato ${nombres().de}`) : fechaHora(p.fecha), h('div', { class: 'tenue chico' }, may(p.fecha_fuente)), editarFecha,
            p.fecha_limite_valor ? h('div', { class: 'rojo chico' }, `Fecha límite de valor: ${fechaHora(p.fecha_limite_valor.fecha)}`, h('div', { class: 'tenue' }, `Fuente: ${p.fecha_limite_valor.fuente}`)) : null, limite),
          h('td', {}, p.ruta ? h('div', { class: 'mono chico' }, p.ruta) : etiqueta('Falta', 'falta', 'Falta el archivo en salida/'),
            p.ruta_fuente ? h('div', { class: 'tenue chico' }, `${may(p.ruta_fuente)} (antes «${p.ruta_antes}»)`) : null,
            p.sha256 ? h('span', { class: 'sha', dataset: { ok: p.sha_coincide === false ? 'no' : 'si' } }, p.sha256) : etiqueta('Falta', 'falta'),
            p.sha_origen ? h('div', { class: 'tenue chico' }, may(p.sha_origen)) : null,
            p.sha_coincide === true ? h('div', { class: 'verde chico' }, icono('i-seguro'), ' Coincide con el dato conocido') : null,
            p.sha_coincide === false ? h('div', { class: 'rojo chico' }, icono('i-critico'), ` NO coincide con ${p.sha_esperado}`) : null,
            p.sha_esperado && p.sha_coincide === null ? h('div', { class: 'tenue chico' }, `Esperado: ${p.sha_esperado}`) : null),
          h('td', { class: 'chico' }, typeof p.duracion_s === 'number' ? `${num(p.duracion_s)} s` : '—', p.duracion_fuente ? h('div', { class: 'tenue' }, may(p.duracion_fuente)) : null),
          h('td', {}, p.formato ? ETIQUETA_FORMATO[p.formato] ?? p.formato : etiqueta('Falta', 'falta')),
          h('td', {}, triestado(p, 'etiqueta_ia_verificada', 'Etiqueta IA', ctx)),
          h('td', {}, triestado(p, 'fijado', 'Fijado', ctx)),
          h('td', {}, h('input', { type: 'checkbox', checked: p.vigente, 'aria-label': `Versión vigente de ${p.id_video}`, onchange: (e) => ctx.hacer('publicacion.actualizar', { id: p.id, campos: { vigente: e.target.checked } }, 'Guardado.') })),
          h('td', { class: 'chico' }, p.tiene_fila ? h('span', { class: 'verde' }, 'Fila en metricas.csv') : p.sin_fila_48h ? h('span', { class: 'ambar' }, 'Más de 48 h sin fila') : p.medicion_dia ? `Medir el ${corta(p.medicion_dia)} a las 09:00` : '—',
            p.ultima_medicion ? h('div', { class: 'tenue' }, `TikTok: ${p.ultima_medicion.momento}, ${fechaHora(p.ultima_medicion.leido_en)}`) : null,
            ...faltaMedir(t, p)));
      })))),
    t.dos_vigentes.length ? h('p', { class: 'rojo' }, `Dos versiones vigentes del mismo video: ${t.dos_vigentes.map((v) => v.ids.join(' y ')).join('; ')}.`) : null,
    h('p', { class: 'tenue chico' }, 'Para registrar una publicación nueva, abre el video en el tablero: la lista de verificación va primero. Al registrarla, el planner busca el archivo en salida/, calcula su SHA-256 y lo compara con el aprobado.'));
}

function triestado(p, campoN, nombre, ctx) {
  const v = p[campoN];
  const sel = seleccion([['', 'FALTA'], ['si', 'Sí'], ['no', 'No']], v === true ? 'si' : v === false ? 'no' : '', { 'aria-label': `${nombre} de ${p.id_video}` });
  sel.addEventListener('change', () => ctx.hacer('publicacion.actualizar', { id: p.id, campos: { [campoN]: sel.value === '' ? null : sel.value === 'si' } }, 'Guardado.'));
  return sel;
}

function fecha(p, ctx) {
  const f = h('input', { type: 'text', value: p.fecha === 'FALTA' ? '' : p.fecha, placeholder: '2026-11-26T19:30:00-05:00', class: 'ancho-fecha' });
  dialogo({ titulo: `Fecha de publicación de ${p.id_video}`, contenido: [h('div', { class: 'rejilla-campos' }, campo('Fecha y hora de Lima', f, 'Formato AAAA-MM-DDTHH:MM:SS-05:00. Solo si la sabes con fuente; si no, déjala en FALTA.'))],
    acciones: [{ texto: 'Guardar', clase: 'primario', alHacer: async () => (await ctx.hacer('publicacion.actualizar', { id: p.id, campos: { fecha: f.value.trim() || 'FALTA' } }, 'Fecha guardada.')) !== null }] });
}

/** Ronda 9: fecha fija hasta la que el video tiene valor (con fuente). El límite de pago es un día antes. */
function fechaLimite(p, ctx) {
  const f = h('input', { type: 'text', value: p.fecha_limite_valor?.fecha ?? '', placeholder: '2026-12-04T20:30-05:00', class: 'ancho-fecha' });
  const fu = h('input', { type: 'text', value: p.fecha_limite_valor?.fuente ?? '', maxlength: 300, placeholder: 'Ej.: el archivo de reglas de laboratorio (vuelta)' });
  const acciones = [{ texto: 'Guardar', clase: 'primario', alHacer: async () => (await ctx.hacer('publicacion.fecha_limite', { id: p.id, fecha: f.value.trim(), fuente: fu.value.trim() }, 'Fecha límite de valor guardada.')) !== null }];
  if (p.fecha_limite_valor) acciones.push({ texto: 'Quitar', clase: 'peligro', alHacer: async () => (await ctx.hacer('publicacion.fecha_limite', { id: p.id, quitar: true }, 'Fecha límite de valor quitada.')) !== null });
  dialogo({ titulo: `Fecha límite de valor de ${p.id_video}`, acciones, contenido: [
    h('p', { class: 'tenue chico' }, 'Úsala si el video pierde su valor en una fecha fija (por ejemplo, un partido). El límite para pagar publicidad es un día antes de esa fecha, o el día 7 si llega antes. Si el límite cae antes del día 2, sale un aviso en rojo.'),
    h('div', { class: 'rejilla-campos' }, campo('Fecha y hora de Lima', f, 'AAAA-MM-DDTHH:MM-05:00'), campo('Fuente', fu, 'Obligatoria: de dónde sale esa fecha.'))] });
}

// 1/12/2026 (DC-5): mediciones de TikTok que el chat leyó en TikTok Studio (o Usuario) y anotó con anotar_metrica.
const CIFRAS_TIKTOK = [
  ['vistas', 'Vistas', ''], ['tiempo_medio_s', 'Tiempo medio', ' s'], ['pct_visto_completo', 'Visto completo', ' %'], ['seguidores_nuevos', 'Seguidores nuevos', ''],
  ['me_gusta', 'Me gusta', ''], ['comentarios', 'Comentarios', ''], ['compartidos', 'Compartidos', ''], ['guardados', 'Guardados', ''],
];

// 1/12/2026 (DC-8): en cada video del registro, qué medición de TikTok le falta (48 h o 7 días). Si todavía no toca,
// dice desde cuándo. Los videos ya medidos fuera del planner (PA-1) no salen en las listas y no muestran nada.
const MEDIDAS = [['por_medir_48h', '48 h'], ['por_medir_7d', '7 días']];
function faltaMedir(t, p) {
  return MEDIDAS.map(([clave, nombre]) => {
    const x = (t.metricas_tiktok?.[clave] ?? []).find((y) => y.id_video === p.id_video);
    if (!x) return null;
    return x.ya_toca
      ? h('div', { class: 'ambar' }, `Falta la medición de ${nombre}`)
      : h('div', { class: 'tenue' }, `Medición de ${nombre}: desde el ${fechaHora(x.toca_desde)}`);
  });
}

function medicionesTiktok(t) {
  const conMedicion = t.publicaciones.filter((p) => p.ultima_medicion);
  const porMedir = (t.metricas_tiktok?.por_medir_48h ?? []).filter((x) => x.ya_toca);
  const porMedir7 = (t.metricas_tiktok?.por_medir_7d ?? []).filter((x) => x.ya_toca);
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'tik-t' },
    h('h2', { id: 'tik-t', estilo: { 'font-size': 'var(--t-l)' } }, `Mediciones de TikTok (${conMedicion.length})`),
    h('p', { class: 'tenue chico' }, 'Números leídos en TikTok Studio por el chat (navegador integrado, con tu sesión) o por ti, anotados con su fuente y su hora. El planner no se conecta a TikTok. Lo que no se leyó dice FALTA. La fila es para copiar al final de metricas.csv; el planner no escribe ese archivo.'),
    porMedir.length ? h('p', { class: 'ambar chico' }, icono('i-aviso'), ` Sin medición «48h»: ${porMedir.map((x) => `${x.id_video} (desde el ${fechaHora(x.toca_desde)})`).join(' · ')}.`) : null,
    porMedir7.length ? h('p', { class: 'ambar chico' }, icono('i-aviso'), ` Sin medición «7d»: ${porMedir7.map((x) => `${x.id_video} (desde el ${fechaHora(x.toca_desde)})`).join(' · ')}.`) : null,
    conMedicion.length ? h('div', { class: 'pila' }, ...conMedicion.map((p) => tarjetaMedicion(p))) : h('p', { class: 'vacio' }, 'Todavía no hay mediciones anotadas.'));
}

function tarjetaMedicion(p) {
  const m = p.ultima_medicion;
  const f = p.fila_tiktok;
  return h('article', { class: 'tarjeta pila' },
    h('div', { class: 'fila entre' },
      h('h3', { class: 'mono chico' }, p.id_video),
      h('span', { class: 'tenue chico' }, `Última: ${m.momento} · Leída el ${fechaHora(m.leido_en)} · ${p.mediciones_tiktok.length} ${p.mediciones_tiktok.length === 1 ? 'medición' : 'mediciones'}`)),
    h('p', { class: 'tenue chico', estilo: { margin: '0' } }, `Fuente: ${m.fuente}`),
    h('ul', { class: 'lista-simple chico' }, ...CIFRAS_TIKTOK.map(([c, nombre, unidad]) => h('li', {}, `${nombre}: `, m[c] === null ? etiqueta('Falta', 'falta', 'FALTA: no se leyó') : h('span', { class: 'mono' }, `${num(m[c])}${unidad}`)))),
    m.notas ? h('p', { class: 'chico', estilo: { margin: '0' } }, h('strong', {}, 'Notas: '), m.notas) : null,
    p.tiene_fila ? h('p', { class: 'verde chico' }, icono('i-seguro'), ' Este video ya tiene fila en metricas.csv: si esta medición es más nueva, actualiza esa fila.') : null,
    f.ok
      ? h('div', { class: 'pila' }, h('p', { class: 'chico', estilo: { margin: '0' } }, 'Fila para metricas.csv:'), h('pre', { class: 'sha', tabindex: '0' }, f.linea), h('div', {}, h('button', { type: 'button', class: 'boton chico', onclick: () => copiar(f.linea) }, icono('i-copiar'), 'Copiar la fila')))
      : h('div', { class: 'pila' }, h('p', { class: 'ambar chico', estilo: { margin: '0' } }, 'La fila todavía no se puede copiar:'), h('ul', { class: 'chico ambar' }, ...f.errores.map((e) => h('li', {}, may(e))))));
}

function medicion(t, ctx) {
  const conFecha = t.publicaciones.filter((p) => p.medicion_dia);
  const pub = seleccion(t.publicaciones.map((p) => [p.id, `${p.id_video}${p.fecha === 'FALTA' ? ' (fecha FALTA)' : ''}`]), conFecha.at(-1)?.id ?? t.publicaciones[0]?.id, { 'aria-label': 'Publicación a medir' });
  const entradas = Object.fromEntries(COLUMNAS.map(([c]) => [c, h('input', { type: 'text', inputmode: NUMERICAS.includes(c) ? 'decimal' : null, maxlength: 300, class: c === 'fecha_publicacion' || c === 'fecha_medicion' ? 'ancho-fecha' : null })]));
  const salida = h('div', { class: 'pila', 'aria-live': 'polite' });
  // Ronda 9: al cambiar de video se limpian todos los campos y la validación anterior; luego se llena lo que se sabe.
  const llenar = () => {
    for (const el of Object.values(entradas)) el.value = '';
    rellenar(salida);
    const p = t.publicaciones.find((x) => x.id === pub.value);
    if (!p) return;
    entradas.id_video.value = p.id_video;
    entradas.fecha_publicacion.value = p.fecha === 'FALTA' ? '' : p.fecha;
    entradas.formato.value = p.formato ?? '';
    if (typeof p.duracion_s === 'number') entradas.duracion_s.value = String(p.duracion_s);
  };
  pub.addEventListener('change', llenar);
  llenar();
  const generar = async () => {
    const datos = Object.fromEntries(COLUMNAS.map(([c]) => [c, entradas[c].value.trim()]));
    try {
      const r = (await accion('metricas.fila', { datos })).resultado;
      rellenar(salida, r.ok
        ? h('div', { class: 'pila' }, h('p', { class: 'verde' }, icono('i-seguro'), ` Fila válida. Cópiala al final de estrategia/datos/metricas.csv ${nombres().deVideo} (el planner no escribe ese archivo; cuando lo guardes, se vuelve a leer solo).`), h('pre', { class: 'sha', tabindex: '0' }, r.linea), h('div', {}, h('button', { type: 'button', class: 'boton', onclick: () => copiar(r.linea) }, icono('i-copiar'), 'Copiar la fila')))
        : h('ul', { class: 'pila rojo' }, ...r.errores.map((e) => h('li', {}, may(e)))));
    } catch (e) { avisar(e.message, 'error'); }
  };
  // Datos extra (solo del planner)
  const ex = Object.fromEntries(['likes', 'comentarios', 'compartidos', 'guardados'].map((k) => [k, h('input', { type: 'number', min: 0, step: 1 })]));
  const exFecha = h('input', { type: 'text', placeholder: '2026-11-30T10:00:00-05:00', class: 'ancho-fecha' });
  const guardarExtra = () => {
    const n = (el) => (el.value === '' ? null : Number(el.value));
    const p = t.publicaciones.find((x) => x.id === pub.value);
    ctx.hacer('senal_extra.registrar', { id_video: p?.id_video ?? entradas.id_video.value.trim(), fecha_medicion: exFecha.value.trim(), likes: n(ex.likes), comentarios: n(ex.comentarios), compartidos: n(ex.compartidos), guardados: n(ex.guardados) }, 'Datos extra guardados (solo en el planner).');
  };
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'med-t' },
    h('h2', { id: 'med-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Medición a 48 h → fila de métricas'),
    h('p', { class: 'tenue chico' }, `Columnas exactas ${nombres().deVideo}. Punto decimal, porcentaje de 0 a 100 sin «%», fechas con -05:00. No se usa el tiempo total de reproducción. metricas.csv se vuelve a leer solo cuando cambia.`),
    h('div', { class: 'rejilla-campos' }, campo('Publicación', pub)),
    h('div', { class: 'rejilla-campos rejilla-medicion' }, ...COLUMNAS.map(([c, titulo]) => campo(titulo, entradas[c], null, { columna: c }))),
    h('div', {}, h('button', { type: 'button', class: 'boton primario', onclick: generar }, 'Validar y armar la fila')),
    salida,
    h('details', { class: 'sub-seccion' }, h('summary', { class: 'boton fantasma chico' }, 'Datos extra, solo del planner'),
      h('div', { class: 'pila mt' },
        h('p', { class: 'tenue chico' }, 'Likes, comentarios, compartidos y guardados del video elegido arriba. Se guardan en datos/senales-extra.json; nunca en metricas.csv.'),
        h('div', { class: 'rejilla-campos' }, campo('Likes', ex.likes), campo('Comentarios', ex.comentarios), campo('Compartidos', ex.compartidos), campo('Guardados', ex.guardados), campo('Fecha de medición', exFecha, 'AAAA-MM-DDTHH:MM:SS-05:00')),
        h('div', {}, h('button', { type: 'button', class: 'boton', onclick: guardarExtra }, 'Guardar datos extra')),
        t.publicidad.extra.length ? h('p', { class: 'tenue chico' }, `Anotados: ${t.publicidad.extra.map((x) => `${x.id_video} (${fechaHora(x.fecha_medicion)})`).join(' · ')}`) : null)));
}

const lista = (titulo, cosas, clase) => h('div', { class: 'pila', estilo: { gap: 'var(--e-1)' } }, h('h4', { class: 'chico' }, titulo),
  cosas.length ? h('ul', { class: `chico pila ${clase ?? ''}`.trim(), estilo: { gap: '0.15rem' } }, ...cosas.map((x) => h('li', {}, x))) : h('p', { class: 'tenue chico' }, 'Nada.'));

/** «No le pongo»: motivo opcional, va al historial como «Descartado por Usuario». */
function noLePongo(c, ctx) {
  const motivo = h('input', { type: 'text', maxlength: 300 });
  dialogo({ titulo: `No le pongo publicidad a ${c.id_video}`, contenido: [h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Motivo (opcional)', motivo)), h('p', { class: 'tenue chico' }, 'Va al historial como «Descartado por Usuario», con la fecha y la hora. Se puede deshacer.')],
    acciones: [{ texto: 'Guardar', clase: 'primario', alHacer: async () => (await ctx.hacer('publicidad.decidir', { id: c.id, decision: 'no', motivo: motivo.value }, `${c.id_video}: descartado por ti.`)) !== null }] });
}

function tarjetaCandidato(c, d, ctx) {
  return h('article', { class: 'tarjeta pila candidato', dataset: { recomendado: c.id_video === d.recomendado } },
    h('div', { class: 'fila entre' },
      h('h3', { class: 'mono' }, c.id_video, c.id_video === d.recomendado ? h('span', { class: 'etiqueta', dataset: { nivel: 1 } }, 'Recomendado') : null),
      h('span', { class: 'chico tenue' }, c.puntaje === null ? 'Sin puntaje' : `Puntaje ${c.puntaje} de 100`)),
    h('p', { class: 'chico', estilo: { margin: '0' } }, cuenta(c.limite, 'pagar'), h('span', { class: 'tenue' }, ` · Entró el ${fechaHora(c.entra)} · ${c.por === 'fecha_limite' ? 'Límite: un día antes de la fecha límite de valor' : 'Límite: día 7'}`)),
    c.ventana === 'corta' ? h('p', { class: 'rojo chico', estilo: { margin: '0' } }, icono('i-alto'), ' Ventana corta: menos de 24 h para decidir.') : null,
    h('div', { class: 'rejilla-candidato' },
      lista('Motivo (qué cumple)', c.motivos, 'verde'),
      lista('En contra', c.en_contra, 'ambar'),
      lista('Qué esperar según tus datos', c.esperar)),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton primario', dataset: { foco: `puse-${c.id}` }, onclick: () => lePuse(c, d, ctx) }, 'Le puse publicidad'),
      h('button', { type: 'button', class: 'boton', dataset: { foco: `no-${c.id}` }, onclick: () => noLePongo(c, ctx) }, 'No le pongo')));
}

/** «2026-12-03T06:37-05:00»: la hora actual en Lima (UTC−5 fijo), para proponerla en el formulario. */
const ahoraLima = (ms = Date.now()) => `${new Date(ms - 5 * 3600000).toISOString().slice(0, 16)}-05:00`;

/** CO-52: «Le puse publicidad» pide solo los datos de la campaña (todos obligatorios) y no pide ninguna métrica. */
function lePuse(c, d, ctx) {
  const pagado = h('input', { type: 'text', value: ahoraLima(), maxlength: 30, class: 'ancho-fecha', required: true });
  const tipo = seleccion([['', 'Elige el tipo…'], ...d.tipos.map((x) => [x, x])], '', { required: true });
  const otro = h('input', { type: 'text', maxlength: 60 });
  const monto = h('input', { type: 'text', inputmode: 'decimal', maxlength: 20, required: true });
  const moneda = seleccion([['PEN', 'PEN (soles)'], ['USD', 'USD (dólares)']], 'PEN');
  const duracion = h('input', { type: 'text', inputmode: 'numeric', maxlength: 5, required: true });
  dialogo({
    titulo: `Le puse publicidad a ${c.id_video}`,
    contenido: [
      h('div', { class: 'rejilla-campos' },
        campo('Fecha y hora de pago', pagado, 'Hora de Lima: AAAA-MM-DDTHH:MM-05:00'),
        campo('Tipo de publicidad', tipo, 'Meta elegida en TikTok Promote'),
        campo('Texto corto (solo con «Otra»)', otro),
        campo('Monto', monto, 'Con punto decimal'),
        campo('Moneda', moneda),
        campo('Duración (horas)', duracion, 'Número entero')),
      h('p', { class: 'tenue chico' }, 'No pide métricas: el resultado se anota cuando termine la campaña. El planner no paga nada. Se puede deshacer.'),
    ],
    acciones: [{ texto: 'Guardar', clase: 'primario', alHacer: async () => (await ctx.hacer('publicidad.decidir', { id: c.id, decision: 'puse', pagado_en: pagado.value.trim(), tipo: tipo.value, tipo_otro: tipo.value === 'Otra' ? otro.value.trim() : '', monto: monto.value.trim(), moneda: moneda.value, duracion_h: duracion.value.trim() }, `${c.id_video}: campaña anotada. Pasa a «Resultado tras pagar».`)) !== null }],
  });
}

/** CO-52: resultado de una campaña terminada: completa su fila de datos/metricas_con_publicidad.csv. */
function formularioResultado(p, ctx) {
  const antes = p.resultado;
  const ent = Object.fromEntries(CAMPOS_RESULTADO.map(([c]) => [c, h('input', { type: 'text', maxlength: c === 'notas' ? 1000 : c === 'fuente' ? 300 : 30, inputmode: ['leido_en', 'fuente', 'notas'].includes(c) ? null : 'numeric', class: c === 'leido_en' ? 'ancho-fecha' : null, placeholder: c === 'leido_en' ? ahoraLima() : null })]));
  for (const [c] of CAMPOS_RESULTADO) {
    const v = c === 'notas' ? p.notas : antes?.[c];
    ent[c].value = v === null || v === undefined ? '' : String(v);
  }
  const salida = h('div', { 'aria-live': 'polite' });
  const guardar = async () => {
    const datos = Object.fromEntries(CAMPOS_RESULTADO.map(([c]) => [c, ent[c].value.trim()]));
    const r = await ctx.hacer('publicidad.resultado', { id_video: p.id_video, ...datos, reemplazar: Boolean(antes) }, (x) => `${x.id_video}: resultado ${x.reemplazo ? 'corregido' : 'guardado'} en metricas_con_publicidad.csv.`);
    if (r === null) rellenar(salida, h('p', { class: 'rojo chico' }, 'No se guardó: revisa el aviso.'));
  };
  return h('div', { class: 'pila' },
    h('div', { class: 'rejilla-campos rejilla-medicion' }, ...CAMPOS_RESULTADO.map(([c, titulo, ayuda]) => campo(titulo, ent[c], ayuda ?? null, { columna: c }))),
    h('p', { class: 'tenue chico' }, 'Lo que no leíste déjalo vacío: queda como FALTA, no como 0.'),
    h('div', {}, h('button', { type: 'button', class: 'boton primario', dataset: { foco: `guardar-pago-${p.id}` }, onclick: guardar }, antes ? 'Corregir el resultado' : 'Guardar el resultado')),
    salida);
}

// Al terminar una campaña no cambia ningún archivo: la pantalla vuelve a pedir los datos justo a esa hora.
let alTerminar = null;
function releerAlTerminar(pagados, ctx) {
  if (alTerminar !== null) clearTimeout(alTerminar);
  alTerminar = null;
  const fines = pagados.filter((p) => p.estado === 'en_curso').map((p) => Date.parse(p.fin)).filter((x) => x > Date.now());
  if (!fines.length || !ctx.releer) return;
  alTerminar = setTimeout(() => ctx.releer(), Math.min(Math.min(...fines) - Date.now() + 1000, 2147483647));
  alTerminar.unref?.();
}

const falta = () => etiqueta('Falta', 'falta', 'FALTA: no se anotó');

function estadoCampana(p) {
  if (p.estado === 'toca_medir') return h('span', { class: 'rojo' }, icono('i-alto'), ` ${p.estado_texto}`);
  if (p.estado === 'medido') return h('span', { class: 'verde' }, icono('i-seguro'), ` ${p.estado_texto}`);
  return h('span', { class: p.estado === 'sin_fin' ? 'ambar' : null }, p.estado_texto);
}

/** CO-52: «Resultado tras pagar»: una fila por campaña; el formulario sale cuando toca medir (o después). */
function resultadoTrasPagar(pagados, ctx) {
  releerAlTerminar(pagados, ctx);
  const titulo = h('h3', { class: 'chico' }, `Resultado tras pagar (${pagados.length})`);
  if (!pagados.length) return h('div', { class: 'pila' }, titulo, h('p', { class: 'tenue chico' }, 'Cuando pulses «Le puse publicidad», aquí sale la campaña con la cuenta hasta su fin.'));
  return h('div', { class: 'pila' }, titulo,
    h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
      h('caption', { class: 'solo-lector' }, 'Campañas de publicidad pagadas'),
      h('thead', {}, h('tr', {}, ...['Video', 'Tipo', 'Monto', 'Hora de pago', 'Duración', 'Fin de la campaña', 'Cuenta regresiva', 'Estado', 'Deshacer'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...pagados.map((p) => h('tr', {},
        h('td', {}, h('strong', { class: 'mono' }, p.id_video)),
        h('td', { class: 'chico' }, p.tipo ?? falta()),
        h('td', {}, p.monto === null ? falta() : `${num(p.monto)} ${p.moneda}`),
        h('td', {}, p.pagado_en ? fechaHora(p.pagado_en) : falta()),
        h('td', {}, p.duracion_h === null ? falta() : `${p.duracion_h} h`),
        h('td', {}, p.fin ? fechaHora(p.fin) : falta()),
        h('td', { class: 'chico' }, p.fin && p.estado !== 'medido' ? cuenta(p.fin, 'fin') : '—'),
        h('td', {}, estadoCampana(p)),
        h('td', {}, h('button', { type: 'button', class: 'boton chico fantasma', dataset: { foco: `deshacer-${p.id}` }, 'aria-label': `Deshacer «Le puse publicidad» de ${p.id_video}`, onclick: () => ctx.hacer('publicidad.deshacer', { id: p.id }, `${p.id_video}: decisión deshecha.`) }, 'Deshacer'))))))),
    ...pagados.map((p) => {
      if (p.estado === 'en_curso') return h('p', { class: 'tenue chico' }, `${p.id_video}: el formulario del resultado se habilita cuando termine la campaña (${fechaHora(p.fin)}).`);
      if (p.estado === 'medido') return h('details', { class: 'sub-seccion' }, h('summary', { class: 'boton fantasma chico' }, `Corregir el resultado de ${p.id_video}`), h('div', { class: 'mt' }, formularioResultado(p, ctx)));
      return h('article', { class: 'tarjeta pila' }, h('h4', { class: 'mono chico' }, p.id_video), formularioResultado(p, ctx));
    }));
}

function candidatos(t, ctx) {
  const d = t.publicidad.decision;
  const c = t.publicidad.candidatos;
  const res = t.publicidad.resultados;
  const rec = d.candidatos.find((x) => x.id_video === d.recomendado);
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'pub-t' },
    h('h2', { id: 'pub-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Candidatos a publicidad'),
    h('p', { class: 'aviso-fijo' }, icono('i-aviso'), ` ${d.aviso}`),
    h('p', { class: 'tenue chico' }, `Un video entra 48 h después de publicado (día 2) y sale al día 7, o un día antes de su fecha límite de valor si llega antes. Cuando su ventana termina, ya no da avisos: queda en el historial con el motivo. Se recomienda si tiene fila medida a 48 h, no tiene pocas vistas y su puntaje llega a ${d.puntaje_minimo} de 100 (valor estimado). El planner no paga ni entra a TikTok.`),
    h('p', { class: 'candidato-titulo', dataset: { ninguno: !rec } }, h('strong', {}, d.titulo), rec ? h('span', {}, ' · ', cuenta(rec.limite, 'pagar')) : null),
    // 1/12/2026: ventana corta antes del día 2 = ámbar («Medio»); ya dentro o sin ventana = rojo («Alto»).
    ...d.avisos_ventana.map((a) => (a.nivel === 'medio' ? h('p', { class: 'ambar' }, icono('i-aviso'), ` ${a.texto}`) : h('p', { class: 'rojo' }, icono('i-alto'), ` ${a.texto}`))),
    d.candidatos.length ? h('div', { class: 'pila' }, ...d.candidatos.map((x) => tarjetaCandidato(x, d, ctx))) : h('p', { class: 'vacio' }, 'Ningún video está hoy entre su día 2 y su límite de pago.'),
    d.esperando.length ? h('div', { class: 'pila' }, h('h3', { class: 'chico' }, `Entran pronto (${d.esperando.length})`),
      h('ul', { class: 'lista-simple chico' }, ...d.esperando.map((x) => h('li', {}, h('span', { class: 'mono' }, x.id_video), ` · entra el ${fechaHora(x.entra)} · límite ${fechaHora(x.limite)}`, x.ventana !== 'normal' ? h('span', { class: x.ventana === 'nula' ? 'rojo' : 'ambar' }, ` · ventana ${x.ventana}`) : null)))) : null,
    h('div', { class: 'pila' }, resultadoTrasPagar(d.pagados, ctx),
      res.length ? h('div', { class: 'tabla-envoltura' }, h('table', { class: 'tabla' },
        h('caption', { class: 'solo-lector' }, 'Resultados anotados tras pagar publicidad'),
        h('thead', {}, h('tr', {}, ...['Video', 'Inicio', 'Gasto', 'Vistas pagadas', 'Seguidores nuevos', 'Costo por seguidor', 'Comparación'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, ...res.map((r) => h('tr', {}, h('td', { class: 'mono' }, r.id_video), h('td', {}, fechaHora(r.fecha_inicio_publicidad)), h('td', {}, r.gasto === null ? '—' : `${num(r.gasto)} ${r.moneda}`), h('td', {}, r.vistas_pagadas === null ? '—' : String(r.vistas_pagadas)), h('td', {}, r.seguidores_nuevos === null ? '—' : String(r.seguidores_nuevos)), h('td', {}, r.costo_por_seguidor === null ? '—' : `${num(r.costo_por_seguidor)} ${r.moneda}`), h('td', { class: 'chico' }, r.comparacion)))))) : null),
    h('details', { class: 'sub-seccion' }, h('summary', { class: 'boton fantasma chico' }, `Historial (${d.historial.length})`),
      d.historial.length ? h('ul', { class: 'lista-simple mt' }, ...d.historial.map((x) => h('li', { class: 'fila entre' },
        h('span', {}, h('strong', { class: 'mono' }, x.id_video), h('span', { class: x.tipo === 'descartado' ? null : 'tenue' }, ` · ${x.texto}`),
          x.tipo === 'vencido' ? null : h('span', { class: 'tenue chico' }, x.decision ? ` · ${fechaHora(x.decision.fecha)}${x.decision.motivo ? ` · ${may(x.decision.motivo)}` : ''}` : ` · Límite: ${fechaHora(x.limite)}`)),
        x.tipo === 'descartado' ? h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('publicidad.deshacer', { id: x.id }, `${x.id_video}: decisión deshecha.`) }, 'Deshacer') : null))) : h('p', { class: 'tenue chico mt' }, 'Nada en el historial.')),
    h('details', { class: 'sub-seccion' }, h('summary', { class: 'boton fantasma chico' }, 'Todos los videos medidos (regla de siempre)'),
      c.estado === 'faltan_datos'
        ? h('p', { class: 'vacio mt' }, `${c.mensaje}. Hoy hay ${c.medidos} con medición a 48 h.`)
        : h('div', { class: 'tabla-envoltura mt' }, h('table', { class: 'tabla' },
          h('caption', { class: 'solo-lector' }, 'Videos medidos, de mayor a menor puntaje'),
          h('thead', {}, h('tr', {}, ...['Video', 'Vistas', 'Puntaje', 'Razones'].map((x) => h('th', { scope: 'col' }, x)))),
          h('tbody', {}, ...c.candidatos.map((x) => h('tr', {},
            h('td', {}, h('strong', { class: 'mono' }, x.id_video), x.pocas_vistas ? h('div', {}, etiqueta('Pocas vistas', 'falta', x.motivo)) : null),
            h('td', { class: 'mono' }, String(x.vistas)),
            h('td', { class: 'mono' }, x.pocas_vistas ? '—' : `${x.puntaje} de 100`),
            h('td', {}, h('ul', { class: 'chico' }, ...x.razones.map((r) => h('li', {}, r)), x.pocas_vistas ? h('li', { class: 'ambar' }, `${x.motivo}: no se recomienda.`) : null)))))))));
}

/** Revisor de reglas para un textarea dado (lo usa la lista de publicación dentro de cada pieza). */
export function panelRevisor(textarea, casillaIA) {
  const salida = h('div', { class: 'pila', 'aria-live': 'polite' });
  return h('div', { class: 'pila' },
    h('div', {}, h('button', { type: 'button', class: 'boton chico', onclick: async () => {
      try { mostrarRevision(salida, (await accion('reglas.revisar', { texto: textarea.value, esDescripcion: true, casillaIA: casillaIA() })).resultado); } catch (e) { avisar(e.message, 'error'); }
    } }, 'Revisar las reglas del texto')),
    salida);
}

function mostrarRevision(salida, r) {
  rellenar(salida,
    r.archivo ? h('p', { class: 'tenue chico' }, `Revisado: ${r.archivo} (${r.caracteres} caracteres)`) : null,
    r.errores.length ? h('div', { class: 'pila' }, h('strong', { class: 'rojo' }, `${r.errores.length} error(es)`), h('ul', {}, ...r.errores.map((e) => h('li', { class: 'rojo' }, `Línea ${e.linea}: «${e.palabra}». ${e.explicacion}.`, h('div', { class: 'tenue chico' }, e.fragmento))))) : h('p', { class: 'verde' }, icono('i-seguro'), ' Sin palabras prohibidas.'),
    r.avisos.length ? h('ul', { class: 'pila' }, ...r.avisos.map((a) => h('li', { class: 'ambar' }, a))) : null,
    h('p', { class: 'tenue chico' }, 'El revisor solo señala; la decisión es tuya.'));
}

function revisorSuelto(t) {
  const texto = h('textarea', { rows: 5, placeholder: 'Pega la descripción o el guion…', 'aria-label': 'Texto para revisar' });
  let ia = false;
  const ids = (t.importacion?.contenidos ?? []).map((c) => c.id);
  const contenido = seleccion(ids, ids.at(-1), { 'aria-label': `Contenido ${nombres().deVideo}` });
  const archivo = seleccion([['publicacion.md', 'publicacion.md'], ['guion.txt', 'guion.txt']], 'publicacion.md', { 'aria-label': 'Archivo' });
  const salida = h('div', { class: 'pila', 'aria-live': 'polite' });
  return h('div', { class: 'pila' },
    h('p', { class: 'tenue chico' }, 'Marca error: «favorito/a(s)» siempre; «cuota(s)», «apuesta(s)» y «apostar» salvo que estén negadas en la misma oración («Sin apuestas ni cuotas», «No es para apuestas»). Avisa si falta «Voz generada con IA», la cita «Datos: Sports Reference / FBref» con cifras de fútbol, las cinco etiquetas por opción o la casilla de IA.'),
    texto,
    casilla('La etiqueta de contenido de IA está marcada', { onchange: (e) => { ia = e.target.checked; } }),
    h('div', { class: 'fila' },
      h('button', { type: 'button', class: 'boton', onclick: async () => { try { mostrarRevision(salida, (await accion('reglas.revisar', { texto: texto.value, esDescripcion: true, casillaIA: ia })).resultado); } catch (e) { avisar(e.message, 'error'); } } }, 'Revisar el texto pegado'),
      // Ronda 8: en el modo de ejemplo no se leen archivos de otros proyectos.
      ...(modoEjemplo() ? [] : [h('span', { class: 'tenue chico' }, 'O un archivo de video (solo lectura):'), contenido, archivo,
        h('button', { type: 'button', class: 'boton', onclick: async () => { try { mostrarRevision(salida, (await enviar('/api/revisar-archivo', { id: contenido.value, archivo: archivo.value, casillaIA: ia })).resultado); } catch (e) { avisar(e.message, 'error'); } } }, 'Revisar el archivo')])),
    salida);
}
