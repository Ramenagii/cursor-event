export const DASH_KEYS = {
  left: ["KeyA", "KeyJ"] as const,
  right: ["KeyD", "KeyL"] as const,
};

export type DashRunner = {
  pos: number;
  spd: number;
  stun: number;
  lastAt: number;
  expect: 0 | 1 | -1;
  combo: number;
  jumpedAt: number;
  cleared: number;
};

export function freshRunner(): DashRunner {
  return { pos: 0, spd: 0, stun: 0, lastAt: 0, expect: -1, combo: 0, jumpedAt: 0, cleared: 0 };
}

export function playerFromDashKey(code: string): { player: 0 | 1; foot: 0 | 1 } | null {
  if (code === "KeyA") return { player: 0, foot: 0 };
  if (code === "KeyD") return { player: 0, foot: 1 };
  if (code === "KeyJ") return { player: 1, foot: 0 };
  if (code === "KeyL") return { player: 1, foot: 1 };
  return null;
}

export function playerFromLiftKey(code: string): 0 | 1 | -1 {
  if (code === "KeyW") return 0;
  if (code === "KeyI") return 1;
  return -1;
}

export function playerFromPutKey(code: string): 0 | 1 | -1 {
  if (code === "KeyS") return 0;
  if (code === "KeyK") return 1;
  return -1;
}

/** Alternate feet. Same foot or spam = stumble. Sweet rhythm = bigger stride. */
export function stepDash(r: DashRunner, foot: 0 | 1, now: number): { stumble: boolean; next: 0 | 1 } {
  const dt = now - r.lastAt;
  r.lastAt = now;
  if (r.stun > 0) return { stumble: false, next: r.expect === 0 ? 0 : 1 };

  const wrongFoot = r.expect !== -1 && foot !== r.expect;
  const spam = dt > 0 && dt < 75;
  if (wrongFoot || spam) {
    r.stun = 0.75;
    r.spd = 0;
    r.combo = 0;
    r.expect = -1;
    return { stumble: true, next: 0 };
  }

  const rhythm = dt > 95 && dt < 210;
  r.combo = rhythm ? Math.min(8, r.combo + 1) : Math.max(0, r.combo - 1);
  const boost = 7 + r.combo * 1.4 + (rhythm ? 4 : 0);
  r.spd = Math.min(42, r.spd + boost);
  r.expect = (1 - foot) as 0 | 1;
  return { stumble: false, next: r.expect };
}

export function liftScoreFromCharge(charge: number): number {
  if (charge >= 100) return 0;
  if (charge >= 67 && charge <= 73) return 100;
  return Math.max(0, 100 - Math.abs(70 - charge) * 3.4);
}

export const PUT_SWEET = { lo: 57, hi: 63 };
export const PUT_BLOW = 88;

export function putDistanceFromCharge(charge: number): number {
  if (charge >= PUT_BLOW) return 6;
  if (charge >= PUT_SWEET.lo && charge <= PUT_SWEET.hi) return 100;
  return Math.max(8, 100 - Math.abs(60 - charge) * 2.6);
}

export const JAV_SWEET = { lo: 54, hi: 60 };
export const JAV_BLOW = 86;

export function javelinDistanceFromCharge(charge: number): number {
  if (charge >= JAV_BLOW) return 9;
  if (charge >= JAV_SWEET.lo && charge <= JAV_SWEET.hi) return 90;
  return Math.max(10, 90 - Math.abs(57 - charge) * 2.4);
}

export const HAMMER_SWEET = { lo: 63, hi: 69 };
export const HAMMER_BLOW = 90;

export function hammerDistanceFromCharge(charge: number): number {
  if (charge >= HAMMER_BLOW) return 5;
  if (charge >= HAMMER_SWEET.lo && charge <= HAMMER_SWEET.hi) return 80;
  return Math.max(6, 80 - Math.abs(66 - charge) * 2.5);
}

export function vaultScoreFromCharge(charge: number): number {
  if (charge >= 100) return 0;
  if (charge >= 66 && charge <= 72) return 6.0;
  return Math.max(0, 6 - Math.abs(69 - charge) * 0.14);
}

export function oscillateCharge(now: number, speed: number): number {
  return 50 + Math.sin(now * speed) * 50;
}

export function archeryScore(charge: number): number {
  const d = Math.abs(50 - charge);
  if (d <= 3) return 10;
  if (d <= 7) return 8;
  if (d <= 14) return 5;
  if (d <= 24) return 3;
  return 1;
}

export function highJumpScore(charge: number): number {
  const d = Math.abs(50 - charge);
  if (d <= 4) return 2.3;
  if (d <= 8) return 2.0;
  if (d <= 16) return 1.6;
  return 1.2;
}

export const HURDLE_MARKS = [22, 42, 62, 82];

/** Jump counts for a hurdle from 12m before the bar to 6m after. */
export function markHurdleJump(r: DashRunner) {
  for (let i = 0; i < HURDLE_MARKS.length; i++) {
    const m = HURDLE_MARKS[i];
    if (r.pos >= m - 12 && r.pos < m + 6) r.cleared |= 1 << i;
  }
}

/** Clip once past a bar that was never jumped. Marks it done so stun cannot loop. */
export function hurdleClip(r: DashRunner): boolean {
  for (let i = 0; i < HURDLE_MARKS.length; i++) {
    if (r.cleared & (1 << i)) continue;
    if (r.pos >= HURDLE_MARKS[i] + 6) {
      r.cleared |= 1 << i;
      return true;
    }
  }
  return false;
}

export function longJumpDist(spd: number, board: number): number {
  const takeoff = Math.max(0, 1 - Math.abs(board - 78) / 22);
  const dump = board >= 96;
  if (dump) return Math.max(1, spd * 0.08);
  return Math.max(2, spd * (0.55 + takeoff * 1.4));
}
