/* El cuerpo y las medallas (DEC-060 y DEC-069): el HTML de Progreso, del cierre y de la hoja de dolor, y su conexión con el cuerpo 3D (`cumbre/cuerpo.js`). Las cuentas salen de `js/logros.js`.
 * El cuerpo es un dibujo de lo mismo que dice la lista: sin 3D queda la lista, abierta. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../logros.js'), require('../../cumbre/cuerpo.js'), require('../../cumbre/ropa.js'), require('./comun.js'));
  else root.CORE_V2_LOGROS_PANTALLA = factory(root.LOGROS, root.CUMBRE_CUERPO, root.CUMBRE_ROPA, root.CORE_V2_COMUN);
})(typeof self !== 'undefined' ? self : this, function (LOGROS, CUERPO, ROPA, COMUN) {
  'use strict';
  const { esc, icon } = COMUN;
  const num = v => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');
  const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fecha = iso => { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); };

  /* ---------- Tu cuerpo esta semana ---------- */
  const TONOS = [['Nada', [0.66, 0.76, 0.77]], ['Empezado', [1, 0.84, 0.62]], ['En camino', [1, 0.65, 0.36]], ['Completo', [1, 0.42, 0.13]]];
  const tono = p => TONOS[p <= 0 ? 0 : p < 0.34 ? 1 : p < 0.95 ? 2 : 3][1];
  const DE_ATRAS = ['back', 'hamstrings', 'glutes', 'calves', 'triceps'];
  const ESPALDA = Math.PI - 0.35, FRENTE = 0.35;
  // `enPausa`: el plan está en pausa por salud (DEC-009), así que no se dice qué toca.
  function htmlMusculo(m, enPausa) {
    const dia = m.toca && m.toca.split(' · ').slice(1).join(' · ').toLowerCase();
    const pie = m.con.length ? `Con ${m.con.join(', ')}.` : !m.meta ? 'Tu plan no lo trabaja.' : enPausa ? '' : dia ? `Te toca en ${dia}.` : 'Esta semana no quedan sesiones con este músculo.';
    return `<div class="musculo"><div><b>${esc(m.nombre)}</b><b class="cifra">${num(m.hechas)} de ${num(m.meta)} series</b></div><div class="barra" aria-hidden="true"><i style="width:${Math.round(m.parte * 100)}%"></i></div><p>${esc(pie)}</p></div>`;
  }
  // `l`: LOGROS.musculosDeLaSemana. `sel`: el músculo elegido (su índice).
  function htmlCuerpo(l, sel, enPausa) {
    const n = l.filter(m => m.hechas > 0).length, tresD = CUERPO.vivo();
    return `<div class="card" id="cuerpo"><h3>Tu cuerpo esta semana</h3><p class="help">${n ? `Ya trabajaste ${n} de ${l.length} músculos.` : 'Todavía no has entrenado esta semana.'}${tresD ? ' Gíralo y toca uno.' : ''}</p>
      ${tresD ? `<div class="cuerpo-caja"><div class="g-vistas" role="group" aria-label="Lado"><button type="button" data-lado="0">Frente</button><button type="button" data-lado="1">Espalda</button></div></div><div class="cuerpo-ley" aria-hidden="true">${TONOS.map(([t, c]) => `<span><i style="background:rgb(${c.map(x => Math.round(x * 255))})"></i>${t}</span>`).join('')}</div>` : ''}
      <div id="musculo-elegido" aria-live="polite">${htmlMusculo(l[sel], enPausa)}</div>
      <details${tresD ? '' : ' open'}><summary>Los ${l.length} músculos</summary><div class="cuerpo-lista">${l.map((m, i) => `<button type="button" class="seg" data-musculo="${i}" aria-pressed="${i === sel}">${esc(m.nombre)}<small>${num(m.hechas)} de ${num(m.meta)}</small></button>`).join('')}</div></details>
      <p class="help">La meta es lo que tu plan da en la semana. Una serie directa cuenta 1 y una indirecta, 0,5.</p></div>`;
  }
  let elegido = 0; // el músculo que se está viendo; se conserva mientras la app está abierta
  function conectarCuerpo(raiz, l, enPausa) {
    const c = raiz.querySelector('#cuerpo');
    if (!c) return;
    const caja = c.querySelector('.cuerpo-caja');
    const pintar = () => { if (caja) poner(caja, { v: l.map((m, i) => [...tono(m.parte), i === elegido ? 0.012 : 0]).concat([[0, 0, 0, -1], [0, 0, 0, -1]]), t: 'Cuerpo que gira, con los músculos trabajados en naranja. La lista de abajo dice lo mismo.', al: g => { if (g < l.length) elegir(g); }, sin: () => { caja.remove(); c.querySelector('details').open = true; } }); };
    const elegir = i => {
      elegido = i; c.querySelector('#musculo-elegido').innerHTML = htmlMusculo(l[i], enPausa);
      c.querySelectorAll('[data-musculo]').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      pintar();
      const atras = DE_ATRAS.includes(l[i].id); // si queda del otro lado, el cuerpo se da vuelta
      if (caja && Math.cos(CUERPO.giro) * (atras ? -1 : 1) < 0.25) CUERPO.gira(atras ? ESPALDA : FRENTE);
    };
    c.querySelectorAll('[data-musculo]').forEach(b => b.onclick = () => elegir(Number(b.dataset.musculo)));
    c.querySelectorAll('[data-lado]').forEach(b => b.onclick = () => CUERPO.gira(b.dataset.lado === '1' ? ESPALDA : FRENTE));
    pintar();
  }
  // Es solo dibujo: si falla, se quita y la pantalla sigue.
  function poner(caja, o) { try { CUERPO.pon(caja, o); } catch (e) { console.warn('Cumbre: falló el cuerpo 3D', e); o.sin(); } }

  /* ---------- Dónde duele: las tres zonas que la app sabe manejar (DEC-034) ---------- */
  const ZONA_DE = { 2: 'hombro', 10: 'lumbar', 11: 'rodilla' }; // qué se tocó en el cuerpo
  const htmlDondeDuele = () => (CUERPO.vivo() ? '<div class="cuerpo-caja chica"></div>' : '');
  function conectarDondeDuele(raiz, zona, alElegir) {
    const caja = raiz.querySelector('.cuerpo-caja');
    if (!caja) return;
    const si = [1, 0.42, 0.13, 0.01], no = [1, 0.82, 0.58, 0], nada = [0, 0, 0, -1];
    poner(caja, { v: LOGROS.MUSCULOS.map(m => (m === 'shoulders' ? (zona === 'hombro' ? si : no) : nada)).concat([zona === 'lumbar' ? si : no, zona === 'rodilla' ? si : no]), t: 'Cuerpo que gira. Toca hombro, espalda baja o rodilla, o usa los botones.', al: g => { if (ZONA_DE[g]) alElegir(ZONA_DE[g]); }, sin: () => caja.remove() });
    if (!zona) CUERPO.gira(FRENTE, true); // al abrir, de frente
    if (zona === 'lumbar' && Math.cos(CUERPO.giro) > -0.25) CUERPO.gira(ESPALDA);
    if (zona === 'rodilla' && Math.cos(CUERPO.giro) < 0.25) CUERPO.gira(FRENTE);
  }

  /* ---------- Medallas ---------- */
  // La hoja de las pequeñas (iconos/medallas.webp): 6 columnas, en el orden de LOGROS.MEDALLAS.
  const COLUMNAS = 6, FILAS = Math.ceil(LOGROS.MEDALLAS.length / COLUMNAS);
  const mini = id => { const i = LOGROS.MEDALLAS.findIndex(m => m.id === id); return `<i class="med-mini" style="background-position:${(i % COLUMNAS) * (100 / (COLUMNAS - 1))}% ${((Math.floor(i / COLUMNAS) * 100) / (FILAS - 1)).toFixed(2)}%"></i>`; };
  const archivo = id => `medallas/${id}.webp`;
  // Gira con su hoja de cuadros; hasta que carga (o sin conexión, si no se guardó) se ve la pequeña, que va en la precarga.
  const grande = (id, px) => `<span class="med-grande" style="width:${px}px;height:${px}px" data-medalla-gira="${esc(id)}" aria-hidden="true">${mini(id)}</span>`;
  const boton = m => `<button type="button" data-medalla="${esc(m.id)}"${m.fecha ? '' : ' class="falta"'} aria-label="${esc(m.nombre)}, ${m.fecha ? 'ganada' : 'pendiente'}">${mini(m.id)}<span>${esc(m.nombre)}</span></button>`;
  const llevas = m => `Llevas ${num(Math.floor(m.llevas * 10 + 1e-6) / 10)} de ${num(m.de)} ${m.que}`;
  // Las más cercanas: las que ya empezaste y les falta menos, una por familia. Sin las de fuerza, discos ni toneladas: aquí no se empuja a nadie a cargar más.
  function cerca(l) {
    const familias = new Set();
    return l.filter(m => !m.fecha && m.llevas > 0 && !['fuerza', 'discos', 'movido'].includes(m.fam)).sort((a, b) => b.llevas / b.de - a.llevas / a.de).filter(m => !familias.has(m.fam) && familias.add(m.fam)).slice(0, 3);
  }
  function htmlMedallas(l) {
    const ganadas = l.filter(m => m.fecha), ultimas = ganadas.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 4), proximas = cerca(l);
    return `<div class="card" id="medallas"><h3>Medallas</h3><p class="help">${ganadas.length} de ${l.length}. Salen por entrenar, por progresar y por cuidarte. Nunca por hacer más series, comer menos o bajar de peso.</p>
      ${ultimas.length ? `<h4>Las últimas</h4><div class="meds">${ultimas.map(boton).join('')}</div>` : ''}
      ${proximas.length ? `<h4>Las más cercanas</h4>${proximas.map(m => `<button type="button" class="med-cerca" data-medalla="${esc(m.id)}">${mini(m.id)}<span><b>${esc(m.nombre)}</b><small>${esc(llevas(m))}</small><span class="barra" aria-hidden="true"><i style="width:${Math.round((m.llevas / m.de) * 100)}%"></i></span></span></button>`).join('')}` : ''}
      <details id="d-medallas"><summary>Ver las ${l.length} medallas</summary>${LOGROS.FAMILIAS.map(([f, t]) => { const x = l.filter(m => m.fam === f); return x.length ? `<h4>${esc(t)} <small>${x.filter(m => m.fecha).length} de ${x.length}</small></h4><div class="meds">${x.map(boton).join('')}</div>` : ''; }).join('')}</details></div>`;
  }
  const estrena = m => { const p = ROPA.premioDe(m.id); return p ? `<p class="help">${m.fecha ? 'Ketti ganó' : 'Con ella, Ketti gana'}: ${esc(p)}. Está en Perfil, «Vestir a Ketti».</p>` : ''; };
  const htmlMedalla = m => `<div class="hoja" role="dialog" aria-modal="true" aria-label="${esc(m.nombre)}"><div class="hoja-tit"><h3>${esc(m.nombre)}</h3><button type="button" data-medalla-cerrar aria-label="Cerrar">${icon('close')}</button></div>
    <div class="med-centro${m.fecha ? '' : ' falta'}">${grande(m.id, 230)}</div><div class="centrado"><p class="fuerte">${m.fecha ? `Ganada el ${esc(fecha(m.fecha))}` : m.de > 1 ? esc(llevas(m)) : 'Todavía no'}</p><p class="help">${esc(m.pide)}.</p>${estrena(m)}</div></div>`;
  // En el cierre de la sesión: las medallas que trajo.
  const PREMIOS_A_LA_VISTA = 3; // si un día trae más, el resto se nombra en una línea
  const htmlPremios = l => l.slice(0, PREMIOS_A_LA_VISTA).map(m => `<div class="premio">${grande(m.id, 118)}<div><p>Medalla nueva</p><h3>${esc(m.nombre)}</h3><p class="help">${esc(m.pide)}.</p>${estrena(m)}</div></div>`).join('') + (l.length > PREMIOS_A_LA_VISTA ? `<div class="lienzo"><p class="nota">También ganaste: ${l.slice(PREMIOS_A_LA_VISTA).map(m => esc(m.nombre)).join(', ')}. Están en Progreso.</p></div>` : '');
  function girar() {
    document.querySelectorAll('[data-medalla-gira]').forEach(e => {
      const im = new Image();
      im.onload = () => {
        if (!e.isConnected) return;
        // Las de DEC-060 traen la vuelta entera (4 filas) y las de DEC-069 media (2 filas), que alcanza porque las dos caras son iguales: el tamaño lo dice.
        const filas = Math.round((im.naturalHeight * 5) / im.naturalWidth), cuadros = filas * 5;
        e.innerHTML = ''; e.style.backgroundImage = `url(${im.src})`; e.style.backgroundSize = `500% ${filas * 100}%`; e.style.backgroundPosition = '25% 0'; // de frente
        if (quieto()) return;
        const t0 = performance.now(), paso = t => { if (!e.isConnected) return; const k = Math.floor(((Math.max(0, t - t0) / (130 * cuadros)) % 1) * cuadros); if (e.k !== k) { e.k = k; e.style.backgroundPosition = `${(k % 5) * 25}% ${(Math.floor(k / 5) * 100) / (filas - 1)}%`; } requestAnimationFrame(paso); };
        requestAnimationFrame(paso);
      };
      im.src = archivo(e.dataset.medallaGira);
    });
  }
  function abrirMedalla(m) {
    const antes = document.activeElement, r = document.createElement('div');
    r.id = 'medalla-raiz'; r.className = 'velo'; r.innerHTML = htmlMedalla(m); document.body.append(r);
    const b = r.querySelector('[data-medalla-cerrar]');
    const cerrar = () => { r.remove(); document.removeEventListener('keydown', tecla); if (antes && antes.isConnected) antes.focus({ preventScroll: true }); };
    const tecla = ev => { if (ev.key === 'Escape') cerrar(); else if (ev.key === 'Tab') { ev.preventDefault(); b.focus(); } }; // la hoja solo tiene un botón
    document.addEventListener('keydown', tecla);
    r.onclick = ev => { if (ev.target === r || ev.target.closest('[data-medalla-cerrar]')) cerrar(); };
    b.focus({ preventScroll: true }); girar();
  }
  const conectarMedallas = (raiz, l) => raiz.querySelectorAll('[data-medalla]').forEach(b => b.onclick = () => abrirMedalla(l.find(m => m.id === b.dataset.medalla)));

  /* ---------- Lo que usan Progreso y el cierre ---------- */
  // Un adorno nunca impide abrir Progreso ni cerrar una sesión: si un dato raro lo rompe, no se muestra.
  const seguro = f => (...a) => { try { return f(...a); } catch (e) { console.warn('Logros: no se pudo calcular', e); return ''; } };
  const htmlDeSemana = seguro((perfil, hoy, enPausa) => htmlCuerpo(LOGROS.musculosDeLaSemana(perfil, hoy), elegido, enPausa));
  const htmlDeMedallas = seguro(perfil => htmlMedallas(LOGROS.medallas(perfil)));
  const conectar = seguro((raiz, perfil, hoy, enPausa) => { conectarMedallas(raiz, LOGROS.medallas(perfil)); conectarCuerpo(raiz, LOGROS.musculosDeLaSemana(perfil, hoy), enPausa); });
  const premiosDe = seguro((perfil, sessionId) => htmlPremios(LOGROS.nuevasDe(perfil, sessionId)));
  const medallasDe = perfil => seguro(LOGROS.medallas)(perfil) || []; // para Vestir a Ketti
  const archivosDeMedallas = () => LOGROS.MEDALLAS.map(m => archivo(m.id));

  return { htmlDeSemana, htmlDeMedallas, conectar, htmlDondeDuele, conectarDondeDuele, premiosDe, medallasDe, girar, archivosDeMedallas };
});
