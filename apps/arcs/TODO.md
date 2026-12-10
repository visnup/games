# TODO

What's next, and what's still wrong. Finished work and its results go to `HISTORY.md`, and results a player would read go to `README.md`. Keep this file short: when an item is done, move it out in the same commit. When work turns up a deficiency, add it under **Known deficiencies** with the follow-up it needs.

## The goal

Since 2026-12-08: a campaign strategy guide in `README.md` covering all 24 Fates. It says which Fates to pick, how to play each Act and each Fate, and what the Summit, the Council and the Flagship are worth. Hard's campaigns back each claim. Other work waits unless it shortens the way there.

## Plan, in order

From a Fable review on 2026-12-09. Change every bot's play on `fated` first, which is cheap. Then run Hard once, with the bots frozen. Costs are rough core-hours.

1. **Bound the Conspiracies** (1). Play a Rival that foils only correct Conspiracies (an oracle) beside today's random one, on `fated`. The two bound what the Conspirator is worth. Stop if both bounds leave its rank unchanged. Build a guesser that infers from what it sees only if they don't.
2. **A pick table from cloned campaigns** (2). At each Fate pick, clone the campaign, force each offered Fate, and play on with `fated`, as `worth.ts` does. Report it by player count and by the previous Fate. It replaces the `WORTH` list, which ranks the Pacifist first among B Fates while Hard in every seat does best with the Hegemon. Stop when neighbors on the list differ by 2 standard errors, or at 80,000 campaigns.
3. **The general campaign advice and the cheat sheet** (3). The Council, the Flagship, Regent or Outlaw, and a Favor's worth from cloned Summits with a forced trade (a resource for a Favor) or none. Measure each cheat-sheet rule by dropping it (`--test fated-<step>`). Stop at ±0.02 of a fair share.
4. **The remaining rulings.** The unconfirmed campaign readings in `CLAUDE.md` that move a Fate's numbers. Test each by sensitivity, as the unqualified-ambition ruling was.
5. **A speed pass on Hard's campaign search, and `scripts/act.ts`'s mismatch** (2). Stop when the next fix gives under 1.2×, or after a day.
6. **`value` with Rivals' objectives and ambition standings** (1, then 10). Refit offline first. Test it as Hard's leaf on 480 paired campaigns only if held-out log loss gains 0.01 or more on 0.549.
7. **One Hard pass, the bots frozen** (120). The every-seat table at 3,000 campaigns. Then each rare B and C Fate forced to 100 held, and to 240 where it overlaps a neighbor.
8. **What completing is worth under Hard** (15). The A Fates pooled, the Hegemon and the Planet Breaker, 400 pairs each.
9. **After the guide.** The Summit proposer and the Magnate's Call to Order. The Void Chroniclers' guides once the BGG token arrives ([index](https://boardgamegeek.com/thread/3329552/introducing-the-void-chroniclers)). BGG's XML API needs the token. The browser pane doesn't work there. Wait 5 seconds between requests.

## Known deficiencies

Each needs a follow-up. Most are also known gaps in `README.md`.

- **Summits.** Bots call one only when a step takes it, and the proposer (`summon` and `propose` in `fated.ts`'s `TRY`) tied. It scores each trade by Power margin less 2 a space of objective at the end of the next chapter, on 4 seeds. Plan step 9.
- **Conspiracies.** Medium plots at random, and Rivals foil at random. Plan step 1.
- **`value`'s features are coarse.** Resources count only as filled slots. It sees no resource types, Favors or ambition standings. Plan step 6.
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
