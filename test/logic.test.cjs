const A = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const APP = require('../public/config.js'), L = require('../public/logic.js'), pub = f => path.join(__dirname, '../public', f), read = f => fs.readFileSync(pub(f), 'utf8');
// ---------- Nombre, archivos y catálogo ----------
A.equal(APP.id, 'skinster', 'APP.id no se cambia nunca: se perdería lo guardado');
const M = JSON.parse(read('manifest.webmanifest')), H = read('index.html');
A.equal(M.name, APP.nombre); A(H.includes(`<title>${APP.nombre}</title>`)); A(H.includes(`apple-mobile-web-app-title" content="${APP.nombre}"`));
for (const [, f] of read('sw.js').match(/F = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)) A(f === './' || fs.existsSync(pub(f)), 'sw.js nombra un archivo que no existe: ' + f);
A(APP.frases.length >= 48 && new Set(APP.frases.map(f => f[0])).size === APP.frases.length, 'frases repetidas');
for (const [k, o] of Object.entries(APP.objetivos)) for (const a of o.act) A(APP.activos[a], k + ': ' + a);
for (const [a, b] of APP.choques) A(APP.activos[a] && APP.activos[b], a + b);
const cat = JSON.parse(read('recomendaciones.json')).productos; A.equal(new Set(cat.map(c => c.id)).size, cat.length);
for (const c of cat) { A(APP.tipos[c.t], c.id); for (const a of c.a) A(APP.activos[a], c.id + ' ' + a); for (const o of c.o) A(APP.objetivos[o], c.id + ' ' + o); for (const p of c.p) A(APP.piel[p], c.id); A(c.por && c.pr && c.ml > 0 && Number.isFinite(c.eur) && /^\d{4}-\d\d-\d\d$/.test(c.alta), c.id); }

// ---------- Leer el envase ----------
let r = L.leer('THE ORDINARY\nRetinol 0.2% in Squalane\nAplicar por la noche. No usar con otros retinoides. 30 ml 6M');
A.deepEqual([r.tipo === '' || r.tipo === 'serum', r.activos.includes('retinoide'), r.uso.momento, r.ml, r.pao, r.marca], [true, true, 'pm', 30, 6, 'The Ordinary']);
r = L.leer('CeraVe Crema Hidratante. Ingredientes: Aqua, Glycerin, Cetearyl Alcohol, Caprylic Triglyceride, Niacinamlde, Ceramide NP, Ceramide AP, Dimethicone, Petrolatum, Sodium Hyaluronate, Phenoxyethanol, Lactic Acid, Citric Acid. 12M 340 g');
A.equal(r.tipo, 'hidratante'); A(r.activos.includes('niacinamida'), 'perdona una letra mal leída'); A(r.activos.includes('ceramidas') && r.activos.includes('hialuronico')); A(!r.activos.includes('aha'), 'el láctico al final solo ajusta el pH'); A.equal(r.pao, 12);
r = L.leer('Protector solar facial SPF 50+ sin perfume. Evitar el contacto con los ojos. 50 ml CAD 03/28'); A.deepEqual([r.tipo, r.spf, r.cad, r.activos.includes('spf'), r.activos.includes('perfume')], ['spf', 50, '2028-03-31', true, false]);
r = L.leer('Exfoliante. Usar 2-3 veces por semana, por la noche'); A.deepEqual(r.uso, { momento: 'pm', veces: 3 });
A.equal(L.leer('Apply morning and evening').uso.momento, 'ambos'); A.equal(L.leer('Alternativa al retinol con bakuchiol').activos.join(), 'bakuchiol');
A(L.leer('Sérum. Ingredientes: Aqua, Ascorbyl Glucoside, Glycerin, Propanediol, Pentylene Glycol, Xanthan Gum, Phenoxyethanol').activos.includes('vitcd'));
A.equal(L.casar('CeraVe developed with dermatologists Gel Limpiador Espumoso piel normal a grasa 236 ml', cat).id, 'cerave-espumoso'); A.equal(L.casar('Un bote cualquiera', cat), null);
A.equal(L.casar('LA ROCHE POSAY MELA B3 DOUBLE DOSE', cat).id, 'lrp-melab3-double'); A(L.buscar('retinol ordinary', cat).some(c => c.id === 'ord-retinol02'));

A.deepEqual(L.leer('Crema facial con vitamin E').activos, [], 'la vitamina E no es vitamina C ni K');
// ---------- Biblioteca ----------
const bib = L.abre(JSON.parse(read('biblioteca.json'))), todos = [...cat, ...bib], nBib = Object.values(JSON.parse(read('biblioteca.json')).marcas).flat().length;
A(bib.length > 5000 && bib.length === nBib, 'todas las fichas de la biblioteca son válidas'); A.equal(new Set(todos.map(p => p.id)).size, todos.length, 'ids repetidos');
for (const p of bib) A(p.m && p.n && p.ml >= 0 && !/[<>"\\]/.test(p.m + p.n) && p.e.every(e => /^\d{8,14}$/.test(e)), JSON.stringify(p));
const caso = (txt, m, n) => { const p = L.casar(txt, todos); A(p && p.m === m && p.n.includes(n), txt + ': ' + JSON.stringify(p)); };
caso('medicube PDRN PINK PEPTIDE SERUM 30ml', 'Medicube', 'PDRN Pink Peptide'); caso('PURITO SEOUL\nWonder Releaf Centella Serum Unscented\n60 ml', 'Purito Seoul', 'Centella Serum'); caso('ISNTREE Hyaluronic Acid Watery Sun Gel SPF50+ PA++++', 'Isntree', 'Watery Sun Gel');
caso('some by mi AHA BHA PHA 30 DAYS MIRACLE TONER 150ml', 'Some By Mi', 'Miracle Toner'); caso('CeraVe developed with dermatologists Gel Limpiador Espumoso piel normal a grasa 236 ml', 'CeraVe', 'Gel Limpiador Espumoso'); caso('LA ROCHE POSAY MELA B3 DOUBLE DOSE', 'La Roche-Posay', 'Double Dose');
caso('mixsoon BEAN ESSENCE 50ml', 'Mixsoon', 'Bean Essence'); caso('ILLIYOON CERAMIDE ATO CONCENTRATE CREAM 200ml', 'ILLIYOON', 'Concentrate Cream'); A.equal(L.casar('Un bote cualquiera. Simple face cream, fresh and pure skin. Natural day cream', todos), null);
const conCod = bib.find(p => p.e.length); A.equal(L.casar('', todos, conCod.e[0].padStart(13, '0')), todos.find(p => p.e?.includes(conCod.e[0])));
for (const q of ['cosrx snail', 'loreal revitalift', 'axis y', 'skin1004 centella', 'beauty of joseon', 'la roche posay effaclar', 'dr althea 345']) A(L.buscar(q, todos).length, 'no encuentra ' + q);
A(L.buscar('retinol ordinary', todos)[0].id === 'ord-retinol02', 'primero el catálogo');

// ---------- Confirmar lo leído ----------
A.equal(L.candidatos('LABORATOIRE DERMATOLOG1a\nATODERM\nCREME ULTRA\nPeaux normales', todos)[0].m, 'Bioderma', 'sin leer la marca, por el nombre'); A.equal(L.candidatos('Low pH\nGood Morning\nGel Cleanser', todos)[0].m, 'COSRX'); A.deepEqual(L.candidatos('Yogur natural azucarado', todos), []);
r = L.leer('Modo de empleo: Aplicar por la noche, 2-3 veces por semana. Evitar los ojos. Ingredientes: Aqua, Glycerin, Retinol, Squalane, Tocopherol, Carbomer, Phenoxyethanol. Precauciones: uso externo');
A.equal(r.modo, 'Aplicar por la noche, 2-3 veces por semana. Evitar los ojos.'); A.deepEqual(r.uso, { momento: 'pm', veces: 3 }); A.equal(r.inci.length, 7); A.equal(L.leer('Crema hidratante 50 ml').modo, '');
// Botes difíciles: así lee el lector un frasco transparente con poca luz
for (const t of ['RETINOL\nRETINAL 2000\nNAD+ SERUM\nPRMING FACIAL SERUM\nPurito\n1.01 8.02.730 ml', 'RETINOL RETINAL2000 NAD+SERUM Purito']) caso(t, 'Purito Seoul', 'Retinol Retinal 2000 NAD+');
A(L.leer('Ingredientes: Water, 1,2-Hexanediol, Glycerin, Retinol, Agar, Arginine, Tocopherol').inci.includes('1,2-Hexanediol'));
const ING = JSON.parse(read('ingredientes.json')), ids = new Set(todos.map(p => p.id)); A(Object.keys(ING).length > 2000); for (const [k, v] of Object.entries(ING)) A(k.startsWith('uso:') ? ids.has(k.slice(4)) && v.length > 20 && v.length <= 600 : ids.has(k) && L.leer('Ingredientes: ' + v).inci.length > 5, k);

// ---------- Rutina ----------
const T = '2026-12-28', viejo = '2026-06-01', P = (id, tipo, activos, x = {}) => ({ id, tipo, activos, nombre: id, estado: 'uso', desde: viejo, uso: {}, ...x });
const U = { objetivos: ['arrugas', 'poros'], piel: 'mixta', sensible: 'no', situaciones: [], estilo: 'media' }, ap0 = L.aprende([]);
const todo = [P('gel', 'limpiador', []), P('crema', 'hidratante', ['ceramidas']), P('sol', 'spf', ['spf'], { spf: 50 }), P('ret', 'serum', ['retinoide']), P('bha', 'tonico', ['bha']), P('vitc', 'serum', ['vitc']), P('nia', 'serum', ['niacinamida']), P('bpo', 'tratamiento', ['bpo'])];
const revisa = (S, prods) => { const q = Object.fromEntries(prods.map(p => [p.id, p])); for (const d of S) for (const m of ['am', 'pm']) { A.equal(new Set(d[m]).size, d[m].length); for (const a of d[m]) for (const b of d[m]) A(!L.choque(q[a], q[b]), a + ' y ' + b + ' juntos'); A(d[m].filter(x => L.fuerte(q[x])).length < 2); } };
let w = L.semana(todo, U, ap0, 0, T); revisa(w.S, todo);
for (const d of w.S) { A.equal(d.am[0], 'gel'); A.equal(d.am.at(-1), 'sol'); A(!d.pm.includes('sol') && !d.pm.includes('vitc') && !d.am.includes('ret')); }
A(w.usos.ret >= 2 && w.usos.bha >= 1 && w.usos.vitc >= 3, JSON.stringify(w.usos));
// Ninguna combinación al azar puede juntar dos cosas incompatibles
const ks = Object.keys(APP.activos).filter(k => !APP.activos[k].extra), ts = Object.keys(APP.tipos); let semilla = 7; const az = n => (semilla = semilla * 1103515245 + 12345 & 0x7fffffff) % n;
for (let i = 0; i < 1500; i++) { const l = [...Array(1 + az(14))].map((_, j) => P('p' + j, ts[az(ts.length)], [...new Set([ks[az(ks.length)], ks[az(ks.length)]].slice(0, az(3)))], { uso: az(4) ? {} : { momento: ['am', 'pm', 'ambos'][az(3)], veces: az(8) }, desde: az(2) ? T : viejo, abierto: az(2) ? viejo : '' })), u = { ...U, sensible: ['no', 'algo', 'mucho'][az(3)], estilo: ['minima', 'media', 'completa'][az(3)], situaciones: az(4) ? [] : ['embarazo'] }; const x = L.semana(l, u, ap0, az(3), T); revisa(x.S, l); for (const p of l) A(x.usos[p.id] || x.fuera[p.id], 'producto perdido sin explicación: ' + JSON.stringify(p)); if (u.situaciones.length) for (const p of l) if (p.activos.includes('retinoide')) A(!x.usos[p.id]); }
// Empezar poco a poco, sensibilidad, embarazo, pausa, dos retinoides
A.equal(L.semana([P('ret', 'serum', ['retinoide'], { desde: T })], U, ap0, 0, T).usos.ret, 2); A.equal(L.semana([P('ret', 'serum', ['retinoide'])], { ...U, sensible: 'mucho' }, ap0, 0, T).usos.ret, 2);
A.match(L.semana([P('ret', 'serum', ['retinoide'])], { ...U, situaciones: ['lactancia'] }, ap0, 0, T).fuera.ret, /embarazo/); A.match(L.semana([P('a', 'serum', [], { pausa: '2027-01-05' })], U, ap0, 0, T).fuera.a, /pausa/);
A(L.semana([P('r1', 'serum', ['retinoide']), P('r2', 'serum', ['retinoide'])], U, ap0, 0, T).fuera.r2);
A.equal(L.semana([P('ret', 'serum', ['retinoide'], { uso: { veces: 1 } })], U, ap0, 0, T).usos.ret, 1);

let calma = L.semana([P('r1', 'serum', ['retinoide'], { pausa: '2027-01-02' }), P('r2', 'serum', ['retinoide']), P('b', 'tonico', ['bha']), P('c', 'hidratante', [])], U, ap0, 0, T); A.deepEqual(Object.keys(calma.usos), ['c'], 'tras una reacción descansa todo lo intenso');

// ---------- Aprender ----------
const av = (pid, activos, fuerza, inci = []) => ({ pid, tipo: 'reaccion', fuerza, sintomas: ['rojez'], activos, inci, fecha: T }), ap = L.aprende([av('ret', ['retinoide'], 'media')]);
A(L.semana([P('ret', 'serum', ['retinoide'])], U, ap, 0, T).usos.ret < L.semana([P('ret', 'serum', ['retinoide'])], U, ap0, 0, T).usos.ret); A(L.aprende([av('a', ['aha'], 'fuerte'), av('b', ['aha'], 'leve')]).evitar.aha);
A.deepEqual(L.aprende([av('a', [], 'media', ['Aqua', 'Limonene']), av('b', [], 'media', ['Aqua', 'Limonene'])]).sospechosos, ['limonene']);

// ---------- Caducidad ----------
A.equal(L.addM('2026-08-31', 6), '2027-02-28'); let c = L.reponer(P('x', 'serum', [], { abierto: '2026-12-28', pao: 6, ml: 30 }), 7, 0, T); A.equal(c.vence, '2027-06-28'); A.equal(c.motivo, 'acaba'); A.equal(c.acaba, L.add(T, 75));
c = L.reponer(P('x', 'hidratante', [], { abierto: '2026-12-28', pao: 6, ml: 170 }), 3, 0, T); A.equal(c.motivo, 'caduca'); A(c.sobra > 50); c = L.reponer(P('x', 'serum', [], { abierto: '2026-12-28', cad: '2027-01-31' }), 7, 0, T); A.equal(c.fecha, '2027-01-31');
A.equal(L.vence(P('x', 'serum', ['vitc'], { abierto: T })).pao, 3); A.match(L.semana([P('x', 'serum', [], { abierto: '2025-01-01', pao: 6 })], U, ap0, 0, T).fuera.x, /Caducado/);

// ---------- Análisis, recomendaciones y seguimiento ----------
const an = L.analiza([todo[0], todo[3]], U, ap0, L.semana([todo[0], todo[3]], U, ap0, 0, T), T); A(an.falta.some(f => f.t === 'spf') && an.falta.some(f => f.t === 'hidratante')); A.equal(an.items.length, 2);
const emb = { ...U, situaciones: ['embarazo'] }; A(!L.recomienda(cat, [], emb, ap0).some(x => x.c.t !== 'limpiador' && x.c.a.some(a => APP.activos[a].emb)), 'nada desaconsejado en embarazo');
A.equal(L.analiza([todo[3]], emb, ap0, L.semana([todo[3]], emb, ap0, 0, T), T).items[0].v, 'retirar'); A(!L.recomienda(cat, [], { ...U, sensible: 'mucho' }, ap0).some(x => x.c.a.includes('perfume')));
for (const o of Object.keys(APP.objetivos)) for (const p of Object.keys(APP.piel)) A(L.recomienda(cat, [], { ...U, objetivos: [o], piel: p }, ap0).some(x => x.obj.includes(o)), 'sin recomendaciones para ' + o + ' en piel ' + p);
A(!L.recomienda(cat, [], U, ap0, { 'ord-retinol02': 'no' }).some(x => x.c.id === 'ord-retinol02'));
const cs = [4, 3, 2, 1].map((v, i) => ({ fecha: L.add(viejo, i * 28), v: { arrugas: v }, irrita: 0 })); A.equal(L.progreso(cs, { objetivos: ['arrugas'] }, 1, [todo[3]], T)[0].e, 'mejor');
A.equal(L.progreso(cs.map(c => ({ ...c, v: { arrugas: 3 } })), { objetivos: ['arrugas'] }, 1, [todo[3]], T)[0].e, 'cambio'); A.equal(L.freno([{ irrita: 2 }, { irrita: 0 }]), 1); A.equal(L.freno([{ irrita: 2 }, { irrita: 0 }, { irrita: 0 }]), 0);
const cal = L.ics(w.S, todo, { am: '08:00', pm: '22:30' }, T); A.equal(cal.match(/BEGIN:VEVENT/g).length, 14); A(cal.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
console.log('ok');
