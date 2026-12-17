// Starts the browser for check.mjs and explore.mjs (Owner: Dev A). Copy it next to them.
//   CHROME_PATH     a Chrome or Chromium binary of your own, e.g. on macOS
//                   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
//   CHROME_HEADLESS 'shell' when CHROME_PATH is a chrome-headless-shell binary; otherwise the browser's own headless mode
// Without CHROME_PATH the Chromium inside @sparticuz/chromium is used. It is a Linux binary: fine for CI and
// sandboxes, not for macOS or Windows.
import puppeteer from 'puppeteer-core';

export async function launch() {
  const own = process.env.CHROME_PATH;
  // a sandbox is not available to root (containers, CI); on a developer machine keep it
  const rootArgs = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  if (own) {
    return puppeteer.launch({
      executablePath: own,
      args: rootArgs,
      headless: process.env.CHROME_HEADLESS === 'shell' ? 'shell' : true,
    });
  }
  if (process.platform !== 'linux') {
    throw new Error(
      'Set CHROME_PATH to a Chrome or Chromium binary: @sparticuz/chromium ships a Linux binary.',
    );
  }
  const { default: chromium } = await import('@sparticuz/chromium');
  return puppeteer.launch({
    args: [...chromium.args, '--no-sandbox'],
    executablePath: await chromium.executablePath(),
    headless: 'shell',
  });
}
