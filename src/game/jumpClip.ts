/** Phased one-shot jump. Times are seconds. */

export type JumpSample = {
  bob: number;
  extraFwd: number;
  leanX: number;
  lLeg: number;
  rLeg: number;
  lArm: number;
  rArm: number;
  lArmZ: number;
  rArmZ: number;
  torsoX: number;
  headX: number;
};

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeIn(t: number) {
  return t * t;
}

function easeOut(t: number) {
  return 1 - (1 - t) * (1 - t);
}

function span(t: number, a: number, b: number) {
  return clamp01((t - a) / Math.max(0.0001, b - a));
}

export function jumpDuration(jumpTravel: number) {
  if (jumpTravel <= 0.5) return 0.5;
  if (jumpTravel < 3.6) return 1.05;
  if (jumpTravel < 5.2) return 1.48;
  return 1.38;
}

export function sampleJump(age: number, jumpTravel: number, jumpPower: number): JumpSample {
  if (jumpTravel <= 0.5) return sampleHurdle(age);
  if (jumpTravel < 3.6) return sampleLong(age, jumpTravel, jumpPower);
  if (jumpTravel < 5.2) return sampleFlop(age, jumpTravel, jumpPower);
  return sampleVault(age, jumpTravel, jumpPower);
}

function sampleHurdle(age: number): JumpSample {
  const dur = 0.5;
  const t = Math.min(age, dur);
  const p0 = 0.09;
  const p1 = 0.2;
  const p2 = 0.34;
  let bob = 0;
  let leanX = 0;
  let lLeg = 0;
  let rLeg = 0;
  let lArm = 0.15;
  let rArm = 0.15;
  if (t < p0) {
    const u = easeIn(t / p0);
    bob = -0.22 * u;
    leanX = 0.18 * u;
    lLeg = 0.85 * u;
    rLeg = 0.75 * u;
    lArm = 0.4 * u;
    rArm = 0.5 * u;
  } else if (t < p1) {
    const u = easeOut(span(t, p0, p1));
    bob = lerp(-0.22, 0.72, u);
    leanX = lerp(0.18, -0.28, u);
    lLeg = lerp(0.85, -1.05, u);
    rLeg = lerp(0.75, -0.9, u);
    lArm = lerp(0.4, -1.45, u);
    rArm = lerp(0.5, -1.35, u);
  } else if (t < p2) {
    const u = span(t, p1, p2);
    bob = 0.72 * Math.sin((1 - u) * (Math.PI / 2));
    leanX = lerp(-0.28, 0.05, u);
    lLeg = lerp(-1.05, 0.35, u);
    rLeg = lerp(-0.9, 0.4, u);
    lArm = lerp(-1.45, 0.2, u);
    rArm = lerp(-1.35, 0.15, u);
  } else {
    const u = easeOut(span(t, p2, dur));
    bob = lerp(0, -0.12, Math.sin(u * Math.PI));
    leanX = 0.12 * (1 - u);
    lLeg = 0.25 * (1 - u);
    rLeg = 0.2 * (1 - u);
  }
  return {
    bob,
    extraFwd: 0,
    leanX,
    lLeg,
    rLeg,
    lArm,
    rArm,
    lArmZ: 0.12,
    rArmZ: -0.12,
    torsoX: leanX * 0.35,
    headX: leanX * 0.2,
  };
}

function sampleLong(age: number, jumpTravel: number, jumpPower: number): JumpSample {
  const dur = 1.05;
  const t = Math.min(age, dur);
  const h = 0.55 + Math.min(1.1, Math.max(0.6, jumpPower) * 0.28);
  const p0 = 0.16;
  const p1 = 0.32;
  const p2 = 0.72;
  let bob = 0;
  let extraFwd = 0;
  let leanX = -0.12;
  let lLeg = 0;
  let rLeg = 0;
  let lArm = -0.4;
  let rArm = 0.2;
  if (t < p0) {
    const u = easeIn(t / p0);
    bob = -0.3 * u;
    extraFwd = 0;
    leanX = 0.2 * u;
    lLeg = 0.9 * u;
    rLeg = 0.7 * u;
    lArm = 0.5 * u;
    rArm = 0.7 * u;
  } else if (t < p1) {
    const u = easeOut(span(t, p0, p1));
    bob = lerp(-0.3, h * 0.7, u);
    extraFwd = 0.12 * jumpTravel * u;
    leanX = lerp(0.2, -0.32, u);
    lLeg = lerp(0.9, -1.0, u);
    rLeg = lerp(0.7, -0.35, u);
    lArm = lerp(0.5, -1.5, u);
    rArm = lerp(0.7, -1.2, u);
  } else if (t < p2) {
    const u = span(t, p1, p2);
    bob = h * Math.sin((1 - u * 0.15) * (Math.PI / 2));
    extraFwd = (0.12 + 0.7 * easeOut(u)) * jumpTravel;
    leanX = -0.28;
    lLeg = lerp(-1.0, -0.4, u);
    rLeg = lerp(-0.35, 0.25, u);
    lArm = -1.3;
    rArm = -1.05;
  } else {
    const u = easeIn(span(t, p2, dur));
    bob = lerp(h * 0.85, -0.08, u);
    extraFwd = lerp(0.82, 1, u) * jumpTravel;
    leanX = lerp(-0.28, 0.35, u);
    lLeg = lerp(-0.4, 0.55, u);
    rLeg = lerp(0.25, 0.65, u);
    lArm = lerp(-1.3, 0.35, u);
    rArm = lerp(-1.05, 0.4, u);
  }
  return {
    bob,
    extraFwd,
    leanX,
    lLeg,
    rLeg,
    lArm,
    rArm,
    lArmZ: 0.2,
    rArmZ: -0.15,
    torsoX: leanX * 0.4,
    headX: Math.max(0, -leanX) * 0.25,
  };
}

function sampleFlop(age: number, jumpTravel: number, jumpPower: number): JumpSample {
  const dur = 1.48;
  const t = Math.min(age, dur);
  const h = 1.35 + Math.min(1.7, Math.max(0.9, jumpPower) * 0.55);
  const p0 = 0.2;
  const p1 = 0.36;
  const p2 = 0.82;
  const p3 = 1.16;
  let bob = 0;
  let extraFwd = 0;
  let leanX = 0;
  let lLeg = 0;
  let rLeg = 0;
  let lArm = 0.15;
  let rArm = 0.15;
  let lArmZ = 0.12;
  let rArmZ = -0.12;
  let torsoX = 0;
  let headX = 0;

  if (t < p0) {
    const u = easeIn(t / p0);
    bob = -0.45 * u;
    extraFwd = 0;
    leanX = 0.28 * u;
    lLeg = 1.05 * u;
    rLeg = 0.95 * u;
    lArm = 0.65 * u;
    rArm = 0.95 * u;
    torsoX = 0.45 * u;
    headX = 0.25 * u;
  } else if (t < p1) {
    const u = easeOut(span(t, p0, p1));
    bob = lerp(-0.45, h * 0.5, u);
    extraFwd = 0.06 * jumpTravel * u;
    leanX = lerp(0.28, -0.38, u);
    lLeg = lerp(1.05, -1.2, u);
    rLeg = lerp(0.95, -0.45, u);
    lArm = lerp(0.65, -1.7, u);
    rArm = lerp(0.95, -1.45, u);
    torsoX = lerp(0.45, -0.15, u);
    headX = lerp(0.25, -0.1, u);
  } else if (t < p2) {
    const u = span(t, p1, p2);
    bob = h * (0.5 + 0.5 * Math.sin(Math.min(1, u * 1.05) * (Math.PI / 2)));
    extraFwd = (0.06 + 0.42 * easeOut(u)) * jumpTravel;
    leanX = lerp(-0.38, 1.2, easeIn(u));
    lLeg = lerp(-1.2, -0.25, u);
    rLeg = lerp(-0.45, 0.55, u);
    lArm = lerp(-1.7, -0.4, u);
    rArm = lerp(-1.45, 0.2, u);
    lArmZ = lerp(0.12, 0.85, u);
    rArmZ = lerp(-0.12, -0.55, u);
    torsoX = lerp(-0.15, 0.85, u);
    headX = lerp(-0.1, 0.55, u);
  } else if (t < p3) {
    const u = easeIn(span(t, p2, p3));
    bob = lerp(h, 0.42, u);
    extraFwd = (0.48 + 0.42 * u) * jumpTravel;
    leanX = lerp(1.2, 1.48, u);
    lLeg = lerp(-0.25, 0.2, u);
    rLeg = lerp(0.55, 0.35, u);
    lArm = lerp(-0.4, 0.5, u);
    rArm = lerp(0.2, 0.65, u);
    torsoX = lerp(0.85, 1.05, u);
    headX = lerp(0.55, 0.35, u);
  } else {
    const u = easeOut(span(t, p3, dur));
    const squash = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.12;
    bob = 0.38 - squash;
    extraFwd = jumpTravel;
    leanX = lerp(1.48, 1.22, u);
    lLeg = 0.15;
    rLeg = 0.2;
    lArm = 0.45;
    rArm = 0.55;
    torsoX = lerp(1.05, 0.7, u);
    headX = 0.2;
  }

  return { bob, extraFwd, leanX, lLeg, rLeg, lArm, rArm, lArmZ, rArmZ, torsoX, headX };
}

function sampleVault(age: number, jumpTravel: number, jumpPower: number): JumpSample {
  const dur = 1.38;
  const t = Math.min(age, dur);
  const h = 2.05 + Math.min(1.8, Math.max(0.8, jumpPower) * 0.42);
  const p0 = 0.16;
  const p1 = 0.38;
  const p2 = 0.78;
  const p3 = 1.08;
  let bob = 0;
  let extraFwd = 0;
  let leanX = 0;
  let lLeg = 0;
  let rLeg = 0;
  let lArm = 0.2;
  let rArm = 0.2;
  let lArmZ = 0.1;
  let rArmZ = -0.1;
  let torsoX = 0;
  let headX = 0;

  if (t < p0) {
    const u = easeIn(t / p0);
    bob = -0.28 * u;
    extraFwd = 0.08 * jumpTravel * u;
    leanX = 0.35 * u;
    lLeg = 1.1 * u;
    rLeg = 0.9 * u;
    lArm = -1.6 * u;
    rArm = -1.8 * u;
    torsoX = 0.5 * u;
  } else if (t < p1) {
    const u = easeOut(span(t, p0, p1));
    bob = lerp(-0.28, h * 0.72, u);
    extraFwd = lerp(0.08, 0.48, u) * jumpTravel;
    leanX = lerp(0.35, -0.95, u);
    lLeg = lerp(1.1, -0.35, u);
    rLeg = lerp(0.9, -1.15, u);
    lArm = lerp(-1.6, -2.1, u);
    rArm = lerp(-1.8, -2.2, u);
    lArmZ = lerp(0.1, 0.7, u);
    rArmZ = lerp(-0.1, -0.7, u);
    torsoX = lerp(0.5, -0.55, u);
    headX = lerp(0, -0.35, u);
  } else if (t < p2) {
    const u = span(t, p1, p2);
    bob = h * (0.72 + 0.28 * Math.sin(Math.min(1, u) * (Math.PI / 2)));
    extraFwd = lerp(0.48, 0.78, easeOut(u)) * jumpTravel;
    leanX = lerp(-0.95, 0.85, u);
    lLeg = lerp(-0.35, 0.55, u);
    rLeg = lerp(-1.15, -0.2, u);
    lArm = lerp(-2.1, -0.4, u);
    rArm = lerp(-2.2, 0.2, u);
    torsoX = lerp(-0.55, 0.7, u);
    headX = lerp(-0.35, 0.45, u);
  } else if (t < p3) {
    const u = easeIn(span(t, p2, p3));
    bob = lerp(h, 0.55, u);
    extraFwd = lerp(0.78, 0.94, u) * jumpTravel;
    leanX = lerp(0.85, 0.4, u);
    lLeg = lerp(0.55, 0.25, u);
    rLeg = lerp(-0.2, 0.35, u);
    lArm = lerp(-0.4, 0.35, u);
    rArm = 0.25;
    torsoX = lerp(0.7, 0.2, u);
    headX = lerp(0.45, 0.15, u);
  } else {
    const u = easeOut(span(t, p3, dur));
    bob = lerp(0.55, -0.06, u);
    extraFwd = jumpTravel;
    leanX = lerp(0.4, 0.12, u);
    lLeg = 0.2;
    rLeg = 0.35;
    lArm = 0.4;
    rArm = 0.25;
    torsoX = 0.1;
  }

  return { bob, extraFwd, leanX, lLeg, rLeg, lArm, rArm, lArmZ, rArmZ, torsoX, headX };
}
