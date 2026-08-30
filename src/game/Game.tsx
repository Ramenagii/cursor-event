"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sliceIndex, slicesFor, spinWheel, type Slice } from "./casino";
import { EVENT_IDS, EVENT_FAMILY, EVENTS, isEventId, remainingEvents, type EventId } from "./events";
import {
  archeryScore,
  freshRunner,
  hammerDistanceFromCharge,
  HAMMER_BLOW,
  HAMMER_SWEET,
  highJumpScore,
  hurdleClip,
  markHurdleJump,
  javelinDistanceFromCharge,
  JAV_BLOW,
  JAV_SWEET,
  liftScoreFromCharge,
  longJumpDist,
  oscillateCharge,
  playerFromDashKey,
  playerFromLiftKey,
  playerFromPutKey,
  putDistanceFromCharge,
  PUT_BLOW,
  PUT_SWEET,
  stepDash,
  vaultScoreFromCharge,
  type DashRunner,
} from "./sports";
import { jumpDuration } from "./jumpClip";
import type { Pose, Screen } from "./types";
import { World } from "./World";

const ROUNDS = EVENT_IDS.length;
const START_COINS = 12;
const DASH_LEN = 100;
const DASH_TIME = 14;
const SETTLE_MS = 1100;
const FLIGHT_MS = 1800;

export const P1 = { name: "BOLT-1", color: "#f97316" };
export const P2 = { name: "NUT-2", color: "#38bdf8" };

const HOLD_WI = EVENT_IDS.filter((id) => EVENT_FAMILY[id] === "holdWI");
const HOLD_SK = EVENT_IDS.filter((id) => EVENT_FAMILY[id] === "holdSK");
const OSC = EVENT_IDS.filter((id) => EVENT_FAMILY[id] === "osc");
const RACE = EVENT_IDS.filter((id) => EVENT_FAMILY[id] === "race");
const FLIGHT = HOLD_SK;

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function payout(rank: number, dist: number) {
  const place = rank === 1 ? 8 : 3;
  return place + Math.floor(dist / 20);
}

function emptyCharge() {
  return { charge: [0, 0], held: [false, false], locked: [false, false], score: [0, 0] };
}

function holdScore(id: EventId, charge: number): number {
  if (id === "lift") return liftScoreFromCharge(charge);
  if (id === "vault") return vaultScoreFromCharge(charge);
  if (id === "javelin") return javelinDistanceFromCharge(charge);
  if (id === "hammer") return hammerDistanceFromCharge(charge);
  return putDistanceFromCharge(charge);
}

function stillActing(r: DashRunner, now: number, finishLine: number) {
  if (r.pos >= finishLine) return false;
  if (r.spd > 1.2 || r.stun > 0) return true;
  return r.lastAt > 0 && now - r.lastAt < 320;
}

function sweetFor(id: EventId): { lo: number; hi: number; blow: number } {
  if (id === "javelin") return { ...JAV_SWEET, blow: JAV_BLOW };
  if (id === "hammer") return { ...HAMMER_SWEET, blow: HAMMER_BLOW };
  if (id === "lift" || id === "vault") return { lo: 67, hi: 73, blow: 100 };
  return { ...PUT_SWEET, blow: PUT_BLOW };
}

export function Game({
  bootEvent = null,
  bootPlay = false,
  bootStamp = null,
}: {
  bootEvent?: string | null;
  bootPlay?: boolean;
  bootStamp?: string | null;
}) {
  const boot = bootPlay && isEventId(bootEvent) ? bootEvent : null;
  const [screen, setScreen] = useState<Screen>(boot ?? "title");
  const [round, setRound] = useState(1);
  const [played, setPlayed] = useState<EventId[]>(() => (boot ? [boot] : []));
  const [coins, setCoins] = useState([START_COINS, START_COINS]);
  const [wager, setWager] = useState(0);
  const [slice, setSlice] = useState<Slice | null>(null);
  const [wheelSlices, setWheelSlices] = useState<Slice[]>(() => slicesFor(boot ? [boot] : []));
  const [wheelRot, setWheelRot] = useState(0);
  const [spinMsg, setSpinMsg] = useState("");
  const [lastPayout, setLastPayout] = useState([0, 0]);
  const [lastRanks, setLastRanks] = useState<[string, string]>(["", ""]);
  const [active, setActive] = useState<EventId>(boot ?? "dash");

  const [dashPos, setDashPos] = useState([0, 0]);
  const [dashSpd, setDashSpd] = useState([0, 0]);
  const [dashLeft, setDashLeft] = useState(DASH_TIME);
  const [poses, setPoses] = useState<[Pose, Pose]>(() => {
    if (!boot) return ["idle", "idle"];
    if (HOLD_WI.includes(boot)) return ["lift", "lift"];
    if (FLIGHT.includes(boot) || boot === "archery") return ["throw", "throw"];
    return ["idle", "idle"];
  });
  const [mashHint, setMashHint] = useState([false, false]);
  const [nextFoot, setNextFoot] = useState<[0 | 1 | -1, 0 | 1 | -1]>([-1, -1]);

  const [charge, setCharge] = useState([0, 0]);
  const [locked, setLocked] = useState([false, false]);
  const [score, setScore] = useState([0, 0]);
  const [thrown, setThrown] = useState([false, false]);
  const [dist, setDist] = useState([0, 0]);
  const [left, setLeft] = useState(() =>
    boot === "put" || boot === "javelin" ? 10 : boot === "longjump" ? 12 : boot === "highjump" || boot === "dash" || boot === "hurdles" ? 14 : 8,
  );
  const [hudHot, setHudHot] = useState(false);
  const [arena, setArena] = useState<Screen>(boot ?? "hub");

  const dashRef = useRef<[DashRunner, DashRunner]>([freshRunner(), freshRunner()]);
  const chargeRef = useRef(emptyCharge());
  const keys = useRef(new Set<string>());
  const finish = useRef<(a: number, b: number) => void>(() => {});
  const ended = useRef(false);
  const closing = useRef(false);
  const closeAt = useRef(0);
  const throwAt = useRef<[number, number]>([0, 0]);
  const flightAt = useRef(0);
  const oscArmedAt = useRef(0);
  const tapsLive = useRef(false);
  const activeRef = useRef<EventId>(boot ?? "dash");
  const skipBoot = useRef(!!boot);

  const maxBet = Math.min(coins[0], coins[1], 6);
  const leftSports = remainingEvents(played);

  const applyGamble = useCallback((s: Slice, bet: number) => {
    if (bet <= 0 || s.gamble === "none") return [0, 0];
    if (s.gamble === "jackpot") return [bet, bet];
    return [-bet, -bet];
  }, []);

  const endRound = useCallback((scores: [number, number], dists: [number, number], labels: [string, string]) => {
    const rank1 = scores[0] >= scores[1] ? 1 : 2;
    const rank2 = rank1 === 1 ? 2 : 1;
    const pay = [payout(rank1, dists[0]), payout(rank2, dists[1])];
    setLastPayout(pay);
    setLastRanks(labels);
    setCoins((c) => [c[0] + pay[0], c[1] + pay[1]]);
    setPoses((p) => {
      if (p[0] === "jump" || p[1] === "jump" || p[0] === "throw" || p[1] === "throw") return p;
      return [rank1 === 1 ? "win" : "sad", rank2 === 1 ? "win" : "sad"];
    });
    setScreen("round");
  }, []);

  finish.current = (a, b) => {
    const id = activeRef.current;
    if (RACE.includes(id)) {
      const s0 = a >= DASH_LEN ? 1000 + a : a;
      const s1 = b >= DASH_LEN ? 1000 + b : b;
      endRound([s0, s1], [Math.min(a, DASH_LEN), Math.min(b, DASH_LEN)], [
        a >= b ? "crossed / led" : "ate track",
        b > a ? "crossed / led" : "ate track",
      ]);
      return;
    }
    const unit = id === "archery" ? "pts" : id === "highjump" || id === "vault" || id === "lift" ? "" : "m";
    const fmt = (n: number) => (id === "highjump" || id === "vault" ? n.toFixed(2) : `${Math.round(n)}${unit}`);
    endRound([a, b], [a, b], [
      a >= b ? `better · ${fmt(a)}` : `worse · ${fmt(a)}`,
      b > a ? `better · ${fmt(b)}` : `worse · ${fmt(b)}`,
    ]);
  };

  const goEvent = useCallback((id: EventId) => {
    activeRef.current = id;
    setActive(id);
    setArena(id);
    setPlayed((p) => (p.includes(id) ? p : [...p, id]));
    ended.current = false;
    closing.current = false;
    closeAt.current = 0;
    throwAt.current = [0, 0];
    flightAt.current = 0;
    chargeRef.current = emptyCharge();
    dashRef.current = [freshRunner(), freshRunner()];
    keys.current.clear();
    oscArmedAt.current = performance.now() + 800;
    tapsLive.current = false;
    setCharge([0, 0]);
    setLocked([false, false]);
    setScore([0, 0]);
    setThrown([false, false]);
    setDist([0, 0]);
    setDashPos([0, 0]);
    setDashSpd([0, 0]);
    setNextFoot([-1, -1]);
    setDashLeft(DASH_TIME);
    setLeft(id === "put" || id === "javelin" ? 10 : id === "longjump" ? 12 : id === "highjump" ? 14 : 8);
    if (HOLD_WI.includes(id)) setPoses(["lift", "lift"]);
    else if (FLIGHT.includes(id) || id === "archery") setPoses(["throw", "throw"]);
    else setPoses(["idle", "idle"]);
    setScreen(id);
  }, []);

  useEffect(() => {
    if (!(bootPlay && isEventId(bootEvent))) return;
    if (skipBoot.current) {
      skipBoot.current = false;
      return;
    }
    goEvent(bootEvent);
  }, [goEvent, bootPlay, bootEvent, bootStamp]);

  useEffect(() => {
    if (!OSC.includes(screen as EventId)) {
      tapsLive.current = false;
      setHudHot(false);
      return;
    }
    tapsLive.current = false;
    setHudHot(false);
    const t = window.setTimeout(() => {
      tapsLive.current = true;
      setHudHot(true);
    }, 800);
    return () => clearTimeout(t);
  }, [screen]);

  const flashStumble = (i: number) => {
    setMashHint((h) => {
      const n = [...h];
      n[i] = true;
      return n;
    });
    window.setTimeout(() => {
      setMashHint((h) => {
        const n = [...h];
        n[i] = false;
        return n;
      });
    }, 700);
  };

  const lockCharge = (i: 0 | 1, value: number) => {
    const C = chargeRef.current;
    if (C.locked[i]) return;
    C.held[i] = false;
    C.locked[i] = true;
    C.score[i] = value;
    setLocked((h) => {
      const n = [...h];
      n[i] = true;
      return n;
    });
    setScore((h) => {
      const n = [...h];
      n[i] = C.score[i];
      return n;
    });
    setDist((h) => {
      const n = [...h];
      n[i] = C.score[i];
      return n;
    });
    setThrown((h) => {
      const n = [...h];
      n[i] = FLIGHT.includes(activeRef.current) || activeRef.current === "archery";
      return n;
    });
    if (FLIGHT.includes(activeRef.current) || activeRef.current === "longjump") {
      throwAt.current[i] = performance.now();
    }
    if (FLIGHT.includes(activeRef.current)) {
      setPoses((p) => {
        const n: [Pose, Pose] = [...p];
        n[i] = C.score[i] < 12 ? "stumble" : "throw";
        return n;
      });
    }
  };

  const releaseHold = (i: 0 | 1) => {
    const C = chargeRef.current;
    if (C.locked[i] || !C.held[i]) return;
    lockCharge(i, holdScore(activeRef.current, C.charge[i]));
  };

  const tapOsc = (i: 0 | 1) => {
    if (!tapsLive.current || performance.now() < oscArmedAt.current) return;
    const C = chargeRef.current;
    if (C.locked[i]) return;
    const id = activeRef.current;
    lockCharge(i, id === "archery" ? archeryScore(C.charge[i]) : highJumpScore(C.charge[i]));
    setPoses((p) => {
      const n: [Pose, Pose] = [...p];
      if (id === "highjump") n[i] = C.score[i] >= 2 ? "jump" : "stumble";
      else n[i] = C.score[i] <= 1 ? "stumble" : "throw";
      return n;
    });
  };

  const applyFoot = useCallback((player: 0 | 1, foot: 0 | 1) => {
    if (ended.current || closing.current) return;
    const r = dashRef.current[player];
    if (r.pos >= DASH_LEN) return;
    const result = stepDash(r, foot, performance.now());
    setNextFoot((n) => {
      const copy: [0 | 1 | -1, 0 | 1 | -1] = [n[0], n[1]];
      copy[player] = result.stumble ? -1 : result.next;
      return copy;
    });
    if (result.stumble) flashStumble(player);
  }, []);

  const applyJump = useCallback((player: 0 | 1) => {
    if (ended.current || closing.current) return;
    const id = activeRef.current;
    const r = dashRef.current[player];
    if (id === "hurdles") {
      r.jumpedAt = performance.now();
      markHurdleJump(r);
      return;
    }
    if (id === "longjump") {
      const C = chargeRef.current;
      if (C.locked[player]) return;
      lockCharge(player, longJumpDist(r.spd, r.pos));
      r.spd = 0;
      setPoses((p) => {
        const n: [Pose, Pose] = [...p];
        n[player] = C.score[player] < 6 ? "stumble" : "jump";
        return n;
      });
    }
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      if (!isEventId(screen)) return;
      const dashHit = playerFromDashKey(e.code);
      if ((RACE.includes(screen) || screen === "longjump") && dashHit && !e.repeat) {
        e.preventDefault();
        applyFoot(dashHit.player, dashHit.foot);
      }
      const jump = playerFromLiftKey(e.code);
      if ((screen === "hurdles" || screen === "longjump") && (jump === 0 || jump === 1) && !e.repeat) {
        e.preventDefault();
        applyJump(jump);
      }
      if (OSC.includes(screen) && (jump === 0 || jump === 1) && !e.repeat) {
        e.preventDefault();
        tapOsc(jump);
      }
      if (HOLD_WI.includes(screen) && (jump === 0 || jump === 1)) chargeRef.current.held[jump] = !chargeRef.current.locked[jump];
      const put = playerFromPutKey(e.code);
      if (HOLD_SK.includes(screen) && (put === 0 || put === 1)) chargeRef.current.held[put] = !chargeRef.current.locked[put];
    };
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
      if (!isEventId(screen)) return;
      if (HOLD_WI.includes(screen)) {
        const i = playerFromLiftKey(e.code);
        if (i === 0 || i === 1) releaseHold(i);
      }
      if (HOLD_SK.includes(screen)) {
        const i = playerFromPutKey(e.code);
        if (i === 0 || i === 1) releaseHold(i);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [screen, applyFoot, applyJump]);

  useEffect(() => {
    if (!RACE.includes(screen as EventId) && screen !== "longjump") return;
    ended.current = false;
    closing.current = false;
    closeAt.current = 0;
    const start = performance.now();
    const limit = screen === "longjump" ? 12 : DASH_TIME;
    let last = start;
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const d = dashRef.current;
      const C = chargeRef.current;
      for (const i of [0, 1] as const) {
        const r = d[i];
        if (screen === "longjump" && C.locked[i]) {
          r.spd = 0;
          continue;
        }
        if (r.pos >= DASH_LEN) {
          r.pos = DASH_LEN;
          r.spd = 0;
          continue;
        }
        if (r.stun > 0) r.stun -= dt;
        r.spd = Math.max(0, r.spd - 14 * dt);
        if (r.stun <= 0) r.pos = Math.min(DASH_LEN, r.pos + r.spd * dt);
        if (screen === "hurdles" && r.stun <= 0 && hurdleClip(r)) {
          r.stun = 0.4;
          r.spd *= 0.35;
          flashStumble(i);
        }
        if (screen === "longjump" && !C.locked[i] && r.pos >= 96) {
          lockCharge(i, longJumpDist(r.spd, r.pos));
          r.spd = 0;
        }
      }
      const tleft = limit - (now - start) / 1000;
      const bothLined = d[0].pos >= DASH_LEN && d[1].pos >= DASH_LEN;
      const moving = stillActing(d[0], now, DASH_LEN) || stillActing(d[1], now, DASH_LEN);
      const overtime = now - start >= (limit + 8) * 1000;
      const scored =
        screen === "longjump"
          ? (C.locked[0] && C.locked[1]) || overtime || (tleft <= 0 && !moving)
          : bothLined || overtime || (tleft <= 0 && !moving);
      if (scored && closeAt.current === 0) {
        if (screen === "longjump") {
          if (!C.locked[0]) lockCharge(0, longJumpDist(d[0].spd, d[0].pos));
          if (!C.locked[1]) lockCharge(1, longJumpDist(d[1].spd, d[1].pos));
        }
        closeAt.current = now;
        closing.current = true;
      }
      if (now - lastUi > 80) {
        lastUi = now;
        setDashPos([d[0].pos, d[1].pos]);
        setDashSpd([d[0].spd, d[1].spd]);
        setDashLeft(Math.max(0, tleft));
        setLeft(Math.max(0, tleft));
        const poseOf = (i: 0 | 1): Pose => {
          if (screen === "longjump" && C.locked[i]) return C.score[i] < 6 ? "stumble" : "jump";
          if (d[i].pos >= DASH_LEN) return "win";
          if (screen === "hurdles" && now - d[i].jumpedAt < 560) return "jump";
          if (d[i].stun > 0) return "stumble";
          if (d[i].spd > 2) return "run";
          return "idle";
        };
        setPoses([poseOf(0), poseOf(1)]);
      }
      const wait = screen === "longjump" ? jumpDuration(2.4) * 1000 + 400 : SETTLE_MS;
      if (!ended.current && closeAt.current > 0 && now - closeAt.current >= wait) {
        ended.current = true;
        setDashPos([d[0].pos, d[1].pos]);
        if (screen === "longjump") finish.current(C.score[0], C.score[1]);
        else finish.current(d[0].pos, d[1].pos);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => {
    const id = screen as EventId;
    if (![...HOLD_WI, ...HOLD_SK].includes(id)) return;
    ended.current = false;
    closeAt.current = 0;
    flightAt.current = 0;
    const start = performance.now();
    const limit = FLIGHT.includes(id) ? 10 : 8;
    const rate = id === "hammer" ? 52 : id === "javelin" ? 46 : id === "vault" ? 50 : 54;
    const wi = HOLD_WI.includes(id);
    let last = start;
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const C = chargeRef.current;
      C.held[0] = keys.current.has(wi ? "KeyW" : "KeyS") && !C.locked[0];
      C.held[1] = keys.current.has(wi ? "KeyI" : "KeyK") && !C.locked[1];
      for (const i of [0, 1] as const) {
        if (C.locked[i]) continue;
        if (C.held[i]) C.charge[i] = Math.min(100, C.charge[i] + rate * dt);
        if (C.charge[i] >= 100) {
          C.held[i] = true;
          releaseHold(i);
        }
      }
      const tleft = limit - (now - start) / 1000;
      if (now - lastUi > 80) {
        lastUi = now;
        setCharge([...C.charge]);
        setLocked([...C.locked]);
        setScore([...C.score]);
        setLeft(Math.max(0, tleft));
        if (!FLIGHT.includes(id)) {
          setPoses([
            C.locked[0] ? (C.score[0] === 0 ? "stumble" : id === "vault" ? "jump" : "lift") : "lift",
            C.locked[1] ? (C.score[1] === 0 ? "stumble" : id === "vault" ? "jump" : "lift") : "lift",
          ]);
        }
      }
      if (!ended.current && (tleft <= 0 || (C.locked[0] && C.locked[1]))) {
        if (!C.locked[0]) {
          C.held[0] = true;
          releaseHold(0);
        }
        if (!C.locked[1]) {
          C.held[1] = true;
          releaseHold(1);
        }
        if (FLIGHT.includes(id)) {
          if (throwAt.current[0] === 0) throwAt.current[0] = now;
          if (throwAt.current[1] === 0) throwAt.current[1] = now;
          if (now - throwAt.current[0] < FLIGHT_MS || now - throwAt.current[1] < FLIGHT_MS) {
            raf = requestAnimationFrame(loop);
            return;
          }
        } else {
          if (closeAt.current === 0) closeAt.current = now;
          const wait = id === "vault" ? jumpDuration(5.8) * 1000 + 350 : SETTLE_MS;
          if (now - closeAt.current < wait) {
            raf = requestAnimationFrame(loop);
            return;
          }
        }
        ended.current = true;
        finish.current(C.score[0], C.score[1]);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => {
    if (!OSC.includes(screen as EventId)) return;
    ended.current = false;
    flightAt.current = 0;
    const start = performance.now();
    const speed = screen === "archery" ? 0.0074 : 0.0062;
    const demoPlay = new URLSearchParams(window.location.search).get("play") === "1";
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const C = chargeRef.current;
      for (const i of [0, 1]) {
        if (!C.locked[i]) C.charge[i] = oscillateCharge(now, speed);
      }
      const arm = 800;
      const limit = screen === "highjump" ? 14 : 8;
      const tleft = limit - (now - start - arm) / 1000;
      if (now - lastUi > 50) {
        lastUi = now;
        setCharge([...C.charge]);
        setLeft(Math.max(0, now < start + arm ? limit : tleft));
      }
      if (now - start < arm) {
        raf = requestAnimationFrame(loop);
        return;
      }
      if (demoPlay && tapsLive.current) {
        for (const i of [0, 1] as const) {
          if (!C.locked[i] && C.charge[i] >= 47 && C.charge[i] <= 53) tapOsc(i);
        }
      }
      if (!ended.current && (tleft <= 0 || (C.locked[0] && C.locked[1]))) {
        if (tapsLive.current) {
          if (!C.locked[0]) tapOsc(0);
          if (!C.locked[1]) tapOsc(1);
        }
        if (!C.locked[0] || !C.locked[1]) {
          raf = requestAnimationFrame(loop);
          return;
        }
        if (flightAt.current === 0) flightAt.current = now;
        const wait = screen === "highjump" ? jumpDuration(4.4) * 1000 + 450 : 1050;
        if (now - flightAt.current < wait) {
          raf = requestAnimationFrame(loop);
          return;
        }
        ended.current = true;
        finish.current(C.score[0], C.score[1]);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  function startSpin() {
    const bet = clamp(wager, 0, maxBet);
    const force = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("event") : null;
    const used = isEventId(force) ? played.filter((p) => p !== force) : played;
    const spun = isEventId(force)
      ? {
          slice: slicesFor(used).find((x) => x.event === force && x.gamble === "none") ?? {
            id: force,
            label: EVENTS[force].label,
            weight: 1,
            event: force,
            gamble: "none" as const,
            color: EVENTS[force].color,
          },
          event: force,
          slices: slicesFor(used),
        }
      : spinWheel(played);
    setWheelSlices(spun.slices);
    setSlice(spun.slice);
    const idx = sliceIndex(spun.slice, spun.slices);
    const per = 360 / Math.max(1, spun.slices.length);
    const extra = 360 * 6;
    const target = extra - (idx + 0.5) * per;
    setWheelRot((r) => r + target);
    setSpinMsg("THE WHEEL DECIDES YOUR HUMILIATION…");
    setScreen("spin");
    window.setTimeout(() => {
      const delta = applyGamble(spun.slice, bet);
      setCoins((c) => [Math.max(0, c[0] + delta[0]), Math.max(0, c[1] + delta[1])]);
      if (spun.slice.gamble === "jackpot") setSpinMsg(`JACKPOT — still ${EVENTS[spun.event].label}.`);
      else if (spun.slice.gamble === "bust") setSpinMsg(`HOUSE TAKES THE BET. ${EVENTS[spun.event].label} anyway.`);
      else setSpinMsg(`${spun.slice.label}. That sport is done after this.`);
      window.setTimeout(() => goEvent(spun.event), 1100);
    }, 4200);
  }

  function nextFromRound() {
    const nextPlayed = played;
    if (nextPlayed.length >= ROUNDS || round >= ROUNDS) setScreen("final");
    else {
      setRound((n) => n + 1);
      setWager(0);
      setWheelSlices(slicesFor(nextPlayed));
      setScreen("hub");
      setPoses(["idle", "idle"]);
    }
  }

  function reset() {
    setScreen("title");
    setRound(1);
    setPlayed([]);
    setWheelSlices(slicesFor([]));
    setCoins([START_COINS, START_COINS]);
    setWager(0);
    setSlice(null);
    setPoses(["idle", "idle"]);
  }

  const meta = EVENTS[active];
  const sweet = sweetFor(isEventId(screen) ? screen : "put");

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#12081a] text-amber-50">
      <World
        screen={screen === "round" ? arena : screen}
        slices={wheelSlices}
        wheelRot={wheelRot}
        poses={poses}
        dashPos={dashPos}
        dashSpd={dashSpd}
        charge={charge}
        dist={dist}
        thrown={thrown}
        p1={P1}
        p2={P2}
      />

      <header className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-6 py-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.35em] text-amber-400">3D DEMO · 10 SPORTS · NO REPEATS</p>
          <h1 className="text-lg font-black tracking-tight drop-shadow">RNG ROBO OLYMPICS</h1>
        </div>
        {screen !== "title" && (
          <p className="font-mono text-xs text-amber-200/90">
            ROUND {Math.min(round, ROUNDS)}/{ROUNDS} · LEFT {leftSports.length}
          </p>
        )}
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3 sm:p-5">
        <div className="pointer-events-auto mx-auto w-full max-w-2xl">
          {screen === "title" && (
            <div className="mx-auto max-w-xl rounded-2xl border border-amber-500/25 bg-black/55 p-6 text-center backdrop-blur-sm">
              <h2 className="text-4xl font-black sm:text-5xl">BAD AT SPORTS.</h2>
              <p className="mt-2 text-sm text-amber-200/80">
                Ten events. The wheel voids a sport after you play it, until finals.
              </p>
              <button
                onClick={() => setScreen("hub")}
                className="mt-5 rounded-full bg-amber-400 px-8 py-3 text-lg font-black text-black hover:bg-amber-300"
              >
                ENTER THE CASINO
              </button>
            </div>
          )}

          {screen === "hub" && (
            <div className="mx-auto max-w-lg space-y-3 rounded-2xl border border-amber-500/20 bg-black/60 p-5 backdrop-blur-sm">
              <div className="flex justify-between font-mono text-sm">
                <span className="text-orange-400">
                  {P1.name} · {coins[0]}¢
                </span>
                <span className="text-sky-400">
                  {P2.name} · {coins[1]}¢
                </span>
              </div>
              <p className="text-sm text-amber-100/80">
                {leftSports.length} sports left. Already played stays off the wheel until finals.
              </p>
              <div className="flex gap-2">
                {[0, 2, 4, 6].map((n) => (
                  <button
                    key={n}
                    disabled={n > maxBet}
                    onClick={() => setWager(n)}
                    className={`flex-1 rounded-lg py-2 font-mono text-sm ${
                      wager === n ? "bg-amber-400 text-black" : "bg-white/10 hover:bg-white/20"
                    } disabled:opacity-30`}
                  >
                    {n}¢
                  </button>
                ))}
              </div>
              <button onClick={startSpin} className="w-full rounded-xl bg-rose-500 py-3 text-lg font-black hover:bg-rose-400">
                SPIN IT
              </button>
            </div>
          )}

          {screen === "spin" && (
            <p className="text-center text-xl font-black drop-shadow-lg">
              {spinMsg}
              {slice ? ` · ${slice.label}` : ""}
            </p>
          )}

          {(screen === "dash" || screen === "hurdles" || screen === "longjump") && (
            <div className="mx-auto max-w-2xl text-center">
              <p className="font-mono text-sm">
                {meta.label} · {meta.hint} · {dashLeft.toFixed(1)}s
              </p>
              <div className="mt-3 flex justify-center gap-10">
                <FootPad
                  label={P1.name}
                  left="A"
                  right="D"
                  next={nextFoot[0]}
                  stumble={mashHint[0]}
                  onLeft={() => applyFoot(0, 0)}
                  onRight={() => applyFoot(0, 1)}
                />
                <FootPad
                  label={P2.name}
                  left="J"
                  right="L"
                  next={nextFoot[1]}
                  stumble={mashHint[1]}
                  onLeft={() => applyFoot(1, 0)}
                  onRight={() => applyFoot(1, 1)}
                />
              </div>
              {(screen === "hurdles" || screen === "longjump") && (
                <div className="mt-3 flex justify-center gap-4">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      applyJump(0);
                    }}
                    className="rounded-xl bg-orange-500 px-5 py-2 font-black text-black"
                  >
                    {screen === "longjump" ? "TAKEOFF W" : "JUMP W"}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      applyJump(1);
                    }}
                    className="rounded-xl bg-sky-500 px-5 py-2 font-black text-black"
                  >
                    {screen === "longjump" ? "TAKEOFF I" : "JUMP I"}
                  </button>
                </div>
              )}
            </div>
          )}

          {(HOLD_WI.includes(screen as EventId) || HOLD_SK.includes(screen as EventId) || OSC.includes(screen as EventId)) &&
            isEventId(screen) && (
              <div className="mx-auto max-w-xl space-y-3 text-center">
                <p className="font-mono text-sm">
                  {EVENTS[screen].label} · {EVENTS[screen].hint} · {left.toFixed(1)}s
                  {locked[0] ? ` · P1 ${score[0] % 1 ? score[0].toFixed(2) : Math.round(score[0])}` : ""}
                  {locked[1] ? ` · P2 ${score[1] % 1 ? score[1].toFixed(2) : Math.round(score[1])}` : ""}
                </p>
                {OSC.includes(screen) ? (
                  hudHot ? (
                  <div className="grid grid-cols-2 gap-4">
                    <OscBar
                      name={P1.name}
                      color="#f97316"
                      charge={charge[0]}
                      locked={locked[0]}
                      label="TAP W"
                      onTap={() => tapOsc(0)}
                    />
                    <OscBar
                      name={P2.name}
                      color="#38bdf8"
                      charge={charge[1]}
                      locked={locked[1]}
                      label="TAP I"
                      onTap={() => tapOsc(1)}
                    />
                  </div>
                  ) : (
                    <p className="font-mono text-xs text-amber-200/70">Needle live — taps arm in a moment.</p>
                  )
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <ChargeBar
                      name={P1.name}
                      color="#f97316"
                      charge={charge[0]}
                      thrown={locked[0]}
                      dist={score[0]}
                      holdLabel={HOLD_WI.includes(screen) ? "HOLD W" : "HOLD S"}
                      sweet={sweet}
                      disabled={locked[0]}
                      onDown={() => {
                        keys.current.add(HOLD_WI.includes(screen) ? "KeyW" : "KeyS");
                        chargeRef.current.held[0] = true;
                      }}
                      onUp={() => {
                        keys.current.delete(HOLD_WI.includes(screen) ? "KeyW" : "KeyS");
                        releaseHold(0);
                      }}
                    />
                    <ChargeBar
                      name={P2.name}
                      color="#38bdf8"
                      charge={charge[1]}
                      thrown={locked[1]}
                      dist={score[1]}
                      holdLabel={HOLD_WI.includes(screen) ? "HOLD I" : "HOLD K"}
                      sweet={sweet}
                      disabled={locked[1]}
                      onDown={() => {
                        keys.current.add(HOLD_WI.includes(screen) ? "KeyI" : "KeyK");
                        chargeRef.current.held[1] = true;
                      }}
                      onUp={() => {
                        keys.current.delete(HOLD_WI.includes(screen) ? "KeyI" : "KeyK");
                        releaseHold(1);
                      }}
                    />
                  </div>
                )}
              </div>
            )}

          {screen === "round" && (
            <div className="mx-auto max-w-md rounded-2xl border border-amber-500/20 bg-black/60 p-6 text-center backdrop-blur-sm">
              <h2 className="text-3xl font-black">EVENT OVER</h2>
              <p className="mt-2 text-amber-200/80">
                {P1.name}: {lastRanks[0]} (+{lastPayout[0]}¢) · {P2.name}: {lastRanks[1]} (+{lastPayout[1]}¢)
              </p>
              <p className="mt-1 font-mono text-sm">
                Bank {coins[0]}¢ / {coins[1]}¢ · {EVENTS[active].label} is void until finals
              </p>
              <button onClick={nextFromRound} className="mt-4 rounded-full bg-amber-400 px-8 py-3 font-black text-black">
                {played.length >= ROUNDS ? "FINAL SCORES" : "BACK TO THE WHEEL"}
              </button>
            </div>
          )}

          {screen === "final" && (
            <div className="mx-auto max-w-md rounded-2xl border border-amber-500/20 bg-black/60 p-6 text-center backdrop-blur-sm">
              <h2 className="text-4xl font-black">SESSION CLOSED</h2>
              <p className="mt-3">
                {coins[0] === coins[1]
                  ? "Tied. Equally unemployable."
                  : coins[0] > coins[1]
                    ? `${P1.name} has more fake money.`
                    : `${P2.name} has more fake money.`}
              </p>
              <button onClick={reset} className="mt-4 rounded-full bg-rose-500 px-8 py-3 font-black">
                AGAIN, WORSE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FootPad({
  label,
  left,
  right,
  next,
  stumble,
  onLeft,
  onRight,
}: {
  label: string;
  left: string;
  right: string;
  next: 0 | 1 | -1;
  stumble: boolean;
  onLeft: () => void;
  onRight: () => void;
}) {
  const glow = (foot: 0 | 1) =>
    stumble
      ? "bg-rose-600 text-white"
      : next === -1 || next === foot
        ? "bg-amber-400 text-black ring-2 ring-white"
        : "bg-white/10 text-amber-100";
  return (
    <div>
      <p className="mb-2 font-mono text-xs">{stumble ? "FACEPLANT" : label}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onLeft();
          }}
          className={`h-14 w-14 rounded-xl text-2xl font-black ${glow(0)}`}
        >
          {left}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onRight();
          }}
          className={`h-14 w-14 rounded-xl text-2xl font-black ${glow(1)}`}
        >
          {right}
        </button>
      </div>
    </div>
  );
}

function ChargeBar({
  name,
  color,
  charge,
  thrown,
  dist,
  holdLabel,
  sweet,
  disabled,
  onDown,
  onUp,
}: {
  name: string;
  color: string;
  charge: number;
  thrown: boolean;
  dist: number;
  holdLabel: string;
  sweet: { lo: number; hi: number; blow: number };
  disabled: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  const pct = Math.max(0, Math.min(100, charge));
  const inSweet = pct >= sweet.lo && pct <= sweet.hi;
  return (
    <div className="rounded-xl border border-white/10 bg-black/50 p-3 text-left">
      <div className="mb-1 flex items-center justify-between font-mono text-xs">
        <span style={{ color }}>{name}</span>
        <span className={inSweet ? "text-lime-300" : thrown ? "text-amber-200" : "text-white/70"}>
          {thrown ? `${dist % 1 ? dist.toFixed(2) : Math.round(dist)}` : inSweet ? "SWEET" : `${pct | 0}%`}
        </span>
      </div>
      <div className="relative h-7 overflow-hidden rounded-md bg-white/10">
        <div
          className="absolute inset-y-0 bg-lime-400/45"
          style={{ left: `${sweet.lo}%`, width: `${sweet.hi - sweet.lo}%` }}
        />
        <div className="absolute inset-y-0 bg-rose-500/40" style={{ left: `${sweet.blow}%`, right: 0 }} />
        <div className="absolute inset-y-0" style={{ width: `${pct}%`, background: color }} />
        <div className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${pct}%` }} />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] tracking-widest text-white drop-shadow">
          GREEN = GO
        </span>
      </div>
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(e) => {
          e.preventDefault();
          onDown();
        }}
        onPointerUp={onUp}
        onPointerLeave={() => {
          if (!disabled) onUp();
        }}
        className="mt-2 w-full rounded-lg py-2 text-sm font-black text-black disabled:opacity-40"
        style={{ background: color }}
      >
        {thrown ? `${dist % 1 ? dist.toFixed(2) : Math.round(dist)}` : holdLabel}
      </button>
    </div>
  );
}

function OscBar({
  name,
  color,
  charge,
  locked,
  label,
  onTap,
}: {
  name: string;
  color: string;
  charge: number;
  locked: boolean;
  label: string;
  onTap: () => void;
}) {
  const pct = Math.max(0, Math.min(100, charge));
  return (
    <div className="rounded-xl border border-white/10 bg-black/50 p-3 text-left" data-charge={pct | 0} data-osc={name}>
      <div className="mb-1 flex items-center justify-between font-mono text-xs">
        <span style={{ color }}>{name}</span>
        <span className="text-white/70">{locked ? "LOCKED" : `${pct | 0}%`}</span>
      </div>
      <div className="relative h-7 overflow-hidden rounded-md bg-white/10">
        <div className="absolute inset-y-0 bg-lime-400/45" style={{ left: "46%", width: "8%" }} />
        <div className="absolute inset-y-0 w-1 bg-white" style={{ left: `${pct}%` }} />
      </div>
      <button
        type="button"
        disabled={locked}
        data-tap={label}
        onPointerUp={(e) => {
          e.preventDefault();
          if (!e.isTrusted) return;
          onTap();
        }}
        className="mt-2 w-full rounded-lg py-2 text-sm font-black text-black disabled:opacity-40"
        style={{ background: color }}
      >
        {label}
      </button>
    </div>
  );
}
