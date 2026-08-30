import { Game } from "../game/Game";

type Query = { event?: string; play?: string; t?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const sp = await searchParams;
  return (
    <Game
      bootEvent={typeof sp.event === "string" ? sp.event : null}
      bootPlay={sp.play === "1"}
      bootStamp={typeof sp.t === "string" ? sp.t : null}
    />
  );
}
