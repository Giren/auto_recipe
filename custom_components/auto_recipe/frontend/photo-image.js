/* Foto fuer die Texterkennung aufbereiten: Schatten, Spiegelungen und dunkle Raender entfernen. */

/** Gleitender Mittelwert ueber ein Quadrat, unabhaengig vom Radius schnell. */
function blur(src, w, h, radius) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const pass = (from, to, count, step, lines, lineStep) => {
    for (let line = 0; line < lines; line += 1) {
      const start = line * lineStep;
      let sum = 0;
      let n = 0;
      for (let i = 0; i < Math.min(radius, count); i += 1) { sum += from[start + i * step]; n += 1; }
      for (let i = 0; i < count; i += 1) {
        if (i + radius < count) { sum += from[start + (i + radius) * step]; n += 1; }
        if (i - radius - 1 >= 0) { sum -= from[start + (i - radius - 1) * step]; n -= 1; }
        to[start + i * step] = sum / n;
      }
    }
  };
  pass(src, tmp, w, 1, h, w);
  pass(tmp, out, h, w, w, 1);
  return out;
}

/** Hellster Wert je Kachel: das ist das Papier oder der Bildschirm hinter der Schrift. */
function background(gray, w, h, tile) {
  const tw = Math.ceil(w / tile);
  const th = Math.ceil(h / tile);
  const tiles = new Float32Array(tw * th);
  for (let ty = 0; ty < th; ty += 1) {
    for (let tx = 0; tx < tw; tx += 1) {
      const values = [];
      for (let y = ty * tile; y < Math.min(h, (ty + 1) * tile); y += 2) {
        for (let x = tx * tile; x < Math.min(w, (tx + 1) * tile); x += 2) values.push(gray[y * w + x]);
      }
      values.sort((a, b) => a - b);
      tiles[ty * tw + tx] = values[Math.floor(values.length * 0.85)];
    }
  }
  const smooth = blur(tiles, tw, th, 1);
  const at = (tx, ty) => smooth[Math.min(th - 1, Math.max(0, ty)) * tw + Math.min(tw - 1, Math.max(0, tx))];
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const fy = y / tile - 0.5;
    const y0 = Math.floor(fy);
    for (let x = 0; x < w; x += 1) {
      const fx = x / tile - 0.5;
      const x0 = Math.floor(fx);
      const top = at(x0, y0) * (1 - fx + x0) + at(x0 + 1, y0) * (fx - x0);
      const bottom = at(x0, y0 + 1) * (1 - fx + x0) + at(x0 + 1, y0 + 1) * (fx - x0);
      out[y * w + x] = top * (1 - fy + y0) + bottom * (fy - y0);
    }
  }
  return out;
}

/** RGBA-Pixel direkt in ein sauberes Graubild umrechnen (dunkle Schrift auf Weiss). */
export function cleanPixels(rgba, w, h) {
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i += 1) {
    gray[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  }
  const tile = Math.max(16, Math.round(Math.max(w, h) / 60));
  let back = background(gray, w, h, tile);
  let sorted = Float32Array.from(back).sort();
  // Helle Schrift auf dunklem Grund (Dark Mode): umkehren.
  if (sorted[Math.floor(sorted.length * 0.8)] < 100) {
    for (let i = 0; i < gray.length; i += 1) gray[i] = 255 - gray[i];
    back = background(gray, w, h, tile);
    sorted = Float32Array.from(back).sort();
  }
  const paper = sorted[Math.floor(sorted.length * 0.8)];
  for (let i = 0; i < gray.length; i += 1) {
    // Was viel dunkler als das Papier ist, ist Tisch oder Huelle und keine Schrift.
    const value = back[i] < paper * 0.45 ? 255 : Math.min(255, (gray[i] / back[i]) * 262);
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = value;
    rgba[i * 4 + 3] = 255;
  }
}
