export const EVENT_IDS = [
  "dash",
  "hurdles",
  "lift",
  "put",
  "javelin",
  "longjump",
  "highjump",
  "hammer",
  "archery",
  "vault",
] as const;

export type EventId = (typeof EVENT_IDS)[number];

export type EventMeta = {
  id: EventId;
  label: string;
  color: string;
  hint: string;
};

export const EVENTS: Record<EventId, EventMeta> = {
  dash: { id: "dash", label: "100m DASH", color: "#f59e0b", hint: "A-D / J-L footsteps. Same foot or spam = faceplant." },
  hurdles: {
    id: "hurdles",
    label: "HURDLES",
    color: "#fbbf24",
    hint: "Run A-D / J-L. Jump W / I at each hurdle or eat wood.",
  },
  lift: { id: "lift", label: "YEET LIFT", color: "#38bdf8", hint: "Hold W / I, release in the green." },
  put: { id: "put", label: "SHOT PUT", color: "#c084fc", hint: "Hold S / K, dump in the green, watch it fly." },
  javelin: { id: "javelin", label: "JAVELIN", color: "#4ade80", hint: "Hold S / K, release in the green. Pointy end first, theoretically." },
  longjump: {
    id: "longjump",
    label: "LONG JUMP",
    color: "#fb7185",
    hint: "Build speed A-D / J-L, take off with W / I before the board.",
  },
  highjump: { id: "highjump", label: "HIGH JUMP", color: "#22d3ee", hint: "Tap W / I when the bar is in the green." },
  hammer: { id: "hammer", label: "HAMMER", color: "#a3e635", hint: "Hold S / K to spin, dump in the green or visit the cage." },
  archery: { id: "archery", label: "ARCHERY", color: "#f472b6", hint: "Tap W / I when the needle is in the gold." },
  vault: { id: "vault", label: "POLE VAULT", color: "#818cf8", hint: "Hold W / I, plant in the green, pray." },
};

export function isEventId(s: string | null): s is EventId {
  return !!s && (EVENT_IDS as readonly string[]).includes(s);
}

export function remainingEvents(played: readonly EventId[]): EventId[] {
  return EVENT_IDS.filter((id) => !played.includes(id));
}

export type EventFamily = "race" | "long" | "holdWI" | "holdSK" | "osc";

/** Every sport must have a family or TypeScript fails — keeps the roster wired. */
export const EVENT_FAMILY = {
  dash: "race",
  hurdles: "race",
  longjump: "long",
  lift: "holdWI",
  vault: "holdWI",
  put: "holdSK",
  javelin: "holdSK",
  hammer: "holdSK",
  archery: "osc",
  highjump: "osc",
} as const satisfies Record<EventId, EventFamily>;

export function familyOf(id: EventId): EventFamily {
  return EVENT_FAMILY[id];
}
