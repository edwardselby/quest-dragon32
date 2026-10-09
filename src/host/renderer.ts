// T2 owns this file. Draws Screen.mem onto a canvas; redraws when version changes.
import type { Screen } from '../contract';

export class Renderer {
  constructor(canvas: HTMLCanvasElement, screen: Screen) {
    void canvas;
    void screen;
  }
  /** Redraw if the screen version changed. Call from requestAnimationFrame. */
  frame(): void {
    throw new Error('not implemented');
  }
}
