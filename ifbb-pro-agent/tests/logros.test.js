/* Tests de lo logrado (DEC-060): las series por músculo cuentan como el plan, y las medallas premian constancia y progresión, nunca más series ni dolor. */
const test = require('node:test');
const assert = require('node:assert/strict');
const LOGROS = require('../js/logros.js');
const PANTALLA = require('../js/core-v2/pantallas/logros.js');
const ALMACEN = require('../js/core-v2/almacen.js');
const ENGINE = require('../js/engine.js');
const REPARTO = require('../js/core-v2/reparto.js');
const CAT = require('../js/core-v2/catalogo.js');
const CUERPO = require('../js/cumbre/cuerpo.js');

const LUNES = '2026-11-02'; // un lunes
const mas = n => new Date(Date.parse(LUNES + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const datos = { name: 'Ana', sex: 'M', age: 30, heightCm: 178, weightKg: 85, bodyFatPct: 15, activity: 'moderate', level: 'intermediate', daysPerWeek: 4, division: 'general_m', goal: 'cut' };
const perfil = extra => Object.assign(ALMACEN.crearPerfil(datos, { id: 'p1', planId: 'pl1', ahora: LUNES }), { workouts: [], sessions: [] }, extra);
const DIAS = perfil().planGuardado.plan.sesiones.length;
const serie = (id, peso, dia, o) => Object.assign({ sessionId: 's' + dia, date: mas(dia), exerciseId: id, setType: 'normal', setNumber: 1, weight: peso, reps: 8, pain: null, savedAt: dia }, o);
const sesion = (dia, i, o) => Object.assign({ sessionId: `x${dia}-${i}`, date: mas(dia), dayIndex: i, dayName: 'Día ' + i, setsDone: 5, setsTotal: 10, finishedAt: dia, diasPlan: DIAS }, o);
const semana = n => Array.from({ length: DIAS }, (_, i) => sesion(n * 7 + i, i));
const tiene = (p, id) => !!LOGROS.medallas(p).find(m => m.id === id).fecha;

test('hacer el plan completo llena cada músculo justo hasta su meta', () => {
  const p = perfil(), workouts = [];
  p.planGuardado.plan.sesiones.forEach((s, d) => s.ejercicios.forEach(e => { for (let k = 0; k < e.series; k++) workouts.push(serie(e.varianteId, 20, d)); }));
  const l = LOGROS.musculosDeLaSemana(Object.assign(p, { workouts }), mas(5));
  assert.equal(l.length, 10); l.forEach(m => { assert.ok(Math.abs(m.hechas - m.meta) < 0.06, `${m.id}: ${m.hechas} de ${m.meta}`); if (m.meta) assert.ok(m.parte > 0.99, m.id); });
  // Más series que las del plan no llenan más, y la semana siguiente empieza de cero.
  LOGROS.musculosDeLaSemana(Object.assign(p, { workouts: workouts.concat(workouts) }), mas(5)).forEach(m => assert.ok(m.parte <= 1));
  LOGROS.musculosDeLaSemana(p, mas(7)).forEach(m => assert.equal(m.hechas, 0));
});

test('directa 1, indirecta 0,5; una serie de otra semana o de un ejercicio que ya no existe no suma', () => {
  const l = LOGROS.musculosDeLaSemana(perfil({ workouts: [serie('chest.bench_press_barbell', 60, 0), serie('chest.bench_press_barbell', 60, -1), serie('no.existe', 60, 0)] }), mas(2)), de = id => l.find(m => m.id === id).hechas;
  assert.deepEqual(['chest', 'triceps', 'shoulders', 'back'].map(de), [1, 0.5, 0.5, 0]);
  CAT.VARIANTES.forEach(v => { const x = LOGROS.musculosDeLaSemana(perfil({ workouts: [serie(v.id, 10, 0)] }), LUNES), w = REPARTO.pesosDe(CAT, v.id); x.forEach(m => assert.equal(m.hechas, w[m.id] || 0, `${v.id} ${m.id}`)); });
});

test('en la semana de descarga la meta baja a la mitad', () => {
  const normal = LOGROS.musculosDeLaSemana(perfil(), LUNES), p = perfil(); require('../js/core-v2/descarga.js').empezar(p, LUNES);
  LOGROS.musculosDeLaSemana(p, LUNES).forEach((m, i) => assert.ok(Math.abs(m.meta - normal[i].meta / 2) < 0.06, m.id));
});

test('constancia: 2, 4, 6 y 8 semanas completas, sin que sean seguidas; una sesión a medias cuenta y un día que falta no', () => {
  const p = n => perfil({ sessions: [].concat(...n.map(semana)) });
  assert.deepEqual(['bosque', 'roca'].map(id => tiene(p([0]), id)), [false, false]);
  assert.ok(tiene(p([0, 5]), 'bosque') && !tiene(p([0, 5]), 'roca')); assert.ok(tiene(p([0, 1, 4, 9]), 'roca')); assert.ok(tiene(p([0, 1, 2, 3, 4, 5]), 'nubes')); assert.ok(tiene(p([0, 1, 2, 3, 4, 5, 6, 7]), 'nieve') && !tiene(p([0, 1, 2, 3, 4, 5, 6]), 'nieve'));
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(semana(1).slice(1)) }), 'bosque')); // le faltó un día
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(Array.from({ length: DIAS + 3 }, (_, i) => sesion(7 + (i % 7), 0))) }), 'bosque')); // repetir un día no reemplaza a los demás
  assert.ok(!tiene(perfil({ sessions: semana(0).concat(semana(1).map(s => Object.assign(s, { setsDone: 0 }))) }), 'bosque')); // sin series no hay sesión
});

test('cambiar el plan no quita una medalla ganada: cada sesión recuerda cuántos días tenía el plan', () => {
  const s = [0, 1].flatMap(semana).map(x => Object.assign(x, { diasPlan: 2 })).filter(x => x.dayIndex < 2);
  assert.ok(tiene(perfil({ sessions: s }), 'bosque'));
  assert.ok(!tiene(perfil({ sessions: s.map(x => { const c = Object.assign({}, x); delete c.diasPlan; return c; }) }), 'bosque'));
  // Y vuelve con la copia de seguridad.
  const ida = ENGINE.prepareImportedProfile(JSON.parse(JSON.stringify(ENGINE.exportProfile(perfil({ sessions: s })))), LUNES, 'otro');
  assert.ok(tiene(perfil({ sessions: ida.sessions }), 'bosque'));
});

test('progresión: subir de peso, récord de top set y 10 kilos; nunca con dolor, con más series ni con peso corporal', () => {
  const b = 'chest.bench_press_barbell', con = w => perfil({ workouts: w });
  assert.ok(!tiene(con([serie(b, 60, 0)]), 'escalon')); assert.ok(tiene(con([serie(b, 60, 0), serie(b, 62.5, 7)]), 'escalon'));
  assert.ok(!tiene(con([serie(b, 60, 0), ...Array.from({ length: 30 }, () => serie(b, 60, 7))]), 'escalon'), 'más series no');
  assert.ok(!tiene(con([serie(b, 60, 0), serie(b, 70, 7, { pain: 3 })]), 'escalon') && !tiene(con([serie(b, 60, 0), serie(b, 70, 7, { pain: 3 })]), 'mas10'), 'con dolor no');
  // El dolor vale para toda la sesión, también si fue en otra serie o en una que no se registró; y no sube la vara: se gana al repetir el peso sin dolor.
  const l = [serie(b, 60, 0), serie(b, 70, 7), serie(b, 70, 7, { pain: 7 })]; assert.ok(!tiene(con(l), 'escalon') && !tiene(con(l), 'mas10'));
  assert.ok(!tiene(perfil({ workouts: l.slice(0, 2), sessions: [sesion(7, 0, { sessionId: 's7', conDolor: true })] }), 'escalon'));
  assert.equal(LOGROS.medallas(con(l.concat(serie(b, 70, 14)))).find(m => m.id === 'mas10').fecha, mas(14));
  assert.ok(tiene(con([serie(b, 60, 0), serie(b, 70, 7)]), 'mas10') && !tiene(con([serie(b, 60, 0), serie(b, 69, 7)]), 'mas10'));
  assert.ok(!tiene(con([serie(b, 60, 0), serie('back.row_cable', 80, 7)]), 'mas10'), 'cada ejercicio se compara consigo mismo');
  const pc = CAT.VARIANTES.find(v => v.pesoCorporal).id; assert.ok(!tiene(con([serie(pc, 5, 0), serie(pc, 30, 7)]), 'escalon'));
  const top = (k, d, o) => serie(b, k, d, Object.assign({ setType: 'top', reps: 5 }, o));
  assert.ok(!tiene(con([top(80, 0)]), 'record')); assert.ok(tiene(con([top(80, 0), top(80, 7, { reps: 6 })]), 'record')); assert.ok(!tiene(con([top(80, 0), top(80, 7, { reps: 6, pain: 2 })]), 'record')); assert.ok(!tiene(con([top(80, 0), serie(b, 90, 7)]), 'record'));
  const lb = perfil({ workouts: [serie(b, 100, 0), serie(b, 115, 7)] }); lb.data = Object.assign({}, lb.data, { plateUnit: 'lb' }); assert.ok(!tiene(lb, 'mas10')); lb.workouts[1].weight = 120; assert.ok(tiene(lb, 'mas10'));
});

/* ---------- DEC-069 ---------- */
const ganada = (p, id) => { const m = LOGROS.medallas(p).find(x => x.id === id); return m && m.fecha; }, cual = (p, id) => LOGROS.medallas(p).find(m => m.id === id);
const B = 'chest.bench_press_barbell';
test('las 35 medallas: cada una con su familia, su dibujo y su texto en las dos unidades', () => {
  const ids = LOGROS.MEDALLAS.map(m => m.id); assert.equal(ids.length, 35); assert.equal(new Set(ids).size, 35);
  ['kg', 'lb'].forEach(u => { const p = perfil(); p.data = Object.assign({}, p.data, { plateUnit: u }); const l = LOGROS.medallas(p); assert.equal(l.length, 35); l.forEach(m => { assert.ok(m.nombre && m.pide && !/undefined|NaN/.test(m.nombre + m.pide), m.id); assert.ok(LOGROS.FAMILIAS.some(f => f[0] === m.fam), m.id); assert.equal(m.fecha, null, m.id); }); });
  LOGROS.medallas(perfil()).forEach(m => assert.doesNotMatch(m.nombre + m.pide, /m[aá]s series|calor[ií]as|adelgaz|racha/i, m.id));
});
test('presencia: cuenta las sesiones con alguna serie, a medias o enteras, y de qué fecha fue la que la trajo', () => {
  const n = k => perfil({ sessions: Array.from({ length: k }, (_, i) => sesion(i, 0)) });
  assert.equal(ganada(n(1), 'dia1'), mas(0)); [[10, 'dias10'], [25, 'dias25'], [50, 'dias50'], [100, 'dias100'], [200, 'dias200']].forEach(([k, id]) => { assert.equal(ganada(n(k - 1), id), null, id); assert.equal(ganada(n(k), id), mas(k - 1), id); });
  assert.equal(ganada(perfil({ sessions: [sesion(0, 0, { setsDone: 0 })] }), 'dia1'), null); assert.equal(ganada(perfil({ sessions: Array.from({ length: 12 }, (_, i) => sesion(0, 0, { sessionId: 'r' + i })) }), 'dias10'), null, 'repetir el mismo día no suma'); assert.deepEqual([cual(n(4), 'dias10').llevas, cual(n(4), 'dias10').de], [4, 10]);
});
test('constancia larga: 12, 26 y 52 semanas, con huecos', () => [[12, 'estacion'], [26, 'medioanio'], [52, 'anio']].forEach(([k, id]) => {
  const n = c => perfil({ sessions: Array.from({ length: c }, (_, i) => semana(i * 2)).flat() }); assert.equal(ganada(n(k - 1), id), null); assert.ok(ganada(n(k), id));
}));
test('de vuelta: 10 días o más sin entrenar, y la primera vez no cuenta', () => {
  const n = (...d) => ganada(perfil({ sessions: d.map(x => sesion(x, 0)) }), 'regreso'); assert.equal(n(0), null); assert.equal(n(0, 9), null); assert.equal(n(0, 10), mas(10)); assert.equal(n(0, 3, 40, 80), mas(40));
});
test('pesos nuevos y récords se suman entre ejercicios; +20 desde que empezaste', () => {
  const sube = k => Array.from({ length: k + 1 }, (_, i) => serie(B, 40 + i, i * 7)), otro = k => Array.from({ length: k + 1 }, (_, i) => serie('back.row_cable', 30 + i, i * 7));
  assert.equal(ganada(perfil({ workouts: sube(9) }), 'pesos10'), null); assert.ok(ganada(perfil({ workouts: sube(10) }), 'pesos10')); assert.ok(ganada(perfil({ workouts: sube(5).concat(otro(5)) }), 'pesos10')); assert.equal(ganada(perfil({ workouts: sube(12).concat(otro(12)) }), 'pesos25'), null); assert.ok(ganada(perfil({ workouts: sube(13).concat(otro(12)) }), 'pesos25'));
  assert.equal(ganada(perfil({ workouts: Array.from({ length: 30 }, (_, i) => serie(B, i % 2 ? 50 : 40, i * 7)) }), 'pesos10'), null, 'bajar y volver a subir no suma');
  const tops = k => Array.from({ length: k + 1 }, (_, i) => serie(B, 80 + i, i * 7, { setType: 'top', reps: 5 })); assert.equal(ganada(perfil({ workouts: tops(9) }), 'records10'), null); assert.ok(ganada(perfil({ workouts: tops(10) }), 'records10'));
  assert.equal(ganada(perfil({ workouts: [serie(B, 40, 0), serie(B, 59, 7)] }), 'mas20'), null); assert.ok(ganada(perfil({ workouts: [serie(B, 40, 0), serie(B, 60, 7)] }), 'mas20'));
});
test('los discos: ejercicio de barra, con las repeticiones del plan y sin dolor', () => {
  const g = (w, id = 'disco1') => ganada(perfil({ workouts: [w] }), id), min = CAT.variantePorId(B).reps[0];
  assert.ok(g(serie(B, 60, 0, { reps: min }))); assert.equal(g(serie(B, 60, 0, { reps: min - 1 })), null, 'una repetición suelta no'); assert.equal(g(serie(B, 59, 0)), null); assert.equal(g(serie(B, 60, 0, { pain: 2 })), null); assert.equal(g(serie('back.row_cable', 80, 0)), null, 'una polea no');
  assert.ok(g(serie(B, 60, 0, { setType: 'top', reps: 4 }))); assert.equal(g(serie(B, 60, 0, { setType: 'top', reps: 3 })), null); assert.ok(g(serie(B, 100, 0), 'disco2')); assert.equal(g(serie(B, 99, 0), 'disco2'), null);
  const lb = w => { const p = perfil({ workouts: [serie(B, w, 0)] }); p.data = Object.assign({}, p.data, { plateUnit: 'lb' }); return p; }; assert.equal(ganada(lb(134), 'disco1'), null); assert.ok(ganada(lb(135), 'disco1')); assert.ok(ganada(lb(225), 'disco2')); assert.equal(cual(lb(1), 'disco1').nombre, '135 libras en la barra');
});
test('tu propio peso: en una serie, sin número anotado (podría ser ayuda) y sin dolor', () => {
  const g = (id, v, o) => ganada(perfil({ workouts: [serie(v, 0, 0, o)] }), id), D = 'back.pull_up';
  assert.ok(g('dominada1', D, { reps: 1 })); assert.equal(g('dominadas5', D, { reps: 4 }), null); assert.ok(g('dominadas5', D, { reps: 5 })); assert.ok(g('dominadas10', D, { reps: 10 })); assert.equal(g('dominada1', D, { reps: 8, weight: 20 }), null); assert.equal(g('dominada1', D, { reps: 8, pain: 1 }), null);
  ['chest.dip_parallel', 'triceps.dips'].forEach(v => { assert.ok(g('fondos5', v, { reps: 5 })); assert.equal(g('fondos10', v, { reps: 9 }), null); assert.ok(g('fondos10', v, { reps: 10 })); assert.equal(g('dominada1', v, { reps: 10 }), null); });
});
test('todo lo que has movido: peso por repeticiones; sin peso corporal ni sesiones con dolor, y las libras se convierten', () => {
  const l = (k, o) => Array.from({ length: k }, (_, i) => serie(B, 100, i, Object.assign({ reps: 10 }, o))); // una tonelada cada una
  assert.equal(ganada(perfil({ workouts: l(9) }), 'ton10'), null); assert.equal(ganada(perfil({ workouts: l(10) }), 'ton10'), mas(9)); assert.ok(ganada(perfil({ workouts: l(50) }), 'ton50')); assert.equal(ganada(perfil({ workouts: l(99) }), 'ton100'), null); assert.ok(ganada(perfil({ workouts: l(100) }), 'ton100'));
  assert.equal(ganada(perfil({ workouts: l(20, { pain: 3 }) }), 'ton10'), null); assert.equal(ganada(perfil({ workouts: l(20, { exerciseId: 'back.pull_up' }) }), 'ton10'), null);
  const rep = d => Array.from({ length: 14 }, (_, i) => serie(B, 100, Math.floor(i / 7) * 7, { reps: 10, sessionId: 'q' + i, dayIndex: d(i), savedAt: i })); assert.equal(cual(perfil({ workouts: rep(() => 0) }), 'ton10').llevas, 2, 'repetir un día del plan no suma'); assert.ok(ganada(perfil({ workouts: rep(i => i % 7) }), 'ton10'));
  const p = perfil({ workouts: l(22) }); p.data = Object.assign({}, p.data, { plateUnit: 'lb' }); assert.equal(ganada(p, 'ton10'), null); p.workouts = l(23); assert.ok(ganada(p, 'ton10'));
});
test('la descarga cumplida: los días del plan dentro de una misma semana de descarga; no sale en el export', () => {
  const s = (ini, n = DIAS) => Array.from({ length: n }, (_, i) => sesion(ini + i, i, { descarga: mas(ini) }));
  assert.equal(ganada(perfil({ sessions: semana(0) }), 'descarga'), null); assert.equal(ganada(perfil({ sessions: s(2, DIAS - 1) }), 'descarga'), null); assert.equal(ganada(perfil({ sessions: s(2, DIAS - 1).concat(sesion(30, DIAS - 1, { descarga: mas(30) })) }), 'descarga'), null, 'no se juntan dos'); assert.equal(ganada(perfil({ sessions: s(5) }), 'descarga'), mas(5 + DIAS - 1), 'puede cruzar el domingo'); assert.equal(ganada(perfil({ sessions: s(5).map(x => Object.assign(x, { setsDone: 10 })) }), 'descarga'), null, 'con todas las series no fue descarga');
  const x = ENGINE.exportProfile(perfil({ sessions: s(2) })); assert.ok(x.sessions.every(y => !('descarga' in y))); assert.ok(ENGINE.prepareImportedProfile(Object.assign({}, x, { sessions: s(2) }), LUNES, 'otro').sessions.every(y => !('descarga' in y)));
});
test('los pesajes: 3 días en 4 semanas, suba o baje; no se ofrece a menores, con señales de comer poco ni sin dieta', () => {
  const log = (sem, dias, f) => Array.from({ length: sem }, (_, s) => Array.from({ length: dias }, (_, d) => ({ date: mas(s * 14 + d), weightKg: f(s) }))).flat();
  const iguales = [s => 80 + s, s => 80 - s, () => 80].map(f => ganada(perfil({ log: log(4, 3, f) }), 'pesaje')); assert.deepEqual(iguales, [mas(44), mas(44), mas(44)]); assert.equal(ganada(perfil({ log: log(3, 7, () => 80) }), 'pesaje'), null); assert.equal(ganada(perfil({ log: log(8, 2, () => 80) }), 'pesaje'), null); assert.equal(cual(perfil({ log: log(8, 2, () => 80) }), 'pesaje').llevas, 0); assert.equal(ganada(perfil({ log: Array(30).fill({ date: mas(0), weightKg: 80 }) }), 'pesaje'), null, 'pesarse muchas veces el mismo día no');
  const con = d => { const p = perfil({ log: log(4, 3, () => 80) }); p.data = Object.assign({}, p.data, d); return cual(p, 'pesaje'); }; assert.equal(con({ age: 17 }), undefined); assert.equal(con({ health: { senales: ['regla'] } }), undefined); assert.ok(con({}));
  const h = ENGINE.normalizeProfile(datos).health; assert.equal(con({ health: Object.assign({}, h, { conditions: Object.assign({}, h.conditions) , diabetes: Object.assign({}, h.diabetes, { type: 'type1' }) }) }) === undefined, !!ENGINE.computeHealthScreen(ENGINE.normalizeProfile(Object.assign({}, datos, { health: Object.assign({}, h, { diabetes: Object.assign({}, h.diabetes, { type: 'type1' }) }) }))).dietBlock);
});
test('momentos: por la hora en que empezó', () => {
  const g = (h, m = 0) => { const p = perfil({ sessions: [sesion(0, 0, { startedAt: new Date(2026, 10, 2, h, m).getTime() })] }); return ['temprano', 'noche'].map(id => !!ganada(p, id)); };
  assert.deepEqual([g(3, 59), g(4), g(6, 59), g(7), g(19, 59), g(20), g(23, 30)], [[false, true], [true, false], [true, false], [false, false], [false, false], [false, true], [false, true]]); assert.equal(ganada(perfil({ sessions: [sesion(0, 0)] }), 'noche'), null);
});
test('la pantalla: las últimas, las más cercanas (una por familia) y todas por familia; el cierre nombra las que no caben', () => {
  const vacia = PANTALLA.htmlDeMedallas(perfil()); assert.ok(!vacia.includes('Las últimas') && !vacia.includes('Las más cercanas')); assert.equal((vacia.match(/data-medalla="/g) || []).length, 35);
  const p = perfil({ sessions: [0, 1, 2].flatMap(semana) }), h = PANTALLA.htmlDeMedallas(p), antes = h.split('<details')[0]; assert.equal((antes.match(/med-cerca"/g) || []).length, 2); assert.match(antes, /Llevas 3 de 4 semanas/);
  assert.ok(!PANTALLA.htmlDeMedallas(perfil({ workouts: [serie(B, 55, 0, { reps: 1 }), serie(B, 58, 7)] })).split('<details')[0].includes('en la barra'), 'no empuja a cargar más'); assert.ok(!/toneladas|pesos nuevos/.test(PANTALLA.htmlDeMedallas(perfil({ workouts: Array.from({ length: 9 }, (_, i) => serie(B, 100 + i, i, { reps: 10 })) })).split('<details')[0].split('Las más cercanas')[1] || ''));
  assert.deepEqual(PANTALLA.medallasDe({}), []); assert.match(PANTALLA.htmlDeMedallas(perfil({ sessions: [0, 1, 2].flatMap(semana) })), /Llevas/);
  const dia = perfil({ sessions: [sesion(0, 0, { sessionId: 's0', startedAt: new Date(2026, 10, 2, 6).getTime() })], workouts: [serie(B, 100, 0), serie('back.pull_up', 0, 0, { reps: 10 })] }), c = PANTALLA.premiosDe(dia, 's0'); assert.equal((c.match(/class="premio"/g) || []).length, 3); assert.match(c, /También ganaste: /);
});

test('el cierre anuncia una medalla solo en la sesión que la trajo, y corregir el número la quita', () => {
  const b = 'chest.bench_press_barbell', p = perfil({ workouts: [serie(b, 60, 0), serie(b, 70, 7), serie(b, 72.5, 14)] });
  assert.deepEqual(LOGROS.nuevasDe(p, 's7').map(m => m.id), []); // la de 14 también la daría
  assert.deepEqual(LOGROS.nuevasDe(Object.assign({}, p, { workouts: p.workouts.slice(0, 2) }), 's7').map(m => m.id), ['escalon', 'mas10']);
  assert.deepEqual(LOGROS.nuevasDe(p, 's14'), []); p.workouts[1].weight = p.workouts[2].weight = 60; assert.ok(!tiene(p, 'mas10'));
});

test('la marca de dolor de una sesión no sale en el export', () => {
  const x = JSON.stringify(ENGINE.exportProfile(perfil({ sessions: [sesion(0, 0, { conDolor: true, cima: false })] }))); assert.ok(x.includes('diasPlan') && !/conDolor|"cima"/.test(x));
  const archivo = Object.assign(JSON.parse(x), { sessions: [sesion(0, 0, { conDolor: true, cima: true })] }); assert.ok(!/conDolor|"cima"/.test(JSON.stringify(ENGINE.prepareImportedProfile(archivo, LUNES, 'otro').sessions)), 'ni entra');
});

test('datos raros de un archivo importado no rompen nada', () => {
  const b = 'chest.bench_press_barbell', raro = perfil({ workouts: [serie(b, 60, 0, { date: 20261102 }), serie(b, 60, 0, { date: 'ayer' }), serie(b, 60, 0, { date: null }), serie(b, 80, 0, { setType: 'top', reps: undefined }), serie(b, 80, 7, { setType: 'top' }), serie(b, 85, 14, { setType: 'top' })], sessions: [sesion(0, 0, { date: 5 }), sesion(0, 1, { date: undefined })] });
  assert.ok(tiene(raro, 'record')); assert.equal(LOGROS.musculosDeLaSemana(raro, LUNES).find(m => m.id === 'chest').hechas, 1);
  // Y si el cálculo fallara, Progreso y el cierre siguen, sin el adorno.
  const roto = new Proxy({}, { get() { throw new Error('dato roto'); } }), w = console.warn; console.warn = () => {};
  try { assert.equal(PANTALLA.htmlDeSemana(roto, LUNES), ''); assert.equal(PANTALLA.htmlDeMedallas(roto), ''); assert.equal(PANTALLA.premiosDe(roto, 'x'), ''); PANTALLA.conectar(null, roto, LUNES); } finally { console.warn = w; }
});

test('«Te toca» señala un día que falta, no uno ya hecho', () => {
  const p = perfil(), dias = p.planGuardado.plan.sesiones, l = LOGROS.musculosDeLaSemana(p, LUNES), m = l.find(x => x.toca === dias[0].nombre);
  p.sessions = [sesion(0, 0, { dayName: dias[0].nombre })]; assert.notEqual(LOGROS.musculosDeLaSemana(p, LUNES).find(x => x.id === m.id).toca, dias[0].nombre);
  p.sessions = dias.map((d, i) => sesion(i, i, { dayName: d.nombre })); LOGROS.musculosDeLaSemana(p, mas(5)).forEach(x => assert.equal(x.toca, null));
});

test('sin 3D queda la lista abierta, y con el plan en pausa no se dice qué toca', () => {
  assert.equal(CUERPO.vivo(), false);
  const h = PANTALLA.htmlDeSemana(perfil(), LUNES, false); assert.ok(h.includes('<details open>') && !h.includes('cuerpo-caja') && h.includes('Te toca en'));
  assert.ok(!PANTALLA.htmlDeSemana(perfil(), LUNES, true).includes('Te toca en')); assert.equal(PANTALLA.htmlDondeDuele(), '');
});
