# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`, and results a player would read go to `README.md`. Keep this file short: when an item is done, move it out in the same commit. When work turns up a deficiency, add it under **Known deficiencies** with the follow-up it needs.

## The goal

Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim. Other work waits unless it shortens the way there.

## Plan, in order

1. **Settle the rulings.** The Guardian's start (HRF 15, ours 20, 18 or 16). A declared ambition nobody qualifies for (HRF counts it as undeclared). Then the unconfirmed campaign readings in `CLAUDE.md` that move a Fate's numbers.
2. **A speed pass on Hard's campaign search.** The every-seat table took about 4 hours on 20 cores for 3,000 campaigns. Every step below is a Hard run.
3. **Richer `value` features.** Resources by type, Favors held and given, and ambition standings. Refit, and test it as Hard's leaf. If it gains, rerun the per-Fate tables.
4. **The guide's missing worths.** The Council and the Flagship, each forced on and off. The Act-to-Act pairs, and a `WORTH` by previous Fate. What completing is worth for Hard, and for the Planet Breaker.
5. **Summits again.** Play each trade to the end of the Act, score it by the new `value`, and confirm the best one on fresh seeds. The Magnate's Call to Order.
6. **Conspiracies.** Rivals guess from what they can see, such as the ambitions the Conspirator leaves undeclared. The Conspirator plots to dodge that. This measures how much of its lead comes from the bots.
7. **Rare Fates.** About 240 Hard campaigns for each B and C Fate, the Admiral, Planet Breaker and Survivalist included.
8. **A campaign cheat sheet.** Measure each rule by dropping it, and draw charts from the README's tables. Read the Void Chroniclers' guides once the BGG token arrives ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Known deficiencies

Each needs a follow-up. Most are also known gaps in `README.md`.

- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `fated.ts`'s `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. Plan step 5.
- **Conspiracies.** Medium plots at random, and Rivals foil at random. Plan step 6.
- **`value`'s features are coarse.** Resources count only as filled slots. It sees no resource types, Favors or ambition standings. Plan step 3.
- **The Planet Breaker.** With the learned leaf, Hard prefers Power to the plan. Racing the planner as a plan (`searchvp16`) committed in 1.5% of campaigns.
- **The Naturalist, Gate Wraith and Judge** complete 2% to 5% of the time, even with Hard in every seat.
- **`scripts/act.ts`'s win rates** don't match full campaigns: plain Medium as the Planet Breaker won 21.5% there, against 26.7%.
- **Engine gaps.** The Judge's Chosen doesn't use the Judge's Flagship board or take hits on it. The Portal never opens in forced games, since a forced Pathfinder always completes. A completed Pirate can't spend Hoard resources for Prelude actions first. The alt ambition marker sits in the Tycoon or Empath box until scoring. Golems past the open slots leave play. Laws of a Fate nobody holds stay in `laws`. `CLAUDE.md`'s "Not in the engine yet" lists the rules still missing.
- **Random play rarely completes Act I.** The unit tests cover what random games don't.

## Later, after the guide

- **The base game's league may cycle.** A table that raids unguarded systems could beat "move everything, guard nothing". Measure it against one.
- **Blanket "never" rules in the cheat sheet.** Find the case where each pays (`decisions.ts`), and state the exception with its number.
- **"Arcs has few written guides."** Check the claim, and say which guides the bots have seen.
- **The base game's Hard.** Its features know nothing of the Court or the map beyond counts. Court ideas not yet tried: more redeals for Court decisions, features for how well a card fits the board, denial, and a Court model of its own.
- **Leaders & Lore.** Feastbringer and Rebel lose 6 to 16 points. Medium's Rebel did better adopted in `battle` than as a step before it, unexplained. Fire Rifles tied or lost every way tried.
- **Online.** Put more decisions on the play area where they take effect, as moves, battles and Court cards are.
