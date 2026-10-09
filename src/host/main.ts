// T2 owns this file (Wave 1), then T5. Entry point: builds the host and runs the game.
// Until T5 wires the game, every URL shows the demo screen (?demo is the same).
import { BrowserIo } from './browser-io';
import { buildDemoScreen } from './demo';
import { mapKey } from './keys';
import { PIXEL_H, PIXEL_W, Renderer } from './renderer';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function printable(k: string): string {
  return k === '\r' ? 'ENTER' : k === '\b' ? 'BACKSPACE' : k === ' ' ? 'SPACE' : k;
}

function start(): void {
  const app = document.getElementById('app');
  if (!app) return;
  const canvas = el('canvas', 'screen');
  const buttons = el('div', 'buttons');
  const toolbar = el('div', 'toolbar');
  const status = el('div', 'status', 'Last key: (none)');
  app.append(canvas, buttons, toolbar, status);

  const show = (k: string): void => {
    status.textContent = `Last key: ${printable(k)}`;
  };
  const io = new BrowserIo({ buttonsEl: buttons, onButton: show });

  const speed = el('button', 'tool', 'Snappy');
  speed.addEventListener('click', () => {
    io.speed = io.speed === 4 ? 1 : 4;
    speed.textContent = io.speed === 4 ? 'Snappy' : 'Classic';
  });
  const mute = el('button', 'tool', 'Sound on');
  mute.addEventListener('click', () => {
    io.beeper.unlock();
    io.beeper.muted = !io.beeper.muted;
    mute.textContent = io.beeper.muted ? 'Muted' : 'Sound on';
  });
  toolbar.append(speed, mute);

  const screen = buildDemoScreen();
  const renderer = new Renderer(canvas, screen);
  const fit = (): void => {
    const w = Math.max(1, Math.floor(Math.min((window.innerWidth - 32) / PIXEL_W, (window.innerHeight * 0.6) / PIXEL_H)));
    canvas.style.width = `${PIXEL_W * w}px`;
    canvas.style.height = `${PIXEL_H * w}px`;
  };
  fit();
  window.addEventListener('resize', fit);
  const loop = (): void => {
    renderer.frame();
    requestAnimationFrame(loop);
  };
  loop();

  io.setInput({ kind: 'choice', keys: 'NSEWI', labels: ['N', 'S', 'E', 'W', 'INV'] });
  window.addEventListener('keydown', (ev) => {
    const k = mapKey(ev, io.mode);
    if (k === null) return;
    ev.preventDefault();
    io.beeper.unlock();
    io.latch.put(k);
  });
  // Demonstrates the Io path: every latched key arrives through waitKey().
  void (async () => {
    for (;;) {
      const k = await io.waitKey();
      show(k);
      await io.sound(89, 2);
    }
  })();
}

start();
