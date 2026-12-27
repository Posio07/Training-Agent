/* La tarjeta «Tus comidas» de la pestaña Dieta y la de alergias (DEC-063), con la celiaquía (DEC-064). Las cuentas y los filtros están en comidas.js; las medidas caseras, en medidas.js (DEC-065); lo de cada día, en diario.js (DEC-072). */
(function () {
  'use strict';
  const C = window.COMIDAS, D = window.DIARIO, M = window.MEDIDAS, I = window.ICONOS_ALIMENTOS, GRAMOS_MAXIMOS = 2000, cual = l => l.map(x => C.NOMBRES[x].toLowerCase()).join(', ');
  // En una pregunta: si ya tolera esa nuez, lo que falta descartar son las otras.
  const buscado = (a, al) => C.porBuscar(a, al).map(x => (x === 'nueces' && a.alergenos.includes(x) ? 'otras nueces que te hagan reacción' : x === 'gluten' ? 'gluten (trigo, cebada, centeno o malta)' : cual([x]))).join(', ');
  const FRITO = ['patacones', 'tajadas', 'huevo_frito']; // se hacen en casa: lo que puede traer un alérgeno es el aceite
  const ESTADO = { crudo: 'pesado crudo', cocido: 'pesado ya cocido', listo: '' };
  const gramos = g => String(g).replace('.', ',');
  // «3 huevos · 150 g · pesado ya cocido»
  const cantidad = (a, g, ctx) => [M.texto(a, g), `${ctx.n0(g)} g`, ESTADO[a.estado]].filter(Boolean).join(' · ');

  const nombreDia = (f, hoy) => (f === D.NORMAL ? 'Mi día normal' : f === hoy ? 'Hoy' : f === D.mover(hoy, -1) ? 'Ayer' : new Date(f + 'T00:00:00').toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }));

  // Arriba de las comidas: qué día se está viendo y cómo moverse. `ctx.dia` es una fecha o D.NORMAL.
  function htmlDia(p, ctx) {
    const { esc, dia, hoy } = ctx;
    if (dia === D.NORMAL) return `<p class="fuerte" id="comidas-dia">Mi día normal</p><p class="help">Es tu plantilla: nada de aquí cuenta como comido. Desde cada día la cargas con un toque y cambias lo distinto.</p><button type="button" class="btn btn-block" data-dia="${hoy}">Volver a hoy</button>`;
    const flecha = (n, txt, no) => `<button type="button" class="btn" data-dia="${D.mover(dia, n)}" aria-label="${txt}" ${no ? 'disabled' : ''}>${n < 0 ? '‹' : '›'}</button>`;
    const anterior = D.mover(dia, -1), carga = [[D.NORMAL, 'Cargar mi día normal'], [anterior, dia === hoy ? 'Igual que ayer' : 'Igual que el día anterior']].filter(([o]) => D.tiene(p, o));
    return `<div class="dia-nav">${flecha(-1, 'Día anterior')}<b id="comidas-dia" aria-live="polite">${esc(nombreDia(dia, hoy))}</b>${flecha(1, 'Día siguiente', dia >= hoy)}</div>
      ${D.tiene(p, dia) ? '' : `<p class="help">${dia === hoy ? 'Todavía no anotas nada hoy.' : 'Sin registro este día.'} Anota lo que puedas: registrar solo una parte también puede ayudar. ${ctx.cite('RABER_2021')}</p>
      ${carga.map(([o, t]) => `<button type="button" class="btn btn-block" data-cargar="${o}">${t}</button>`).join('')}`}`;
  }
  // Debajo: los últimos días y la plantilla. Un día sin anotar dice «Sin registro», no 0; no hay rachas ni promedio.
  function htmlDias(p, ctx) {
    const { esc, n0, dia, hoy } = ctx; if (dia === D.NORMAL) return '';
    return `<div class="btn-row">${D.tiene(p, dia) ? '<button type="button" class="btn" data-hacer-normal>Guardar como mi día normal</button><button type="button" class="btn btn-danger" data-vaciar>Borrar este día</button>' : ''}<button type="button" class="btn" data-dia="${D.NORMAL}">${D.tiene(p, D.NORMAL) ? 'Ver' : 'Armar'} mi día normal</button></div>
      <details id="d-dias" ${ctx.diasAbiertos ? 'open' : ''}><summary>Tus últimos ${D.DIAS_A_LA_VISTA} días</summary>${D.semana(p, hoy).map(d => `<button type="button" class="comida-item" data-ver="${d.fecha}" ${d.fecha === dia ? 'aria-current="date"' : ''}><span><b>${esc(nombreDia(d.fecha, hoy))}</b></span><span class="num">${d.suma ? `${n0(d.suma.kcal)} kcal<small>${n0(d.suma.proteina)} g prot.</small>` : '<small>Sin registro</small>'}</span></button>`).join('')}
      <p class="help">Es lo que anotaste, que puede no ser todo lo que comiste. La app no cambia tus calorías por esto: se guía por tu peso, tu cintura y si dices que cumpliste.</p></details>`;
  }

  // ctx: { esc, n0, guardar, aviso, confirmar, cite, dia, hoy, verDia, cambioElDia, repintar, diasAbiertos }
  function html(p, plan, comidas, ctx, abiertas) {
    const { esc, n0 } = ctx, al = C.alergiasDe(p.data), { dia, hoy } = ctx, platos = D.de(p, dia), n = plan.nutrition;
    const cuantas = Math.max(comidas.length, platos.reduce((m, x, i) => (x && x.length ? i + 1 : m), 0));
    const todo = platos.flat().filter(Boolean), t = C.sumar(todo), falta = n.protein - t.proteina;
    const item = (it, c, i) => {
      const a = C.POR_ID[it.id]; if (!a) return '';
      const x = C.de(a, it.g), e = C.estado(a, al), malo = C.impide(a, al);
      const nota = e === 'no' ? (malo.length ? `Tiene ${cual(malo)}: cámbialo o quítalo` : 'Lo quitaste de tu lista') : e === 'pariente' ? `A veces reacciona quien tiene alergia a ${cual(C.pariente(a, al))}: consulta antes` : e === 'etiqueta' ? (al.marcadas.includes('gluten') && C.AVENA.includes(a.id) ? 'Solo si el paquete dice «sin gluten»: revísalo' : 'Revisa la etiqueta antes de comerlo') : '';
      return `<button type="button" class="comida-item" data-item="${c},${i}">${I.html(a)}<span><b>${esc(a.nombre)}</b><small>${cantidad(a, it.g, ctx)}</small>${nota ? `<small class="estado-mal">${esc(nota)}</small>` : ''}</span><span class="num">${n0(x.kcal)} kcal<small>${n0(x.proteina)} g prot.</small></span></button>`;
    };
    // La dieta de un día pasado pudo ser otra: ahí se muestra lo anotado, sin compararlo con la de hoy.
    const meta = dia === hoy || dia === D.NORMAL, cifra = (id, v, u, de) => `<div><b class="cifra" id="comidas-${id}">${v}</b><span>${meta ? `de ${de} ${u}` : u.replace(/^g /, '')}</span></div>`;
    const bloques = Array.from({ length: cuantas }, (_, c) => {
      const s = C.sumar(platos[c] || []), nombre = comidas[c] ? comidas[c].name : `Comida ${c + 1}`;
      return `<div class="comida"><div class="comida-tit"><b>${esc(nombre)}</b><small>${(platos[c] || []).length ? `${n0(s.kcal)} kcal · ${n0(s.proteina)} g de proteína` : meta && comidas[c] ? `Meta: ${comidas[c].p} g de proteína` : ''}</small></div>
        ${(platos[c] || []).map((it, i) => item(it, c, i)).join('')}
        <button type="button" class="btn btn-block" data-agregar="${c}">Agregar alimento</button>${!(platos[c] || []).length && fuentes(p, ctx, c).length ? `<button type="button" class="btn btn-block" data-copiar="${c}">Copiar de otra comida</button>` : ''}</div>`;
    }).join('');
    const pescado = meta && todo.length && !todo.some(C.esPescado) && (dia === D.NORMAL || D.faltaPescado(p, hoy)) && !al.marcadas.includes('pescado') ? `<p class="help">Dos días por semana, cambia una de estas proteínas por pescado que no sea frito. ${ctx.cite('AHA_2021')}</p>` : '';
    return `<div class="card" id="comidas"><h3>Tus comidas</h3>
      ${htmlDia(p, ctx)}
      ${todo.length ? `<div class="macros macros-2">${cifra('kcal', n0(t.kcal), 'kcal', n0(n.calories))}${cifra('prot', `${n0(t.proteina)} g`, 'g de proteína', n.protein)}
      ${cifra('carb', `${n0(t.carbohidrato)} g`, 'g de carbohidratos', n.carbs)}${cifra('grasa', `${n0(t.grasa)} g`, 'g de grasa', n.fat)}</div>
      ${meta ? `<p class="fuerte" id="comidas-falta">${falta >= C.FALTA_MINIMA ? `Te faltan unos ${n0(falta)} g de proteína. Al agregar un alimento te propongo con qué.` : 'Tu proteína del día está cubierta.'}</p>
      <p class="help">Los carbohidratos y la grasa son una guía: lo que manda son las calorías y la proteína.</p>` : ''}` : ''}
      ${bloques}${pescado}${htmlDias(p, ctx)}
      <p class="help">Las cifras son promedios de USDA: tu plato real cambia un poco. ${ctx.cite('USDA_SR')}</p></div>
      ${htmlAlergias(p, ctx, abiertas, true)}`;
  }

  function htmlAlergias(p, ctx, abiertas, conComidas) {
    const { esc } = ctx, al = C.alergiasDe(p.data), lista = Object.values(C.POR_ID);
    const parecidos = lista.filter(a => (C.choca(a, al.marcadas).length || C.pariente(a, Object.assign({}, al, { tolerados: [] })).length) && !C.conGluten(a, al) && !al.quitados.includes(a.id));
    const casilla = (attr, id, si, txt) => `<label class="check"><input type="checkbox" ${attr}="${esc(id)}" ${si ? 'checked' : ''}> ${esc(txt)}</label>`;
    return `<div class="card plegables" id="alergias"><details id="d-alergias" ${abiertas || C.hay(al) || al.sospecha ? 'open' : ''}><summary>Alergias, celiaquía y alimentos que no comes</summary>
      <p class="help">${conComidas ? 'Marca lo que no puedes comer. Lo quito de tus opciones, y lo que venga en paquete te pido revisarlo en la etiqueta.' : 'Marca lo que no puedes comer. La app deja de mostrarte la lista general de alimentos, que no toma en cuenta tus alergias.'} Se queda en este teléfono.</p>
      ${Object.keys(C.ALERGENOS).map(k => casilla('data-alergeno', k, al.marcadas.includes(k), C.ALERGENOS[k])).join('')}
      ${htmlCeliaquia(al, ctx, conComidas)}
      ${parecidos.length ? `<details id="d-tolerados"><summary>¿Ya comes alguno sin problema?</summary><p class="help">No hace falta quitar de más. Marca solo los que comes hoy sin ninguna reacción. Si tienes dudas, consulta antes a tu alergólogo. ${ctx.cite('EAACI_2025')}</p>${parecidos.map(a => casilla('data-tolerado', a.id, al.tolerados.includes(a.id), a.nombre)).join('')}</details>` : ''}
      <label for="quitar-otro">Quitar otro alimento</label>
      <select id="quitar-otro"><option value="">Elige uno</option>${lista.filter(a => !al.quitados.includes(a.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map(a => `<option value="${a.id}">${esc(a.nombre)}</option>`).join('')}</select>
      ${al.quitados.length ? `<div class="btn-row">${al.quitados.filter(id => C.POR_ID[id]).map(id => `<button type="button" class="btn" data-devolver="${id}">${esc(C.POR_ID[id].nombre)} ✕</button>`).join('')}</div>` : ''}
      <div class="alert warn">Si tu alergia no aparece aquí, la app no la filtra.</div>
      <p class="help">La app filtra alimentos, no trata alergias. Si tienes una, pídele a tu médico un plan de acción por escrito. Si alguna vez tuviste una reacción grave, pregúntale por el autoinyector de adrenalina. ${ctx.cite('EAACI_2025')}</p></details></div>`;
  }

  // Quien tiene el diagnóstico filtra el gluten; quien solo sospecha no debe quitarlo antes de los exámenes, así que no se le filtra.
  function htmlCeliaquia(al, ctx, conComidas) {
    const valor = al.marcadas.includes('gluten') ? 'si' : al.sospecha ? 'sospecha' : '', alergiaTrigo = al.marcadas.includes('trigo');
    const casa = 'En casa, evita que tu comida toque harina o migas: usa tabla, tostadora y aceite aparte. El control es con tu médico y un nutricionista.';
    const diagnosticada = conComidas ? 'Quito el trigo, la cebada y el centeno, también en la cerveza y la salsa de soya común. De lo que viene en paquete te pido leer la etiqueta, y de la avena, que diga «sin gluten».'
      : 'No comas trigo, cebada ni centeno: también están en la salsa de soya común. Lee la etiqueta de lo que viene en paquete, y come avena solo si dice «sin gluten». Aquí la app no revisa tus comidas.';
    // Con alergia al trigo, «sigue comiendo gluten» sería peligroso: manda la alergia.
    const sospecha = alergiaTrigo ? '<b>Sigue sin comer trigo: tienes alergia.</b> Los exámenes de celiaquía suelen hacerse comiendo gluten, así que no los prepares por tu cuenta. Dile a tu médico que tienes las dos cosas y que decida cómo hacerlos.'
      : `<b>No quites el gluten todavía.</b> Los exámenes se hacen mientras lo comes: sin él pueden salir mal. Pide cita con tu médico. Si ya lo dejaste, cuéntaselo y no vuelvas a comerlo por tu cuenta. Si el trigo te ha dado una reacción fuerte, no lo comas y consulta antes.${conComidas ? ' Por eso aquí no lo filtro.' : ''}`;
    const texto = valor ? `<div class="alert ${valor === 'si' ? 'info' : 'warn'}" id="celiaquia-nota">${valor === 'si' ? `${diagnosticada} ${casa}` : sospecha} ${ctx.cite('ACG_2023')}</div>` : '';
    return `<label for="celiaquia">Celiaquía</label><select id="celiaquia">${[['', 'No tengo'], ['si', 'Sí, diagnosticada'], ['sospecha', 'La sospecho, sin exámenes']].map(([v, t]) => `<option value="${v}" ${v === valor ? 'selected' : ''}>${t}</option>`).join('')}</select><p class="help">Si tu médico te quitó el gluten por otra causa, elige «Sí, diagnosticada».</p>${texto}`;
  }

  function wire(raiz, p, plan, ctx) {
    const q = s => raiz.querySelector(s), al = () => C.alergiasDe(p.data);
    const guardarAl = nuevo => { p.data = Object.assign({}, p.data, { health: Object.assign({}, window.ENGINE.normalizeProfile(p.data).health, { alergias: nuevo }) }); ctx.guardar(); };
    raiz.querySelectorAll('[data-agregar]').forEach(b => b.onclick = () => hojaAgregar(p, plan, Number(b.dataset.agregar), ctx, guardarAl));
    raiz.querySelectorAll('[data-copiar]').forEach(b => b.onclick = () => hojaCopiar(p, Number(b.dataset.copiar), b.closest('.comida').parentElement, ctx));
    raiz.querySelectorAll('[data-item]').forEach(b => b.onclick = () => { const [c, i] = b.dataset.item.split(',').map(Number); hojaItem(p, c, i, ctx, guardarAl); });
    // DEC-072: si pasó la medianoche con la app abierta, el primer toque solo trae el día nuevo: nada se anota en el equivocado.
    if (q('#comidas')) q('#comidas').addEventListener('click', e => { if (ctx.cambioElDia()) { e.preventDefault(); e.stopPropagation(); ctx.repintar(); ctx.aviso('Ya es otro día: aquí tienes el de hoy'); } }, true);
    raiz.querySelectorAll('[data-dia], [data-ver]').forEach(b => b.onclick = () => ctx.verDia(b.dataset.dia || b.dataset.ver));
    raiz.querySelectorAll('[data-cargar]').forEach(b => b.onclick = () => {
      const { revisar, no } = D.cargar(p, ctx.dia, b.dataset.cargar, al()), lista = l => l.map(it => C.POR_ID[it.id].nombre).join(', '); ctx.guardar();
      const fuera = (no.length ? ` No cargué ${lista(no)}: tiene algo que marcaste o lo quitaste.` : '') + (revisar.length ? ` Revisa y agrega a mano: ${lista(revisar)}.` : '');
      ctx.aviso(fuera ? `Listo.${fuera}` : 'Listo: cambia solo lo distinto');
    });
    const normal = q('[data-hacer-normal]'), vaciar = q('[data-vaciar]'), dias = q('#d-dias');
    if (normal) normal.onclick = async () => {
      if (D.tiene(p, D.NORMAL) && !(await ctx.confirmar('¿Reemplazo tu día normal por lo que anotaste este día?', { confirmLabel: 'Sí, reemplazar' }))) return;
      D.guardar(p, D.NORMAL, D.de(p, ctx.dia).map(l => l.map(it => Object.assign({}, it)))); ctx.guardar(); ctx.aviso('Guardado como tu día normal');
    };
    if (vaciar) vaciar.onclick = async () => { if (await ctx.confirmar('¿Borro todo lo que anotaste este día? No se puede deshacer.', { confirmLabel: 'Sí, borrar' })) { D.guardar(p, ctx.dia, []); ctx.guardar(); ctx.aviso('Día borrado'); } };
    if (dias) dias.ontoggle = () => ctx.alAbrirDias(dias.open);
    raiz.querySelectorAll('[data-alergeno]').forEach(x => x.onchange = () => guardarAl(C.marcar(al(), x.dataset.alergeno, x.checked)));
    raiz.querySelectorAll('[data-tolerado]').forEach(x => x.onchange = () => guardarAl(C.alternar(al(), 'tolerados', x.dataset.tolerado, x.checked)));
    raiz.querySelectorAll('[data-devolver]').forEach(x => x.onclick = () => guardarAl(C.alternar(al(), 'quitados', x.dataset.devolver, false)));
    q('#celiaquia').onchange = e => guardarAl(Object.assign(C.marcar(al(), 'gluten', e.target.value === 'si'), { sospecha: e.target.value === 'sospecha' }));
    q('#quitar-otro').onchange = e => { if (e.target.value) guardarAl(C.alternar(al(), 'quitados', e.target.value, true)); };
  }

  function hoja(titulo, ctx) {
    const velo = document.createElement('div'); velo.className = 'velo-hoja'; const antes = document.activeElement, dato = [...antes.attributes].find(a => a.name.startsWith('data-'));
    velo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true" aria-label="${ctx.esc(titulo)}"><div class="hoja-tit"><h3>${ctx.esc(titulo)}</h3><button type="button" aria-label="Cerrar" data-cerrar>✕</button></div><div class="hoja-cuerpo"></div></div>`;
    const cerrar = () => { velo.remove(); if (ctx.cambioElDia()) ctx.repintar(); document.removeEventListener('keydown', tecla); const v = antes.isConnected ? antes : dato && document.querySelector(`[${dato.name}="${dato.value}"]`); if (v) v.focus({ preventScroll: true }); }; // guardar repinta la pestaña: se busca el mismo botón
    const tecla = e => {
      const pregunta = document.querySelector('.modal-overlay');
      if (e.key === 'Escape') { if (pregunta) pregunta.querySelector('#modal-cancel').click(); else cerrar(); return; }
      if (e.key !== 'Tab') return;
      const f = [...(pregunta || velo).querySelectorAll('button, input, select')], i = f.indexOf(document.activeElement); // el foco no sale de lo que está abierto
      if (i === -1 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    };
    velo.onclick = e => { if (e.target === velo || e.target.closest('[data-cerrar]')) cerrar(); };
    document.addEventListener('keydown', tecla); document.body.appendChild(velo); velo.querySelector('[data-cerrar]').focus();
    return { cuerpo: velo.querySelector('.hoja-cuerpo'), cerrar };
  }
  // De dónde se puede copiar una comida: las otras del día y la misma de su día normal y del día anterior (DEC-072).
  function fuentes(p, ctx, c) {
    const { dia, hoy } = ctx, l = D.de(p, dia).map((_, i) => ({ dia, i })).filter(x => x.i !== c);
    if (dia !== D.NORMAL) [[D.NORMAL, 'de mi día normal'], [D.mover(dia, -1), dia === hoy ? 'de ayer' : 'del día anterior']].forEach(([d, cual]) => l.unshift({ dia: d, i: c, cual }));
    return l.map(x => Object.assign(x, { items: D.de(p, x.dia)[x.i] || [] })).filter(x => x.items.length);
  }

  function pregunta(a, al) {
    const puede = C.puedeTraer(a, al), celiaco = al.marcadas.includes('gluten');
    if (celiaco && C.AVENA.includes(a.id)) {
      const otros = Object.assign({}, al, { marcadas: al.marcadas.filter(x => x !== 'gluten') }), resto = buscado(a, otros);
      return `La avena común suele contaminarse con trigo. ¿El paquete dice «sin gluten»${resto ? ` y no contiene ni puede contener ${resto}` : ''}? Aun así, a algunas personas con celiaquía les cae mal: coméntalo con tu médico. Si cambias de marca, revísala otra vez.`;
    }
    const inicio = puede.length ? `Este producto puede traer ${cual(puede)}. ` : '';
    if (FRITO.includes(a.id)) return `${inicio}¿Revisaste el aceite con que se fríe y no contiene ni puede contener ${buscado(a, al)}?${celiaco ? ' Tampoco sirve si ahí se frió algo con harina.' : ''} Si cambia el aceite, revísalo otra vez.`;
    return `${inicio}¿Leíste la etiqueta del que compras y no contiene ni puede contener ${buscado(a, al)}? Si cambias de marca, léela otra vez.`;
  }

  // Con alergias, antes de anotar: un pariente pide decir que ya lo come sin reacción; un producto con etiqueta, que la leyó. Devuelve false si dijo que no.
  async function sinRiesgo(p, a, ctx, guardarAl) {
    let al = C.alergiasDe(p.data);
    if (C.estado(a, al) === 'pariente') {
      if (!(await ctx.confirmar(`Quien tiene alergia a ${cual(C.pariente(a, al))} a veces también reacciona a este alimento. ¿Ya lo comes sin ninguna reacción? Si no lo sabes, consulta antes a tu alergólogo.`, { confirmLabel: 'Sí, ya lo como', cancelLabel: 'No lo sé' }))) return false;
      al = C.alternar(al, 'tolerados', a.id, true); guardarAl(al);
    }
    if (C.estado(a, al) !== 'etiqueta') return true;
    if (!(await ctx.confirmar(pregunta(a, al), { confirmLabel: 'Sí, ya revisé', cancelLabel: 'Todavía no' }))) return false;
    guardarAl(C.alternar(al, 'etiquetas', a.id, true)); return true;
  }
  const NOTA = { etiqueta: ' · revisa la etiqueta', pariente: ' · consulta antes' };
  const filaOpcion = (o, ctx, al) => `<button type="button" class="comida-item" data-op="${o.a.id}" data-g="${o.g}">${I.html(o.a)}<span><b>${ctx.esc(o.a.nombre)}</b><small>${cantidad(o.a, o.g, ctx)}${(al && NOTA[C.estado(o.a, al)]) || ''}</small></span><span class="num">${ctx.n0(o.kcal)} kcal${o.difKcal == null ? '' : `<small>${Math.round(o.difKcal) === 0 ? 'igual' : `${o.difKcal > 0 ? '+' : '−'}${ctx.n0(Math.abs(o.difKcal))} kcal`}</small>`}</span></button>`;

  function pedirGramos(h, a, g, ctx, boton, alAceptar) {
    h.cuerpo.innerHTML = `<form><p class="con-ali">${I.html(a)}<span><b>${ctx.esc(a.nombre)}</b>${ESTADO[a.estado] ? `, ${ESTADO[a.estado]}` : ''}</span></p>
      <div class="contador" role="group" aria-label="Medida casera"><button type="button" data-mover="-1" aria-label="Menos">−</button><output id="medida" aria-live="polite"></output><button type="button" data-mover="1" aria-label="Más">+</button></div>
      <p class="help">Referencia: ${ctx.esc(a.porcion)}, ${gramos(a.porcionG)} g.${/taza/.test(a.porcion) ? ' Una taza son unos 240 ml, al ras.' : ''}</p>
      <label for="gramos">Gramos</label><input id="gramos" type="number" inputmode="decimal" min="1" max="${GRAMOS_MAXIMOS}" step="any" required value="${g}"><p class="fuerte" id="gramos-da"></p><button type="submit" class="gran">${boton}</button></form>`;
    const x = h.cuerpo.querySelector('#gramos'), da = h.cuerpo.querySelector('#gramos-da');
    const medida = h.cuerpo.querySelector('#medida'), ver = () => { const n = Number(x.value) || 0, v = C.de(a, n); medida.textContent = n > 0 ? M.siempre(a, n) : '—'; da.textContent = `${ctx.n0(v.kcal)} kcal · ${ctx.n0(v.proteina)} g de proteína · ${ctx.n0(v.carbohidrato)} g de carbohidratos · ${ctx.n0(v.grasa)} g de grasa`; };
    x.oninput = ver; ver(); if (boton === 'Agregar') h.cuerpo.querySelector('[data-mover="1"]').focus();
    h.cuerpo.querySelectorAll('[data-mover]').forEach(b => b.onclick = () => { x.value = M.mover(a, Number(x.value) || 0, Number(b.dataset.mover), GRAMOS_MAXIMOS); ver(); });
    h.cuerpo.querySelector('form').onsubmit = e => { e.preventDefault(); const v = Number(x.value); if (v > 0 && v <= GRAMOS_MAXIMOS) alAceptar(Math.round(v * 10) / 10); };
  }

  function hojaAgregar(p, plan, c, ctx, guardarAl) {
    const h = hoja('Agregar alimento', ctx), al = C.alergiasDe(p.data), ya = D.conocidos(p, ctx.dia, ctx.hoy);
    const sug = ctx.dia !== ctx.hoy && ctx.dia !== D.NORMAL ? [] : C.paraCompletar(plan.nutrition.protein - C.sumar(D.de(p, ctx.dia).flat()).proteina, al);
    h.cuerpo.innerHTML = `<label for="buscar-alimento">Busca un alimento</label><input id="buscar-alimento" type="search" autocomplete="off" placeholder="Por ejemplo, pollo"><div id="resultados" aria-live="polite"></div>`;
    const grupo = (titulo, l) => (l.length ? `<p class="fuerte">${titulo}</p>${l.map(o => filaOpcion(o, ctx, C.alergiasDe(p.data))).join('')}` : '');
    const res = h.cuerpo.querySelector('#resultados'), campo = h.cuerpo.querySelector('#buscar-alimento');
    const elegir = async b => { const a = C.POR_ID[b.dataset.op]; if (!(await sinRiesgo(p, a, ctx, guardarAl)) || !h.cuerpo.isConnected) return; pedirGramos(h, a, Number(b.dataset.g), ctx, 'Agregar', g => { D.poner(p, ctx.dia, c, null, { id: a.id, g }); h.cerrar(); ctx.guardar(); ctx.aviso(ctx.cambioElDia() && ctx.dia === ctx.hoy ? 'Quedó anotado en el día anterior' : 'Alimento agregado'); }); };
    const ver = () => {
      const l = C.buscar(campo.value, C.alergiasDe(p.data));
      res.innerHTML = campo.value.trim() ? (l.length ? l.map(a => { const e = C.estado(a, C.alergiasDe(p.data)); return `<button type="button" class="comida-item" data-op="${a.id}" data-g="${a.porcionG}">${I.html(a)}<span><b>${ctx.esc(a.nombre)}</b><small>${ctx.esc(a.porcion)}${NOTA[e] || ''}</small></span><span class="num">${ctx.n0(a.kcal * a.porcionG / 100)} kcal</span></button>`; }).join('') : '<p class="help">No lo encuentro. Prueba con otro nombre. Lo que quitaste por alergia o celiaquía no sale aquí.</p>')
        : grupo('Para completar tu proteína', sug) + grupo('Los que ya usas', C.usados(ya.platos, c, C.alergiasDe(p.data), ya.otros));
      res.querySelectorAll('[data-op]').forEach(b => b.onclick = () => elegir(b));
    };
    campo.oninput = ver; ver();
  }

  // Copiar no se salta la revisión: lo que pide leer la etiqueta o consultar antes no se copia, y se dice cuál.
  function hojaCopiar(p, c, tarjeta, ctx) {
    const h = hoja('Copiar de otra comida', ctx), nombres = [...tarjeta.querySelectorAll('.comida-tit b')].map(b => b.textContent);
    const l = fuentes(p, ctx, c);
    h.cuerpo.innerHTML = l.map((x, k) => {
      const { van, revisar, no } = C.copiables(x.items, C.alergiasDe(p.data)), lista = y => ctx.esc(y.map(it => C.POR_ID[it.id].nombre).join(', ')), titulo = ctx.esc(nombres[x.i]) + (x.cual ? ` ${x.cual}` : '');
      const notas = (no.length ? `<small class="estado-mal">No se copia, porque tiene algo que marcaste o lo quitaste: ${lista(no)}</small>` : '') + (revisar.length ? `<small class="estado-mal">No se copia sin revisarlo. Agrégalo a mano: ${lista(revisar)}</small>` : '');
      return van.length ? `<button type="button" class="comida-item" data-de="${k}"><span><b>${titulo}</b><small>${lista(van)}</small>${notas}</span><span class="num">${ctx.n0(C.sumar(van).kcal)} kcal</span></button>`
        : `<div class="comida-item" data-sin="${k}"><span><b>${titulo}</b>${notas}</span></div>`;
    }).join('');
    h.cuerpo.querySelectorAll('[data-de]').forEach(b => b.onclick = () => { C.copiables(l[Number(b.dataset.de)].items, C.alergiasDe(p.data)).van.forEach(it => D.poner(p, ctx.dia, c, null, it)); h.cerrar(); ctx.guardar(); ctx.aviso('Comida copiada'); });
  }

  function hojaItem(p, c, i, ctx, guardarAl) {
    const it = D.de(p, ctx.dia)[c][i], a = C.POR_ID[it.id], h = hoja('Tu alimento', ctx);
    pedirGramos(h, a, it.g, ctx, 'Guardar', g => { D.poner(p, ctx.dia, c, i, { id: a.id, g }); h.cerrar(); ctx.guardar(); });
    const ops = C.cambios(it, C.alergiasDe(p.data)), mas = document.createElement('div'), e = C.estado(a, C.alergiasDe(p.data));
    mas.innerHTML = `${e === 'etiqueta' ? '<button type="button" class="btn btn-block" id="ya-lei">Ya leí la etiqueta</button>' : e === 'pariente' ? '<button type="button" class="btn btn-block" id="ya-lei">Ya lo como sin reacción</button>' : C.alergiasDe(p.data).etiquetas.includes(a.id) ? '<button type="button" class="btn btn-block" id="otra-marca">Cambié de marca: revisar de nuevo</button>' : ''}
      ${ops.length ? `<p class="fuerte">Cambiar por, con la misma proteína</p>${ops.map(o => filaOpcion(o, ctx)).join('')}<p class="help">Igualo los gramos de proteína. No significa que den el mismo resultado para el músculo: eso no está probado alimento por alimento. ${ctx.cite('LIM_2021')}</p>` : ''}
      <button type="button" class="btn btn-danger btn-block" id="quitar-item">Quitar de esta comida</button>`;
    h.cuerpo.appendChild(mas);
    mas.querySelector('#quitar-item').onclick = () => { D.poner(p, ctx.dia, c, i, null); h.cerrar(); ctx.guardar(); };
    const lei = mas.querySelector('#ya-lei'); if (lei) lei.onclick = async () => { if (await sinRiesgo(p, a, ctx, guardarAl)) h.cerrar(); };
    const otra = mas.querySelector('#otra-marca'); if (otra) otra.onclick = () => { h.cerrar(); guardarAl(C.alternar(C.alergiasDe(p.data), 'etiquetas', a.id, false)); };
    mas.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { D.poner(p, ctx.dia, c, i, { id: b.dataset.op, g: Number(b.dataset.g) }); h.cerrar(); ctx.guardar(); ctx.aviso('Alimento cambiado'); });
  }

  window.PANTALLA_COMIDAS = { html, htmlAlergias, wire };
})();
