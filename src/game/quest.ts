// T3 owns this file. The port of QUEST.bas. See docs/porting-notes.md.
import type { GameEnv, GameResult } from '../contract';
import { val } from '../basic/num';
import { battle, tower } from './battle';
import { D$, MSG, O_DATA } from './data';
import { BasicError, clearStatus, deathCheck, GameEnd, getChoice, pause, R } from './io-helpers';
import { inventory, search, use } from './inventory';
import { city } from './market';
import { drawMap, drawPlayerAndSites, generateWorld, peek, poke, speed } from './map';
import { newState, type G, type GameState } from './state';

export class Quest implements G {
  s: GameState = newState();
  /** Fixed (default): every FIX(Bn) applied. Classic (false): the 1981 listing, bugs and all. */
  fixed = true;
  /** Called at the top of every WHAT NOW SIRE? prompt (1008). */
  onCheckpoint?: () => void; // save system (T7)

  constructor(public readonly env: GameEnv) {}

  /** The BASIC variables. Tests mutate this directly. */
  get state(): GameState {
    return this.s;
  }

  /** Lines 10-15 and 13000-14200. */
  async title(): Promise<void> {
    const sc = this.env.screen;
    // 10
    this.s = newState();
    sc.cls();
    // 11
    this.titleScreen();
    // 15  (the original churns RND while it waits; the port just waits)
    this.env.io.setInput({ kind: 'continue', label: 'ENTER' });
    await this.env.io.waitKey();
  }

  /** 13000-14200. */
  private titleScreen(): void {
    const s = this.s;
    const sc = this.env.screen;
    // 13000
    sc.printAt(32, '********************************');
    // 13100  (32 characters ending at 511: the screen scrolls, B21)
    sc.printAt(480, '********************************');
    // 13200
    for (s.X = 32; s.X <= 448; s.X += 32) {
      // 13300
      sc.printAt(s.X, '*');
      sc.printAt(s.X + 31, '*');
      // 13350
    }
    // 13400
    sc.printAt(224, '********************************');
    // 13500
    sc.printAt(77, 'QUEST');
    // 13600
    sc.printAt(108, '*******');
    // 13700
    sc.printAt(134, 'A DIFFERENT KIND OF');
    // 13800
    sc.printAt(171, 'ADVENTURE');
    // 13900
    sc.printAt(290, 'COPYRIGHT 1981 R.J.RETELLE/');
    // 14000
    sc.printAt(322, 'AARDVARK TECHNICAL SERVICES');
    // 14100
    sc.printAt(354, 'LICENSED TO DRAGON DATA');
    // 14150
    sc.printAt(425, '-PRESS ENTER-');
    // 14200
  }

  /** Lines 20-120: new game. */
  async init(): Promise<void> {
    const s = this.s;
    const sc = this.env.screen;
    // 20
    sc.cls();
    s.C = 991;
    s.O[17][1] = R(this, 155) + 100;
    s.SP = R(this, 6);
    s.ST = R(this, 10);
    s.CH = R(this, 6);
    s.M = 10;
    s.MC = 6;
    s.PL = 480;
    s.L = 32;
    s.BQ = 223;
    s.S1 = s.BQ;
    // 30
    s.D$ = MSG.D$;
    s.W$ = MSG.W$;
    s.E$ = MSG.E$;
    s.H$ = MSG.H$;
    s.M$ = MSG.M$;
    s.Y$ = MSG.Y$;
    s.R$ = MSG.R$;
    // 70  (D$() and O$() are the constant tables in data.ts)
    for (s.I = 1; s.I <= 17; s.I++) {
      for (s.J = 2; s.J <= 4; s.J++) s.O[s.I][s.J] = O_DATA[s.I][s.J - 2];
    }
    // 83-110
    generateWorld(this);
    // 120
    s.F1 = 1;
    await inventory(this, 3030);
    speed(this);
  }

  /** Puts a saved game back: the variables and the 512 screen codes. Then loop(1008). */
  restore(state: GameState, mem: ArrayLike<number>): void {
    // save system (T7)
    if (mem.length !== 512) throw new RangeError(`restore: screen of ${mem.length} bytes`);
    this.s = state;
    for (let i = 0; i < 512; i++) this.env.screen.poke(1024 + i, mem[i]);
  }

  /** Lines 9000-9120. */
  drawMap(): void {
    drawMap(this);
  }

  /** The main GOTO state machine from label pc (default 1000). Catches END. */
  async loop(pc = 1000): Promise<GameResult> {
    try {
      for (;;) pc = await this.step(pc);
    } catch (e) {
      return this.ended(e);
    }
  }

  /** title + init + loop; catches GameEnd. */
  async run(): Promise<GameResult> {
    try {
      await this.title();
      await this.init();
      return await this.loop(1000);
    } catch (e) {
      return this.ended(e);
    }
  }

  /** END (GameEnd) or a Classic BASIC error (BasicError) as a GameResult; anything else rethrown. */
  private ended(e: unknown): GameResult {
    if (e instanceof BasicError) return { outcome: 'error', error: { code: e.code, line: e.line }, turns: this.s.EG };
    if (e instanceof GameEnd) return { outcome: e.outcome, turns: this.s.EG };
    throw e;
  }

  /** Runs from label pc to the next GOTO into the main loop; returns its target. */
  private async step(pc: number): Promise<number> {
    const s = this.s;
    const sc = this.env.screen;
    switch (pc) {
      case 1000:
        deathCheck(this);
        s.EG = s.EG + 1;
        if (s.DF) return 1008;
      // falls through
      case 1004:
        s.Q = 1;
        s.F1 = 1;
        await inventory(this, 3030);
        speed(this);
        if (s.TW <= s.M * 100) return 1008;
        // 1005
        clearStatus(this);
        sc.printAt(s.PL, 'CARRYING TOO MUCH!');
        await pause(this, 10000);
        await inventory(this, 3000);
        drawMap(this);
        return 1000;
      case 1008: {
        this.onCheckpoint?.(); // save system (T7)
        clearStatus(this);
        sc.printAt(s.PL, 'WHAT NOW SIRE?');
        s.A$ = 'IUNSEW';
        // 1009
        do await getChoice(this);
        while (s.Q === 0);
        // 1020  FIX(B6): the command lives in its own variable; USE/inventory may change Q
        // (was: Q left as an item number moved you N/S/E/W at 1030-1066)
        let cmd = s.Q;
        if (cmd === 1) await inventory(this, 3000);
        else if (cmd === 2) await use(this);
        // Classic: 1020 ONQ GOSUB3000,5000:IFQ=1 ORQ=2THENGOSUB9000 and 1030-1066 read the
        // Q the GOSUB left behind (after USE, the item number: 3-6 move N/S/E/W)
        if (!this.fixed) cmd = s.Q;
        if (cmd === 1 || cmd === 2) drawMap(this);
        // 1030
        if (cmd === 5 && s.B < 32) s.B = s.B + 1;
        // 1040
        if (cmd === 4 && s.A < 15) s.A = s.A + 1;
        // 1050
        if (cmd === 6 && s.B > 1) s.B = s.B - 1;
        // 1060
        if (cmd === 3 && s.A > 1) s.A = s.A - 1;
        // 1065
        if (!(s.A !== 8 || s.O[2][1] > 0)) {
          // 1066
          clearStatus(this);
          sc.printAt(s.PL, "YOUR MEN CAN'T SWIM!");
          await pause(this, 10000);
          s.A = s.A - 1;
          if (cmd === 3) s.A = s.A + 2;
          // 1067
          return 1000;
        }
        // 1070
        s.F = s.F + 1;
        s.P = s.O[15][1] - s.M / 2;
        if (s.F < 10) return 1084;
        s.F = 0;
        // 1076
        s.O[15][1] = s.P;
        if (s.P < s.M) {
          clearStatus(this);
          sc.printAt(s.PL, 'FOOD LOW!');
          await pause(this, 10000);
          if (s.O[15][1] < 0) s.O[15][1] = 0;
        }
        // 1080
        if (s.P < s.M / 2) {
          s.P = R(this, s.M / 3);
          clearStatus(this);
          sc.printAt(s.PL, s.P, 'MEN DIED!');
          s.M = s.M - s.P;
          await pause(this, 10000);
        }
        return 1084;
      }
      case 1084:
        s.MC = s.MC + 1;
        for (s.I = 1; s.I <= 28; s.I++) {
          if (s.A === s.D[s.I][2])
            if (s.B === s.D[s.I][3]) {
              poke(this, s.N, s.S1);
              return 7000;
            }
        }
        // 1090
        poke(this, s.N, s.S1);
        s.N = s.C + s.A * s.L + s.B;
        if (peek(this, s.N) !== 207) s.S1 = peek(this, s.N);
        // 1100
        s.DF = 0;
        s.SWF = 0;
        s.MF = 0;
        // FIX(B5): leaving a site forgets it (was: USE could enter it from anywhere)
        // Classic: 1100 DF=0:SWF=0:MF=0:... -- Z is left as it was
        if (this.fixed) s.Z = 0;
        clearStatus(this);
        sc.printAt(s.PL, 'YOU ARE IN THE ');
        s.B$ = 'WILDERNESS';
        if (s.A === 8) s.B$ = 'RIVER';
        // 1120
        if (s.B > 18)
          if (s.A < 8) {
            s.B$ = 'MOUNTAINS';
            s.MF = 1;
            s.F = s.F + 0.5;
          }
        // 1130
        if (s.S1 === 125) {
          s.B$ = 'SWAMP';
          s.SWF = 1;
        }
        // 1140
        if (s.S1 === 220) {
          sc.print('SHADOW OF');
          await pause(this, 10006);
          sc.printAt(s.PL, "THE DREADED MORLOCK'S TOWER!");
          await pause(this, 10006);
          return tower(this); // 6000
        }
        // 1150  (FOR without NEXT: each FOR runs its body once, B12)
        await this.env.io.sound(10, 1);
        s.J = 0;
        await this.env.io.sound(10, 1);
        s.J = 0;
        await this.env.io.sound(7, 2);
        // 1170
        sc.print(s.B$);
        poke(this, s.N, 207);
        drawPlayerAndSites(this);
        // 1200
        s.BT = 0;
        for (s.X = 1; s.X <= 28; s.X++) {
          if (Math.abs(s.A - s.D[s.X][2]) > 2) continue; // 1290
          // 1210
          if (Math.abs(s.B - s.D[s.X][3]) > 2) continue;
          // 1220
          if (s.D[s.X][4] === 1) s.D[s.X][4] = 0;
          // 1230
          for (s.Y = 1; s.Y <= 9; s.Y++) {
            if (val(D$[s.Y]) !== s.D[s.X][1]) continue; // 1280
            // 1260
            if (s.Y > 5) s.BT = s.Y;
            // 1270
            clearStatus(this);
            sc.printAt(s.PL, D$[s.Y].slice(3), ' NEAR');
            await pause(this, 10000);
            break; // GOTO 1290
          }
          // 1290
        }
        // 1291
        if (s.A > 12)
          if (s.B > 22) {
            clearStatus(this);
            sc.printAt(s.PL, 'CITADEL NEAR');
            await pause(this, 10000);
          }
        // 1300
        hazards: {
          if (s.SWF)
            if (R(this, 100) < 50) {
              clearStatus(this);
              sc.printAt(s.PL, '2 MEN ARE STUCK IN QUICKSAND!');
              s.M = s.M - 2;
              s.DF = 1;
              await pause(this, 10000);
              break hazards; // GOTO 1319
            }
          // 1305
          if (s.MF)
            if (R(this, 100) < 50) {
              clearStatus(this);
              sc.printAt(s.PL, '2 MEN FELL INTO A DEEP RAVINE!');
              s.M = s.M - 2;
              s.DF = 1;
              await pause(this, 10000);
            }
        }
        // 1319
        if (s.BT) return 1000;
        // 1320
        s.BC = s.BC + 1;
        if (s.BC < 3) return 1000;
        return 1330;
      case 1330:
        s.BC = 0;
        for (s.J = 23; s.J <= 28; s.J++) {
          if (s.D[s.J][4] === 0) {
            s.D[s.J][4] = 1;
            sc.poke(s.C + s.D[s.J][3] + s.D[s.J][2] * s.L, s.BQ);
          }
          relocate: for (;;) {
            // 1340
            s.X = R(this, 15);
            s.Y = R(this, 32);
            if (s.X === 8) continue relocate;
            // 1350
            for (s.ZZ = 1; s.ZZ <= 28; s.ZZ++) {
              if (s.X === s.D[s.ZZ][2]) if (s.Y === s.D[s.ZZ][3]) if (s.J !== s.ZZ) continue relocate;
            }
            break;
          }
          // 1360
          s.D[s.J][2] = s.X;
          s.D[s.J][3] = s.Y;
        }
        if (s.EX > 0)
          if (R(this, 100) > 80) {
            s.J = R(this, 6) + 22;
            s.D[s.J][2] = s.A;
            s.D[s.J][3] = s.B;
            return 1084;
          }
        // 1370
        s.N = s.C + s.B + s.A * s.L;
        poke(this, s.N, 207);
        return 1000;
      case 7000: {
        s.AL = s.I;
        s.P = s.D[s.I][1];
        for (s.Z = 1; s.Z <= 9; s.Z++) if (s.P === val(D$[s.Z])) break;
        if (s.Z > 9) return 1000; // NEXT exhausted: GOTO 1000
        // 7010
        s.SU = 0;
        if (s.Z > 5) return battle(this, 7300);
        // 7020
        clearStatus(this);
        sc.printAt(s.PL, "YOU'VE COME TO A ", D$[s.Z].slice(3));
        await pause(this, 10000);
        switch (s.Z) {
          case 1: // 7040
            sc.printAt(s.PL, 'THE WAY IS BARRED BY A STOUT,');
            await pause(this, 10005);
            sc.printAt(s.PL, 'DOOR WITH AN IRON LOCK!      ');
            await pause(this, 10005);
            return 1000;
          case 2: // 7060
            sc.printAt(s.PL, 'THE ENTRANCE IS FILLED WITH');
            await pause(this, 10005);
            clearStatus(this);
            sc.printAt(s.PL, 'DRIFTED SAND!');
            await pause(this, 10005);
            return 1000;
          case 3: // 7080
            sc.printAt(s.PL, "IT'S TOO DARK TO SEE!");
            await pause(this, 10005);
            return 1000;
          case 4: // 7090
            sc.printAt(s.PL, "THERE'S NO VISIBLE ENTRANCE!");
            await pause(this, 10005);
            return 1000;
          default: // 7100
            await city(this);
            return 1000;
        }
      }
      case 5100:
        // 7930 GOTO 5100 from an encounter entered by GOTO (1084 -> 7000, or the tower) with
        // a stale SF: Classic B4. Not inside GOSUB 5000, so leaving is ?RG ERROR IN 5130.
        // In Fixed mode only after a Classic-to-Fixed flip: visit the site, then go on.
        await search(this, false);
        drawMap(this);
        return 1000;
      default:
        throw new Error(`loop: no label ${pc}`);
    }
  }
}
