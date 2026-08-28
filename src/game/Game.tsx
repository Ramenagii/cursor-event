"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SLICES, sliceIndex, spinWheel, type Slice } from "./casino";
import {
  liftScoreFromCharge,
  playerFromDashKey,
  playerFromLiftKey,
  playerFromPutKey,
  putDistanceFromCharge,
  PUT_BLOW,
  PUT_SWEET,
  stepDash,
  type DashRunner,
} from "./sports";
import type { Pose, Screen } from "./types";
import { World } from "./World";

const ROUNDS = 3;
const START_COINS = 12;
const DASH_LEN = 100;
const DASH_TIME = 14;

export const P1 = { name: "BOLT-1", color: "#f97316" };
export const P2 = { name: "NUT-2", color: "#38bdf8" };

function freshRunner(): DashRunner {
  return { pos: 0, spd: 0, stun: 0, lastAt: 0, expect: -1, combo: 0 };
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function payout(rank: number, dist: number) {
  const place = rank === 1 ? 8 : 3;
  return place + Math.floor(dist / 20);
}

export function Game() {
  const [screen, setScreen] = useState<Screen>("title");
  const [round, setRound] = useState(1);
  const [coins, setCoins] = useState([START_COINS, START_COINS]);
  const [wager, setWager] = useState(0);
  const [slice, setSlice] = useState<Slice | null>(null);
  const [wheelRot, setWheelRot] = useState(0);
  const [spinMsg, setSpinMsg] = useState("");
  const [lastPayout, setLastPayout] = useState([0, 0]);
  const [lastRanks, setLastRanks] = useState<[string, string]>(["", ""]);

  const [dashPos, setDashPos] = useState([0, 0]);
  const [dashSpd, setDashSpd] = useState([0, 0]);
  const [dashLeft, setDashLeft] = useState(DASH_TIME);
  const [poses, setPoses] = useState<[Pose, Pose]>(["idle", "idle"]);
  const [mashHint, setMashHint] = useState([false, false]);
  const [nextFoot, setNextFoot] = useState<[0 | 1 | -1, 0 | 1 | -1]>([-1, -1]);

  const [liftCharge, setLiftCharge] = useState([0, 0]);
  const [liftLocked, setLiftLocked] = useState([false, false]);
  const [liftScore, setLiftScore] = useState([0, 0]);
  const [liftLeft, setLiftLeft] = useState(8);
  const [putCharge, setPutCharge] = useState([0, 0]);
  const [putThrown, setPutThrown] = useState([false, false]);
  const [putDist, setPutDist] = useState([0, 0]);
  const [putLeft, setPutLeft] = useState(10);

  const dashRef = useRef<[DashRunner, DashRunner]>([freshRunner(), freshRunner()]);
  const liftRef = useRef({ charge: [0, 0], held: [false, false], locked: [false, false], score: [0, 0] });
  const putRef = useRef({ charge: [0, 0], held: [false, false], locked: [false, false], score: [0, 0] });
  const keys = useRef(new Set<string>());
  const finishDash = useRef<(a: number, b: number) => void>(() => {});
  const finishLift = useRef<(a: number, b: number) => void>(() => {});
  const finishPut = useRef<(a: number, b: number) => void>(() => {});
  const ended = useRef(false);
  const putFlightAt = useRef(0);

  const maxBet = Math.min(coins[0], coins[1], 6);

  const applyGamble = useCallback((s: Slice, bet: number) => {
    if (bet <= 0 || s.gamble === "none") return [0, 0];
    if (s.gamble === "jackpot") return [bet, bet];
    return [-bet, -bet];
  }, []);

  const goEvent = useCallback((s: Slice) => {
    if (s.event === "lift") {
      liftRef.current = { charge: [0, 0], held: [false, false], locked: [false, false], score: [0, 0] };
      ended.current = false;
      setLiftCharge([0, 0]);
      setLiftLocked([false, false]);
      setLiftScore([0, 0]);
      setLiftLeft(8);
      setPoses(["lift", "lift"]);
      setScreen("lift");
    } else if (s.event === "put") {
      putRef.current = { charge: [0, 0], held: [false, false], locked: [false, false], score: [0, 0] };
      ended.current = false;
      putFlightAt.current = 0;
      setPutCharge([0, 0]);
      setPutThrown([false, false]);
      setPutDist([0, 0]);
      setPutLeft(10);
      setPoses(["throw", "throw"]);
      setScreen("put");
    } else {
      dashRef.current = [freshRunner(), freshRunner()];
      ended.current = false;
      setDashPos([0, 0]);
      setDashSpd([0, 0]);
      setNextFoot([-1, -1]);
      setDashLeft(DASH_TIME);
      setPoses(["idle", "idle"]);
      setScreen("dash");
    }
  }, []);

  const endRound = useCallback(
    (scores: [number, number], dists: [number, number], labels: [string, string]) => {
      const rank1 = scores[0] >= scores[1] ? 1 : 2;
      const rank2 = rank1 === 1 ? 2 : 1;
      const pay = [payout(rank1, dists[0]), payout(rank2, dists[1])];
      setLastPayout(pay);
      setLastRanks(labels);
      setCoins((c) => [c[0] + pay[0], c[1] + pay[1]]);
      setPoses([rank1 === 1 ? "win" : "sad", rank2 === 1 ? "win" : "sad"]);
      setScreen("round");
    },
    [],
  );

  finishDash.current = (p0, p1) => {
    const s0 = p0 >= DASH_LEN ? 1000 + p0 : p0;
    const s1 = p1 >= DASH_LEN ? 1000 + p1 : p1;
    const l0 =
      p0 >= DASH_LEN && p0 >= p1
        ? "crossed the line"
        : p0 > p1
          ? "fell forward more"
          : "mostly decorative";
    const l1 =
      p1 >= DASH_LEN && p1 > p0
        ? "crossed the line"
        : p1 > p0
          ? "fell forward more"
          : "mostly decorative";
    endRound([s0, s1], [Math.min(p0, DASH_LEN), Math.min(p1, DASH_LEN)], [l0, l1]);
  };

  finishLift.current = (sc0, sc1) => {
    endRound([sc0, sc1], [sc0, sc1], [
      sc0 >= sc1 ? "held the bar" : "yeeted the bar",
      sc1 > sc0 ? "held the bar" : "yeeted the bar",
    ]);
  };

  finishPut.current = (d0, d1) => {
    endRound([d0, d1], [d0, d1], [
      d0 < 12 ? "dropped it on a toe" : d0 >= d1 ? "actually threw it" : "gentle roll",
      d1 < 12 ? "dropped it on a toe" : d1 > d0 ? "actually threw it" : "gentle roll",
    ]);
  };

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

  const releaseLift = (i: 0 | 1) => {
    const L = liftRef.current;
    if (L.locked[i] || !L.held[i]) return;
    L.held[i] = false;
    L.locked[i] = true;
    L.score[i] = liftScoreFromCharge(L.charge[i]);
    setLiftLocked((h) => {
      const n = [...h];
      n[i] = true;
      return n;
    });
    setLiftScore((h) => {
      const n = [...h];
      n[i] = L.score[i];
      return n;
    });
  };

  const releasePut = (i: 0 | 1) => {
    const P = putRef.current;
    if (P.locked[i] || !P.held[i]) return;
    P.held[i] = false;
    P.locked[i] = true;
    P.score[i] = putDistanceFromCharge(P.charge[i]);
    setPutThrown((h) => {
      const n = [...h];
      n[i] = true;
      return n;
    });
    setPutDist((h) => {
      const n = [...h];
      n[i] = P.score[i];
      return n;
    });
    setPoses((p) => {
      const n: [Pose, Pose] = [...p];
      n[i] = P.score[i] < 12 ? "stumble" : "idle";
      return n;
    });
  };

  const applyFoot = useCallback((player: 0 | 1, foot: 0 | 1) => {
    if (ended.current) return;
    const r = dashRef.current[player];
    const result = stepDash(r, foot, performance.now());
    setNextFoot((n) => {
      const copy: [0 | 1 | -1, 0 | 1 | -1] = [n[0], n[1]];
      copy[player] = result.stumble ? -1 : result.next;
      return copy;
    });
    if (result.stumble) flashStumble(player);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current.add(e.code);
      const dashHit = playerFromDashKey(e.code);
      if (screen === "dash" && dashHit && !e.repeat) {
        e.preventDefault();
        applyFoot(dashHit.player, dashHit.foot);
      }
    };
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
      if (screen === "lift") {
        const i = playerFromLiftKey(e.code);
        if (i === 0 || i === 1) releaseLift(i);
      }
      if (screen === "put") {
        const i = playerFromPutKey(e.code);
        if (i === 0 || i === 1) releasePut(i);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [screen, applyFoot]);

  useEffect(() => {
    if (screen !== "dash") return;
    ended.current = false;
    const start = performance.now();
    let last = start;
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const d = dashRef.current;
      for (const i of [0, 1] as const) {
        const r = d[i];
        if (r.stun > 0) r.stun -= dt;
        r.spd = Math.max(0, r.spd - 14 * dt);
        if (r.stun <= 0) r.pos = Math.min(DASH_LEN, r.pos + r.spd * dt);
      }
      const left = DASH_TIME - (now - start) / 1000;
      if (now - lastUi > 80) {
        lastUi = now;
        setDashPos([d[0].pos, d[1].pos]);
        setDashSpd([d[0].spd, d[1].spd]);
        setDashLeft(Math.max(0, left));
        setPoses([
          d[0].stun > 0 ? "stumble" : d[0].spd > 2 ? "run" : "idle",
          d[1].stun > 0 ? "stumble" : d[1].spd > 2 ? "run" : "idle",
        ]);
      }
      if (!ended.current && (d[0].pos >= DASH_LEN || d[1].pos >= DASH_LEN || left <= 0)) {
        ended.current = true;
        setDashPos([d[0].pos, d[1].pos]);
        finishDash.current(d[0].pos, d[1].pos);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => {
    if (screen !== "lift") return;
    ended.current = false;
    const start = performance.now();
    let last = start;
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const L = liftRef.current;
      L.held[0] = keys.current.has("KeyW") && !L.locked[0];
      L.held[1] = keys.current.has("KeyI") && !L.locked[1];
      for (const i of [0, 1]) {
        if (L.locked[i]) continue;
        if (L.held[i]) L.charge[i] = Math.min(100, L.charge[i] + 38 * dt);
        if (L.charge[i] >= 100) {
          L.locked[i] = true;
          L.held[i] = false;
          L.score[i] = 0;
        }
      }
      const left = 8 - (now - start) / 1000;
      if (now - lastUi > 80) {
        lastUi = now;
        setLiftCharge([...L.charge]);
        setLiftLocked([...L.locked]);
        setLiftScore([...L.score]);
        setLiftLeft(Math.max(0, left));
        setPoses([
          L.locked[0] && L.score[0] === 0 ? "stumble" : "lift",
          L.locked[1] && L.score[1] === 0 ? "stumble" : "lift",
        ]);
      }
      if (!ended.current && (left <= 0 || (L.locked[0] && L.locked[1]))) {
        ended.current = true;
        if (!L.locked[0]) {
          L.locked[0] = true;
          L.score[0] = liftScoreFromCharge(L.charge[0]);
        }
        if (!L.locked[1]) {
          L.locked[1] = true;
          L.score[1] = liftScoreFromCharge(L.charge[1]);
        }
        finishLift.current(L.score[0], L.score[1]);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  useEffect(() => {
    if (screen !== "put") return;
    ended.current = false;
    putFlightAt.current = 0;
    const start = performance.now();
    let last = start;
    let lastUi = 0;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const P = putRef.current;
      P.held[0] = keys.current.has("KeyS") && !P.locked[0];
      P.held[1] = keys.current.has("KeyK") && !P.locked[1];
      for (const i of [0, 1] as const) {
        if (P.locked[i]) continue;
        if (P.held[i]) P.charge[i] = Math.min(100, P.charge[i] + 34 * dt);
        if (P.charge[i] >= 100) {
          P.held[i] = true;
          releasePut(i);
        }
      }
      const left = 10 - (now - start) / 1000;
      if (now - lastUi > 80) {
        lastUi = now;
        setPutCharge([...P.charge]);
        setPutLeft(Math.max(0, left));
      }
      if (!ended.current && (left <= 0 || (P.locked[0] && P.locked[1]))) {
        if (!P.locked[0]) {
          P.held[0] = true;
          releasePut(0);
        }
        if (!P.locked[1]) {
          P.held[1] = true;
          releasePut(1);
        }
        if (putFlightAt.current === 0) putFlightAt.current = now;
        if (now - putFlightAt.current < 1800) {
          raf = requestAnimationFrame(loop);
          return;
        }
        ended.current = true;
        finishPut.current(P.score[0], P.score[1]);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  function startSpin() {
    const bet = clamp(wager, 0, maxBet);
    const force =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("event") : null;
    const s =
      force === "lift"
        ? SLICES.find((x) => x.event === "lift") ?? spinWheel()
        : force === "put"
          ? SLICES.find((x) => x.event === "put") ?? spinWheel()
          : force === "dash"
            ? SLICES.find((x) => x.event === "dash") ?? spinWheel()
            : spinWheel();
    setSlice(s);
    const idx = sliceIndex(s);
    const per = 360 / SLICES.length;
    const extra = 360 * 4;
    const target = extra + (360 - idx * per - per / 2);
    setWheelRot((r) => r + target);
    setSpinMsg("THE WHEEL DECIDES YOUR HUMILIATION…");
    setScreen("spin");
    window.setTimeout(() => {
      const delta = applyGamble(s, bet);
      setCoins((c) => [Math.max(0, c[0] + delta[0]), Math.max(0, c[1] + delta[1])]);
      if (s.gamble === "jackpot") setSpinMsg("JACKPOT — fake coins doubled. Still have to run.");
      else if (s.gamble === "bust") setSpinMsg("HOUSE TAKES THE BET. The robots still have to try.");
      else setSpinMsg(`${s.label}. Try not to fall over.`);
      window.setTimeout(() => goEvent(s), 900);
    }, 2200);
  }

  function nextFromRound() {
    if (round >= ROUNDS) setScreen("final");
    else {
      setRound((n) => n + 1);
      setWager(0);
      setScreen("hub");
      setPoses(["idle", "idle"]);
    }
  }

  function reset() {
    setScreen("title");
    setRound(1);
    setCoins([START_COINS, START_COINS]);
    setWager(0);
    setSlice(null);
    setPoses(["idle", "idle"]);
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#12081a] text-amber-50">
      <World
        screen={screen}
        wheelRot={wheelRot}
        poses={poses}
        dashPos={dashPos}
        dashSpd={dashSpd}
        liftCharge={liftCharge}
        putCharge={putCharge}
        putDist={putDist}
        putThrown={putThrown}
        p1={P1}
        p2={P2}
      />

      <header className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-6 py-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.35em] text-amber-400">3D DEMO · FAKE CURRENCY</p>
          <h1 className="text-lg font-black tracking-tight drop-shadow">RNG ROBO OLYMPICS</h1>
        </div>
        {screen !== "title" && (
          <p className="font-mono text-xs text-amber-200/90">
            ROUND {Math.min(round, ROUNDS)}/{ROUNDS}
          </p>
        )}
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-3 sm:p-5">
        <div className="pointer-events-auto mx-auto w-full max-w-2xl">
        {screen === "title" && (
          <div className="mx-auto max-w-xl rounded-2xl border border-amber-500/25 bg-black/55 p-6 text-center backdrop-blur-sm">
            <h2 className="text-4xl font-black sm:text-5xl">BAD AT SPORTS.</h2>
            <p className="mt-2 text-sm text-amber-200/80">
              100m: A-D / J-L. Lift: hold W / I. Shot put: hold S / K, dump the iron.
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
            <p className="text-sm text-amber-100/80">Bet is optional. Same 3D wheel picks the event.</p>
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
            <button
              onClick={startSpin}
              className="w-full rounded-xl bg-rose-500 py-3 text-lg font-black hover:bg-rose-400"
            >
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

        {screen === "dash" && (
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-sm">
              100m DASH · left-right footsteps · same key twice or spam = faceplant · {dashLeft.toFixed(1)}s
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
            <p className="mt-2 font-mono text-xs text-amber-200/70">
              spd {dashSpd[0] | 0} / {dashSpd[1] | 0}
            </p>
          </div>
        )}

        {screen === "lift" && (
          <div className="mx-auto max-w-lg text-center">
            <p className="font-mono text-sm">
              YEET LIFT · hold to squat, release in the green · {liftLeft.toFixed(1)}s
              {liftLocked[0] ? ` · P1 ${liftScore[0] | 0}` : ""}
              {liftLocked[1] ? ` · P2 ${liftScore[1] | 0}` : ""}
            </p>
            <div className="mt-3 flex justify-center gap-6">
              <button
                type="button"
                disabled={liftLocked[0]}
                onPointerDown={(e) => {
                  e.preventDefault();
                  keys.current.add("KeyW");
                  liftRef.current.held[0] = true;
                }}
                onPointerUp={() => {
                  keys.current.delete("KeyW");
                  releaseLift(0);
                }}
                onPointerLeave={() => {
                  if (keys.current.has("KeyW")) {
                    keys.current.delete("KeyW");
                    releaseLift(0);
                  }
                }}
                className="rounded-xl bg-orange-500 px-6 py-3 font-black text-black disabled:opacity-40"
              >
                HOLD W
              </button>
              <button
                type="button"
                disabled={liftLocked[1]}
                onPointerDown={(e) => {
                  e.preventDefault();
                  keys.current.add("KeyI");
                  liftRef.current.held[1] = true;
                }}
                onPointerUp={() => {
                  keys.current.delete("KeyI");
                  releaseLift(1);
                }}
                onPointerLeave={() => {
                  if (keys.current.has("KeyI")) {
                    keys.current.delete("KeyI");
                    releaseLift(1);
                  }
                }}
                className="rounded-xl bg-sky-500 px-6 py-3 font-black text-black disabled:opacity-40"
              >
                HOLD I
              </button>
            </div>
          </div>
        )}

        {screen === "put" && (
          <div className="mx-auto max-w-xl space-y-3 text-center">
            <p className="font-mono text-sm">
              SHOT PUT · hold, dump in the GREEN, then watch it fly · {putLeft.toFixed(1)}s
            </p>
            <div className="grid grid-cols-2 gap-4">
              <ChargeBar
                name={P1.name}
                color="#f97316"
                charge={putCharge[0]}
                thrown={putThrown[0]}
                dist={putDist[0]}
                holdLabel="HOLD S"
                disabled={putThrown[0]}
                onDown={() => {
                  keys.current.add("KeyS");
                  putRef.current.held[0] = true;
                }}
                onUp={() => {
                  keys.current.delete("KeyS");
                  releasePut(0);
                }}
              />
              <ChargeBar
                name={P2.name}
                color="#38bdf8"
                charge={putCharge[1]}
                thrown={putThrown[1]}
                dist={putDist[1]}
                holdLabel="HOLD K"
                disabled={putThrown[1]}
                onDown={() => {
                  keys.current.add("KeyK");
                  putRef.current.held[1] = true;
                }}
                onUp={() => {
                  keys.current.delete("KeyK");
                  releasePut(1);
                }}
              />
            </div>
          </div>
        )}

        {screen === "round" && (
          <div className="mx-auto max-w-md rounded-2xl border border-amber-500/20 bg-black/60 p-6 text-center backdrop-blur-sm">
            <h2 className="text-3xl font-black">EVENT OVER</h2>
            <p className="mt-2 text-amber-200/80">
              {P1.name}: {lastRanks[0]} (+{lastPayout[0]}¢) · {P2.name}: {lastRanks[1]} (+{lastPayout[1]}¢)
            </p>
            <p className="mt-1 font-mono text-sm">
              Bank {coins[0]}¢ / {coins[1]}¢
            </p>
            <button
              onClick={nextFromRound}
              className="mt-4 rounded-full bg-amber-400 px-8 py-3 font-black text-black"
            >
              {round >= ROUNDS ? "FINAL SCORES" : "BACK TO THE WHEEL"}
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
  disabled: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  const pct = Math.max(0, Math.min(100, charge));
  const inSweet = pct >= PUT_SWEET.lo && pct <= PUT_SWEET.hi;
  return (
    <div className="rounded-xl border border-white/10 bg-black/50 p-3 text-left">
      <div className="mb-1 flex items-center justify-between font-mono text-xs">
        <span style={{ color }}>{name}</span>
        <span className={inSweet ? "text-lime-300" : thrown ? "text-amber-200" : "text-white/70"}>
          {thrown ? `${Math.round(dist)}m` : inSweet ? "SWEET" : `${pct | 0}%`}
        </span>
      </div>
      <div className="relative h-7 overflow-hidden rounded-md bg-white/10">
        <div
          className="absolute inset-y-0 bg-lime-400/45"
          style={{ left: `${PUT_SWEET.lo}%`, width: `${PUT_SWEET.hi - PUT_SWEET.lo}%` }}
        />
        <div className="absolute inset-y-0 bg-rose-500/40" style={{ left: `${PUT_BLOW}%`, right: 0 }} />
        <div className="absolute inset-y-0" style={{ width: `${pct}%`, background: color }} />
        <div className="absolute top-0 h-full w-0.5 bg-white" style={{ left: `${pct}%` }} />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[10px] tracking-widest text-white drop-shadow">
          GREEN = THROW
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
        {thrown ? `${Math.round(dist)}m` : holdLabel}
      </button>
    </div>
  );
}
