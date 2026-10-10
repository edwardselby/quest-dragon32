// Entry point: builds the host and runs the game (or the T2 demo screen with ?demo).
import { Mulberry32 } from '../basic/rnd';
import { VdgScreen } from '../basic/screen';
import { Quest } from '../game/quest';
import { BrowserIo, trackDown } from './browser-io';
import { buildDemoScreen } from './demo';
import { mapKey } from './keys';
import { MODE_KEY, modeLabel, parseMode, speedFor, type Mode } from './mode';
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
  const again = el('button', 'cap again', 'PLAY AGAIN');
  trackDown(again);
  again.hidden = true;
  const error = el('div', 'error');
  const side = el('div', 'side');
  side.append(buttons, again, toolbar, error);
  app.append(canvas, side);

  const io = new BrowserIo({ buttonsEl: buttons });
  // Classic / Fixed: the rules (Quest.fixed, read at every fix site) and the timing (io.speed).
  // Kept here because each game builds a new Quest; applied to it when built and on each click.
  let mode: Mode = parseMode(load(MODE_KEY, 'fixed'));
  let quest: Quest | null = null;
  const applyMode = (): void => {
    io.speed = speedFor(mode);
    if (quest) quest.fixed = mode === 'fixed';
  };
  applyMode();
  io.beeper.muted = load('quest.muted', '0') === '1';

  // Unlock audio on the first touch/press anywhere in the control area, before click fires.
  const unlockAudio = (): void => io.beeper.unlock();
  side.addEventListener('pointerdown', unlockAudio, { passive: true });
  side.addEventListener('touchstart', unlockAudio, { passive: true });

  const modeButton = el('button', 'cap tool');
  const mute = el('button', 'cap tool');
  trackDown(modeButton);
  trackDown(mute);
  const seedLabel = el('span', 'seed');
  const paint = (): void => {
    modeButton.textContent = modeLabel(mode);
    modeButton.title =
      mode === 'fixed' ? 'Fixed: bug fixes on, 2x speed (click for Classic)' : 'Classic: the 1981 program, bugs and all, 1x speed (click for Fixed)';
    mute.textContent = io.beeper.muted ? 'Muted' : 'Sound on';
  };
  modeButton.addEventListener('click', () => {
    mode = mode === 'fixed' ? 'classic' : 'fixed';
    save(MODE_KEY, mode);
    applyMode();
    paint();
    modeButton.blur();
  });
  mute.addEventListener('click', () => {
    io.beeper.unlock();
    io.beeper.muted = !io.beeper.muted;
    save('quest.muted', io.beeper.muted ? '1' : '0');
    paint();
    mute.blur();
  });
  paint();
  toolbar.append(modeButton, mute, seedLabel);

  let renderer: Renderer | null = null;
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
  const SIDE_W = 340;
  const fit = (): void => {
    const cs = getComputedStyle(app);
    const padH = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padV = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    let availW: number;
    let availH: number;
    if (landscape.matches) {
      availH = window.innerHeight - padV - 8;
      availW = window.innerWidth - padH - SIDE_W - (parseFloat(cs.columnGap) || 12) - 16;
    } else {
      const gap = parseFloat(cs.rowGap) || 0;
      availH = window.innerHeight - padV - side.offsetHeight - gap - 8;
      availW = window.innerWidth - padH;
    }
    const raw = Math.min(availW / PIXEL_W, availH / PIXEL_H);
    const m = Math.floor(raw) >= 2 ? Math.floor(raw) : Math.max(1, raw);
    canvas.style.width = `${PIXEL_W * m}px`;
    canvas.style.height = `${PIXEL_H * m}px`;
  };
  landscape.addEventListener('change', fit);
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  const ro = new ResizeObserver(fit);
  ro.observe(side);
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
    const q = new Quest({ screen, io, rng });
    quest = q;
    applyMode();
    // Autosave at every WHAT NOW SIRE? prompt.
    q.onCheckpoint = () =>
      save(
        SAVE_KEY,
        serialize({ seed, rng: rng.getState(), savedAt: Date.now(), state: q.state, mem: Array.from(screen.mem) }),
      );
    try {
      // 'dead', 'won' or 'error' (Classic: a 1981 BASIC error, already printed on the screen)
      if (resume) {
        q.restore(resume.state, resume.mem);
        await q.loop(1008);
      } else {
        await q.run();
      }
    } catch (e) {
      error.textContent = `Error: ${e instanceof Error ? e.message : String(e)}`;
      console.error(e);
    }
    // The game is over (dead, won, a Classic BASIC error, or crashed): nothing to resume.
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
    quest = new Quest({ screen, io, rng: new Mulberry32(saved.seed) });
    applyMode();
    quest.restore(saved.state, saved.mem);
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

  const speed = el('button', 'tool', 'Speed 1x');
  speed.addEventListener('click', () => {
    io.speed = io.speed === 2 ? 1 : 2;
    speed.textContent = `Speed ${io.speed}x`;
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
