import { EVENT_IDS, type EventId } from "./events";
export type { EventId };

export type Screen = "title" | "hub" | "spin" | EventId | "round" | "final";
export type Pose = "idle" | "run" | "stumble" | "lift" | "throw" | "jump" | "win" | "sad";

export function isSport(screen: Screen): screen is EventId {
  return (EVENT_IDS as readonly string[]).includes(screen);
}
