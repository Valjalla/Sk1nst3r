{
const $ = s => document.querySelector(s), main = $('#main'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const { tipos: TIPOS, activos: ACT, objetivos: OBJ } = APP;
const framed = window.top !== window;
const today = () => L.iso(new Date());

// ---------- Datos: todo en IndexedDB, dentro del teléfono ----------
// items: { id, alta, img, marca, nombre, tipo, activos, inci, texto, uso: { momento, veces, mano }, desde, abierto, cad, pao, ml, spf, nivel, estado, pausa, baja, cat, draft? }
// log: { 'fecha|am': { hechos: [ids], plan: [ids] } }   u: perfil del test   avisos: reacciones   controles: seguimiento
let dbh = null;
const S = { items: [], drafts: [], log: {}, u: { listo: false, paso: 0, nombre: '', objetivos: [], piel: '', sensible: '', edad: '', situaciones: [], experiencia: '', estilo: 'media', cada: 'semana', horas: { am: '08:00', pm: '22:30' }, inicio: {} }, avisos: [], controles: [], gustos: {}, set: { backupAt: 0, vistos: null, topes: { eur: 0, activos: {} } } };
const KV = ['log', 'u', 'avisos', 'controles', 'gustos', 'set'];
// Si cambias la estructura, sube el número de versión y conserva siempre lo ya guardado
const openDB = () => new Promise((ok, no) => { const r = indexedDB.open(APP.id, 1); r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('kv'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = (st, mode, f) => new Promise((ok, no) => { if (!dbh) return no(Error('sin almacenamiento')); const t = dbh.transaction(st, mode), r = f(t.objectStore(st)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
const trouble = () => toast('No se ha podido guardar en este dispositivo. Revisa el espacio libre.');
const putItem = i => { memo = {}; return tx('items', 'readwrite', s => s.put(i)); };
const delItem = id => tx('items', 'readwrite', s => s.delete(id));
const save = (...ks) => { memo = {}; return Promise.all(ks.map(k => tx('kv', 'readwrite', s => s.put(S[k], k)))).catch(trouble); };

// ---------- Rutina de cada día ----------
let view = 'hoy', sel = today(), booted = today(), semVer = 0, q = '', memo = {}, CAT = [], BIB = [], TODO = [], filtro = '';
const byId = id => S.items.find(i => i.id === id);
const catId = id => TODO.find(c => c.id === id);
const label = i => i.nombre || i.marca || TIPOS[i.tipo]?.n || 'Producto';
const vivos = () => S.items.filter(i => i.estado !== 'retirado');
const sabe = () => memo.ap ||= L.aprende(S.avisos, S.items);
const plan = d => { const l = L.lunes(d); return (memo.s ||= {})[l] ||= L.semana(S.items, S.u, sabe(), L.freno(S.controles), l); };
const toca = (d, m) => { const g = S.log[d + '|' + m], p = plan(d).S[L.dow(d)][m]; if (d < today() && g?.plan) return g.plan.filter(byId); return [...p, ...(g?.hechos || []).filter(id => !p.includes(id) && byId(id))]; };
const hechos = (d, m) => S.log[d + '|' + m]?.hechos || [];
const usosDesde = (id, f) => Object.entries(S.log).reduce((n, [k, g]) => n + (k.slice(0, 10) >= f && g.hechos.includes(id) ? 1 : 0), 0);
const repo = i => L.reponer(i, plan(today()).usos[i.id] || 0, usosDesde(i.id, i.nivel?.fecha || i.abierto || today()), today());
function cumple(dias = 28) { // proporción de rutinas hechas; hoy no cuenta hasta que acaba
  let n = 0, s = 0; const t = today();
  for (let i = 1; i <= dias; i++) { const d = L.add(t, -i); if (d < S.u.alta) break; for (const m of ['am', 'pm']) { const p = toca(d, m); if (!p.length) continue; n++; s += Math.min(1, hechos(d, m).length / p.length); } }
  return n ? s / n : null;
}
const especial = l => l.map(byId).find(i => i && L.fuerte(i));
const que = i => { const a = L.acts(i).filter(k => ACT[k].irr > 1 || i.tipo === 'mascarilla').sort((x, y) => ACT[y].irr - ACT[x].irr)[0]; return i.tipo === 'mascarilla' ? 'Mascarilla' : { retinoide: 'Retinol', aha: 'Ácido AHA', bha: 'Salicílico', bpo: 'Peróxido' }[a] || ACT[a]?.n || label(i); };
const controlToca = () => { const u = S.controles.at(-1)?.fecha; return S.u.listo && u && L.proximo(u, S.u.cada) <= today(); };
const recs = () => memo.r ||= L.recomienda(CAT, S.items, S.u, sabe(), S.gustos, S.set.topes);
const nuevas = () => recs().filter(r => S.set.vistos && !S.set.vistos.includes(r.c.id) && !S.gustos[r.c.id]);

// ---------- Piezas de pantalla ----------
const DF = (d, o) => new Intl.DateTimeFormat('es', o).format(L.day(d)), cap = s => s[0].toUpperCase() + s.slice(1), corta = d => DF(d, { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
const larga = d => DF(d, { weekday: 'long', day: 'numeric', month: 'long' });
const nn = (n, a, b) => n + ' ' + (n === 1 ? a : b), y = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1);
const enT = n => n < 0 ? 'ya' : n === 0 ? 'hoy' : n < 14 ? 'en ' + nn(n, 'día', 'días') : n < 60 ? 'en ' + Math.round(n / 7) + ' semanas' : 'en ' + Math.round(n / 30) + ' meses';
const ICO = { hoy: 'M12 4v2M12 18v2M4 12h2M18 12h2M6.300 6.300l1.400 1.400M16.300 16.300l1.400 1.400M6.300 17.700l1.400-1.400M16.300 7.700l1.400-1.400M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z', calendario: 'M4 5h16v15H4ZM4 10h16M8 3v4M16 3v4', productos: 'M9 3h6v4H9ZM10 7v2c0 1.500-3 2-3 5v5a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-5c0-3-3-3.500-3-5V7M7 14h10', descubre: 'M12 3l2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200Z', evolucion: 'M4 19h16M5 15l4.500-5 4 3L19 6' };
// Todo botón lleva data-a (acción de A) y data-v (valor)
const btn = (a, t, c = '', v = '') => `<button type="button" class="${c}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
const chip = (a, v, n, on) => `<button type="button" class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${n}</button>`;
const chips = (a, o, on) => `<div class="wrap">${Object.entries(o).map(([k, n]) => chip(a, k, esc(n.n || n), [].concat(on ?? []).map(String).includes(k))).join('')}</div>`;
const head = (t, sub = '', b = '') => `<header><div class="in top"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${b}</div></header>`;
const ENV = { limpiador: 'tubo', desmaquillante: 'bomba', mascarilla: 'tarro', tonico: 'bomba', serum: 'gotero', aceite: 'gotero', tratamiento: 'tubo', contorno: 'tubo', hidratante: 'tarro', spf: 'tubo' };
const dibujo = t => { const b = BOTES[ENV[t] || 'gotero']; return `<svg class="dib" viewBox="-14 -4 88 108" aria-hidden="true">${b.a}${b.b}</svg>`; };
const pic = i => i.img ? `<img class="pic" src="${esc(i.img)}" alt="" loading="lazy" decoding="async">` : dibujo(i.tipo);
const banner = (a, t, s, b, v = '') => `<button type="button" class="pend" data-a="${a}" data-v="${esc(v)}"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><em>${b}</em></button>`;
const pend = () => S.drafts.length ? banner('review', nn(S.drafts.length, 'producto por confirmar', 'productos por confirmar'), leyendo.size ? 'Leyendo las etiquetas…' : 'Revisa los datos y entran en tu rutina.', 'Revisar') : '';
const eur = c => c.eur ? 'Unos ' + c.eur + ' €' : 'Precio variable';

function sesion(d, m) {
  const l = toca(d, m), h = hechos(d, m), t = today(), duro = especial(l), dia = m === 'am';
  const sub = !l.length ? 'Sin pasos' : dia ? nn(l.length, 'paso', 'pasos') : duro ? 'Noche de ' + que(duro).toLowerCase() : 'Noche de descanso: solo cuidado suave';
  const sinSpf = dia && vivos().length && !l.some(id => byId(id)?.activos?.includes('spf'));
  return `<section class="ses ${m}"><div class="cap"><div><h2>${dia ? 'Día' : 'Noche'}</h2><p>${esc(sub)}</p></div>${l.length ? `<span class="cuenta">${h.filter(x => l.includes(x)).length}/${l.length}</span>` : ''}</div>
  ${l.map((id, n) => { const i = byId(id), on = h.includes(id); return `<div class="paso${on ? ' ok' : ''}"><button type="button" class="info" data-a="ficha" data-v="${esc(id)}"><span class="t">${pic(i)}</span><span><b>${n + 1}. ${esc(label(i))}</b><small>${esc(TIPOS[i.tipo].n)}. ${esc(TIPOS[i.tipo].como)}</small></span></button><button type="button" class="check" data-a="hecho" data-v="${esc(d + '|' + m + '|' + id)}" aria-pressed="${on}" aria-label="${on ? 'Puesto' : 'Marcar como puesto'}: ${esc(label(i))}"${d > t ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4L18 8"/></svg></button></div>`; }).join('')}
  ${sinSpf ? `<p class="falta">Falta un protector solar para terminar la mañana. ${btn('ir', 'Ver opciones', 'occ', 'descubre|spf')}</p>` : ''}
  ${l.length && d <= t && l.some(x => !h.includes(x)) ? btn('todo', dia ? 'Todo puesto esta mañana' : 'Todo puesto esta noche', 'btn', d + '|' + m) : l.length && d <= t ? '<p class="hecha">Rutina completa.</p>' : ''}</section>`;
}
const vacio = () => `<div class="in empty"><img src="logo.svg" alt=""><h2>Aún no tienes productos</h2><p>Haz fotos de tus cremas y prepararé tu calendario de día y de noche.</p>${btn('add', 'Añadir productos', 'btn')}</div>`;

// ---------- Test inicial ----------
const NIVEL = { 0: 'Nada', 1: 'Poco', 2: 'Algo', 3: 'Bastante', 4: 'Mucho' };
const campo = (id, n, v, extra = '') => `<label class="l" for="${id}">${n}</label><input id="${id}" value="${esc(v ?? '')}" ${extra}>`;
const TEST = [
  { t: 'Vamos a conocer tu piel', s: 'Son ocho pasos cortos. Todo se queda en este móvil.', h: u => `<img class="hola" src="logo.svg" alt="">${campo('u-nombre', '¿Cómo te llamas?', u.nombre, 'type="text" maxlength="30" autocomplete="given-name" data-u="nombre" placeholder="Opcional"')}` },
  { t: '¿Qué quieres mejorar?', s: 'Elige hasta cuatro. La primera que toques tendrá prioridad.', ok: u => u.objetivos.length, h: u => `<div class="wrap">${Object.entries(OBJ).map(([k, o]) => chip('uobj', k, (u.objetivos.includes(k) ? `<u>${u.objetivos.indexOf(k) + 1}</u>` : '') + esc(o.n), u.objetivos.includes(k))).join('')}</div>` },
  { t: '¿Cuánto te molesta hoy?', s: 'Es tu punto de partida para medir las mejoras.', ok: u => u.objetivos.every(o => Number.isFinite(u.inicio[o])), h: u => u.objetivos.map(o => `<fieldset><legend>${esc(cap(OBJ[o].q))}</legend>${escala('univel', o, u.inicio[o])}</fieldset>`).join('') },
  { t: '¿Cómo es tu piel?', ok: u => u.piel && u.sensible, h: u => `<fieldset><legend>A media tarde, sin maquillaje, la notas…</legend>${chips('uset', pref('piel', { seca: 'Seca o tirante', normal: 'Normal', mixta: 'Grasa solo en frente y nariz', grasa: 'Grasa en toda la cara' }), 'piel|' + u.piel)}</fieldset><fieldset><legend>Cuando pruebas productos nuevos…</legend>${chips('uset', pref('sensible', APP.sensible), 'sensible|' + u.sensible)}</fieldset>` },
  { t: 'Algo que deba saber', s: 'Sirve para evitar activos que no te convienen.', ok: u => u.edad, h: u => `<fieldset><legend>Edad</legend>${chips('uset', pref('edad', APP.edades), 'edad|' + u.edad)}</fieldset><fieldset><legend>¿Tienes alguna de estas situaciones?</legend>${chips('usit', { ...APP.situaciones, ninguna: 'Ninguna' }, u.situaciones.length ? u.situaciones : u.sinSit ? 'ninguna' : '')}</fieldset>${u.situaciones.includes('tratamiento') ? '<p class="note">Sigue siempre lo que te haya pautado tu médico. Añade también esa crema para que el calendario la tenga en cuenta.</p>' : ''}` },
  { t: 'Tu ritmo', ok: u => u.experiencia, h: u => `<fieldset><legend>¿Has usado retinol o ácidos exfoliantes?</legend>${chips('uset', pref('experiencia', APP.experiencia), 'experiencia|' + u.experiencia)}</fieldset><fieldset><legend>¿Qué rutina quieres?</legend>${chips('uset', pref('estilo', { minima: 'Mínima, 3 o 4 pasos', media: 'Equilibrada', completa: 'Completa' }), 'estilo|' + u.estilo)}</fieldset><fieldset><legend>¿Cada cuánto te pregunto cómo va?</legend>${chips('uset', pref('cada', { semana: 'Cada semana', mes: 'Cada mes' }), 'cada|' + u.cada)}</fieldset><fieldset class="two"><div>${campo('u-am', 'Hora de la mañana', u.horas.am, 'type="time" data-h="am"')}</div><div>${campo('u-pm', 'Hora de la noche', u.horas.pm, 'type="time" data-h="pm"')}</div></fieldset>` },
  { t: '¿Qué usas ahora?', s: 'Haz fotos de todo lo que te pones en la cara: limpiador, cremas, sérums y protector solar.', h: () => `${pend()}${S.items.length ? `<div class="lista">${S.items.map(i => fila(i)).join('')}</div>` : ''}<div class="ways">${formas()}</div>` },
  { t: 'Esto es lo que veo', s: 'He cruzado tus productos con tu piel y tus objetivos.', h: () => informe() }
];
const pref = (p, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [p + '|' + k, v]));
const escala = (a, o, v) => `<div class="esc">${Object.entries(NIVEL).map(([k, n]) => `<button type="button" data-a="${a}" data-v="${o}|${k}" aria-pressed="${String(v) === k}"><i style="--n:${k}"></i>${n}</button>`).join('')}</div>`;
const formas = () => btn('uno', '<b>Hacer foto a un producto</b><small>Lo recorto, leo la etiqueta y te pregunto si he acertado.</small>') + btn('gallery', '<b>Subir varias fotos a la vez</b><small>Una por producto. Las analizo todas y luego las confirmas una a una.</small>') + btn('buscar', '<b>Buscar por nombre o escribirlo</b><small>Sin foto.</small>');
const fila = (i, extra = '') => `<button type="button" class="ev" data-a="ficha" data-v="${esc(i.id)}"><span class="t">${pic(i)}</span><span><b>${esc(label(i))}</b><small>${esc([i.marca, TIPOS[i.tipo]?.n].filter(Boolean).join(' · '))}</small>${extra}</span></button>`;
function informe() {
  const w = plan(today()), r = L.analiza(S.items, S.u, sabe(), w, today()), G = { retirar: 'Retira o deja en pausa', ajustar: 'Con matices', bien: 'Puedes seguir usando' };
  const grupo = v => { const l = r.items.filter(i => i.v === v); return l.length ? `<h2 class="g2 ${v}">${G[v]}</h2>${l.map(x => { const i = byId(x.id); return `<div class="juicio">${fila(i)}<ul>${x.m.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${v === 'retirar' ? btn('retirar', 'Retirar de mi rutina', 'btn line', i.id) : ''}</div>`; }).join('')}` : ''; };
  const usadas = new Set(), cubre = f => recs().filter(x => !usadas.has(x.c.id) && (f.t ? x.c.t === f.t : x.c.a.includes(f.a) && (x.c.t === 'contorno') === !!f.ojos)).slice(0, 1).map(x => { usadas.add(x.c.id); return tarjeta(x); }).join('');
  return (S.items.length ? '' : '<p class="note">No has añadido productos. Te propongo por dónde empezar.</p>') + grupo('retirar') + grupo('ajustar') + (r.falta.length ? `<h2 class="g2">Qué añadiría</h2>${r.falta.slice(0, 5).map(f => `<div class="juicio"><h3>${esc(f.n)}</h3><p class="note">${esc(f.por)}</p>${cubre(f)}</div>`).join('')}${r.falta.length > 2 ? '<p class="note">No lo estrenes todo a la vez. Añade un producto cada dos semanas y sabrás qué te sienta bien.</p>' : ''}` : '') + grupo('bien');
}
function verTest() {
  const n = S.u.paso, P = TEST[n], fin = n === TEST.length - 1;
  return `<header class="tst"><div class="in"><div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="${TEST.length}" aria-valuenow="${n + 1}" aria-label="Paso">${TEST.map((_, i) => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</div><h1>${P.t}</h1>${P.s ? `<p>${P.s}</p>` : ''}</div></header><div class="in pad tcuerpo">${P.h(S.u)}</div><div class="tpie"><div class="in row">${n ? btn('tatras', 'Atrás', 'btn line') : ''}<button type="button" class="btn" data-a="tsig"${P.ok && !P.ok(S.u) ? ' disabled' : ''}>${fin ? 'Ver mi calendario' : n === 6 && !S.items.length ? 'Todavía no uso nada' : 'Continuar'}</button></div></div>`;
}

// ---------- Recomendaciones ----------
function tarjeta(r, lista) {
  const c = r.c, g = S.gustos[c.id], nuevo = esNuevo(c);
  return `<article class="rec"><div class="rt"><span class="t">${dibujo(c.t)}</span><div>${nuevo ? '<em>Novedad</em>' : ''}<h3>${esc(c.n)}</h3><small>${esc(c.m)} · ${esc(TIPOS[c.t].n)} · ${c.ml} ml</small><b>${eur(c)}</b></div></div>
  <p>${esc(c.por)}${r.obj?.length ? ' Para ' + esc(y(r.obj.map(o => OBJ[o].n.toLowerCase()))) + '.' : ''}</p><p class="note">${esc(c.pr)}</p>${r.choque ? `<p class="note">Con ${esc(r.choque.con)} no va en la misma rutina: ${esc(r.choque.por[0].toLowerCase() + r.choque.por.slice(1))} El calendario los separaría.</p>` : ''}
  <div class="row acts">${g === 'si' ? btn('loTengo', 'Ya lo tengo', 'btn', c.id) + btn('gusto', 'Quitar', 'btn line', c.id + '|') : btn('gusto', 'Me interesa', 'btn', c.id + '|si') + btn('noInt', 'No me interesa', 'btn line', c.id)}</div></article>`;
}
// Novedad: lanzamiento de los últimos seis meses o producto que se ha añadido al catálogo desde la última visita
let vistosAntes = null, cuantas = 6;
const esNuevo = c => !!c.nuevo && L.addM(c.nuevo + '-01', 6) > today() || !!vistosAntes && !vistosAntes.has(c.id);

// ---------- Pantallas ----------
const V = {
  hoy() {
    const t = today(), h = new Date().getHours(), lun = L.lunes(sel), wk = [...Array(7)].map((_, i) => L.add(lun, i)).map(d => { const p = [...toca(d, 'am'), ...toca(d, 'pm')].length, k = hechos(d, 'am').length + hechos(d, 'pm').length; return `<button type="button" data-a="day" data-v="${d}" aria-pressed="${d === sel}" aria-label="${larga(d)}" class="${p && k >= p ? 'full' : k ? 'has' : ''}${d === t ? ' hoy' : ''}">${DF(d, { weekday: 'short' })}<b>${+d.slice(8)}</b></button>`; }).join('');
    const hola = (h < 6 || h >= 20 ? 'Buenas noches' : h < 14 ? 'Buenos días' : 'Buenas tardes') + (S.u.nombre ? ',<br>' + esc(S.u.nombre) : '');
    const top = `<header><div class="in"><div class="top"><div><h1>${sel === t ? hola : cap(DF(sel, { weekday: 'long' }))}</h1><p>${cap(larga(sel))}</p></div>${btn('ajustes', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"/></svg>', 'redondo" aria-label="Ajustes')}</div><div class="week">${wk}</div></div></header>`;
    if (!S.items.length) return top + `<div class="in">${pend()}</div>` + (S.drafts.length ? '' : vacio());
    const av = [pend()];
    if (sel === t) {
      if (controlToca()) av.push(banner('control', '¿Cómo va tu piel?', 'Tres preguntas rápidas para ver si la rutina funciona.', 'Responder'));
      const c = vivos().map(i => [i, repo(i)]).filter(([, r]) => r.dias !== null && r.dias <= 21).sort((a, b) => a[1].dias - b[1].dias)[0];
      if (c) av.push(banner('ficha', c[1].motivo === 'acaba' ? c[1].dias <= 0 ? esc(label(c[0])) + ' debe de estar en las últimas' : esc(label(c[0])) + ' se acaba ' + enT(c[1].dias) : c[1].dias < 0 ? esc(label(c[0])) + ' ha caducado' : esc(label(c[0])) + ' caduca ' + enT(c[1].dias), 'Ve pensando en reponerlo.', 'Ver', c[0].id));
      const n = nuevas(); if (n.length) av.push(banner('go', n.length === 1 ? 'Hay un producto nuevo para ti' : `Hay ${n.length} productos nuevos para ti`, esc(n[0].c.m + ', ' + n[0].c.n), 'Mirar', 'descubre'));
    }
    const orden = sel === t && h >= 15 ? ['pm', 'am'] : ['am', 'pm'];
    return top + `<div class="in">${av.join('')}${orden.map(m => sesion(sel, m)).join('')}</div>`;
  },
  calendario() {
    const lun = L.add(L.lunes(today()), semVer * 7), t = today(), w = plan(lun), corto = id => { const i = byId(id); return i ? L.fuerte(i) ? que(i) : { limpiador: 'Limpiador', desmaquillante: 'Desmaquillante', hidratante: 'Hidratante', spf: 'Protector solar', contorno: 'Contorno', aceite: 'Aceite' }[i.tipo] || label(i) : ''; };
    const col = (d, m) => { const l = toca(d, m), e = especial(l), h = hechos(d, m), ok = l.length && l.every(x => h.includes(x)); return `<div class="${m}"><h3>${m === 'am' ? 'Día' : 'Noche'}${ok ? '<svg viewBox="0 0 24 24" role="img" aria-label="Completa"><path d="M6 12.500l4 4L18 8"/></svg>' : ''}</h3>${m === 'pm' && l.length ? `<em class="${e ? 'duro' : ''}">${e ? esc(que(e)) : 'Descanso'}</em>` : ''}<ol>${l.filter(x => byId(x) !== e || m === 'am').map(x => `<li>${esc(corto(x))}</li>`).join('')}</ol></div>`; };
    const dias = [...Array(7)].map((_, i) => L.add(lun, i)), fu = Object.entries(w.fuera).filter(([id]) => byId(id)?.estado !== 'retirado');
    return head(APP.pestanas.calendario, `Del ${corta(dias[0])} al ${corta(dias[6])}`, `<div class="row nw">${btn('sem', '‹', 'redondo" aria-label="Semana anterior', '-1')}${btn('sem', '›', 'redondo" aria-label="Semana siguiente', '1')}</div>`) + `<div class="in pad">${pend()}
    ${S.items.length ? `<div class="cal">${dias.map(d => `<button type="button" class="dia${d === t ? ' hoy' : ''}" data-a="irDia" data-v="${d}"><time>${cap(DF(d, { weekday: 'short' }))}<b>${+d.slice(8)}</b></time>${col(d, 'am')}${col(d, 'pm')}</button>`).join('')}</div>
    <div class="row mid">${btn('ics', 'Pasar al calendario del iPhone', 'btn')}</div><p class="note c">Con aviso a tus horas de mañana y noche.</p>
    ${fu.length ? `<div class="sec"><h2>Fuera de la rutina</h2>${fu.map(([id, por]) => fila(byId(id), `<small>${esc(por)}</small>`)).join('')}</div>` : ''}` : vacio()}</div>`;
  },
  productos() {
    const l = S.items.filter(i => L.norm([i.nombre, i.marca, TIPOS[i.tipo]?.n].join(' ')).includes(L.norm(q))), en = l.filter(i => i.estado !== 'retirado').sort((a, b) => TIPOS[a.tipo].o - TIPOS[b.tipo].o), no = l.filter(i => i.estado === 'retirado');
    const f = i => { const r = repo(i), n = plan(today()).usos[i.id]; return fila(i, `<small>${i.estado === 'retirado' ? 'Retirado' : n ? nn(n, 'uso', 'usos') + ' por semana' : esc(plan(today()).fuera[i.id] || '')}</small>${i.estado !== 'retirado' && r.fecha ? `<small class="${r.dias <= 21 ? 'urge' : ''}">${r.dias <= 0 ? 'Reponer ya' : 'Reponer ' + enT(r.dias) + ', el ' + corta(r.fecha)}</small>` : i.estado !== 'retirado' && !i.abierto ? `<small>${i.cerrado || !i.desde ? 'Sin abrir' : 'Falta la fecha de apertura'}</small>` : ''}`); };
    return head(APP.pestanas.productos, S.items.length ? nn(vivos().length, 'en uso', 'en uso') : '', btn('add', 'Añadir', 'btn line')) + `<div class="in pad">${pend()}${S.items.length ? `${S.items.length > 6 ? `<input type="search" id="q" placeholder="Buscar" aria-label="Buscar" value="${esc(q)}">` : ''}<div id="lista">${en.map(f).join('') || '<p class="note">Nada coincide.</p>'}${no.length ? `<div class="sec"><h2>Retirados</h2>${no.map(f).join('')}</div>` : ''}</div><div class="row mid">${btn('informe', 'Analizar mis productos', 'btn')}</div>` : vacio()}</div>`;
  },
  descubre() {
    const R = recs(), si = R.filter(r => S.gustos[r.c.id] === 'si'), resto = R.filter(r => S.gustos[r.c.id] !== 'si'), F = { '': 'Para ti', ...Object.fromEntries(S.u.objetivos.map(o => [o, OBJ[o].n])), limpiador: 'Limpiadores', hidratante: 'Hidratantes', spf: 'Protección solar' };
    let l = resto; if (TIPOS[filtro]) l = CATfiltro(filtro); else if (filtro) l = resto.filter(r => r.obj.includes(filtro)); else l = [...resto].sort((a, b) => (nuevo(b) - nuevo(a)));
    return head(APP.pestanas.descubre, 'Según tus objetivos y lo que tolera tu piel.') + `<div class="in"><div class="chips">${Object.entries(F).map(([k, n]) => chip('filtro', k, esc(n), filtro === k)).join('')}</div>
    ${si.length && !filtro ? `<div class="sec"><h2>Me interesan</h2>${si.map(r => tarjeta(r)).join('')}</div>` : ''}<div class="${si.length && !filtro ? 'sec' : ''}">${si.length && !filtro ? '<h2>Más para ti</h2>' : ''}${l.slice(0, cuantas).map(r => tarjeta(r)).join('') || '<p class="note">No tengo nada mejor que lo que ya usas para esto.</p>'}</div>
    ${l.length > cuantas ? `<div class="row mid">${btn('masRec', 'Ver más', 'btn line')}</div>` : ''}${Object.values(S.gustos).includes('no') ? `<div class="row mid">${btn('verNo', 'Recuperar descartados', 'occ')}</div>` : ''}
    <p class="note">Los precios son orientativos, vistos en tiendas de España${revisado ? ' en ' + DF(revisado, { month: 'long', year: 'numeric' }) : ''}. Nadie paga por aparecer aquí.</p></div>`;
  },
  evolucion() {
    const c = cumple(), P = L.progreso(S.controles, S.u, c, S.items, today()), ap = sabe(), ult = S.controles.at(-1), E = { mejor: 'Mejora', igual: 'Igual', peor: 'Peor', cambio: 'Toca cambiar', pronto: 'Empezando' };
    const li = [...Object.entries(ap.tol).filter(([k]) => !ap.evitar[k]).map(([k]) => ACT[k].extra ? `Vigilo ${ACT[k].n.toLowerCase()}: apareció en algo que te sentó mal.` : `${ACT[k].n}: menos noches, porque te irritó.`), ...Object.keys(ap.evitar).map(k => `${ACT[k].n}: no te lo volveré a recomendar.`), ...Object.entries(ap.nada).map(([k]) => `${ACT[k].n}: no te dio resultado, baja en mis recomendaciones.`), ...(ap.sospechosos.length ? ['Se repiten en lo que te sienta mal: ' + ap.sospechosos.join(', ') + '. Coméntalo en una consulta de dermatología.'] : [])];
    const dias = [...Array(28)].map((_, i) => L.add(today(), i - 27)).map(d => { const p = [...toca(d, 'am'), ...toca(d, 'pm')].length, k = hechos(d, 'am').length + hechos(d, 'pm').length, r = d < S.u.alta || !p ? 0 : k / p; return `<i style="--r:${Math.min(1, r).toFixed(2)}" title="${corta(d)}: ${k} de ${p}"></i>`; }).join('');
    return head(APP.pestanas.evolucion, ult ? 'Último control: ' + corta(ult.fecha) + '. Próximo: ' + corta(L.proximo(ult.fecha, S.u.cada)) + '.' : '', '') + `<div class="in">${controlToca() ? banner('control', '¿Cómo va tu piel?', '', 'Responder') : ''}
    <div class="sec"><h2>Tus objetivos</h2>${P.map(p => `<div class="prog2"><div class="cap"><h3>${esc(OBJ[p.o].n)}</h3><em class="${p.e}">${E[p.e]}</em></div>${grafica(p.l)}<p>${esc(p.t)}</p>${p.e === 'cambio' || p.e === 'igual' && /Descubre/.test(p.t) ? btn('ir', 'Ver alternativas', 'occ', 'descubre|' + p.o) : ''}</div>`).join('')}<div class="row">${btn('control', 'Hacer un control ahora', 'btn')}${S.controles.length > 1 ? btn('controles', 'Ver respuestas', 'btn line') : ''}</div></div>
    <div class="sec"><h2>Constancia</h2><p>${c === null ? 'Mañana tendré los primeros datos.' : `Has hecho el ${Math.round(c * 100)}% de tus rutinas en las últimas cuatro semanas.`}</p><div class="mapa" role="img" aria-label="Rutinas hechas en los últimos 28 días">${dias}</div></div>
    <div class="sec"><h2>Lo que he aprendido de tu piel</h2>${li.length ? `<ul>${li.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>Cuando algo te siente mal o no funcione, dímelo aquí y ajustaré la rutina.</p>'}<div class="row">${S.items.length ? btn('avisar', 'Contar un problema', 'btn') : ''}${S.avisos.length ? btn('avisos', 'Ver avisos', 'btn line') : ''}</div></div></div>`;
  }
};
const CATfiltro = t => L.recomienda(CAT.filter(c => c.t === t), S.items.filter(i => i.tipo !== t), S.u, sabe(), S.gustos, S.set.topes);
const nuevo = r => esNuevo(r.c) ? 1 : 0;
let revisado = '';
function grafica(l) { // una línea por objetivo: abajo es mejor
  if (l.length < 2) return ''; const W = 320, H = 92, t0 = L.day(l[0].f), t1 = L.day(l.at(-1).f), li = l.slice(-26), x = p => 8 + (t1 - t0 ? (L.day(p.f) - L.day(li[0].f)) / (t1 - L.day(li[0].f) || 1) : 1) * (W - 82), y = p => 12 + (4 - p.v) * 17, pts = li.map(p => x(p).toFixed(1) + ' ' + y(p)).join('L'), u = li.at(-1);
  return `<svg class="graf" viewBox="0 0 ${W} ${H}" role="img" aria-label="De ${NIVEL[li[0].v].toLowerCase()} a ${NIVEL[u.v].toLowerCase()}"><path class="eje" d="M8 12h${W - 82}M8 80h${W - 82}"/><path class="lin" d="M${pts}"/><circle cx="${x(u)}" cy="${y(u)}" r="5"/>${li.map(p => `<circle class="hit" cx="${x(p)}" cy="${y(p)}" r="12"><title>${corta(p.f)}: ${NIVEL[p.v]}</title></circle>`).join('')}<text x="${W - 62}" y="${y(u) + 5}">${NIVEL[u.v]}</text></svg>`;
}
function render() {
  main.innerHTML = (framed ? '<div class="flash"><div class="in">Vista previa. Lo que guardes aquí no pasa a la app instalada.</div></div>' : '') + (S.u.listo ? V[view]() : verTest());
  const nav = $('#nav'); nav.hidden = !S.u.listo; const n = S.u.listo ? { productos: S.drafts.length, descubre: nuevas().length, evolucion: controlToca() ? 1 : 0 } : {};
  nav.innerHTML = Object.entries(APP.pestanas).map(([k, t]) => `<button type="button" data-a="go" data-v="${k}"${k === view ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>${t}${n[k] ? `<u>${n[k]}</u>` : ''}</button>`).join('');
}

// ---------- Avisos y hojas ----------
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4200); };
function show(title, html, quieta) { const y = quieta ? sheet.scrollTop : 0; sheet.innerHTML = `<div class="in"><div class="hd"><h2>${title}</h2>${btn('close', 'Cerrar', 'x')}</div>${html}</div>`; if (!sheet.open) { lock(); sheet.showModal(); } sheet.scrollTop = y; }
const close = () => { sheet.close(); unlock(); };
// Con una hoja abierta la página de detrás se queda fija: en el iPhone, si está desplazada, los toques pueden caer donde no toca
let lockY = null;
const lock = () => { if (lockY !== null) return; lockY = scrollY; document.body.style.top = -lockY + 'px'; document.documentElement.classList.add('fija'); };
const unlock = () => { if (lockY === null) return; const y = lockY; lockY = null; document.documentElement.classList.remove('fija'); document.body.style.top = ''; scrollTo(0, y); };

// ---------- Fotos: primero se guardan todas, luego se leen en segundo plano ----------
const nuevoItem = x => ({ id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), alta: today(), img: '', marca: '', nombre: '', tipo: '', activos: [], inci: [], texto: '', modo: '', modoDe: '', inciDe: '', uso: {}, desde: '', abierto: '', cad: '', pao: 0, ml: 0, spf: 0, estado: 'uso', ...x });
const leyendo = new Map(); let cola = Promise.resolve(), errLector = false;
// bote: foto de un producto entero, se recorta. Si no, es una etiqueta de cerca
function leeFoto(id, file, bote) {
  leyendo.set(id, (leyendo.get(id) || 0) + 1);
  cola = cola.then(async () => {
    if (!byId(id) && !S.drafts.some(x => x.id === id)) return leyendo.delete(id); // se descartó mientras esperaba
    try { const r = await FOTO.analiza(file, bote); await aplica(id, r); errLector = false; } catch { errLector = true; await aplica(id, { texto: '', ean: '', ficha: null, img: '' }); }
    const n = leyendo.get(id) - 1; n > 0 ? leyendo.set(id, n) : leyendo.delete(id);
    if (sheet.open && $('#cola')) return leyendo.size ? analizando() : review();
    if (ed?.i.id === id) editor(); else if (!sheet.open && !document.activeElement?.matches?.('input,textarea')) render();
    if (bote && !leyendo.size && !sheet.open && S.drafts.length) toast('Ya he leído las fotos. Confírmalas cuando quieras.');
  });
}
// Mientras se leen: se ve cada foto y cómo va
function analizando() {
  const l = S.drafts.filter(d => d.img), hechas = l.filter(d => !leyendo.has(d.id)).length, va = l.find(d => leyendo.has(d.id));
  show('Analizando tus fotos', `<div id="cola"><p role="status"><b>${hechas} de ${l.length}</b> ${hechas === 1 ? 'lista' : 'listas'}</p><div class="barra"><i style="width:${Math.round(hechas / l.length * 100)}%"></i></div><div class="cola">${l.map(d => `<span class="t${leyendo.has(d.id) ? d === va ? ' va' : ' es' : ''}">${pic(d)}${leyendo.has(d.id) ? '' : '<u aria-label="Lista">✓</u>'}</span>`).join('')}</div></div>
  <p class="note">Recorto cada bote, leo la etiqueta y busco el producto. Al terminar te pregunto uno a uno si he acertado. La primera vez tarda más, porque descargo el lector (unos 28 MB): mejor con wifi.</p><div class="foot row">${btn('close', 'Seguir en segundo plano', 'btn line')}${hechas ? btn('review', 'Revisar ya', 'btn') : ''}</div>`, true);
}
// Rellena solo lo que está vacío: nunca pisa lo que ha escrito la persona
function rellena(i, d) {
  for (const k of ['marca', 'nombre', 'tipo', 'pao', 'ml', 'spf', 'cad', 'cat', 'modo']) if (!i[k] && d[k]) i[k] = d[k];
  if (d.activos?.length && !i.actMano) i.activos = [...new Set([...i.activos, ...d.activos])];
  // La lista leída en el envase manda sobre la de la biblioteca
  if (d.inci?.length > (i.inciDe ? 7 : i.inci?.length || 0)) { i.inci = d.inci; i.inciDe = ''; }
  if (!i.uso.mano) { if (d.uso?.momento) i.uso.momento = d.uso.momento; if (d.uso?.veces) i.uso.veces = d.uso.veces; }
  if (i.spf && !i.activos.includes('spf')) i.activos.push('spf');
}
const deCat = c => ({ marca: c.m, nombre: c.n, tipo: c.t, activos: [...c.a], ml: c.ml, cat: c.id, uso: { ...c.uso }, spf: +(c.n.match(/\b(?:SPF|FPS|LSF|IP|FP) ?(\d+)/i)?.[1] || 0) });
// Ingredientes completos de los productos conocidos. Solo se bajan cuando hacen falta
let ingr = null;
async function ponInci(i) {
  if (!i.cat || i.inci?.length > 5) return false;
  const j = await (ingr ||= fetch('ingredientes.json').then(r => r.json()).catch(() => { ingr = null; return {}; })); if (!own(j, i.cat) || i.inci?.length > 5) return false;
  if (!i.modo && own(j, 'uso:' + i.cat)) { i.modo = j['uso:' + i.cat]; i.modoDe = 'lib'; }
  const d = L.leer('Ingredientes: ' + j[i.cat]); if (!d.inci.length) return false;
  i.inci = d.inci; i.inciDe = 'lib'; if (!i.actMano) i.activos = [...new Set([...i.activos, ...d.activos])]; return true;
}
const parecidos = i => [...new Set([i.cat, ...L.candidatos(i.texto, TODO, 4).map(c => c.id)])].filter(Boolean);
async function aplica(id, r) {
  if (!BIB.length) await biblioteca();
  for (const i of new Set([S.drafts.find(x => x.id === id), S.items.find(x => x.id === id), ed?.i.id === id ? ed.i : null])) if (i) {
    const f = r.ficha, txt = [r.texto, f ? [f.marca, f.nombre].filter(Boolean).join(' ') : '', f?.ingredientes ? 'Ingredientes: ' + f.ingredientes : ''].filter(Boolean).join('\n');
    delete i.pendiente; if (r.img) { i.orig = i.img; i.img = r.img; i.rec = true; }
    i.texto = [i.texto, txt].filter(Boolean).join('\n').slice(0, 9000);
    const c = i.cat ? null : L.casar(i.texto, TODO, r.ean); if (f && c?.solo) rellena(i, { marca: f.marca, nombre: f.nombre }); // el nombre en español, si la ficha lo trae
    if (c) rellena(i, deCat(c));
    if (f) rellena(i, { marca: f.marca, nombre: f.nombre, pao: f.pao });
    if (i.draft) i.cand = parecidos(i);
    const d = L.leer(i.texto); rellena(i, d); if (!i.nombre && !i.cand?.length) i.nombre = (r.texto.split('\n').find(l => l.length > 3 && l.length < 46 && /^[\p{L}\d]/u.test(l) && !(i.marca && L.norm(l) === L.norm(i.marca)) && !/ingred|\bml\b/i.test(l)) || '').trim();
    await ponInci(i); if (!ed || ed.i !== i) putItem(i).catch(trouble);
  }
}
async function intake(files) {
  let bad = 0; const nuevos = []; rev.done = 0; rev.later.clear(); rev.ultimo = ''; navigator.storage?.persist?.().catch(() => {}); toast(files.length > 1 ? `Guardando ${files.length} fotos…` : 'Guardando la foto…');
  for (const f of files) try { const i = nuevoItem({ img: await FOTO.miniatura(f), draft: 1, pendiente: 1 }); await putItem(i); S.drafts.push(i); nuevos.push([i.id, f]); } catch { bad++; }
  for (const [id, f] of nuevos) leeFoto(id, f, true);
  render(); if (bad) toast(bad === 1 ? 'Una foto no se ha podido abrir o guardar.' : bad + ' fotos no se han podido abrir o guardar.');
  if (nuevos.length && !sheet.open) analizando();
}
// Si la app se cerró a medias, se retoma con la foto guardada
const retoma = () => { for (const d of S.drafts) if (d.pendiente && d.img && !leyendo.has(d.id)) fetch(d.img).then(r => r.blob()).then(b => leeFoto(d.id, b, true)).catch(() => {}); };

// ---------- Editor ----------
let ed = null; const rev = { done: 0, later: new Set() };
const copy = i => structuredClone(i);
const DESDE = { nuevo: 'Lo estreno ahora', semanas: 'Hace unas semanas', meses: 'Hace meses' }, dDesde = { nuevo: 0, semanas: -21, meses: -90 };
const foto = i => `<div class="shot${i.rec ? ' corte' : ''}">${pic(i)}</div>${i.orig ? `<div class="row mid">${btn('entera', i.rec ? 'Usar la foto entera' : 'Usar el recorte', 'btn line peq')}</div>` : ''}`;
const comoVa = i => { const u = i.uso, m = { am: 'De día.', pm: 'De noche.', ambos: 'Mañana y noche.' }[u.momento] || '', v = u.veces ? (u.veces === 7 ? 'A diario.' : u.veces === 1 ? 'Una vez por semana.' : u.veces + ' veces por semana.') : ''; return [m, v].filter(Boolean).join(' '); };
const usoDe = i => i.modo ? `<p>${esc(i.modo)}</p><p class="note">${[comoVa(i), i.modoDe === 'lib' ? 'Es lo que recomienda la marca.' : 'Leído en tu envase.'].filter(Boolean).join(' ')}</p>` : i.tipo ? `<p>${esc([comoVa(i), TIPOS[i.tipo].como].filter(Boolean).join(' '))}</p><p class="note">Es el uso habitual de este tipo de producto. No he leído las instrucciones de tu envase.</p>` : '';
const inciDe = i => i.inci?.length > 5 ? `<details><summary>Ver los ${i.inci.length} ingredientes</summary><p class="inci">${esc(i.inci.join(', '))}</p></details><p class="note">${i.inciDe ? (i.modoDe === 'lib' ? 'Lista publicada por la marca. Compárala' : 'Lista de Open Beauty Facts. Compárala') + ' con tu envase, porque las fórmulas cambian.' : 'Leídos en tu envase.'}</p>` : '';
// Primera pregunta de cada foto: ¿lo he leído bien?
function confirma() {
  const i = ed.i, lee = leyendo.has(i.id), tot = rev.done + S.drafts.length, sabe = !!i.cat, todos = (i.cand || []).map(catId).filter(Boolean), cand = sabe ? [] : todos, otros = sabe ? todos.filter(c => c.id !== i.cat) : [], otra = rev.ultimo && byId(rev.ultimo);
  const titulo = lee ? 'Leyendo la foto' : sabe || i.nombre && !cand.length ? '¿Es este producto?' : cand.length ? '¿Cuál de estos es?' : i.inci.length > 5 ? '¿De qué producto son?' : 'No he podido leerlo', suelta = !sabe && !cand.length && i.inci.length > 5;
  show(titulo, `${tot > 1 ? `<p class="hint"><b>${rev.done + 1} de ${tot}</b></p>` : ''}${foto(i)}
  ${lee ? '<p class="lee" role="status">Leyendo la etiqueta. La primera vez tarda un poco más.</p>' : `
  ${sabe || !cand.length ? `${i.nombre ? `<h3 class="c gran">${esc(i.nombre)}</h3>` : ''}<p class="hint">${esc([i.marca, TIPOS[i.tipo]?.n, i.spf ? 'SPF ' + i.spf : '', i.ml ? i.ml + ' ml' : ''].filter(Boolean).join(' · ')) || (suelta ? 'Aquí solo veo la lista de ingredientes, no el nombre.' : i.texto ? 'He leído texto, pero no reconozco el producto.' : 'Prueba con otra foto más de cerca y con luz, o búscalo por su nombre.')}</p>
  ${sabe || i.activos.length || i.inci.length ? `<h3>Ingredientes</h3>${i.activos.length ? `<div class="wrap">${i.activos.map(k => `<span class="tag">${esc(ACT[k].n)}</span>`).join('')}</div>` : ''}${inciDe(i) || '<p class="note">No tengo la lista completa. Hazle una foto a la parte de atrás y la relleno.</p>'}` : ''}
  ${i.tipo ? '<h3>Cómo se usa</h3>' + usoDe(i) : i.nombre ? '<p class="note">Me falta saber qué tipo de producto es. Toca «Corregir» y elígelo.</p>' : ''}
  ${i.tipo ? `<fieldset><legend>¿Desde cuándo lo usas?</legend>${chips('edesde', DESDE, ed.desde)}</fieldset>` : ''}`
  : `<p class="hint">No estoy seguro. Toca el tuyo o búscalo.</p>${cand.map(c => opcion(c, 'escand')).join('')}`}
  ${otros.length ? `<details><summary>¿No es este? Mira los que más se parecen</summary>${otros.map(c => opcion(c, 'escand')).join('')}</details>` : ''}
  <div class="kill">${suelta && otra ? btn('junta', 'Son de ' + esc(label(otra)), 'btn') : ''}${btn('masFoto', suelta ? 'Añadir foto del bote' : 'Añadir foto de los ingredientes', 'btn line')}${sabe ? '' : btn('cbusca', 'Buscarlo por su nombre', 'btn line')}${otra && !suelta ? btn('junta', 'Es otra foto de ' + esc(label(otra)), 'btn line') : ''}${btn('drop', 'Descartar esta foto', 'btn danger')}</div>`}
  <div class="foot row">${S.drafts.length > 1 ? btn('skip', 'Más tarde', 'btn line') : ''}${lee ? '' : btn('corrige', cand.length ? 'Ninguno' : i.nombre ? 'Corregir' : 'Escribirlo yo', 'btn line')}${!lee && i.tipo && !cand.length ? btn('esave', 'Sí, es este', 'btn') : ''}</div>`, true);
}
const opcion = (c, a) => `<button type="button" class="ev" data-a="${a}" data-v="${esc(c.id)}"><span class="t">${dibujo(c.t)}</span><span><b>${esc(c.n)}</b><small>${esc(c.m)} · ${esc(TIPOS[c.t].n)}</small></span></button>`;
function editor() {
  if (ed.isNew && !ed.todo) return confirma();
  const i = ed.i, lee = leyendo.has(i.id), tot = rev.done + S.drafts.length;
  const num = (id, n, k, ph, max) => `<div>${campo(id, n, i[k] || '', `type="number" inputmode="decimal" min="0" max="${max}" data-n="${k}" placeholder="${ph}"`)}</div>`;
  show(ed.isNew ? 'Revisa los datos' : 'Editar producto', `${ed.isNew && tot > 1 ? `<p class="hint"><b>${rev.done + 1} de ${tot}</b></p>` : ''}${foto(i)}
  ${lee ? '<p class="lee" role="status">Leyendo la etiqueta. La primera vez tarda un poco más.</p>' : errLector && ed.isNew && !i.texto ? '<p class="note">No he podido leer la foto. Rellena los datos a mano o prueba con otra más de cerca.</p>' : ed.isNew && i.img ? `<p class="note c">${i.texto ? 'He rellenado lo que he podido leer. Corrige lo que haga falta.' : 'No he leído texto en la foto. Añade otra o rellénalo a mano.'}</p>` : ''}
  <div class="row mid">${btn('masFoto', 'Añadir foto de ingredientes o código', 'btn line')}${ed.isNew && i.img ? btn('cbusca', 'Buscarlo por su nombre', 'btn line') : ''}${!i.rec && !i.orig && i.img ? btn('recorta', 'Recortar la foto', 'btn line') : ''}</div>
  <fieldset>${campo('e-nombre', 'Nombre', i.nombre, 'type="text" maxlength="90" autocomplete="off" data-t="nombre"')}</fieldset><fieldset>${campo('e-marca', 'Marca', i.marca, 'type="text" maxlength="40" autocomplete="off" data-t="marca"')}</fieldset>
  <fieldset><legend>Qué es</legend>${chips('etipo', TIPOS, i.tipo)}</fieldset>
  <fieldset><legend>Qué lleva</legend>${chips('eact', ACT, i.activos)}</fieldset>
  <fieldset><legend>Cuándo dice que se usa</legend>${chips('emom', { '': 'No lo sé', am: 'Día', pm: 'Noche', ambos: 'Día y noche' }, i.uso.momento || '')}</fieldset>
  <fieldset><legend>Veces por semana</legend>${chips('evez', { 0: 'Decide tú', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 7: 'A diario' }, i.uso.veces || 0)}</fieldset>
  ${ed.isNew ? `<fieldset><legend>¿Desde cuándo lo usas?</legend>${chips('edesde', DESDE, ed.desde)}</fieldset>` : ''}
  <fieldset>${campo('e-abierto', '¿Cuándo lo abriste?', i.abierto, `type="date" max="${today()}" data-t="abierto"`)}<div class="wrap act">${chip('eabre', today(), 'Hoy', i.abierto === today())}${chip('eabre', '', 'Está sin abrir', i.cerrado)}</div></fieldset>
  <fieldset><legend>Meses que dura abierto</legend>${chips('epao', { 0: 'No lo pone', 3: '3M', 6: '6M', 9: '9M', 12: '12M', 18: '18M', 24: '24M' }, i.pao || 0)}<p class="note">Es el número con una M en el dibujo del tarro abierto.</p></fieldset>
  <fieldset class="two">${num('e-ml', 'Contenido (ml o g)', 'ml', '30', 1500)}${i.tipo === 'spf' || i.activos.includes('spf') ? num('e-spf', 'SPF', 'spf', '50', 100) : '<div></div>'}</fieldset>
  <fieldset>${campo('e-cad', 'Fecha de caducidad impresa, si la tiene', i.cad, 'type="date" data-t="cad"')}</fieldset>
  <fieldset><label class="l" for="e-inci">Ingredientes</label><textarea id="e-inci" maxlength="6000" placeholder="Hazle una foto a la lista o pégala aquí, separada por comas">${esc(i.inci.join(', '))}</textarea>${i.inciDe ? '<p class="note">Lista de Open Beauty Facts. Compárala con tu envase, porque las fórmulas cambian.</p>' : ''}</fieldset>
  <fieldset><label class="l" for="e-modo">Modo de uso</label><textarea id="e-modo" data-t="modo" maxlength="600" placeholder="${esc(TIPOS[i.tipo]?.como || 'Lo que dice el envase')}">${esc(i.modo || '')}</textarea>${i.modo ? '' : '<p class="note">Si lo dejas vacío, uso el habitual de este tipo de producto.</p>'}</fieldset>
  <details><summary>Texto leído en las fotos</summary><fieldset><label class="l" for="e-texto">Corrígelo o pega aquí el del envase</label><textarea id="e-texto" data-t="texto" maxlength="9000">${esc(i.texto)}</textarea><p class="note">Si la foto no se lee bien, toca dentro del recuadro y elige «Escanear texto» en el menú del iPhone.</p>${btn('relee', 'Rellenar con este texto', 'btn line')}</fieldset></details>
  <div class="kill">${ed.isNew ? btn('drop', 'Descartar', 'btn danger') : ''}</div>
  <div class="foot row">${ed.isNew && S.drafts.length > 1 ? btn('skip', 'Más tarde', 'btn line') : ''}<button type="button" class="btn" data-a="esave"${i.tipo ? '' : ' disabled'}>${ed.isNew ? 'Confirmar' : 'Guardar'}</button></div>`, true);
}
function leave() { // un borrador sigue siendo borrador hasta que se confirma
  if (!ed) return; const { i, isNew } = ed, li = isNew ? S.drafts : S.items, n = li.findIndex(x => x.id === i.id); ed = null;
  if (n >= 0 && JSON.stringify(li[n]) !== JSON.stringify(i)) { li[n] = i; putItem(i).catch(trouble); }
}
function review() {
  const d = S.drafts.find(x => !rev.later.has(x.id));
  if (!d) { const n = rev.done; rev.done = 0; rev.later.clear(); close(); render(); if (n) toast(n === 1 ? 'Añadido. He rehecho tu calendario.' : n + ' productos añadidos. He rehecho tu calendario.'); return; }
  ed = { isNew: true, i: copy(d), desde: '', todo: !d.img }; editor(); sheet.scrollTop = 0;
}

// ---------- Ficha de un producto ----------
function ficha(id) {
  const i = byId(id); if (!i) return; const w = plan(today()), r = repo(i), n = w.usos[id] || 0, R = w.reglas[id], fu = w.fuera[id], D = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], av = S.avisos.filter(a => a.pid === id);
  const riesgo = i.uso.mano && i.activos.includes('retinoide') && i.uso.momento && i.uso.momento !== 'pm' && i.tipo !== 'limpiador' ? '<p class="alerta">Los retinoides van de noche: la luz los degrada. Lo has puesto de día a mano.</p>' : '';
  show(esc(label(i)), `<div class="shot${i.rec ? ' corte' : ''}">${pic(i)}</div><p class="hint">${esc([i.marca, TIPOS[i.tipo].n, i.spf ? 'SPF ' + i.spf : '', i.ml ? i.ml + ' ml' : ''].filter(Boolean).join(' · '))}</p>${i.activos.length ? `<div class="wrap mid">${i.activos.map(k => `<span class="tag">${esc(ACT[k].n)}</span>`).join('')}</div>` : ''}${riesgo}
  <h3>Tu calendario</h3>${n ? `<div class="mini"><span></span>${D.map(d => `<b>${d}</b>`).join('')}${['am', 'pm'].map(m => `<span>${m === 'am' ? 'Día' : 'Noche'}</span>${w.S.map(d => `<i class="${d[m].includes(id) ? 'on' : ''}" role="img" aria-label="${d[m].includes(id) ? 'Sí' : 'No'}"></i>`).join('')}`).join('')}</div>` : `<p class="note">${esc(fu || 'Esta semana no toca.')}</p>`}
  ${R?.porque.length && n ? `<ul>${R.porque.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <h3>Cómo se usa</h3>${usoDe(i)}<h3>Ingredientes</h3>${inciDe(i) || `<p class="note">No tengo la lista completa.</p><div class="row act">${btn('editar', 'Añadirlos', 'btn line', id)}</div>`}
  <h3>El bote</h3>${i.abierto ? `<p>Abierto el ${corta(i.abierto)}. ${r.vence ? (r.venceDias < 0 ? 'Caducó' : 'Caduca') + ' el ' + corta(r.vence) + '. ' : ''}${r.queda !== null ? `Queda alrededor del ${Math.round(r.queda * 100)}%. ` : ''}${r.acaba && n ? `A este ritmo se acaba sobre el ${corta(r.acaba)}.` : ''}</p>${r.queda !== null ? `<div class="barra" role="img" aria-label="Queda el ${Math.round(r.queda * 100)}%"><i style="width:${Math.round(r.queda * 100)}%"></i></div>` : '<p class="note">Añade los mililitros del envase y calcularé cuándo se acaba.</p>'}
  <p class="cambio">Cámbialo ${r.dias <= 0 ? 'ya' : 'antes del ' + corta(r.fecha)}</p>${r.sobra > 15 ? `<p class="note">Caducará con un ${r.sobra}% dentro. La próxima vez te compensa un envase más pequeño.</p>` : ''}<p class="note">${esc(r.por)}</p>
  <fieldset><legend>Si no cuadra, dime cuánto queda</legend>${chips('nivel', { 1: 'Lleno', '.75': 'Tres cuartos', '.5': 'La mitad', '.25': 'Un cuarto', '.08': 'Casi nada' }, i.nivel?.frac)}</fieldset><div class="row act">${btn('otroBote', 'He abierto uno nuevo', 'btn line', id)}</div>` : `<p>${i.cerrado || !i.desde ? 'Está sin abrir.' : 'No sé cuándo lo abriste, así que no puedo calcular cuándo caduca.'}</p><div class="row act">${btn('abrir', i.cerrado || !i.desde ? 'Lo abro hoy' : 'Lo abrí hoy', 'btn', id)}${btn('editar', 'Lo abrí otro día', 'btn line', id)}</div>`}
  <h3>¿Qué tal te va?</h3><div class="row">${btn('mal', 'Me ha sentado mal', 'btn line', id)}${btn('sin', 'No noto efecto', 'btn line', id)}</div>${av.length ? `<p class="note">${esc(av.slice(-3).map(a => corta(a.fecha) + ': ' + (a.tipo === 'reaccion' ? a.sintomas.map(s => APP.sintomas[s].toLowerCase()).join(', ') : 'sin efecto')).join('. '))}.</p>` : ''}
  <div class="kill">${btn('editar', 'Editar datos', 'btn line', id)}${i.pausa > today() ? btn('volver', 'Quitar la pausa', 'btn line', id) : ''}${i.estado === 'retirado' ? btn('volver', 'Volver a usarlo', 'btn line', id) : btn('retirar', 'Retirar de mi rutina', 'btn line', id)}${btn('del', 'Eliminar', 'btn danger', id)}</div>`);
}

// ---------- Contar un problema ----------
let caso = null;
function hojaMal() {
  const i = byId(caso.pid), c = caso; show('¿Qué ha pasado?', `<p>${esc(label(i))}</p><fieldset><legend>Qué has notado</legend>${chips('csin', APP.sintomas, c.sintomas)}</fieldset><fieldset><legend>Cómo de fuerte</legend>${chips('cfue', { leve: 'Leve, se pasa enseguida', media: 'Molesta', fuerte: 'Fuerte o no se va' }, c.fuerza)}</fieldset>
  ${c.sintomas.includes('hinchazon') || c.fuerza === 'fuerte' ? '<p class="alerta">Deja de usarlo ya y aclara con agua. Si se hincha la cara o te cuesta respirar, llama al 112. Si no mejora en un par de días, consulta en dermatología o en tu farmacia.</p>' : ''}
  <div class="foot row"><button type="button" class="btn" data-a="cguarda"${c.sintomas.length && c.fuerza ? '' : ' disabled'}>Guardar y ajustar la rutina</button></div>`, true);
}

// ---------- Control de seguimiento ----------
let ctl = null;
function hojaControl() {
  const l = S.u.objetivos, mes = S.u.cada === 'mes'; show('¿Cómo va tu piel?', `${l.map(o => `<fieldset><legend>${mes ? 'Este mes' : 'Esta semana'}, ¿cuánto te han molestado ${esc(OBJ[o].q)}?</legend>${escala('cniv', o, ctl.v[o])}</fieldset>`.replace(/te han molestado (el |la )/, 'te ha molestado $1')).join('')}
  <fieldset><legend>¿Has notado picor, rojez o tirantez?</legend>${chips('cirr', { 0: 'Nada', 1: 'Un poco', 2: 'Bastante', 3: 'Mucho' }, ctl.irrita)}</fieldset>
  <fieldset><legend>¿La rutina se te hace larga?</legend>${chips('clar', { no: 'Está bien', si: 'Demasiado', mas: 'Quiero más' }, ctl.larga)}</fieldset>
  ${mes || S.controles.length % 4 === 3 ? `<fieldset><legend>En general, ¿ves mejor tu piel que hace un mes?</legend>${chips('cgen', { peor: 'Peor', igual: 'Igual', mejor: 'Mejor' }, ctl.general)}</fieldset>` : ''}
  <div class="foot row"><button type="button" class="btn" data-a="ctlok"${l.every(o => Number.isFinite(ctl.v[o])) && ctl.irrita !== null ? '' : ' disabled'}>Guardar</button></div>`, true);
}

function ajustes() {
  const u = S.u; show('Ajustes', `<h3>Tu piel</h3><p class="note">${esc([APP.piel[u.piel], APP.sensible[u.sensible], ...u.situaciones.map(s => APP.situaciones[s])].join(' · '))}</p><p class="note">Objetivos: ${esc(y(u.objetivos.map(o => OBJ[o].n.toLowerCase())))}.</p><div class="row act">${btn('repetir', 'Repetir el test', 'btn line')}</div>
  <fieldset><legend>Rutina</legend>${chips('aset', pref('estilo', APP.estilos), 'estilo|' + u.estilo)}</fieldset><fieldset><legend>Seguimiento</legend>${chips('aset', pref('cada', { semana: 'Cada semana', mes: 'Cada mes' }), 'cada|' + u.cada)}</fieldset>
  <fieldset class="two"><div>${campo('u-am', 'Hora de la mañana', u.horas.am, 'type="time" data-h="am"')}</div><div>${campo('u-pm', 'Hora de la noche', u.horas.pm, 'type="time" data-h="pm"')}</div></fieldset>
  <h3>Avisos en el iPhone</h3><p class="note">Pasa tus rutinas al calendario del iPhone y te avisará mañana y noche. Si cambian, vuelve a pasarlas.</p><div class="row act">${btn('ics', 'Pasar al calendario', 'btn line')}</div>
  <h3>Copia de seguridad</h3><p class="note">${S.set.backupAt ? 'Última copia: ' + new Date(S.set.backupAt).toLocaleDateString('es') + '.' : 'Aún no has hecho ninguna.'} Si borras la app del iPhone se borran tus datos. Guarda una copia en Archivos de vez en cuando.</p><div class="row act">${framed ? '' : btn('export', 'Guardar copia', 'btn')}${btn('import', 'Recuperar copia', 'btn line')}</div>
  ${S.items.some(i => i.img && !i.rec) ? `<h3>Tus fotos</h3><p class="note">Quita el fondo de las fotos que ya tenías guardadas.</p><div class="row act">${btn('recTodas', 'Recortar mis fotos', 'btn line')}</div>` : ''}
  <h3>Privacidad</h3><p class="note">Tus fotos, productos y respuestas no salen de este móvil. Si una foto tiene código de barras, consulto solo ese número en <a href="https://world.openbeautyfacts.org/" target="_blank" rel="noopener noreferrer">Open Beauty Facts</a>.</p><p class="note">${BIB.length ? `Reconozco ${(CAT.length + BIB.length).toLocaleString("es-ES")} productos de ${new Set(TODO.map(c => c.m)).size.toLocaleString("es-ES")} marcas. ` : ""}Parte de la biblioteca viene de Open Beauty Facts, con licencia <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>.</p><p class="note">Skinster organiza cosmética. No sustituye a una consulta médica ni a lo que diga el envase. ${APP.nombre} ${APP.version}.</p>`);
}
async function comparte(f) {
  try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } return true; }
  catch (e) { if (e.name !== 'AbortError') toast('No se ha podido compartir el archivo.'); return false; }
}

// ---------- Acciones: cada data-a llama a A[acción](valor, botón) ----------
const cambia = (id, x) => { const i = byId(id); Object.assign(i, x); return putItem(i).catch(trouble); };
// La primera vez que se marca algo sin abrir, se apunta como abierto ese día. Si ya se usaba y no se sabe cuándo se abrió, no se inventa la fecha
const estrena = (i, d) => { if (i.abierto || i.desde && !i.cerrado) return false; cambia(i.id, { abierto: d, desde: i.desde || d, cerrado: false }); return true; };
const A = {
  go(v) { if (v === 'descubre') { vistosAntes = S.set.vistos && new Set(S.set.vistos); S.set.vistos = CAT.map(c => c.id); if (view !== v) { filtro = ''; cuantas = 6; } } view = v; if (v === 'hoy') sel = today(); if (v === 'calendario') semVer = 0; if (v === 'descubre') save('set'); if (sheet.open) close(); render(); scrollTo(0, 0); },
  ir(v) { const [a, f] = v.split('|'); A.go(a); filtro = f; render(); }, day(v) { sel = v; render(); }, irDia(v) { sel = v; view = 'hoy'; render(); scrollTo(0, 0); }, sem(v) { semVer += +v; render(); }, close() { close(); }, ajustes() { ajustes(); },
  // Fotos y altas
  add() { show('Añadir productos', `<div class="ways">${formas()}</div>`); }, gallery() { $('#file').click(); }, uno() { $('#cam').click(); }, masFoto() { $('#mas').click(); }, import() { $('#backup').click(); },
  buscar() { show('Buscar producto', `<input type="search" id="b-q" autocomplete="off" placeholder="Marca o nombre" aria-label="Marca o nombre"><div id="b-r"></div><div class="row act">${btn('mano', 'No aparece, lo escribo yo', 'btn line')}</div>`); $('#b-q').focus(); },
  async mano() { await A.nuevoDe(nuevoItem({ nombre: ($('#b-q')?.value || '').trim(), draft: 1 })); }, async delCat(id) { await A.nuevoDe(nuevoItem({ ...deCat(catId(id)), draft: 1 })); },
  async nuevoDe(i) { if (typeof i !== 'object') return; try { await putItem(i); } catch { return trouble(); } S.drafts.unshift(i); rev.done = 0; rev.later = new Set(S.drafts.slice(1).map(d => d.id)); review(); if (i.cat) ponInci(ed.i).then(si => si && ed?.i.id === i.id && editor()); },
  loTengo(id) { A.delCat(id); }, review() { rev.done = 0; rev.later.clear(); review(); }, skip() { rev.later.add(ed.i.id); leave(); review(); },
  async drop() { const id = ed.i.id; try { await delItem(id); } catch { return trouble(); } S.drafts = S.drafts.filter(d => d.id !== id); ed = null; review(); },
  etipo(v) { ed.i.tipo = v; if (v === 'spf' && !ed.i.activos.includes('spf')) ed.i.activos.push('spf'); editor(); }, eact(v) { const l = ed.i.activos; ed.i.actMano = true; ed.i.activos = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; editor(); },
  emom(v) { ed.i.uso = { ...ed.i.uso, momento: v, mano: true }; editor(); }, evez(v) { ed.i.uso = { ...ed.i.uso, veces: +v, mano: true }; editor(); }, epao(v) { ed.i.pao = +v; editor(); }, eabre(v) { ed.i.abierto = v; ed.i.cerrado = !v; editor(); }, edesde(v) { ed.desde = v; ed.i.desde = L.add(today(), dDesde[v]); if (v === 'nuevo' && !ed.i.abierto && !ed.i.cerrado) ed.i.abierto = today(); editor(); },
  relee() { const i = ed.i; i.actMano = false; const c = L.casar(i.texto, TODO); if (c) rellena(i, deCat(c)); rellena(i, L.leer(i.texto)); editor(); ponInci(i).then(si => si && ed?.i === i && editor()); toast(i.activos.length ? 'Datos actualizados con el texto.' : 'No reconozco activos en ese texto.'); },
  // Confirmar lo leído
  corrige() { ed.todo = true; editor(); sheet.scrollTop = 0; },
  cbusca() { const i = ed.i; show('Buscar producto', `<input type="search" id="b-q" autocomplete="off" placeholder="Marca o nombre" aria-label="Marca o nombre"><div id="b-r">${(i.cand || []).map(catId).filter(Boolean).map(c => opcion(c, 'escand')).join('')}</div><div class="row act">${btn('corrige', 'No aparece, lo escribo yo', 'btn line')}</div>`); $('#b-q').focus(); },
  async escand(id) {
    const c = catId(id), i = ed?.i; if (!c || !i) return; if (i.inciDe) { i.inci = []; i.inciDe = ''; } if (i.modoDe) i.modo = i.modoDe = '';
    Object.assign(i, { cat: '', marca: '', nombre: '', tipo: '', spf: 0, ml: 0, activos: [], actMano: false }); rellena(i, deCat(c)); rellena(i, L.leer(i.texto)); ed.todo = false; await ponInci(i); if (ed?.i === i) { editor(); sheet.scrollTop = 0; }
  },
  async junta() { // la foto es del producto que se acaba de confirmar: se queda con sus datos y sobra el borrador
    const t = byId(rev.ultimo), i = ed.i; if (!t) return; t.texto = [t.texto, i.texto].filter(Boolean).join('\n').slice(0, 9000); const d = L.leer(i.texto); delete d.marca; delete d.tipo; rellena(t, d);
    try { await putItem(t); await delItem(i.id); } catch { return trouble(); } S.drafts = S.drafts.filter(x => x.id !== i.id); ed = null; toast('Añadida a ' + label(t) + '.'); render(); review();
  },
  entera() { const i = ed.i; [i.img, i.orig] = [i.orig, i.img]; i.rec = !i.rec; editor(); },
  async recorta() { const i = ed.i; toast('Recortando…'); const r = await FOTO.recorta(i.img).catch(() => null); if (!r) return toast('No distingo bien el bote en esta foto. Prueba con otra sobre un fondo liso.'); i.orig = i.img; i.img = r.img; i.rec = true; if (ed?.i === i) editor(); },
  async recTodas() {
    const l = S.items.filter(i => i.img && !i.rec); let n = 0; if (!l.length) return toast('Todas tus fotos están recortadas.'); close(); toast(`Recortando ${nn(l.length, 'foto', 'fotos')}…`);
    for (const i of l) { const r = await FOTO.recorta(i.img).catch(() => null); if (r && byId(i.id)) { const x = byId(i.id); x.img = r.img; x.rec = true; await putItem(x).catch(trouble); n++; } } if (!sheet.open) render(); toast(n ? `He recortado ${nn(n, 'foto', 'fotos')}${n < l.length ? '. En el resto no distingo bien el bote.' : '.'}` : 'No distingo bien el bote en esas fotos.');
  },
  async esave() {
    if (!ed.i.tipo) return; const { draft, cand, orig, pendiente, ...i } = ed.i, fresh = ed.isNew; if (i.abierto > today()) i.abierto = today(); if (i.abierto) i.cerrado = false; if (!i.desde && i.abierto) i.desde = i.abierto;
    try { await putItem(i); } catch { return trouble(); } ed = null;
    if (!fresh) { S.items[S.items.findIndex(x => x.id === i.id)] = i; render(); return ficha(i.id); }
    S.drafts = S.drafts.filter(d => d.id !== i.id); S.items.push(i); memo = {}; rev.done++; if (i.img) rev.ultimo = i.id; render(); review();
  },
  // Marcar como puesto
  hecho(v) {
    const [d, m, id] = v.split('|'), k = d + '|' + m; if (d > today()) return; const g = S.log[k] ||= { hechos: [], plan: [] }, p = toca(d, m), on = g.hechos.includes(id), i = byId(id);
    g.plan = p; g.hechos = on ? g.hechos.filter(x => x !== id) : [...g.hechos, id];
    if (!on && i && estrena(i, d)) toast(`${label(i)}: apuntado como abierto ${d === today() ? 'hoy' : 'ese día'}. Si lo abriste antes, cámbialo en su ficha.`);
    save('log'); render();
  },
  todo(v) { const [d, m] = v.split('|'), k = d + '|' + m, p = toca(d, m), g = S.log[k] ||= { hechos: [], plan: [] }; g.plan = p; let ab = 0; for (const id of p) if (!g.hechos.includes(id)) { g.hechos.push(id); const i = byId(id); if (estrena(i, d)) ab++; } save('log'); render(); toast(ab ? nn(ab, 'producto apuntado', 'productos apuntados') + ' como abierto hoy. Si no es así, cámbialo en su ficha.' : m === 'am' ? 'Listo. Que tengas un buen día.' : 'Listo. A descansar.'); },
  // Ficha
  ficha(id) { ficha(id); const i = byId(id); if (i?.cat && !(i.inci?.length > 5)) ponInci(i).then(si => { if (si) { putItem(i).catch(trouble); if (sheet.open && sheet.querySelector(`[data-a=editar][data-v="${id}"]`)) ficha(id); } }); }, editar(id) { ed = { i: copy(byId(id)) }; editor(); sheet.scrollTop = 0; }, nivel(v, b) { const id = sheet.querySelector('[data-a=editar]').dataset.v; cambia(id, { nivel: { frac: +v, fecha: today() } }); render(); ficha(id); },
  abrir(id) { cambia(id, { abierto: today(), desde: byId(id).desde || today(), nivel: null, cerrado: false }); render(); ficha(id); toast('Apuntado. Te avisaré antes de que caduque o se acabe.'); },
  otroBote(id) { cambia(id, { abierto: today(), alta: today(), cad: '', nivel: null, cerrado: false }); render(); ficha(id); toast('Bote nuevo apuntado. Si lleva fecha de caducidad, añádela en sus datos.'); },
  retirar(id) { cambia(id, { estado: 'retirado' }); if (sheet.open && S.u.listo && !sheet.querySelector('.juicio')) close(); else if (sheet.open) A.informe(); render(); toast('Retirado. He rehecho tu calendario.'); }, volver(id) { cambia(id, { estado: 'uso', pausa: '', baja: 0 }); render(); ficha(id); },
  async del(id, b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sí, eliminar para siempre'; return; } try { await delItem(id); } catch { return trouble(); } S.items = S.items.filter(x => x.id !== id); memo = {}; close(); render(); toast('Eliminado.'); },
  informe() { show('Análisis', informe()); },
  // Problemas
  avisar() { show('¿Con qué producto?', S.items.map(i => fila(i)).join('').replaceAll('data-a="ficha"', 'data-a="mal"')); }, mal(id) { caso = { pid: id, sintomas: [], fuerza: '' }; hojaMal(); sheet.scrollTop = 0; },
  csin(v) { const l = caso.sintomas; caso.sintomas = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; hojaMal(); }, cfue(v) { caso.fuerza = v; hojaMal(); },
  cguarda() {
    const i = byId(caso.pid), f = caso.sintomas.includes('hinchazon') ? 'fuerte' : caso.fuerza, antes = S.avisos.filter(a => a.pid === i.id && a.tipo === 'reaccion').length;
    S.avisos.push({ id: 'a' + Date.now().toString(36), pid: i.id, n: label(i), tipo: 'reaccion', fecha: today(), sintomas: caso.sintomas, fuerza: f, activos: [...i.activos], inci: [...i.inci] }); save('avisos');
    let t; if (f === 'fuerte' || antes >= 2) { cambia(i.id, { estado: 'retirado', pausa: L.add(today(), 7) }); t = 'Retirado. Una semana de cuidado suave, sin ácidos ni retinol, y lo tendré en cuenta al recomendarte.'; }
    else if (f === 'media') { cambia(i.id, { pausa: L.add(today(), 7), baja: L.fuerte(i) ? 0 : (i.baja || 0) + 3 }); t = 'En pausa una semana, junto con lo más intenso. Después volverá con menos frecuencia.'; }
    else { if (!L.fuerte(i)) cambia(i.id, { baja: (i.baja || 0) + 2 }); t = 'Bajo la frecuencia. Si se repite, lo retiraré.'; }
    caso = null; close(); render(); toast(t);
  },
  sin(id) {
    const i = byId(id), sem = i.desde ? Math.floor(L.diff(i.desde, today()) / 7) : 0, a = L.acts(i).filter(k => S.u.objetivos.some(o => OBJ[o].act.includes(k))), hace = Math.max(TIPOS[i.tipo].unico ? 4 : 6, ...a.map(k => ACT[k].sem || 0)), maduro = sem >= hace, us = i.desde ? usosDesde(id, L.add(today(), -28)) : 0, pl = (plan(today()).usos[id] || 0) * 4;
    S.avisos.push({ id: 'a' + Date.now().toString(36), pid: id, n: label(i), tipo: 'sinefecto', fecha: today(), maduro, activos: [...i.activos], inci: [] }); save('avisos'); const alt = maduro ? recs().filter(r => r.obj.length && !r.c.a.some(k => a.includes(k)) && (r.c.t === 'contorno') === (i.tipo === 'contorno')).slice(0, 2) : [];
    show('No notas efecto', maduro ? `<p>Llevas ${sem} semanas y lo normal es notar algo en unas ${hace}. ${us < pl * .5 ? 'También es verdad que en el último mes lo has marcado pocas veces, y eso cuenta.' : 'Le has dado tiempo suficiente.'}</p><p class="note">Lo tendré en cuenta: bajan en mis recomendaciones los productos con lo mismo.</p>${alt.length ? `<h3>Puedes probar con otro activo</h3>${alt.map(r => tarjeta(r)).join('')}` : ''}<div class="foot row">${btn('retirar', 'Retirarlo', 'btn line', id)}${btn('close', 'Seguir usándolo', 'btn')}</div>` : `<p>Todavía es pronto. Llevas ${nn(sem, 'semana', 'semanas')} y suele tardar unas ${hace}.</p><p class="note">Queda apuntado. Dale hasta el ${corta(L.add(i.desde || today(), hace * 7))} y volvemos a mirarlo.</p><div class="foot row">${btn('close', 'De acuerdo', 'btn')}</div>`); render();
  },
  avisos() { show('Tus avisos', [...S.avisos].reverse().map(a => `<div class="day"><span><b>${esc(a.n)}</b><small>${esc(corta(a.fecha) + ': ' + (a.tipo === 'reaccion' ? a.sintomas.map(s => APP.sintomas[s].toLowerCase()).join(', ') + ', ' + APP.fuerzas[a.fuerza].toLowerCase() : 'sin efecto'))}</small></span>${btn('quitaAviso', 'Quitar', 'occ', a.id)}</div>`).join('') || '<p>No hay avisos.</p>'); }, quitaAviso(id) { S.avisos = S.avisos.filter(a => a.id !== id); save('avisos'); render(); A.avisos(); },
  // Seguimiento
  control() { ctl = { v: {}, irrita: null, larga: '', general: '' }; hojaControl(); sheet.scrollTop = 0; }, cniv(v) { const [o, n] = v.split('|'); ctl.v[o] = +n; hojaControl(); }, cirr(v) { ctl.irrita = +v; hojaControl(); }, clar(v) { ctl.larga = v; hojaControl(); }, cgen(v) { ctl.general = v; hojaControl(); },
  ctlok() {
    const a = L.freno(S.controles), c = { fecha: today(), v: ctl.v, irrita: ctl.irrita, general: ctl.general }; S.controles = [...S.controles.filter(x => x.fecha !== c.fecha || x === S.controles[0]), c]; const E = ['minima', 'media', 'completa'], e = E.indexOf(S.u.estilo) + (ctl.larga === 'si' ? -1 : ctl.larga === 'mas' ? 1 : 0), lar = E[e] && E[e] !== S.u.estilo; if (lar) S.u.estilo = E[e];
    ctl = null; save('controles', 'u'); const b = L.freno(S.controles); view = 'evolucion'; close(); render(); scrollTo(0, 0); toast(b > a ? 'Guardado. Bajo la intensidad de tus noches hasta que la piel se calme.' : b < a ? 'Guardado. Tu piel está tranquila: recupero la frecuencia normal.' : lar ? 'Guardado. He ajustado la longitud de la rutina.' : 'Guardado.');
  },
  controles() { show('Tus respuestas', `<table><thead><tr><th>Fecha</th>${S.u.objetivos.map(o => `<th>${esc(OBJ[o].n)}</th>`).join('')}</tr></thead><tbody>${[...S.controles].reverse().map(c => `<tr><td>${corta(c.fecha)}</td>${S.u.objetivos.map(o => `<td>${NIVEL[c.v[o]] || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table>`); },
  // Recomendaciones
  filtro(v) { filtro = v; cuantas = 6; render(); }, masRec() { cuantas += 6; render(); }, gusto(v) { const [id, g] = v.split('|'); if (g) S.gustos[id] = g; else delete S.gustos[id]; save('gustos'); render(); if (sheet.open && sheet.querySelector('.juicio')) A.informe(); if (g) toast('Guardado en «Me interesan».'); },
  noInt(id) { S.gustos[id] = 'no'; save('gustos'); render(); show('Entendido', `<p>No volverá a salir. ¿Me dices por qué? Así afino.</p><div class="ways act">${btn('porque', '<b>Es caro</b>', '', id + '|eur')}${btn('porque', '<b>No me convence lo que lleva</b>', '', id + '|act')}${btn('close', '<b>Otro motivo</b>')}</div>`); },
  porque(v) { const [id, k] = v.split('|'), c = catId(id), t = S.set.topes; if (k === 'eur') t.eur = t.eur ? Math.min(t.eur, c.eur - 1) : c.eur - 1; else for (const a of c.a.filter(a => ACT[a].irr || c.a.length < 3)) t.activos[a] = (t.activos[a] || 0) + 1; save('set'); close(); render(); toast('Lo tendré en cuenta.'); },
  verNo() { for (const k in S.gustos) if (S.gustos[k] === 'no') delete S.gustos[k]; S.set.topes = { eur: 0, activos: {} }; save('gustos', 'set'); render(); },
  // Test
  tatras() { S.u.paso--; save('u'); render(); scrollTo(0, 0); },
  tsig() {
    if (S.u.paso === 6 && S.drafts.length) { toast('Confirma antes los productos pendientes.'); return A.review(); }
    if (S.u.paso < TEST.length - 1) { S.u.paso++; save('u'); render(); return scrollTo(0, 0); }
    S.u.listo = true; S.u.alta ||= today(); if (!S.controles.length || S.u.repite) { S.controles = [...S.controles.filter(c => c.fecha !== today()), { fecha: today(), v: { ...S.u.inicio }, irrita: 0 }]; delete S.u.repite; } S.set.vistos ||= CAT.filter(c => !c.nuevo).map(c => c.id); save('u', 'controles', 'set'); view = 'calendario'; semVer = 0; render(); scrollTo(0, 0);
  },
  uobj(v) { const l = S.u.objetivos; if (!l.includes(v) && l.length > 3) return toast('Quita una para elegir otra.'); S.u.objetivos = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; save('u'); render(); }, univel(v) { const [o, n] = v.split('|'); S.u.inicio[o] = +n; save('u'); render(); }, uset(v) { const [k, x] = v.split('|'); S.u[k] = x; save('u'); render(); }, aset(v) { A.uset(v); const y = sheet.scrollTop; ajustes(); sheet.scrollTop = y; },
  usit(v) { const l = S.u.situaciones; S.u.sinSit = v === 'ninguna'; S.u.situaciones = v === 'ninguna' ? [] : l.includes(v) ? l.filter(x => x !== v) : [...l, v]; save('u'); render(); }, repetir() { close(); S.u.listo = false; S.u.repite = true; S.u.paso = 1; S.u.inicio = {}; save('u'); render(); scrollTo(0, 0); },
  // Archivos
  async ics() { const f = new File([L.ics(plan(today()).S, S.items, S.u.horas, today())], 'skinster.ics', { type: 'text/calendar' }); show('Pasar al calendario', `<p>Voy a crear un archivo con tus rutinas de las próximas ocho semanas, con aviso a las ${esc(S.u.horas.am)} y a las ${esc(S.u.horas.pm)}.</p><ol><li>Toca «Crear archivo» y elige Calendario. Si no aparece, guárdalo en Archivos y ábrelo desde allí.</li><li>Toca «Añadir todo». Si creas antes un calendario llamado Skinster, luego será fácil borrarlo entero.</li></ol><p class="note">Si cambias de productos, borra ese calendario y vuelve a pasarlo.</p><div class="foot row">${btn('icsok', 'Crear archivo', 'btn')}</div>`); A.icsok = () => comparte(f); },
  async export() { const { ...set } = S.set, f = new File([JSON.stringify({ app: APP.id, v: 1, items: S.items, log: S.log, u: S.u, avisos: S.avisos, controles: S.controles, gustos: S.gustos, set })], `copia-${APP.id}-${today()}.json`, { type: 'application/json' }); if (await comparte(f)) { S.set.backupAt = Date.now(); save('set'); if (sheet.open) ajustes(); } }
};
async function restore(file) { // lo que viene de un archivo se revisa antes de guardarlo
  const j = JSON.parse(await file.text()); if (j.app !== APP.id || !Array.isArray(j.items)) throw 0; const f = d => /^\d{4}-\d\d-\d\d$/.test(d) ? d : '', t = (s, n) => String(s ?? '').slice(0, n), num = (n, m) => Math.min(m, Math.max(0, +n || 0)), de = (l, o) => [].concat(l || []).filter(k => own(o, k)), uno = (v, o, d = '') => own(o, v) ? v : d;
  const it = j.items.filter(i => typeof i.id === 'string' && /^\w+$/.test(i.id) && own(TIPOS, i.tipo)).map(i => ({ ...nuevoItem(), id: i.id, alta: f(i.alta) || today(), img: /^data:image\/(png|jpeg);base64,[\w+/=]+$/.test(i.img) ? i.img : '', marca: t(i.marca, 40), nombre: t(i.nombre, 90), tipo: i.tipo, activos: de(i.activos, ACT), actMano: !!i.actMano, inci: [].concat(i.inci || []).slice(0, 80).map(x => t(x, 70)), texto: t(i.texto, 9000), modo: t(i.modo, 600), modoDe: i.modoDe === 'lib' ? 'lib' : '', inciDe: i.inciDe === 'lib' ? 'lib' : '', rec: !!i.rec, uso: { momento: uno(i.uso?.momento, { am: 1, pm: 1, ambos: 1 }), veces: num(i.uso?.veces, 7), mano: !!i.uso?.mano }, desde: f(i.desde), abierto: f(i.abierto), cad: f(i.cad), pao: num(i.pao, 60), ml: num(i.ml, 1500), spf: num(i.spf, 100), nivel: i.nivel && f(i.nivel.fecha) ? { frac: num(i.nivel.frac, 1), fecha: i.nivel.fecha } : null, estado: i.estado === 'retirado' ? 'retirado' : 'uso', pausa: f(i.pausa), cerrado: !!i.cerrado, baja: num(i.baja, 7), cat: t(i.cat, 40) }));
  for (const i of it) { await putItem(i); const n = S.items.findIndex(x => x.id === i.id); n < 0 ? S.items.push(i) : S.items[n] = i; }
  const ids = l => [].concat(l || []).filter(x => typeof x === 'string' && byId(x)); for (const [k, g] of Object.entries(j.log || {})) if (/^\d{4}-\d\d-\d\d\|(am|pm)$/.test(k) && g && !own(S.log, k)) S.log[k] = { hechos: ids(g.hechos), plan: ids(g.plan) };
  const u = j.u || {}, hora = (h, d) => /^\d\d:\d\d$/.test(h) ? h : d, niv = v => Object.fromEntries(Object.entries(v || {}).filter(([k, n]) => own(OBJ, k) && Number.isFinite(n)).map(([k, n]) => [k, num(n, 4)]));
  if (u.listo) S.u = { listo: true, paso: 0, nombre: t(u.nombre, 30), objetivos: de(u.objetivos, OBJ).slice(0, 4), piel: uno(u.piel, APP.piel, 'normal'), sensible: uno(u.sensible, APP.sensible, 'algo'), edad: uno(u.edad, APP.edades), situaciones: de(u.situaciones, APP.situaciones), experiencia: uno(u.experiencia, APP.experiencia), estilo: uno(u.estilo, APP.estilos, 'media'), cada: u.cada === 'mes' ? 'mes' : 'semana', horas: { am: hora(u.horas?.am, '08:00'), pm: hora(u.horas?.pm, '22:30') }, inicio: niv(u.inicio), alta: f(u.alta) || today() };
  const ya = new Set(S.avisos.map(a => a.id)); for (const a of j.avisos || []) if (/^\w+$/.test(a.id) && !ya.has(a.id) && f(a.fecha)) S.avisos.push({ id: a.id, pid: t(a.pid, 40), n: t(a.n, 90), tipo: a.tipo === 'sinefecto' ? 'sinefecto' : 'reaccion', fecha: a.fecha, sintomas: de(a.sintomas, APP.sintomas), fuerza: uno(a.fuerza, APP.fuerzas, 'leve'), maduro: !!a.maduro, activos: de(a.activos, ACT), inci: [].concat(a.inci || []).slice(0, 80).map(x => t(x, 70)) });
  const fc = new Set(S.controles.map(c => c.fecha)); S.controles.push(...(j.controles || []).filter(c => f(c.fecha) && !fc.has(c.fecha)).map(c => ({ fecha: c.fecha, v: niv(c.v), irrita: num(c.irrita, 3), general: uno(c.general, { peor: 1, igual: 1, mejor: 1 }) }))); S.controles.sort((a, b) => a.fecha < b.fecha ? -1 : 1);
  for (const [k, g] of Object.entries(j.gustos || {})) if (g === 'si' || g === 'no') S.gustos[k] = g; if (Array.isArray(j.set?.vistos)) S.set.vistos = j.set.vistos.map(String);
  await save('log', 'u', 'avisos', 'controles', 'gustos', 'set'); if (sheet.open) close(); render(); toast(nn(it.length, 'producto recuperado', 'productos recuperados') + '.');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && own(A, b.dataset.a)) A[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (d.t && ed) { ed.i[d.t] = t.value; if (d.t === 'texto') { ed.i.inci = L.leer(t.value).inci; } } if (d.n && ed) ed.i[d.n] = Math.max(0, parseFloat(t.value.replace(',', '.')) || 0);
  if (d.u) { S.u[d.u] = t.value.trim(); save('u'); } if (d.h && /^\d\d:\d\d$/.test(t.value)) { S.u.horas[d.h] = t.value; save('u'); }
  if (t.id === 'q') { q = t.value; const p = t.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); }
  if (t.id === 'b-q') { const l = L.buscar(t.value, TODO); $('#b-r').innerHTML = l.map(c => opcion(c, ed ? 'escand' : 'delCat')).join('') || (t.value.trim().length > 2 ? '<p class="note">No lo tengo en mi lista. Escríbelo tú o hazle una foto.</p>' : ''); }
});
document.addEventListener('change', e => {
  const t = e.target, f = t.type === 'file' ? [...t.files] : []; if (t.type === 'file') t.value = ''; if (t.id === 'e-abierto') editor();
  if (t.id === 'e-inci' && ed) { const i = ed.i, d = L.leer('Ingredientes: ' + t.value); i.inci = t.value.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 80); i.inciDe = ''; if (!i.actMano && d.inci.length) i.activos = [...new Set([...d.activos, ...i.activos.filter(k => k === 'spf')])]; editor(); }
  if (t.id === 'e-modo' && ed) ed.i.modoDe = '';
  if (t.id === 'e-modo' && ed && !ed.i.uso.mano) { const u = L.leer(t.value).uso; if (u.momento || u.veces) { ed.i.uso = { ...ed.i.uso, ...u }; editor(); } }
  if (!f.length) return;
  if (t.id === 'file' || t.id === 'cam') { if (sheet.open) close(); setTimeout(() => intake(f)); }
  if (t.id === 'mas' && ed) { const id = ed.i.id; f.forEach(x => leeFoto(id, x)); editor(); }
  if (t.id === 'backup') restore(f[0]).catch(() => toast('Ese archivo no es una copia de ' + APP.nombre + '.'));
});
sheet.addEventListener('close', () => { if (sheet.open) return; unlock(); if (ed) { leave(); render(); } });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });

// ---------- Arranque y actualización automática ----------
let ver = null;
async function catalogo() { try { const j = await (await fetch('recomendaciones.json', { cache: 'no-cache' })).json(); if (!Array.isArray(j.productos)) return; CAT = j.productos.filter(c => own(TIPOS, c.t) && c.a.every(a => own(ACT, a))); TODO = [...CAT, ...BIB]; revisado = j.revisado; memo = {}; if (!sheet.open) render(); } catch {} }
// La biblioteca grande solo sirve para reconocer y buscar: llega después y no frena el arranque
async function biblioteca() { if (BIB.length) return; try { BIB = L.abre(await (await fetch('biblioteca.json', { cache: 'no-cache' })).json()); TODO = [...CAT, ...BIB]; } catch {} }
async function fresh() {
  if (document.visibilityState !== 'visible') return;
  if (booted !== today()) { booted = today(); sel = booted; memo = {}; if (!sheet.open) render(); }
  if (framed) return;
  // version.json cambia en cada publicación: si es otra, se recarga sola
  try { const v = (await (await fetch('version.json', { cache: 'no-store' })).json()).v; if (ver === null) ver = v; else if (v !== ver && !sheet.open && !leyendo.size) { try { sessionStorage.setItem(APP.id + '-directo', '1'); } catch {} location.reload(); } } catch {}
}
(async () => {
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${BOTE_DEFS}</svg>`);
  try {
    dbh = await openDB(); const all = await tx('items', 'readonly', s => s.getAll()); S.items = all.filter(i => !i.draft); S.drafts = all.filter(i => i.draft);
    for (const k of KV) { const v = await tx('kv', 'readonly', s => s.get(k)); if (v) S[k] = k === 'set' || k === 'u' ? { ...S[k], ...v } : v; }
  } catch { toast('Este navegador no deja guardar datos. Los cambios se perderán al cerrar.'); }
  vistosAntes = S.set.vistos && new Set(S.set.vistos); render(); await catalogo(); biblioteca().then(retoma); fresh(); document.addEventListener('visibilitychange', () => { fresh(); }); setInterval(fresh, 6e5);
  if (!framed && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
