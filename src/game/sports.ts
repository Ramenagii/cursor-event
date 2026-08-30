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
};

export function freshRunner(): DashRunner {
  return { pos: 0, spd: 0, stun: 0, lastAt: 0, expect: -1, combo: 0, jumpedAt: 0 };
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
  if (charge >= 62 && charge <= 78) return 100;
  return Math.max(0, 100 - Math.abs(70 - charge) * 2);
}

export const PUT_SWEET = { lo: 52, hi: 68 };
export const PUT_BLOW = 92;

export function putDistanceFromCharge(charge: number): number {
  if (charge >= PUT_BLOW) return 6;
  if (charge >= PUT_SWEET.lo && charge <= PUT_SWEET.hi) return 100;
  return Math.max(8, 100 - Math.abs(60 - charge) * 1.7);
}

export const JAV_SWEET = { lo: 48, hi: 64 };
export const JAV_BLOW = 90;

export function javelinDistanceFromCharge(charge: number): number {
  if (charge >= JAV_BLOW) return 9;
  if (charge >= JAV_SWEET.lo && charge <= JAV_SWEET.hi) return 90;
  return Math.max(10, 90 - Math.abs(56 - charge) * 1.5);
}

export const HAMMER_SWEET = { lo: 58, hi: 74 };
export const HAMMER_BLOW = 94;

export function hammerDistanceFromCharge(charge: number): number {
  if (charge >= HAMMER_BLOW) return 5;
  if (charge >= HAMMER_SWEET.lo && charge <= HAMMER_SWEET.hi) return 80;
  return Math.max(6, 80 - Math.abs(66 - charge) * 1.6);
}

export function vaultScoreFromCharge(charge: number): number {
  if (charge >= 100) return 0;
  if (charge >= 60 && charge <= 76) return 6.0;
  return Math.max(0, 6 - Math.abs(68 - charge) * 0.08);
}

export function oscillateCharge(now: number, speed: number): number {
  return 50 + Math.sin(now * speed) * 50;
}

export function archeryScore(charge: number): number {
  const d = Math.abs(50 - charge);
  if (d <= 6) return 10;
  if (d <= 14) return 8;
  if (d <= 24) return 5;
  if (d <= 36) return 3;
  return 1;
}

export function highJumpScore(charge: number): number {
  const d = Math.abs(50 - charge);
  if (d <= 12) return 2.3;
  if (d <= 22) return 2.0;
  if (d <= 34) return 1.6;
  return 1.2;
}

export const HURDLE_MARKS = [22, 42, 62, 82];

export function hurdleHit(pos: number, jumpedAt: number, now: number): boolean {
  for (const m of HURDLE_MARKS) {
    if (pos >= m && pos < m + 3) {
      return now - jumpedAt > 420;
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
