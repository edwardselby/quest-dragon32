// Desktop shell for Quest: one window showing the single-file build (Quest.html, copied in
// beside this file by the build). No network, no Node access from the page.
const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// `--smoke` (CI): load the game, press a key, write "ok" or the failure to $SMOKE_OUT, quit.
const SMOKE = process.argv.includes('--smoke');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 820,
    minWidth: 420,
    minHeight: 480,
    title: 'Quest',
    backgroundColor: '#111111',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  if (process.platform !== 'darwin') win.setMenu(null);

  // The game is one local page: nothing else may load in this window.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // F11 toggles full screen (the menu that normally owns it is hidden).
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });

  win.loadFile(path.join(__dirname, 'Quest.html'));
  return win;
}

async function smoke(win) {
  const out = process.env.SMOKE_OUT || 'smoke.txt';
  const done = (msg, code) => {
    fs.writeFileSync(out, msg + '\n');
    app.exit(code);
  };
  const errors = [];
  win.webContents.on('console-message', (e) => {
    // Chromium reports this layout notice at error level; it is not a fault.
    if (e.level === 'error' && !e.message.startsWith('ResizeObserver loop')) errors.push(e.message);
  });
  setTimeout(() => done('timeout', 2), 45000);
  try {
    await new Promise((r) => win.webContents.once('did-finish-load', r));
    await new Promise((r) => setTimeout(r, 1500));
    win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await new Promise((r) => setTimeout(r, 1500));
    const state = await win.webContents.executeJavaScript(`({
      canvas: !!document.querySelector('#app canvas'),
      buttons: document.querySelectorAll('#app button').length,
      storage: (() => { try { localStorage.setItem('quest.smoke', '1'); return localStorage.getItem('quest.smoke'); } catch (e) { return String(e); } })(),
    })`);
    if (process.env.SMOKE_SHOT) {
      fs.writeFileSync(process.env.SMOKE_SHOT, (await win.webContents.capturePage()).toPNG());
    }
    const ok = state.canvas && state.buttons > 0 && state.storage === '1' && errors.length === 0;
    done((ok ? 'ok ' : 'FAIL ') + JSON.stringify({ ...state, errors }), ok ? 0 : 1);
  } catch (err) {
    done('FAIL ' + String(err), 1);
  }
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'windowMenu' }]),
    );
  }
  const win = createWindow();
  if (SMOKE) smoke(win);
});

app.on('window-all-closed', () => app.quit());
