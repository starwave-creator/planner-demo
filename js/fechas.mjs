// Fechas para la interfaz: Intl.DateTimeFormat con es-PE y America/Lima.
// La fecha corta NO termina en punto («vie, 27 nov»): así una frase que termina en fecha lleva un solo punto.
const ZONA = 'America/Lima';
const aInstante = (dia) => new Date(`${dia}T12:00:00-05:00`);
const fCorta = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, weekday: 'short', day: 'numeric', month: 'short' });
const fMuyCorta = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: 'numeric', month: 'short' });
const fLarga = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' });
const fNum = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: '2-digit', month: '2-digit' });
const fDiaSem = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, weekday: 'narrow' });
const fFechaHora = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const sinPuntoFinal = (t) => t.replace(/\.$/, '');
const mayuscula = (t) => (t ? t[0].toLocaleUpperCase('es-PE') + t.slice(1) : t);

/** «vie, 27 nov» (sin punto final). */
export const corta = (dia) => (dia ? sinPuntoFinal(fCorta.format(aInstante(dia))) : '—');
/** «27 nov» (sin punto final). */
export const muyCorta = (dia) => (dia ? sinPuntoFinal(fMuyCorta.format(aInstante(dia))) : '—');
/** «Viernes, 27 de noviembre» (con mayúscula inicial para usarla sola). */
export const larga = (dia) => (dia ? mayuscula(fLarga.format(aInstante(dia))) : '—');
export const num = (dia) => (dia ? fNum.format(aInstante(dia)) : '—');
export const letraDia = (dia) => fDiaSem.format(aInstante(dia)).toUpperCase();
export const fechaHora = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? String(iso) : sinPuntoFinal(fFechaHora.format(d)); };
export const diaNum = (dia) => Number(dia.slice(8, 10));
export const finDeSemana = (dia) => { const d = aInstante(dia).getUTCDay(); return d === 0 || d === 6; };

export function sumarDias(dia, n) {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}
export function difDias(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
export const horas = (h) => (h === null || h === undefined ? '—' : `${String(Math.round(h * 100) / 100).replace('.', ',')} h`);
/** Rango corto: «2 dic → 9 dic». */
export const rango = (a, b) => (a === b ? muyCorta(a) : `${muyCorta(a)} → ${muyCorta(b)}`);
