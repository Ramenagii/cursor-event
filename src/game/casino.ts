import { EVENTS, remainingEvents, type EventId } from "./events";

export type Slice = {
  id: string;
  label: string;
  weight: number;
  event: EventId;
  gamble: "none" | "jackpot" | "bust";
  color: string;
};

export function slicesFor(played: readonly EventId[]): Slice[] {
  const left = remainingEvents(played);
  const sports: Slice[] = left.map((id) => ({
    id,
    label: EVENTS[id].label,
    weight: 22,
    event: id,
    gamble: "none",
    color: EVENTS[id].color,
  }));
  if (left.length === 0) return sports;
  const fallback = left[0];
  return [
    ...sports,
    { id: "jackpot", label: "JACKPOT", weight: 5, event: fallback, gamble: "jackpot", color: "#a3e635" },
    { id: "bust", label: "HOUSE WINS", weight: 5, event: fallback, gamble: "bust", color: "#f43f5e" },
  ];
}

/** Legacy full wheel (unused in session play). */
export const SLICES: Slice[] = slicesFor([]);

function pickWeighted(slices: Slice[]): Slice {
  const total = slices.reduce((s, x) => s + x.weight, 0);
  let n = Math.random() * total;
  for (const slice of slices) {
    n -= slice.weight;
    if (n <= 0) return slice;
  }
  return slices[0];
}

export function spinWheel(played: readonly EventId[] = []): { slice: Slice; event: EventId; slices: Slice[] } {
  const left = remainingEvents(played);
  const slices = slicesFor(played);
  if (left.length === 0) {
    return { slice: slices[0], event: "dash", slices };
  }
  const slice = pickWeighted(slices);
  const event = slice.gamble === "none" ? slice.event : left[Math.floor(Math.random() * left.length)]!;
  return { slice, event, slices };
}

export function sliceIndex(slice: Slice, slices: Slice[]): number {
  const i = slices.findIndex((s) => s.id === slice.id);
  return i < 0 ? 0 : i;
}
