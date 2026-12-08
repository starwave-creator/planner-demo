// Grafo de temas (ronda 3, ajustado en la ronda 4): un grupo de color por pilar con su cartel, líneas finas de
// parentesco dentro de cada grupo, temas en una columna central y puentes brillantes en los cruces activos. La
// disposición viene calculada del servidor (determinista); aquí solo se dibuja con SVG propio.
// Ronda 5: una fila de dos contenedores del mismo alto (--alto-grafo en app.css) que entra en la ventana con la
// cabecera: a la izquierda «Elegir un cruce» (listas arriba y el resultado, que se desplaza por dentro); a la derecha
// el grafo, con los botones de zoom dentro (arriba a la derecha) y la leyenda en una franja abajo. Zoom solo con
// botones (la rueda baja la página). Debajo, «Agregar un concepto» y «Tus temas» en dos columnas y la tabla
// equivalente. Todos los textos del dibujo van en una capa de etiquetas encima de los nodos.
// Ronda 6: entre la fila grande y «Agregar un concepto», la sección «Cruces guardados» (una fila por cruce con sus
// ideas dentro; reemplaza a «Ideas del grafo»). El contador «Cruces en cola: N» es un botón que lleva a ella. En el
// dibujo, nombre fijo solo para conceptos con un cruce activo (máximo 8, ver nucleo/grafo.mjs); los ★ sin cruce
// activo solo llevan la estrella. Mientras sale la píldora de un nodo, su nombre fijo y su guía se ocultan.
import { h, s, icono, campo, avisar, copiar, dialogo, rellenar, etiqueta } from '../dom.mjs';
import { fechaHora } from '../fechas.mjs';
import { ETIQUETA_FORMATO } from '../textos.mjs';
import { trazoForma, trazoEstrella, RAYA_ESTADO } from '../formas.mjs';
import { cabecera } from './comun.mjs';

const vista = { tema: null, concepto: null, zoom: 1, x: 0, y: 0 };
// Ronda 7: mientras Usuario arrastra el dibujo o tiene el cursor sobre un nodo (con su píldora), la pantalla no se
// repinta sola. `vista` vive fuera de la pantalla: tema, concepto, zoom y desplazamiento siguen igual al repintar.
const ocupado = { arrastre: false, encima: false };
export const grafoOcupado = () => ocupado.arrastre || ocupado.encima;
/** Descripción fija de la pantalla (ronda 5): sin cifras, porque las cifras cambian. */
export const DESCRIPCION = 'Elige un tema y un concepto para armar un cruce. Los cruces guardados esperan ideas de video.';
const LINEA_CRUCE = { en_cola: 'línea punteada', con_propuestas: 'línea discontinua larga', explorado: 'línea sólida' };
const ZOOM = { min: 1, max: 4 };
const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const clave = (t, c) => `${t}|${c}`;
const hash = (t) => { let x = 2166136261; for (let i = 0; i < t.length; i++) x = Math.imul(x ^ t.charCodeAt(i), 16777619) >>> 0; return x; };

/** Estado de un cruce cualquiera (los que no están en la lista de activos están «Sin explorar»). */
function cruceElegido(g, tema, concepto) {
  const k = clave(tema.id, concepto.id);
  return g.cruces.find((c) => c.clave === k) ?? { clave: k, tema: tema.id, concepto: concepto.id, titulo: `${tema.nombre} × ${concepto.nombre}`, estado: 'sin_explorar', texto: 'Sin explorar', propuestas: 0, aceptadas: 0, puntaje: g.puntos[k] ?? null, verificado: Boolean(concepto.verificado) };
}

/**
 * «Mejores cruces sin explorar»: solo «Sin explorar», por puntos, con desempate fijo (no alfabético) y variedad:
 * máximo 1 por concepto y 2 por tema (salvo la dimensión que ya está elegida), y `max` filas.
 */
export function mejoresCruces(g, { tema = null, concepto = null } = {}, max = 5) {
  const activos = new Set(g.cruces.map((c) => c.clave));
  const lista = [];
  for (const t of g.temas) {
    if (tema && t.id !== tema) continue;
    for (const c of g.conceptos) {
      if (concepto && c.id !== concepto) continue;
      const k = clave(t.id, c.id);
      if (!activos.has(k)) lista.push({ clave: k, tema: t.id, concepto: c.id, titulo: `${t.nombre} × ${c.nombre}`, puntaje: g.puntos[k] ?? 0, estado: 'sin_explorar' });
    }
  }
  lista.sort((a, b) => b.puntaje - a.puntaje || hash(a.clave) - hash(b.clave) || (a.clave < b.clave ? -1 : 1));
  const porTema = new Map(), porConcepto = new Map(), out = [];
  for (const x of lista) {
    if (out.length >= max) break;
    if (!concepto && (porConcepto.get(x.concepto) ?? 0) >= 1) continue;
    if (!tema && (porTema.get(x.tema) ?? 0) >= 2) continue;
    out.push(x);
    porConcepto.set(x.concepto, (porConcepto.get(x.concepto) ?? 0) + 1);
    porTema.set(x.tema, (porTema.get(x.tema) ?? 0) + 1);
  }
  return out;
}

// El alto de la columna del grafo se calcula desde donde empieza la cuadrícula (ver .grafo-dibujo en app.css).
let cuerpoActual = null;
function medirAlto() {
  const c = cuerpoActual;
  if (!c?.isConnected) return;
  c.style.setProperty('--grafo-arriba', `${Math.max(0, Math.round(c.getBoundingClientRect().top + window.scrollY))}px`);
}
globalThis.addEventListener?.('resize', medirAlto);

export function vistaGrafo(t, ctx) {
  const g = t.grafo;
  if (vista.tema && !g.temas.some((x) => x.id === vista.tema)) vista.tema = null;
  if (vista.concepto && !g.conceptos.some((x) => x.id === vista.concepto)) vista.concepto = null;
  // Zona de resultado: dentro del contenedor «Elegir un cruce», debajo de las listas; se desplaza por dentro.
  const resultado = h('div', { class: 'elegir-resultado', role: 'region', 'aria-label': 'Resultado de la elección', tabindex: '0', dataset: { conservar: 'grafo-resultado' } });
  ocupado.arrastre = false;
  ocupado.encima = false;
  const repintar = () => { pintarResultado(resultado, t, ctx, repintar); sincronizar(); };
  const elegir = eleccionDeCruce(t, resultado, repintar);
  const red = dibujarRed(t, repintar);
  const sincronizar = () => { elegir.sincronizar(); red.sincronizar(); };
  pintarResultado(resultado, t, ctx, repintar);
  const cuerpo = h('div', { class: 'grafo-cuerpo', estilo: { '--lienzo-ancho': g.red.lienzo.ancho, '--lienzo-alto': g.red.lienzo.alto } }, elegir.nodo, red.nodo);
  cuerpoActual = cuerpo;
  globalThis.requestAnimationFrame?.(medirAlto);
  globalThis.document?.fonts?.ready?.then(medirAlto);
  // Ronda 6: «Abrir» de un cruce guardado lo elige arriba y lleva la vista (y el foco) a «Elegir un cruce».
  const abrirCruce = (c) => { vista.tema = c.tema; vista.concepto = c.concepto; repintar(); llevarA(elegir.nodo, resultado); };
  const lista = crucesGuardados(t, ctx, abrirCruce);
  return h('div', { class: 'pila grafo-pantalla', estilo: { gap: 'var(--e-4)' } },
    cabecera('Grafo de temas', DESCRIPCION,
      // El contador lleva a la lista de cruces guardados (desplaza la página y pone el foco en su título).
      h('button', { type: 'button', class: 'contador-cola', title: 'Ir a «Cruces guardados»', onclick: () => llevarA(lista.nodo, lista.titulo, 'start') }, icono('i-bandeja'), `Cruces en cola: ${g.en_cola}`),
      h('button', { type: 'button', class: 'boton', onclick: () => pedirLote(ctx) }, icono('i-copiar'), 'Pedir ideas al chat'),
      h('button', { type: 'button', class: 'boton', onclick: () => importar(t, ctx) }, 'Importar respuesta')),
    g.aviso ? h('p', { class: 'alerta', dataset: { nivel: 'medio' } }, icono('i-aviso'), h('span', {}, g.aviso)) : null,
    cuerpo,
    lista.nodo,
    h('div', { class: 'grafo-inferior' }, conceptoNuevo(t, ctx), temas(t, ctx)),
    tablaAlternativa(t));
}

/** Desplaza la página hasta `destino` (sin animación si se pide movimiento reducido) y pone el foco en `foco`. */
function llevarA(destino, foco, bloque = 'nearest') {
  const reducido = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  foco.focus?.({ preventScroll: true });
  destino.scrollIntoView?.({ block: bloque, behavior: reducido ? 'auto' : 'smooth' });
}

// ───────────────────────── elegir un cruce propio ─────────────────────────
function eleccionDeCruce(t, resultado, repintar) {
  const g = t.grafo;
  const lista = (titulo, items, valor, alCambiar, grupoDe = null) => {
    const busca = h('input', { type: 'search', placeholder: `Buscar ${titulo.toLowerCase()}`, 'aria-label': `Buscar ${titulo.toLowerCase()} en la lista`, maxlength: 80, dataset: { conservar: `grafo-buscar-${normal(titulo)}` } });
    const sel = h('select', { 'aria-label': titulo });
    const llenar = () => {
      const q = normal(busca.value);
      const vistos = items.filter((x) => !q || normal(x.nombre).includes(q) || x.id === valor());
      const opcion = (x) => h('option', { value: x.id, selected: x.id === valor() }, x.nombre);
      // Conceptos agrupados por pilar: la opción lleva solo el nombre (así se corta menos).
      const orden = [...g.pilares.map((p) => p.nombre), 'Sin pilar'];
      const grupos = grupoDe ? orden.filter((n) => vistos.some((x) => grupoDe(x) === n)).map((n) => h('optgroup', { label: n }, ...vistos.filter((x) => grupoDe(x) === n).map(opcion))) : vistos.map(opcion);
      rellenar(sel, h('option', { value: '' }, `Elige un ${titulo.toLowerCase()} (${vistos.length})`), ...grupos);
      sel.value = valor() ?? '';
    };
    busca.addEventListener('input', llenar);
    sel.addEventListener('change', () => { alCambiar(sel.value || null); repintar(); });
    llenar();
    return { nodo: h('div', { class: 'campo elegir-campo' }, h('span', { class: 'campo-etiqueta' }, titulo), busca, sel), llenar };
  };
  const lt = lista('Tema', g.temas, () => vista.tema, (v) => { vista.tema = v; });
  const lc = lista('Concepto', g.conceptos, () => vista.concepto, (v) => { vista.concepto = v; }, (c) => c.pilar_nombre ?? 'Sin pilar');
  // Un solo contenedor (ronda 5): arriba, fijo, el título, las dos listas y «Limpiar»; debajo, el resultado.
  const nodo = h('section', { class: 'tarjeta elegir-cruce', 'aria-labelledby': 'elegir-t' },
    h('div', { class: 'elegir-fijo' },
      h('h2', { id: 'elegir-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Elegir un cruce'),
      h('div', { class: 'elegir-listas' }, lt.nodo, lc.nodo),
      h('div', {}, h('button', { type: 'button', class: 'boton fantasma chico', onclick: () => { vista.tema = null; vista.concepto = null; repintar(); } }, 'Limpiar'))),
    resultado);
  return { nodo, sincronizar: () => { lt.llenar(); lc.llenar(); } };
}

// ───────────────────────── leyenda ─────────────────────────
function leyenda(g) {
  const mini = (hijo) => { const el = s('svg', { viewBox: '0 0 20 20', class: 'leyenda-forma', 'aria-hidden': 'true' }); el.append(hijo); return el; };
  const forma = (p) => { const f = trazoForma(p.forma, 10, 10, 6); return s(f.etiqueta, { ...f.atributos, class: `forma pilar-${p.color} ${f.atributos.class ?? ''}`.trim() }); };
  const linea = (estado) => { const el = s('svg', { viewBox: '0 0 34 12', class: 'leyenda-linea', 'aria-hidden': 'true' }); el.append(s('line', { x1: 2, y1: 6, x2: 32, y2: 6, class: estado ? `puente estado-${estado}` : 'parentesco-muestra', 'stroke-dasharray': estado ? RAYA_ESTADO[estado] : null })); return el; };
  return h('div', { class: 'leyenda', role: 'list', 'aria-label': 'Leyenda del grafo' },
    h('span', { role: 'listitem' }, mini(s('circle', { class: 'tema-bola', cx: 10, cy: 10, r: 7.5 })), 'Tema (tamaño: cruces)'),
    ...g.pilares.map((p) => h('span', { role: 'listitem' }, mini(forma(p)), `${p.nombre} (${p.conceptos})`)),
    g.sin_pilar.length ? h('span', { role: 'listitem' }, mini(forma({ forma: 'aro', color: 'sin' })), `Sin pilar (${g.sin_pilar.length})`) : null,
    h('span', { role: 'listitem', class: 'tenue' }, '★ Ya usado en un video'),
    h('span', { role: 'listitem' }, linea(null), 'Parentesco (no es un cruce)'),
    h('span', { role: 'listitem' }, linea('en_cola'), 'En cola'),
    h('span', { role: 'listitem' }, linea('con_propuestas'), 'Con propuestas'),
    h('span', { role: 'listitem' }, linea('explorado'), 'Explorado (grosor: ideas aceptadas)'));
}

// ───────────────────────── la red ─────────────────────────
function dibujarRed(t, repintar) {
  const g = t.grafo;
  const { nodos, grupos, parentesco, puentes, lienzo } = g.red;
  const pos = new Map(nodos.map((n) => [n.id, n]));
  const svg = s('svg', { class: 'grafo-svg', viewBox: `0 0 ${lienzo.ancho} ${lienzo.alto}`, role: 'group', 'aria-label': `Red de ${g.temas.length} temas y ${g.conceptos.length} conceptos en ${grupos.length} grupos. Tab entra; las flechas cambian de nodo; Enter elige. Zoom con los botones «+» y «−». La tabla de abajo tiene la misma información.` });
  const defs = s('defs', {});
  const filtro = s('filter', { id: 'brillo-grafo', x: '-20%', y: '-20%', width: '140%', height: '140%' });
  filtro.append(s('feGaussianBlur', { stdDeviation: 5 }));
  const fondo = s('radialGradient', { id: 'fondo-grafo', cx: '50%', cy: '50%', r: '65%' });
  fondo.append(s('stop', { offset: '0%', class: 'fondo-centro' }), s('stop', { offset: '100%', class: 'fondo-borde' }));
  const relleno = s('radialGradient', { id: 'tema-relleno', cx: '40%', cy: '35%', r: '70%' });
  relleno.append(s('stop', { offset: '0%', class: 'tema-centro' }), s('stop', { offset: '100%', class: 'tema-borde' }));
  defs.append(filtro, fondo, relleno);
  grupos.forEach((gr, i) => {
    const halo = s('radialGradient', { id: `halo-${i}` });
    halo.append(s('stop', { offset: '0%', class: `halo-centro pilar-${gr.color}` }), s('stop', { offset: '100%', class: `halo-borde pilar-${gr.color}` }));
    defs.append(halo);
  });
  svg.append(defs, s('rect', { class: 'grafo-fondo', x: 0, y: 0, width: lienzo.ancho, height: lienzo.alto, fill: 'url(#fondo-grafo)' }));
  const capa = s('g', { class: 'lienzo' });
  // Capa de etiquetas: último hijo del SVG, encima de todos los nodos (carteles, nombres fijos y píldoras).
  const capaEtiquetas = s('g', { class: 'etiquetas', 'aria-hidden': 'true' });
  const aplicarVista = () => {
    const tr = `translate(${vista.x} ${vista.y}) scale(${vista.zoom})`;
    capa.setAttribute('transform', tr);
    capaEtiquetas.setAttribute('transform', tr);
    if (vista.zoom > 1) svg.dataset.zoom = ''; else delete svg.dataset.zoom;
  };
  // Halos de grupo (degradado, sin filtro) y parentesco.
  const capaFondo = s('g', { 'aria-hidden': 'true' });
  grupos.forEach((gr, i) => capaFondo.append(s('circle', { class: 'halo', cx: gr.x, cy: gr.y, r: gr.r * 1.45, fill: `url(#halo-${i})` })));
  for (const l of parentesco) {
    const a = pos.get(l.desde), b = pos.get(l.hasta);
    if (a && b) capaFondo.append(s('line', { class: `parentesco pilar-${a.color}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y }));
  }
  // Un solo filtro de brillo para toda la capa (puentes y temas), no uno por nodo.
  const capaBrillo = s('g', { class: 'puentes-brillo', filter: 'url(#brillo-grafo)', 'aria-hidden': 'true' });
  for (const n of nodos) if (n.tipo === 'tema') capaBrillo.append(s('circle', { class: 'tema-brillo', cx: n.x, cy: n.y, r: n.r + 4 }));
  const capaPuentes = s('g', { 'aria-hidden': 'true' });
  for (const p of puentes) {
    capaBrillo.append(s('path', { class: `puente-brillo pilar-${p.color}`, d: p.d, 'stroke-width': p.grosor + 4 }));
    capaPuentes.append(s('path', { class: `puente estado-${p.estado} pilar-${p.color}`, d: p.d, 'stroke-width': p.grosor, 'stroke-dasharray': RAYA_ESTADO[p.estado], dataset: { desde: p.desde, hasta: p.hasta } }));
  }
  // Líneas guía de los nombres fijos (debajo de los nodos).
  const capaGuias = s('g', { 'aria-hidden': 'true' });
  // Ronda 6: nombre fijo y guía de cada nodo, para ocultarlos mientras se ve su píldora (sin nombres repetidos).
  const fijosDe = new Map();
  const anotar = (id, el) => fijosDe.set(id, [...(fijosDe.get(id) ?? []), el]);
  for (const n of nodos) if (n.etiqueta_visible && n.etiqueta?.guia) { const l = n.etiqueta.guia; const el = s('line', { class: 'guia', x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, dataset: { para: n.id } }); capaGuias.append(el); anotar(n.id, el); }
  capa.append(capaFondo, capaBrillo, capaPuentes, capaGuias);
  // Nodos: temas primero en el orden de tabulación. Sin <title> (el globo del navegador): todo va en aria-label.
  const orden = [...nodos].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'tema' ? -1 : 1));
  const elementos = orden.map((n, idx) => {
    const etiquetaAria = n.tipo === 'tema'
      ? `Tema: ${n.nombre}, ${n.cruces} ${n.cruces === 1 ? 'cruce activo' : 'cruces activos'}`
      : `Concepto: ${n.nombre}, ${grupos.find((x) => x.clave === n.grupo)?.nombre ?? 'Sin pilar'}, ${n.cruces} ${n.cruces === 1 ? 'cruce activo' : 'cruces activos'}${n.ya_usado ? ', ya usado' : ''}${n.verificado ? '' : ', sin verificar'}${n.cautela ? `, cautela: ${n.cautela}` : ''}`;
    const el = s('g', { class: `nodo nodo-${n.tipo} pilar-${n.color ?? 'tema'}`, tabindex: idx === 0 ? '0' : '-1', role: 'button', 'aria-label': etiquetaAria, 'aria-pressed': 'false', dataset: { id: n.id, tipo: n.tipo } });
    if (n.tipo === 'tema') el.append(s('circle', { class: 'tema-bola', cx: n.x, cy: n.y, r: n.r }));
    else {
      el.append(s('circle', { class: 'zona', cx: n.x, cy: n.y, r: Math.max(13, n.r + 5) }));
      const f = trazoForma(n.forma, n.x, n.y, n.r);
      el.append(s(f.etiqueta, { ...f.atributos, class: `forma ${f.atributos.class ?? ''}`.trim() }));
      if (n.ya_usado) { const e = trazoEstrella(n.x + n.r * 0.95, n.y - n.r * 0.95); el.append(s(e.etiqueta, e.atributos)); }
    }
    return el;
  });
  capa.append(...elementos);
  // Etiquetas: carteles, nombres fijos y una píldora por nodo (nombre completo, ★ y pilar) que se ve al pasar el
  // puntero, con el foco o al elegirlo.
  for (const gr of grupos) {
    const c = gr.cartel;
    const el = s('g', { class: `cartel pilar-${gr.color}` });
    el.append(s('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: 4 }), s('text', { x: c.x + c.w / 2, y: c.y + c.h - 9, 'text-anchor': 'middle' }, c.texto));
    capaEtiquetas.append(el);
  }
  for (const n of nodos) {
    if (!n.etiqueta_visible || !n.etiqueta) continue;
    const e = n.etiqueta;
    const el = s('text', { class: `nombre nombre-${n.tipo}`, x: e.x + e.w / 2, y: e.y + e.h - 7, 'text-anchor': 'middle', dataset: { para: n.id } }, e.texto);
    capaEtiquetas.append(el);
    anotar(n.id, el);
  }
  const pildoras = new Map();
  for (const n of nodos) {
    if (!n.pildora) continue;
    const p = n.pildora;
    const el = s('g', { class: 'pildora', dataset: { para: n.id } });
    el.append(s('rect', { x: p.x, y: p.y, width: p.w, height: p.h, rx: p.h / 2 }), s('text', { x: p.x + p.w / 2, y: p.y + p.h - 11, 'text-anchor': 'middle' }, p.texto));
    capaEtiquetas.append(el);
    pildoras.set(n.id, el);
  }
  svg.append(capa, capaEtiquetas);
  aplicarVista();

  const porId = new Map(elementos.map((el) => [el.dataset.id, el]));
  let encima = null, enfocado = null;
  const verPildoras = () => {
    for (const [id, p] of pildoras) {
      const el = porId.get(id);
      const ver = id === encima || id === enfocado || el?.dataset.sel !== undefined;
      if (ver) p.dataset.ver = ''; else delete p.dataset.ver;
      // Mientras la píldora se ve, el nombre fijo (y su guía) se oculta; al quitar el cursor vuelve.
      for (const f of fijosDe.get(id) ?? []) { if (ver) f.dataset.oculto = ''; else delete f.dataset.oculto; }
    }
  };
  const sincronizar = () => {
    for (const el of elementos) {
      const id = el.dataset.id;
      const on = id === vista.tema || id === vista.concepto;
      if (on) el.dataset.sel = ''; else delete el.dataset.sel;
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    verPildoras();
  };
  sincronizar();
  const nodoDe = (e) => e.target?.closest?.('.nodo') ?? null;
  svg.addEventListener('pointerover', (e) => { encima = nodoDe(e)?.dataset.id ?? null; ocupado.encima = encima !== null; verPildoras(); });
  svg.addEventListener('pointerleave', () => { encima = null; ocupado.encima = false; verPildoras(); });
  svg.addEventListener('focusin', (e) => { enfocado = nodoDe(e)?.dataset.id ?? null; verPildoras(); });
  svg.addEventListener('focusout', () => { enfocado = null; verPildoras(); });
  const elegirNodo = (id) => {
    const n = pos.get(id);
    if (n.tipo === 'tema') vista.tema = vista.tema === id ? null : id;
    else vista.concepto = vista.concepto === id ? null : id;
    repintar();
  };
  // Teclado: flechas al nodo más cercano en esa dirección; Enter o Espacio elige.
  svg.addEventListener('keydown', (e) => {
    const actual = nodoDe(e);
    if (!actual) return;
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (dir) {
      e.preventDefault();
      const a = pos.get(actual.dataset.id);
      let mejor = null, dmin = Infinity;
      for (const el of elementos) {
        const b = pos.get(el.dataset.id);
        const dx = b.x - a.x, dy = b.y - a.y;
        const avance = dx * dir[0] + dy * dir[1];
        if (el === actual || avance <= 0) continue;
        const d = avance + 2 * Math.abs(dx * dir[1] - dy * dir[0]);
        if (d < dmin) { dmin = d; mejor = el; }
      }
      if (mejor) { actual.setAttribute('tabindex', '-1'); mejor.setAttribute('tabindex', '0'); mejor.focus(); }
    }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegirNodo(actual.dataset.id); }
  });
  // Puntero: clic en un nodo elige. Arrastrar el fondo mueve el dibujo SOLO con zoom mayor que 1. Sin rueda:
  // la rueda del ratón baja la página como en cualquier otra pantalla.
  let arrastre = null;
  svg.addEventListener('pointerdown', (e) => {
    const nodo = nodoDe(e);
    if (!nodo && vista.zoom <= 1) { arrastre = null; return; }
    arrastre = { nodo, x0: e.clientX, y0: e.clientY, vx: vista.x, vy: vista.y, movido: false, escala: svg.getBoundingClientRect().width / lienzo.ancho || 1 };
    if (!nodo) { ocupado.arrastre = true; svg.setPointerCapture?.(e.pointerId); }
  });
  svg.addEventListener('pointermove', (e) => {
    if (!arrastre || arrastre.nodo || vista.zoom <= 1) return;
    const dx = e.clientX - arrastre.x0, dy = e.clientY - arrastre.y0;
    if (Math.hypot(dx, dy) > 3) arrastre.movido = true;
    vista.x = arrastre.vx + dx / arrastre.escala;
    vista.y = arrastre.vy + dy / arrastre.escala;
    aplicarVista();
  });
  svg.addEventListener('pointerup', () => {
    ocupado.arrastre = false;
    if (arrastre?.nodo && !arrastre.movido) { arrastre.nodo.focus(); elegirNodo(arrastre.nodo.dataset.id); }
    arrastre = null;
  });
  svg.addEventListener('pointercancel', () => { ocupado.arrastre = false; arrastre = null; });
  const reiniciar = () => { vista.zoom = 1; vista.x = 0; vista.y = 0; aplicarVista(); };
  const acercar = (f, cx = lienzo.ancho / 2, cy = lienzo.alto / 2) => {
    const z = Math.min(ZOOM.max, Math.max(ZOOM.min, vista.zoom * f));
    if (z <= 1) { reiniciar(); return; }
    vista.x = cx - ((cx - vista.x) * z) / vista.zoom;
    vista.y = cy - ((cy - vista.y) * z) / vista.zoom;
    vista.zoom = z;
    aplicarVista();
  };
  const controles = h('div', { class: 'grafo-controles', role: 'group', 'aria-label': 'Zoom del grafo' },
    h('button', { type: 'button', class: 'boton chico', 'aria-label': 'Acercar', onclick: () => acercar(1.25) }, '+'),
    h('button', { type: 'button', class: 'boton chico', 'aria-label': 'Alejar', onclick: () => acercar(0.8) }, '−'),
    h('button', { type: 'button', class: 'boton chico', onclick: reiniciar }, 'Reiniciar vista'));
  // Contenedor del grafo (ronda 5): los botones de zoom van dentro, arriba a la derecha, encima de la zona que el
  // dibujo deja libre (ZONA_ZOOM en nucleo/grafo.mjs); el dibujo ocupa el resto y la leyenda va en una franja abajo.
  const nodo = h('div', { class: 'grafo-dibujo' },
    controles,
    h('div', { class: 'grafo-area' }, h('div', { class: 'grafo-env' }, svg)),
    leyenda(g));
  return { nodo, sincronizar };
}

// ───────────────────────── zona de resultado: tarjeta del cruce o listas de cruces ─────────────────────────
// Cuatro casos: solo tema, solo concepto, los dos (la tarjeta del cruce) o ninguno (los cruces en general).
function pintarResultado(zona, t, ctx, repintar) {
  const g = t.grafo;
  const tema = g.temas.find((x) => x.id === vista.tema);
  const concepto = g.conceptos.find((x) => x.id === vista.concepto);
  zona.dataset.caso = tema && concepto ? 'cruce' : tema ? 'tema' : concepto ? 'concepto' : 'ninguno';
  zona.scrollTop = 0;
  if (tema && concepto) { rellenar(zona, tarjetaCruce(cruceElegido(g, tema, concepto), t, ctx, repintar)); return; }
  const elegirCruce = (c) => { vista.tema = c.tema; vista.concepto = c.concepto; repintar(); };
  const sugerencia = (c) => h('li', { class: 'cruce cruce-compacto' },
    h('div', {}, h('strong', { class: 'cruce-titulo' }, c.titulo), h('small', {}, `Sin explorar · ${c.puntaje} pts`)),
    h('button', { type: 'button', class: 'boton chico', onclick: () => elegirCruce(c) }, 'Elegir'));
  const activo = (c) => h('li', { class: 'cruce' },
    h('div', {}, h('strong', {}, c.titulo), h('small', {}, `${c.texto}${c.guardado ? ` · En cola desde el ${fechaHora(c.guardado)}` : ''} · ${LINEA_CRUCE[c.estado]}`)),
    h('button', { type: 'button', class: 'boton chico', onclick: () => elegirCruce(c) }, 'Abrir'));
  const filtro = tema ? (c) => c.tema === tema.id : concepto ? (c) => c.concepto === concepto.id : () => true;
  const activos = g.cruces.filter(filtro);
  const mejores = mejoresCruces(g, { tema: tema?.id ?? null, concepto: concepto?.id ?? null });
  rellenar(zona, h('section', { class: 'pila', 'aria-live': 'polite', 'aria-labelledby': 'resultado-t' },
    h('h3', { id: 'resultado-t', estilo: { 'font-size': 'var(--t-m)' } }, tema ? `Tema: ${tema.nombre}` : concepto ? `Concepto: ${concepto.nombre}` : 'Elige un tema y un concepto'),
    concepto ? h('p', { class: 'chico segundo', estilo: { margin: '0' } }, `Pilar: ${concepto.pilar_nombre ?? 'Sin pilar'}${concepto.ya_usado ? ' · ★ Ya usado' : ''} · `, etiqueta(concepto.verificado ? 'Verificado' : 'Sin verificar', 'falta')) : null,
    concepto?.cautela ? h('p', { class: 'cautela', estilo: { margin: '0' } }, icono('i-aviso'), ` Cautela: ${concepto.cautela}`) : null,
    tema || concepto ? h('p', { class: 'tenue chico' }, tema ? 'Ahora elige un concepto (en el grafo o en la lista) para ver el cruce.' : 'Ahora elige un tema (en el grafo o en la lista) para ver el cruce.')
      : h('p', { class: 'tenue chico' }, 'Usa las listas, o haz clic en un tema y luego en un concepto del grafo. Con los dos verás aquí la tarjeta del cruce.'),
    h('h4', { class: 'chico' }, `Cruces en cola, con propuestas o explorados (${activos.length})`),
    activos.length ? h('ul', { class: 'cruces', dataset: { lista: 'activos' } }, ...activos.map(activo)) : h('p', { class: 'tenue chico' }, 'Ninguno todavía.'),
    h('h4', { class: 'chico' }, 'Mejores cruces sin explorar'),
    mejores.length ? h('ul', { class: 'cruces', dataset: { lista: 'mejores' } }, ...mejores.map(sugerencia)) : h('p', { class: 'tenue chico' }, 'No quedan cruces sin explorar en esta selección.')));
}

/** Tarjeta del cruce: estado, puntos, si el concepto está sin verificar, y los botones según el estado. */
function tarjetaCruce(c, t, ctx, repintar) {
  const g = t.grafo;
  const concepto = g.conceptos.find((x) => x.id === c.concepto);
  const delCruce = g.ideas.filter((i) => i.tema === c.tema && i.concepto === c.concepto);
  const propuestas = delCruce.filter((i) => i.estado === 'propuesta');
  const aceptadas = delCruce.filter((i) => i.estado === 'aceptada');
  const datos = { tema: c.tema, concepto: c.concepto };
  let botones = [];
  if (c.estado === 'sin_explorar') botones = [
    h('button', { type: 'button', class: 'boton primario', dataset: { foco: `guardar-${c.clave}` }, onclick: () => ctx.hacer('grafo.guardar_cruce', datos, 'Cruce guardado en la cola. Queda ahí hasta que alguien lo atienda.') }, 'Guardar cruce'),
    h('button', { type: 'button', class: 'boton', onclick: () => pedirCruce(c, ctx) }, icono('i-copiar'), 'Copiar pedido'),
  ];
  if (c.estado === 'en_cola') botones = [
    h('button', { type: 'button', class: 'boton', onclick: () => pedirCruce(c, ctx) }, icono('i-copiar'), 'Copiar el pedido otra vez'),
    h('button', { type: 'button', class: 'boton', onclick: () => importar(t, ctx, c) }, 'Importar respuesta'),
    h('button', { type: 'button', class: 'boton fantasma', onclick: () => ctx.hacer('grafo.cancelar_pedido', datos, 'El cruce salió de la cola: vuelve a «Sin explorar».') }, 'Quitar de la cola'),
  ];
  return h('section', { class: 'pila tarjeta-cruce', 'aria-live': 'polite', 'aria-labelledby': 'cruce-t' },
    h('h3', { id: 'cruce-t', estilo: { 'font-size': 'var(--t-m)' } }, c.titulo),
    h('p', { class: 'fila', estilo: { gap: 'var(--e-2)', margin: '0' } }, etiqueta(c.texto, 'estado'), h('span', { class: 'chico' }, c.puntaje !== null && c.puntaje !== undefined ? `${c.puntaje} pts` : ''), concepto && !concepto.verificado ? etiqueta('Concepto sin verificar', 'falta') : null),
    h('p', { class: 'chico segundo', estilo: { margin: '0' } }, `Pilar: ${concepto?.pilar_nombre ?? 'Sin pilar'}${concepto?.ya_usado ? ' · ★ Ya usado' : ''}${c.estado !== 'sin_explorar' ? ` · En el grafo: ${LINEA_CRUCE[c.estado]}` : ''}${c.guardado ? ` · En cola desde el ${fechaHora(c.guardado)}` : ''}`),
    concepto?.cautela ? h('p', { class: 'cautela', estilo: { margin: '0' } }, icono('i-aviso'), ` Cautela: ${concepto.cautela}`) : null,
    c.estado === 'sin_explorar' ? h('p', { class: 'tenue chico' }, '«Guardar cruce» lo deja en cola dentro del planner (sin MCP). «Copiar pedido» además copia el texto para el chat.') : null,
    c.estado === 'en_cola' ? h('p', { class: 'tenue chico' }, 'Está en cola: espera ideas del chat («Importar respuesta») o de Asistente por MCP. No vence.') : null,
    botones.length ? h('div', { class: 'fila', estilo: { gap: 'var(--e-2)' } }, ...botones) : null,
    propuestas.length ? h('div', { class: 'pila' },
      h('h4', { class: 'chico' }, `Ideas propuestas (${propuestas.length})`),
      h('ul', { class: 'pila' }, ...propuestas.map((i) => filaIdea(i, ctx))),
      h('div', {}, h('button', { type: 'button', class: 'boton peligro chico', onclick: () => rechazarTodas(c, propuestas.length, ctx) }, 'Rechazar todas'))) : null,
    aceptadas.length ? h('div', { class: 'pila' },
      h('h4', { class: 'chico' }, `Ideas aceptadas (${aceptadas.length})`),
      h('ul', { class: 'pila' }, ...aceptadas.map((i) => filaIdea(i, ctx))),
      h('a', { class: 'boton chico', href: '#bandeja' }, icono('i-bandeja'), 'Ir a la Bandeja de ideas')) : null,
    h('div', {}, h('button', { type: 'button', class: 'boton fantasma chico', onclick: () => { vista.tema = null; vista.concepto = null; repintar(); } }, 'Elegir otro cruce')));
}

function filaIdea(i, ctx) {
  return h('li', { class: 'idea' },
    h('div', {}, h('span', { class: 'id' }, i.id), ' ', h('strong', {}, i.titulo), ' ', etiqueta(i.estado === 'aceptada' ? 'Aceptada' : 'Propuesta', 'estado'),
      i.angulo ? h('div', { class: 'tenue chico' }, i.angulo) : null,
      i.fuentes?.length ? h('div', { class: 'chico mono fuente-url' }, i.fuentes.map((f) => f.url).join(' · ')) : null,
      h('div', { class: 'tenue chico' }, `Origen: ${i.origen}${i.formato ? ` · Formato: ${ETIQUETA_FORMATO[i.formato] ?? i.formato}` : ''}${i.duracion ? ` · ${i.duracion} s` : ''}${i.en_bandeja ? ` · En la Bandeja: ${i.en_bandeja}` : ''}`)),
    i.estado === 'propuesta' ? h('div', { class: 'fila', estilo: { gap: 'var(--e-1)' } },
      h('button', { type: 'button', class: 'boton chico', dataset: { foco: `aceptar-${i.id}` }, onclick: () => ctx.hacer('grafo.idea_aceptar', { id: i.id }, (r) => `Aceptada: va a la Bandeja como ${r.bandeja}.`) }, 'Aceptar'),
      h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('grafo.idea_rechazar', { id: i.id }, 'Idea rechazada.') }, 'Rechazar')) : null);
}

function rechazarTodas(c, n, ctx) {
  dialogo({ titulo: `Rechazar las ${n} ideas propuestas`, contenido: [h('p', {}, `Las ideas propuestas de «${c.titulo}» desaparecen. El chat no las volverá a proponer.`)],
    acciones: [{ texto: 'Rechazar todas', clase: 'peligro', alHacer: async () => (await ctx.hacer('grafo.rechazar_todas', { tema: c.tema, concepto: c.concepto }, 'Ideas rechazadas.')) !== null }] });
}

async function pedirCruce(c, ctx) {
  const r = await ctx.hacer('grafo.pedir_cruce', { tema: c.tema, concepto: c.concepto });
  if (!r) return;
  await copiar(r.texto);
  dialogo({ titulo: 'Copiar pedido', contenido: [h('p', {}, 'Copié el pedido de este cruce al portapapeles y lo dejé «En cola». Pégalo en el chat y luego usa «Importar respuesta».'), h('pre', { class: 'texto-prompt', tabindex: '0' }, r.texto)] });
}

async function pedirLote(ctx) {
  const r = await ctx.hacer('grafo.prompt', {});
  if (!r) return;
  await copiar(r.texto);
  dialogo({ titulo: 'Pedir ideas al chat', contenido: [h('p', {}, 'Copié el pedido en lote (de 20 a 30 ideas en cruces sin explorar) con los temas, conceptos y pilares de ahora. Pégalo en el chat y luego usa «Importar respuesta».'), h('pre', { class: 'texto-prompt', tabindex: '0' }, r.texto)] });
}

function importar(t, ctx, cruceFijo = null) {
  const enCola = t.grafo.cruces.filter((c) => c.estado === 'en_cola');
  const modo = h('select', { 'aria-label': 'Qué respuesta importas' }, h('option', { value: 'lote' }, 'En lote (hasta 30 ideas)'), ...enCola.map((c) => h('option', { value: c.clave, selected: c.clave === cruceFijo?.clave }, `Solo el cruce ${c.titulo}`)));
  if (cruceFijo) modo.value = cruceFijo.clave;
  const texto = h('textarea', { rows: 10, placeholder: '{ "version": 2, "ideas": [ … ] }', 'aria-label': 'Respuesta JSON del chat' });
  const salida = h('div', { class: 'pila', 'aria-live': 'polite' });
  let revisado = null;
  const datos = () => {
    if (modo.value === 'lote') return { texto: texto.value, modo: 'lote' };
    const [tema, concepto] = modo.value.split('|');
    return { texto: texto.value, modo: 'cruce', tema, concepto };
  };
  const ver = async () => {
    const r = await ctx.hacer('grafo.importar_vista', datos());
    if (!r) return;
    revisado = `${modo.value}\n${texto.value}`;
    rellenar(salida,
      r.errores.length ? h('ul', { class: 'rojo' }, ...r.errores.map((x) => h('li', {}, x))) : null,
      h('p', { class: 'chico' }, `Entran ${r.aceptadas.length} · Se rechazan ${r.rechazadas.length}${r.temas_sugeridos.length ? ` · Temas sugeridos: ${r.temas_sugeridos.length}` : ''}.`),
      r.aceptadas.length ? h('ul', { class: 'verde chico' }, ...r.aceptadas.map((i) => h('li', {}, `Entra: ${i.titulo}`))) : null,
      r.rechazadas.length ? h('ul', { class: 'rojo chico' }, ...r.rechazadas.map((i) => h('li', {}, `Idea ${i.indice}${i.titulo ? ` «${i.titulo}»` : ''}: ${i.motivos.join(' ')}`))) : null,
      h('p', { class: 'tenue chico' }, 'Nada se guardó todavía. Las que entran quedan «Propuesta» y su cruce pasa a «Con propuestas».'));
  };
  dialogo({ titulo: 'Importar respuesta del chat', contenido: [h('div', { class: 'rejilla-campos rejilla-ancha' }, campo('Respuesta', modo)), texto, h('div', {}, h('button', { type: 'button', class: 'boton', onclick: ver }, 'Ver qué entra')), salida],
    acciones: [{ texto: 'Guardar las que entran', clase: 'primario', alHacer: async () => {
      if (revisado !== `${modo.value}\n${texto.value}`) { avisar('Primero pulsa «Ver qué entra».', 'error'); return false; }
      const r = await ctx.hacer('grafo.importar', datos());
      if (!r) return false;
      if (!r.ok) { avisar(`No se guardó nada: ${r.errores.join(' ')}`, 'error'); return false; }
      avisar(`Importado: ${r.ideas} idea(s) «Propuesta». Rechazadas: ${r.rechazadas.length}.`);
      return true;
    } }] });
  texto.focus();
}

// ───────────────────────── formularios y listas ─────────────────────────
function conceptoNuevo(t, ctx) {
  const g = t.grafo;
  const cNombre = h('input', { type: 'text', maxlength: 80 });
  const cPilar = h('select', {}, ...g.pilares.map((p) => h('option', { value: p.id }, p.nombre)), h('option', { value: '' }, 'Sin pilar'));
  const cFuente = h('input', { type: 'text', maxlength: 300, required: true, placeholder: 'URL o de dónde sale' });
  const agregar = () => {
    if (!cFuente.value.trim()) { avisar('Escribe la fuente: es obligatoria.', 'error'); cFuente.focus(); return; }
    ctx.hacer('grafo.concepto_agregar', { nombre: cNombre.value, pilar: cPilar.value || null, fuente: cFuente.value }, (r) => `Concepto ${r.id} agregado («Sin verificar»).`);
  };
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'conc-t' },
    h('h2', { id: 'conc-t', estilo: { 'font-size': 'var(--t-l)' } }, 'Agregar un concepto'),
    h('p', { class: 'tenue chico' }, 'Entra «Sin verificar» y con su fuente. Los pilares se editan en Ajustes.'),
    h('div', { class: 'rejilla-campos' }, campo('Nombre', cNombre), campo('Pilar', cPilar), campo('Fuente (obligatoria)', cFuente)),
    h('div', {}, h('button', { type: 'button', class: 'boton chico', onclick: agregar }, icono('i-mas'), 'Agregar concepto')));
}

function temas(t, ctx) {
  const g = t.grafo;
  const nombre = h('input', { type: 'text', maxlength: 80 });
  const fuenteTema = h('input', { type: 'text', maxlength: 300 });
  return h('section', { class: 'tarjeta pila', 'aria-labelledby': 'temas-t' },
    h('h2', { id: 'temas-t', estilo: { 'font-size': 'var(--t-l)' } }, `Tus temas (${g.temas.length})`),
    h('ul', { class: 'lista-simple' }, ...g.temas.map((x) => h('li', { class: 'fila entre' }, h('span', {}, x.nombre, h('span', { class: 'tenue chico' }, ` · ${x.fuente}`)),
      h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('grafo.tema_quitar', { id: x.id }, `Tema «${x.nombre}» quitado.`) }, 'Quitar')))),
    h('div', { class: 'rejilla-campos' }, campo('Tema nuevo', nombre), campo('Fuente (opcional)', fuenteTema)),
    h('div', {}, h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.hacer('grafo.tema_agregar', { nombre: nombre.value, fuente: fuenteTema.value || undefined }, 'Tema agregado.') }, icono('i-mas'), 'Agregar tema')),
    g.sugeridos.length ? h('div', { class: 'pila' }, h('h3', { class: 'chico' }, `Temas sugeridos (${g.sugeridos.length})`), h('p', { class: 'tenue chico' }, 'Nunca entran solos: tú los aceptas.'),
      h('ul', { class: 'lista-simple' }, ...g.sugeridos.map((x) => h('li', { class: 'pila', estilo: { gap: 'var(--e-1)' } },
        h('span', {}, h('strong', {}, x.nombre), ` · ${x.origen ?? ''}`), x.motivo || x.fuente ? h('span', { class: 'tenue chico' }, [x.motivo, x.fuente].filter(Boolean).join(' · ')) : null,
        h('div', { class: 'fila' },
          h('button', { type: 'button', class: 'boton chico', onclick: () => ctx.hacer('grafo.tema_agregar', { nombre: x.nombre, fuente: x.fuente || `Sugerido (${x.origen})` }, 'Tema aceptado.') }, 'Aceptar'),
          h('button', { type: 'button', class: 'boton chico fantasma', onclick: () => ctx.hacer('grafo.sugerido_rechazar', { nombre: x.nombre }, 'Sugerencia rechazada.') }, 'Rechazar')))))) : null);
}

// ───────────────────────── cruces guardados (ronda 6) ─────────────────────────
const ORDEN_GUARDADO = { con_propuestas: 0, en_cola: 1, explorado: 2 };
const momento = (iso) => { const x = Date.parse(iso ?? ''); return Number.isNaN(x) ? Infinity : x; };

/**
 * Cruces guardados: los En cola, Con propuestas y Explorado. Primero «Con propuestas», luego «En cola» (el más
 * antiguo primero) y al final «Explorado»; a igual estado (o fecha), por título. Determinista.
 */
export function ordenGuardados(cruces) {
  return cruces.filter((c) => c.estado in ORDEN_GUARDADO)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => ORDEN_GUARDADO[a.c.estado] - ORDEN_GUARDADO[b.c.estado]
      || (a.c.estado === 'en_cola' ? momento(a.c.guardado) - momento(b.c.guardado) : 0)
      || a.c.titulo.localeCompare(b.c.titulo, 'es') || a.i - b.i)
    .map(({ c }) => c);
}

/**
 * Sección «Cruces guardados (N)», a todo el ancho debajo de la fila grande. Una fila por cruce con su estado y sus
 * botones; sus ideas van dentro de la fila (las mismas acciones de antes: aceptar, rechazar, rechazar todas).
 */
function crucesGuardados(t, ctx, abrir) {
  const g = t.grafo;
  const lista = ordenGuardados(g.cruces);
  const titulo = h('h2', { id: 'guardados-t', tabindex: '-1', estilo: { 'font-size': 'var(--t-l)' } }, `Cruces guardados (${lista.length})`);
  const fila = (c) => {
    const delCruce = g.ideas.filter((i) => i.tema === c.tema && i.concepto === c.concepto);
    const propuestas = delCruce.filter((i) => i.estado === 'propuesta');
    const aceptadas = delCruce.filter((i) => i.estado === 'aceptada');
    const datos = { tema: c.tema, concepto: c.concepto };
    return h('li', { class: 'guardado', dataset: { estado: c.estado, clave: c.clave } },
      h('div', { class: 'guardado-cabeza' },
        h('div', { class: 'guardado-datos' },
          h('h3', { class: 'guardado-titulo' }, c.titulo),
          h('p', { class: 'fila', estilo: { gap: 'var(--e-2)', margin: '0' } }, etiqueta(c.texto, 'estado'),
            c.estado === 'en_cola' && c.guardado ? h('span', { class: 'chico segundo' }, `En cola desde el ${fechaHora(c.guardado)}`) : null)),
        h('div', { class: 'fila guardado-botones' },
          h('button', { type: 'button', class: 'boton chico', 'aria-label': `Abrir ${c.titulo}`, onclick: () => abrir(c) }, 'Abrir'),
          c.estado === 'en_cola' ? h('button', { type: 'button', class: 'boton chico fantasma', 'aria-label': `Quitar de la cola ${c.titulo}`, onclick: () => ctx.hacer('grafo.cancelar_pedido', datos, 'El cruce salió de la cola: vuelve a «Sin explorar».') }, 'Quitar de la cola') : null)),
      propuestas.length ? h('div', { class: 'pila guardado-ideas', dataset: { ideas: 'propuestas' } },
        h('h4', { class: 'chico' }, `Ideas propuestas (${propuestas.length})`),
        h('ul', { class: 'pila' }, ...propuestas.map((i) => filaIdea(i, ctx))),
        h('div', {}, h('button', { type: 'button', class: 'boton peligro chico', onclick: () => rechazarTodas(c, propuestas.length, ctx) }, 'Rechazar todas'))) : null,
      aceptadas.length ? h('div', { class: 'pila guardado-ideas', dataset: { ideas: 'aceptadas' } },
        h('h4', { class: 'chico' }, `Ideas aceptadas (${aceptadas.length})`),
        h('ul', { class: 'pila' }, ...aceptadas.map((i) => filaIdea(i, ctx))),
        h('div', {}, h('a', { class: 'boton chico', href: '#bandeja' }, icono('i-bandeja'), 'Ir a la Bandeja de ideas'))) : null);
  };
  const nodo = h('section', { class: 'tarjeta pila cruces-guardados', id: 'cruces-guardados', 'aria-labelledby': 'guardados-t' },
    titulo,
    lista.length
      ? h('ul', { class: 'guardados' }, ...lista.map(fila))
      : h('p', { class: 'vacio' }, 'Todavía no hay cruces guardados. Elige un tema y un concepto y usa «Guardar cruce».'));
  return { nodo, titulo };
}

function tablaAlternativa(t) {
  const g = t.grafo;
  const porConcepto = new Map();
  for (const c of g.cruces) porConcepto.set(c.concepto, [...(porConcepto.get(c.concepto) ?? []), `${g.temas.find((x) => x.id === c.tema)?.nombre ?? c.tema} (${c.texto})`]);
  return h('details', { class: 'tarjeta', dataset: { conservar: 'grafo-tabla' } }, h('summary', { class: 'boton fantasma chico' }, `Ver el grafo como tabla (${g.conceptos.length} conceptos, ${g.temas.length} temas)`),
    h('div', { class: 'tabla-envoltura mt' }, h('table', { class: 'tabla' },
      h('caption', { class: 'solo-lector' }, 'Conceptos del grafo con su pilar y sus cruces'),
      h('thead', {}, h('tr', {}, ...['Concepto', 'Pilar', 'Ya usado', 'Verificado', 'Cautela', 'Cruces con temas'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, ...g.conceptos.map((c) => h('tr', {}, h('th', { scope: 'row' }, c.nombre), h('td', {}, c.pilar_nombre ?? 'Sin pilar'), h('td', {}, c.ya_usado ? '★ Sí' : 'No'), h('td', {}, c.verificado ? 'Sí' : 'Sin verificar'), h('td', { class: c.cautela ? 'cautela' : null }, c.cautela ? `${c.cautela[0].toUpperCase()}${c.cautela.slice(1)}` : '—'), h('td', {}, (porConcepto.get(c.id) ?? []).join(', ') || 'Ninguno')))))));
}

export const _probar = { vista, cruceElegido, ocupado };
