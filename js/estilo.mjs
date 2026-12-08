// Guía de estilo: toma el sprite de íconos de index.html (archivo propio y estático) y lo inserta.
const r = await fetch('index.html');
const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
const sprite = doc.querySelector('svg.solo-lector');
if (sprite) document.body.prepend(document.importNode(sprite, true));
