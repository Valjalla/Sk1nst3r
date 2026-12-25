// Dibujos de los envases (viewBox 0 0 60 100). a: lo que queda abierto y b: la tapa. También los usa app.js para los productos sin foto.
const BOTES = {
  gotero: { a: '<path d="M22 44h16v5c0 3 12 5 12 13v26a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V62c0-8 12-10 12-13Z" fill="url(#bz)"/><path d="M22 44h16v6H22Z" fill="#0c2450"/><path d="M16 66h28v16H16z" fill="#e3f3fd"/><path d="M21 74h18" stroke="#24508f" stroke-width="2.500" stroke-linecap="round"/>', b: '<path d="M24 14c0-10 12-10 12 0v10H24Z" fill="#3d78c2"/><path d="M20 24h20v18a2 2 0 0 1-2 2H22a2 2 0 0 1-2-2Z" fill="#173a70"/>', c: '<path d="M28 44h4v24l-2 5-2-5Z" fill="#f4fbff" stroke="#24508f" stroke-width="1.200"/>' },
  tarro: { a: '<path d="M6 62h48v24a10 10 0 0 1-10 10H16A10 10 0 0 1 6 86Z" fill="url(#bz)"/><path d="M14 72h32v12H14z" fill="#e3f3fd"/><path d="M20 78h20" stroke="#24508f" stroke-width="2.500" stroke-linecap="round"/>', c: '<path d="M9 62c0-7 12-4 15-9 3-6 10-7 9-1 9 0 18 4 18 10Z" fill="#fff"/>', b: '<path d="M4 50a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5v13H4Z" fill="#3d78c2"/><path d="M4 57h52v6H4z" fill="#24508f"/>' },
  bomba: { a: '<path d="M14 40h32v48a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8Z" fill="url(#bz)"/><path d="M19 56h22v24H19z" fill="#e3f3fd"/><path d="M24 64h12M24 71h8" stroke="#24508f" stroke-width="2.500" stroke-linecap="round"/>', c: '<path d="M26 30h8v11h-8z" fill="#8fc0ee"/><path d="M12 25h26a3 3 0 0 1 3 3v4H18l-6-3Z" fill="#c4e3f8"/>', b: '<path d="M16 14a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v27H16Z" fill="#3d78c2"/>' },
  tubo: { a: '<path d="M18 40h24l6 52a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4Z" fill="url(#bc)"/><path d="M12 90h36v6H12z" fill="#5b9ddb"/><path d="M22 58h16M23 66h14" stroke="#173a70" stroke-width="2.500" stroke-linecap="round"/><path d="M20 32h20v9H20z" fill="#173a70"/>', c: '<path d="M27 26h6v7h-6z" fill="#e3f3fd"/><circle cx="30" cy="21" r="5" fill="#fff"/>', b: '<path d="M17 18a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v15H17Z" fill="#24508f"/>' }
};
const BOTE_DEFS = '<defs><linearGradient id="bz"><stop stop-color="#3a72bd"/><stop offset="1" stop-color="#0f2c5e"/></linearGradient><linearGradient id="bc"><stop stop-color="#e8f5fe"/><stop offset="1" stop-color="#9fd0f2"/></linearGradient></defs>';

// Pantalla de carga: los botes suben, se abren y aparece una frase. Se salta tocando.
(() => {
  const s = document.getElementById('splash'), K = APP.id + '-';
  // Si la app se recarga sola para actualizarse, no se repite la portada
  try { if (sessionStorage.getItem(K + 'directo')) { sessionStorage.removeItem(K + 'directo'); s.remove(); return; } } catch {}
  if (!APP.portada) return s.remove();
  // [envase, x, y, escala, giro, cuándo se abre]
  const V = [['tarro', 8, 214, 1.5, -7, 1], ['bomba', 236, 158, 1.55, 6, 1.5], ['gotero', 116, 120, 2.15, 0, .7], ['tubo', 34, 70, 1.15, -14, 2], ['gotero', 266, 26, 1, 8, 2.4], ['tarro', 124, 316, 1.05, 3, 2.8]];
  s.querySelector('.botes').innerHTML = `<svg viewBox="0 0 340 430" aria-hidden="true">${BOTE_DEFS}${V.map(([t, x, y, k, r, d], i) => `<g transform="translate(${x} ${y}) scale(${k}) rotate(${r} 30 60)"><g class="sube" style="--i:${(i * .12).toFixed(2)}s"><g class="${t === 'gotero' ? 'tapa pipeta' : 'dentro'}" style="--d:${d}s">${BOTES[t].c}${t === 'gotero' ? BOTES[t].b : ''}</g>${BOTES[t].a}${t === 'gotero' ? '' : `<g class="tapa ${t}" style="--d:${d}s">${BOTES[t].b}</g>`}${t === 'gotero' ? `<path class="gota" style="--d:${d}s" d="M30 22c3 4 5 6.500 5 9a5 5 0 0 1-10 0c0-2.500 2-5 5-9Z" fill="#173a70"/>` : ''}</g></g>`).join('')}</svg>`;
  const F = APP.frases; let n = Math.floor(Math.random() * F.length);
  // Una frase distinta cada vez, sin repetir hasta verlas todas
  try { let l = JSON.parse(localStorage.getItem(K + 'frases') || '[]'); if (!Array.isArray(l) || l.length >= F.length) l = []; const q = F.map((_, i) => i).filter(i => !l.includes(i)); n = q[Math.floor(Math.random() * q.length)]; localStorage.setItem(K + 'frases', JSON.stringify([...l, n])); } catch {}
  s.querySelector('blockquote').textContent = F[n][0];
  const out = () => { s.classList.add('out'); setTimeout(() => s.remove(), 350); };
  const t = setTimeout(out, APP.portada * 1000);
  s.addEventListener('click', () => { clearTimeout(t); out(); }, { once: true });
})();
