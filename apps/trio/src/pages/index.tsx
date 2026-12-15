import { useRouter } from "next/router";
import { randomTable } from "kit/words.ts";
import { Picado } from "../components/Picado";

export default function Home() {
  const router = useRouter();
  return (
    <main className="flex min-h-dvh flex-col p-4">
      <Picado />
      <section className="panel m-auto w-full max-w-sm px-6 pt-10 pb-6 text-center">
        <img src="/favicon.svg" alt="" className="mx-auto mb-3 size-20" />
        <h1 className="font-display brand text-4xl">Trio</h1>
        <p className="mt-2 mb-6 text-sm opacity-70">
          Find three of a kind by turning up the lowest or highest card of anyone&apos;s hand, or a card in the middle. For 3 to 6. Play with friends online, with bots in the empty seats.
        </p>
        <button className="primary w-full py-2 text-lg" onClick={() => router.push(`/${randomTable()}`)}>
          Start a table
        </button>
      </section>
    </main>
  );
}
