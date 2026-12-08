// Textos visibles (con mayúscula inicial) para las claves internas. El navegador no carga nucleo/: van aquí.
export const ETIQUETA_ESTADO = { idea: 'Idea', 'por hacer': 'Por hacer', 'en curso': 'En curso', bloqueado: 'Bloqueado', hecho: 'Hecho' };
export const ESTADOS = Object.keys(ETIQUETA_ESTADO);
export const ETIQUETA_ETAPA = { 'sin empezar': 'Sin empezar', 'en curso': 'En curso', hecha: 'Hecha', omitida: 'Omitida' };
export const ESTADOS_ETAPA = Object.keys(ETIQUETA_ETAPA);
/** Opciones del pilar de una pieza: la lista de pilares (datos/pilares.json, viene en t.grafo.pilares) y «Sin pilar». */
export const opcionesPilar = (pilares = [], actual = null) => [
  ['', 'Sin pilar'],
  ...pilares.map((p) => [p.id, p.nombre]),
  ...(actual && !pilares.some((p) => p.id === actual) ? [[actual, actual]] : []),
];
export const CARRILES_CON_PILAR = ['videos', 'web'];
export const RIESGOS = ['Seguro', 'Riesgo medio', 'Riesgo alto', 'Crítico'];
export const ETIQUETA_VERIFICADO = { sí: 'Sí', no: 'No', 'no aplica': 'No aplica' };
export const ETIQUETA_RESPONSABLE = { 'Asistente': 'Asistente', Usuario: 'Usuario', ambos: 'Ambos' };
export const ETIQUETA_BLOQUEO = { dato: 'Falta un dato', evento: 'Espera un evento' };
export const AYUDA_BLOQUEO = { dato: 'No reserva horas en el plan hasta que se desbloquee.', evento: 'Sigue con su reserva tentativa en el plan (por ejemplo, el resultado de un partido).' };
export const ETIQUETA_BANDEJA = { 'sin clasificar': 'Sin clasificar', 'a proyecto': 'A proyecto', 'al grafo': 'Al grafo', descartada: 'Descartada' };
export const FORMATOS = [['', 'FALTA'], ['resumen', 'Resumen'], ['gancho', 'Gancho'], ['presentacion', 'Presentación']];
export const ETIQUETA_FORMATO = Object.fromEntries(FORMATOS.filter(([v]) => v));
export const ETIQUETA_PRIORIDAD = { obligatorio: 'Obligatorio', deseable: 'Deseable', futuro: 'Futuro' };
export const TIEMPO_ESTIMADO = 'Tiempo estimado';
/** Ronda 7: avisos de la actualización automática (una sola línea, role="status"). */
export const TEXTO_ACTUALIZACION = {
  actualizado: 'Se actualizó con cambios nuevos.',
  pendiente: 'Hay cambios nuevos.',
  sin_guardar: 'Si actualizas ahora, se borra lo que escribiste y no guardaste.',
  boton: 'Actualizar ahora',
  sin_respuesta: 'El planner no responde. Sigo intentando.',
};

/**
 * Ronda 8: nombre visible, una sola fuente. Normal: «Usuario» (todo igual que siempre). Modo de ejemplo (el servidor
 * manda `modo: 'ejemplo'` en el tablero): «Usuario», con su gramática («Horas del usuario hoy», «Responsable: Usuario»),
 * y los otros proyectos sin su nombre.
 */
const NOMBRES = {
  normal: { persona: 'Usuario', de: 'de Usuario', por: 'por Usuario', deLab: 'de laboratorio', deVideo: 'de video' },
  ejemplo: { persona: 'Usuario', de: 'del usuario', por: 'por el usuario', deLab: 'del proyecto web', deVideo: 'del proyecto de videos' },
};
let modoActual = 'normal';
/** Lo llama app.mjs con el `modo` de cada tablero que llega. */
export function usarModo(modo) { modoActual = modo === 'ejemplo' ? 'ejemplo' : 'normal'; }
export const modoEjemplo = () => modoActual === 'ejemplo';
/** Formas del nombre visible para el modo actual: persona, de, por, deLab, deVideo. */
export const nombres = () => NOMBRES[modoActual];
/** Textos que solo salen en el modo de ejemplo. */
export const TEXTO_EJEMPLO = {
  datos: 'Datos de ejemplo (inventados)',
  fuente_fijas: 'Fechas de ejemplo. El planner no guarda resultados.',
  sin_otros: 'Modo de ejemplo: no se leen otros proyectos, ni rutas, ni el archivo de métricas.',
  rutas_titulo: 'Rutas de solo lectura',
};

/** Ronda 8: fechas puestas a mano en el diálogo de la pieza (todos los carriles). */
export const TEXTO_FECHAS = {
  titulo: 'Fechas de la pieza',
  inicio: 'Inicio',
  fin: 'Fin',
  tentativa: 'Tentativa',
  ayuda_tentativa: 'Márcala si la fecha todavía puede moverse.',
  guardar: 'Guardar fechas',
  borrar: 'Borrar fechas',
  manual: 'Puestas a mano: el cálculo automático no las cambia.',
  auto: 'Automáticas: salen del plan. Si pones una fecha, manda la tuya.',
  sin_fecha: 'Sin fecha: la pieza no tiene etapas planificadas. Puedes ponerla a mano.',
  calculo: 'El cálculo automático diría',
  ayuda: 'Puedes poner solo el inicio o solo el fin. Al borrarlas, la pieza vuelve al cálculo automático.',
  falta: 'Escribe el inicio, el fin o los dos.',
  orden: 'El fin no puede ser antes del inicio.',
  guardadas: 'Fechas guardadas.',
  borradas: 'Fechas borradas: la pieza vuelve al cálculo automático.',
  linea: 'Fechas puestas a mano',
  aviso_tentativa: 'Fecha tentativa puesta a mano',
  puesta: 'Fecha puesta a mano',
};

/** Ronda 8b: «Hoy» sin olvidos (lo atrasado y lo que está en curso sin etapa abierta). */
export const TEXTO_HOY = {
  atrasado: 'Atrasado',
  ayuda_atrasado: 'Ya debía estar hecho. Ábrelo y decide: hacerlo, moverlo o cerrarlo.',
  atrasada: 'Atrasada',
  fin_paso: 'Su fin era el',
  etapa_fijada: 'Etapa fijada para el',
  sin_etapa: 'En curso sin etapa abierta',
  aviso_sin_etapa: 'Agrega una etapa o márcala hecha',
  siguiente: 'Siguiente acción',
  abrir: 'Abrir',
  responsable: 'Responsable',
};

/** Ronda 8c: Cinta compacta (4 filas por carril) y la pastilla «+N más» cuando hay más de 4 piezas a la vez. */
export const TEXTO_CINTA = {
  mas: (n) => `+${n} más`,
  mas_desc: (n, ini, fin, ids) => `${n} piezas más del ${ini} al ${fin}, que no caben en las 3 filas: ${ids}. Abre la lista`,
  mas_titulo: (n, carril) => `${n} piezas más en ${carril}`,
  mas_ayuda: (ini, fin) => `Del ${ini} al ${fin} hay más de 3 piezas a la vez en este carril. Estas no caben en la cinta:`,
  abrir: 'Abrir',
  vacio: 'Nada planificado en estos días.',
  // Ronda 8d: moverse por fechas (de 7 en 7 días) sin cambiar cuántos días se ven.
  mover: 'Moverse por fechas',
  anterior: 'Semana anterior',
  hoy: 'Hoy',
  siguiente: 'Semana siguiente',
  hoy_desc: 'Volver a la semana de hoy',
  carril: 'Carril',
  // Ronda 8e: barra que sigue fuera de la ventana (va al final de su descripción, después de sus fechas completas).
  sigue: (antes, despues) => `continúa fuera de la vista, ${antes && despues ? 'antes y después' : antes ? 'antes' : 'después'} de estos días`,
};

/** Ronda 8d: nombre corto del carril cuando la Cinta es angosta (el nombre completo va en `title`). */
export const NOMBRE_CORTO_CARRIL = { infra: 'Infraestr.' };

/** Ronda 8b: el Tablero muestra todo; la casilla de los 14 días es opcional y viene apagada. */
export const TEXTO_TABLERO = {
  solo_proximos: (dias) => `Solo lo de los próximos ${dias} días`,
  vacio_filtro: (dias) => `Nada con fechas en los próximos ${dias} días.`,
  vacio: 'Nada activo en este carril.',
};

/** Primera letra en mayúscula (sin tocar el resto). */
export const capitalizar = (t) => (typeof t === 'string' && t ? t[0].toLocaleUpperCase('es-PE') + t.slice(1) : t);
