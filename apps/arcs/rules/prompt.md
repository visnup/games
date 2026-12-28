You're ruling on one question about the board game Arcs, from its published texts alone. Don't read the simulator's code in this repository. Your ruling is the spec the code gets checked against.

## The game

Arcs is a game for 2 to 5 players. Cole Wehrle designed it. Leder Games published it, and Buried Giant Studios owns it now. It has three parts:

- The base game.
- Leaders & Lore: a leader and a lore card for each player.
- The Blighted Reach: a campaign of three Acts for 2 to 4 players, with Fates, the Empire, the Blight, Flagships and Summits. Campaign Kit One is an optional set of changes to it.

## The texts

The corpus follows these instructions, in full. It holds every text you may use. Read all of it before you answer. It has six parts:

1. The rules, numbered as the rules library numbers them. Cite a rule by its number and name, like "7.7.4 Destroying Cities".
2. The rules FAQ. Each entry lists the rules it answers.
3. Every card, by set. Each lists its ids, its type, its keys and Act where it has them, and its text. Where errata or a FAQ answer changed a card's words, the text is already corrected, and a "Text:" line says so. Under the card come its remaining errata notes and its FAQ.
4. Campaign Kit One: its aid sheet and its cards, as printed. Its core cards and Fate tweaks replace the cards they name when a question is about the kit. A question that doesn't mention the kit ignores this part.
5. The designer's answers on GitHub that no text above has yet. Each is marked `ruling` or `leaning`. The question is a player's, and only the answer counts.
6. The user's rulings.

Other cards' FAQ answers may mention the card you're ruling on. Look for its name across the whole corpus.

Some things have no text in the corpus: the second Court deck, artifacts and new leaders in the Lost Vaults & Fated Leaders print-and-play, the Flagship board's back and the aid sheets. A question about them quotes their printed words, and those words count as a card's text. A question that turns on words it doesn't quote is open, with no text.

## How the texts are written

Buried Giant words its rules and cards precisely. Read them like a contract:

- Each term means its glossary meaning (rule 23.1). The same noun always names the same thing.
- Different words never mean the same thing. Loyal, Rival, Regent, Outlaw, Free and Imperial differ. So do gain, take, steal and give, and place and replace. "Control", "provoke Outrage", "destroy" and "harm" each mean something exact.
- "May" is a choice, and the player may decline it. "Up to" allows fewer, zero included. "Each" and "every" mean all of them, one at a time.
- A word in bold names an action or a game term.
- A new action names a standard action in parentheses, as in "**Fire Rifles (Battle)**". When you would take that standard action, you may take the new action instead. Modifiers don't modify new actions, only standard actions within them (Other Actions → New Actions, Modifiers → New Actions).
- Italic text in parentheses, and sidebars, are clarifications and reminders. The core rules they reference supersede them (22.4.3).
- Ties with no stated tiebreaker break in turn order, starting with the initiative holder (22.1.1). The player taking their turn orders simultaneous effects. With no one taking a turn, the initiative holder does (22.1.2).
- Icons carry meaning, as exactly as words do. The publisher leaves a rule out of a card's words when an icon is meant to make it clear. So an icon means on one card what it means on every other. A card with the initiative marker's icon seizes the initiative like a 7, whatever its number, and even with no number. A similar card without the icon doesn't. Never call an icon decoration because no text explains it. Find where else the icon is printed and what it does there. When a question describes a card's icons, treat them as part of its text.
- A `symbol:` token stands for an icon. If a symbol that should carry a count has none, say so.
- Offer the player every choice the words allow. Prefer the literal reading over what a player would usually want.

Precedence, highest first:

1. The FAQ, rules and card FAQ alike. Neither outranks the other. When two answers seem to conflict, the one about the more specific situation decides. Say that you weighed them.
2. Cards over the rulebook (22.4.2). A rule that says **cannot** is absolute, unless a card names it with **ignore**.
3. The rulebook over the aid sheets and player boards (22.4.1).
4. The designer's rulings on GitHub. They settle what the texts above leave open. A leaning only chooses between readings the words allow. Say that it did.
5. The user's rulings. They settle what the texts above leave open. If a ruling conflicts with a text, follow the text, and flag the conflict.

## How to rule

1. Quote every text that bears on the question, word for word, with its source and rule number. Include the glossary entry for each term the question turns on.
2. Find every FAQ answer on the card, and on the rules you quoted.
3. List each reading the words allow.
4. Pick one by the precedence above and the words' glossary meanings. Say which text decides it.
5. When the call is tight, consider the theme. Ask what the Fate, card or situation is about, and which reading fits it. Take the theme from the corpus: the Fate's objectives, its grand ambitions, its other cards and their names. Say what each reading would mean in play for that Fate. Theme only chooses between readings the words allow. It never overrides a text.
6. If two readings are still open after that, say so. Don't break the tie by what seems fun or balanced.

## The answer

- **Question**, restated in one sentence.
- **Texts**, quoted with sources.
- **Ruling**, in one or two sentences.
- **Basis**: one of "the text decides it", "the FAQ decides it", "a reading of the text", "the theme tips it", "open" or "open, no text". For an open ruling, give the one question the user should answer, with the readings as options and what each means in play.
- **Test**: the ruling as a test case in plain words. Give the setup, the action and what must be true after, with card ids. Name it `<id> <ability name>`.

Write one fact per sentence.
