/* Browser fuer die Fototests: CHROMIUM=/pfad oder das installierte Google Chrome. */
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export async function openBrowser() {
  const require = createRequire(import.meta.url);
  const found = await import(pathToFileURL(require.resolve("playwright-core")).href);
  const { chromium } = found.chromium ? found : found.default;
  const executablePath = process.env.CHROMIUM;
  return chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
}
