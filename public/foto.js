// Lee el texto y el código de barras de una foto, dentro del móvil. La foto no sale nunca del teléfono.
const FOTO = (() => {
  const dir = new URL('ia/', location.href).href, cargados = {};
  const script = f => cargados[f] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = dir + f; s.onload = ok; s.onerror = () => { delete cargados[f]; s.remove(); no(Error('sin lector')); }; document.head.append(s); });
  const imagen = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function lienzo(im, max, gris) {
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(gris ? 2 : 1, max / Math.max(w, h)), c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }), x = c.getContext('2d', { willReadFrequently: gris });
    x.drawImage(im, 0, 0, c.width, c.height);
    if (gris) { // blanco y negro con el contraste estirado: el lector acierta más
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data, H = new Uint32Array(256);
      for (let i = 0; i < p.length; i += 4) H[p[i] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 | 0]++;
      const n = p.length / 4; let lo = 0, hi = 255; for (let s = 0; lo < 254 && (s += H[lo]) < n * .02;) lo++; for (let s = 0; hi > lo + 1 && (s += H[hi]) < n * .02;) hi--;
      for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (p[i] - lo) * 255 / (hi - lo)));
      x.putImageData(d, 0, 0);
    }
    return c;
  }
  let obrero = null;
  const lector = () => obrero ||= (async () => {
    await script('tesseract.min.js');
    // El idioma se guarda en la caché propia (sw.js), no en el almacén compartido de la librería
    return Tesseract.createWorker('spa', 1, { workerPath: dir + 'worker.min.js', corePath: dir + 'tesseract-core-simd-lstm.wasm.js', langPath: dir.replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' });
  })().catch(e => { obrero = null; throw e; });
  async function texto(im, caja) {
    const w = await lector(); let c;
    if (caja) { const r = Object.assign(document.createElement('canvas'), { width: Math.round(caja.w), height: Math.round(caja.h) }); r.getContext('2d').drawImage(im, caja.x, caja.y, caja.w, caja.h, 0, 0, r.width, r.height); c = lienzo(r, 1800, true); } else c = lienzo(im, 1800, true);
    const lee = async psm => { await w.setParameters({ tessedit_pageseg_mode: psm }); return (await w.recognize(c)).data; };
    const lineas = d => d.text.split('\n').map(l => l.trim()).filter(l => (l.match(/[\p{L}\d]/gu) || []).length > 2);
    // Dos lecturas: por bloques (ingredientes) y suelta (letras grandes y logotipos). La segunda añade lo que faltaba
    const d = await lee('3'); let l = lineas(d);
    if (caja || d.confidence < 55 || l.join('').length < 25) { const e = await lee('11'), otras = lineas(e); if (e.confidence > d.confidence + 15 || !l.length) l = [...otras, ...l.filter(x => !otras.includes(x))]; else l = [...l, ...otras.filter(x => !l.includes(x))]; }
    return l.join('\n');
  }
  let preparado = false;
  async function codigo(im) {
    await script('zxing.js');
    if (!preparado) { ZXingWASM.prepareZXingModule({ overrides: { locateFile: (f, pre) => f.endsWith('.wasm') ? dir + 'zxing_reader.wasm' : pre + f } }); preparado = true; }
    const c = lienzo(im, 1600), d = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    const r = await ZXingWASM.readBarcodes(d, { formats: ['EAN13', 'EAN8', 'UPCA'], tryHarder: true, maxNumberOfSymbols: 1 });
    return r.find(x => x.isValid !== false && /^\d{8,14}$/.test(x.text))?.text || '';
  }
  // Open Beauty Facts: base de datos abierta y colaborativa. Solo recibe el número del código de barras
  async function ficha(ean) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(`https://world.openbeautyfacts.org/api/v2/product/${ean}.json?fields=product_name,product_name_es,brands,quantity,ingredients_text,ingredients_text_es,periods_after_opening`, { signal: ctl.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
      const p = r.ok ? (await r.json()).product : null; if (!p) return null; const s = (v, n) => typeof v === 'string' ? v.slice(0, n).trim() : '';
      return { nombre: s(p.product_name_es, 90) || s(p.product_name, 90), marca: s(p.brands, 60).split(',')[0].trim(), ingredientes: s(p.ingredients_text_es, 4000) || s(p.ingredients_text, 4000), cantidad: s(p.quantity, 30), pao: +(s(p.periods_after_opening, 20).match(/\d+/)?.[0] || 0) };
    } catch { return null; } finally { clearTimeout(t); }
  }
  // ---------- Recorte del bote ----------
  let hilo = null, turno = 0; const espera = new Map(), N = 320;
  function mascara(im, c) { // c: zona de la foto que se mira { x, y, w, h }
    if (!hilo) {
      hilo = new Worker(dir + 'recorte.js');
      const cae = e => { for (const [, no] of espera.values()) no(Error(e)); espera.clear(); hilo?.terminate(); hilo = null; };
      hilo.onmessage = ({ data: d }) => { const p = espera.get(d.id); espera.delete(d.id); if (p) d.error ? p[1](Error(d.error)) : p[0](d); }; hilo.onerror = () => cae('sin recorte');
    }
    const l = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = l.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, c.x, c.y, c.w, c.h, 0, 0, N, N);
    const px = x.getImageData(0, 0, N, N).data, id = ++turno;
    return new Promise((ok, no) => { const t = setTimeout(() => { if (espera.delete(id)) no(Error('tarda demasiado')); }, 60000); espera.set(id, [d => { clearTimeout(t); ok(d); }, e => { clearTimeout(t); no(e); }]); hilo.postMessage({ id, px }, [px.buffer]); });
  }
  // Se queda con la mancha más grande y las que sean al menos la cuarta parte (un tapón al lado, un estuche); borra el resto
  function manchas(m) {
    const de = new Int32Array(N * N), t = [0], pila = []; let k = 0;
    for (let i = 0; i < N * N; i++) if (m[i] > .5 && !de[i]) { k++; t[k] = 0; de[i] = k; pila.push(i); while (pila.length) { const j = pila.pop(), x = j % N; t[k]++; for (const v of [x ? j - 1 : -1, x < N - 1 ? j + 1 : -1, j - N, j + N]) if (v >= 0 && v < N * N && m[v] > .5 && !de[v]) { de[v] = k; pila.push(v); } } }
    // Huecos cerrados dentro del bote (brillos, zonas lisas): se rellenan
    const aire = new Uint8Array(N * N); for (let i = 0; i < N; i++) for (const j of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!aire[j] && m[j] <= .5) { aire[j] = 1; pila.push(j); }
    while (pila.length) { const j = pila.pop(), x = j % N; for (const v of [x ? j - 1 : -1, x < N - 1 ? j + 1 : -1, j - N, j + N]) if (v >= 0 && v < N * N && !aire[v] && m[v] <= .5) { aire[v] = 1; pila.push(v); } }
    for (let i = 0; i < N * N; i++) if (!aire[i] && m[i] <= .5) m[i] = 1;
    const g = Math.max(...t), ok = t.map(n => n >= g / 4 && n > 0); let x0 = N, y0 = N, x1 = -1, y1 = -1, n = 0;
    for (let i = 0; i < N * N; i++) { if (de[i] && ok[de[i]]) { const x = i % N, y = i / N | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++; } else if (de[i]) m[i] = 0; }
    return { x: x0 / N, y: y0 / N, w: (x1 - x0 + 1) / N, h: (y1 - y0 + 1) / N, area: n / N / N };
  }
  const amplia = (c, k, W, H) => { const mx = c.w * k, my = c.h * k, x = Math.max(0, c.x - mx), y = Math.max(0, c.y - my); return { x, y, w: Math.min(W, c.x + c.w + mx) - x, h: Math.min(H, c.y + c.h + my) - y }; };
  const FONDO = { oscuro: ['#31538f', '#142a54'], claro: ['#f4f9ff', '#cfe2f8'] };
  // Devuelve { img, caja, blanco } o null si no se distingue un producto
  async function recorta(im) {
    const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, a = await mascara(im, { x: 0, y: 0, w: W, h: H }); if (a.hi < .5) return null;
    const p = manchas(a.m); let duda = 0; for (const v of a.m) if (v > .2 && v < .8) duda++; if (p.area < .03 || duda / N / N > p.area * .6) return null;
    // Segunda mirada, más de cerca: el borde sale más limpio
    let caja = amplia({ x: p.x * W, y: p.y * H, w: p.w * W, h: p.h * H }, .1, W, H), m = a.m, q = p, z = { x: 0, y: 0, w: W, h: H };
    if (caja.w * caja.h < W * H * .8) { const b = await mascara(im, caja), r = manchas(b.m); if (b.hi > .5 && r.area > .2) { m = b.m; q = r; z = caja; } }
    const bote = { x: z.x + q.x * z.w, y: z.y + q.y * z.h, w: q.w * z.w, h: q.h * z.h };
    const lz = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const [al, ax] = lz(N, N), d = ax.createImageData(N, N); for (let i = 0; i < N * N; i++) { const t = Math.max(0, Math.min(1, (m[i] - .35) / .45)); d.data[i * 4 + 3] = t * t * (3 - 2 * t) * 255; } ax.putImageData(d, 0, 0);
    const AN = 576, AL = 640, k = Math.min(AN * .8 / bote.w, AL * .86 / bote.h), ox = (AN - bote.w * k) / 2 - bote.x * k, oy = (AL - bote.h * k) / 2 - bote.y * k, zx = ox + z.x * k, zy = oy + z.y * k;
    const [pr, px] = lz(AN, AL); px.imageSmoothingQuality = 'high'; px.drawImage(im, z.x, z.y, z.w, z.h, zx, zy, z.w * k, z.h * k); px.globalCompositeOperation = 'destination-in'; px.drawImage(al, zx, zy, z.w * k, z.h * k);
    // ¿Es blanco? Casi sin color y claro en la mayor parte del bote
    const D = px.getImageData(0, 0, AN, AL).data, H3 = [0, 1, 2].map(() => new Uint32Array(256)); let n = 0, bl = 0;
    for (let i = 0; i < D.length; i += 16) if (D[i + 3] > 230) { n++; for (let c = 0; c < 3; c++) H3[c][D[i + c]]++; }
    if (!n) return null;
    // Con poca luz o bombilla cálida, el blanco sale gris o crema: se corrige un poco antes de decidir
    const alto = H3.map(h => { let s = 0, v = 255; while (v > 1 && (s += h[v]) < n * .03) v--; return v; }), tope = Math.max(...alto), gan = alto.map(v => Math.min(1.5, 245 / tope) * Math.min(1.18, tope / v));
    for (let i = 0; i < D.length; i += 16) if (D[i + 3] > 230) { const v = [0, 1, 2].map(c => Math.min(255, D[i + c] * gan[c])), x = Math.max(...v), y = Math.min(...v); if (x > 160 && (x - y) / x < .17) bl++; }
    const blanco = bl / n > .45;
    const [c, x] = lz(AN, AL), f = FONDO[blanco ? 'oscuro' : 'claro'], g = x.createRadialGradient(AN / 2, AL * .42, 40, AN / 2, AL / 2, AL * .72); g.addColorStop(0, f[0]); g.addColorStop(1, f[1]); x.fillStyle = g; x.fillRect(0, 0, AN, AL);
    const by = oy + (bote.y + bote.h) * k, bw = bote.w * k * .56; x.save(); x.translate(AN / 2, by - 3); x.scale(1, .09); const s = x.createRadialGradient(0, 0, 0, 0, 0, bw); s.addColorStop(0, 'rgba(8,20,48,.45)'); s.addColorStop(1, 'rgba(8,20,48,0)'); x.fillStyle = s; x.fillRect(-bw, -bw, bw * 2, bw * 2); x.restore();
    x.drawImage(pr, 0, 0); return { img: c.toDataURL('image/jpeg', .86), caja: amplia(bote, .04, W, H), blanco };
  }
  async function miniatura(file) {
    const u = URL.createObjectURL(file); try { return lienzo(await imagen(u), 640).toDataURL('image/jpeg', .84); } finally { URL.revokeObjectURL(u); }
  }
  // bote: la foto es de un producto entero (se recorta); si no, es una etiqueta de cerca
  async function analiza(file, bote) { // { texto, ean, ficha, img }
    const u = URL.createObjectURL(file);
    try {
      const im = await imagen(u), r = bote ? await recorta(im).catch(() => null) : null, ean = await codigo(im).catch(() => ''), f = ean ? await ficha(ean) : null;
      // Se lee solo el bote, más grande y sin lo que haya detrás. Si sale poco, la foto entera
      let t = await texto(im, r?.caja).catch(e => { if (!ean) throw e; return ''; }); if (r && t.length < 25) { const e = await texto(im).catch(() => ''); if (e.length > t.length) t = e; }
      return { texto: t, ean, ficha: f, img: r?.img || '' };
    } finally { URL.revokeObjectURL(u); }
  }
  return { miniatura, analiza, recorta: async src => recorta(await imagen(src)) };
})();
