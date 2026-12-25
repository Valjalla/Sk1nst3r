# App personal

App web instalable en el iPhone para organizar rutinas de cuidado facial. Sin dependencias ni compilación.

- Los productos, las fotos y las respuestas se guardan solo en el móvil (IndexedDB). Nunca subas aquí fotos ni copias de seguridad.
- El texto de las fotos se lee dentro del móvil. Si hay código de barras, solo ese número se consulta en [Open Beauty Facts](https://world.openbeautyfacts.org/).
- GitHub Pages publica cada cambio que llega a `main` (Settings, Pages, Source: GitHub Actions). La app se actualiza sola.
- `npm test` prueba la lógica. En local: `npx http-server public`.

| Archivo | Para qué |
|---|---|
| `public/config.js` | Objetivos, tipos de producto, activos, incompatibilidades y frases |
| `public/logic.js` | Rutina semanal, lectura del envase, caducidad, aprendizaje, análisis y seguimiento |
| `public/recomendaciones.json` | Catálogo. Los productos nuevos que se añadan aquí avisan en la app |
| `public/foto.js` y `public/ia/` | Lectura de texto y códigos de barras |
| `public/app.js`, `public/app.css` | Pantallas y estilos |

Para añadir una recomendación: copia una entrada, dale un `id` nuevo y pon en `alta` la fecha de hoy. No cambies `APP.id` ni el nombre del repositorio después de instalar la app: se perdería lo guardado en el móvil.

La app organiza rutinas cosméticas; no sustituye a un profesional sanitario.

Incluye [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0), datos de [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) (Apache 2.0), [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT) y la tipografía Unbounded (SIL OFL 1.1).
