/* Liest jedes Foto aus beispiele/fotos mit der echten Texterkennung und vergleicht es mit der JSON-Datei daneben. */
import assert from "node:assert/strict";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";

import { openBrowser } from "./werkzeug/browser.mjs";

const FRONTEND = path.join(import.meta.dirname, "..", "custom_components", "auto_recipe", "frontend");
const PHOTOS = path.join(import.meta.dirname, "beispiele", "fotos");
let server;
let browser;
let origin;

before(async () => {
  server = createServer((request, response) => {
    const url = new URL(request.url, "http://localhost").pathname;
    const file = url.startsWith("/foto/") ? path.join(PHOTOS, path.basename(url)) : path.join(FRONTEND, path.normalize(url));
    if (!existsSync(file) || !statSync(file).isFile()) return response.writeHead(url === "/" ? 200 : 404, { "content-type": "text/html" }).end("");
    response.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "application/octet-stream");
    return createReadStream(file).pipe(response);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await openBrowser();
});

after(async () => {
  await browser?.close();
  server?.close();
});

const photos = readdirSync(PHOTOS).filter((name) => /\.(jpe?g|png)$/i.test(name));
test("Es gibt Beispielfotos", () => assert.ok(photos.length > 0));

for (const name of photos) {
  test(`Foto ${name}`, async () => {
    const tab = await browser.newPage();
    await tab.goto(origin);
    const result = await tab.evaluate(async (url) => {
      const { readPhoto } = await import("/photo.js");
      return readPhoto(await (await fetch(url)).blob());
    }, `/foto/${encodeURIComponent(name)}`);
    await tab.close();
    if (process.env.ZEIGEN) console.log(JSON.stringify({ titel: result.title, text: result.lines }, null, 2));
    const expected = JSON.parse(readFileSync(path.join(PHOTOS, name.replace(/\.\w+$/, ".json")), "utf8"));
    assert.equal(result.title, expected.titel);
    assert.deepEqual(result.lines, expected.text);
    assert.ok(result.photo.startsWith("/9j/"), "Kopie des Fotos ist ein JPG");
  });
}
