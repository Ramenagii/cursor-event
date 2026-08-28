export const DASH_KEYS = {
  left: ["KeyA", "KeyJ"] as const,
  right: ["KeyD", "KeyL"] as const,
};

export const LIFT_KEYS = ["KeyW", "KeyI"] as const;

export type DashRunner = {
  pos: number;
  spd: number;
  stun: number;
  lastAt: number;
  expect: 0 | 1 | -1;
  combo: number;
};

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

export function playerFromPutKey(code: string): 0 | 1 | -1 {
  if (code === "KeyS") return 0;
  if (code === "KeyK") return 1;
  return -1;
}

/** Shot put: sweet 52–68. Overwind dumps it on your feet. */
export const PUT_SWEET = { lo: 52, hi: 68 };
export const PUT_BLOW = 92;

export function putDistanceFromCharge(charge: number): number {
  if (charge >= PUT_BLOW) return 6;
  if (charge >= PUT_SWEET.lo && charge <= PUT_SWEET.hi) return 100;
  return Math.max(8, 100 - Math.abs(60 - charge) * 1.7);
}
