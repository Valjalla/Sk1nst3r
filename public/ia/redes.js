// Redes que corren dentro del móvil, en un hilo aparte para no congelar la pantalla.
// Recibe { id, op, px, w, h } (px: píxeles RGBA) y devuelve { id, ... } según op:
//   recorta  separa el producto del fondo (320 x 320): m, máscara de 0 a 1, y hi, seguridad
//   busca    dónde hay texto (lados múltiplos de 32): m, mapa de 0 a 1
//   lee      un renglón de 48 de alto: t, texto, y c, seguridad
importScripts('ort.js');
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = './'; ort.env.logLevel = 'error';
const LETRAS = ["", "!", "\"", "#", "$", "%", "&", "'", "(", ")", "*", "+", ",", "-", ".", "/", ":", ";", "<", "=", ">", "?", "@", "[", "\\", "]", "^", "_", "`", "{", "|", "}", "~", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "¢", "£", "¤", "¥", "¦", "§", "¨", "©", "ª", "«", "¬", "®", "¯", "°", "±", "²", "³", "´", "µ", "¶", "·", "¸", "¹", "º", "»", "¼", "½", "¾", "¿", "À", "Á", "Â", "Ã", "Ä", "Å", "Æ", "Ç", "È", "É", "Ê", "Ë", "Ì", "Í", "Î", "Ï", "Ð", "Ñ", "Ò", "Ó", "Ô", "Õ", "Ö", "×", "Ø", "Ù", "Ú", "Û", "Ü", "Ý", "Þ", "ß", "à", "á", "â", "ã", "ä", "å", "æ", "ç", "è", "é", "ê", "ë", "ì", "í", "î", "ï", "ð", "ñ", "ò", "ó", "ô", "õ", "ö", "÷", "ø", "ù", "ú", "û", "ü", "ý", "þ", "ÿ", "Ā", "ā", "Ă", "ă", "Ą", "ą", "Ć", "ć", "Ĉ", "ĉ", "Ċ", "ċ", "Č", "č", "Ď", "ď", "Đ", "đ", "Ē", "ē", "Ĕ", "ĕ", "Ė", "ė", "Ę", "ę", "Ě", "ě", "Ĝ", "ĝ", "Ğ", "ğ", "Ġ", "ġ", "Ģ", "ģ", "Ĥ", "ĥ", "Ħ", "ħ", "Ĩ", "ĩ", "Ī", "ī", "Ĭ", "ĭ", "Į", "į", "İ", "ı", "Ĳ", "ĳ", "Ĵ", "ĵ", "Ķ", "ķ", "ĸ", "Ĺ", "ĺ", "Ļ", "ļ", "Ľ", "ľ", "Ŀ", "ŀ", "Ł", "ł", "Ń", "ń", "Ņ", "ņ", "Ň", "ň", "ŉ", "Ŋ", "ŋ", "Ō", "ō", "Ŏ", "ŏ", "Ő", "ő", "Œ", "œ", "Ŕ", "ŕ", "Ŗ", "ŗ", "Ř", "ř", "Ś", "ś", "Ŝ", "ŝ", "Ş", "ş", "Š", "š", "Ţ", "ţ", "Ť", "ť", "Ŧ", "ŧ", "Ũ", "ũ", "Ū", "ū", "Ŭ", "ŭ", "Ů", "ů", "Ű", "ű", "Ų", "ų", "Ŵ", "ŵ", "Ŷ", "ŷ", "Ÿ", "Ź", "ź", "Ż", "ż", "Ž", "ž", "ſ", "ƀ", "Ɓ", "Ƃ", "ƃ", "Ƅ", "ƅ", "Ɔ", "Ƈ", "ƈ", "Ɖ", "Ɗ", "Ƌ", "ƌ", "ƍ", "Ǝ", "Ə", "Ɛ", "Ƒ", "ƒ", "Ɠ", "Ɣ", "ƕ", "Ɩ", "Ɨ", "Ƙ", "ƙ", "ƚ", "ƛ", "Ɯ", "Ɲ", "ƞ", "Ɵ", "Ơ", "ơ", "Ƣ", "ƣ", "Ƥ", "ƥ", "Ʀ", "Ƨ", "ƨ", "Ʃ", "ƪ", "ƫ", "Ƭ", "ƭ", "Ʈ", "Ư", "ư", "Ʊ", "Ʋ", "Ƴ", "ƴ", "Ƶ", "ƶ", "Ʒ", "Ƹ", "ƹ", "ƺ", "ƻ", "Ƽ", "ƽ", "ƾ", "ƿ", "ǀ", "ǁ", "ǂ", "ǃ", "Ǆ", "ǅ", "ǆ", "Ǉ", "ǈ", "ǉ", "Ǌ", "ǋ", "ǌ", "Ǎ", "ǎ", "Ǐ", "ǐ", "Ǒ", "ǒ", "Ǔ", "ǔ", "Ǖ", "ǖ", "Ǘ", "ǘ", "Ǚ", "ǚ", "Ǜ", "ǜ", "ǝ", "Ǟ", "ǟ", "Ǡ", "ǡ", "Ǣ", "ǣ", "Ǥ", "ǥ", "Ǧ", "ǧ", "Ǩ", "ǩ", "Ǫ", "ǫ", "Ǭ", "ǭ", "Ǯ", "ǯ", "ǰ", "Ǳ", "ǲ", "ǳ", "Ǵ", "ǵ", "Ƕ", "Ƿ", "Ǹ", "ǹ", "Ǻ", "ǻ", "Ǽ", "ǽ", "Ǿ", "ǿ", "Ȁ", "ȁ", "Ȃ", "ȃ", "Ȅ", "ȅ", "Ȇ", "ȇ", "Ȉ", "ȉ", "Ȋ", "ȋ", "Ȍ", "ȍ", "Ȏ", "ȏ", "Ȑ", "ȑ", "Ȓ", "ȓ", "Ȕ", "ȕ", "Ȗ", "ȗ", "Ș", "ș", "Ț", "ț", "Ȝ", "ȝ", "Ȟ", "ȟ", "Ƞ", "ȡ", "Ȣ", "ȣ", "Ȥ", "ȥ", "Ȧ", "ȧ", "Ȩ", "ȩ", "Ȫ", "ȫ", "Ȭ", "ȭ", "Ȯ", "ȯ", "Ȱ", "ȱ", "Ȳ", "ȳ", "ȴ", "ȵ", "ȶ", "ȷ", "ȸ", "ȹ", "Ⱥ", "Ȼ", "ȼ", "Ƚ", "Ⱦ", "ȿ", "ɀ", "Ɂ", "ɂ", "Ƀ", "Ʉ", "Ʌ", "Ɇ", "ɇ", "Ɉ", "ɉ", "Ɋ", "ɋ", "Ɍ", "ɍ", "Ɏ", "ɏ", "–", "—", "‘", "’", "“", "”", "•", "…", "€", "℃", "™", " "];
const redes = {}, red = f => redes[f] ||= ort.InferenceSession.create(f, { executionProviders: ['wasm'] }).catch(e => { delete redes[f]; throw e; });
function entrada(px, w, h, media, desv, max, bgr) {
  const n = w * h, x = new Float32Array(n * 3); for (let c = 0; c < 3; c++) { const o = bgr ? 2 - c : c; for (let i = 0; i < n; i++) x[c * n + i] = (px[i * 4 + o] / max - media[c]) / desv[c]; }
  return new ort.Tensor('float32', x, [1, 3, h, w]);
}
const corre = async (f, x) => { const s = await red(f), r = await s.run({ [s.inputNames[0]]: x }), t = r[s.outputNames[0]]; return { d: t.data, dims: t.dims }; }, M = [.5, .5, .5];
const OP = {
  async recorta(px, w, h) {
    let max = 1; for (let i = 0; i < px.length; i++) if (i % 4 < 3 && px[i] > max) max = px[i];
    const { d } = await corre('u2netp.onnx', entrada(px, w, h, [.485, .456, .406], [.229, .224, .225], max)), n = w * h, m = new Float32Array(n);
    let lo = 1, hi = 0; for (let i = 0; i < n; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; } for (let i = 0; i < n; i++) m[i] = (d[i] - lo) / (hi - lo || 1);
    return { m, hi };
  },
  async busca(px, w, h) { return { m: Float32Array.from((await corre('buscar.onnx', entrada(px, w, h, M, M, 255, true))).d) }; },
  async lee(px, w, h) {
    const { d, dims: [, T, K] } = await corre('leer.onnx', entrada(px, w, h, M, M, 255, true)); let t = '', c = 0, n = 0, antes = 0;
    for (let i = 0; i < T; i++) { let k = 0; for (let j = 1; j < K; j++) if (d[i * K + j] > d[i * K + k]) k = j; if (k && k !== antes) { t += LETRAS[k]; c += d[i * K + k]; n++; } antes = k; }
    return { t: t.trim(), c: n ? c / n : 0 };
  }
};
let cola = Promise.resolve();
onmessage = ({ data: { id, op, px, w, h } }) => { cola = cola.then(async () => { try { postMessage({ id, ...await OP[op](px, w, h) }); } catch (e) { postMessage({ id, error: String(e) }); } }); };
