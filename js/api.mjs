// Cliente de la API local. Las escrituras llevan Content-Type JSON y X-Planner: 1.

async function respuesta(r) {
  const j = await r.json().catch(() => ({ ok: false, error: `respuesta ${r.status} sin JSON` }));
  if (!r.ok || !j.ok) throw new Error(j.error ?? `error ${r.status}`);
  return j;
}

export async function leerTablero() {
  return (await leerDatos()).tablero;
}

/** Tablero y marca de cambios (ronda 7). La misma ruta de siempre al abrir la pantalla. */
export async function leerDatos() {
  const j = await respuesta(await fetch('api/tablero.json', { cache: 'no-store' }));
  return { tablero: j.tablero, marca: j.marca ?? null };
}

/** Marca de cambios: {datos, registro}. Consulta liviana (ronda 7). */
export async function leerMarca() {
  const j = await respuesta(await fetch('api/version.json', { cache: 'no-store' }));
  return { datos: j.datos, registro: j.registro };
}

export async function enviar(ruta, cuerpo = {}) {
  throw new Error('Esta es una demo de solo lectura: los cambios no se guardan.');
}

export async function accion(nombre, datos = {}) {
  return enviar('/api/accion', { accion: nombre, datos });
}
