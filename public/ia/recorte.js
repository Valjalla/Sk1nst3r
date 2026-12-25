// Separa el producto del fondo dentro del móvil. Va en un hilo aparte para no congelar la pantalla.
// Recibe { id, px } con 320 x 320 píxeles RGBA y devuelve { id, m } con la máscara (0 fondo, 1 producto).
importScripts('ort.js');
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = './'; ort.env.logLevel = 'error';
let red = null;
onmessage = async ({ data: { id, px } }) => {
  try {
    const s = await (red ||= ort.InferenceSession.create('u2netp.onnx', { executionProviders: ['wasm'] })), n = 320 * 320, x = new Float32Array(n * 3);
    let max = 1; for (let i = 0; i < px.length; i++) if (i % 4 < 3 && px[i] > max) max = px[i];
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 4 + c] / max - [.485, .456, .406][c]) / [.229, .224, .225][c];
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 320, 320]) }), d = r[s.outputNames[0]].data;
    let lo = 1, hi = 0; for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const m = new Float32Array(n), k = hi - lo || 1; for (let i = 0; i < n; i++) m[i] = (d[i] - lo) / k;
    for (const t of Object.values(r)) t.dispose?.(); postMessage({ id, m, hi }, [m.buffer]);
  } catch (e) { red = null; postMessage({ id, error: String(e) }); }
};
