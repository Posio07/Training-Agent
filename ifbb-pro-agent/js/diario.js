/* Lo que la persona come cada día (DEC-072). Sin pantalla ni guardado.
 *
 *   `perfil.diario`: { 'AAAA-MM-DD': [comida, comida, ...] }, con las comidas como en `perfil.platos`: listas de { id, g };
 *   `perfil.platos`: su día normal (DEC-063), que ahora es solo una plantilla: nada de ahí cuenta como comido hasta que lo carga en un día.
 * Un día sin alimentos no se guarda: sin registro no es lo mismo que cero calorías. Nada de esto sale del dispositivo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./comidas.js'));
  else root.DIARIO = factory(root.COMIDAS);
})(typeof self !== 'undefined' ? self : this, function (COMIDAS) {
  'use strict';

  const NORMAL = 'normal'; // el «día» que se edita cuando arma su plantilla
  const DIAS_A_LA_VISTA = 7, PESCADO_POR_SEMANA = 2; // lo segundo, AHA 2021 (DEC-063)

  const mover = (fecha, n) => { const d = new Date(fecha + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const esFecha = f => { if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return false; const d = new Date(f + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === f; };
  const hayAlgo = platos => (platos || []).some(c => (c || []).some(it => COMIDAS.POR_ID[it.id])); // un alimento que ya no está en la base no se ve ni suma

  // Lo guardado, sin lo que no se entiende. `leerPlatos` es el de almacen.js.
  function leer(x, leerPlatos) {
    const r = {};
    if (x && typeof x === 'object' && !Array.isArray(x)) Object.keys(x).filter(esFecha).forEach(f => { const l = leerPlatos(x[f]); if (hayAlgo(l)) r[f] = l; });
    return r;
  }

  const de = (p, dia) => (dia === NORMAL ? p.platos : (p.diario || {})[dia]) || [];
  const tiene = (p, dia) => hayAlgo(de(p, dia));
  function guardar(p, dia, platos) {
    if (dia === NORMAL) { p.platos = platos; return; }
    const d = Object.assign({}, p.diario);
    if (hayAlgo(platos)) d[dia] = platos; else delete d[dia];
    p.diario = d;
  }
  // Agrega (sin `i`), cambia (con `it`) o quita (sin `it`) un alimento de la comida `c`.
  function poner(p, dia, c, i, it) {
    const l = de(p, dia).map(x => (x || []).slice()); while (l.length <= c) l.push([]);
    if (i == null) l[c].push(it); else if (it) l[c][i] = it; else l[c].splice(i, 1);
    guardar(p, dia, l);
  }
  // Agrega al día lo de otro (o lo de su día normal). Pasa lo que hoy puede comer sin preguntar; devuelve lo que se quedó fuera, para decirlo: { revisar, no }.
  function cargar(p, dia, origen, al) {
    const fuera = { revisar: [], no: [] };
    de(p, origen).forEach((l, c) => { const r = COMIDAS.copiables(l || [], al); r.van.forEach(it => poner(p, dia, c, null, it)); fuera.revisar.push(...r.revisar); fuera.no.push(...r.no); });
    return fuera;
  }

  // Los últimos 7 días, del más nuevo al más viejo. `suma` es null si no hay registro. Sin promedio: con días a medias, engaña.
  const semana = (p, hoy) => Array.from({ length: DIAS_A_LA_VISTA }, (_, n) => { const fecha = mover(hoy, -n); return { fecha, suma: tiene(p, fecha) ? COMIDAS.sumar(de(p, fecha).flat()) : null }; });
  const faltaPescado = (p, hoy) => semana(p, hoy).filter(d => de(p, d.fecha).flat().some(COMIDAS.esPescado)).length < PESCADO_POR_SEMANA;
  // Para ofrecer lo que ya usa: primero lo del día, después los últimos días y su día normal. De cada alimento, la cantidad más reciente.
  function conocidos(p, dia, hoy) {
    const d = de(p, dia), vistos = new Set(d.flat().map(it => it.id)), otros = [];
    semana(p, hoy).map(x => x.fecha).concat(NORMAL).filter(x => x !== dia).forEach(x => de(p, x).flat().forEach(it => { if (!vistos.has(it.id)) { vistos.add(it.id); otros.push(it); } }));
    return { platos: d, otros };
  }

  return { NORMAL, DIAS_A_LA_VISTA, mover, leer, de, tiene, poner, guardar, cargar, semana, faltaPescado, conocidos };
});
