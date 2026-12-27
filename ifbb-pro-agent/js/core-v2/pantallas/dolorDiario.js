/* Lo que Entreno pregunta y dice del dolor entre sesiones (DEC-073): cómo amaneció la zona y por qué está marcada. Las reglas están en core-v2/dolor.js.
 * Nunca dice «recuperado» ni «curado»: que baje el dolor no prueba que el tejido sanó (NSCA, 5.ª ed.). Nada de esto sale del dispositivo (DEC-009). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../knowledge.js'), require('../registro.js'), require('../dolor.js'), require('./comun.js'));
  else root.CORE_V2_DOLOR_DIARIO = factory(root.KNOWLEDGE, root.CORE_V2_REGISTRO, root.CORE_V2_DOLOR, root.CORE_V2_COMUN);
})(typeof self !== 'undefined' ? self : this, function (K, REGISTRO, DOLOR, COMUN) {
  'use strict';
  const { esc } = COMUN;
  const MADRUGADA = 5; // hora
  const LIMITE = REGISTRO.valor('UMBRAL_DOLOR_BANDERA');
  const EN = { lumbar: 'la espalda baja', hombro: 'el hombro', rodilla: 'la rodilla' };
  const POR_QUE = { umbral: `Pasó de ${LIMITE} de 10 durante una serie.`, manana: 'A la mañana siguiente no había vuelto a como estaba.', semana: 'Dolió más que la semana anterior.' };
  const cite = id => `<span class="cite" title="${esc(K.SOURCES[id].short)}">${id}</span>`;

  const ayer = hoy => { const d = new Date(hoy + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  const cuando = (f, hoy) => (f === ayer(hoy) ? 'Ayer' : 'El ' + new Date(f + 'T00:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }));

  function htmlPregunta(q, hoy) {
    const deAyer = q.fecha === ayer(hoy), que = q.maximo == null ? `trabajaste ${EN[q.zona]} y no anotaste dolor` : `anotaste dolor de ${q.maximo} en ${EN[q.zona]}`;
    return `<div class="card card-aviso" data-dolor-pregunta="${q.zona}" data-sesion="${esc(q.sesionId)}"><h3>¿Cómo amaneció ${esc(EN[q.zona])}?</h3>
      <p>${esc(cuando(q.fecha, hoy))} ${esc(que)}. ${deAyer ? '¿Hoy está como antes de entrenar?' : '¿A la mañana siguiente estaba como antes de entrenar?'}</p>
      <div class="btn-row"><button type="button" class="btn" data-cedio="si">Sí, igual que antes</button><button type="button" class="btn" data-cedio="no">No, peor</button><button type="button" class="btn" data-cedio="">Ahora no</button></div></div>`;
  }
  function htmlMarcada(zona, rec) {
    return `<div class="card card-aviso" data-dolor-marcada="${zona}"><h3>Cuidando ${esc(EN[zona])}</h3>
      <p>${esc(POR_QUE[rec.motivo] || 'Anotaste dolor en esta zona.')} ${esc(DOLOR.consejo(zona))}</p>
      <details><summary>Qué cambia y cuándo se quita</summary><p>Los ejercicios que más la cargan van sin top set y sin subir de peso.</p>
      <p>La marca se quita cuando otra sesión que trabaje la zona quede en ${LIMITE} o menos y a la mañana siguiente esté como antes.</p>
      <p class="help">El límite viene de un estudio en tendón de Aquiles. En ${zona === 'lumbar' ? 'la espalda' : 'esta zona'} nadie ha probado cuál es el correcto. ${cite('SILBERNAGEL_2007')}${zona === 'lumbar' ? ` ${cite('NHS_LOTHIAN_2024')}` : ''}</p></details></div>`;
  }
  // `ctx`: { hoy, enCurso: id de la sesión sin terminar, hora }. De madrugada no se pregunta: todavía no amaneció.
  function html(banderas, { hoy, enCurso, hora }) {
    return (hora < MADRUGADA ? [] : DOLOR.preguntasDeHoy(banderas, hoy, enCurso)).map(q => htmlPregunta(q, hoy)).join('') + DOLOR.zonasMarcadas(banderas).map(z => htmlMarcada(z, banderas[z])).join('');
  }

  function mensaje(antes, despues, zona, cedio) {
    if (cedio === false) return `Voy a cuidar ${EN[zona]}: sin subir de peso en lo que más la carga.`;
    if (antes.marcada && !despues.marcada) return `Quité la marca de ${EN[zona]}. Vuelve a subir de a poco.`;
    return despues.marcada ? 'Anotado. La marca sigue hasta que otra sesión también salga bien.' : 'Dentro de lo aceptable. Sigue igual.';
  }
  // `ctx`: { perfil, hoy, guardar(), aviso(texto), repintar() }.
  function conectar(raiz, ctx) {
    raiz.querySelectorAll('[data-dolor-pregunta]').forEach(caja => caja.querySelectorAll('[data-cedio]').forEach(b => b.onclick = () => {
      const zona = caja.dataset.dolorPregunta, cedio = { si: true, no: false }[b.dataset.cedio], antes = ctx.perfil.painFlags[zona];
      ctx.perfil.painFlags = DOLOR.responder(ctx.perfil.painFlags, zona, caja.dataset.sesion, cedio === undefined ? null : cedio, ctx.hoy);
      ctx.guardar(); ctx.repintar();
      if (cedio !== undefined) ctx.aviso(mensaje(antes, ctx.perfil.painFlags[zona], zona, cedio));
    }));
  }

  return { html, conectar };
});
