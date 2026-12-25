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
  async function texto(im) {
    const w = await lector(), c = lienzo(im, 1800, true);
    const lee = async psm => { await w.setParameters({ tessedit_pageseg_mode: psm }); return (await w.recognize(c)).data; };
    let d = await lee('3'); if (d.confidence < 55 || d.text.trim().length < 25) { const e = await lee('11'); if (e.text.trim().length > d.text.trim().length || e.confidence > d.confidence + 10) d = e; }
    return d.text.split('\n').map(l => l.trim()).filter(l => (l.match(/[\p{L}\d]/gu) || []).length > 2).join('\n');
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
  async function miniatura(file) {
    const u = URL.createObjectURL(file); try { return lienzo(await imagen(u), 640).toDataURL('image/jpeg', .84); } finally { URL.revokeObjectURL(u); }
  }
  async function analiza(file) { // { texto, ean, ficha }
    const u = URL.createObjectURL(file);
    try {
      const im = await imagen(u), ean = await codigo(im).catch(() => ''), f = ean ? await ficha(ean) : null;
      const t = await texto(im).catch(e => { if (!ean) throw e; return ''; });
      return { texto: t, ean, ficha: f };
    } finally { URL.revokeObjectURL(u); }
  }
  return { miniatura, analiza };
})();
