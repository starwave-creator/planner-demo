// 30/11: propuesta de «Fecha límite de valor» al registrar una publicación cuya pieza depende de un partido (un evento
// de las fechas fijas, en `fecha_fija.evento` o en `depende_de`). Se propone el siguiente partido de las fechas fijas
// posterior a la publicación, con su fuente. Lógica pura (sin DOM): la usa el formulario de la pieza
// (web/js/vistas/item.mjs) y la prueban los tests. Nunca guarda nada: Usuario la confirma o la cambia.
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?-05:00$/;

/** Fechas fijas de las que depende la pieza (por `fecha_fija.evento` o por `depende_de`). */
export function partidosDeLaPieza(item, fechasFijas = []) {
  const ids = new Set(fechasFijas.map((f) => f.id));
  return [...new Set([item?.fecha_fija?.evento, ...(item?.depende_de ?? [])].filter((x) => x && ids.has(x)))];
}

/**
 * null si la pieza no depende de ningún partido. Si depende: { depende, propuesta } con propuesta = { fecha, fuente,
 * evento, titulo } o null (y `motivo`: 'falta_fecha' si la fecha de publicación no es válida todavía, 'sin_partido' si
 * no hay partido posterior). Solo cuentan las fechas fijas con fecha y hora: sin hora no se inventa una.
 */
export function proponerFechaLimite({ item, fechasFijas = [], fechaPublicacion }) {
  const depende = partidosDeLaPieza(item, fechasFijas);
  if (!depende.length) return null;
  const t = Date.parse(fechaPublicacion ?? '');
  if (!FECHA_HORA.test(fechaPublicacion ?? '') || !Number.isFinite(t)) return { depende, propuesta: null, motivo: 'falta_fecha' };
  const siguiente = fechasFijas
    .filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.fecha ?? '') && /^\d{2}:\d{2}$/.test(f.hora ?? '') && String(f.fuente ?? '').trim())
    .map((f) => ({ f, fecha: `${f.fecha}T${f.hora}:00-05:00` }))
    .filter((x) => Date.parse(x.fecha) > t)
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))[0];
  if (!siguiente) return { depende, propuesta: null, motivo: 'sin_partido' };
  const { f, fecha } = siguiente;
  return { depende, propuesta: { fecha, fuente: `Fecha fija ${f.id} del planner: ${f.fuente}`.slice(0, 300), evento: f.id, titulo: f.titulo } };
}
