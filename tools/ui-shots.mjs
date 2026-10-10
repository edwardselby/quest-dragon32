// Page-level pictures (canvas plus the keycap controls) from a real headless Chromium,
// driven over the DevTools protocol with nothing but Node built-ins.
//
//   node tools/ui-shots.mjs <url> <outdir> <seed> <keys...>
//
// Loads <url>?seed=<seed>, types the keys with pauses, then saves desktop.png; reloads at
// phone size, answers the RESUME prompt with Enter, and saves phone.png. Needs `chromium`
// on PATH (the snap works) and the dev server running at <url>.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [url, outDir, seed, ...keys] = process.argv.slice(2);
if (!url || !outDir || !seed) {
  console.error('usage: node tools/ui-shots.mjs <url> <outdir> <seed> <keys...>');
  process.exit(2);
}
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  'chromium',
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, '--window-size=1200,800', 'about:blank'],
  { stdio: 'ignore' },
);
try {
  let targets = [];
  for (let i = 0; i < 50 && !targets.length; i++) {
    await sleep(200);
    targets = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => []);
    targets = targets.filter((t) => t.type === 'page');
  }
  if (!targets.length) throw new Error('chromium did not expose a page target');
  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      pending.set(++id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const press = async (key) => {
    const k = key === 'Enter' ? 'Enter' : key;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k });
  };
  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(outDir, name), Buffer.from(data, 'base64'));
    console.log('wrote', join(outDir, name));
  };
  const metrics = (width, height, mobile) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });

  await send('Page.enable');
  await metrics(1200, 800, false);
  await send('Page.navigate', { url: `${url}?seed=${seed}` });
  await sleep(1500);
  for (const k of keys) {
    await press(k);
    await sleep(2200); // Fixed mode: a move can show two messages of 750 ms each
  }
  await sleep(500);
  await shot('desktop.png');

  // The game autosaved at WHAT NOW SIRE?: reload at phone size and resume.
  await metrics(390, 844, true);
  await send('Page.navigate', { url: `${url}?seed=${seed}` });
  await sleep(1500);
  await press('Enter'); // RESUME
  await sleep(1500);
  await shot('phone.png');

  // Landscape phone.
  await metrics(844, 390, true);
  await sleep(800);
  await shot('phone-landscape.png');
  ws.close();
} finally {
  chrome.kill();
}
