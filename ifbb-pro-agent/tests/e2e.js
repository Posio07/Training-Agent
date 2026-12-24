/* Recorrido end-to-end en Chromium móvil de la app real: crea un perfil, revisa cada pestaña, registra una sesión y
 * progreso, exporta/duplica/importa, comprueba la pausa por lesión (DEC-009/DEC-011) y que no hay errores de consola.
 * El detalle de la pantalla de sesión está en tests/e2e-sesion.js; el del progreso por variante, en e2e-progreso.js.
 * Uso: NODE_PATH=/opt/node22/lib/node_modules node ifbb-pro-agent/tests/e2e.js */
const path = require('path');
const fs = require('fs');
const { salir, anotarDolor, irAEjercicio, abrir } = require('./e2e-comun.js');

(async () => {
  const { page, errores: errors, base, cerrar } = await abrir({ reloj: true, descargas: true, abrir: false });

  const shots = path.join(__dirname, '..', '..', '.e2e-shots');
  fs.mkdirSync(shots, { recursive: true });
  const shot = name => page.screenshot({ path: path.join(shots, name + '.png'), fullPage: true });

  await page.goto(base, { waitUntil: 'networkidle' });
  await shot('01-empty');
  await page.click('#btn-new');
  await page.fill('input[name=name]', 'Óscar · Prep');
  await page.fill('input[name=age]', '32');
  await page.fill('input[name=heightCm]', '176');
  await page.fill('input[name=weightKg]', '84');
  await page.fill('input[name=neckCm]', '40');
  await page.fill('input[name=waistCm]', '88');
  await page.selectOption('select[name=level]', 'intermediate');
  await page.selectOption('select[name=daysPerWeek]', '5');
  await page.selectOption('select[name=division]', 'classic_m');
  await page.selectOption('select[name=goal]', 'cut');
  await shot('02-form');
  await page.click('button[type=submit]');
  await page.waitForSelector('#entreno');
  await shot('03-summary');
  if (await page.locator('.tab').count() !== 4) throw new Error('la app tiene cuatro pestañas (DEC-058)');

  for (const [tab, marker] of [['diet', 'Hoy comes'], ['diet', 'Suplementos con respaldo'], ['profiles', 'Medidas y meta'], ['progress', 'Anotar medidas'], ['plan', 'Empezar a subir']]) {
    await page.click(`[data-tab=${tab}]`);
    await page.waitForFunction(m => document.querySelector('#view').textContent.includes(m), marker, { timeout: 5000 }).catch(() => {});
    const txt = await page.textContent('#view');
    if (!txt.includes(marker)) throw new Error(`tab ${tab} missing "${marker}"`);
    await shot(`04-${tab}`);
  }
  const training = await page.$$eval('[data-toggle-day]', els => els.length);
  if (training !== 5) throw new Error(`expected 5 training days, got ${training}`);

  // Indicador "Siguiente" (orden del split, no la fecha): sin sesiones registradas marca el Día 1 y es el único.
  const tagsAntes = await page.$$eval('[data-toggle-day]', els => els.map(e => e.dataset.toggleDay + ':' + e.querySelector('span').textContent.trim()).filter(t => /Siguiente|medias|Hecho/.test(t)));
  if (tagsAntes.join() !== '0:Siguiente') throw new Error('sin sesiones, "Siguiente" debía marcar solo el Día 1: ' + tagsAntes.join());

  // Modo sesión: abrir el día marcado, registrar una serie, saltar el descanso,
  // terminar temprano y verificar el resumen + el guardado.
  await page.waitForSelector('.session-body:not([inert]) [data-start-session]');
  await page.click('.session-body:not([inert]) [data-start-session]');
  await page.waitForSelector('.session-mode');
  await shot('06-session-mode');
  await page.fill('[data-sm-weight="0"]', '60');
  await page.fill('[data-sm-reps="0"]', '5');
  await page.click('[data-sm-done="0"]');
  await page.waitForSelector('#sm-timer');
  await shot('07-session-timer');
  await page.click('#sm-timer-skip');
  await page.waitForSelector('#sm-timer', { state: 'detached' });
  await salir(page, 'sm-finish');
  await page.waitForSelector('#sm-back-to-plan');
  const summaryTxt = await page.textContent('.session-mode-body');
  if (!/1 de \d+ series/.test(summaryTxt) || !/Hoy acampas aquí/.test(summaryTxt) || /¡Cima!/.test(summaryTxt)) throw new Error('session summary missing series count');
  await shot('08-session-summary');
  const workouts = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].workouts);
  if (!workouts || workouts.length < 1 || workouts[0].reps !== 5 || workouts[0].weight !== 60) throw new Error('workout set not saved correctly: ' + JSON.stringify(workouts));
  if (!/^[a-z]+\.[a-z_]+$/.test(workouts[0].exerciseId || '')) throw new Error('workout set saved without a stable exerciseId: ' + JSON.stringify(workouts[0]));
  await page.click('#sm-back-to-plan');
  await page.waitForSelector('#session-mode-root', { state: 'detached' });
  await page.waitForSelector('#entreno');
  // Con el Día 1 registrado (aunque haya terminado temprano), "Siguiente" pasa al Día 2.
  // El plan se vuelve a pintar justo después de cerrar la sesión: se espera a que cambie antes de leerlo (si no cambia, falla la comprobación).
  await page.waitForFunction(() => /medias/.test(document.querySelector('[data-toggle-day="0"]').textContent), null, { timeout: 5000 }).catch(() => {});
  const tagsDespues = await page.$$eval('[data-toggle-day]', els => els.map(e => e.dataset.toggleDay + ':' + e.querySelector('span').textContent.trim()).filter(t => /Siguiente|medias|Hecho/.test(t)));
  if (tagsDespues.join() !== '0:A medias,1:Siguiente') throw new Error('tras registrar el Día 1 a medias, debía quedar marcado y "Siguiente" pasar al Día 2: ' + tagsDespues.join());
  // Elegir otro día a mano: se abre el Día 1 y se empieza ese (la segunda sesión necesita el mismo ejercicio).
  await page.click('[data-toggle-day="0"]');

  // Fase 5: segunda sesión del mismo ejercicio ya con un "última vez" real
  // -> la barra cargada debe dibujar discos en vez del aviso "sin historial".
  await page.click('#day-body-0 [data-start-session]');
  await page.waitForSelector('.session-mode');
  // Solo logueamos el top set en la sesión anterior, así que el back-off
  // puede seguir sin historial propio: lo que importa es que el top set
  // (el que sí tiene "última vez") ya dibuje discos reales.
  await page.click('#sm-mas');
  const platebarHtml = await page.innerHTML('.hoja');
  await page.click('[data-sm-cerrar-hoja]');
  if (!/platebar-weight/.test(platebarHtml)) throw new Error('la barra cargada no dibujó discos con una "última vez" ya registrada');
  if (!/<svg class="platebar"/.test(platebarHtml)) throw new Error('no se encontró el SVG de la barra cargada');
  await shot('09-platebar');

  // DEC-015: sesión persistente. Se registra una serie, se "cierra la app" (recarga) a mitad y
  // al volver se ofrece Reanudar; se reanuda sin duplicar, se termina y no queda nada en curso.
  const sessionKey = () => page.evaluate(() => localStorage.getItem(window.SESSION_STORE.STORAGE_KEY));
  if (!(await sessionKey())) throw new Error('la sesión en curso no se guardó al empezar');
  await page.fill('[data-sm-weight="0"]', '70');
  await page.fill('[data-sm-reps="0"]', '6');
  await page.click('[data-sm-done="0"]');
  await page.waitForSelector('#sm-timer');
  // DEC-015 Paso 3: el descanso es un timestamp de fin. Se "bloquea la pantalla" 60 s (el reloj avanza, los
  // ticks no importan) y al volver a estar visible el tiempo tiene que ser el correcto.
  const secs = t => { const m = t.trim().match(/^(\d+):(\d{2})$/); return Number(m[1]) * 60 + Number(m[2]); };
  const rest0 = secs(await page.textContent('#sm-timer-num'));
  const restSaved = JSON.parse(await sessionKey()).rest;
  if (!restSaved || !(restSaved.endAt > Date.now() - 1000)) throw new Error('el descanso no se guardó con su timestamp de fin: ' + JSON.stringify(restSaved));
  await page.evaluate(() => { window.__off += 60000; document.dispatchEvent(new Event('visibilitychange')); });
  const rest1 = secs(await page.textContent('#sm-timer-num'));
  if (Math.abs((rest0 - 60) - rest1) > 2) throw new Error(`tras 60 s con la pantalla bloqueada debían faltar ~${rest0 - 60} s y se ve ${rest1}`);
  await shot('10b-timer-after-lock');
  await page.evaluate(() => { window.__off = 0; });
  const saved = JSON.parse(await sessionKey());
  if (saved.status !== 'en_curso' || !saved.values[0][0].done || saved.values[0][0].weight !== 70 || !saved.values[0][0].doneAt) throw new Error('la serie no quedó autoguardada: ' + JSON.stringify(saved.values[0][0]));
  await page.reload();
  await page.waitForSelector('#resume-prompt');
  const promptTxt = await page.textContent('#resume-prompt');
  if (!/1\/\d+ series hechas/.test(promptTxt)) throw new Error('el aviso de reanudar no cuenta la serie hecha: ' + promptTxt);
  await shot('10-resume-prompt');
  await page.click('#resume-yes');
  await page.waitForSelector('.session-mode');
  // El descanso en marcha sobrevive al cierre y sigue con lo que falta.
  await page.waitForSelector('#sm-timer');
  if (secs(await page.textContent('#sm-timer-num')) <= 0) throw new Error('el descanso reanudado debería seguir en marcha');
  await page.click('#sm-timer-skip');
  if ((await page.evaluate(() => JSON.parse(localStorage.getItem(window.SESSION_STORE.STORAGE_KEY)).rest)) !== null) throw new Error('saltar el descanso debería limpiarlo');
  if (!/^70×6/.test((await page.textContent('[data-sm-edit="0"]')).trim())) throw new Error('al reanudar no volvió el peso registrado');
  // DEC-015 Paso 2: editar una serie ya registrada de la sesión en curso (peso 70 -> 72.5, reps 6 -> 5).
  const getRows = () => page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].workouts);
  await page.click('[data-sm-edit="0"]');
  await page.waitForSelector('.set-editor');
  await shot('11-set-editor');
  await page.fill('.set-editor [name=reps]', '0');
  await page.click('.set-editor button[type=submit]');
  if (!(await page.textContent('.toast, #toast')).match(/repeticiones/i)) throw new Error('reps 0 debería rechazarse con un mensaje');
  await page.fill('.set-editor [name=weight]', '72.5');
  await page.fill('.set-editor [name=reps]', '5');
  await page.click('.set-editor button[type=submit]');
  await page.waitForSelector('.set-editor', { state: 'detached' });
  if (!/^72,5×5/.test((await page.textContent('[data-sm-edit="0"]')).trim())) throw new Error('la edición no se ve en la sesión');
  const afterEdit = JSON.parse(await sessionKey());
  if (afterEdit.values[0][0].weight !== 72.5 || afterEdit.values[0][0].reps !== 5) throw new Error('la edición no quedó guardada en la sesión');
  let mine = (await getRows()).filter(w => w.sessionId === saved.sessionId);
  if (mine.length !== 1 || mine[0].weight !== 72.5 || mine[0].reps !== 5) throw new Error('la edición no llegó al historial: ' + JSON.stringify(mine));
  // Borrar la serie: sale del historial y el hueco vuelve a poder registrarse.
  await page.click('[data-sm-edit="0"]');
  await page.click('[data-editor-delete]');
  await page.click('#modal-confirm');
  await page.waitForSelector('[data-sm-done="0"]');
  mine = (await getRows()).filter(w => w.sessionId === saved.sessionId);
  if (mine.length !== 0) throw new Error('borrar no quitó la serie del historial');
  await page.fill('[data-sm-weight="0"]', '70');
  await page.fill('[data-sm-reps="0"]', '6');
  await page.click('[data-sm-done="0"]');
  await page.click('#sm-timer-skip');
  mine = (await getRows()).filter(w => w.sessionId === saved.sessionId);
  if (mine.length !== 1) throw new Error('volver a registrar la serie borrada debería dejar una sola fila');
  await salir(page, 'sm-finish');
  await page.waitForSelector('#sm-back-to-plan');
  if (await sessionKey()) throw new Error('al terminar, la sesión no debería seguir en curso');
  const after = await page.evaluate(() => { const pr = JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0]; return { sessions: pr.sessions, workouts: pr.workouts }; });
  const mineS = after.sessions.filter(x => x.sessionId === saved.sessionId);
  if (after.sessions.length !== 2 || mineS.length !== 1 || mineS[0].status !== "completada") throw new Error('la sesión reanudada debería quedar completada una sola vez: ' + JSON.stringify(after.sessions));
  const keys = after.workouts.filter(w => w.sessionId === saved.sessionId).map(w => w.setKey);
  if (keys.length !== 1 || !keys[0]) throw new Error('series duplicadas tras reanudar: ' + keys.join(','));
  await page.click('#sm-back-to-plan');
  await page.waitForSelector('#session-mode-root', { state: 'detached' });
  await page.reload();
  await page.waitForSelector('#entreno');
  if (await page.$('#resume-prompt')) throw new Error('no debería ofrecer reanudar una sesión ya completada');

  // Descartar: empezar otra, registrar una serie, recargar y descartar borra sus series.
  await page.waitForSelector('.session-body:not([inert]) [data-start-session]');
  await page.click('.session-body:not([inert]) [data-start-session]');
  await page.waitForSelector('.session-mode');
  await page.fill('[data-sm-weight="0"]', '40');
  await page.fill('[data-sm-reps="0"]', '10');
  await page.click('[data-sm-done="0"]');
  await page.click('#sm-timer-skip');
  await page.reload();
  await page.waitForSelector('#resume-prompt');
  await page.click('#resume-no');
  await page.click('#modal-confirm');
  await page.waitForSelector('#resume-prompt', { state: 'detached' });
  if (await sessionKey()) throw new Error('descartar debería borrar la sesión en curso');
  const discarded = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].workouts.filter(w => w.setKey).length);
  if (discarded !== 2) throw new Error('descartar debería dejar solo las series de las 2 sesiones completadas, hay ' + discarded);

  // DEC-015 Paso 2: editar y borrar en el historial de sesiones (Progreso).
  await page.click('.tab[data-tab=progress]');
  await page.waitForSelector('.hist-session');
  await page.click('.hist-session summary');
  await page.click('[data-hist-edit]');
  await page.fill('.set-editor [name=weight]', '99');
  await page.fill('.set-editor [name=reps]', '3');
  await page.click('.set-editor button[type=submit]');
  await page.waitForSelector('.set-editor', { state: 'detached' });
  const edited = (await getRows()).filter(w => w.weight === 99 && w.reps === 3 && w.editedAt);
  if (edited.length !== 1) throw new Error('editar en el historial no se guardó');
  const rowsBefore = (await getRows()).length;
  await page.click('.hist-session[open] [data-hist-edit]');
  await page.click('[data-editor-delete]');
  await page.click('#modal-confirm');
  await page.waitForFunction(n => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].workouts.length === n - 1, rowsBefore);

  // Progreso (ya estamos en la pestaña: volver a hacer clic re-renderiza y borra lo que se escribe)
  const future = new Date(); future.setDate(future.getDate() + 7);
  await page.click('#log-form summary');
  await page.fill('#log-form input[name=weightKg]', '83.2');
  await page.fill('#log-form input[name=date]', future.toISOString().slice(0, 10));
  await page.click('#log-form button[type=submit]');
  await page.waitForSelector('#btn-apply');
  if (!/83[.,]2 kg/.test(await page.textContent('#view'))) throw new Error('log rows missing');
  await shot('05-progress');
  await page.click('#btn-apply');
  await page.waitForSelector('.modal-overlay');
  await page.click('#modal-confirm');
  await page.waitForSelector('#entreno');
  const w = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles[0].data.weightKg);
  if (w !== 83.2) throw new Error('apply last measurement failed: ' + w);

  // Perfiles: segundo perfil femenino, duplicar, persistencia tras recarga
  await page.click('.tab[data-tab=profiles]');
  await page.click('#d-perfiles > summary');
  await page.click('#btn-new');
  await page.selectOption('select[name=sex]', 'F');
  await page.fill('input[name=name]', 'Ana · Bikini');
  await page.fill('input[name=age]', '27');
  await page.fill('input[name=heightCm]', '163');
  await page.fill('input[name=weightKg]', '58');
  await page.fill('input[name=bodyFatPct]', '22');
  await page.selectOption('select[name=division]', 'bikini_w');
  await page.fill('input[name=targetDate]', '2027-03-15');
  await page.click('button[type=submit]');
  await page.waitForSelector('#entreno');
  await page.click('.tab[data-tab=profiles]');
  await page.click('#btn-dup');
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('.tab[data-tab=profiles]');
  await page.waitForSelector('.profile-item');
  const items = await page.$$eval('.profile-item', els => els.map(e => e.querySelector('.name').textContent));
  if (items.length !== 3) throw new Error('expected 3 profiles, got ' + items.join(','));
  await shot('06-profiles');

  // Fuentes
  await page.click('.tab[data-tab=profiles]');
  await page.click('#d-fuentes > summary');
  await page.waitForSelector('.source-item');
  const srcCount = await page.$$eval('.source-item', e => e.length);
  if (srcCount < 15) throw new Error('sources missing');
  await shot('07-sources');

  // DEC-011: lesión declarada → plan en pausa con advertencia y derivación →
  // confirmación explícita por zona (con fecha) → al agregar otra zona solo se
  // vuelve a pedir la nueva. Los textos nunca dicen "adaptado a la lesión".
  await page.click('.tab[data-tab=profiles]');
  await page.click('#btn-new');
  await page.fill('input[name=name]', 'Lesión · Test');
  await page.fill('input[name=age]', '35');
  await page.fill('input[name=heightCm]', '178');
  await page.fill('input[name=weightKg]', '85');
  await page.fill('input[name=neckCm]', '40');
  await page.fill('input[name=waistCm]', '88');
  await page.check('input[name=injuryZones][value=shoulder]');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-injury-clearance="shoulder"]');
  if (await page.$('#entreno')) throw new Error('con una lesión sin confirmar el plan no debería mostrarse');
  const pausa = await page.textContent('#view');
  if (!/Plan en pausa/.test(pausa) || !/no puede adaptar una rutina a una lesión/.test(pausa) || !/Hombro/.test(pausa) || !/E4/.test(pausa)) throw new Error('la pausa por lesión no muestra advertencia + derivación + etiqueta E4: ' + pausa.slice(0, 400));
  if (/adaptad[oa] a (tu|la) lesi/i.test(pausa)) throw new Error('un texto afirma que la rutina está adaptada a la lesión');
  if (/Se pide de nuevo/.test(pausa)) throw new Error('la primera pausa por lesión no debe llevar la línea de re-autorización');
  await page.click('[data-injury-clearance="shoulder"]');
  await page.waitForSelector('#entreno');
  const clearedHealth = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.find(p => p.data.name === 'Lesión · Test').data.health);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clearedHealth.injuries[0].clearanceDate || '')) throw new Error('la autorización no quedó guardada con fecha: ' + JSON.stringify(clearedHealth.injuries));
  // Con la lesión autorizada el plan se muestra y no lleva ninguna de las variantes que la zona excluye (DEC-009, capa 3).
  await page.waitForSelector('[data-start-session="0"]');
  const excluidasHombro = await page.evaluate(() => window.CORE_V2_REGISTRO.valor('EXCLUSIONES_POR_LESION').shoulder);
  const variantesDelPlan = await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.find(x => x.data.name === 'Lesión · Test');
    return p.planGuardado.plan.sesiones.flatMap(s => s.ejercicios.map(e => e.varianteId));
  });
  const coladas = excluidasHombro.filter(id => variantesDelPlan.includes(id));
  if (coladas.length) throw new Error('el plan incluye variantes excluidas por la lesión de hombro: ' + coladas.join(', '));

  // DEC-011: al agregar otra zona solo se vuelve a pedir la nueva, y la ya confirmada conserva su fecha.
  await page.click('.tab[data-tab=profiles]');
  await page.click('#btn-edit');
  await page.check('input[name=injuryZones][value=knee]');
  await page.click('button[type=submit]');
  await page.waitForSelector('[data-injury-clearance="knee"]');
  if (await page.$('[data-injury-clearance="shoulder"]')) throw new Error('al agregar una zona no debería volver a pedirse la ya confirmada');
  if (/Se pide de nuevo/.test(await page.textContent('#view'))) throw new Error('una zona NUEVA es una primera autorización: no lleva la línea de re-autorización');
  const afterAdd = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.find(p => p.data.name === 'Lesión · Test').data.health.injuries);
  if (afterAdd.find(i => i.zone === 'shoulder').clearanceDate !== clearedHealth.injuries[0].clearanceDate) throw new Error('se perdió la fecha de la zona ya confirmada');

  // DEC-011 (ajuste) · re-autorización en navegador: si sube el dolor de una zona
  // se invalida SOLO esa autorización y el plan se pausa con el mismo flujo; si el
  // dolor baja no se pide nada; un cambio de diagnóstico también pausa.
  const injuriesOf = () => page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.find(p => p.data.name === 'Lesión · Test').data.health.injuries);
  const editInjuries = async (fn) => { await page.click('.tab[data-tab=profiles]'); await page.click('#btn-edit'); await fn(); await page.click('button[type=submit]'); };
  await page.click('[data-injury-clearance="knee"]');
  await page.waitForSelector('#entreno');
  const authorized = await injuriesOf();
  if (authorized.some(i => !i.clearanceDate)) throw new Error('las dos zonas deberían estar autorizadas: ' + JSON.stringify(authorized));
  await editInjuries(() => page.check('input[name=injuryPainNow][value=shoulder]')); // sube el dolor del hombro
  await page.waitForSelector('[data-injury-clearance="shoulder"]');
  if (await page.$('#entreno')) throw new Error('subir el dolor de una zona autorizada debería pausar el plan');
  if (await page.$('[data-injury-clearance="knee"]')) throw new Error('la rodilla no empeoró: no debería volver a pedirse');
  // La línea explica el motivo, nombra solo la zona que empeoró y va ARRIBA del texto de siempre.
  const pausaDolor = await page.textContent('#view');
  const lineaReauth = pausaDolor.match(/Se pide de nuevo porque registraste dolor o cambiaste el diagnóstico en ([^.]*)\./);
  if (!lineaReauth || lineaReauth[1] !== 'Hombro') throw new Error('la pausa por subida de dolor debería explicar el motivo y nombrar solo el Hombro: ' + (lineaReauth ? lineaReauth[1] : pausaDolor.slice(0, 300)));
  if (pausaDolor.indexOf('Se pide de nuevo') > pausaDolor.indexOf('Declaraste una lesión')) throw new Error('la línea de re-autorización debe ir arriba del texto actual');
  const afterPainUp = await injuriesOf();
  if (afterPainUp.find(i => i.zone === 'shoulder').clearanceDate !== null || afterPainUp.find(i => i.zone === 'knee').clearanceDate !== authorized.find(i => i.zone === 'knee').clearanceDate) throw new Error('la invalidación debería ser solo de la zona que empeoró: ' + JSON.stringify(afterPainUp));
  await page.click('[data-injury-clearance="shoulder"]');
  await page.waitForSelector('#entreno');
  await editInjuries(() => page.uncheck('input[name=injuryPainNow][value=shoulder]')); // baja el dolor del hombro
  await page.waitForSelector('#entreno');
  if (await page.$('[data-injury-clearance]')) throw new Error('bajar el dolor no debería pedir ninguna autorización');
  await editInjuries(() => page.check('input[name=injuryDiagnosed][value=knee]')); // cambia el diagnóstico de la rodilla
  await page.waitForSelector('[data-injury-clearance="knee"]');
  if (await page.$('[data-injury-clearance="shoulder"]') || await page.$('#entreno')) throw new Error('un cambio de diagnóstico debería pausar el plan solo por esa zona');
  const pausaDiag = (await page.textContent('#view')).match(/Se pide de nuevo porque registraste dolor o cambiaste el diagnóstico en ([^.]*)\./);
  if (!pausaDiag || pausaDiag[1] !== 'Rodilla') throw new Error('la pausa por cambio de diagnóstico debería nombrar solo la Rodilla: ' + (pausaDiag && pausaDiag[1]));
  await page.click('[data-injury-clearance="knee"]');
  await page.waitForSelector('#entreno');
  const afterReconfirm = await injuriesOf();
  if (afterReconfirm.some(i => 'clearanceInvalidated' in i)) throw new Error('al confirmar se debe apagar la marca de re-autorización: ' + JSON.stringify(afterReconfirm));

  // DEC-009 (privacidad) en navegador: el export descargado no trae datos de
  // salud; importar un archivo viejo (con health y painFlags) los ignora, y si ya
  // hay un perfil local con lesiones se avisa antes (cancelar no importa nada).
  const healthKeys = /"(health|painFlags|painNow|painSessions|clearanceDate|injuries|screening|diabetes)":/;
  await page.click('.tab[data-tab=profiles]');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#d-copia > summary').then(() => page.click('#btn-export'))]);
  const exportedText = fs.readFileSync(await download.path(), 'utf8');
  if (healthKeys.test(exportedText)) throw new Error('el export descargado incluye datos de salud: ' + exportedText.match(healthKeys)[0]);
  if (JSON.parse(exportedText).data.name !== 'Lesión · Test') throw new Error('el export no es del perfil activo');
  const legacyPath = path.join(shots, 'legacy-export.json');
  const localProfile = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.find(p => p.data.name === 'Lesión · Test'));
  if (!localProfile.data.health.injuries.length) throw new Error('el perfil local de prueba debería tener lesiones');
  fs.writeFileSync(legacyPath, JSON.stringify(Object.assign({}, localProfile, { painFlags: { shoulder_press_safe: { flagged: true, cleanStreak: 0, lastSessionId: 'x', painSessions: [] } } })));
  const countProfiles = () => page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.length);
  const before = await countProfiles();
  let warned = '';
  page.once('dialog', d => { warned = d.message(); d.dismiss(); });
  await page.setInputFiles('#file-import', legacyPath);
  await page.waitForFunction(() => /Importación cancelada/.test(document.body.textContent));
  if (!/Ya tienes un perfil .* con lesiones declaradas/.test(warned) || !/NUEVO sin lesiones/.test(warned)) throw new Error('falta la advertencia antes de importar sobre un perfil con lesiones: ' + warned);
  if (await countProfiles() !== before) throw new Error('cancelar la advertencia no debería importar nada');
  page.once('dialog', d => d.accept());
  await page.setInputFiles('#file-import', legacyPath);
  await page.waitForFunction(n => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles.length === n, before + 1);
  const afterImport = await page.evaluate(() => JSON.parse(localStorage.getItem(window.__CLAVE)).profiles);
  const imported = afterImport[afterImport.length - 1];
  // `painFlags` existe siempre en el perfil nuevo (core-v2/almacen.js), pero tiene que quedar vacío.
  if (imported.data.health.injuries.length || Object.keys(imported.painFlags || {}).length || imported.data.health.screening.symptoms) throw new Error('el import guardó datos de salud del archivo: ' + JSON.stringify({ health: imported.data.health, painFlags: imported.painFlags }));
  if (!afterImport.find(p => p.id === localProfile.id).data.health.injuries.length) throw new Error('el import borró las lesiones del perfil local');

  // Service worker registrado y manifest válido
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
  const manifest = await (await page.request.get(base + 'manifest.webmanifest')).json();
  if (!manifest.icons || manifest.icons.length < 3) throw new Error('manifest icons missing');

  await cerrar();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`E2E OK · perfiles: ${items.join(' | ')} · fuentes: ${srcCount} · sw: ${sw}`);
})().catch(e => { console.error(e); process.exit(1); });
