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
| `public/biblioteca.json` | Productos que la app sabe reconocer y buscar, sin recomendarlos. Se genera con `tools/biblioteca.cjs` |
| `public/ingredientes.json` | Listas de ingredientes de esos productos. Solo se baja cuando hace falta |
| `tools/propios.txt` | Productos de la biblioteca escritos a mano, uno por línea |
| `public/foto.js` y `public/ia/` | Lectura de texto y códigos de barras, y recorte del producto, todo dentro del móvil |
| `public/app.js`, `public/app.css` | Pantallas y estilos |

Para añadir una recomendación: copia una entrada, dale un `id` nuevo y pon en `alta` la fecha de hoy. No cambies `APP.id` ni el nombre del repositorio después de instalar la app: se perdería lo guardado en el móvil.

La app organiza rutinas cosméticas; no sustituye a un profesional sanitario.

`public/biblioteca.json` y `public/ingredientes.json` contienen información de [Open Beauty Facts](https://world.openbeautyfacts.org/data), disponible con la licencia [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), y se ofrecen con esa misma licencia. Los datos son colaborativos y pueden tener errores.

Incluye [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0), datos de [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) (Apache 2.0), [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT), los modelos de lectura PP-OCRv6 de [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) (Apache 2.0, convertidos por [RapidOCR](https://github.com/RapidAI/RapidOCR), recortados al alfabeto latino y guardados en media precisión), el modelo [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0) y la tipografía Unbounded (SIL OFL 1.1).
