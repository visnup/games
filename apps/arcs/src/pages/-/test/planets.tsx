import Head from "next/head";
import { Planet } from "../../../components/Planet";
import { RESOURCE_COLORS } from "../../../components/Resource";

/** Generated planets, a row per resource's color, to judge their style. */
export default function Planets() {
  const colors = Object.values(RESOURCE_COLORS);
  return (
    <main className="p-6">
      <Head>
        <title>Planets · Arcs</title>
      </Head>
      <h1 className="label m-0 mb-4">Planets</h1>
      <svg viewBox={`0 0 ${8 * 140} ${colors.length * 140}`} className="w-full max-w-5xl">
        {colors.map((color, row) => Array.from({ length: 8 }, (_, i) => <Planet key={`${row}-${i}`} seed={row * 8 + i} cx={70 + i * 140} cy={70 + row * 140} r={55} color={color} />))}
      </svg>
    </main>
  );
}
