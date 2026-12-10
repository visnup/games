# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`, and results a player would read go to `README.md`. Keep this file short: when an item is done, move it out in the same commit. When work turns up a deficiency, add it under **Known deficiencies** with the follow-up it needs.

## The goal

Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim. Other work waits unless it shortens the way there.

## Plan, in order

From a Fable review on 2026-12-09. Change every bot's play on `fated` first, which is cheap. Then run Hard once, with the bots frozen. Costs are rough core-hours.

1. **The remaining rulings.** The unconfirmed campaign readings in `CLAUDE.md` that move a Fate's numbers. Test each by sensitivity, as the unqualified-ambition ruling was. First count how often the bots take the choice: Medium turns down most optional ones, and a test it never reaches proves nothing. Done so far: a Regent battling with Imperial ships alone (insensitive), the Pacifist's Spread Empathy (the card FAQ backs ours, and counts Loyal Empaths' spends), Scoring Conspiracies (HRF reads it as we do), an unpaid Demand's exile (insensitive), Use Imperial Foundries' damaged ship, and the Act II Golems waking (bots never reach them), a Golem raid's keys and the Warrior's targets (insensitive), the Believer's Act II city bonus and the Warden's Seat control (the cards back ours), Stone-Speakers taking every Golem (sensitive for completion, but only for a Caretaker who hushes, which loses). The Warden's raids are moot: a raid always follows a choice of defender. The Protector offers every choice its card allows. The Golems' slots are insensitive, and bots never discard a Golem.
2. **One Hard pass, the bots frozen** (120). It also refreshes the README's Hard numbers, which predate the new `value`. The every-seat table at 3,000 campaigns. Then each rare B and C Fate forced to 100 held, and to 240 where it overlaps a neighbor. The Admiral, the Planet Breaker and the Survivalist are done (`HISTORY.md`, Hard in every seat).
3. **Court card worths per Fate.** What each Court card is worth to each Fate: how a holder's completion and wins change, among Hard bots. Loyal Empaths for the Pacifist is the known case: it turns every resource into Spread Empathy progress. The guide's Fate advice would name the cards to secure.
4. **After the guide.** The Summit proposer and the Magnate's Call to Order. The Void Chroniclers' guides once the BGG token arrives ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Known deficiencies

Each needs a follow-up. Most are also known gaps in `README.md`.

- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `fated.ts`'s `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. Plan step 3.
- **Conspiracies.** Medium plots at random, and Rivals never foil. An always-right Rival (`oracle`) cuts the Conspirator to 46% wins, still first among C Fates. Report Hard's Conspirator with and without `oracle` in plan step 2. A guesser that infers from play is worth building only if that pass changes the Conspirator's rank.
- **The Planet Breaker.** With the learned leaf, Hard prefers Power to the plan. Racing the planner as a plan (`searchvp16`) committed in 1.5% of campaigns.
- **The Naturalist, Gate Wraith and Judge** complete 2% to 5% of the time, even with Hard in every seat.
- **Engine gaps.** The Judge's Chosen doesn't use the Judge's Flagship board or take hits on it. The Portal never opens in forced games, since a forced Pathfinder always completes. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. The Hegemon's "Scrap any 4 Loyal ships" always scraps from the supply first, with no choice offered. `CLAUDE.md`'s "Not in the engine yet" lists the rules still missing.
- **Completion worth sits at the win ceiling.** Hard against Medium wins 84% to 97% done or failed, so `worth.ts --test search16` can't show much worth. Hard in every seat would measure it among equals, at about 4× the cost a pair. Worth running only if the guide's Fate advice hangs on it.
- **Random play rarely completes Act I.** The unit tests cover what random games don't.

## Later, after the guide

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing". Measure it against one.
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`), and state the exception with its number.
- **"Arcs has few written guides."** Check the claim, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court or the map beyond counts. Court ideas not yet tried: more redeals for Court decisions, features for how well a card fits the board, denial, and a Court model of its own.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Medium's Rebel did better adopted in `battle` than as a step before it, unexplained. Fire Rifles tied or lost every way tried.
- **Online.** Put more decisions on the play area where they take effect, as moves, battles and Court cards are.
