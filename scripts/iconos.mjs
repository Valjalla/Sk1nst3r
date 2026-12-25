// Regenera los iconos desde public/logo.svg: node scripts/iconos.mjs (necesita Playwright con Chromium). Sube después ?v= en index.html y manifest.webmanifest.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const pub = new URL('../public/', import.meta.url), svg = await readFile(new URL('logo.svg', pub), 'utf8'), b = await chromium.launch(), p = await b.newPage();
for (const n of [180, 192, 512]) { await p.setViewportSize({ width: n, height: n }); await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`); await p.screenshot({ path: new URL(`icon-${n}.png`, pub).pathname }); }
await b.close();
