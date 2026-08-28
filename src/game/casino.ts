export type EventId = "dash" | "lift" | "put";

export type Slice = {
  id: string;
  label: string;
  weight: number;
  event: EventId;
  gamble: "none" | "jackpot" | "bust";
  color: string;
};

export const SLICES: Slice[] = [
  { id: "d1", label: "100m DASH", weight: 18, event: "dash", gamble: "none", color: "#f59e0b" },
  { id: "l1", label: "YEET LIFT", weight: 16, event: "lift", gamble: "none", color: "#38bdf8" },
  { id: "p1", label: "SHOT PUT", weight: 18, event: "put", gamble: "none", color: "#c084fc" },
  { id: "j1", label: "JACKPOT", weight: 10, event: "dash", gamble: "jackpot", color: "#a3e635" },
  { id: "d2", label: "100m DASH", weight: 14, event: "dash", gamble: "none", color: "#fb923c" },
  { id: "p2", label: "SHOT PUT", weight: 12, event: "put", gamble: "none", color: "#a855f7" },
  { id: "b1", label: "HOUSE WINS", weight: 12, event: "put", gamble: "bust", color: "#f43f5e" },
];

export function spinWheel(): Slice {
  const total = SLICES.reduce((s, x) => s + x.weight, 0);
  let n = Math.random() * total;
  for (const slice of SLICES) {
    n -= slice.weight;
    if (n <= 0) return slice;
  }
  return SLICES[0];
}

export function sliceIndex(slice: Slice): number {
  return SLICES.findIndex((s) => s.id === slice.id);
}
