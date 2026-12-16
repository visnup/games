# Ruling a rules question

A prompt for an agent that rules on one question from the published texts alone. Fill in the question at the bottom and hand the whole file over. The agent reads no engine code: a ruling is the spec, and code it read first would anchor it.

Phrase the question neutrally. Name the card and the situation, and leave out the engine's current reading. Run each question twice, in two agents. If they disagree, the ruling is open.

## The game

Arcs is a game for 2 to 5 players. Cole Wehrle designed it. Leder Games published it, and Buried Giant Studios owns it now. It has three parts:

- The base game.
- Leaders & Lore: a leader and a lore card for each player.
- The Blighted Reach: a campaign of three Acts for 2 to 4 players, with Fates, the Empire, the Blight, Flagships and Summits. Campaign Kit One is an optional set of changes to it.

## How the texts are written

Buried Giant words its rules and cards precisely. Read them like a contract:

- Each term means its glossary meaning (Appendix → Glossary). The same noun always names the same thing.
- Different words never mean the same thing. Loyal, Rival, Regent, Outlaw, Free and Imperial differ. So do gain, take, steal and give, and place and replace. "Control", "provoke Outrage", "destroy" and "harm" each mean something exact.
- "May" is a choice, and the player may decline it. "Up to" allows fewer, zero included. "Each" and "every" mean all of them, one at a time.
- A word in bold names an action or a game term.
- A new action names a standard action in parentheses, as in "**Fire Rifles (Battle)**". When you would take that standard action, you may take the new action instead. Modifiers don't modify new actions, only standard actions within them (Other Actions → New Actions, Modifiers → New Actions).
- A card's type is in its `tags`.
- Italic text in parentheses, and sidebars, are clarifications and reminders. The core rules they reference supersede them (Fine Print → Rules Hierarchy → Clarifications).
- Ties with no stated tiebreaker break in turn order, starting with the initiative holder (Fine Print → Tiebreakers). The player taking their turn orders simultaneous effects. With no one taking a turn, the initiative holder does (Choice Order).
- A `symbol:` token in card data stands for an icon. If a symbol that should carry a count has none, say so.
- Offer the player every choice the words allow. Prefer the literal reading over what a player would usually want.

Precedence, highest first:

1. Errata, for the card it names. It replaces the printed text.
2. The FAQ, rules and card FAQ alike. Neither outranks the other. When two answers seem to conflict, the one about the more specific situation decides. Say that you weighed them.
3. Cards over the rulebook (Fine Print → Rules Hierarchy → Cards). A rule that says **cannot** is absolute, unless a card names it with **ignore**.
4. The rulebook over the aid sheets and player boards (Rules Hierarchy → Rulebook).
5. The user's rulings in `RULINGS.md`. They settle what the texts above leave open. If a ruling conflicts with a text, follow the text, and flag the conflict for the user.

## The sources

`rules/corpus.md` holds all of them in one file, about 84,000 tokens: the rules with their numbers, the rules FAQ, every card with its errata and FAQ under it, then the user's rulings. `node scripts/corpus.ts` rebuilds it. Read it in full before you answer, in parts of 2,000 lines. Use search only to check a quote, never to find your sources.

The originals, from `apps/arcs`:

- `rules/rules.yml`: the rules library, base game through the campaign. It carries no numbers. Cite a rule by its number from `corpus.md` and its name path, like "7.7.4 (Standard Actions → Battle → …)".
- `rules/faq.yml`: the rules FAQ. Each entry has `q`, `a` and the `rules` it answers.
- `../../../buriedgiantstudios/cards/content/card-data/arcs/en-US/`: every card's printed text.
- `../../../buriedgiantstudios/cards/content/faq/arcs/en-US.yml` and `…/errata/arcs/en-US.yml`: each `faq:` or `errata:` block belongs to the `card:` line after it. Some blocks key a card by id in `cardDisplay`, like ARCS-BC29. Some cards have two blocks, like Song of Freedom's base and campaign entries. Other cards' answers mention a card as `$link:Name$`. Find a card's entries by its name, its id and its `$link:` form.

Some things have no text in the sources: Campaign Kit One, the Flagship board's back and the aid sheets. A question that turns on them is open, with no text.

## How to rule

1. Quote every text that bears on the question, word for word, with its source and rule number. Include the glossary entry for each term the question turns on.
2. Find every FAQ and errata entry on the card, by name, id and `$link:`, and on the rules you quoted.
3. List each reading the words allow.
4. Pick one by the precedence above and the words' glossary meanings. Say which text decides it.
5. If the texts leave two readings open, say so. Don't break the tie by what seems fun or balanced.

## The answer

- **Question**, restated in one sentence.
- **Texts**, quoted with sources.
- **Ruling**, in one or two sentences.
- **Basis**: one of "the text decides it", "the FAQ or errata decides it", "a reading of the text", "open" or "open, no text". For an open ruling, give the one question the user should answer, with the readings as options.
- **Test**: the ruling as a test case in plain words. Give the setup, the action and what must be true after, with card ids. Name it `<id> <ability name>`. Someone writes it into `src/*.test.ts` before looking at the engine.

Write one fact per sentence.

## The question

<!-- the question goes here -->
