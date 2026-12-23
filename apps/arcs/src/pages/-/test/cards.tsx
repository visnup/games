import Head from "next/head";
import { DECK, FAITHFUL, MANDATE } from "../../../cards.ts";
import { Card } from "../../../components/Board";
import { SEATS } from "../../../components/seats";
import { cardName } from "../../../describe.ts";

/** Every action card, plain and as a lead that declared an ambition, to check the card's layout. */
export default function Cards() {
  return (
    <main className="flex flex-col gap-6 p-6">
      <Head>
        <title>Cards · Arcs</title>
      </Head>
      <h1 className="label m-0">Action cards</h1>
      {[DECK, FAITHFUL, FAITHFUL.map((c) => ({ ...c, suit: "wisdom" as const }))].map((cards, i) => (
        <section key={i} className="flex flex-wrap gap-2">
          {cards.map((c) => (
            <Card key={cardName(c)} card={c} />
          ))}
        </section>
      ))}
      <section className="flex flex-wrap gap-2">
        {SEATS.map((_, seat) => (
          <Card key={seat} card={MANDATE} seat={seat} />
        ))}
        <Card card={{ ...MANDATE, event: true }} />
      </section>
      <h2 className="label m-0">Declared</h2>
      <section className="flex flex-wrap gap-2">
        {DECK.filter((c) => c.number > 1 && c.number < 7).map((c) => (
          <Card key={`${c.suit}-${c.number}`} card={c} declared />
        ))}
      </section>
    </main>
  );
}
