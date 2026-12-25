// Lógica pura: sin DOM ni red. Se prueba con Node (npm test).
const L = (() => {
  const C = typeof APP !== 'undefined' ? APP : require('./config.js');
  const { activos: ACT, tipos: TIPOS, objetivos: OBJ } = C;

  // ---------- Fechas ----------
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const addM = (s, n) => { const d = day(s), dd = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
  const diff = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const dow = s => (day(s).getDay() + 6) % 7; // lunes = 0
  const lunes = s => add(s, -dow(s));
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`´]/g, "'");

  // ---------- Leer el envase ----------
  function lev(a, b, max) { // distancia de edición, con tope
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { const q = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); lo = Math.min(lo, q[j]); } if (lo > max) return max + 1; p = q; }
    return p[b.length];
  }
  // ¿Aparece el término? En los nombres largos se perdona alguna letra mal leída por la cámara
  function hay(t, term) {
    if (new RegExp('(^|[^a-z0-9])' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(t)) return true;
    if (term.length < 9 || /^vitamin/.test(term)) return false; // «vitamin e» no es una «vitamin c» mal leída
    const w = term.split(' ').length, ws = t.split(/[^a-z0-9'-]+/).filter(Boolean), tol = Math.floor(term.length / 7);
    for (let i = 0; i + w <= ws.length; i++) { const x = ws.slice(i, i + w).join(' '); if (x[0] === term[0] && lev(x, term, tol) <= tol) return true; }
    return false;
  }
  // Fuera lo que el envase dice que NO lleva o con qué no hay que mezclarlo
  const limpio = t => t.replace(/\balternativa al? \w+/g, ' ').replace(/\b(sin|libre de|no contiene|without|evitar?|evite|no usar|no utilizar|no combinar|do not use|avoid)\b[^.,;\n]{0,45}/g, ' ').replace(/\b[a-z]+[ -]free\b/g, ' ');
  function lista(txt) { // separa la lista de ingredientes, si la hay
    const t = txt.replace(/\s*\n\s*/g, ' '), m = t.match(/(?:ingredient(?:e|i)?s?|inci|composici[oó]n)\s*[:.]?\s*(.+)/i), src = (m ? m[1] : t).split(/\b(?:modo de (?:empleo|uso)|instrucciones|precauciones|advertencias?|how to use|directions|warnings?|mode d'emploi|conseils d'utilisation|fabricado|distribuid|made in|c[oó]digo de barras)\b/i)[0];
    const l = src.split(/\s*(?:,(?!\d-[a-z])|[;•·])\s*/i).map(x => x.trim()).filter(x => x.length > 1 && x.length < 70);
    return l.length >= 6 ? l : [];
  }
  function activosDe(txt) {
    const t = limpio(norm(txt)), ing = lista(txt).map(norm), out = [];
    const primeros = ing.slice(0, Math.max(8, Math.ceil(ing.length * .4))).join(' , ');
    // Texto que no es la lista: nombre y reclamos del envase
    const fuera = ing.length ? t.slice(0, Math.max(0, t.search(/ingredient|\binci\b|composicion|\baqua\b/))) : t;
    for (const [k, a] of Object.entries(ACT)) {
      const donde = a.pos && ing.length ? fuera + ' , ' + primeros : t;
      let ok = a.inci.some(i => hay(donde, i));
      if (ok && k === 'vitc' && !/pur[ae]|l-ascorbic|vitamin[ae]? c 1\d|c1[0-9]\b|c20\b/.test(fuera) && /ascorbyl|ethyl ascorbic/.test(t) && !hay(donde.replace(/ethyl ascorbic acid/g, ''), 'ascorbic acid')) ok = false; // derivado, no ácido puro
      if (ok) out.push(k);
    }
    if (/\bspf ?\d|\bfps ?\d/.test(t) && !out.includes('spf')) out.push('spf');
    return out;
  }
  // Las instrucciones tal como vienen en el envase, o ''
  function modoDe(txt) {
    const t = (txt || '').replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' '), fin = /\b(?:ingredient\w*|ingr[eé]dients?|inci|advertencias?|precauci[oó]n\w*|warnings?|caution|fabricado|distribuid\w*|made in|lote|conservar)\b/i;
    let m = t.match(/(?:modo de (?:empleo|uso|utiliza\S+)|instrucciones(?: de uso)?|c[oó]mo (?:se usa|usar(?:lo)?)|how to use|directions(?: for use| of use)?|mode d'emploi|conseils? d'utilisation|anwendung)\s*[:.\-]?\s*(.{12,})/i), r = m ? m[1].split(fin)[0] : '';
    if (r.length < 12) { m = t.match(/(?:^|[.:!] ?|\s)((?:apl[ií]ca(?:r|lo|te)?|aplique|apply|appliquer|masajea(?:r)?|extiende|extender|utilizar|massage)\b.{12,})/i); r = m ? m[1].split(fin)[0].split(/(?<=\.) /).slice(0, 3).join(' ') : ''; }
    r = r.trim().slice(0, 420); const p = r.lastIndexOf('.'); if (r.length > 400 && p > 80) r = r.slice(0, p + 1);
    return r.length < 12 ? '' : r[0].toUpperCase() + r.slice(1);
  }
  const TIPO_PAL = [
    ['desmaquillante', /desmaquill|makeup remover|cleansing (oil|balm)|aceite limpiador|balsamo limpiador|micelar|micellar/],
    ['mascarilla', /mascarilla|\bmask\b|peeling solution|peeling facial/],
    ['limpiador', /limpiador|limpiadora|cleanser|cleansing|gel (purificante|moussant)|espuma limpi|syndet|face wash|jabon/],
    ['contorno', /contorno|eye (cream|serum|contour)|\beyes?\b|\bojos y\b|yeux/],
    ['spf', /\b(spf|fps) ?\d\d|protector solar|sunscreen|fotoprotector|sun ?fluid/],
    ['tonico', /tonico|toner|toning|esencia|essence|liquid exfoliant/],
    ['serum', /serum|ampoll|ampoule|concentrate|concentrado|booster|suspension|solution/],
    ['aceite', /aceite facial|face oil|seed oil/],
    ['tratamiento', /tratamiento|treatment|anti-?imperfecciones|corrector|adapaleno|peroxido de benzoilo/],
    ['hidratante', /crema|cream|hidratante|moisturi|locion|lotion|\bgel\b|balsamo|emulsion/]
  ];
  function leer(txt) {
    const t = norm(txt), r = { activos: activosDe(txt), uso: {} }; let m;
    // El reclamo del envase manda sobre las instrucciones: se mira primero el principio del texto
    const cab = t.split(/ingredient|\binci\b|modo de (empleo|uso)|directions|how to use|composicion/)[0];
    const quitaOjos = x => x.replace(/(evit|avoid|contact|contacto)[^.\n]{0,40}(ojos|eyes?|yeux)/g, ' ');
    r.tipo = (TIPO_PAL.find(([, re]) => re.test(quitaOjos(cab))) || TIPO_PAL.find(([, re]) => re.test(quitaOjos(t))) || [''])[0];
    if (m = t.match(/(?:^|[^\d.,])(3|6|9|12|18|24|30|36) ?(?:m\b|meses|months)/)) r.pao = +m[1];
    if (m = t.match(/(\d{1,4}(?:[.,]\d)?) ?(?:ml|g|gr)\b(?! ?\/)/)) { const v = +m[1].replace(',', '.'); if (v >= 4 && v <= 1500) r.ml = v; }
    if (m = t.match(/\b(?:spf|fps) ?(\d\d)/)) r.spf = +m[1];
    if (m = t.match(/(?:exp|cad|caduc\w*|best before|consumir\w* antes\w*(?: de\w*)?(?: fin\w*)?)[ .:]*(?:(\d\d)[\/.\- ])?(\d\d)[\/.\- ](20\d\d|\d\d)\b/)) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3], mo = +m[2]; if (mo > 0 && mo < 13) r.cad = m[1] && +m[1] > 0 && +m[1] < 32 ? y + '-' + m[2] + '-' + m[1] : iso(new Date(y, mo, 0)); }
    if (/manana y (por la |la )?noche|dia y (de )?noche|noche y (por la )?manana|morning and (night|evening)|(twice|two times) (a day|daily)|(dos|2) veces al dia|am ?(and|&|\/|y) ?pm/.test(t)) r.uso.momento = 'ambos';
    else {
      const pm = /(por la|cada|solo (de|por la)|de|una) noche|antes de (dormir|acostar)|at night|evening|nightly|night (cream|serum)|overnight|nocturn/.test(t), am = /por (la|las) mananas?|cada manana|in the morning|every morning|(crema|serum|cuidado) de dia|day cream/.test(t);
      if (pm !== am) r.uso.momento = pm ? 'pm' : 'am'; else if (pm && am) r.uso.momento = 'ambos';
    }
    const N = { una: 1, un: 1, once: 1, dos: 2, twice: 2, tres: 3, cuatro: 4 }, num = x => +x || N[x] || 0;
    if (m = t.match(/(\d|una|dos|tres)(?: ?(?:-|a|o|y|to|or) ?(\d|dos|tres|cuatro))? (?:veces|vez|times|x)? ?(?:por|a la|al|per|a) (?:semana|week)/)) r.uso.veces = Math.min(7, num(m[2]) || num(m[1]));
    else if (m = t.match(/(once|twice) (?:a|per) week|(once|twice) weekly/)) r.uso.veces = num(m[1] || m[2]);
    else if (/noches alternas|dias alternos|cada dos (noches|dias)|every (other|second) (night|day)|alternate nights/.test(t)) r.uso.veces = 4;
    r.marca = C.marcas.find(b => deMarca(t, b)) || '';
    r.inci = lista(txt).slice(0, 80); r.modo = modoDe(txt);
    return r;
  }
  // Busca el producto en el catálogo por marca y palabras del nombre
  const vacias = new Set(['de', 'con', 'the', 'and', 'para', 'del', 'la', 'el', 'en', 'y', 'ml', 'piel', 'facial']);
  const pal = s => norm(s).split(/[^a-z0-9+%]+/).filter(w => w && !vacias.has(w));
  const suelta = s => s.replace(/([a-z]{4,}\+?)(\d{2,})(?![a-z\d])/gi, '$1 $2').replace(/\+(?=[a-z]{4,})/gi, '+ '); // «RETINAL2000», «NAD+SERUM»: el lector a veces pega las palabras
  const deMarca = (t, m) => { const j = x => norm(x).replace(/[-\s]+/g, ' '); return hay(j(t), j(m)) || / seoul$/i.test(m) && hay(j(t), j(m).slice(0, -6)); }; // el «Seoul» del logotipo suele ir en letra diminuta
  // Marcas que son palabras corrientes: en un envase cualquiera saldrían por casualidad. Se buscan a mano o por el código
  const corrientes = /^(simple|fresh|origins|native|plum|dove|essential|organic|natural|nature|natura|collagen|skin ?care|skin|derma|dermal|bio|pure|comfort|face|joy|prep|action|attitude|bubble|philosophy|hema|and|the|.{1,2})$/;
  function casar(txt, cat, ean = '') {
    const cod = ean.replace(/^0+(?=\d{12})/, ''), directo = cod && cat.find(p => p.e?.includes(cod)); if (directo) return directo;
    const sol = s => norm(s).replace(/\b(?:spf|fps|lsf|ip) ?(\d+)\+*/g, ' spf$1 '), t = norm(txt), tw = new Set(pal(sol(suelta(txt)))), lw = [...tw], hayMarca = {}; let best = null;
    for (const p of cat) {
      if (!(hayMarca[p.m] ??= deMarca(t, p.m) && !(p.solo && corrientes.test(norm(p.m))))) continue;
      const todas = [...new Set(pal(sol(p.n)))], w = todas.filter(x => !/^spf\d/.test(x)), si = w.filter(x => tw.has(x) || x.length > 5 && lw.some(y => y[0] === x[0] && lev(x, y, 1) <= 1)).length, n = si / w.length;
      // La biblioteca es muy grande y tiene nombres cortos: ahí se exige más parecido
      if (n < (p.solo ? w.length < 4 ? 1 : .8 : .7) || p.solo && w.length < 2) continue;
      const s = si - (w.length - si) * 1.5 + (todas.some(x => /^spf\d/.test(x) && tw.has(x)) ? .5 : 0); // el SPF desempata, pero no hace falta que se lea
      if (!best || s > best.s) best = { p, s };
    }
    return best?.p || null;
  }
  // Cuando no está claro: los productos que más se parecen a lo leído. Pesan más las palabras raras («Atoderm») que las corrientes («crema»)
  let indice = null;
  function candidatos(txt, cat, max = 4) {
    if (indice?.cat !== cat) {
      const de = new Map(), fichas = cat.map(p => { const w = [...new Set(pal(p.m + ' ' + p.n))].filter(x => x.length > 1); w.forEach(x => de.set(x, (de.get(x) || 0) + 1)); return w; }), letra = {};
      for (const x of de.keys()) (letra[x[0]] ||= []).push(x);
      indice = { cat, fichas, letra, peso: x => Math.log(cat.length / de.get(x)), hay: x => de.has(x) };
    }
    const { fichas, letra, peso, hay: esta } = indice, si = new Set();
    for (const x of new Set(pal(suelta(txt)))) { if (esta(x)) si.add(x); else if (x.length > 4) for (const v of letra[x[0]] || []) if (v.length > 4 && lev(x, v, x.length > 8 ? 2 : 1) <= (x.length > 8 ? 2 : 1)) si.add(v); }
    const out = []; fichas.forEach((w, i) => { let a = 0, t = 0, n = 0; const mar = new Set(pal(cat[i].m)); for (const x of w) { const k = peso(x); t += mar.has(x) && !si.has(x) ? k * .35 : k; /* el logotipo es lo que peor se lee: que falte la marca resta poco */ if (si.has(x)) { a += k; n++; } } if (n > 1 && a / t > .45 || n === 1 && a / t > .7 && a > 6) out.push([cat[i], a * (a / t) ** 2]); });
    const mejor = Math.max(0, ...out.map(x => x[1])); return out.filter(x => x[1] > 4.5 && x[1] > mejor * .4).sort((a, b) => b[1] - a[1] || (a[0].solo || 0) - (b[0].solo || 0)).slice(0, max).map(x => x[0]);
  }
  const junta = s => norm(s).replace(/[^a-z0-9]+/g, '');
  function buscar(q, cat, max = 30) { // primero lo que empieza por lo escrito y lo del catálogo
    const w = pal(q), j = junta(q); if (!w.length) return [];
    const out = []; for (const p of cat) { const h = p.h ||= norm(p.m + ' ' + p.n + ' ' + TIPOS[p.t].n) + ' ' + junta(p.m); if (w.every(x => h.includes(x)) || j.length > 5 && junta(p.m + p.n).includes(j)) out.push([p, (junta(p.m).startsWith(junta(w[0])) ? 2 : 0) + (p.solo ? 0 : 1)]); }
    return out.sort((a, b) => b[1] - a[1]).slice(0, max).map(x => x[0]);
  }
  // biblioteca.json: { marcas: { marca: [[nombre, tipo, activos, ml, códigos]] } }. Solo sirve para reconocer y buscar: no se recomienda
  const abre = j => Object.entries(j?.marcas || {}).flatMap(([m, l]) => l.map(([n, t, a, ml, e]) => ({ id: 'b-' + junta(m) + '-' + junta(n), m, n, t, a: a ? a.split(' ') : [], ml: ml || 0, e: e ? e.split(' ') : [], solo: 1 }))).filter(p => TIPOS[p.t] && p.a.every(k => ACT[k]));

  // ---------- Lo aprendido de las reacciones ----------
  // avisos: [{ pid, fecha, tipo: 'reaccion' | 'sinefecto', fuerza, sintomas, activos, inci }]
  function aprende(avisos, prods = []) {
    const tol = {}, evitar = {}, ing = {}, nada = {};
    const vistos = new Set(); // un mismo producto cuenta una vez como sospechoso
    for (const a of avisos) {
      const fuertes = (a.activos || []).filter(k => ACT[k] && !ACT[k].extra).sort((x, y) => ACT[y].irr - ACT[x].irr);
      if (a.tipo === 'sinefecto') { for (const k of fuertes) if (a.maduro) nada[k] = (nada[k] || 0) + 1; continue; }
      const culpable = fuertes[0] && ACT[fuertes[0]].irr > 0 ? fuertes[0] : null, peso = { leve: 1, media: 2, fuerte: 3 }[a.fuerza] || 1;
      if (culpable && !a.sintomas?.includes('hinchazon')) { tol[culpable] = (tol[culpable] || 0) + peso; if (tol[culpable] >= 4) evitar[culpable] = true; }
      if (peso > 1) for (const k of a.activos || []) if (ACT[k]?.extra) { const c = '_' + k + a.pid; if (!vistos.has(c)) { vistos.add(c); tol[k] = (tol[k] || 0) + 1; if (tol[k] >= 2) evitar[k] = true; } }
      if (!vistos.has(a.pid)) { vistos.add(a.pid); for (const i of new Set((a.inci || []).map(norm))) ing[i] = (ing[i] || 0) + 1; }
    }
    // Ingredientes que se repiten en lo que sienta mal y no están en nada que siente bien
    const malos = new Set(avisos.filter(a => a.tipo === 'reaccion').map(a => a.pid)), buenos = new Set(prods.filter(p => !malos.has(p.id) && p.desde && p.estado !== 'retirado').flatMap(p => (p.inci || []).map(norm)));
    const sospechosos = Object.entries(ing).filter(([i, n]) => n > 1 && !buenos.has(i) && !/^(aqua|water|glycerin|glicerina)/.test(i)).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 8);
    return { tol, evitar, nada, sospechosos };
  }

  // ---------- Reglas de cada producto ----------
  const acts = p => (p.activos || []).filter(k => ACT[k] && !ACT[k].extra);
  const aclara = p => !!TIPOS[p.tipo]?.aclara;
  const zona = p => p.tipo === 'contorno' ? 'ojos' : 'cara';
  const embarazo = u => (u.situaciones || []).some(s => s === 'embarazo' || s === 'lactancia');
  const fuerte = p => p.tipo === 'mascarilla' || !aclara(p) && zona(p) === 'cara' && acts(p).some(k => ACT[k].irr > 1);
  const choque = (a, b) => {
    if (a.id === b.id || aclara(a) && a.tipo !== 'mascarilla' || aclara(b) && b.tipo !== 'mascarilla' || zona(a) !== zona(b)) return null;
    for (const [x, y, por] of C.choques) if (acts(a).includes(x) && acts(b).includes(y) || acts(a).includes(y) && acts(b).includes(x)) return por;
    return null;
  };
  // ctx: { u: perfil, ap: lo aprendido, freno: 0-2, fecha }
  function reglas(p, ctx) {
    const T = TIPOS[p.tipo], A = acts(p), porque = []; let am = !!T.am, pm = !!T.pm, max = T.max || 7;
    if (!aclara(p)) for (const k of A) {
      const a = ACT[k];
      if (a.m === 'pm' && am) { am = false; pm = true; porque.push(a.n + ': solo de noche.'); }
      if (a.m === 'am' && pm && !A.some(x => ACT[x].m === 'pm') && p.tipo !== 'hidratante') { pm = false; am = true; porque.push(a.n + ': rinde más por la mañana, debajo del protector solar.'); }
      if (a.max) max = Math.min(max, a.max);
    }
    if (p.tipo === 'hidratante' && A.includes('spf')) { am = true; pm = false; }
    const m = p.uso?.momento, dice = p.uso?.mano ? 'Lo has elegido tú.' : 'Lo indica el envase.';
    if (m) { am = m !== 'pm'; pm = m !== 'am'; if (!p.uso.mano) { if (A.includes('retinoide') && !aclara(p)) { am = false; pm = true; } if (p.tipo === 'spf') { am = true; pm = false; } } porque.push((am && pm ? 'Mañana y noche. ' : am ? 'De día. ' : 'De noche. ') + dice); }
    if (p.uso?.veces) { max = p.uso.mano ? p.uso.veces : Math.min(max, p.uso.veces); porque.push(max + (max === 1 ? ' vez' : ' veces') + ' por semana como máximo. ' + dice); }
    const duro = fuerte(p) || zona(p) === 'ojos' && A.includes('retinoide');
    if (duro && !(p.uso?.mano && p.uso.veces)) {
      const s = ctx.u.sensible, tope = max;
      if (s === 'algo') max = Math.min(max, 3); if (s === 'mucho') max = Math.min(max, 2);
      if ((ctx.u.situaciones || []).some(x => x === 'rosacea' || x === 'dermatitis')) max = Math.min(max, 2);
      // Empezar poco a poco: 2 noches las dos primeras semanas, 3 hasta la cuarta, 4 hasta la octava
      const sem = (p.desde ? Math.max(0, Math.floor(diff(p.desde, ctx.fecha) / 7)) : 0) + (ctx.u.experiencia === 'mucho' ? 2 : 0), rampa = sem < 2 ? 2 : sem < 4 ? 3 : sem < 8 ? 4 : 7;
      if (rampa < max && p.tipo !== 'mascarilla') { max = rampa; porque.push('Tu piel se está acostumbrando: subirá poco a poco.'); }
      if (max < tope && s !== 'no' && max < 4) porque.push('Con piel sensible, menos noches.');
    }
    const baja = Math.max(0, ...A.map(k => ctx.ap?.tol[k] || 0)) + (duro ? ctx.freno || 0 : 0) + (p.baja || 0);
    if (baja && (duro || p.baja)) { max = Math.max(1, max - baja); porque.push('He bajado la frecuencia por lo que me has contado de tu piel.'); }
    return { am, pm, max, duro, porque };
  }
  // Motivo por el que un producto no entra en la rutina, o ''
  function fuera(p, ctx) {
    if (p.estado === 'retirado') return 'Retirado.';
    if (p.pausa && p.pausa > ctx.fecha) return 'En pausa hasta el ' + +p.pausa.slice(8) + '/' + +p.pausa.slice(5, 7) + '.';
    if (embarazo(ctx.u) && acts(p).some(k => ACT[k].emb === 'no')) return 'No se recomienda en embarazo ni lactancia.';
    if (acts(p).includes('hidroquinona')) return 'Solo con pauta médica.';
    const cad = vence(p).fecha; if (cad && cad < ctx.fecha) return 'Caducado.';
    return '';
  }

  // ---------- La semana ----------
  // Reparte los días con la mayor separación posible
  function dias(n, libre, usados, extra = []) {
    const out = [...usados], d = (a, b) => { const x = Math.abs(a - b); return Math.min(x, 7 - x); }, nuevos = [];
    while (nuevos.length < n) {
      const c = [0, 1, 2, 3, 4, 5, 6].filter(x => libre(x) && !out.includes(x)); if (!c.length) break;
      const v = x => (out.length ? Math.min(...out.map(y => d(x, y))) : 3) * 10 + (extra.length ? Math.min(...extra.map(y => d(x, y))) : 0);
      const b = c.reduce((a, x) => v(x) > v(a) ? x : a); out.push(b); nuevos.push(b);
    }
    return nuevos;
  }
  const peso = (p, u) => { const zonaOk = o => !OBJ[o].zona || p.tipo === 'contorno'; return (u.objetivos || []).reduce((s, o, i) => { if (!OBJ[o] || !zonaOk(o)) return s; const j = OBJ[o].act.findIndex(k => acts(p).includes(k)); return j < 0 ? s : s + (1 - i * .15) * (1 - j * .1); }, 0); };
  function semana(prods, u, ap, freno, fecha) {
    const lun = lunes(fecha), ctx = { u, ap, freno, fecha }, S = [...Array(7)].map(() => ({ am: [], pm: [] })), por = {}, quien = {}, R = {};
    // Tras una reacción descansa todo lo intenso, no solo el producto que la provocó
    const calma = prods.map(p => p.pausa || '').filter(x => x > fecha).sort().at(-1);
    const ps = prods.filter(p => { quien[p.id] = p; const f = TIPOS[p.tipo] ? fuera(p, ctx) || (calma && fuerte(p) ? 'Descansa hasta el ' + +calma.slice(8) + '/' + +calma.slice(5, 7) + ': tu piel se está recuperando de una reacción.' : '') : 'Falta decir qué tipo de producto es.'; if (f) por[p.id] = f; return !f; });
    for (const p of ps) R[p.id] = reglas(p, ctx);
    const cabe = (p, d, m) => !S[d][m].some(id => choque(p, quien[id])), pon = (p, d, m) => S[d][m].push(p.id);
    const orden = (a, b) => peso(b, u) - peso(a, u) || (b.abierto ? 1 : 0) - (a.abierto ? 1 : 0) || (a.id < b.id ? -1 : 1);
    // 1. Lo intenso: como mucho uno por noche y con noches de descanso
    let duros = ps.filter(p => fuerte(p)).sort(orden); const ret = duros.filter(p => acts(p).includes('retinoide'));
    for (const p of ret.slice(1)) { por[p.id] = 'Con un retinoide es suficiente: ya usas ' + (nombre(ret[0])) + '.'; duros = duros.filter(x => x !== p); }
    const tope = { no: 6, algo: 4, mucho: 2 }[u.sensible] || 5, noches = {}, ocupadas = new Set();
    const momento = p => { const r = R[p.id]; return !r.pm ? 'am' : r.am && acts(p).includes('bpo') && ret.length ? 'am' : 'pm'; };
    for (let ronda = 0, sigue = true; sigue && ronda < 7; ronda++) {
      sigue = false;
      for (const p of duros) {
        const mias = noches[p.id] ||= [], m = momento(p); if (mias.length >= R[p.id].max || ocupadas.size >= tope) continue;
        // En cada noche, un solo producto intenso
        const l = dias(1, d => !S[d][m].some(id => fuerte(quien[id])) && cabe(p, d, m), mias, [...ocupadas]);
        if (l.length) { mias.push(l[0]); ocupadas.add(l[0]); pon(p, l[0], m); sigue = true; }
      }
    }
    for (const p of duros) if (!noches[p.id].length) por[p.id] = 'No queda una noche libre sin irritar la piel. Termina antes otro tratamiento.';
    // 2. Un producto por función y momento: limpiador, contorno, hidratante…
    for (const t of Object.keys(TIPOS).filter(t => TIPOS[t].unico)) {
      const l = ps.filter(p => p.tipo === t && !fuerte(p)).sort((a, b) => {
        const va = vence(a).fecha || '9', vb = vence(b).fecha || '9'; return (b.abierto ? 1 : 0) - (a.abierto ? 1 : 0) || peso(b, u) - peso(a, u) || (va < vb ? -1 : va > vb ? 1 : a.id < b.id ? -1 : 1);
      });
      if (t === 'desmaquillante') { if (l[0]) for (let d = 0; d < 7; d++) pon(l[0], d, 'pm'); l.slice(1).forEach(p => por[p.id] = 'De reserva: gasta antes ' + nombre(l[0]) + '.'); continue; }
      const soloAm = l.filter(p => R[p.id].am && !R[p.id].pm), soloPm = l.filter(p => R[p.id].pm && !R[p.id].am), dos = l.filter(p => R[p.id].am && R[p.id].pm);
      const am = soloAm[0] || dos[0], pm = soloPm[0] || dos.find(p => p !== am) || dos[0], usados = new Set();
      // Si un retinal de ojos no toca todas las noches, el otro contorno cubre las demás
      for (const [p, m] of [[am, 'am'], [pm, 'pm']]) if (p) {
        usados.add(p); const n = R[p.id].max, mios = n < 7 ? dias(n, () => true, []) : [0, 1, 2, 3, 4, 5, 6]; mios.forEach(d => cabe(p, d, m) && pon(p, d, m));
        const otro = mios.length < 7 && l.find(x => x !== p && R[x.id][m] && R[x.id].max === 7); if (otro) { usados.add(otro); for (let d = 0; d < 7; d++) if (!mios.includes(d) && cabe(otro, d, m)) pon(otro, d, m); }
      }
      l.filter(p => !usados.has(p)).forEach(p => por[p.id] = 'De reserva: gasta antes ' + nombre(am || pm) + '.');
    }
    // 3. Sérums, tónicos y tratamientos suaves: se reparten sin pasarse del cupo
    const libres = ps.filter(p => !TIPOS[p.tipo].unico && !fuerte(p)).sort(orden), cupo = C.cupo[u.estilo] || 2, veces = {};
    const cuantos = (d, m) => S[d][m].filter(id => !TIPOS[quien[id].tipo].unico).length;
    const suave = (p, d) => u.sensible !== 'mucho' || !S[d].pm.some(id => fuerte(quien[id])) || acts(p).every(k => !ACT[k].irr);
    const intenta = (p, d, m) => { if (!R[p.id][m] || S[d][m].includes(p.id) || cuantos(d, m) >= cupo || !cabe(p, d, m) || m === 'pm' && !suave(p, d)) return false; pon(p, d, m); veces[p.id] = (veces[p.id] || 0) + 1; return true; };
    for (const p of libres.filter(p => R[p.id].max < 7)) { const m = R[p.id].pm ? 'pm' : 'am'; for (const d of dias(R[p.id].max, d => cuantos(d, m) < cupo && cabe(p, d, m) && suave(p, d), [])) intenta(p, d, m); }
    const diarios = libres.filter(p => R[p.id].max === 7);
    for (let d = 0; d < 7; d++) for (const vuelta of [0, 1]) { // primero que cada uno entre una vez al día; después, el segundo momento
      const cola = [...diarios].sort((a, b) => (veces[a.id] || 0) - (veces[b.id] || 0) - (peso(a, u) - peso(b, u)) * 2 || diarios.indexOf(a) - diarios.indexOf(b));
      for (const p of cola) { if (vuelta && !(R[p.id].am && R[p.id].pm)) continue; const ya = S[d].am.includes(p.id) ? 'am' : S[d].pm.includes(p.id) ? 'pm' : ''; if (!vuelta) { if (!ya) intenta(p, d, 'am') || intenta(p, d, 'pm'); } else intenta(p, d, ya === 'am' ? 'pm' : 'am'); }
    }
    for (const p of libres) if (!veces[p.id]) por[p.id] = 'No cabe sin alargar demasiado la rutina. Elige una rutina más completa o termina antes otro.';
    for (const d of S) for (const m of ['am', 'pm']) d[m].sort((a, b) => TIPOS[quien[a].tipo].o - TIPOS[quien[b].tipo].o || (fuerte(quien[b]) ? 1 : 0) - (fuerte(quien[a]) ? 1 : 0));
    const usos = {}; for (const d of S) for (const m of ['am', 'pm']) for (const id of d[m]) usos[id] = (usos[id] || 0) + 1;
    return { lun, S, fuera: por, reglas: R, usos };
  }
  const nombre = p => p.nombre || TIPOS[p.tipo]?.n || 'este producto';

  // ---------- Caducidad y reposición ----------
  // Fecha límite por el envase: lo que llegue antes entre los meses desde que se abrió y la fecha impresa
  function vence(p) {
    let f = '', por = ''; const pao = p.pao || Math.min(TIPOS[p.tipo]?.pao || 12, ...acts(p).map(k => ACT[k].pao || 99));
    if (p.abierto) { f = addM(p.abierto, pao); por = p.pao ? 'Dura ' + pao + ' meses abierto, según el envase.' : 'Dura unos ' + pao + ' meses abierto. Es una estimación: mira el dibujo del tarro abierto en el envase.'; }
    if (p.cad && (!f || p.cad < f)) { f = p.cad; por = 'Es la fecha impresa en el envase.'; }
    return { fecha: f, por, pao };
  }
  // usosSem: veces por semana según el calendario; hechos: usos marcados desde p.nivel.fecha (o desde que se abrió)
  function reponer(p, usosSem, hechos, hoy) {
    const v = vence(p), T = TIPOS[p.tipo] || {}, r = { vence: v.fecha, venceDias: v.fecha ? diff(hoy, v.fecha) : null, por: v.por, pao: v.pao, queda: null, acaba: '', fecha: v.fecha, motivo: v.fecha ? 'caduca' : '' };
    if (p.ml && T.dosis && p.abierto) {
      const base = p.nivel || { frac: 1, fecha: p.abierto };
      // Lo usado antes de que la app lo supiera se estima con el ritmo actual
      const antes = p.alta && base.fecha < p.alta ? diff(base.fecha, p.alta) / 7 * usosSem : 0, resto = Math.max(0, p.ml * base.frac - (hechos + antes) * T.dosis);
      r.queda = Math.round(resto / p.ml * 100) / 100;
      if (usosSem) { r.acaba = add(hoy, Math.round(resto / T.dosis / usosSem * 7)); if (!r.fecha || r.acaba < r.fecha) { r.fecha = r.acaba; r.motivo = 'acaba'; } else { const sobra = resto - diff(hoy, v.fecha) / 7 * usosSem * T.dosis; r.sobra = Math.round(sobra / p.ml * 100); } }
    }
    r.dias = r.fecha ? diff(hoy, r.fecha) : null;
    return r;
  }

  // ---------- Análisis de lo que ya se usa ----------
  function analiza(prods, u, ap, sem, hoy) {
    const dichos = new Set(), items = prods.filter(p => p.estado !== 'retirado').map(p => {
      const A = acts(p), m = []; let v = 'bien', sube = (n, t) => { m.push(t); if (n === 'retirar' || v === 'bien') v = v === 'retirar' ? v : n; };
      const f = sem.fuera[p.id] || '';
      if (/embarazo|Caducado|médica/.test(f)) sube('retirar', f);
      if (embarazo(u) && A.some(k => ACT[k].emb === 'ojo')) sube('ajustar', 'Consulta su uso en embarazo o lactancia con tu médico o farmacia.');
      if (A.some(k => ap.evitar[k])) sube('retirar', 'Lleva algo que tu piel no ha tolerado.');
      const irrita = (p.activos || []).filter(k => ACT[k]?.extra); // perfume, alcohol, aceites esenciales
      if (irrita.length && (u.sensible === 'mucho' || (u.situaciones || []).some(s => s === 'rosacea' || s === 'dermatitis')) && !aclara(p)) sube(u.sensible === 'mucho' ? 'retirar' : 'ajustar', 'Lleva ' + irrita.map(k => ACT[k].n.toLowerCase()).join(' y ') + ', que puede irritar una piel sensible.');
      if (p.tipo === 'aceite' && (u.objetivos || []).includes('acne')) sube('ajustar', 'Un aceite facial puede empeorar los granitos. Vigila cómo responde tu piel.');
      if (p.spf && p.spf < 30) sube('ajustar', 'Un SPF ' + p.spf + ' se queda corto. Mejor 30 como mínimo, y 50 si tratas manchas.');
      if (/^(Con un|De reserva|No queda|No cabe)/.test(f)) sube('ajustar', f);
      for (const q of prods) if (sem.reglas[q.id] && !sem.fuera[q.id] && !f && v !== 'retirar' && !dichos.has(q.id + p.id)) { const c = choque(p, q); if (c) { dichos.add(p.id + q.id); m.push('Con ' + nombre(q) + ': ' + c[0].toLowerCase() + c.slice(1) + ' El calendario ya los separa.'); } }
      const ayuda = (u.objetivos || []).filter(o => peso(p, { objetivos: [o] }) > 0).map(o => OBJ[o].n.toLowerCase());
      if (v === 'bien') m.unshift(ayuda.length ? 'Te ayuda con: ' + ayuda.join(', ') + '.' : TIPOS[p.tipo]?.unico ? 'Cumple su función en la rutina.' : 'Es compatible, aunque no trabaja tus objetivos principales.');
      return { id: p.id, v, m };
    });
    const vale = prods.filter(p => items.find(i => i.id === p.id && i.v !== 'retirar')), falta = [];
    const tiene = t => vale.some(p => p.tipo === t || t === 'spf' && p.activos?.includes('spf') && (p.spf || 30) >= 30);
    if (!tiene('limpiador')) falta.push({ t: 'limpiador', n: 'Un limpiador suave', por: 'Es la base para que lo demás funcione.' });
    if (!tiene('hidratante')) falta.push({ t: 'hidratante', n: 'Una hidratante', por: 'Protege la barrera de la piel y ayuda a tolerar los tratamientos.' });
    if (!tiene('spf')) falta.push({ t: 'spf', n: 'Un protector solar de cara', por: 'Es lo que más previene arrugas y manchas, y es imprescindible con retinol o ácidos.' });
    for (const o of u.objetivos || []) {
      const util = OBJ[o].act.filter(k => k !== 'spf' && sirve(k, u, ap)); // el spf ya se pide aparte
      if (!util.length || vale.some(p => peso(p, { objetivos: [o] }) > 0 && acts(p).some(k => util.includes(k)))) continue;
      const ya = falta.find(f => f.a === util[0] && !f.ojos === !OBJ[o].zona);
      if (ya) { ya.por = ya.por.replace(/\.$/, '') + ' y ' + OBJ[o].n.toLowerCase() + '.'; ya.o.push(o); } else falta.push({ a: util[0], o: [o], ojos: !!OBJ[o].zona, n: ACT[util[0]].n + (OBJ[o].zona ? ' para el contorno' : ''), por: 'Para trabajar ' + OBJ[o].n.toLowerCase() + '.' });
    }
    return { items, falta };
  }
  const sirve = (k, u, ap) => !ap.evitar[k] && !(embarazo(u) && ACT[k].emb) && !((u.sensible === 'mucho') && ACT[k].irr > 2) && !((ap.nada[k] || 0) > 1);

  // ---------- Recomendaciones ----------
  // gustos: { id: 'si' | 'no' }, topes: { eur, activos: { k: n } }
  function recomienda(cat, prods, u, ap, gustos = {}, topes = {}) {
    const tengo = new Set(prods.filter(p => p.estado !== 'retirado').map(p => p.cat).filter(Boolean)), mis = prods.filter(p => p.estado !== 'retirado'), out = [];
    const malos = new Set(prods.filter(p => p.estado === 'retirado').map(p => p.cat));
    for (const c of cat) {
      if (tengo.has(c.id) || malos.has(c.id) || gustos[c.id] === 'no') continue;
      const p = { id: '@' + c.id, tipo: c.t, activos: c.a, nombre: c.n }, A = acts(p);
      if (A.some(k => k !== 'spf' && (ap.evitar[k] || embarazo(u) && ACT[k].emb && !aclara(p)))) continue;
      if (c.a.includes('perfume') && (u.sensible === 'mucho' || ap.evitar.perfume)) continue;
      if (c.p?.length && u.piel && !c.p.includes(u.piel)) continue;
      if (u.sensible === 'mucho' && !aclara(p) && A.some(k => ACT[k].irr > 2)) continue;
      const obj = (u.objetivos || []).filter(o => (c.o || []).includes(o)); let s = obj.reduce((x, o) => x + 2 - u.objetivos.indexOf(o) * .25, 0) + peso(p, u) * .5;
      const base = ['limpiador', 'hidratante', 'spf'].includes(c.t), hueco = !mis.some(q => q.tipo === c.t || c.t === 'spf' && q.activos?.includes('spf'));
      if (base) { if (!hueco) s -= 2; else s += 4; } else if (!obj.length) continue;
      const nuevos = A.filter(k => k !== 'spf' && !mis.some(q => acts(q).includes(k))); if (!base && !nuevos.length) s -= 1.5; if (A.includes('retinoide') && mis.some(q => acts(q).includes('retinoide') && zona(q) === zona(p))) s -= 3;
      if (topes.eur && c.eur > topes.eur) s -= 2;
      s -= A.reduce((x, k) => x + (topes.activos?.[k] || 0) * .7 + (ap.nada[k] || 0) + (ap.tol[k] || 0) * .4, 0);
      if (A.includes('retinoide') && u.edad === 'a' && !obj.includes('acne')) s -= 1.5; // tan pronto no hace falta
      if (A.includes('retinoide') && 'cde'.includes(u.edad || '-') && obj.some(o => o === 'arrugas' || o === 'firmeza')) s += .4;
      if (gustos[c.id] === 'si') s += .1; if (s <= 0) continue;
      const juntos = mis.map(q => [q, choque(p, q)]).find(x => x[1]);
      out.push({ c, s, obj, hueco: base && hueco, choque: juntos && { con: nombre(juntos[0]), por: juntos[1] } });
    }
    return out.sort((a, b) => b.s - a.s || a.c.eur - b.c.eur);
  }

  // ---------- Seguimiento ----------
  // controles: [{ fecha, v: { objetivo: 0-4 }, irrita: 0-3 }] de más antiguo a más nuevo. 0 = no molesta, 4 = molesta mucho
  function progreso(controles, u, cumple, prods, hoy) {
    return (u.objetivos || []).map(o => {
      const l = controles.filter(c => Number.isFinite(c.v?.[o])).map(c => ({ f: c.fecha, v: c.v[o] })); if (l.length < 2) return { o, l, e: 'pronto', t: 'Con el próximo control podré comparar.' };
      const ini = l[0].v, ult = l.slice(-2).reduce((s, x) => s + x.v, 0) / Math.min(2, l.slice(-2).length), fin = l.length < 3 ? l.at(-1).v : ult, dif = ini - fin, sem = Math.round(diff(l[0].f, l.at(-1).f) / 7);
      const mio = prods.filter(p => p.estado !== 'retirado' && peso(p, { objetivos: [o] }) > 0), hace = Math.max(0, ...mio.map(p => p.desde ? diff(p.desde, hoy) / 7 : 0)), espera = mio.length ? Math.min(...mio.flatMap(p => acts(p).filter(k => OBJ[o].act.includes(k)).map(k => ACT[k].sem || 4))) : 0;
      if (dif >= .75) return { o, l, dif, e: 'mejor', t: `Vas mejor que al empezar${sem ? `, hace ${sem} ${sem === 1 ? 'semana' : 'semanas'}` : ''}. Sigue así.` };
      if (dif <= -.75) return { o, l, dif, e: 'peor', t: 'Te molesta más que al empezar. Mira si coincide con algún producto nuevo y cuéntamelo desde su ficha.' };
      if (!mio.length) return { o, l, dif, e: 'igual', t: 'Sigue igual, y no usas nada que lo trabaje. En Descubre tienes opciones.' };
      if (cumple !== null && cumple < .6) return { o, l, dif, e: 'igual', t: 'Sin cambios todavía. Marcas pocas rutinas: con más constancia sabremos si funciona.' };
      if (hace < espera) return { o, l, dif, e: 'igual', t: `Es pronto: lo que usas suele tardar unas ${espera} semanas y llevas ${Math.floor(hace)}.` };
      return { o, l, dif, e: 'cambio', t: 'Has dado tiempo suficiente y no mejora. Es buen momento para probar otro activo.' };
    });
  }
  const proximo = (ult, cada) => !ult ? '' : cada === 'mes' ? addM(ult, 1) : add(ult, 7);
  // El freno sube cuando la piel se queja y se suelta cuando lleva dos controles tranquila
  const freno = cs => { let f = 0, bien = 0; for (const c of cs) { if (c.irrita >= 2) { f = Math.min(2, f + 1); bien = 0; } else if (++bien >= 2) { f = Math.max(0, f - 1); bien = 0; } } return f; };

  // ---------- Calendario del iPhone ----------
  function ics(S, prods, horas, hoy, semanas = 8) {
    const q = Object.fromEntries(prods.map(p => [p.id, p])), e = s => String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n'), D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], out = [];
    const dobla = l => { const b = []; let x = '', n = 0; for (const c of l) { const w = new TextEncoder().encode(c).length; if (n + w > 73) { b.push(x); x = ' '; n = 1; } x += c; n += w; } return [...b, x].join('\r\n'); };
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), fin = add(hoy, semanas * 7 - 1).replace(/-/g, '');
    for (let i = 0; i < 7; i++) { const f = add(hoy, i), d = dow(f); for (const m of ['am', 'pm']) { const l = S[d][m]; if (!l.length) continue;
      const h = horas[m].replace(':', '') + '00', [hh, mm] = horas[m].split(':').map(Number), t = Math.min(hh * 60 + mm + 15, 1439), duro = l.map(x => q[x]).find(fuerte);
      out.push('BEGIN:VEVENT', `UID:skinster-${d}-${m}@skinster`, 'DTSTAMP:' + stamp, `DTSTART:${f.replace(/-/g, '')}T${h}`, `DTEND:${f.replace(/-/g, '')}T${p2(t / 60 | 0)}${p2(t % 60)}00`, `RRULE:FREQ=WEEKLY;BYDAY=${D[d]};UNTIL=${fin}T235959`, 'SUMMARY:' + e((m === 'am' ? 'Rutina de día' : 'Rutina de noche') + (duro ? ': toca ' + nombre(duro) : '')), 'DESCRIPTION:' + e(l.map((x, n) => (n + 1) + '. ' + nombre(q[x])).join('\n')), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Skinster', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'); } }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Skinster//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Skinster', ...out, 'END:VCALENDAR'].map(dobla).join('\r\n') + '\r\n';
  }
  return { iso, day, add, addM, diff, dow, lunes, norm, hay, leer, casar, candidatos, buscar, abre, aprende, acts, fuerte, choque, reglas, semana, vence, reponer, analiza, recomienda, peso, progreso, proximo, freno, ics, nombre, embarazo };
})();
if (typeof module !== 'undefined') module.exports = L;
