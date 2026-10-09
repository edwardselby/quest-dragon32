// Entry point: builds the host and runs the game (or the T2 demo screen with ?demo).
import { Mulberry32 } from '../basic/rnd';
import { VdgScreen } from '../basic/screen';
import { Quest } from '../game/quest';
import { BrowserIo } from './browser-io';
import { buildDemoScreen } from './demo';
import { mapKey } from './keys';
import { PIXEL_H, PIXEL_W, Renderer } from './renderer';
import { parse, SAVE_KEY, serialize, type SaveData } from './save';
import { parseSeed } from './seed';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function printable(k: string): string {
  return k === '\r' ? 'ENTER' : k === '\b' ? 'BACKSPACE' : k === ' ' ? 'SPACE' : k;
}

function load(key: string, dflt: string): string {
  try {
    return localStorage.getItem(key) ?? dflt;
  } catch {
    return dflt;
  }
}
function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function startGame(app: HTMLElement): void {
  const canvas = el('canvas', 'screen');
  const buttons = el('div', 'buttons');
  const toolbar = el('div', 'toolbar');
  const again = el('button', 'again', 'PLAY AGAIN');
  again.hidden = true;
  const error = el('div', 'error');
  app.append(canvas, buttons, again, toolbar, error);

  const io = new BrowserIo({ buttonsEl: buttons });
  io.speed = load('quest.speed', 'classic') === 'snappy' ? 2 : 1;
  io.beeper.muted = load('quest.muted', '0') === '1';

  const speed = el('button', 'tool');
  const mute = el('button', 'tool');
  const seedLabel = el('span', 'seed');
  const paint = (): void => {
    speed.textContent = io.speed === 2 ? 'Snappy (2x)' : 'Classic';
    mute.textContent = io.beeper.muted ? 'Muted' : 'Sound on';
  };
  speed.addEventListener('click', () => {
    io.speed = io.speed === 2 ? 1 : 2;
    save('quest.speed', io.speed === 2 ? 'snappy' : 'classic');
    paint();
    speed.blur();
  });
  mute.addEventListener('click', () => {
    io.beeper.unlock();
    io.beeper.muted = !io.beeper.muted;
    save('quest.muted', io.beeper.muted ? '1' : '0');
    paint();
    mute.blur();
  });
  paint();
  toolbar.append(speed, mute, seedLabel);

  let renderer: Renderer | null = null;
  const fit = (): void => {
    const cs = getComputedStyle(app);
    let used = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    let visible = 0;
    for (const child of Array.from(app.children)) {
      if (getComputedStyle(child).display === 'none') continue;
      visible++;
      if (child !== canvas) used += (child as HTMLElement).offsetHeight;
    }
    used += (parseFloat(cs.rowGap) || 0) * Math.max(0, visible - 1);
    const avail = window.innerHeight - used - 8;
    const raw = Math.min((window.innerWidth - 32) / PIXEL_W, avail / PIXEL_H);
    const m = Math.floor(raw) >= 2 ? Math.floor(raw) : Math.max(1, raw);
    canvas.style.width = `${PIXEL_W * m}px`;
    canvas.style.height = `${PIXEL_H * m}px`;
  };
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  const ro = new ResizeObserver(fit);
  ro.observe(buttons);
  ro.observe(toolbar);
  const loop = (): void => {
    renderer?.frame();
    requestAnimationFrame(loop);
  };
  loop();

  window.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey) return;
    const k = mapKey(ev, io.mode);
    if (k === null) return;
    ev.preventDefault();
    io.beeper.unlock();
    io.latch.put(k);
  });

  const fixed = parseSeed(location.search);
  /** One game: a new one, or the saved one resumed at its WHAT NOW SIRE? prompt. */
  const play = async (resume?: SaveData): Promise<void> => {
    const seed = resume ? resume.seed : (fixed ?? randomSeed());
    seedLabel.textContent = `seed ${seed}`;
    again.hidden = true;
    error.textContent = '';
    io.latch.take();
    const screen = new VdgScreen();
    renderer = new Renderer(canvas, screen);
    fit();
    const rng = new Mulberry32(seed);
    if (resume) rng.setState(resume.rng);
    const quest = new Quest({ screen, io, rng });
    // Autosave at every WHAT NOW SIRE? prompt.
    quest.onCheckpoint = () =>
      save(
        SAVE_KEY,
        serialize({ seed, rng: rng.getState(), savedAt: Date.now(), state: quest.state, mem: Array.from(screen.mem) }),
      );
    try {
      if (resume) {
        quest.restore(resume.state, resume.mem);
        await quest.loop(1008);
      } else {
        await quest.run();
      }
    } catch (e) {
      error.textContent = `Error: ${e instanceof Error ? e.message : String(e)}`;
      console.error(e);
    }
    // The game is over (dead, won or crashed): nothing to resume.
    remove(SAVE_KEY);
    renderer.frame();
    io.setInput({ kind: 'none' });
    again.hidden = false;
    fit();
    await new Promise<void>((resolve) => {
      const done = (): void => {
        again.removeEventListener('click', done);
        window.removeEventListener('keydown', onKey);
        resolve();
      };
      const onKey = (ev: KeyboardEvent): void => {
        if (ev.key === 'Enter' && !ev.ctrlKey && !ev.metaKey) done();
      };
      again.addEventListener('click', done);
      window.addEventListener('keydown', onKey);
    });
  };

  /** A valid save on load: show where the player was and offer RESUME / NEW GAME. */
  const offer = async (saved: SaveData): Promise<boolean> => {
    seedLabel.textContent = `seed ${saved.seed}`;
    io.latch.take();
    const screen = new VdgScreen();
    new Quest({ screen, io, rng: new Mulberry32(saved.seed) }).restore(saved.state, saved.mem);
    renderer = new Renderer(canvas, screen);
    io.setInput({ kind: 'choice', keys: 'RN', labels: ['RESUME', 'NEW GAME'] });
    fit();
    for (;;) {
      const k = await io.waitKey();
      if (k === 'R' || k === '\r') return true;
      if (k === 'N') return false;
    }
  };

  void (async () => {
    const saved = parse(load(SAVE_KEY, ''));
    if (saved) {
      let resumed = false;
      try {
        if (await offer(saved)) {
          resumed = true;
          await play(saved);
        }
      } catch (e) {
        // A save that cannot even be shown: forget it and start fresh.
        console.error(e);
      }
      if (!resumed) {
        remove(SAVE_KEY);
        await play();
      }
    }
    for (;;) await play();
  })();
}

function start(): void {
  const app = document.getElementById('app');
  if (!app) return;
  if (!new URLSearchParams(location.search).has('demo')) {
    startGame(app);
    return;
  }
  const canvas = el('canvas', 'screen');
  const buttons = el('div', 'buttons');
  const toolbar = el('div', 'toolbar');
  const status = el('div', 'status', 'Last key: (none)');
  app.append(canvas, buttons, toolbar, status);

  const show = (k: string): void => {
    status.textContent = `Last key: ${printable(k)}`;
  };
  const io = new BrowserIo({ buttonsEl: buttons, onButton: show });

  const speed = el('button', 'tool', 'Classic');
  speed.addEventListener('click', () => {
    io.speed = io.speed === 2 ? 1 : 2;
    speed.textContent = io.speed === 2 ? 'Snappy (2x)' : 'Classic';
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
