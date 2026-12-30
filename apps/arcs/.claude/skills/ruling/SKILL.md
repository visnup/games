---
name: ruling
description: Rule on an Arcs rules question from the published texts, with an agent that never reads the engine. Use for a reading nobody has confirmed, a test whose expected value would change, a difference from Haunt Roll Fail's implementation, or a card ability that needs a test.
---

# Ruling on a rules question

`rules/prompt.md` is the prompt an agent gets. `rules/corpus.md` is every text it may use. This skill is how we run them.

## Before asking

- Rebuild the corpus when its sources changed: `node scripts/corpus.ts`. That covers `RULINGS.md`, the rules library in `rules/`, the cards repo and `rules/errata.yml`. The corpus's first lines name the commits it came from.
- `rules/errata.yml` applies the errata and the FAQ answers that change a card's words. Add a fix there, checked against the card data, when a new one appears.

## Asking

1. Word the question neutrally. Name the card, its id and the situation. Leave out the engine's current reading and any reading nobody has confirmed. "Does Mass Uprising's Crisis destroy damaged Flagship pieces?" is neutral. "The engine spares Flagship pieces; is that right?" isn't. For many readings at once, have a Haiku agent write the questions: it's rewording, and it needs no corpus. Each question file must stand alone.
2. Write each question to its own file in the scratchpad, and run `bash scripts/judge.sh <files>`. The script hands one judge per file `rules/prompt.md`, the whole corpus and the question, with no tools and none of the repo's context. The judge uses Sonnet. `MODEL=opus` picks another. Each ruling lands beside its question as `<name>.ruling.md`. Don't add context of your own.

For a question about the base game or Leaders & Lore alone, run it with `BASE=1`. That leaves the campaign's texts out, so a judge reads a third as much.

## After

- An answer with a basis other than "open" settles the question. Record it in `RULINGS.md` as a reading from the texts, with the deciding quote. When the theme tipped it, say so and give the theme.
- Bring the user open rulings one at a time, as the agent's question with its readings as options. Say what the Fate or card is about, and what each reading means in play.
- Write the agent's test into `src/*.test.ts` before you look at the engine's code for it. Name the test as the agent named it. Then run it. A failing test is a bug, and its fix cites the ruling.
- A fix that changes an existing test's expected value needs a ruling first.
- Record in `history/` that a ruling found the bug.
