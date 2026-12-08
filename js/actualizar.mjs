// Ronda 7: la pantalla se actualiza sola cuando cambian los datos (por ejemplo, las ideas que escribe Asistente por el
// MCP). Mientras la pestaña está a la vista consulta GET /api/version cada 5 s, y en seguida al volver a la ventana.
// Si la marca cambió, pide el tablero (la misma ruta de siempre) y repinta solo la vista actual, sin tirar lo que
// Usuario está haciendo: espera si hay un campo con foco o con texto sin guardar, un diálogo o menú abierto, o el
// grafo ocupado (arrastre o cursor sobre un nodo). Sin WebSocket, sin SSE y sin red externa.
// Todo lo que depende del navegador entra por parámetros: así se prueba en Node (tests/ronda7.test.mjs).
import { h, rellenar } from './dom.mjs';
import { TEXTO_ACTUALIZACION as TX } from './textos.mjs';

/** Ritmo normal de consulta (ms). */
export const RITMO = 5000;
/** Espera máxima entre intentos cuando el servidor no responde (ms). */
export const ESPERA_MAX = 30000;
/** Fallos seguidos antes de mostrar el aviso «El planner no responde». */
export const FALLOS_AVISO = 3;
/** Tiempo bloqueado antes de mostrar «Hay cambios nuevos» con su botón (ms). */
export const BLOQUEO_AVISO = 20000;
/** Cuánto se ve «Se actualizó con cambios nuevos.» (ms). */
export const AVISO_DURA = 4000;
/** Pausa tras soltar un campo, cerrar un diálogo o quitar el cursor, antes de volver a probar (ms). */
export const PAUSA_LIBERAR = 300;

const RELOJ = { poner: (f, ms) => setTimeout(f, ms), quitar: (id) => clearTimeout(id), ahora: () => Date.now() };

/**
 * Consulta la marca y repinta cuando cambia.
 * @param {object} o
 * @param {() => Promise<{datos: string, registro: string}>} o.leerMarca GET /api/version
 * @param {() => Promise<{tablero: object, marca: object|null}>} o.leerDatos GET /api/tablero
 * @param {(tablero: object, info: {externo: boolean}) => void} o.aplicar repinta la vista actual conservando su estado
 * @param {() => string|null} o.motivoBloqueo null si se puede repintar ahora
 * @param {() => string} o.vistaActual id de la vista (el registro del MCP solo se mira en «ajustes»)
 * @param {(tipo: 'actualizado'|'pendiente'|'sin-respuesta'|null, motivo?: string|null) => void} o.avisar
 */
export function crearActualizador({ leerMarca, leerDatos, aplicar, motivoBloqueo = () => null, vistaActual = () => '', avisar = () => {}, documento, ventana, reloj = RELOJ }) {
  let conocida = { datos: null, registro: null };
  let temporizador = null, liberar = null;
  let activo = false, enCurso = false, forzarLuego = false, otraLuego = false;
  let fallos = 0, generacion = 0, propias = 0;
  let pendienteDesde = null, aviso = null;

  const visible = () => documento.visibilityState === 'visible';
  const retraso = () => (fallos ? Math.min(ESPERA_MAX, RITMO * 2 ** fallos) : RITMO);

  /** Un solo aviso por estado (no uno por intento). «Actualizado» es pasajero: se puede repetir. */
  const mostrar = (tipo, motivo = null) => {
    const clave = tipo ? `${tipo}:${motivo ?? ''}` : null;
    if (tipo !== 'actualizado' && clave === aviso) return;
    aviso = tipo === 'actualizado' ? null : clave;
    avisar(tipo, motivo);
  };

  const pararTemporizador = () => { if (temporizador !== null) reloj.quitar(temporizador); temporizador = null; };
  const programar = (ms) => {
    pararTemporizador();
    if (!activo || !visible()) return; // con la pestaña oculta no se consulta
    temporizador = reloj.poner(() => { temporizador = null; revisar(); }, ms);
  };

  const fallo = () => { fallos++; if (fallos >= FALLOS_AVISO) mostrar('sin-respuesta'); };
  const esperar = (motivo) => {
    const ahora = reloj.ahora();
    if (pendienteDesde === null) pendienteDesde = ahora;
    if (ahora - pendienteDesde >= BLOQUEO_AVISO) mostrar('pendiente', motivo);
  };
  const sinPendiente = () => { if (pendienteDesde !== null) { pendienteDesde = null; mostrar(null); } };

  /** Una vuelta: consulta la marca y, si cambió y nada lo impide, pide los datos y repinta. Devuelve true si repintó. */
  async function revisar({ forzar = false } = {}) {
    if (!activo) return false;
    // Nunca dos consultas a la vez: la que llega tarde espera a que termine la que está en curso.
    if (enCurso) { if (forzar) forzarLuego = true; else otraLuego = true; return false; }
    if (!visible()) { pararTemporizador(); return false; }
    enCurso = true;
    const gen = generacion;
    // Si la propia pantalla guardó algo mientras tanto, esta vuelta ya no vale (ese cambio ya se repintó).
    const vigente = () => gen === generacion && propias === 0;
    try {
      if (!vigente()) return false;
      let m;
      try { m = await leerMarca(); } catch { fallo(); return false; }
      if (fallos) { fallos = 0; if (aviso?.startsWith('sin-respuesta')) mostrar(null); }
      if (!vigente()) return false;
      const cambioDatos = m.datos !== conocida.datos;
      const cambioRegistro = m.registro !== conocida.registro && vistaActual() === 'ajustes';
      if (!cambioDatos && !cambioRegistro) { sinPendiente(); return false; } // nada cambió: ni datos ni repintado
      const antes = forzar ? null : motivoBloqueo();
      if (antes) { esperar(antes); return false; }
      let d;
      try { d = await leerDatos(); } catch { fallo(); return false; }
      if (!vigente()) return false;
      const despues = forzar ? null : motivoBloqueo(); // pudo empezar a escribir mientras llegaban los datos
      if (despues) { esperar(despues); return false; }
      const nueva = d.marca ?? m;
      const externo = nueva.datos !== conocida.datos;
      aplicar(d.tablero, { externo });
      conocida = { datos: nueva.datos, registro: nueva.registro };
      pendienteDesde = null;
      // Solo el cambio de datos que vino de fuera lleva aviso; el registro del MCP en Ajustes se repinta callado.
      if (externo) mostrar('actualizado'); else mostrar(null);
      return true;
    } finally {
      enCurso = false;
      // Si mientras tanto se pidió otra vuelta (por ejemplo, Usuario soltó el campo) y hay un cambio esperando, va ya.
      const otra = otraLuego && pendienteDesde !== null;
      otraLuego = false;
      if (forzarLuego) { forzarLuego = false; reloj.poner(() => revisar({ forzar: true }), 0); }
      else if (otra) reloj.poner(() => revisar(), 0);
      programar(retraso());
    }
  }

  const alCambiarVisibilidad = () => { if (visible()) revisar(); else pararTemporizador(); };
  const alVolver = () => { if (visible()) revisar(); };
  const alLiberar = () => {
    if (!activo || pendienteDesde === null) return;
    if (liberar !== null) reloj.quitar(liberar);
    liberar = reloj.poner(() => { liberar = null; revisar(); }, PAUSA_LIBERAR);
  };
  const LIBERAN = ['focusout', 'pointerup', 'pointerout', 'pointercancel'];

  return {
    /** Empieza a consultar. `marca`: la que trajo el tablero al abrir la pantalla. */
    iniciar(marca = null) {
      if (marca) conocida = { datos: marca.datos, registro: marca.registro };
      if (activo) return;
      activo = true;
      documento.addEventListener('visibilitychange', alCambiarVisibilidad);
      ventana.addEventListener('focus', alVolver);
      for (const t of LIBERAN) documento.addEventListener(t, alLiberar);
      documento.addEventListener('close', alLiberar, true); // el «close» de un diálogo no sube: se escucha al bajar
      programar(RITMO);
    },
    detener() {
      activo = false;
      pararTemporizador();
      if (liberar !== null) reloj.quitar(liberar);
      liberar = null;
      documento.removeEventListener('visibilitychange', alCambiarVisibilidad);
      ventana.removeEventListener('focus', alVolver);
      for (const t of LIBERAN) documento.removeEventListener(t, alLiberar);
      documento.removeEventListener('close', alLiberar, true);
    },
    revisar,
    /** «Actualizar ahora»: repinta aunque algo bloquee (lo pidió Usuario). */
    actualizarAhora: () => revisar({ forzar: true }),
    /** Cambios que hace la propia pantalla: no llevan aviso ni un segundo repintado. */
    propia: {
      empieza() { propias++; generacion++; },
      termina(marca = null) {
        propias = Math.max(0, propias - 1);
        generacion++;
        if (marca) { conocida = { datos: marca.datos, registro: marca.registro }; sinPendiente(); }
      },
    },
    get estado() {
      return { conocida: { ...conocida }, fallos, enCurso, pendiente: pendienteDesde !== null, aviso, retraso: retraso(), programado: temporizador !== null, activo };
    },
  };
}

// ───────────────────────── ¿se puede repintar ahora? ─────────────────────────
const TIPOS_TEXTO = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'number', 'password', 'date', 'time', 'datetime-local', 'month', 'week']);
const SIN_VALOR = new Set(['search', 'button', 'submit', 'reset', 'hidden', 'image']);

/**
 * ¿El control tiene algo escrito o elegido que no se guardó? Compara con su valor inicial (el del HTML). Las
 * búsquedas no cuentan (son filtros: su texto se conserva al repintar con data-conservar).
 */
export function sinGuardar(el) {
  if (el.disabled) return false;
  if (el.tagName === 'SELECT') {
    const op = [...(el.options ?? [])];
    if (el.multiple) return op.some((o) => o.selected !== o.defaultSelected);
    if (!op.length) return false;
    let inicial = -1;
    op.forEach((o, i) => { if (o.defaultSelected) inicial = i; });
    if (inicial === -1) inicial = Math.max(0, op.findIndex((o) => !o.disabled));
    return el.selectedIndex !== inicial;
  }
  const tipo = String(el.type ?? 'text').toLowerCase();
  if (SIN_VALOR.has(tipo)) return false;
  if (tipo === 'checkbox' || tipo === 'radio') return el.checked !== el.defaultChecked;
  return el.value !== el.defaultValue;
}

/**
 * Motivo para esperar, en este orden: texto sin guardar o un campo de texto, selector o área con foco; diálogo o
 * menú abierto; la vista ocupada (el grafo). null = se puede repintar. «Sin guardar» va primero para que el aviso
 * diga que «Actualizar ahora» borraría lo escrito.
 */
export function motivoBloqueo({ documento, raiz, ocupada = () => false }) {
  for (const el of raiz.querySelectorAll('input, textarea, select')) if (sinGuardar(el)) return 'sin-guardar';
  const a = documento.activeElement;
  if (a && (a.isContentEditable || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || (a.tagName === 'INPUT' && TIPOS_TEXTO.has(String(a.type ?? '').toLowerCase())))) return 'foco';
  if (documento.querySelector('dialog[open], .menu[popover]')) return 'dialogo';
  if (ocupada()) return 'grafo';
  return null;
}

// ───────────────────────── conservar el estado de la vista al repintar ─────────────────────────
const ENFOCABLES = 'a[href], button, input, select, textarea, summary, [tabindex]';

/** Clave estable de un control para volver a encontrarlo después de repintar. */
export function claveFoco(el) {
  if (el.id) return `#${el.id}`;
  if (el.dataset?.foco) return `foco:${el.dataset.foco}`;
  if (el.dataset?.id) return `nodo:${el.dataset.id}`;
  const nombre = el.getAttribute?.('aria-label') ?? String(el.textContent ?? '').trim().slice(0, 80);
  return `${el.tagName}|${el.getAttribute?.('href') ?? ''}|${nombre}`;
}

/** Foto del estado: desplazamiento de la página, elementos con data-conservar (scroll, abierto, texto) y el foco. */
export function capturarEstado({ documento, ventana, raiz }) {
  const activo = documento.activeElement;
  let foco = null;
  if (activo && activo !== documento.body && raiz.contains(activo)) {
    const clave = claveFoco(activo);
    const iguales = [...raiz.querySelectorAll(ENFOCABLES)].filter((x) => claveFoco(x) === clave);
    foco = { clave, indice: Math.max(0, iguales.indexOf(activo)), seccion: activo.closest?.('[aria-labelledby]')?.getAttribute('aria-labelledby') ?? null, enPrincipal: Boolean(activo.closest?.('main')) };
  }
  const conservar = [...raiz.querySelectorAll('[data-conservar]')].map((el) => ({
    clave: el.dataset.conservar,
    scroll: el.scrollTop ?? 0,
    abierto: el.tagName === 'DETAILS' ? Boolean(el.open) : undefined,
    valor: el.tagName === 'INPUT' ? el.value : undefined,
  }));
  return { x: ventana.scrollX ?? 0, y: ventana.scrollY ?? 0, foco, conservar };
}

/**
 * Deja la vista como estaba: texto de las búsquedas, detalles abiertos, scroll de cada zona, el foco (o, si el
 * control ya no existe, el título de su sección; nunca el inicio de la página) y el desplazamiento de la página.
 */
export function restaurarEstado(e, { documento, ventana, raiz, principal = null }) {
  for (const c of e.conservar) {
    const el = raiz.querySelector(`[data-conservar="${globalThis.CSS?.escape ? CSS.escape(c.clave) : c.clave}"]`);
    if (!el) continue;
    if (c.valor !== undefined && el.value !== c.valor) {
      el.value = c.valor;
      el.dispatchEvent?.(new Event('input', { bubbles: true })); // la búsqueda vuelve a filtrar su lista
    }
    if (c.abierto !== undefined) el.open = c.abierto;
    if (c.scroll) el.scrollTop = c.scroll;
  }
  const f = e.foco;
  if (f) {
    const iguales = [...raiz.querySelectorAll(ENFOCABLES)].filter((x) => claveFoco(x) === f.clave);
    const destino = iguales.length ? iguales[Math.min(f.indice, iguales.length - 1)] : null;
    if (destino) destino.focus({ preventScroll: true });
    else {
      const titulo = f.seccion ? documento.getElementById(f.seccion) : null;
      if (titulo && titulo.isConnected !== false && raiz.contains(titulo)) {
        if (!titulo.hasAttribute('tabindex')) titulo.setAttribute('tabindex', '-1');
        titulo.focus({ preventScroll: true });
      } else if (f.enPrincipal) principal?.focus({ preventScroll: true });
    }
  }
  ventana.scrollTo(e.x, e.y);
}

// ───────────────────────── el aviso (una línea con role="status") ─────────────────────────
/**
 * Pinta el aviso en `zona` (un elemento con role="status" que ya existe en la página). Sin sonido y sin animación.
 * Devuelve la función `avisar(tipo, motivo)` que usa el actualizador.
 */
export function crearAviso(zona, { alActualizar = () => {}, alPerderFoco = () => {}, documento = globalThis.document, reloj = RELOJ } = {}) {
  let quitar = null;
  const pintar = (...hijos) => {
    const teniaFoco = Boolean(documento?.activeElement && zona.contains(documento.activeElement));
    rellenar(zona, ...hijos);
    if (teniaFoco && !zona.contains(documento.activeElement)) alPerderFoco(); // el botón se fue: el foco no se pierde
  };
  return (tipo, motivo = null) => {
    if (quitar !== null) { reloj.quitar(quitar); quitar = null; }
    if (tipo) zona.dataset.tipo = tipo; else delete zona.dataset.tipo;
    if (!tipo) { pintar(); return; }
    if (tipo === 'actualizado') {
      pintar(h('p', {}, TX.actualizado));
      quitar = reloj.poner(() => { quitar = null; delete zona.dataset.tipo; pintar(); }, AVISO_DURA);
      return;
    }
    if (tipo === 'pendiente') {
      pintar(h('p', {}, TX.pendiente),
        motivo === 'sin-guardar' ? h('p', { class: 'chico' }, TX.sin_guardar) : null,
        h('button', { type: 'button', class: 'boton chico', onclick: () => alActualizar() }, TX.boton));
      return;
    }
    pintar(h('p', {}, TX.sin_respuesta));
  };
}
