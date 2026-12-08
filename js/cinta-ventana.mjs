// Ronda 8d: ventana de días de la Cinta de tiempo. Lógica pura (sin DOM): la usan nucleo/tablero.mjs (servidor)
// y web/js/vistas/cinta.mjs (pantalla), para que las dos calculen la misma ventana.
import { sumarDias } from './fechas.mjs';

/** Días que se ven normalmente y en ventanas angostas. */
export const CINTA_DIAS = 30;
export const CINTA_DIAS_ANGOSTA = 14;
/** Los botones mueven la ventana de 7 en 7 días. */
export const CINTA_PASO = 7;
/** La ventana empieza 2 días antes de hoy (como hasta la ronda 8c). */
export const CINTA_DIAS_ANTES = 2;
/**
 * Ancho mínimo legible de una columna de día, en px. Si con 30 días queda más angosta, se ven 14.
 * 28 px: el código de una barra de un solo día («B-81», 10 px) entra entero; con 22 px se cortaba.
 */
export const ANCHO_MIN_DIA = 28;

/**
 * Ventana de días. `desplazamiento` cuenta semanas (−1 = una semana antes, 0 = la de hoy, 1 = la siguiente).
 * @returns {{desde: string, hasta: string, dias: number, desplazamiento: number}}
 */
export function ventanaCinta(hoy, { desplazamiento = 0, dias = CINTA_DIAS } = {}) {
  const desde = sumarDias(hoy, CINTA_PASO * desplazamiento - CINTA_DIAS_ANTES);
  return { desde, hasta: sumarDias(desde, dias - 1), dias, desplazamiento };
}

/** Cuántos días se ven según el ancho (px) que queda para las columnas de los días. */
export function diasSegunAncho(anchoDias) {
  return anchoDias / CINTA_DIAS >= ANCHO_MIN_DIA ? CINTA_DIAS : CINTA_DIAS_ANGOSTA;
}

/**
 * Lo que se ve de la Cinta en una ventana, a partir de la Cinta completa (todas las piezas con fechas).
 * Un carril marcado `opcional` (Sin carril) solo sale si tiene algo en la ventana.
 */
export function recortarCinta(completa, v, hoy) {
  const dentro = (ini, fin) => Boolean(ini && fin && ini <= v.hasta && fin >= v.desde);
  return {
    desde: v.desde,
    hasta: v.hasta,
    dias: v.dias,
    desplazamiento: v.desplazamiento ?? 0,
    hoy,
    fijas: completa.fijas.filter((f) => f.fecha >= v.desde && f.fecha <= v.hasta),
    carriles: completa.carriles.map(({ opcional, ...c }) => ({
      ...c,
      piezas: c.piezas.filter((p) => dentro(p.inicio, p.fin)),
      tentativas: c.tentativas.filter((p) => dentro(p.inicio, p.fin)),
      opcional,
    })).filter((c) => c.piezas.length || c.tentativas.length || !c.opcional).map(({ opcional, ...c }) => c),
  };
}
