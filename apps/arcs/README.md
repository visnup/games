# Arcs

Arcs is a game of fleets, cities and a shifting Court for 2 to 5 players. Cole Wehrle designed it. Kyle Ferrin illustrated it. Leder Games published it. Buried Giant Studios owns it now. This is a fan-made version you can play online at [arcs.place](https://arcs.place), with friends and with bots in the empty seats. It isn't affiliated with or endorsed by Buried Giant Studios.

The same engine plays millions of games against itself. What it learned is in two strategy guides:

- [The base game](GUIDE-BASE.md): the rules in a minute, advice for a first game, a cheat sheet measured rule by rule, and how the bots work.
- [The Blighted Reach campaign](GUIDE-CAMPAIGN.md): the campaign's rules in a minute, which Fate to pick, and how to play each Act and each Fate.

## The online game

- **Start a table** on the front page. The table's name is its address. Send it to friends, and they join by opening it.
- **Seats.** Each seat is a person or a bot. Easy is for a first game. It plays Medium's rules without the Prelude, and it battles only when it has twice the ships or no ship defends. Campaigns don't offer it. Medium plays the base guide's cheat sheet. Hard is the strongest player here: it plays by learned models and searches its best options on many deals of the hidden cards.
- **Games.** A table plays the base game at 2 to 5 players, with or without Leaders & Lore. Each player drafts 1 lore card, or up to 5 if the table picks more. The new Leaders & Lore gives each player an artifact and a pick of 2 leaders first, the four Fated Leaders among them. A table can also play with the new Court deck, with a Politics card, and with a Reach Feature: the Current, the Psionic Storm, Lost Vaults, or the Void. It also plays the Blighted Reach campaign at 2 to 4, with Campaign Kit One if the table picks it. With the kit, a table can add seven new Fates. A base or Leaders & Lore game deals a random setup card, or the table picks one.
- **Playing.** Your options are listed in a box over the map. You pick moves and battles on the map. Each card's name shows its image on hover.
- **Undo.** You can undo your picks back to the last one that showed something hidden, like a die, a Court card, or a card a Rival plays, or to another person's pick. A table can turn undo off before a game starts. A table with one person can let it go back to any of their turns. The dice and the cards to come stay the same.
- **Hints.** The Hint button shows what Medium would do. A table can turn it on or off before a game starts. It starts on for one person, and off for two or more.
- **Saved games.** The site saves every game as its seed and every pick. So a table reloads where it left off.
- **Review.** A finished base or Leaders & Lore game has a chart of everyone's chance of winning, or their Power at the game's end. Medium plays the rest of the game out to work it out. Pick a seat, and a second chart under it marks its plays that cost 3% or more of its chance of winning, and those that beat Hard's first choice by as much. A band around that seat's line shows how sure it is. Your browser works the review out while you play, so it's ready when the game ends. The game keeps it for everyone else. The review sits at the top of the window and folds away. Click a play to see the board and your hand then. The home page links your finished games.

The site draws the board itself. The Court's card images come from Buried Giant's card library.

## Running it locally

You need Node 26 and pnpm. The repository is a pnpm workspace, and this app lives in `apps/arcs`.

```bash
pnpm install
```

```bash
cd apps/arcs && pnpm dev
```

`pnpm dev` starts the site at http://localhost:3050 and a local Convex backend, the database, on ports 3250 and 3251. The first time, Convex's CLI asks how to run. Choose to run it locally, without an account. It writes `.env.local`, and later runs reuse it.

### Playing with friends on your network

Friends on the same network open the site by your computer's name or address on port 3050, like `http://my-laptop.local:3050`. The site connects each browser to the Convex backend on the same host it loaded from. So nothing else needs setting up. Your firewall must allow ports 3050 and 3250.

### Development

- `node --test 'src/**/*.test.ts'` runs the rules as tests, about 40 s.
- `pnpm test` runs those, then the browser tests against `pnpm dev`.
- `node scripts/sim.ts --test <player>` plays base games. `node scripts/campaign.ts --test <player>` plays campaigns.
- `CLAUDE.md` maps the code, and `docs/` explains each part: the engine, the bots, the campaign and the site.
- `RULINGS.md` lists how the engine reads the rules where they leave something open.
