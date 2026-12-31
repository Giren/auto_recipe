/* Foto lesen: aufbereiten, Text erkennen, Zutatenzeilen bauen. Laeuft komplett im Browser. */

const OCR = new URL("ocr/", import.meta.url).href;
// Mitgelieferte Module muessen zur selben Version gehoeren wie diese Datei.
const load = (file) => import(new URL(file + new URL(import.meta.url).search, import.meta.url).href);

async function open(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.");
  }
}

function scaled(bitmap, longest) {
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function recognize(canvas) {
  const { default: Tesseract } = await import(`${OCR}tesseract.esm.min.js`);
  let worker;
  try {
    worker = await Tesseract.createWorker("deu", 1, {
      workerPath: `${OCR}worker.min.js`,
      corePath: `${OCR}tesseract-core-simd-lstm.wasm.js`,
      langPath: OCR.slice(0, -1),
      workerBlobURL: false,
    });
    const run = async (mode) => {
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data } = await worker.recognize(canvas, {}, { blocks: true });
      return (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) =>
        l.words.map((w) => ({ t: w.text, c: w.confidence, ...w.bbox })))));
    };
    // Modus 3 trennt Spalten, uebersieht aber einzelne Mengen am Rand. Modus 11 findet diese.
    return [await run("3"), await run("11")];
  } finally {
    await worker?.terminate();
  }
}

/** Liefert { title, lines, photo }; photo ist eine verkleinerte Kopie (JPG, base64). */
export async function readPhoto(file) {
  const [{ cleanPixels }, { readLayout }] = await Promise.all([load("photo-image.js"), load("photo-layout.js")]);
  const bitmap = await open(file);
  const canvas = scaled(bitmap, 2400);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  cleanPixels(image.data, canvas.width, canvas.height);
  context.putImageData(image, 0, 0);
  const found = readLayout(...await recognize(canvas));
  if (!found.lines.length) {
    throw new Error("Auf dem Foto wurden keine Zutaten erkannt. Fotografiere die Zutatenliste gerade und bei gutem Licht.");
  }
  // Aufnahmeort und andere Metadaten fallen beim Neuzeichnen weg.
  return { ...found, photo: scaled(bitmap, 1600).toDataURL("image/jpeg", 0.8).split(",")[1] };
}
