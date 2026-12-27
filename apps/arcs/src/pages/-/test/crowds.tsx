import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { Campaign } from "../../../campaign.ts";
import { Map, MAP_SIZE } from "../../../components/Map";
import { useHydrated } from "../../../components/hydrated";
import { Game } from "../../../game.ts";
import crowds from "./crowds.json";

const SIZE = 340;

/** The most crowded systems in Medium's games, from `scripts/crowded.ts`, one at a time: `?i=3`. */
export default function Crowds() {
  const { query } = useRouter();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  if (query.i !== undefined) return <Crowd i={Number(query.i)} />;
  return (
    <main className="p-6">
      <Head>
        <title>Crowds · Arcs</title>
      </Head>
      {crowds.map((c, i) => (
        <p key={i} className="m-0">
          <Link href={`?i=${i}`} className="underline">
            {i}. {c.players} players{c.campaign && ", campaign"}: {c.ships} ships of {c.seats}
            {c.tokens > 0 && `, ${c.tokens} tokens`}
          </Link>
        </p>
      ))}
    </main>
  );
}

function Crowd({ i }: { i: number }) {
  const { state, system, campaign } = crowds[i];
  const game = Object.assign(Object.create((campaign ? Campaign : Game).prototype), { stack: [], cadres: [] }, state) as Game;
  const clusters = [0, 1, 2, 3, 4, 5].filter((c) => !game.setup.blocked.includes(c));
  const k = system % 4;
  const step = 360 / clusters.length;
  const a = ((-90 + (clusters.indexOf(Math.floor(system / 4)) + (k ? (k - 2) / 3 : 0)) * step) * Math.PI) / 180;
  const [r, zoom] = k ? [285, 1] : [132, 1.5];
  return (
    <>
      <div className="relative overflow-hidden" style={{ width: SIZE, height: SIZE }}>
        <div className="absolute origin-top-left" style={{ transform: `translate(${SIZE / 2 - zoom * (MAP_SIZE / 2 + r * Math.cos(a))}px, ${SIZE / 2 - zoom * (MAP_SIZE / 2 + r * Math.sin(a))}px) scale(${zoom})` }}>
          <Map game={game} lit={new Set()} picked={[]} onPick={() => {}} all={false} />
        </div>
      </div>
      <p className="m-2">
        {i > 0 && (
          <Link href={`?i=${i - 1}`} className="mr-2 underline">
            previous
          </Link>
        )}
        {i < crowds.length - 1 && (
          <Link href={`?i=${i + 1}`} className="mr-2 underline">
            next
          </Link>
        )}
        <Link href="?" className="mr-2 underline">
          all
        </Link>
      </p>
    </>
  );
}
