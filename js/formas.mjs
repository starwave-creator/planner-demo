// Formas de los pilares (sin DOM): las usa la vista del grafo (web/js/vistas/grafo.mjs) y la exportación
// del SVG (nucleo/grafo-svg.mjs). Devuelven {etiqueta, atributos} de un elemento SVG centrado en (x, y).
const n = (v) => Math.round(v * 10) / 10;
const poligono = (x, y, r, lados, giro = -Math.PI / 2) => {
  const pts = [];
  for (let k = 0; k < lados; k++) { const a = giro + (2 * Math.PI * k) / lados; pts.push(`${n(x + Math.cos(a) * r)},${n(y + Math.sin(a) * r)}`); }
  return { etiqueta: 'polygon', atributos: { points: pts.join(' ') } };
};

export function trazoForma(forma, x, y, r) {
  switch (forma) {
    case 'circulo': return { etiqueta: 'circle', atributos: { cx: n(x), cy: n(y), r: n(r) } };
    case 'cuadrado': return { etiqueta: 'rect', atributos: { x: n(x - r * 0.88), y: n(y - r * 0.88), width: n(r * 1.76), height: n(r * 1.76), rx: 1.5 } };
    case 'triangulo': return poligono(x, y + r * 0.15, r * 1.2, 3);
    case 'rombo': return poligono(x, y, r * 1.15, 4);
    case 'hexagono': return poligono(x, y, r * 1.05, 6, 0);
    case 'pentagono': return poligono(x, y, r * 1.1, 5);
    case 'cruz': {
      const a = r * 1.05, b = r * 0.38;
      const p = [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]];
      return { etiqueta: 'polygon', atributos: { points: p.map(([dx, dy]) => `${n(x + dx)},${n(y + dy)}`).join(' ') } };
    }
    case 'estrella': {
      const pts = [];
      for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (Math.PI * k) / 4; const rr = k % 2 ? r * 0.45 : r * 1.3; pts.push(`${n(x + Math.cos(a) * rr)},${n(y + Math.sin(a) * rr)}`); }
      return { etiqueta: 'polygon', atributos: { points: pts.join(' ') } };
    }
    default: return { etiqueta: 'circle', atributos: { cx: n(x), cy: n(y), r: n(r * 0.85), class: 'hueco' } }; // «Sin pilar»: aro
  }
}

/** Estrella de cinco puntas pequeña (concepto ya usado en un video). */
export function trazoEstrella(x, y, r = 4.5) {
  const pts = [];
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (Math.PI * k) / 5; const rr = k % 2 ? r * 0.45 : r; pts.push(`${n(x + Math.cos(a) * rr)},${n(y + Math.sin(a) * rr)}`); }
  return { etiqueta: 'polygon', atributos: { points: pts.join(' '), class: 'usado' } };
}

/** Estilo de línea de cada estado de cruce (además del texto en el panel: nunca solo el dibujo). */
export const RAYA_ESTADO = { en_cola: '2 6', con_propuestas: '10 6', explorado: null };
