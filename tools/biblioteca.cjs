// Genera public/biblioteca.json: los productos de cara que la app sabe reconocer, además del catálogo de recomendaciones.
// Uso: node tools/biblioteca.cjs en.openbeautyfacts.org.products.csv.gz
// La descarga oficial está enlazada en https://world.openbeautyfacts.org/data (licencia ODbL).
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), rl = require('node:readline');
const APP = require('../public/config.js'), L = require('../public/logic.js'), aqui = f => path.join(__dirname, f), pub = f => path.join(__dirname, '../public', f);
const norm = L.norm, limpia = s => (s || '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/[\u0000-\u001f"<>\\]+/g, ' ').replace(/\s+/g, ' ').trim();

// Lo que no es cuidado de la cara
const NO = /delineador|sombras? de ojos|\\btint|getont|teintee?\\b|true match|glotion|dry eyes|dissolvant|do dzieci|\\bbb (cream|creme)|post solar|leave-?in|elvive|elseve|stift|perfilador|sombras|definer|\\bliner|caseina|protein|rucken|amla|dudak|\\bsac\\b|huhneraug|disques|discos|brosse|sunless|gradual tan|tan lotion|tanning|febreze|condicionador|sabun|kopfhaut|locken|spitzen|curl|frizz|\\bpets?\\b|\\bdog\\b|chien|dudak|pedicur|manicur|ellenbogen|tatto|mousse a raser|gel fijador|eyebrow|kajal|lidschatten|wimpern|augenbrauen|paleta|pomade|waxing|parfumee? corps|lait corps|kolonya|tablett|toilet|wc\\b|cleaner|limpiador (multi|de? (bano|cocina|suelo))|vitrocer|nettoyant (multi|vitre|menag|lunette)|lunettes|brillen|glass|kitchen|fraise orale|shampoo|champu|shampoing|conditioner|acondicionador|apres[- ]shamp|hair|cheveu|capilar|cabell|pelo\b|\bhaar|kapell|\bcapell|deodor|desodor|deospray|\bdeo\b|antitransp|anti-?persp|toothp|dentifri|zahn|tandpast|dental|mouthw|enjuague|bain de bouche|mundsp|oral|perfume|parfum d|eau de|cologne|colonia|after ?shave|afeit|rasier|rasage|shav(e|ing)|barb[ae]|beard|\bbart|scheer|epila|depil|enthaar|wax|douche|dusch|shower|bath|\bbain|badzusatz|schaumbad|bano|bagno|doccia|\bgel de ducha|savon|seife|jabon|\bsoap\b|sapone|zeep|body|corps|korper|cuerpo|corporal|corpo\b|lichaam|hand|\bmain|\bmanos?\b|\bmani\b|maos|foot|feet|fuss|fuß|\bpied|\bpies\b|talon|voet|\bpiedi|nail|nagel|ongle|unas\b|\bunghie|\blip|lippen|levre|labial|labio|labbra|lapte de corp|mascara\b|make-?up(?! ?(remov|entf|rem))|maquillaje(?!.*(desma|limp))|fond de teint|foundation|concealer|anti-?cernes stick|blush|rouge|bronz|eyeliner|khol|kohl|eye ?shadow|fard|palette|powder|poudre|puder|polvo|highlighter|corrector de ojeras|correcteur|primer|brush|pinceau|esponja|sponge|cotton|coton\b|watte|hisopo|baby|bebe|\bkinder|enfant|nino|infantil|kids|intim|tampon|serviette|panal|couche|wipe|toallita|lingette|feuchttucher|doekje|\btuch|massage|masaje|self[- ]?tan|autobronc|autobronz|selbstbr|zelfbruin|after ?sun|apres[- ]soleil|aftersun|aliment|vitamin(s|as|e) (tabl|cap)|capsules? \d|tablet|comprim|gummies|lens(es)?\b|lentill|detergent|lessive|spulmittel|bougie|candle|vela\b|tattoo|tatu|sunglass|repelent|repellent|moustique|mosquito|vergeture|estrias|stretch mark|cellulit|minceur|anticelul|busto|\bbust\b|buste|decollete|coffret|calendrier|\bkit\b|\bset\b|calend|stick a levres|sourcil|brow|\bcils\b|lash|wimper|pestana|cheville|jambe|\blegs?\b|piernas|muscle|douleur|cuir chevelu|scalp|coiff|styling|laque|gel fixa|\bmousse coi|dry oil|huile seche|nasal|nez\b|ears?\b|oreille|sanitizer|hydroalco|desinfect|savonnette|gommage corps|karite pur|vaselin|petroleum|glicerina liquida|water bottle|\bbeurre|\bbutter\b|barrier spray|insect|\btea\b|coffee|chocol|\bthe\b vert/;
// Tipo por el nombre, en varios idiomas. El orden importa
const T = [
  ['desmaquillante', /demaquill|desmaquill|make-?up ?(remov|entf)|abschmink|struccan|micell?a|mizellen|cleansing (oil|balm|water|milk)|reinigungs(ol|milch)|huile (nettoyante|demaq)|aceite limpiador|balsamo limpiador|leche limpiadora|lait nettoyant|latte detergente|reinigingsmelk/],
  ['contorno', /contour (des )?yeux|contorno|\byeux\b|eye (cream|serum|gel|contour|balm|patch|care|treatment|concentrate|roll)|augen|\bojos\b|occhi|oog(creme|serum|gel)|eyes\b|olhos/],
  ['spf', /\b(spf|fps|ip|lsf|fp|indice) ?\d|sun ?(screen|block|cream|fluid|milk|lotion|stick|serum|gel)|solaire|solar\b|sonnen(creme|milch|schutz|spray|gel|fluid|lotion)|zonne|zonnebrand|protector solar|solare|solkrem|photoderm|anthelios|heliocare|fotoprotector|fotoprotetor/],
  ['mascarilla', /masque|\bmask|mascarilla|\bmaske|gesichtsmaske|maschera|masker|peeling|gommage|exfolia|esfoliante|scrub|\bpeel/],
  ['limpiador', /nettoyant|cleans|limpiador|limpieza|limpiadora|reinigung|waschgel|waschcreme|waschschaum|detergente viso|reiniging|face ?wash|facial wash|gel moussant|mousse nettoyante|purif\w+ gel|wash gel|syndet|espuma facial|gel purificante|schiuma|foam(ing)? (wash|clean)|\bwash\b|sebium gel|rensegel|ansiktsvask|rens\b/],
  ['tonico', /tonique|\btoner|tonico|gesichtswasser|tonic\b|lotion tonique|\bessence\b|esencia|agua de rosas|eau de rose|rose water|rosenwasser|rosewater|hydrolat|eau florale|eau thermale|agua termal|thermal (spring )?water|brume (visage|hydra)|face mist|facial spray|bruma/],
  ['serum', /serum|siero|ampoul|ampoll|ampull|booster|concentr|konzentrat|hyaluron\w* (filler )?(kur|shot)|suero|\bvitamin c \d|suspension|solution \d|retinol \d/],
  ['aceite', /huile (de )?(soin |visage|precieuse)|face oil|facial oil|gesichtsol|aceite facial|olio viso|gezichtsolie|rosehip|rosa mosqueta|\bargan\b|jojoba|squalane|bakuchiol oil/],
  ['tratamiento', /anti-?imperfection|imperfe[ck]|anti-?pickel|pickel|spot (treat|gel|cream)|acne|akne|blemish|anti-?spot|antimanchas|anti-?taches|dark spot|effaclar|benzoyl|azela|adapal|differin|patch(es)?\b/],
  ['hidratante', /creme|cream|crema|krem\b|moistur|hidratante|hydratant|feuchtigkeits|fluide?\b|emulsion|lotion|locion|tagespflege|nachtpflege|gesichtspflege|dagcreme|nachtcreme|gel[- ]?creme|soin (visage|de jour|de nuit|hydra)|\bbalsam|baume|\bbalm|aqua ?gel|day care|night care|anti-?age|anti-?wrinkle|anti-?falten|antiarrugas|anti-?rides|idratante|\bgel\b/]
];
const CARA = /facial|\bface\b|visage|gesicht|viso\b|rostro|\bcara\b|gezicht|ansikt|rosto|face-|facial-|en:face|gezichts|anti-?(age|rides|arrug|wrinkle|falten)|serum|contorno|\bday\b|\bnight\b|\bjour\b|\bnuit\b|\bdia\b|noche|notte|giorno|tag(es)?|nacht|spf|ip ?\d\d|lsf|toleran|sensi|imperf|acn|retinol|hyalu|micel|q10|vitamin c|niacin|ceramid|moistur|hydra|hidrat|feucht/;
const CAT_NO = /hair|shampoo|deodor|tooth|mouth|oral|perfume|cologne|toilette|nail|makeup|make-up|mascara|lipstick|lip-|body|hand-|foot|shower|bath|baby|shaving|after-?shave|wipes|soaps|food|beverage|medicine|intimate|razor|supplement|haar|mond|deo|parfum|lichaam|douche|hygiene-intime|dish|laundry/;
const CARA_CAT = /face|facial|visage|gezicht|dagcreme|nachtcreme|serum|cleansing-water|micellar|sun|zonnebrand|eyes?-c|toner|skincare|skin-care|moistur/;
function tipo(n, cats) {
  let t = (T.find(([, re]) => re.test(n)) || [''])[0];
  if (t === 'spf' && /tagespflege|tagescreme|day cream|creme de jour|crema de dia|dagcreme|moisturi[sz]er|hidratante|hydratant|anti-?(age|rides|arrug|wrinkle|falten)/.test(n) && !/sun|sonnen|solar|solaire/.test(n)) t = 'hidratante';
  if (['serum', 'aceite', 'tratamiento'].includes(t) && /\b(creme|cream|crema|moistur\w*|gelee|gel creme)\b/.test(n) && !/serum|suero|siero|ampou/.test(n)) t = 'hidratante';
  if (t === 'limpiador' && /toning|toner/.test(n)) t = 'tonico';
  return t;
}

const ALIAS = JSON.parse(fs.readFileSync(aqui('marcas.json'), 'utf8')); // clave sin signos -> nombre bonito; '' = fuera
const clave = s => norm(s).replace(/[^a-z0-9]+/g, '');
const bonitas = Object.fromEntries([...APP.marcas, ...JSON.parse(fs.readFileSync(pub('recomendaciones.json'), 'utf8')).productos.map(p => p.m), ...fs.readFileSync(aqui('propios.txt'), 'utf8').split('\n').filter(l => l[0] === '@').map(l => l.slice(1))].map(m => [clave(m), m]));
const CONOCIDAS = Object.entries(bonitas).filter(([k]) => k.length > 5).sort((a, b) => b[0].length - a[0].length);
const titulo = s => /[a-z]/.test(s) && /[A-Z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
function marca(l) { // de «grupo, marca» interesa la marca
  const c = l.map(x => [clave(x), x]).filter(([k]) => k && ALIAS[k] !== '');
  const b = c.find(([k]) => bonitas[k] && !['loreal'].includes(k)) || c.find(([k]) => ALIAS[k]) || c.find(([k]) => bonitas[k]) || c[0];
  return b ? ALIAS[b[0]] || bonitas[b[0]] || titulo(b[1]) : '';
}
(async () => {
  const lineas = rl.createInterface({ input: fs.createReadStream(process.argv[2]).pipe(zlib.createGunzip()), crlfDelay: Infinity }); let h = null; const P = new Map(), N = { leidos: 0 };
  for await (const l of lineas) {
    const x = l.split('\t'); if (!h) { h = Object.fromEntries(x.map((k, i) => [k, i])); continue; } N.leidos++;
    const g = k => x[h[k]] || ''; let n = limpia(g('product_name')); const bs = limpia(g('brands_en')).split(',').map(s => s.trim()).map(s => /[A-Z ]/.test(s) ? s : s.replace(/-/g, ' ')).filter(Boolean); if (!n || !bs.length || n.length > 140 || /[\u0370-\u9fff\uac00-\ud7af]/.test(n)) continue;
    const cats = norm(g('categories_tags')), extra = norm(g('generic_name')), nn = norm(n);
    if (NO.test(nn) || NO.test(extra) || CAT_NO.test(cats) && !/face|facial|visage|gezicht/.test(cats)) continue;
    const t = tipo(nn, cats) || (CARA_CAT.test(cats) ? tipo(extra + ' ' + cats.replace(/[-:,]/g, ' '), cats) : ''); if (!t) continue;
    if (['hidratante', 'aceite', 'mascarilla', 'limpiador'].includes(t) && !CARA.test(nn + ' ' + extra) && !CARA_CAT.test(cats)) continue;
    let m = marca(bs); const junto = clave(m + n), deNombre = CONOCIDAS.find(([k]) => junto.startsWith(k)) || CONOCIDAS.find(([k]) => clave(n).startsWith(k));
    if (deNombre && (!m || clave(m) !== deNombre[0]) && (!m || !bonitas[clave(m)] || deNombre[0].startsWith(clave(m)))) { if (m && clave(m).length < deNombre[0].length && junto.startsWith(deNombre[0])) n = m + ' ' + n; m = deNombre[1]; }
    if (!m || m.length > 32) continue;
    // El nombre, sin la marca ni la cantidad
    for (const b of [m, ...bs]) { const i = norm(n).indexOf(norm(b)); if (i === 0 && n.length > b.length + 5 && norm(n).length === n.length) n = n.slice(b.length).replace(/^[\s,:;.\-–—|®™]+/, ''); }
    if (m === "L'Oréal") n = n.replace(/^Paris\s+/i, '');
    const ml = +(g('product_quantity') || (g('quantity').match(/(\d+(?:[.,]\d+)?) ?(?:ml|g)\b/i) || [])[1] || '').toString().replace(',', '.') || 0;
    n = titulo(limpia(n.replace(/[,\-–(]?\s*\d+([.,]\d+)?\s?(ml|gr?|fl\.? ?oz|oz)\b\.?\)?/gi, ' ')).replace(/[\s,;:\-–|]+$/, '')).slice(0, 80); if (n.length < 4) continue;
    const ing = limpia(g('ingredients_text')).slice(0, 5000), a = L.leer(n + (ing ? '\nIngredientes: ' + ing : '')).activos; if (t === 'spf' && !a.includes('spf')) a.push('spf');
    if (!ing && t !== 'serum' && a.includes('vitc')) a[a.indexOf('vitc')] = 'vitcd'; // sin la lista no se sabe: en cremas y limpiadores suele ser un derivado
    if (t !== 'spf' && a.includes('spf') && !/\b(spf|fps|ip|lsf|fp) ?\d/.test(nn)) a.splice(a.indexOf('spf'), 1);
    const ean = /^\d{8,14}$/.test(g('code')) ? g('code').replace(/^0+(?=\d{12})/, '') : '', k = clave(m) + '|' + [...new Set(norm(n).split(/[^a-z0-9]+/))].sort().join(' '), p = { m, n, t, a, ml: ml >= 3 && ml <= 1000 ? Math.round(ml) : 0, e: ean ? [ean] : [], q: ing.length, i: ing };
    const y = P.get(k); if (!y) P.set(k, p); else { y.e.push(...p.e); if (p.q > y.q) { y.a = p.a; y.q = p.q; y.i = p.i; } y.ml ||= p.ml; }
  }
  // Primero lo escrito a mano (tools/propios.txt), que manda si coincide con la descarga
  const LETRA = { d: 'desmaquillante', l: 'limpiador', m: 'mascarilla', t: 'tonico', s: 'serum', x: 'tratamiento', c: 'contorno', h: 'hidratante', a: 'aceite', p: 'spf' };
  const out = {}, mio = {}, modo = {}; let ult = ''; const ya = new Set(JSON.parse(fs.readFileSync(pub('recomendaciones.json'), 'utf8')).productos.map(p => clave(p.m) + '|' + clave(p.n))), aMano = new Set(); let n = 0, m = '';
  for (const l of fs.readFileSync(aqui('propios.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#')) {
    if (l[0] === '@') { m = l.slice(1); continue; }
    if (l[0] === '>' || l[0] === '~') { (l[0] === '>' ? mio : modo)[ult] = l.slice(1).trim(); continue; }
    const [t, nom, a, ml] = l.split('|'), k = clave(m) + '|' + clave(nom); if (!LETRA[t] || a.split(' ').some(x => x && !APP.activos[x])) throw Error('línea mal escrita: ' + l); ult = 'b-' + clave(m) + '-' + clave(nom); if (aMano.has(k)) throw Error('repetido: ' + m + ' ' + nom); aMano.add(k); if (ya.has(k)) continue; ya.add(k);
    (out[m] ||= []).push([nom, LETRA[t], a, +ml || 0]); n++;
  }
  N.propios = n;
  for (const p of P.values()) {
    const k = clave(p.m) + '|' + clave(p.n); if (ya.has(k)) { const f = out[p.m]?.find(x => clave(x[0]) === clave(p.n)); if (f && !f[4] && p.e.length) f[4] = [...new Set(p.e)].slice(0, 6).join(' '); continue; }
    ya.add(k); (out[p.m] ||= []).push([p.n, p.t, p.a.join(' '), p.ml, [...new Set(p.e)].slice(0, 6).join(' ')]); n++; }
  // Listas de ingredientes completas, en archivo aparte: solo se baja si hace falta. Clave: el id que da L.abre
  const lista = t => { const l = L.leer('Ingredientes: ' + t.replace(/^.*?(ingredient\w*|ingr[eé]dients?|zutaten|inci|composici[oó]n)\s*[:.]\s*/i, '')).inci; return l.length > 5 && l.filter(x => /[a-z]{4}/i.test(x)).length > l.length * .8 ? l.join(', ').replace(/[_*]+/g, '').slice(0, 2500) : ''; }, buena = t => { const x = lista(t); return x && L.leer('Ingredientes: ' + x).inci.length > 5 ? x : ''; };
  const ING = {}, porMarca = {}; for (const p of P.values()) { const i = buena(p.i); if (i) { ING['b-' + clave(p.m) + '-' + clave(p.n)] = i; (porMarca[clave(p.m)] ||= []).push([p, i]); } }
  const pals = s => new Set(norm(s).split(/[^a-z0-9.%]+/).filter(x => x.length > 1 && !/^(de|the|and|para|con|piel|spf|skin|serum|cream|crema|creme)$/.test(x))), nums = s => (s.match(/\d+([.,]\d+)?/g) || []).sort().join();
  const parecido = (m, n, t) => { let b = null; const a = pals(n); for (const [p, i] of porMarca[clave(m)] || []) { if (p.t !== t || nums(p.n) !== nums(n)) continue; const c = pals(p.n), j = [...a].filter(x => c.has(x)).length / new Set([...a, ...c]).size; if (j >= .7 && (!b || j > b[0])) b = [j, i]; } return b?.[1]; };
  for (const [m, l] of Object.entries(out)) for (const [nom, t] of l) { const id = 'b-' + clave(m) + '-' + clave(nom), i = ING[id] || parecido(m, nom, t); if (i) ING[id] = i; }
  for (const p of JSON.parse(fs.readFileSync(pub('recomendaciones.json'), 'utf8')).productos) { const i = ING['b-' + clave(p.m) + '-' + clave(p.n)] || parecido(p.m, p.n, p.t); if (i) ING[p.id] = i; }
  for (const [k, t] of Object.entries(mio)) { const i = buena(t); if (!i) throw Error('ingredientes mal escritos: ' + k); ING[k] = i; }
  const vale = new Set(Object.entries(out).flatMap(([m, l]) => l.map(x => 'b-' + clave(m) + '-' + clave(x[0])))); for (const k in ING) if (k.startsWith('b-') && !vale.has(k)) delete ING[k];
  for (const [k, t] of Object.entries(modo)) ING['uso:' + k] = t; // el modo de uso del fabricante va en el mismo archivo
  fs.writeFileSync(pub('ingredientes.json'), '{\n' + Object.entries(ING).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
  console.log({ ingredientes: Object.keys(ING).length, kB: Math.round(fs.statSync(pub('ingredientes.json')).size / 1024), gz: Math.round(zlib.gzipSync(fs.readFileSync(pub('ingredientes.json'))).length / 1024) });
  const orden = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b, 'es')));
  fs.writeFileSync(pub('biblioteca.json'), '{"fuente":"Open Beauty Facts (ODbL) y elaboración propia","marcas":{\n' + Object.entries(orden).map(([m, l]) => JSON.stringify(m) + ':' + JSON.stringify(l)).join(',\n') + '\n}}\n');
  console.log({ ...N, total: n, marcas: Object.keys(orden).length, kB: Math.round(fs.statSync(pub('biblioteca.json')).size / 1024), gz: Math.round(zlib.gzipSync(fs.readFileSync(pub('biblioteca.json'))).length / 1024) });
})();
