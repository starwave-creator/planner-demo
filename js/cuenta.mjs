// Ronda 9: cuenta regresiva en rojo («Faltan 2 d 6 h · pagar hasta el jue 3/12, 20:30») que se actualiza sola cada
// 30 s mientras la pantalla está abierta. Lógica pura (textoCuenta) + un reloj único que reescribe cada [data-cuenta].
import { h } from './dom.mjs';

const H = 3600000;
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

/** «jue 3/12, 20:30» en hora de Lima (UTC−5 fijo). */
export function diaHoraLima(ms) {
  const d = new Date(ms - 5 * H);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** «Faltan 2 d 6 h», «Faltan 5 h 10 min», «Faltan 12 min» o «Venció hace 3 h». */
export function faltan(limiteMs, ahoraMs) {
  const resto = limiteMs - ahoraMs;
  const fmt = (ms) => {
    const min = Math.floor(ms / 60000);
    const d = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60), mm = min % 60;
    return d ? `${d} d ${hh} h` : hh ? `${hh} h ${mm} min` : `${Math.max(mm, 0)} min`;
  };
  return resto > 0 ? `Faltan ${fmt(resto)}` : `Venció hace ${fmt(-resto)}`;
}

/** Texto completo: «Faltan 2 d 6 h · pagar hasta el jue 3/12, 20:30». */
export function textoCuenta(limiteIso, ahoraMs, verbo = 'pagar') {
  const l = Date.parse(limiteIso);
  if (!Number.isFinite(l)) return '';
  // CO-52: la cuenta hasta el fin de una campaña de publicidad.
  if (verbo === 'fin') return `${l > ahoraMs ? faltan(l, ahoraMs) : faltan(l, ahoraMs).replace(/^Venció/, 'Terminó')} · fin de la campaña el ${diaHoraLima(l)}`;
  return `${faltan(l, ahoraMs)} · ${verbo} hasta el ${diaHoraLima(l)}`;
}

let reloj = null;
function tic() {
  if (typeof document === 'undefined' || !document.querySelectorAll) return;
  for (const el of document.querySelectorAll('[data-cuenta]')) el.textContent = textoCuenta(el.dataset.cuenta, Date.now(), el.dataset.verbo || 'pagar');
}

/** Un <span> rojo con la cuenta; el reloj (uno solo para toda la app) lo reescribe cada 30 s. */
export function cuenta(limiteIso, verbo = 'pagar', ahoraMs = Date.now()) {
  if (!reloj && typeof setInterval === 'function' && typeof document !== 'undefined' && document.querySelectorAll) reloj = setInterval(tic, 30000);
  return h('span', { class: 'cuenta rojo', dataset: { cuenta: limiteIso, verbo } }, textoCuenta(limiteIso, ahoraMs, verbo));
}
